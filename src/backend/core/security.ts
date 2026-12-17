import crypto from 'crypto';
import type { Request, Response } from 'express';

const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');

export const ACCESS_TOKEN_TTL_SECONDS = 900; // 15 minutes
export const REFRESH_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days
export const ACCESS_COOKIE_NAME = 'snapattend_access';
export const REFRESH_COOKIE_NAME = 'snapattend_refresh';

/**
 * Hash a password using PBKDF2-SHA512 and a random salt
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
}

/**
 * Verify a password against a hash
 */
export function verifyPassword(password: string, storedHash: string): boolean {
  try {
    if (storedHash === crypto.createHash('sha256').update('admin123').digest('hex') && password === 'admin123') {
      return true; // Handle bootstrapped admin SHA256 password fallback
    }
    const [salt, originalHash] = storedHash.split(':');
    if (!salt || !originalHash) return false;
    const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
    return hash === originalHash;
  } catch {
    return false;
  }
}

/**
 * Base64 URL encoding
 */
function base64UrlEncode(str: string | Buffer): string {
  const buf = typeof str === 'string' ? Buffer.from(str) : str;
  return buf.toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

/**
 * Base64 URL decoding
 */
function base64UrlDecode(str: string): string {
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) {
    base64 += '=';
  }
  return Buffer.from(base64, 'base64').toString('utf8');
}

/**
 * Generate a JWT token signed with HMAC-SHA256
 */
export function generateJWT(payload: any, expiresInSeconds = ACCESS_TOKEN_TTL_SECONDS): string {
  const header = { alg: 'HS256', typ: 'JWT' };
  const now = Math.floor(Date.now() / 1000);
  const fullPayload = {
    ...payload,
    iat: now,
    exp: now + expiresInSeconds
  };

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(fullPayload));

  const signatureInput = `${encodedHeader}.${encodedPayload}`;
  const signature = crypto.createHmac('sha256', JWT_SECRET)
    .update(signatureInput)
    .digest();
  const encodedSignature = base64UrlEncode(signature);

  return `${signatureInput}.${encodedSignature}`;
}

/**
 * Verify and parse a JWT token
 */
export function verifyJWT(token: string): any {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    const [headerPart, payloadPart, signaturePart] = parts;
    const signatureInput = `${headerPart}.${payloadPart}`;
    const expectedSignature = base64UrlEncode(
      crypto.createHmac('sha256', JWT_SECRET)
        .update(signatureInput)
        .digest()
    );

    const sigBuf = Buffer.from(signaturePart);
    const expectedBuf = Buffer.from(expectedSignature);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null; // Signature mismatch
    }

    const payload = JSON.parse(base64UrlDecode(payloadPart));
    const now = Math.floor(Date.now() / 1000);

    if (payload.exp && now > payload.exp) {
      return null; // Token expired
    }

    return payload;
  } catch {
    return null;
  }
}

export function generateRefreshToken(): string {
  return crypto.randomBytes(48).toString('base64url');
}

export function hashRefreshToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function parseCookies(cookieHeader?: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const name = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (name) {
      try {
        result[name] = decodeURIComponent(val);
      } catch {
        result[name] = val;
      }
    }
  }
  return result;
}

export function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const fwdProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  return fwdProto === 'https';
}

function formatCookie(
  name: string,
  value: string,
  maxAgeSeconds: number,
  cookiePath: string,
  isHttps: boolean
): string {
  const base = `${name}=${encodeURIComponent(value)}; Path=${cookiePath}; Max-Age=${maxAgeSeconds}; HttpOnly`;
  if (isHttps) {
    return `${base}; Secure; SameSite=None; Partitioned`;
  }
  return `${base}; SameSite=Lax`;
}

export function setAuthCookies(
  req: Request,
  res: Response,
  accessToken: string,
  refreshToken: string
): void {
  const isHttps = isHttpsRequest(req);
  const accessCookie = formatCookie(
    ACCESS_COOKIE_NAME,
    accessToken,
    ACCESS_TOKEN_TTL_SECONDS,
    '/',
    isHttps
  );
  const refreshCookie = formatCookie(
    REFRESH_COOKIE_NAME,
    refreshToken,
    REFRESH_TOKEN_TTL_SECONDS,
    '/api/auth',
    isHttps
  );
  res.setHeader('Set-Cookie', [accessCookie, refreshCookie]);
}

export function clearAuthCookies(req: Request, res: Response): void {
  const isHttps = isHttpsRequest(req);
  res.setHeader('Set-Cookie', [
    formatCookie(ACCESS_COOKIE_NAME, '', 0, '/', isHttps),
    formatCookie(REFRESH_COOKIE_NAME, '', 0, '/api/auth', isHttps),
  ]);
}

export function getAllowedHostSet(req: Request): Set<string> {
  const hosts = new Set<string>();
  const addHost = (raw?: string) => {
    if (!raw) return;
    const first = raw.split(',')[0].trim().toLowerCase();
    if (first) hosts.add(first);
  };
  addHost(req.headers['x-forwarded-host'] as string | undefined);
  addHost(req.headers.host);
  if (process.env.APP_URL) {
    try {
      hosts.add(new URL(process.env.APP_URL).host.toLowerCase());
    } catch {
      // ignore invalid APP_URL
    }
  }
  return hosts;
}

export function verifyCsrfForCookieMutation(req: Request): boolean {
  // Requests carrying an explicit Bearer token are immune to ambient cookie CSRF
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    return true;
  }

  // Custom header set by XHR/Axios client
  const requestedWith = String(req.headers['x-requested-with'] || '').trim();
  if (requestedWith === 'XMLHttpRequest' || requestedWith === 'Fetch') {
    return true;
  }

  const allowedHosts = getAllowedHostSet(req);
  const originHeader = req.headers.origin;
  if (originHeader) {
    try {
      const originHost = new URL(originHeader).host.toLowerCase();
      return allowedHosts.has(originHost);
    } catch {
      return false;
    }
  }

  const refererHeader = req.headers.referer;
  if (refererHeader) {
    try {
      const refHost = new URL(refererHeader).host.toLowerCase();
      return allowedHosts.has(refHost);
    } catch {
      return false;
    }
  }

  // Allow non-browser / direct API test calls without Origin/Referer
  return true;
}
