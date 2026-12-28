import type { PoliticalCommsClient, Price } from '@political-comms/sdk';

export type Args = Record<string, unknown>;
export type RecipientFields = Record<string, string | number | boolean>;

export function s(args: Args, key: string): string {
  return String(args[key]);
}

export function opt(args: Args, key: string): string | undefined {
  return args[key] === undefined ? undefined : String(args[key]);
}

/** Numeric optional arg. `limit` must stay a number: the SDK sends it as a query value. */
export function optNum(args: Args, key: string): number | undefined {
  return args[key] === undefined ? undefined : Number(args[key]);
}

export function refuseArgs(args: Args, keys: string[], why: string): void {
  const sent = keys.filter((key) => args[key] !== undefined);
  if (sent.length > 0) throw new Error(`${why}: remove ${sent.join(', ')}.`);
}

/** One view of a read tool, or one action of a write tool, with its own input contract. */
export interface Mode {
  /** One line for the tool description, which some clients cut at 2 KB. */
  summary: string;
  /** Rules and error codes an assistant needs, carried by the `view` or `action` parameter. */
  details?: string;
  /** What this action charges for. Shown in the tool description and when confirm is missing. */
  charges?: string;
  /** The cost estimate the API holds for this action, or undefined when it holds none. */
  estimate?: (client: PoliticalCommsClient, args: Args) => Promise<string | undefined>;
  input?: Record<string, object>;
  required?: string[];
  /** The API answer; a string is returned as plain text. */
  run: (client: PoliticalCommsClient, args: Args) => Promise<unknown>;
}

/**
 * One tool. A read tool has views: `detail` is the default when `id` is given, else `list`. A write
 * tool has actions and always needs confirm: true. A new API resource is one or two entries here.
 */
export interface Resource {
  name: string;
  title: string;
  about: string;
  write?: { destructive: boolean };
  modes: Record<string, Mode>;
}

type AllKeys<T> = T extends unknown ? keyof T : never;

/**
 * One JSON Schema per field of an SDK request. `satisfies Fields<X>` fails the type check when the
 * SDK gains a field the tool does not offer; `Skip` names the ones left out on purpose.
 */
export type Fields<T, Skip extends string = never> = Record<Exclude<AllKeys<T>, Skip>, object>;

/** The same fields, each also accepting null, which clears it on an update. */
export function nullable<T extends Record<string, object>>(fields: T): T {
  const entries = Object.entries(fields as Record<string, { type?: string; enum?: readonly unknown[] }>);
  return Object.fromEntries(
    entries.map(([name, field]) => [
      name,
      { ...field, type: [field.type, 'null'], ...(field.enum && { enum: [...field.enum, null] }) },
    ]),
  ) as unknown as T;
}

/**
 * The call's fields as an SDK request, without the id that goes in the path. Safe to cast: the call
 * was already held to the mode's own schema, which refuses every other field.
 */
export function bodyOf<T>(args: Args): T {
  const { id: _id, ...fields } = args;
  return fields as T;
}

export function dollars(amount: number): string {
  // Some unit prices are fractions of a cent.
  return amount.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 6 });
}

/** The price an organization pays, or undefined: without its id the API would answer for the key owner. */
export async function unitPrice(
  client: PoliticalCommsClient,
  organizationId: string | null | undefined,
  matches: (price: Price) => boolean,
): Promise<number | undefined> {
  if (!organizationId) return undefined;
  const { data } = await client.listPrices({ organization_id: organizationId });
  return data.data.find(matches)?.unit_price;
}

/** The wording of a one-time fee quote. */
export function feeQuote(amount: number | undefined): string | undefined {
  if (amount === undefined) return undefined;
  return `The fee is ${dollars(amount)} at this organization's current price. Tell the user that amount.`;
}
