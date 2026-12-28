import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PoliticalCommsClient } from '@political-comms/sdk';

/** SDK methods deliberately left without a command. Give each group the reason. */
const NOT_EXPOSED = new Set<string>([
  // The CLI prints one page per call and takes --cursor; walking every page is a script.
  'paginate',
  // Importing and analyzing are multi-step jobs that need a poll loop.
  'importContactList',
  'analyzeContactList',
  'importMedia',
  // Editing a project and adding recipients to a triggered send: nested bodies, run from code.
  'updateProject',
  'addProjectRecipient',
  'createProjectHook',
  'addEmailCampaignRecipient',
  'createEmailCampaignHook',
  // Building and sending an email campaign is a multi-step flow that belongs in a script.
  'createEmailCampaign',
  'scheduleEmailCampaign',
  'unscheduleEmailCampaign',
  'pauseEmailCampaign',
  'resumeEmailCampaign',
  'endEmailCampaign',
  'createEmailTemplate',
  // Bulk suppression changes come from a file or a system, not a shell argument.
  'addEmailSuppressions',
  'removeEmailSuppressions',
  // Reporting reads that have no command yet.
  'getAllProjectStats',
  'getCampaignThroughput',
  'getLedgerUsageByInitiator',
]);

/** Transport internals that TypeScript marks private but leaves on the prototype. */
const INTERNAL = new Set(['constructor', 'request', 'requestPage', 'send', 'captureRateLimit', 'rateLimitDelayMs']);

const sources = new URL('../src/', import.meta.url);
const called = new Set(
  readdirSync(sources)
    .flatMap((file) => [...readFileSync(new URL(file, sources), 'utf8').matchAll(/\bclient\.(\w+)\(/g)])
    .map((match) => match[1]!),
);
const methods = Object.getOwnPropertyNames(PoliticalCommsClient.prototype).filter((name) => !INTERNAL.has(name));

describe('SDK coverage', () => {
  it('has a command for every client method', () => {
    expect(methods.filter((name) => !called.has(name) && !NOT_EXPOSED.has(name))).toEqual([]);
  });

  it('keeps the allow-list to real methods that still have no command', () => {
    expect([...NOT_EXPOSED].filter((name) => called.has(name) || !methods.includes(name))).toEqual([]);
  });
});
