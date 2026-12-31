import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { PoliticalCommsError } from '@political-comms/sdk';
import { main, table, kv, type CliClient, type CliIO } from '../src/cli';

function makeIO(): { io: CliIO; out: string[]; err: string[] } {
  const out: string[] = [];
  const err: string[] = [];
  return { io: { out: (t) => out.push(t), err: (t) => err.push(t) }, out, err };
}

function ok<T>(data: T) {
  return Promise.resolve({ success: true, data });
}

function makeClient(overrides: Partial<Record<keyof CliClient, unknown>> = {}): CliClient {
  const base: Record<string, unknown> = {
    listOrganizations: vi.fn(() => ok([{ id: 'org_1', display_name: 'Civic Action Fund', status: 'active' }])),
    getHierarchy: vi.fn(() =>
      ok({ id: 'org_1', display_name: 'Civic Action Fund', children: [{ id: 'org_2', display_name: 'River City' }] }),
    ),
    listProjects: vi.fn(() => ok([{ id: 'proj_1', name: 'GOTV', campaign_name: 'Fall', org_name: 'Civic Action Fund' }])),
    getProject: vi.fn(() => ok({ id: 'proj_1', name: 'GOTV', status: 'draft' })),
    getProjectStats: vi.fn(() => ok({ project_id: 'proj_1', status: 'completed', metrics: { sent: 10 } })),
    getProjectSurveyResults: vi.fn(() =>
      ok({
        project_id: 'proj_1',
        name: 'Voter survey',
        status: 'completed',
        total_recipients: 1000,
        completion_rate: 62.5,
        dropoff_rate: 37.5,
        results: [
          {
            question_id: 'q_1',
            sequence: 1,
            question_text: 'Will you vote?',
            question_type: 'multiple_choice',
            total_responses: 400,
            option_results: [{ value: 1, label: 'Yes', count: 300, percentage: 75 }],
            other_count: 100,
            other_percentage: 25,
          },
        ],
      }),
    ),
    getProjectThroughput: vi.fn(() => ok({ project_id: 'proj_1', carrier_metered: false })),
    listProjectRecipients: vi.fn(() =>
      ok({
        data: [{ phone_number: '+12025550101', name: 'Ada Lovelace', status: 'failed', failure_reason: 'Not routable' }],
        has_more: true,
        next_cursor: 'cur_2',
      }),
    ),
    getProjectSendCheck: vi.fn(() =>
      ok({
        warnings: [{ code: 'spam_styling', message: 'Too many capitals.', fix: 'Use sentence case.' }],
        send_time_hint: { message: 'Tuesday afternoon works best.' },
      }),
    ),
    getProjectReport: vi.fn(() => ok({ project_id: 'proj_1', variants: null })),
    listDrafts: vi.fn(() =>
      ok({ data: [{ draft_id: 'd_1', status: 'pending', origin: 'platform', text: 'Polls close at 8.' }], has_more: true, next_cursor: 'c_2' }),
    ),
    getDraft: vi.fn(() => ok({ draft_id: 'd_1', status: 'pending' })),
    submitDraft: vi.fn(() => ok({ draft_id: 'd_2', status: 'pending' })),
    approveDraft: vi.fn(() => ok({ draft_id: 'd_1', status: 'sent', message_id: 'msg_9' })),
    rejectDraft: vi.fn(() => ok({ draft_id: 'd_1', status: 'rejected' })),
    createGeneration: vi.fn(() =>
      ok({ kind: 'broadcast', variants: [{ message_text: 'Vote early.', segments: 1, warnings: [] }] }),
    ),
    createProject: vi.fn(() => ok({ project_id: 'proj_9', status: 'draft' })),
    testProject: vi.fn(() => ok({ project_id: 'proj_1', tests_sent: 1 })),
    scheduleProject: vi.fn(() => ok({ id: 'proj_1', status: 'scheduled', scheduled_at: '2026-11-03T09:00:00' })),
    unscheduleProject: vi.fn(() => ok({ id: 'proj_1', status: 'draft' })),
    pauseProject: vi.fn(() => ok({ project_id: 'proj_1', status: 'paused', pause_reason: 'manual' })),
    startProject: vi.fn(() => ok({ project_id: 'proj_1', status: 'active', type: 'triggered', warnings: [{ code: 'list_not_analyzed', message: 'List not analyzed.', fix: 'Analyze it.' }] })),
    endProject: vi.fn(() => ok({ project_id: 'proj_1', status: 'completed', type: 'triggered' })),
    copyProject: vi.fn(() => ok({ project_id: 'proj_2', name: 'GOTV_v2', status: 'draft' })),
    listContactLists: vi.fn(() =>
      ok([{ id: 'cl_1', name: 'Voters', channels: ['text', 'email'], created_at: '2026-11-01T00:00:00Z' }]),
    ),
    getContactList: vi.fn(() => ok({ id: 'cl_1', list_name: 'Voters' })),
    downloadContactList: vi.fn(async () => 'Phone Number,Original Row\n+15555550100,1\n'),
    deleteContactList: vi.fn(() => ok({ list_id: 'cl_1', name: 'Voters', deleted: true })),
    listTags: vi.fn(() =>
      ok([
        { id: 'tag_1', name: 'Volunteers', kind: 'manual', activity_event: null, within_days: null, member_count: 10000, member_count_capped: true, live_triggers: [{ id: 'proj_7', name: 'Welcome', channel: 'text' }, { id: 'camp_7', name: 'Welcome email', channel: 'email' }] },
        { id: 'tag_2', name: 'Recent donors', kind: 'activity', activity_event: 'donated', within_days: 90, member_count: null, member_count_capped: false, live_triggers: [] },
      ]),
    ),
    createTag: vi.fn(() => ok({ id: 'tag_3', name: 'Walkers', kind: 'manual' })),
    renameTag: vi.fn(() => ok({ id: 'tag_1', name: 'Core volunteers', kind: 'manual' })),
    deleteTag: vi.fn(() => ok({ id: 'tag_1', deleted: true })),
    addTagContacts: vi.fn(() => ok({ added: 2, invalid: 1 })),
    removeTagContacts: vi.fn(() => ok({ removed: 1, not_tagged: 1, invalid: 0 })),
    tagContacts: vi.fn(() => ok({ tag: { id: 'tag_4', name: 'Donor', kind: 'manual' }, created: true, added: 1, invalid: 0 })),
    untagContacts: vi.fn(() => ok({ tag: { id: 'tag_4', name: 'Donor', kind: 'manual' }, removed: 3, not_tagged: 0, invalid: 0 })),
    listConversations: vi.fn(() =>
      ok({
        data: [
          {
            conversation_id: 'conv_1',
            status: 'active',
            from: '+15559876543',
            to: '+15551234567',
            last_inbound_at: '2026-09-06T00:00:00Z',
          },
        ],
        has_more: false,
        next_cursor: null,
      }),
    ),
    getConversation: vi.fn(() =>
      ok({ conversation_id: 'conv_1', status: 'active', from: '+15559876543', to: '+15551234567' }),
    ),
    listConversationMessages: vi.fn(() =>
      ok({
        data: [{ message_id: 'msg_1', direction: 'inbound', status: 'received', text: 'Who is this?' }],
        has_more: false,
        next_cursor: null,
      }),
    ),
    replyToConversation: vi.fn(() =>
      ok({
        message_id: 'msg_2',
        conversation_id: 'conv_1',
        project_id: 'proj_1',
        from: '+15559876543',
        to: '+15551234567',
        text: 'Thanks for reaching out',
        created_at: '2026-09-07T10:00:00.000Z',
      }),
    ),
    listMedia: vi.fn(() => ok([{ id: 'media_1', name: 'rally-photo.jpg', status: 'ready', org_name: 'Civic Action Fund' }])),
    getMedia: vi.fn(() => ok({ media_id: 'media_1', name: 'rally-photo.jpg', status: 'ready' })),
    deleteMedia: vi.fn(() => ok({ media_id: 'media_1', name: 'rally-photo.jpg', deleted: true })),
    createContactCard: vi.fn(() => ok({ media_id: 'media_2', name: 'Dana Rivera.vcf', status: 'ready' })),
    createCalendarInvite: vi.fn(() => ok({ media_id: 'media_3', name: 'Volunteer phone bank.ics', status: 'ready' })),
    getMessageStats: vi.fn(() => ok({ totals: { sent: 10 }, daily: [] })),
    getLedgerUsage: vi.fn(() => ok({ organization_name: 'Civic Action Fund', totals: { total_cost: 12.5 } })),
    listWebhookEndpoints: vi.fn(() =>
      ok({ data: [{
  id: 'ep_1',
  name: 'CRM sync',
  url: 'https://example.org/hooks',
  enabled: false,
  event_types: ['message.delivered', 'message.failed'],
  failing_since: '2026-11-10T00:00:00Z',
  disabled_reason: 'consecutive_failures',
  created_at: '2026-10-01T00:00:00Z',
  updated_at: '2026-11-13T00:00:00Z',
}], has_more: true, next_cursor: 'cur_2' }),
    ),
    getWebhookEndpoint: vi.fn(() => ok({
  id: 'ep_1',
  name: 'CRM sync',
  url: 'https://example.org/hooks',
  enabled: false,
  event_types: ['message.delivered', 'message.failed'],
  failing_since: '2026-11-10T00:00:00Z',
  disabled_reason: 'consecutive_failures',
  created_at: '2026-10-01T00:00:00Z',
  updated_at: '2026-11-13T00:00:00Z',
})),
    listEmailTemplates: vi.fn(() =>
      ok({
        data: [
          {
            id: 'tpl_1',
            name: 'GOTV',
            content: { subject: 'Vote Tuesday', html: '<p>Vote</p>', editor: 'html' },
            updated_at: '2026-09-01T00:00:00Z',
          },
        ],
        has_more: false,
        next_cursor: null,
      }),
    ),
    getEmailTemplate: vi.fn(() =>
      ok({
        id: 'tpl_1',
        name: 'GOTV',
        description: null,
        content: { subject: 'Vote Tuesday', preheader: null, html: '<p>Vote</p>', editor: 'html' },
        updated_at: '2026-09-01T00:00:00Z',
      }),
    ),
    ...overrides,
  };
  return base as unknown as CliClient;
}

