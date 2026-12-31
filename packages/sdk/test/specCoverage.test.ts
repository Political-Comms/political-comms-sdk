import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { PoliticalCommsClient } from '../src/index';
import type { WebhookEventType } from '../src/index';

// The API description lives in a sibling checkout that most clones of this
// repo do not have, so the suite skips without it.
const SPEC_PATH = fileURLToPath(
  new URL('../../../../political-comms-app/apps/api/public-api/openapi.json', import.meta.url),
);

/** Operations deliberately left without a method. Give each one a comment saying why. */
const NOT_WRAPPED = new Set<string>([]);

/** Methods whose published name is not their operationId. */
const METHOD_NAMES: Record<string, string> = {
  getSurveyResults: 'getProjectSurveyResults',
  addTagContactsByName: 'tagContacts',
  removeTagContactsByName: 'untagContacts',
};

interface Parameter {
  $ref?: string;
  name: string;
  in: string;
}
interface Operation {
  operationId: string;
  parameters?: Parameter[];
  requestBody?: unknown;
}
interface Spec {
  paths: Record<string, Record<string, Operation> & { parameters?: Parameter[] }>;
  components: { parameters: Record<string, Parameter> };
}
type Method = (...args: unknown[]) => Promise<unknown>;

const VERBS = ['get', 'post', 'patch', 'put', 'delete'];

function readOperations(spec: Spec) {
  return Object.entries(spec.paths).flatMap(([path, item]) =>
    VERBS.filter((verb) => item[verb]).map((verb) => {
      const operation = item[verb]!;
      const parameters = [...(item.parameters ?? []), ...(operation.parameters ?? [])].map((p) =>
        p.$ref ? spec.components.parameters[p.$ref.split('/').pop()!]! : p,
      );
      const query = parameters.filter((p) => p.in === 'query').map((p) => p.name);
      return { id: operation.operationId, verb: verb.toUpperCase(), path, query, hasBody: !!operation.requestBody };
    }),
  );
}

const specPresent = existsSync(SPEC_PATH);
if (!specPresent) console.warn(`Skipping the API coverage test: no API description at ${SPEC_PATH}`);
const spec: Spec = specPresent
  ? (JSON.parse(readFileSync(SPEC_PATH, 'utf8')) as Spec)
  : { paths: {}, components: { parameters: {} } };
const operations = readOperations(spec);

/** Calls a client method and returns the request it made. */
async function capture(method: string, args: unknown[]): Promise<{ verb: string; url: URL; body: unknown }> {
  let request: { verb: string; url: URL; body: unknown } | undefined;
  const client = new PoliticalCommsClient({
    apiKey: 'pc_live_test',
    baseUrl: 'https://api.test/v1',
    fetch: (async (url: string, init: RequestInit) => {
      request = { verb: init.method!, url: new URL(url), body: init.body && JSON.parse(init.body as string) };
      return new Response('{"success":true,"data":{}}', { status: 200 });
    }) as typeof fetch,
  });
  await (client as unknown as Record<string, Method>)[method]!(...args);
  return request!;
}

describe.skipIf(!specPresent)('API description coverage', () => {
  it('has a method for every operation', () => {
    const prototype = PoliticalCommsClient.prototype as unknown as Record<string, unknown>;
    const missing = operations
      .filter((op) => !NOT_WRAPPED.has(op.id) && typeof prototype[METHOD_NAMES[op.id] ?? op.id] !== 'function')
      .map((op) => `${op.id} (${op.verb} ${op.path})`);
    expect(missing).toEqual([]);
  });

  const wrapped = operations.filter((op) => !NOT_WRAPPED.has(op.id));
  it.each(wrapped)('$id sends its method and path with the documented query', async ({ id, verb, path, query, hasBody }) => {
    const method = METHOD_NAMES[id] ?? id;
    const queryArg = Object.fromEntries(query.map((name) => [name, `v_${name}`]));
    const pathArgs = [...path.matchAll(/\{\w+\}/g)].map(() => 'id_1');
    const args = [...pathArgs, ...(query.length ? [queryArg] : []), ...(hasBody ? [{ probe: true }] : [])];
    // The one method that takes its only query parameter as a plain argument.
    if (method === 'downloadContactList') args.splice(1, 1, 'v_type');
    // Refused without a key the caller holds.
    if (method === 'addFunds') args.push({ idempotencyKey: 'funds-2026-0001' });

    const sent = await capture(method, args);
    expect(sent.verb).toBe(verb);
    expect(sent.url.pathname).toBe(`/v1${path.replace(/\{\w+\}/g, 'id_1')}`);

    let params = sent.url.searchParams;
    // The lists that answer with a whole array page through a second method.
    if (query.includes('cursor') && !params.has('cursor')) {
      params = (await capture(`${method}Page`, args)).url.searchParams;
    }
    expect(Object.fromEntries(params)).toEqual(queryArg);
  });

  it('lists every webhook event type', () => {
    const documented = new Set<string>();
    JSON.stringify(spec, (key, value) => {
      if (key === 'event_types' && value?.items?.enum) value.items.enum.forEach((e: string) => documented.add(e));
      return value as unknown;
    });
    const typed: Record<WebhookEventType, true> = {
      'message.sent': true,
      'message.delivered': true,
      'message.failed': true,
      'message.replied': true,
      'link.clicked': true,
      'email.delivered': true,
      'email.bounced': true,
      'email.complained': true,
      'email.unsubscribed': true,
      'email.clicked': true,
      'email.replied': true,
      'email.sent': true,
      'email.failed': true,
      'email.opened': true,
      'contact_list.analyzed': true,
      'draft.status_changed': true,
      'conversation.status_changed': true,
      'brand.status_changed': true,
      'campaign.status_changed': true,
      'campaign_verify_request.status_changed': true,
      'toll_free_verification.status_changed': true,
      'export.status_changed': true,
      'contact_list.status_changed': true,
    };
    expect(Object.keys(typed).sort()).toEqual([...documented].sort());
  });
});
