import type { AddDomainRequest, BuyDomainRequest, ListDomainsQuery } from '@political-comms/sdk';
import { choice, flag, idempotencyKeyParam, idParam, pageParams, text } from './params.js';
import { bodyOf, dollars, s, type Args, type Fields, type Resource } from './resource.js';

const purchaseFields = {
  domain: text('The name to buy, such as example.org'),
  uses: {
    type: 'object',
    description: 'What to set up on the name; at least one',
    properties: {
      email: { type: 'boolean', description: 'Send email from the name' },
      app: { type: 'string', description: 'One-word app subdomain' },
      link: { type: 'string', description: 'One-word link subdomain, or @ for the name itself' },
    },
    minProperties: 1,
    additionalProperties: false,
  },
  organization_id: text('The organization that buys and owns the name. Defaults to the key owner.'),
};

/** The key travels as a header, so it must not reach the request body. */
function buy(args: Args): [BuyDomainRequest, { idempotencyKey: string }] {
  const { idempotency_key: _key, ...body } = args;
  return [{ ...(body as unknown as BuyDomainRequest), purchase: true }, { idempotencyKey: s(args, 'idempotency_key') }];
}

export const DOMAIN_RESOURCES: Resource[] = [
  {
    name: 'read_domains',
    title: 'Read Domains',
    about:
      'Link and app domains, names bought here, and the price of a new name. To pick the link domain for a ' +
      'message, use read_tracking_domains.',
    modes: {
      list: {
        summary: 'Domains with status and DNS records; purpose registration lists the names bought here.',
        input: {
          purpose: choice(['link', 'app', 'registration'], 'Left out: link and app domains'),
          organization_id: text('A sub-organization to read. Defaults to the key owner.'),
          ...pageParams,
        } satisfies Fields<ListDomainsQuery>,
        run: (client, args) => client.listDomains(bodyOf(args)),
      },
      detail: {
        summary: 'One domain or purchase. Poll it after adding, verifying or buying.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.getDomain(s(args, 'id')),
      },
      price: {
        summary: 'Price check for buying a name. Buys nothing and charges nothing.',
        details:
          'A purchase request without an expected total: the answer has available, total (the first year) and ' +
          'yearly_renewal. Show them to the user, then buy with write_domains buy and expected_total set to total.',
        input: purchaseFields,
        required: ['domain', 'uses'],
        run: (client, args) =>
          client.createDomain({ ...bodyOf<Omit<BuyDomainRequest, 'purchase' | 'expected_total'>>(args), purchase: true }),
      },
    },
  },
  {
    name: 'write_domains',
    title: 'Write Domains',
    about: 'Add a domain you own, or buy a new one.',
    write: { destructive: false },
    modes: {
      add: {
        summary: 'Add a domain you already own. Then publish the returned dns_records.',
        charges: 'Charges the one-time setup fee.',
        details:
          'A link domain is a subdomain or root; an app domain is a subdomain; no www. Adding one you already have ' +
          'is a 409 DOMAIN_TAKEN and charges nothing. The fee is returned if the records are not found in 7 days.',
        input: {
          domain: text('The host name, without https:// or a path'),
          purpose: choice(['link', 'app'], 'link for tracked links, app for the sign-in address'),
          shared_with_sub_organizations: flag('Link domains only; default true'),
          organization_id: text('The organization that takes the domain. Defaults to the key owner.'),
        } satisfies Fields<AddDomainRequest, 'purchase'>,
        required: ['domain', 'purpose'],
        run: (client, args) => client.createDomain(bodyOf<AddDomainRequest>(args)),
      },
      buy: {
        summary: 'Buy a new name. Needs expected_total and your own idempotency_key.',
        charges: 'Charges the first year from the balance.',
        details:
          'Get the price first with read_domains view price (nothing is bought without expected_total) and show it ' +
          'to the user. After a timeout or an unconfirmed answer, call again with the SAME idempotency_key and the ' +
          'same arguments; a new key can charge twice. Use a new key for each different name.',
        estimate: async (_client, args) => `The price sent as expected_total is ${dollars(Number(args.expected_total))}.`,
        input: {
          ...purchaseFields,
          expected_total: { type: ['string', 'number'], description: 'total from the price check' },
          idempotency_key: idempotencyKeyParam,
        } satisfies Fields<BuyDomainRequest, 'purchase'> & { idempotency_key: object },
        required: ['domain', 'uses', 'expected_total', 'idempotency_key'],
        run: (client, args) => client.createDomain(...buy(args)),
      },
      verify: {
        summary: 'Check the DNS records now.',
        charges: 'On a failed domain it restarts setup and charges the setup fee again if it had been returned.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.verifyDomain(s(args, 'id')),
      },
    },
  },
];