function deps(client: CliClient, io: CliIO) {
  return { createClient: () => client, io };
}

describe('argument parsing', () => {
  it('prints help and exits 0 with --help', async () => {
    const { io, out } = makeIO();
    const code = await main(['--help'], deps(makeClient(), io));
    expect(code).toBe(0);
    expect(out.join('\n')).toContain('Usage:');
  });

  it('exits 2 with help on no command', async () => {
    const { io, out } = makeIO();
    const code = await main([], deps(makeClient(), io));
    expect(code).toBe(2);
    expect(out.join('\n')).toContain('Usage:');
  });

  it('exits 2 on unknown flags', async () => {
    const { io, err } = makeIO();
    const code = await main(['orgs', 'list', '--bogus'], deps(makeClient(), io));
    expect(code).toBe(2);
    expect(err.join('\n')).toContain('Usage:');
  });

  it('exits 2 on unknown command', async () => {
    const { io, err } = makeIO();
    const code = await main(['frobnicate'], deps(makeClient(), io));
    expect(code).toBe(2);
    expect(err.join('\n')).toContain('Unknown command: frobnicate');
  });

  it('exits 2 when projects create is missing required flags', async () => {
    const client = makeClient();
    const { io, err } = makeIO();
    const code = await main(['projects', 'create', '--name', 'X'], deps(client, io));
    expect(code).toBe(2);
    expect(err.join('\n')).toContain('--organization-id');
    expect(client.createProject).not.toHaveBeenCalled();
  });

  it('exits 2 when schedule is missing --send-at', async () => {
    const { io, err } = makeIO();
    const code = await main(['projects', 'schedule', 'proj_1', '--timezone', 'America/New_York'], deps(makeClient(), io));
    expect(code).toBe(2);
    expect(err.join('\n')).toContain('--send-at');
  });
});

