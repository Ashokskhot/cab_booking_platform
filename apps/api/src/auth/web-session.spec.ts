import { describe, expect, it } from '@jest/globals';
import { adminWebCookieOptions } from './web-session.js';

describe('adminWebCookieOptions', () => {
  it('uses a scoped HttpOnly, SameSite=Lax, secure production cookie', () => {
    expect(adminWebCookieOptions('production', 'api/v1')).toMatchObject({
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/api/v1/auth/web',
    });
  });

  it('keeps the local development cookie usable over HTTP', () => {
    expect(adminWebCookieOptions('development', 'api/v1')).toMatchObject({
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      path: '/api/v1/auth/web',
    });
  });

  it('sets cookie expiry from the refresh-token expiration time', () => {
    const expires = new Date(Date.now() + 60_000);
    const options = adminWebCookieOptions('production', 'api/v1', expires);

    expect(options.expires).toEqual(expires);
    expect(options.maxAge).toBeGreaterThan(0);
  });
});
