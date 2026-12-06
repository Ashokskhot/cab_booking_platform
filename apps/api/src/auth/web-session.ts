import { ForbiddenException } from '@nestjs/common';
import type { CookieOptions, Request } from 'express';

export const ADMIN_WEB_REFRESH_COOKIE = 'admin_web_refresh';
export const ADMIN_WEB_REQUEST_HEADER = 'x-requested-with';
export const ADMIN_WEB_REQUEST_HEADER_VALUE = 'XMLHttpRequest';
export const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function assertAdminWebRequest(
  request: Request,
  allowedOrigins: string[],
): void {
  const origin = request.headers.origin;
  const requestedWith = request.headers[ADMIN_WEB_REQUEST_HEADER];

  if (
    typeof origin !== 'string' ||
    !allowedOrigins.includes(origin) ||
    requestedWith !== ADMIN_WEB_REQUEST_HEADER_VALUE
  ) {
    throw new ForbiddenException('Untrusted browser authentication request');
  }
}

export function readCookie(request: Request, name: string): string | undefined {
  const cookieHeader = request.headers.cookie;
  if (!cookieHeader) return undefined;

  for (const pair of cookieHeader.split(';')) {
    const separator = pair.indexOf('=');
    if (separator < 0 || pair.slice(0, separator).trim() !== name) continue;

    const value = pair.slice(separator + 1).trim();
    try {
      return decodeURIComponent(value);
    } catch {
      return undefined;
    }
  }

  return undefined;
}

export function adminWebCookieOptions(
  nodeEnv: string,
  apiPrefix: string,
  expiresAt?: Date,
): CookieOptions {
  return {
    httpOnly: true,
    secure: nodeEnv === 'production',
    sameSite: 'lax',
    path: `/${apiPrefix}/auth/web`,
    ...(expiresAt && {
      expires: expiresAt,
      maxAge: Math.max(0, expiresAt.getTime() - Date.now()),
    }),
  };
}