describe('commands', () => {
  it('auth check prints a friendly confirmation', async () => {
    const { io, out } = makeIO();
    const code = await main(['auth', 'check'], deps(makeClient(), io));
    expect(code).toBe(0);
    expect(out[0]).toBe('Credential OK. 1 organization(s) visible.');
    expect(out[1]).toContain('Civic Action Fund');
  });

  it('orgs list renders an aligned table', async () => {
    const { io, out } = makeIO();
    const code = await main(['orgs', 'list'], deps(makeClient(), io));
    expect(code).toBe(0);
    const text = out.join('\n');
    expect(text).toContain('ID');
    expect(text).toContain('NAME');
    expect(text).toContain('org_1');
    expect(text).toContain('Civic Action Fund');
  });

  it('hierarchy renders an indented tree', async () => {
    const { io, out } = makeIO();
    const code = await main(['hierarchy'], deps(makeClient(), io));
    expect(code).toBe(0);
    expect(out[0]).toBe('- Civic Action Fund (org_1)');
    expect(out[1]).toBe('  - River City (org_2)');
  });

  it('--json prints the raw response', async () => {
    const { io, out } = makeIO();
    const code = await main(['projects', 'list', '--json'], deps(makeClient(), io));
    expect(code).toBe(0);
    const parsed = JSON.parse(out.join('\n'));
    expect(parsed.success).toBe(true);
    expect(parsed.data[0].id).toBe('proj_1');
  });

  it('projects create maps flags to the createProject request body', async () => {
    const client = makeClient();
    const { io } = makeIO();
    const code = await main(
      [
        'projects', 'create',
        '--name', 'GOTV reminder',
        '--organization-id', 'org_1',
        '--campaign-id', 'camp_1',
        '--brand-id', 'brand_1',
        '--protocol', 'sms',
        '--phone-number-id', 'pn_1',
        '--phone-number-id', 'pn_2',
        '--contact-list-id', 'cl_1',
        '--body', 'Polls are open until 8pm.',
      ],
      deps(client, io),
    );
    expect(code).toBe(0);
    expect(client.createProject).toHaveBeenCalledWith({
      organization_id: 'org_1',
      channel: undefined,
      brand_id: 'brand_1',
      campaign_id: 'camp_1',
      toll_free_verification_id: undefined,
      phone_number_ids: ['pn_1', 'pn_2'],
      name: 'GOTV reminder',
      protocol: 'sms',
      contact_list_ids: ['cl_1'],
      suppression_list_ids: undefined,
      media_ids: undefined,
      message_text: 'Polls are open until 8pm.',
    });
  });

  it('projects test maps --phone flags to test_contacts', async () => {
    const client = makeClient();
    const { io } = makeIO();
    const code = await main(['projects', 'test', 'proj_1', '--phone', '+15555550100', '--yes'], deps(client, io));
    expect(code).toBe(0);
    expect(client.testProject).toHaveBeenCalledWith('proj_1', {
      test_contacts: [{ phone: '+15555550100' }],
    });
  });

  it('projects test lists the numbers skipped as opted out', async () => {
    const client = makeClient({
      testProject: vi.fn(() =>
        ok({
          project_id: 'proj_1',
          test_messages: [{ sent_to: '+1555****100' }],
          opted_out: [{ phone: '+1555****101', message: 'This number has opted out.' }],
          not_queued: [
            { phone: '+1555****102', variant: 'B', reason: 'INSUFFICIENT_BALANCE', message: 'Add funds.' },
          ],
        }),
      ),
    });
    const { io, out } = makeIO();
    const code = await main(
      ['projects', 'test', 'proj_1', '--phone', '+15555550100', '--phone', '+15555550101', '--yes'],
      deps(client, io),
    );
    expect(code).toBe(0);
    expect(out.join('\n')).toContain('Queued 1 test message(s)');
    expect(out.join('\n')).toContain('Not sent to +1555****101: This number has opted out.');
    expect(out.join('\n')).toContain('Not sent to +1555****102 (variant B): Add funds.');
  });

  it('projects test maps --set flags to merge_values on every --phone contact', async () => {
    const client = makeClient();
    const { io } = makeIO();
    const code = await main(
      [
        'projects', 'test', 'proj_1', '--yes',
        '--phone', '+15555550100',
        '--phone', '+15555550101',
        '--set', 'first_name=Alex',
        '--set', 'donation_url=https://example.com/give?a=1',
      ],
      deps(client, io),
    );
    expect(code).toBe(0);
    expect(client.testProject).toHaveBeenCalledWith('proj_1', {
      test_contacts: [
        { phone: '+15555550100', merge_values: { first_name: 'Alex', donation_url: 'https://example.com/give?a=1' } },
        { phone: '+15555550101', merge_values: { first_name: 'Alex', donation_url: 'https://example.com/give?a=1' } },
      ],
    });
  });

  it('projects test keeps the last value when --set repeats a tag', async () => {
    const client = makeClient();
    const { io } = makeIO();
    const code = await main(
      ['projects', 'test', 'proj_1', '--phone', '+15555550100', '--set', 'first_name=Alex', '--set', 'first_name=Sam', '--yes'],
      deps(client, io),
    );
    expect(code).toBe(0);
    expect(client.testProject).toHaveBeenCalledWith('proj_1', {
      test_contacts: [{ phone: '+15555550100', merge_values: { first_name: 'Sam' } }],
    });
  });

  it('projects test exits 2 on a malformed --set with no =', async () => {
    const client = makeClient();
    const { io, err } = makeIO();
    const code = await main(
      ['projects', 'test', 'proj_1', '--phone', '+15555550100', '--set', 'first_name'],
      deps(client, io),
    );
    expect(code).toBe(2);
    expect(err.join('\n')).toContain('--set must be tag=value');
    expect(client.testProject).not.toHaveBeenCalled();
  });

  it('projects schedule maps --send-at and --timezone', async () => {
    const client = makeClient();
    const { io } = makeIO();
    const code = await main(
      ['projects', 'schedule', 'proj_1', '--send-at', '2026-11-03T09:00:00', '--timezone', 'America/New_York'],
      deps(client, io),
    );
    expect(code).toBe(0);
    expect(client.scheduleProject).toHaveBeenCalledWith('proj_1', {
      scheduled_at: '2026-11-03T09:00:00',
      scheduled_timezone: 'America/New_York',
    });
  });

  it('projects stats calls getProjectStats', async () => {
    const client = makeClient();
    const { io, out } = makeIO();
    const code = await main(['projects', 'stats', 'proj_1'], deps(client, io));
    expect(code).toBe(0);
    expect(client.getProjectStats).toHaveBeenCalledWith('proj_1');
    expect(out.join('\n')).toContain('completed');
  });

  it('projects survey-results prints the project line and each question block', async () => {
    const client = makeClient();
    const { io, out } = makeIO();
    const code = await main(['projects', 'survey-results', 'proj_1'], deps(client, io));
    expect(code).toBe(0);
    expect(client.getProjectSurveyResults).toHaveBeenCalledWith('proj_1');
    const text = out.join('\n');
    expect(text).toContain('Voter survey');
    expect(text).toContain('completion_rate');
    expect(text).toContain('Q1. Will you vote? (400 responses)');
    expect(text).toContain('Yes: 300 (75%)');
    expect(text).toContain('Other: 100 (25%)');
  });

  it('projects survey-results --json prints the raw response', async () => {
    const { io, out } = makeIO();
    const code = await main(['projects', 'survey-results', 'proj_1', '--json'], deps(makeClient(), io));
    expect(code).toBe(0);
    expect(JSON.parse(out.join('\n')).data.total_recipients).toBe(1000);
  });

  it('projects throughput calls getProjectThroughput', async () => {
    const client = makeClient();
    const { io, out } = makeIO();
    const code = await main(['projects', 'throughput', 'proj_1'], deps(client, io));
    expect(code).toBe(0);
    expect(client.getProjectThroughput).toHaveBeenCalledWith('proj_1');
    expect(out.join('\n')).toContain('carrier_metered');
  });

  it('projects send-check passes --send-at and --timezone and prints warnings and the hint', async () => {
    const client = makeClient();
    const { io, out } = makeIO();
    const code = await main(
      ['projects', 'send-check', 'proj_1', '--send-at', '2026-12-15T14:00:00-05:00', '--timezone', 'America/New_York'],
      deps(client, io),
    );
    expect(code).toBe(0);
    expect(client.getProjectSendCheck).toHaveBeenCalledWith('proj_1', {
      at: '2026-12-15T14:00:00-05:00',
      timezone: 'America/New_York',
    });
    expect(out.join('\n')).toContain('spam_styling: Too many capitals. Fix: Use sentence case.');
    expect(out.join('\n')).toContain('Timing: Tuesday afternoon works best.');
  });

  it('projects recipients passes its filters and prints rows and the next cursor', async () => {
    const client = makeClient();
    const { io, out } = makeIO();
    const code = await main(
      ['projects', 'recipients', 'proj_1', '--status', 'failed', '--limit', '5', '--tag-id', 'tag_1'],
      deps(client, io),
    );
    expect(code).toBe(0);
    expect(client.listProjectRecipients).toHaveBeenCalledWith('proj_1', {
      limit: 5,
      cursor: undefined,
      status: 'failed',
      search: undefined,
      tag_id: 'tag_1',
    });
    expect(out.join('\n')).toContain('Ada Lovelace');
    expect(out.join('\n')).toContain('More: --cursor cur_2');
  });

  it('projects start and end call the triggered-project lifecycle', async () => {
    const client = makeClient();
    const { io, out } = makeIO();
    expect(await main(['projects', 'start', 'proj_1'], deps(client, io))).toBe(0);
    expect(client.startProject).toHaveBeenCalledWith('proj_1', undefined);
    expect(out.join('\n')).toContain('list_not_analyzed: List not analyzed. Fix: Analyze it.');
    expect(await main(['projects', 'end', 'proj_1'], deps(client, io))).toBe(0);
    expect(client.endProject).toHaveBeenCalledWith('proj_1');
    expect(out.join('\n')).toContain('Started project proj_1 (status: active)');
    expect(out.join('\n')).toContain('Ended project proj_1 (status: completed)');
  });

  it('projects start --audience sends the audience of a tag trigger', async () => {
    const client = makeClient();
    const { io } = makeIO();
    expect(await main(['projects', 'start', 'proj_1', '--audience', 'new_only'], deps(client, io))).toBe(0);
    expect(client.startProject).toHaveBeenCalledWith('proj_1', { audience: 'new_only' });
  });

  it('projects start exits 2 on an unknown --audience', async () => {
    const client = makeClient();
    const { io, err } = makeIO();
    expect(await main(['projects', 'start', 'proj_1', '--audience', 'everyone'], deps(client, io))).toBe(2);
    expect(err.join('\n')).toContain('--audience must be current_and_new or new_only');
    expect(client.startProject).not.toHaveBeenCalled();
  });

  it('projects schedule omits daily_cap_bypass unless the flag is passed', async () => {
    // Absent means pause at the brand's daily carrier limit - the safe default.
    // The CLI must not send the field at all rather than sending false.
    const client = makeClient();
    const { io } = makeIO();
    await main(
      ['projects', 'schedule', 'proj_1', '--send-at', '2026-11-03T09:00:00', '--timezone', 'America/New_York'],
      deps(client, io),
    );
    expect(client.scheduleProject).toHaveBeenCalledWith('proj_1', {
      scheduled_at: '2026-11-03T09:00:00',
      scheduled_timezone: 'America/New_York',
    });
  });

  it('projects schedule sends daily_cap_bypass when --daily-cap-bypass is passed', async () => {
    const client = makeClient();
    const { io } = makeIO();
    const code = await main(
      [
        'projects',
        'schedule',
        'proj_1',
        '--send-at',
        '2026-11-03T09:00:00',
        '--timezone',
        'America/New_York',
        '--daily-cap-bypass',
      ],
      deps(client, io),
    );
    expect(code).toBe(0);
    expect(client.scheduleProject).toHaveBeenCalledWith('proj_1', {
      scheduled_at: '2026-11-03T09:00:00',
      scheduled_timezone: 'America/New_York',
      daily_cap_bypass: true,
    });
  });

  it('projects copy calls copyProject and reports the new project', async () => {
    const client = makeClient();
    const { io, out } = makeIO();
    const code = await main(['projects', 'copy', 'proj_1'], deps(client, io));
    expect(code).toBe(0);
    expect(client.copyProject).toHaveBeenCalledWith('proj_1');
    expect(out[0]).toBe('Copied project proj_1 to proj_2 (name: GOTV_v2, status: draft).');
  });

  it('exits 2 when projects copy is missing the id', async () => {
    const client = makeClient();
    const { io, err } = makeIO();
    const code = await main(['projects', 'copy'], deps(client, io));
    expect(code).toBe(2);
    expect(err.join('\n')).toContain('projects copy <id>');
    expect(client.copyProject).not.toHaveBeenCalled();
  });

  it('contact-lists list prints channels and forwards --channel', async () => {
    const client = makeClient();
    const { io, out } = makeIO();
    const code = await main(['contact-lists', 'list', '--channel', 'all'], deps(client, io));
    expect(code).toBe(0);
    expect(client.listContactLists).toHaveBeenCalledWith(expect.objectContaining({ channel: 'all' }));
    expect(out.join('\n')).toContain('CHANNELS');
    expect(out.join('\n')).toContain('text,email');
  });

  it('contact-lists list exits 2 on an unknown --channel', async () => {
    const client = makeClient();
    const { io } = makeIO();
    const code = await main(['contact-lists', 'list', '--channel', 'sms'], deps(client, io));
    expect(code).toBe(2);
    expect(client.listContactLists).not.toHaveBeenCalled();
  });

  it('contact-lists delete calls deleteContactList and confirms', async () => {
    const client = makeClient();
    const { io, out } = makeIO();
    const code = await main(['contact-lists', 'delete', 'cl_1', '--yes'], deps(client, io));
    expect(code).toBe(0);
    expect(client.deleteContactList).toHaveBeenCalledWith('cl_1');
    expect(out[0]).toBe('Deleted contact list Voters.');
  });

  it('contact-lists download prints the CSV for the given type', async () => {
    const client = makeClient();
    const { io, out } = makeIO();
    const code = await main(['contact-lists', 'download', 'cl_1', '--type', 'original'], deps(client, io));
    expect(code).toBe(0);
    expect(client.downloadContactList).toHaveBeenCalledWith('cl_1', 'original');
    expect(out.join('\n')).toBe('Phone Number,Original Row\n+15555550100,1');
  });

  it('contact-lists download exits 2 without a valid --type', async () => {
    const client = makeClient();
    const { io, err } = makeIO();
    const code = await main(['contact-lists', 'download', 'cl_1'], deps(client, io));
    expect(code).toBe(2);
    expect(err.join('\n')).toContain('--type');
    expect(client.downloadContactList).not.toHaveBeenCalled();
  });

  it('media list renders a table', async () => {
    const client = makeClient();
    const { io, out } = makeIO();
    const code = await main(['media', 'list', '--organization-id', 'org_1'], deps(client, io));
    expect(code).toBe(0);
    expect(client.listMedia).toHaveBeenCalledWith({ organization_id: 'org_1', brand_id: undefined });
    const text = out.join('\n');
    expect(text).toContain('ID');
    expect(text).toContain('media_1');
    expect(text).toContain('rally-photo.jpg');
  });

  it('media get prints key-value details', async () => {
    const client = makeClient();
    const { io, out } = makeIO();
    const code = await main(['media', 'get', 'media_1'], deps(client, io));
    expect(code).toBe(0);
    expect(client.getMedia).toHaveBeenCalledWith('media_1');
    expect(out.join('\n')).toContain('rally-photo.jpg');
  });

  it('media delete calls deleteMedia and confirms', async () => {
    const client = makeClient();
    const { io, out } = makeIO();
    const code = await main(['media', 'delete', 'media_1', '--yes'], deps(client, io));
    expect(code).toBe(0);
    expect(client.deleteMedia).toHaveBeenCalledWith('media_1');
    expect(out[0]).toBe('Deleted media rally-photo.jpg.');
  });

  it('media create-contact-card builds phones from repeated --phone and prints the media id', async () => {
    const client = makeClient();
    const { io, out } = makeIO();
    const code = await main(
      ['media', 'create-contact-card', '--first-name', 'Dana', '--phone', '+15551234567:work', '--phone', '+15557654321'],
      deps(client, io),
    );
    expect(code).toBe(0);
    expect(client.createContactCard).toHaveBeenCalledWith({
      first_name: 'Dana',
      last_name: undefined,
      organization: undefined,
      title: undefined,
      phones: [
        { number: '+15551234567', type: 'work' },
        { number: '+15557654321', type: 'cell' },
      ],
      email: undefined,
      url: undefined,
      photo_media_id: undefined,
      organization_id: undefined,
      brand_id: undefined,
    });
    expect(out[0]).toContain('--media-id media_2');
  });

  it('media create-contact-card exits 2 on a bad phone type or no phone', async () => {
    const client = makeClient();
    const bad = makeIO();
    expect(await main(['media', 'create-contact-card', '--phone', '+15551234567:fax'], deps(client, bad.io))).toBe(2);
    const none = makeIO();
    expect(await main(['media', 'create-contact-card', '--first-name', 'Dana'], deps(client, none.io))).toBe(2);
    expect(client.createContactCard).not.toHaveBeenCalled();
  });

  it('media create-calendar-invite sends the instants and requires --title', async () => {
    const client = makeClient();
    const { io, out } = makeIO();
    const code = await main(
      ['media', 'create-calendar-invite', '--title', 'Volunteer phone bank', '--starts-at', '2027-01-09T18:00:00-05:00', '--ends-at', '2027-01-09T20:30:00-05:00'],
      deps(client, io),
    );
    expect(code).toBe(0);
    expect(client.createCalendarInvite).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Volunteer phone bank', starts_at: '2027-01-09T18:00:00-05:00', ends_at: '2027-01-09T20:30:00-05:00' }),
    );
    expect(out[0]).toContain('--media-id media_3');
    const missing = makeIO();
    expect(await main(['media', 'create-calendar-invite', '--starts-at', 'x', '--ends-at', 'y'], deps(client, missing.io))).toBe(2);
  });

  it('exits 2 on an unknown media subcommand', async () => {
    const { io, err } = makeIO();
    const code = await main(['media', 'frobnicate'], deps(makeClient(), io));
    expect(code).toBe(2);
    expect(err.join('\n')).toContain('media <list|get|delete|create-contact-card|create-calendar-invite>');
  });

  it('conversations list forwards filters and renders a table', async () => {
    const client = makeClient();
    const { io, out } = makeIO();
    const code = await main(
      ['conversations', 'list', '--project', 'proj_1', '--since', '2026-09-01T00:00:00Z', '--include-test'],
      deps(client, io),
    );
    expect(code).toBe(0);
    expect(client.listConversations).toHaveBeenCalledWith({
      project_id: 'proj_1',
      updated_since: '2026-09-01T00:00:00Z',
      include_test: true,
      limit: undefined,
      cursor: undefined,
    });
    const text = out.join('\n');
    expect(text).toContain('conv_1');
    expect(text).toContain('active');
  });

  it('conversations get prints key-value details', async () => {
    const client = makeClient();
    const { io, out } = makeIO();
    const code = await main(['conversations', 'get', 'conv_1'], deps(client, io));
    expect(code).toBe(0);
    expect(client.getConversation).toHaveBeenCalledWith('conv_1');
    expect(out.join('\n')).toContain('conv_1');
  });

  it('conversations messages lists messages in a thread', async () => {
    const client = makeClient();
    const { io, out } = makeIO();
    const code = await main(['conversations', 'messages', 'conv_1', '--limit', '10'], deps(client, io));
    expect(code).toBe(0);
    expect(client.listConversationMessages).toHaveBeenCalledWith('conv_1', { limit: 10, cursor: undefined });
    expect(out.join('\n')).toContain('Who is this?');
  });

  it('conversations reply sends the text and confirms', async () => {
    const client = makeClient();
    const { io, out } = makeIO();
    const code = await main(
      ['conversations', 'reply', 'conv_1', '--text', 'Thanks for reaching out', '--yes'],
      deps(client, io),
    );
    expect(code).toBe(0);
    expect(client.replyToConversation).toHaveBeenCalledWith('conv_1', { text: 'Thanks for reaching out' });
    expect(out[0]).toBe('Sent reply msg_2 in conversation conv_1.');
  });

  it.each([
    ['media delete', ['media_1'], 'deleteMedia'],
    ['tags delete', ['tag_1'], 'deleteTag'],
    ['contact-lists delete', ['cl_1'], 'deleteContactList'],
    ['projects test', ['proj_1', '--phone', '+15555550100'], 'testProject'],
    ['drafts approve', ['d_1', '--updated-at', '2026-12-26T15:04:09.000Z'], 'approveDraft'],
    ['conversations reply', ['conv_1', '--text', 'Hi'], 'replyToConversation'],
  ] as const)('%s runs only with --yes', async (name, words, method) => {
    const client = makeClient();
    const { io, err } = makeIO();
    expect(await main([...name.split(' '), ...words], deps(client, io))).toBe(2);
    expect(err[0]).toMatch(new RegExp(`^${name} (deletes|sends).*Add --yes to run it\\.$`));
    expect(client[method]).not.toHaveBeenCalled();
    expect(await main([...name.split(' '), ...words, '--yes'], deps(client, io))).toBe(0);
    expect(client[method]).toHaveBeenCalledTimes(1);
  });

  it('conversations reply --check-only prints the warnings and needs no --yes', async () => {
    const warning = { code: 'public_shortener', severity: 'high', message: 'Uses bit.ly.', fix: 'Use the full link.' };
    const client = makeClient({ replyToConversation: vi.fn(() => ok({ conversation_id: 'conv_1', warnings: [warning] })) });
    const { io, out } = makeIO();
    expect(await main(['conversations', 'reply', 'conv_1', '--text', 'Hi', '--check-only'], deps(client, io))).toBe(0);
    expect(client.replyToConversation).toHaveBeenCalledWith('conv_1', { text: 'Hi', check_only: true });
    expect(out).toEqual(['[high] public_shortener: Uses bit.ly. Fix: Use the full link.']);
  });

  it('webhooks endpoints get --deliveries lists them, and refuses another value', async () => {
    const delivery = { event_type: 'message.replied', status: 'failed', http_status: 500, attempts: 4, error: 'Oops' };
    const client = makeClient({
      getWebhookEndpoint: vi.fn(() => ok({ id: 'ep_1', event_types: ['message.replied'], recent_deliveries: [delivery] })),
    });
    const { io, out } = makeIO();
    expect(await main(['webhooks', 'endpoints', 'get', 'ep_1', '--deliveries', 'failed'], deps(client, io))).toBe(0);
    expect(client.getWebhookEndpoint).toHaveBeenCalledWith('ep_1', { deliveries: 'failed' });
    expect(out.join('\n')).toContain('Oops');
    expect(await main(['webhooks', 'endpoints', 'get', 'ep_1', '--deliveries', 'some'], deps(client, io))).toBe(2);
    expect(client.getWebhookEndpoint).toHaveBeenCalledTimes(1);
  });

  it.each([
    [['conversations', 'list'], 'listConversations'],
    [['email', 'suppressions', 'list'], 'listEmailSuppressions'],
  ] as const)('%j takes --organization-id', async (words, method) => {
    const client = makeClient({ [method]: vi.fn(() => ok({ data: [], has_more: false, next_cursor: null })) });
    const { io } = makeIO();
    expect(await main([...words, '--organization-id', 'org_2'], deps(client, io))).toBe(0);
    expect(client[method]).toHaveBeenCalledWith(expect.objectContaining({ organization_id: 'org_2' }));
  });

  it('conversations reply sends a media id with no text', async () => {
    const client = makeClient();
    const { io } = makeIO();
    const code = await main(['conversations', 'reply', 'conv_1', '--media-id', 'media_1', '--yes'], deps(client, io));
    expect(code).toBe(0);
    expect(client.replyToConversation).toHaveBeenCalledWith('conv_1', { media_ids: ['media_1'] });
  });

  it('exits 2 when conversations reply is missing --text', async () => {
    const client = makeClient();
    const { io, err } = makeIO();
    const code = await main(['conversations', 'reply', 'conv_1'], deps(client, io));
    expect(code).toBe(2);
    expect(err.join('\n')).toContain('--text');
    expect(client.replyToConversation).not.toHaveBeenCalled();
  });

  it('exits 2 when conversations reply is missing the id', async () => {
    const client = makeClient();
    const { io, err } = makeIO();
    const code = await main(['conversations', 'reply'], deps(client, io));
    expect(code).toBe(2);
    expect(err.join('\n')).toContain('conversations reply <id>');
    expect(client.replyToConversation).not.toHaveBeenCalled();
  });

  it('stats messages passes --from and --to as startDate and endDate', async () => {
    const client = makeClient();
    const { io } = makeIO();
    const code = await main(['stats', 'messages', '--from', '2026-06-01', '--to', '2026-06-30'], deps(client, io));
    expect(code).toBe(0);
    expect(client.getMessageStats).toHaveBeenCalledWith({
      startDate: '2026-06-01',
      endDate: '2026-06-30',
      organizationId: undefined,
      brandId: undefined,
      campaignId: undefined,
    });
  });
});

