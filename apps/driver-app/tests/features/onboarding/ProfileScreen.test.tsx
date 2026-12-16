import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ProfileScreen } from '@/features/onboarding/screens/ProfileScreen';
import type { DriverProfileResponse } from '@/types/onboarding';

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: () => false,
  }),
}));

const baseProfile: DriverProfileResponse = {
  id: 'dp-1',
  fullName: 'Alex Driver',
  phone: '9876543210',
  profilePhotoRef: null,
  address: '100 Main St',
  city: 'Pune',
  state: 'Maharashtra',
  country: 'India',
  postalCode: '411001',
  drivingExperienceYears: 0,
  languages: ['English', 'Hindi'],
  emergencyContactName: 'Jordan',
  emergencyContactPhone: '9876543211',
  onboardingStatus: 'PENDING_SUBMISSION',
  onboardingSubmittedAt: null,
  rejectionReason: null,
  isVerified: false,
  verifiedAt: null,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

let mockOnboardingState = {
  profile: baseProfile,
  onboarding: {
    eligibility: {
      missingProfileFields: [] as string[],
    },
  },
  status: 'ready' as const,
  resourceErrors: {},
  isEditLocked: false,
  refreshAll: jest.fn(async () => {}),
  syncAfterMutation: jest.fn(async () => {}),
};

jest.mock('@/features/onboarding/OnboardingContext', () => ({
  useOnboarding: () => mockOnboardingState,
}));

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

describe('ProfileScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockOnboardingState = {
      profile: baseProfile,
      onboarding: { eligibility: { missingProfileFields: [] } },
      status: 'ready',
      resourceErrors: {},
      isEditLocked: false,
      refreshAll: jest.fn(async () => {}),
      syncAfterMutation: jest.fn(async () => {}),
    };
  });

  it('saves profile including 0 driving experience years and refreshes onboarding', async () => {
    const updateProfileFn = jest.fn(async () => baseProfile);

    await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ProfileScreen updateProfileFn={updateProfileFn} />
      </SafeAreaProvider>,
    );

    expect(screen.getByTestId('profile-experience-input').props.value).toBe('0');

    await fireEvent.changeText(screen.getByTestId('profile-city-input'), 'Mumbai');
    await fireEvent.press(screen.getByTestId('profile-save-button'));

    await waitFor(() => {
      expect(updateProfileFn).toHaveBeenCalledWith(
        expect.objectContaining({
          city: 'Mumbai',
          drivingExperienceYears: 0,
        }),
      );
    });
    expect(mockOnboardingState.syncAfterMutation).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('profile-save-success')).toBeTruthy();
  });

  it('becomes read-only and hides save controls when onboarding is PENDING_REVIEW', async () => {
    mockOnboardingState.isEditLocked = true;
    const updateProfileFn = jest.fn();

    await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ProfileScreen updateProfileFn={updateProfileFn} />
      </SafeAreaProvider>,
    );

    expect(screen.getByTestId('profile-locked-banner')).toBeTruthy();
    expect(screen.getByTestId('profile-fullname-input').props.editable).toBe(false);
    expect(screen.queryByTestId('profile-save-button')).toBeNull();
  });

  it('preserves editing for APPROVED drivers', async () => {
    mockOnboardingState.profile = { ...baseProfile, onboardingStatus: 'APPROVED' };
    mockOnboardingState.isEditLocked = false;

    await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ProfileScreen updateProfileFn={jest.fn(async () => baseProfile)} />
      </SafeAreaProvider>,
    );

    expect(screen.queryByTestId('profile-locked-banner')).toBeNull();
    expect(screen.getByTestId('profile-save-button')).toBeTruthy();
  });
});
