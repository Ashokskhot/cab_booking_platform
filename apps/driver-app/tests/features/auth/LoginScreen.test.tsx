import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LoginScreen } from '@/features/auth/screens/LoginScreen';
import { ApiClientError } from '@/types/api';

const mockPush = jest.fn();
const mockLogin = jest.fn();
let mockParams: { registered?: string } = {};

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
  useLocalSearchParams: () => mockParams,
}));

jest.mock('@/features/auth/AuthContext', () => ({
  useAuth: () => ({
    login: mockLogin,
  }),
}));

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

describe('LoginScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockParams = {};
  });

  it('validates required and malformed fields before submitting', async () => {
    await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <LoginScreen />
      </SafeAreaProvider>,
    );

    await fireEvent.press(screen.getByTestId('login-submit-button'));
    expect(screen.getByText('Email address is required.')).toBeTruthy();
    expect(screen.getByText('Password is required.')).toBeTruthy();
    expect(mockLogin).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByTestId('login-email-input'), 'bad-email');
    await fireEvent.changeText(screen.getByTestId('login-password-input'), '123');
    await fireEvent.press(screen.getByTestId('login-submit-button'));

    expect(screen.getByText('Enter a valid email address.')).toBeTruthy();
    expect(screen.getByText('Password must be at least 6 characters.')).toBeTruthy();
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it('renders registration banner, submits normalized credentials, and displays server errors', async () => {
    mockParams = { registered: '1' };
    mockLogin.mockRejectedValueOnce(
      new ApiClientError({
        message: 'Invalid credentials',
        statusCode: 401,
        code: 'UNAUTHORIZED',
      }),
    );

    await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <LoginScreen />
      </SafeAreaProvider>,
    );

    expect(screen.getByTestId('registration-success-banner')).toBeTruthy();

    await fireEvent.changeText(
      screen.getByTestId('login-email-input'),
      '  Driver@Example.com ',
    );
    await fireEvent.changeText(screen.getByTestId('login-password-input'), 'Password123!');
    await fireEvent.press(screen.getByTestId('login-submit-button'));

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith({
        email: 'driver@example.com',
        password: 'Password123!',
      });
    });

    expect(screen.getByTestId('login-error-banner')).toBeTruthy();
    expect(screen.getByText('Invalid credentials')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('go-to-register-button'));
    expect(mockPush).toHaveBeenCalledWith('/(auth)/register');
  });
});