describe('error handling', () => {
  it('exits 1 and prints code, message, and hint on API errors', async () => {
    const client = makeClient({
      listOrganizations: vi.fn(() =>
        Promise.reject(new PoliticalCommsError('Invalid API key', 'UNAUTHORIZED', 401, undefined)),
      ),
    });
    const { io, err } = makeIO();
    const code = await main(['auth', 'check'], deps(client, io));
    expect(code).toBe(1);
    expect(err[0]).toBe('Error UNAUTHORIZED (HTTP 401): Invalid API key');
    expect(err[1]).toContain('https://politicalcomms.com/errors.md');
  });

  it('exits 1 with a clear message when no API key is available', async () => {
    const { io, err } = makeIO();
    const code = await main(['orgs', 'list'], { io, env: {} });
    expect(code).toBe(1);
    expect(err.join('\n')).toContain('POLITICAL_COMMS_API_KEY');
  });
});

describe('formatting helpers', () => {
  it('table aligns columns and handles missing values', () => {
    const text = table(
      [
        { id: 'a', name: 'Alpha' },
        { id: 'long-id', name: undefined },
      ],
      [
        { key: 'id', header: 'ID' },
        { key: 'name', header: 'NAME' },
      ],
    );
    expect(text.split('\n')).toEqual(['ID       NAME', 'a        Alpha', 'long-id']);
  });

  it('table renders a placeholder for empty results', () => {
    expect(table([], [{ key: 'id', header: 'ID' }])).toBe('(no results)');
  });

  it('kv aligns keys', () => {
    expect(kv({ id: 'x', list_name: 'Voters' }).split('\n')).toEqual(['id         x', 'list_name  Voters']);
  });
});

