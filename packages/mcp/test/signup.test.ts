import { describe, expect, it } from 'vitest';
import type { PoliticalCommsClient } from '@political-comms/sdk';
import { runSignup } from '../src/signup.js';

describe('signup_start', () => {
  it('tells the assistant to give the person the code', async () => {
    const client = {
      startSignup: async () => ({ success: true, data: { id: 's_1', secret: 'shh', user_code: 'K7QM-4XWD' } }),
    } as unknown as PoliticalCommsClient;
    const args = { email: 'a@example.org', organization_name: 'Ex', first_name: 'Dana', last_name: 'Reyes' };
    const text = await runSignup(client, 'signup_start', { ...args, confirm: true });
    expect(text).toContain('Give this code to the person now: K7QM-4XWD');
  });

  it('sends the secret of a restart as the credential, never in the body', async () => {
    let sent: unknown[] = [];
    const client = {
      startSignup: async (...args: unknown[]) => ((sent = args), { success: true, data: {} }),
    } as unknown as PoliticalCommsClient;
    const body = { email: 'a@example.org', organization_name: 'Ex', first_name: 'Dana', last_name: 'Reyes' };
    await runSignup(client, 'signup_start', { ...body, secret: 'shh', confirm: true });
    expect(sent).toEqual([body, { secret: 'shh' }]);
  });
});
