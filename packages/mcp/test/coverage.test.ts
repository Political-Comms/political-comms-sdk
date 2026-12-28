import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { PoliticalCommsClient } from '@political-comms/sdk';

/** SDK client methods no tool calls, on purpose. Give each one its reason. */
const NOT_EXPOSED: Record<string, string> = {
  // Deleting, releasing and removing stay with a person, in the dashboard, the SDK or the CLI.
  deleteBrand: 'deletes; the registration fee is not refunded',
  deleteCampaign: 'deletes',
  deactivateCampaign: 'final: releases the phone numbers of the campaign',
  deleteCampaignVerifyRequest: 'deletes',
  deleteTollFreeVerification: 'deletes',
  deleteContactList: 'deletes contacts',
  deleteSegment: 'deletes',
  deleteTag: 'deletes',
  untagContacts: 'removes a tag from contacts',
  removeTagContacts: 'removes a tag from contacts',
  deleteMedia: 'deletes',
  deleteProject: 'deletes; messages still waiting are not sent',
  deleteTextTemplate: 'deletes',
  deleteWebhookEndpoint: 'deletes; write_webhook_endpoints update can turn one off',
  deleteEmailDomain: 'deletes',
  deleteEmailSender: 'deletes; write_email_senders set_status can pause one',
  removeEmailSuppressions: 'removes the block that keeps email from people who left',
  deleteEmailCampaign: 'deletes',
  deleteEmailTemplate: 'deletes',
  deletePhoneNumber: 'releases the number for good; nothing is refunded',
  deleteDomain: 'deletes',
  deleteOptOut: 'removes the block that keeps texts from a person who opted out',
  deleteOptOutGroup: 'deletes',

  // The same read, served by the method that answers in pages.
  listBrands: 'read_brands uses listBrandsPage',
  listCampaigns: 'read_campaigns uses listCampaignsPage',
  listTrackingDomains: 'read_tracking_domains uses listTrackingDomainsPage',
  listPhoneNumbers: 'read_phone_numbers uses listPhoneNumbersPage',
  listTollFreeVerifications: 'read_toll_free_verifications uses listTollFreeVerificationsPage',
  listMedia: 'read_media uses listMediaPage',
  listOrganizations: 'read_organizations uses listOrganizationsPage',
  listProjects: 'read_projects uses listProjectsPage',
  listContactLists: 'read_contact_lists uses listContactListsPage',
  listTags: 'read_tags uses listTagsPage',
  paginate: 'walks every page at once; a tool answers one page per call',

  // Private to the client, and visible only at run time.
  request: 'transport',
  requestPage: 'transport',
  send: 'transport',
  captureRateLimit: 'transport',
  rateLimitDelayMs: 'transport',
};

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const source = readdirSync(SRC)
  .map((file) => readFileSync(SRC + file, 'utf8'))
  .join('\n');
const called = new Set([...source.matchAll(/\bclient\.(\w+)\(/g)].map((match) => match[1]!));
const methods = Object.getOwnPropertyNames(PoliticalCommsClient.prototype).filter((name) => name !== 'constructor');

describe('SDK coverage', () => {
  it('calls every client method from a tool, or lists it as not exposed', () => {
    expect(methods.filter((name) => !called.has(name) && !(name in NOT_EXPOSED))).toEqual([]);
  });

  it('keeps the not-exposed list true', () => {
    expect(Object.keys(NOT_EXPOSED).filter((name) => called.has(name) || !methods.includes(name))).toEqual([]);
  });

  it('never calls a method that deletes, releases, deactivates or removes', () => {
    expect([...called].filter((name) => /^(delete|release|deactivate|remove|untag)/.test(name))).toEqual([]);
  });
});