describe('webhooks endpoints commands', () => {
  it('list passes limit and cursor and prints health columns and the next cursor', async () => {
    const client = makeClient();
    const { io, out } = makeIO();
    const code = await main(['webhooks', 'endpoints', 'list', '--limit', '10', '--cursor', 'cur_1'], deps(client, io));

    expect(code).toBe(0);
    expect(client.listWebhookEndpoints).toHaveBeenCalledWith({ limit: 10, cursor: 'cur_1' });
    const text = out.join('\n');
    expect(text).toContain('DISABLED REASON');
    expect(text).toContain('consecutive_failures');
    expect(text).toContain('--cursor cur_2');
  });

  it('get prints the endpoint with its event types joined', async () => {
    const { io, out } = makeIO();
    const code = await main(['webhooks', 'endpoints', 'get', 'ep_1'], deps(makeClient(), io));

    expect(code).toBe(0);
    expect(out.join('\n')).toContain('message.delivered,message.failed');
  });

  it('exits 2 when get is missing the id', async () => {
    const { io, err } = makeIO();
    const code = await main(['webhooks', 'endpoints', 'get'], deps(makeClient(), io));

    expect(code).toBe(2);
    expect(err.join('\n')).toContain('webhooks endpoints get <id>');
  });

  it('exits 2 on an unknown subcommand and lists the ones there are', async () => {
    const { io, err } = makeIO();
    const code = await main(['webhooks', 'endpoints', 'enable'], deps(makeClient(), io));

    expect(code).toBe(2);
    expect(err.join('\n')).toContain('webhooks endpoints <list|get|create|update|delete|rotate-secret|test>');
  });
});

describe('email read commands', () => {
  it('email templates list renders the subject from the nested content object', async () => {
    const client = makeClient();
    const { io, out } = makeIO();
    const code = await main(['email', 'templates', 'list', '--search', 'gotv'], deps(client, io));

    expect(code).toBe(0);
    expect(client.listEmailTemplates).toHaveBeenCalledWith({ limit: undefined, search: 'gotv' });
    expect(out.join('\n')).toContain('SUBJECT');
    expect(out.join('\n')).toContain('Vote Tuesday');
  });

  it('email templates get reports the html size rather than dumping the body', async () => {
    const { io, out } = makeIO();
    const code = await main(['email', 'templates', 'get', 'tpl_1'], deps(makeClient(), io));

    expect(code).toBe(0);
    const text = out.join('\n');
    expect(text).toContain('html_bytes');
    expect(text).not.toContain('<p>Vote</p>');
  });

  it('email templates get --json includes the html', async () => {
    const { io, out } = makeIO();
    const code = await main(['email', 'templates', 'get', 'tpl_1', '--json'], deps(makeClient(), io));

    expect(code).toBe(0);
    expect(out.join('\n')).toContain('<p>Vote</p>');
  });

  it('exits 2 when email templates get is missing the id', async () => {
    const { io, err } = makeIO();
    const code = await main(['email', 'templates', 'get'], deps(makeClient(), io));

    expect(code).toBe(2);
    expect(err.join('\n')).toContain('email templates get <id>');
  });

  it('exits 2 on creating a template: it belongs in an SDK script', async () => {
    const { io, err } = makeIO();
    const code = await main(['email', 'templates', 'create'], deps(makeClient(), io));

    expect(code).toBe(2);
    expect(err.join('\n')).toContain('email templates <list|get|update|delete|test>');
  });
});

