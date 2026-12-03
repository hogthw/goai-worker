import { Env, UserRecord } from './types';
import { ensureSchemaAndProfile, getUserByEmail, SUPER_ADMIN_EMAIL } from './db';

const DEFAULT_SECRET = 'novaai-cloudflare-pages-d1-session-secret-v1';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export interface SessionTokenPayload {
  sub: string;
  email: string;
  role: string;
  workspace_id: string | null;
  exp: number;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

export async function signSessionToken(
  user: UserRecord,
  secret?: string
): Promise<string> {
  const payload: SessionTokenPayload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    workspace_id: user.workspace_id,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const payloadStr = bytesToBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await importHmacKey(secret || DEFAULT_SECRET);
  const sigBuf = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payloadStr));
  const sigStr = bytesToBase64Url(new Uint8Array(sigBuf));
  return `${payloadStr}.${sigStr}`;
}

export async function verifySessionToken(
  token: string,
  secret?: string
): Promise<SessionTokenPayload | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payloadStr, sigStr] = parts;
    const key = await importHmacKey(secret || DEFAULT_SECRET);
    const sigBytes = base64UrlToBytes(sigStr);
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes,
      new TextEncoder().encode(payloadStr)
    );
    if (!valid) return null;
    const payload = JSON.parse(
      new TextDecoder().decode(base64UrlToBytes(payloadStr))
    ) as SessionTokenPayload;
    if (!payload.email || !payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function verifyGoogleAccessToken(accessToken: string): Promise<{
  email: string;
  name: string;
  picture: string;
} | null> {
  try {
    const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      email?: string;
      name?: string;
      picture?: string;
    };
    if (!data.email) return null;
    return {
      email: data.email.trim().toLowerCase(),
      name: (data.name || data.email.split('@')[0]).trim(),
      picture: (data.picture || '').trim(),
    };
  } catch {
    return null;
  }
}

export async function authenticateRequest(
  request: Request,
  env: Env
): Promise<UserRecord | null> {
  await ensureSchemaAndProfile(env.DB);
  const authHeader = request.headers.get('Authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!token) return null;

  const payload = await verifySessionToken(token, env.AUTH_SECRET);
  if (!payload) return null;

  return getUserByEmail(env.DB, payload.email);
}

export function isSuperAdminUser(user: UserRecord | null): user is UserRecord {
  return Boolean(
    user &&
      user.role === 'super_admin' &&
      user.email.toLowerCase() === SUPER_ADMIN_EMAIL
  );
}

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export function errorResponse(message: string, status = 400): Response {
  return jsonResponse({ error: message }, status);
}
