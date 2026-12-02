import { createHmac } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { verifyWebhookSignature } from '../src/index';

const SECRET = 'a'.repeat(64);
const BODY = '{"event_type":"message.delivered","data":{"id":"msg_1","note":"café"}}';
const NOW = 1_796_212_800;

function sign(timestamp: string, body: string, secret = SECRET): string {
  return `sha256=${createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex')}`;
}

describe('verifyWebhookSignature', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW * 1000, toFake: ['Date'] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const timestamp = String(NOW - 10);
  const signature = sign(timestamp, BODY);

  it('accepts a delivery signed with the secret, as a string or as bytes', async () => {
    expect(await verifyWebhookSignature({ payload: BODY, signature, timestamp, secret: SECRET })).toBe(true);
    const bytes = new TextEncoder().encode(BODY);
    expect(await verifyWebhookSignature({ payload: bytes, signature, timestamp, secret: SECRET })).toBe(true);
  });

  it('refuses a delivery whose timestamp header was altered', async () => {
    const altered = String(NOW);
    expect(await verifyWebhookSignature({ payload: BODY, signature, timestamp: altered, secret: SECRET })).toBe(false);
  });

  it('refuses a correctly signed delivery older than the tolerance', async () => {
    const stale = String(NOW - 301);
    const input = { payload: BODY, signature: sign(stale, BODY), timestamp: stale, secret: SECRET };
    expect(await verifyWebhookSignature(input)).toBe(false);
    expect(await verifyWebhookSignature({ ...input, toleranceSeconds: 600 })).toBe(true);
  });

  it('refuses a correctly signed delivery dated further ahead than the tolerance', async () => {
    const future = String(NOW + 301);
    const input = { payload: BODY, signature: sign(future, BODY), timestamp: future, secret: SECRET };
    expect(await verifyWebhookSignature(input)).toBe(false);
  });

  it('refuses the wrong secret and a changed body', async () => {
    expect(await verifyWebhookSignature({ payload: BODY, signature, timestamp, secret: 'b'.repeat(64) })).toBe(false);
    expect(await verifyWebhookSignature({ payload: `${BODY} `, signature, timestamp, secret: SECRET })).toBe(false);
  });

  it('refuses the body-only signature and missing or malformed headers', async () => {
    const bodyOnly = `sha256=${createHmac('sha256', SECRET).update(BODY).digest('hex')}`;
    expect(await verifyWebhookSignature({ payload: BODY, signature: bodyOnly, timestamp, secret: SECRET })).toBe(false);
    expect(await verifyWebhookSignature({ payload: BODY, signature: undefined, timestamp, secret: SECRET })).toBe(false);
    expect(await verifyWebhookSignature({ payload: BODY, signature: 'sha256=zz', timestamp, secret: SECRET })).toBe(false);
    expect(await verifyWebhookSignature({ payload: BODY, signature, timestamp: null, secret: SECRET })).toBe(false);
    expect(await verifyWebhookSignature({ payload: BODY, signature, timestamp: '12abc', secret: SECRET })).toBe(false);
  });
});
