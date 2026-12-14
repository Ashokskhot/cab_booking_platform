import * as SecureStore from 'expo-secure-store';

import type { AuthTokenPair } from '@/types/auth';

const AUTH_TOKENS_KEY = 'cab_booking_driver_auth_tokens';

function isValidTokenPair(value: unknown): value is AuthTokenPair {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.accessToken === 'string' &&
    candidate.accessToken.trim().length > 0 &&
    typeof candidate.refreshToken === 'string' &&
    candidate.refreshToken.trim().length > 0
  );
}

/**
 * Persists driver authentication tokens exclusively in Expo SecureStore.
 * Storing both tokens in a single entry ensures rotation updates are atomic
 * so a failed write cannot pair a stale access token with a new refresh token.
 */
export const tokenStorage = {
  async saveTokens(tokens: AuthTokenPair): Promise<void> {
    if (!isValidTokenPair(tokens)) {
      throw new Error('Cannot save invalid authentication token pair.');
    }

    await SecureStore.setItemAsync(
      AUTH_TOKENS_KEY,
      JSON.stringify({
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      }),
    );
  },

  async getTokens(): Promise<AuthTokenPair | null> {
    const raw = await SecureStore.getItemAsync(AUTH_TOKENS_KEY);
    if (!raw) {
      return null;
    }

    try {
      const parsed: unknown = JSON.parse(raw);
      if (isValidTokenPair(parsed)) {
        return {
          accessToken: parsed.accessToken,
          refreshToken: parsed.refreshToken,
        };
      }
    } catch {
      // Malformed secure storage entry; clear it safely without logging token contents.
    }

    await SecureStore.deleteItemAsync(AUTH_TOKENS_KEY);
    return null;
  },

  async getAccessToken(): Promise<string | null> {
    const tokens = await this.getTokens();
    return tokens?.accessToken ?? null;
  },

  async getRefreshToken(): Promise<string | null> {
    const tokens = await this.getTokens();
    return tokens?.refreshToken ?? null;
  },

  async clearTokens(): Promise<void> {
    await SecureStore.deleteItemAsync(AUTH_TOKENS_KEY);
  },
};

export type TokenStorage = typeof tokenStorage;