describe('tags commands', () => {
  it('list passes the organization and shows the rule and a capped member count', async () => {
    const client = makeClient();
    const { io, out } = makeIO();
    const code = await main(['tags', 'list', '--organization-id', 'org_2'], deps(client, io));

    expect(code).toBe(0);
    expect(client.listTags).toHaveBeenCalledWith({ organization_id: 'org_2' });
    const text = out.join('\n');
    expect(text).toContain('10000+');
    expect(text).toContain('donated in 90 days');
    expect(text).toContain('LIVE TRIGGERS');
    expect(text).toContain('Welcome (text), Welcome email (email)');
  });

  it('create sends a manual tag by name', async () => {
    const client = makeClient();
    const { io, out } = makeIO();
    const code = await main(['tags', 'create', '--name', 'Walkers'], deps(client, io));

    expect(code).toBe(0);
    expect(client.createTag).toHaveBeenCalledWith({ name: 'Walkers', organization_id: undefined });
    expect(out.join('\n')).toContain('tag_3');
  });

  it('create sends an activity tag with its window as a number', async () => {
    const client = makeClient();
    const { io } = makeIO();
    const code = await main(
      ['tags', 'create', '--activity', 'clicked', '--within-days', '30', '--organization-id', 'org_2'],
      deps(client, io),
    );

    expect(code).toBe(0);
    expect(client.createTag).toHaveBeenCalledWith({ activity_event: 'clicked', within_days: 30, organization_id: 'org_2' });
  });

  it.each([
    [['tags', 'create'], '--name <name> or --activity'],
    [['tags', 'create', '--activity', 'opened'], '--name <name> or --activity'],
    [['tags', 'create', '--name', 'A', '--activity', 'sent'], 'not both'],
    [['tags', 'create', '--activity', 'sent', '--within-days', '0'], '1 to 365'],
    [['tags', 'create', '--name', 'A', '--within-days', '5'], '--activity tags only'],
    [['tags', 'rename', 'tag_1'], '--name'],
    [['tags', 'add', 'tag_1'], '--identifier'],
    [['tags', 'add', 'tag_1', '--identifier', 'a@example.org', '--contact-list-id', 'cl_1'], '--identifier'],
    [['tags', 'remove', 'tag_1', '--contact-list-id', 'cl_1', '--contact-list-id', 'cl_2'], 'one --contact-list-id'],
    [['tags', 'add', '--identifier', 'a@example.org'], '<id> | --name <name>'],
    [['tags', 'add', 'tag_1', '--name', 'Donor', '--identifier', 'a@example.org'], '<id> or --name, not both'],
    [['tags', 'remove', '--name', 'Donor'], '--identifier'],
  ])('exits 2 on %j', async (argv, message) => {
    const client = makeClient();
    const { io, err } = makeIO();
    const code = await main(argv, deps(client, io));

    expect(code).toBe(2);
    expect(err.join('\n')).toContain(message);
    expect(client.createTag).not.toHaveBeenCalled();
    expect(client.addTagContacts).not.toHaveBeenCalled();
    expect(client.removeTagContacts).not.toHaveBeenCalled();
    expect(client.tagContacts).not.toHaveBeenCalled();
    expect(client.untagContacts).not.toHaveBeenCalled();
  });

  it('rename sends the new name', async () => {
    const client = makeClient();
    const { io, out } = makeIO();
    const code = await main(['tags', 'rename', 'tag_1', '--name', 'Core volunteers'], deps(client, io));

    expect(code).toBe(0);
    expect(client.renameTag).toHaveBeenCalledWith('tag_1', { name: 'Core volunteers' });
    expect(out.join('\n')).toContain('Core volunteers');
  });

  it('delete calls deleteTag', async () => {
    const client = makeClient();
    const { io, out } = makeIO();
    const code = await main(['tags', 'delete', 'tag_1', '--yes'], deps(client, io));

    expect(code).toBe(0);
    expect(client.deleteTag).toHaveBeenCalledWith('tag_1');
    expect(out.join('\n')).toContain('Deleted tag tag_1');
  });

  it('delete exits 1 with the API message on TAG_IN_USE', async () => {
    const client = makeClient({
      deleteTag: vi.fn(() =>
        Promise.reject(new PoliticalCommsError('This tag is used by a send that is scheduled, sending or paused ("GOTV").', 'TAG_IN_USE', 409, {})),
      ),
    });
    const { io, err } = makeIO();
    const code = await main(['tags', 'delete', 'tag_1', '--yes'], deps(client, io));

    expect(code).toBe(1);
    expect(err.join('\n')).toContain('TAG_IN_USE');
    expect(err.join('\n')).toContain('"GOTV"');
  });

  it('add sends repeated identifiers and prints the counts', async () => {
    const client = makeClient();
    const { io, out } = makeIO();
    const code = await main(
      ['tags', 'add', 'tag_1', '--identifier', '(202) 555-0101', '--identifier', 'ada@example.org', '--identifier', 'nope'],
      deps(client, io),
    );

    expect(code).toBe(0);
    expect(client.addTagContacts).toHaveBeenCalledWith('tag_1', { identifiers: ['(202) 555-0101', 'ada@example.org', 'nope'] });
    expect(out.join('\n')).toContain('Tagged 2 contact(s); 1 invalid.');
  });

  it('add --no-fire-triggers sends fire_triggers: false', async () => {
    const client = makeClient();
    const { io } = makeIO();
    const code = await main(['tags', 'add', 'tag_1', '--identifier', 'ada@example.org', '--no-fire-triggers'], deps(client, io));

    expect(code).toBe(0);
    expect(client.addTagContacts).toHaveBeenCalledWith('tag_1', { identifiers: ['ada@example.org'], fire_triggers: false });
  });

  it('add --fire-triggers prints how many entered live triggers', async () => {
    const client = makeClient({ addTagContacts: vi.fn(() => ok({ added: 2, invalid: 0, triggers: { entered: 2 } })) });
    const { io, out } = makeIO();
    const code = await main(['tags', 'add', 'tag_1', '--identifier', 'ada@example.org', '--fire-triggers'], deps(client, io));

    expect(code).toBe(0);
    expect(client.addTagContacts).toHaveBeenCalledWith('tag_1', { identifiers: ['ada@example.org'], fire_triggers: true });
    expect(out.join('\n')).toBe('Tagged 2 contact(s); 0 invalid. Entered 2 into live triggers.');
  });

  it('add --name with a list and --fire-triggers says the queued job fires triggers', async () => {
    const client = makeClient({
      tagContacts: vi.fn(() =>
        ok({ tag: { id: 'tag_4', name: 'Donor', kind: 'manual' }, created: false, queued: true, job_id: 'job_9', fire_triggers: true }),
      ),
    });
    const { io, out } = makeIO();
    const code = await main(['tags', 'add', '--name', 'Donor', '--contact-list-id', 'cl_1', '--fire-triggers'], deps(client, io));

    expect(code).toBe(0);
    expect(client.tagContacts).toHaveBeenCalledWith({ contact_list_id: 'cl_1', fire_triggers: true, name: 'Donor', organization_id: undefined });
    expect(out.join('\n')).toContain("Newly tagged contacts enter the tag's live triggers.");
  });

  it('add exits 2 with both --fire-triggers and --no-fire-triggers', async () => {
    const client = makeClient();
    const { io, err } = makeIO();
    const code = await main(['tags', 'add', 'tag_1', '--identifier', 'a@b.org', '--fire-triggers', '--no-fire-triggers'], deps(client, io));

    expect(code).toBe(2);
    expect(err.join('\n')).toContain('not both');
    expect(client.addTagContacts).not.toHaveBeenCalled();
  });

  it('remove exits 2 with --fire-triggers', async () => {
    const client = makeClient();
    const { io } = makeIO();
    expect(await main(['tags', 'remove', 'tag_1', '--identifier', 'a@b.org', '--fire-triggers'], deps(client, io))).toBe(2);
    expect(client.removeTagContacts).not.toHaveBeenCalled();
  });

  it('remove prints the counts for identifiers', async () => {
    const client = makeClient();
    const { io, out } = makeIO();
    const code = await main(['tags', 'remove', 'tag_1', '--identifier', 'ada@example.org'], deps(client, io));

    expect(code).toBe(0);
    expect(out.join('\n')).toContain('1 were not tagged');
  });

  it('add with a contact list prints that tagging was queued, with the job id and no counts', async () => {
    const client = makeClient({ addTagContacts: vi.fn(() => ok({ queued: true, job_id: 'job_1' })) });
    const { io, out } = makeIO();
    const code = await main(['tags', 'add', 'tag_1', '--contact-list-id', 'cl_1'], deps(client, io));

    expect(code).toBe(0);
    expect(client.addTagContacts).toHaveBeenCalledWith('tag_1', { contact_list_id: 'cl_1' });
    expect(out.join('\n')).toBe("Tagging queued (job job_1). The tag's member count in `tags list` updates when it finishes.");
  });

  it('remove with a contact list prints that untagging was queued', async () => {
    const client = makeClient({ removeTagContacts: vi.fn(() => ok({ queued: true, job_id: 'job_2' })) });
    const { io, out } = makeIO();
    const code = await main(['tags', 'remove', 'tag_1', '--contact-list-id', 'cl_1'], deps(client, io));

    expect(code).toBe(0);
    expect(client.removeTagContacts).toHaveBeenCalledWith('tag_1', { contact_list_id: 'cl_1' });
    expect(out.join('\n')).toContain('Untagging queued (job job_2).');
    expect(out.join('\n')).not.toContain('Untagged');
  });

  it('add --name tags by name in the named organization and says the tag was created', async () => {
    const client = makeClient();
    const { io, out } = makeIO();
    const code = await main(
      ['tags', 'add', '--name', 'Donor', '--identifier', 'ada@example.org', '--organization-id', 'org_2'],
      deps(client, io),
    );

    expect(code).toBe(0);
    expect(client.tagContacts).toHaveBeenCalledWith({ identifiers: ['ada@example.org'], name: 'Donor', organization_id: 'org_2' });
    expect(client.addTagContacts).not.toHaveBeenCalled();
    expect(out.join('\n')).toContain('Created tag Donor (tag_4). Tagged 1 contact(s); 0 invalid.');
  });

  it('add --name says when the tag already existed', async () => {
    const client = makeClient({
      tagContacts: vi.fn(() =>
        ok({ tag: { id: 'tag_1', name: 'Volunteers', kind: 'manual' }, created: false, queued: true, job_id: 'job_3' }),
      ),
    });
    const { io, out } = makeIO();
    const code = await main(['tags', 'add', '--name', 'volunteers', '--contact-list-id', 'cl_1'], deps(client, io));

    expect(code).toBe(0);
    expect(client.tagContacts).toHaveBeenCalledWith({ contact_list_id: 'cl_1', name: 'volunteers', organization_id: undefined });
    expect(out.join('\n')).toContain('Used existing tag Volunteers (tag_1). Tagging queued (job job_3).');
    expect(out.join('\n')).not.toContain('Tagged');
  });

  it('remove --name untags by name', async () => {
    const client = makeClient();
    const { io, out } = makeIO();
    const code = await main(['tags', 'remove', '--name', 'Donor', '--identifier', 'ada@example.org'], deps(client, io));

    expect(code).toBe(0);
    expect(client.untagContacts).toHaveBeenCalledWith({ identifiers: ['ada@example.org'], name: 'Donor', organization_id: undefined });
    expect(client.removeTagContacts).not.toHaveBeenCalled();
    expect(out.join('\n')).toContain('Untagged 3 contact(s)');
  });
});

