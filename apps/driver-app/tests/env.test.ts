import { appInfo, getApiUrlConfigStatus } from '@/config/env';

describe('Driver App environment configuration', () => {
  it('exposes the expected application and Android metadata', () => {
    expect(appInfo.name).toBe('Cab Booking Driver');
    expect(appInfo.androidPackage).toBe('com.cabbooking.driver');
  });

  it('reports unconfigured when EXPO_PUBLIC_API_URL is absent or blank', () => {
    expect(getApiUrlConfigStatus(undefined)).toEqual({
      apiUrl: null,
      isConfigured: false,
      isLoopbackHost: false,
    });
    expect(getApiUrlConfigStatus('   ')).toEqual({
      apiUrl: null,
      isConfigured: false,
      isLoopbackHost: false,
    });
  });

  it('normalizes trailing slashes and flags loopback hosts for device testing awareness', () => {
    expect(getApiUrlConfigStatus('http://192.168.1.50:3000/api/v1/')).toEqual({
      apiUrl: 'http://192.168.1.50:3000/api/v1',
      isConfigured: true,
      isLoopbackHost: false,
    });

    expect(getApiUrlConfigStatus('http://localhost:3000/api/v1')).toEqual({
      apiUrl: 'http://localhost:3000/api/v1',
      isConfigured: true,
      isLoopbackHost: true,
    });
  });
});
