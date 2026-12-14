import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { RegisterScreen } from '@/features/auth/screens/RegisterScreen';
import { ApiClientError } from '@/types/api';

const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockCanGoBack = jest.fn(() => true);
const mockRegisterDriver = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    replace: mockReplace,
    back: mockBack,
    canGoBack: mockCanGoBack,
  }),
}));

jest.mock('@/features/auth/AuthContext', () => ({
  useAuth: () => ({
    registerDriver: mockRegisterDriver,
  }),
}));

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

describe('RegisterScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('validates DTO constraints for name, email, phone, and password', async () => {
    await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <RegisterScreen />
      </SafeAreaProvider>,
    );

    await fireEvent.press(screen.getByTestId('register-submit-button'));
    expect(screen.getByText('Full name is required.')).toBeTruthy();
    expect(screen.getByText('Email address is required.')).toBeTruthy();
    expect(screen.getByText('Phone number is required.')).toBeTruthy();
    expect(screen.getByText('Password is required.')).toBeTruthy();
    expect(mockRegisterDriver).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByTestId('register-name-input'), 'A');
    await fireEvent.changeText(screen.getByTestId('register-email-input'), 'invalid');
    await fireEvent.changeText(screen.getByTestId('register-phone-input'), '9876543210');
    await fireEvent.changeText(screen.getByTestId('register-password-input'), 'short7');
    await fireEvent.press(screen.getByTestId('register-submit-button'));

    expect(screen.getByText('Full name must be at least 2 characters.')).toBeTruthy();
    expect(screen.getByText('Enter a valid email address.')).toBeTruthy();
    expect(screen.getByText('Password must be at least 8 characters.')).toBeTruthy();
    expect(mockRegisterDriver).not.toHaveBeenCalled();
  });

  it('displays duplicate-email 401 server errors and navigates to login upon registration', async () => {
    mockRegisterDriver
      .mockRejectedValueOnce(
        new ApiClientError({
          message: 'Email already registered',
          statusCode: 401,
          code: 'UNAUTHORIZED',
        }),
      )
      .mockResolvedValueOnce({
        message: 'Registration successful. Driver verification pending.',
      });

    await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <RegisterScreen />
      </SafeAreaProvider>,
    );

    await fireEvent.changeText(screen.getByTestId('register-name-input'), 'John Driver');
    await fireEvent.changeText(
      screen.getByTestId('register-email-input'),
      'Driver@Example.com',
    );
    await fireEvent.changeText(screen.getByTestId('register-phone-input'), '9876543210');
    await fireEvent.changeText(
      screen.getByTestId('register-password-input'),
      'StrongPassword123!',
    );

    await fireEvent.press(screen.getByTestId('register-submit-button'));

    await waitFor(() => {
      expect(screen.getByTestId('register-error-banner')).toBeTruthy();
      expect(screen.getByText('Email already registered')).toBeTruthy();
    });

    await fireEvent.press(screen.getByTestId('register-submit-button'));

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith({
        pathname: '/(auth)/login',
        params: { registered: '1' },
      });
    });
  });
});