describe('contact-lists get', () => {
  it('prints why a failed import failed, for each side', async () => {
    const client = makeClient({
      getContactList: vi.fn(() =>
        ok({
          list_id: 'cl_1',
          import: { status: 'failed', error: { code: 'TAG_COLUMN_TOO_MANY_TAGS', message: 'That column would create more than 100 tags.' } },
          email: { status: 'failed', error: { code: 'IMPORT_FAILED', message: 'The import could not be completed.' } },
        }),
      ),
    });
    const { io, out } = makeIO();
    const code = await main(['contact-lists', 'get', 'cl_1'], deps(client, io));

    expect(code).toBe(0);
    expect(out).toContain('Import failed: That column would create more than 100 tags. (TAG_COLUMN_TOO_MANY_TAGS)');
    expect(out).toContain('Email import failed: The import could not be completed. (IMPORT_FAILED)');
  });

  it('prints no failure line for a list that did not fail', async () => {
    const client = makeClient({
      getContactList: vi.fn(() => ok({ list_id: 'cl_1', import: { status: 'ready', error: null }, email: null })),
    });
    const { io, out } = makeIO();
    await main(['contact-lists', 'get', 'cl_1'], deps(client, io));

    expect(out.join('\n')).not.toContain('failed:');
  });
});

describe('projects create with tags', () => {
  const setup = [
    'projects', 'create',
    '--name', 'Tagged',
    '--organization-id', 'org_1',
    '--protocol', 'sms',
    '--phone-number-id', 'pn_1',
    '--body', 'Hi',
  ];

  it('accepts --tag-id in place of --contact-list-id and maps all three tag flags', async () => {
    const client = makeClient();
    const { io, out } = makeIO();
    const code = await main(
      [...setup, '--tag-id', 't1', '--tag-id', 't2', '--require-tag-id', 't3', '--suppression-tag-id', 't4'],
      deps(client, io),
    );

    expect(code).toBe(0);
    expect(client.createProject).toHaveBeenCalledWith(
      expect.objectContaining({
        contact_list_ids: undefined,
        tag_ids: ['t1', 't2'],
        require_tag_ids: ['t3'],
        suppression_tag_ids: ['t4'],
      }),
    );
    expect(out.join('\n')).toContain('Created project proj_9 (status: draft)');
  });

  it('maps --skip-days to a skip_days array', async () => {
    const client = makeClient();
    const { io } = makeIO();
    const code = await main([...setup, '--tag-id', 't1', '--skip-days', 'christmas_eve, christmas_day,black_friday'], deps(client, io));

    expect(code).toBe(0);
    expect(client.createProject).toHaveBeenCalledWith(
      expect.objectContaining({ skip_days: ['christmas_eve', 'christmas_day', 'black_friday'] }),
    );
  });

  it('exits 2 without a contact list or a tag', async () => {
    const client = makeClient();
    const { io, err } = makeIO();
    const code = await main([...setup, '--require-tag-id', 't3'], deps(client, io));

    expect(code).toBe(2);
    expect(err.join('\n')).toContain('--contact-list-id or --tag-id');
    expect(client.createProject).not.toHaveBeenCalled();
  });
});

