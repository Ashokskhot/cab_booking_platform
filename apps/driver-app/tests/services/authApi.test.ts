import type { ApiClient } from '@/services/api/apiClient';
import { createAuthApi } from '@/services/auth/authApi';

describe('authApi', () => {
  it('calls backend endpoints with expected methods, paths, and refresh flags', async () => {
    const requestMock = jest.fn().mockResolvedValue({});
    const mockClient = {
      request: requestMock,
    } as unknown as ApiClient;

    const api = createAuthApi(mockClient);

    await api.registerDriver({
      name: 'John Driver',
      email: 'driver@example.com',
      password: 'Password123!',
      phone: '9876543210',
    });
    expect(requestMock).toHaveBeenCalledWith('/auth/register/driver', {
      method: 'POST',
      body: {
        name: 'John Driver',
        email: 'driver@example.com',
        password: 'Password123!',
        phone: '9876543210',
      },
      requiresAuth: false,
      skipRefresh: true,
    });

    await api.login({ email: 'driver@example.com', password: 'Password123!' });
    expect(requestMock).toHaveBeenCalledWith('/auth/login', {
      method: 'POST',
      body: { email: 'driver@example.com', password: 'Password123!' },
      requiresAuth: false,
      skipRefresh: true,
    });

    await api.refreshTokens({ refreshToken: 'ref-1' });
    expect(requestMock).toHaveBeenCalledWith('/auth/refresh', {
      method: 'POST',
      body: { refreshToken: 'ref-1' },
      requiresAuth: false,
      skipRefresh: true,
    });

    await api.getMe();
    expect(requestMock).toHaveBeenCalledWith('/auth/me', {
      method: 'GET',
      requiresAuth: true,
    });

    await api.logout();
    expect(requestMock).toHaveBeenCalledWith('/auth/logout', {
      method: 'POST',
      requiresAuth: true,
      skipRefresh: true,
    });
  });
});
