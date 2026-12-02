export interface VerifyWebhookSignatureInput {
  /** The request body exactly as received, before any JSON parsing. */
  payload: string | Uint8Array;
  /** The `X-Webhook-Signature-V2` header. */
  signature: string | null | undefined;
  /** The `X-Timestamp` header. */
  timestamp: string | null | undefined;
  /** The endpoint's signing secret, shown once when the endpoint is created or its secret rotated. */
  secret: string;
  /** How far the timestamp may be from now, in seconds. Defaults to 300. */
  toleranceSeconds?: number;
}

const SIGNATURE = /^sha256=([0-9a-f]{64})$/i;
const UNIX_SECONDS = /^\d{1,12}$/;

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function signedMaterial(timestamp: string, payload: string | Uint8Array): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder();
  const prefix = encoder.encode(`${timestamp}.`);
  const body = typeof payload === 'string' ? encoder.encode(payload) : payload;
  const material = new Uint8Array(prefix.length + body.length);
  material.set(prefix);
  material.set(body, prefix.length);
  return material;
}

/**
 * Checks that a webhook delivery was signed with your endpoint secret and was sent
 * within the tolerance window, so a captured delivery cannot be replayed later.
 * Resolves `false` for a missing or malformed header, a signature that does not
 * match, or a timestamp outside the window. The comparison is constant time.
 */
export async function verifyWebhookSignature(input: VerifyWebhookSignatureInput): Promise<boolean> {
  const { payload, signature, timestamp, secret, toleranceSeconds = 300 } = input;
  const hex = SIGNATURE.exec(signature ?? '')?.[1];
  if (!hex || !timestamp || !UNIX_SECONDS.test(timestamp)) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > toleranceSeconds) return false;

  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify'],
  );
  return crypto.subtle.verify('HMAC', key, hexToBytes(hex), signedMaterial(timestamp, payload));
}
