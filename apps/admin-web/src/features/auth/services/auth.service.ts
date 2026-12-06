import type { AxiosRequestConfig } from 'axios';
import { apiClient } from '../../../lib/api-client';
import type { ApiResponse } from '../../../types/api-response';
import type { AdminUser, WebAuthSession } from '../types/auth.types';

const noRefreshRetry: AxiosRequestConfig = { skipAuthRefresh: true };

function responseData<T>(response: { data: ApiResponse<T> }): T {
  if (!response.data.success) {
    throw new Error('The server could not complete the request.');
  }
  return response.data.data;
}

export const authService = {
  async login(email: string, password: string): Promise<WebAuthSession> {
    const response = await apiClient.post<ApiResponse<WebAuthSession>>(
      '/auth/web/login',
      { email, password },
      noRefreshRetry,
    );
    return responseData(response);
  },

  async refresh(): Promise<WebAuthSession> {
    const response = await apiClient.post<ApiResponse<WebAuthSession>>(
      '/auth/web/refresh',
      {},
      noRefreshRetry,
    );
    return responseData(response);
  },

  async currentUser(): Promise<AdminUser> {
    const response = await apiClient.get<ApiResponse<AdminUser>>('/auth/me');
    return responseData(response);
  },

  async logout(): Promise<void> {
    await apiClient.post<ApiResponse<{ message: string }>>(
      '/auth/web/logout',
      {},
      noRefreshRetry,
    );
  },
};

export function safeAuthError(error: unknown): string {
  if (typeof error !== 'object' || error === null || !('isAxiosError' in error)) {
    return 'Unable to sign in. Please try again.';
  }

  const axiosError = error as {
    isAxiosError?: boolean;
    response?: { status?: number; data?: { message?: unknown } };
  };
  const status = axiosError.response?.status;
  if (!status || status >= 500) {
    return 'The service is temporarily unavailable. Please try again.';
  }

  if (status === 401) return 'Email or password is incorrect.';
  if (status === 403) {
    return 'This account is not authorized to access the Admin Web.';
  }
  if (status === 429) return 'Too many attempts. Please wait and try again.';
  return 'The request could not be completed. Please check your details and retry.';
}
