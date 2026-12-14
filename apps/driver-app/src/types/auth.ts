export type UserRole = 'SUPER_ADMIN' | 'TRAVEL_COMPANY' | 'DRIVER';

export type UserStatus =
  | 'PENDING_APPROVAL'
  | 'PENDING_VERIFICATION'
  | 'ACTIVE'
  | 'REJECTED'
  | 'SUSPENDED';

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  status: UserStatus;
}

export interface AuthTokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterDriverRequest {
  name: string;
  email: string;
  password: string;
  phone: string;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

export interface AuthSessionResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: string | number;
  user: AuthUser;
}

export interface MessageResponse {
  message: string;
}

export type AuthStatus = 'hydrating' | 'authenticated' | 'unauthenticated';
