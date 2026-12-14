import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthGate } from '@/features/auth/AuthGate';
import { SessionHomeScreen } from '@/features/auth/screens/SessionHomeScreen';
import type { AuthStatus, AuthUser } from '@/types/auth';

const mockReplace = jest.fn();
let mockSegments: string[] = ['(protected)'];
let mockAuthState: {
  status: AuthStatus;
  user: AuthUser | null;
  logout: jest.Mock;
  refreshCurrentUser: jest.Mock;
} = {
  status: 'hydrating',
  user: null,
  logout: jest.fn(async () => {}),
  refreshCurrentUser: jest.fn(async () => ({
    id: 'u1',
    email: 'driver@example.com',
    role: 'DRIVER',
    status: 'PENDING_VERIFICATION',
  })),
};

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace }),
  useSegments: () => mockSegments,
  useRootNavigationState: () => ({ key: 'root-nav-key' }),
}));

jest.mock('@/features/auth/AuthContext', () => ({
  useAuth: () => mockAuthState,
}));

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

describe('AuthGate & SessionHomeScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSegments = ['(protected)'];
    mockAuthState = {
      status: 'hydrating',
      user: null,
      logout: jest.fn(async () => {}),
      refreshCurrentUser: jest.fn(async () => ({
        id: 'u1',
        email: 'driver@example.com',
        role: 'DRIVER',
        status: 'PENDING_VERIFICATION',
      })),
    };
  });

  it('shows loading overlay while hydrating and redirects unauthenticated users to login', async () => {
    const { rerender } = await render(
      <AuthGate>
        <Text>Protected Screen</Text>
      </AuthGate>,
    );

    expect(screen.getByTestId('auth-loading-overlay')).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();

    mockAuthState.status = 'unauthenticated';
    await rerender(
      <AuthGate>
        <Text>Protected Screen</Text>
      </AuthGate>,
    );

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/(auth)/login');
    });
  });

  it('redirects authenticated users away from auth routes into protected home', async () => {
    mockSegments = ['(auth)', 'login'];
    mockAuthState.status = 'authenticated';
    mockAuthState.user = {
      id: 'u1',
      email: 'driver@example.com',
      role: 'DRIVER',
      status: 'ACTIVE',
    };

    await render(
      <AuthGate>
        <Text>Auth Screen</Text>
      </AuthGate>,
    );

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/');
    });
  });

  it('renders SessionHomeScreen user details and triggers refresh and logout', async () => {
    mockAuthState.status = 'authenticated';
    mockAuthState.user = {
      id: 'u1',
      email: 'driver@example.com',
      role: 'DRIVER',
      status: 'PENDING_VERIFICATION',
    };

    await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <SessionHomeScreen />
      </SafeAreaProvider>,
    );

    expect(screen.getByTestId('session-user-email').props.children).toBe(
      'driver@example.com',
    );
    expect(screen.getByTestId('session-user-role').props.children).toBe('DRIVER');
    expect(screen.getAllByText('PENDING_VERIFICATION').length).toBeGreaterThan(0);

    await fireEvent.press(screen.getByTestId('refresh-session-button'));
    expect(mockAuthState.refreshCurrentUser).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByTestId('sign-out-button'));
    expect(mockAuthState.logout).toHaveBeenCalledTimes(1);
  });
});
