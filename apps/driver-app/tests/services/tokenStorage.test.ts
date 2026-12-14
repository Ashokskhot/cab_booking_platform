import * as SecureStore from 'expo-secure-store';

import { tokenStorage } from '@/services/auth/tokenStorage';

describe('tokenStorage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('saves and retrieves access and refresh token pairs without logging tokens', async () => {
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    const sampleTokens = {
      accessToken: 'secret-access-jwt-token',
      refreshToken: 'secret-refresh-token-value',
    };

    await tokenStorage.saveTokens(sampleTokens);
    const retrieved = await tokenStorage.getTokens();

    expect(retrieved).toEqual(sampleTokens);
    expect(await tokenStorage.getAccessToken()).toBe(sampleTokens.accessToken);
    expect(await tokenStorage.getRefreshToken()).toBe(sampleTokens.refreshToken);

    const allLogs = [
      ...logSpy.mock.calls.flat(),
      ...warnSpy.mock.calls.flat(),
      ...errorSpy.mock.calls.flat(),
    ].join(' ');
    expect(allLogs).not.toContain(sampleTokens.accessToken);
    expect(allLogs).not.toContain(sampleTokens.refreshToken);

    logSpy.mockRestore();
    warnSpy.mockRestore();
    errorSpy.mockRestore();
  });

  it('clears stored credentials via deleteItemAsync', async () => {
    await tokenStorage.saveTokens({
      accessToken: 'acc-1',
      refreshToken: 'ref-1',
    });

    await tokenStorage.clearTokens();

    expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
    expect(await tokenStorage.getTokens()).toBeNull();
  });

  it('rejects empty or malformed token pairs and propagates SecureStore write errors', async () => {
    await expect(
      tokenStorage.saveTokens({ accessToken: '', refreshToken: 'ref' }),
    ).rejects.toThrow('Cannot save invalid authentication token pair.');

    jest
      .spyOn(SecureStore, 'setItemAsync')
      .mockRejectedValueOnce(new Error('Keystore locked'));

    await expect(
      tokenStorage.saveTokens({ accessToken: 'acc', refreshToken: 'ref' }),
    ).rejects.toThrow('Keystore locked');
  });

  it('clears corrupted storage payloads safely without exposing raw tokens', async () => {
    jest
      .spyOn(SecureStore, 'getItemAsync')
      .mockResolvedValueOnce('not-valid-json-secret-value');
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    const result = await tokenStorage.getTokens();

    expect(result).toBeNull();
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
    expect(errorSpy).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});
