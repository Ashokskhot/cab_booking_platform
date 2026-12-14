import { apiClient, type ApiClient } from '@/services/api/apiClient';
import type {
  AuthSessionResponse,
  AuthUser,
  LoginRequest,
  MessageResponse,
  RefreshTokenRequest,
  RegisterDriverRequest,
} from '@/types/auth';

export function createAuthApi(client: ApiClient = apiClient) {
  return {
    registerDriver(payload: RegisterDriverRequest): Promise<MessageResponse> {
      return client.request<MessageResponse>('/auth/register/driver', {
        method: 'POST',
        body: payload,
        requiresAuth: false,
        skipRefresh: true,
      });
    },

    login(payload: LoginRequest): Promise<AuthSessionResponse> {
      return client.request<AuthSessionResponse>('/auth/login', {
        method: 'POST',
        body: payload,
        requiresAuth: false,
        skipRefresh: true,
      });
    },

    refreshTokens(payload: RefreshTokenRequest): Promise<AuthSessionResponse> {
      return client.request<AuthSessionResponse>('/auth/refresh', {
        method: 'POST',
        body: payload,
        requiresAuth: false,
        skipRefresh: true,
      });
    },

    getMe(): Promise<AuthUser> {
      return client.request<AuthUser>('/auth/me', {
        method: 'GET',
        requiresAuth: true,
      });
    },

    logout(): Promise<MessageResponse> {
      return client.request<MessageResponse>('/auth/logout', {
        method: 'POST',
        requiresAuth: true,
        skipRefresh: true,
      });
    },
  };
}

export const authApi = createAuthApi();