describe('projects create --type survey', () => {
  const questions = [
    { sequence: 1, question_type: 'intro', question_text: 'Hi, 1 quick question?' },
    {
      sequence: 2,
      question_type: 'multiple_choice',
      question_text: 'Will you vote? Reply 1 Yes, 2 No.',
      response_options: [
        { value: 1, label: 'Yes', next_sequence: 3 },
        { value: 2, label: 'No' },
      ],
    },
    { sequence: 3, question_type: 'outro', question_text: 'Thanks!' },
  ];
  const dir = mkdtempSync(join(tmpdir(), 'pc-cli-survey-'));

  function file(name: string, content: unknown): string {
    const path = join(dir, name);
    writeFileSync(path, typeof content === 'string' ? content : JSON.stringify(content));
    return path;
  }

  const survey = (path: string) => [
    'projects', 'create', '--type', 'survey',
    '--name', 'Intent',
    '--organization-id', 'org_1',
    '--campaign-id', 'camp_1',
    '--phone-number-id', 'pn_1',
    '--contact-list-id', 'cl_1',
    '--questions-file', path,
  ];

  it('sends exactly the survey body: questions from the file, no message_text or protocol', async () => {
    const client = makeClient();
    const { io, out } = makeIO();
    const code = await main([...survey(file('ok.json', questions)), '--tag-id', 't1'], deps(client, io));

    expect(code).toBe(0);
    const body = JSON.parse(JSON.stringify((client.createProject as ReturnType<typeof vi.fn>).mock.calls[0]![0]));
    expect(body).toEqual({
      type: 'survey',
      organization_id: 'org_1',
      campaign_id: 'camp_1',
      phone_number_ids: ['pn_1'],
      name: 'Intent',
      contact_list_ids: ['cl_1'],
      tag_ids: ['t1'],
      questions,
    });
    expect(out.join('\n')).toContain('Created project proj_9');
  });

  it('exits 2 on a message flag, a missing campaign, or questions without --type survey', async () => {
    const path = file('ok2.json', questions);
    const cases: Array<[string[], string]> = [
      [[...survey(path), '--body', 'Hi', '--protocol', 'sms'], 'remove --protocol, --body'],
      [survey(path).filter((arg) => arg !== '--campaign-id' && arg !== 'camp_1'), '--campaign-id'],
      [
        ['projects', 'create', '--name', 'B', '--organization-id', 'org_1', '--protocol', 'sms', '--body', 'Hi',
          '--phone-number-id', 'pn_1', '--contact-list-id', 'cl_1', '--questions-file', path],
        'add --type survey',
      ],
      [[...survey(path).slice(0, 3), 'triggered'], '--type must be broadcast or survey'],
    ];
    for (const [argv, message] of cases) {
      const client = makeClient();
      const { io, err } = makeIO();
      expect(await main(argv, deps(client, io))).toBe(2);
      expect(err.join('\n')).toContain(message);
      expect(client.createProject).not.toHaveBeenCalled();
    }
  });

  it('exits 2 naming the bad place in the questions file', async () => {
    const cases: Array<[unknown, string]> = [
      ['{not json', 'JSON'],
      [{ questions }, 'must hold a JSON array of 2-32 questions'],
      [[questions[0], { ...questions[1], text: 'typo' }], 'question [1] has unknown keys: text'],
      [[questions[0], { ...questions[1], question_type: 'choice' }], 'question [1] question_type must be one of'],
      [[questions[0], { ...questions[1], response_options: [{ value: 1, label: 'Yes' }] }], 'response_options must be an array of 2-9'],
      [[questions[0], { ...questions[1], response_options: [{ value: 10, label: 'A' }, { value: 2, label: 'B' }] }], 'response_options[0] value must be an integer 1-9'],
    ];
    for (const [index, [content, message]] of cases.entries()) {
      const client = makeClient();
      const { io, err } = makeIO();
      expect(await main(survey(file(`bad${index}.json`, content)), deps(client, io))).toBe(2);
      expect(err.join('\n')).toContain(message);
      expect(client.createProject).not.toHaveBeenCalled();
    }
  });
});

describe('projects create with follow-ups', () => {
  const setup = [
    'projects', 'create',
    '--name', 'GOTV',
    '--organization-id', 'org_1',
    '--protocol', 'sms',
    '--phone-number-id', 'pn_1',
    '--contact-list-id', 'cl_1',
    '--body', 'Early voting starts Monday.',
  ];

  it('maps repeated --follow-up flags, the stop rules, and the send time', async () => {
    const client = makeClient();
    const { io } = makeIO();
    const code = await main(
      [
        ...setup,
        '--follow-up', '2d=Find your polling place: https://example.org/vote',
        '--follow-up', '6h=Polls close at 7 = tonight',
        '--stop-on-reply',
        '--send-time', '09:00',
        '--timezone', 'America/Chicago',
      ],
      deps(client, io),
    );

    expect(code).toBe(0);
    expect(client.createProject).toHaveBeenCalledWith(
      expect.objectContaining({
        follow_ups: {
          steps: [
            { message_text: 'Find your polling place: https://example.org/vote', wait: { unit: 'days', amount: 2 } },
            { message_text: 'Polls close at 7 = tonight', wait: { unit: 'hours', amount: 6 } },
          ],
          stop_on_reply: true,
          stop_on_click: false,
        },
        scheduled_timezone: 'America/Chicago',
        sequence_send_time: '09:00',
      }),
    );
  });

  it('sends no follow-up fields without --follow-up', async () => {
    const client = makeClient();
    const { io } = makeIO();
    expect(await main(setup, deps(client, io))).toBe(0);
    const body = vi.mocked(client.createProject).mock.calls[0]![0];
    expect(body.follow_ups).toBeUndefined();
    expect(body.scheduled_timezone).toBeUndefined();
  });

  it('exits 2 when --follow-up has no stop rule', async () => {
    const client = makeClient();
    const { io, err } = makeIO();
    expect(await main([...setup, '--follow-up', '1d=Hi'], deps(client, io))).toBe(2);
    expect(err.join('\n')).toContain('--stop-on-reply, --stop-on-click, or both');
    expect(client.createProject).not.toHaveBeenCalled();
  });

  it('exits 2 on a malformed --follow-up', async () => {
    const client = makeClient();
    const { io, err } = makeIO();
    expect(await main([...setup, '--follow-up', '2w=Hi', '--stop-on-click'], deps(client, io))).toBe(2);
    expect(err.join('\n')).toContain('<N>d=<text> or <N>h=<text>');
  });
});

describe('drafts, generate, and projects report', () => {
  async function run(argv: string[]) {
    const client = makeClient();
    const { io, out, err } = makeIO();
    const code = await main(argv, { createClient: () => client, io });
    return { client, code, out, err };
  }

  it('lists drafts with filters and names the next cursor', async () => {
    const { client, code, out } = await run(['drafts', 'list', '--status', 'pending', '--limit', '5']);
    expect(code).toBe(0);
    expect(client.listDrafts).toHaveBeenCalledWith(expect.objectContaining({ status: 'pending', limit: 5 }));
    expect(out.join('\n')).toContain('--cursor c_2');
  });

  it('submits, approves with new wording, and rejects', async () => {
    const submit = await run(['drafts', 'submit', '--conversation', 'c_1', '--text', 'Hi', '--model', 'ours']);
    expect(submit.client.submitDraft).toHaveBeenCalledWith(
      expect.objectContaining({ conversation_id: 'c_1', text: 'Hi', model: 'ours' }),
    );
    const approve = await run(['drafts', 'approve', 'd_1', '--updated-at', '2026-12-26T15:04:09.000Z', '--text', 'Hello', '--yes']);
    expect(approve.client.approveDraft).toHaveBeenCalledWith('d_1', { updated_at: '2026-12-26T15:04:09.000Z', text: 'Hello' });
    expect(approve.out.join('\n')).toContain('msg_9');
    const blind = await run(['drafts', 'approve', 'd_1']);
    expect(blind.code).toBe(2);
    expect(blind.client.approveDraft).not.toHaveBeenCalled();
    const reject = await run(['drafts', 'reject', 'd_1']);
    expect(reject.client.rejectDraft).toHaveBeenCalledWith('d_1');
  });

  it('writes broadcast texts, and refuses a missing goal', async () => {
    const written = await run(['generate', 'broadcast', '--goal', 'Vote early', '--protocol', 'sms']);
    expect(written.out.join('\n')).toContain('Vote early.');
    const missing = await run(['generate', 'broadcast', '--protocol', 'sms']);
    expect(missing.code).toBe(2);
    expect(missing.client.createGeneration).not.toHaveBeenCalled();
  });

  it('counts one test message per A/B version', async () => {
    const client = makeClient({
      testProject: vi.fn(() =>
        ok({ test_messages: [{ test_messages: [{ variant: 'A', message_id: 'm1' }, { variant: 'B', message_id: 'm2' }] }] }),
      ),
    });
    const { io, out } = makeIO();
    await main(['projects', 'test', 'proj_1', '--phone', '+12025550141', '--yes'], { createClient: () => client, io });
    expect(out.join('\n')).toContain('Queued 2 test message(s)');
  });

  it('reads the report sections asked for', async () => {
    const { client, code } = await run(['projects', 'report', 'proj_1', '--sections', 'variants']);
    expect(code).toBe(0);
    expect(client.getProjectReport).toHaveBeenCalledWith('proj_1', { sections: 'variants' });
  });

  it('creates an A/B test with AI replies and no --body', async () => {
    const { client, code } = await run([
      'projects', 'create', '--name', 'n', '--organization-id', 'o', '--protocol', 'sms', '--phone-number-id', 'p',
      '--contact-list-id', 'l', '--variant', 'A', '--variant', 'B', '--ai-responses', '--ai-reply-limit', '3',
    ]);
    expect(code).toBe(0);
    expect(client.createProject).toHaveBeenCalledWith(
      expect.objectContaining({
        variants: [{ message_text: 'A' }, { message_text: 'B' }],
        ai_responses_enabled: true,
        ai_reply_limit: 3,
      }),
    );
  });
});
