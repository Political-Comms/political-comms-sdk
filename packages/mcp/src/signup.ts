import type { Tool } from '@modelcontextprotocol/sdk/types.js';
import type { PoliticalCommsClient, StartSignupRequest } from '@political-comms/sdk';
import { s, type Args } from './resource.js';

const string = (description: string, maxLength?: number) =>
  ({ type: 'string', description, ...(maxLength && { maxLength }) }) as const;

/** Opening an account happens before there is a key, so these two stand outside the resource tools. */
export const SIGNUP_TOOLS: Tool[] = [
  {
    name: 'signup_start',
    description:
      'Open a Political Comms account for a person who has none yet. Needs no API key. It emails them a link to ' +
      'set a password and accept the agreements; only they can do that. The answer holds a user_code: show it to ' +
      'the person, who types it on that page (it is not in the email). Keep the id and secret for signup_status. ' +
      'Lost answer or email: call again before they confirm (from the same address, or pass the current secret). ' +
      'Limits: 3 an hour and 10 a day per internet address, 1 new one a day per inbox, 3 repeats each. Needs confirm: true, set only after the person asked for an account there.',
    inputSchema: {
      type: 'object',
      properties: {
        email: string('The person who will own the account. A work address is approved faster.'),
        organization_name: string('The organization the account is for. No links.', 100),
        first_name: string('Their first name. No links.'),
        last_name: string('Their last name. No links.'),
        website: string("The organization's website"),
        agent_name: string('What to call you in the email and on the page they open', 60),
        secret: string('Only to restart a sign-up: its current secret'),
        confirm: { type: 'boolean', description: 'Must be true to send the sign-up and its email.' },
      },
      required: ['email', 'organization_name', 'first_name', 'last_name'],
      additionalProperties: false,
    },
    annotations: { title: 'Start Sign-up', readOnlyHint: false, destructiveHint: false, idempotentHint: false },
  },
  {
    name: 'signup_status',
    description:
      'Where a sign-up stands: pending_confirmation, in_review, denied, expired or ready. Needs no API key, only ' +
      'the id and secret from signup_start. The first ready answer holds the new API key, one time only, for 7 ' +
      'days after they confirm: give it ' +
      'to the person to store as POLITICAL_COMMS_API_KEY, then restart this server. Check once a minute or slower.',
    inputSchema: {
      type: 'object',
      properties: { id: string('The sign-up id'), secret: string('The sign-up secret') },
      required: ['id', 'secret'],
      additionalProperties: false,
    },
    annotations: { title: 'Sign-up Status', readOnlyHint: false, destructiveHint: false, idempotentHint: false },
  },
];

export const SIGNUP_TOOL_NAMES = new Set(SIGNUP_TOOLS.map((tool) => tool.name));

/** Runs one of the two tools on a client that holds no key. */
export async function runSignup(client: PoliticalCommsClient, name: string, args: Args): Promise<unknown> {
  const tool = SIGNUP_TOOLS.find((entry) => entry.name === name)!;
  const fields = Object.keys(tool.inputSchema.properties!);
  const missing = tool.inputSchema.required!.filter((field) => args[field] === undefined);
  const unknown = Object.keys(args).filter((field) => !fields.includes(field));
  if (missing.length > 0 || unknown.length > 0) {
    throw new Error(`${name} was not sent. Missing: ${missing.join(', ') || 'none'}. Unknown: ${unknown.join(', ') || 'none'}.`);
  }
  if (name === 'signup_status') return client.getSignup(s(args, 'id'), s(args, 'secret'));
  if (args.confirm !== true) {
    throw new Error(
      `Not run: signup_start needs confirm: true. It emails ${s(args, 'email')} a link to open an account for ` +
        `${s(args, 'organization_name')}. Ask the person to confirm, then call again with confirm: true.`,
    );
  }
  const { confirm: _confirm, secret, ...body } = args;
  const result = await client.startSignup(body as unknown as StartSignupRequest, {
    secret: secret === undefined ? undefined : String(secret),
  });
  return (
    `Give this code to the person now: ${result.data.user_code}. The page their email opens asks for it, and the ` +
    `email does not carry it. Five wrong codes end the sign-up.\n\n${JSON.stringify(result, null, 2)}`
  );
}
