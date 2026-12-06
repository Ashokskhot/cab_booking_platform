import { AxiosHeaders } from 'axios';
import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { AuthProvider } from '../src/features/auth/context/auth-provider';
import { useAuth } from '../src/features/auth/hooks/use-auth';
import { ProtectedRoute, PublicOnlyRoute } from '../src/app/router/protected-route';
import { LoginPage } from '../src/features/auth/components/login-page';
import { apiClient } from '../src/lib/api-client';
import type { AdminUser } from '../src/features/auth/types/auth.types';

const user: AdminUser = {
  id: 'admin-id',
  email: 'admin@example.com',
  role: 'SUPER_ADMIN',
  status: 'ACTIVE',
};

function axiosResponse<T>(
  config: InternalAxiosRequestConfig,
  data: T,
  status = 200,
) {
  return {
    config,
    data,
    headers: new AxiosHeaders(),
    status,
    statusText: status === 201 ? 'Created' : 'OK',
  };
}

function renderProtectedApp() {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <span>Private dashboard</span>
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<span>Login page</span>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('Admin authentication provider', () => {
  let originalAdapter: AxiosAdapter | undefined;

  afterEach(() => {
    if (originalAdapter) apiClient.defaults.adapter = originalAdapter;
  });

  it('restores a session on startup and authenticates protected routes', async () => {
    originalAdapter = apiClient.defaults.adapter;
    const calls: string[] = [];
    apiClient.defaults.adapter = async (config) => {
      calls.push(config.url ?? '');
      if (config.url === '/auth/web/refresh') {
        return axiosResponse(
          config,
          {
            success: true,
            data: { accessToken: 'restored-token', expiresIn: '10m', user },
            message: 'ok',
            meta: null,
          },
          201,
        );
      }
      if (config.url === '/auth/me') {
        expect(config.headers.get('Authorization')).toBe('Bearer restored-token');
        return axiosResponse(config, {
          success: true,
          data: user,
          message: 'ok',
          meta: null,
        });
      }
      throw new Error(`Unexpected request: ${config.url}`);
    };

    renderProtectedApp();

    expect(await screen.findByText('Private dashboard')).toBeVisible();
    expect(calls).toEqual(['/auth/web/refresh', '/auth/me']);
  });

  it('redirects to login when session restoration fails', async () => {
    originalAdapter = apiClient.defaults.adapter;
    apiClient.defaults.adapter = async (config) => {
      throw {
        isAxiosError: true,
        config,
        response: {
          config,
          data: { success: false, message: 'Unauthorized', data: null, meta: null },
          headers: new AxiosHeaders(),
          status: 401,
          statusText: 'Unauthorized',
        },
      };
    };

    renderProtectedApp();
    expect(await screen.findByText('Login page')).toBeVisible();
  });

  it('logs in and redirects the active Super Admin to the protected dashboard', async () => {
    originalAdapter = apiClient.defaults.adapter;
    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/web/refresh') {
        throw {
          isAxiosError: true,
          config,
          response: {
            config,
            data: { success: false, message: 'Unauthorized', data: null, meta: null },
            headers: new AxiosHeaders(),
            status: 401,
            statusText: 'Unauthorized',
          },
        };
      }
      if (config.url === '/auth/web/login') {
        expect(config.data).toContain('"email":"admin@example.com"');
        return axiosResponse(
          config,
          {
            success: true,
            data: { accessToken: 'login-token', expiresIn: '10m', user },
            message: 'ok',
            meta: null,
          },
          201,
        );
      }
      throw new Error(`Unexpected request: ${config.url}`);
    };

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/login']}>
          <Routes>
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <span>Private dashboard</span>
                </ProtectedRoute>
              }
            />
            <Route
              path="/login"
              element={
                <PublicOnlyRoute>
                  <LoginPage />
                </PublicOnlyRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    fireEvent.change(await screen.findByLabelText('Email address'), {
      target: { value: 'admin@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'valid-password' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Private dashboard')).toBeVisible();
  });

  it('clears in-memory authentication after logout', async () => {
    originalAdapter = apiClient.defaults.adapter;
    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/web/refresh') {
        return axiosResponse(config, {
          success: true,
          data: { accessToken: 'session-token', expiresIn: '10m', user },
          message: 'ok',
          meta: null,
        });
      }
      if (config.url === '/auth/me') {
        return axiosResponse(config, {
          success: true,
          data: user,
          message: 'ok',
          meta: null,
        });
      }
      if (config.url === '/auth/web/logout') {
        return axiosResponse(config, {
          success: true,
          data: { message: 'Logged out successfully' },
          message: 'ok',
          meta: null,
        });
      }
      throw new Error(`Unexpected request: ${config.url}`);
    };

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <LogoutHarness />
                </ProtectedRoute>
              }
            />
            <Route path="/login" element={<span>Login page</span>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
    expect(await screen.findByText('Login page')).toBeVisible();
  });
});

function LogoutHarness() {
  const { logout, user } = useAuth();
  return (
    <div>
      <span>{user?.email}</span>
      <button onClick={() => void logout()}>Sign out</button>
    </div>
  );
}
