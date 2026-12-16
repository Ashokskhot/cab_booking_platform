import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ReviewSubmitScreen } from '@/features/onboarding/screens/ReviewSubmitScreen';
import type { DriverOnboardingResponse } from '@/types/onboarding';

const mockReplace = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: mockReplace,
    back: jest.fn(),
    canGoBack: () => false,
  }),
}));

let mockOnboardingState: {
  onboarding: DriverOnboardingResponse | null;
  profile: null;
  vehicle: null;
  status: 'ready';
  error: string | null;
  isSubmitting: boolean;
  refreshAll: jest.Mock;
  submitApplication: jest.Mock;
};

jest.mock('@/features/onboarding/OnboardingContext', () => ({
  useOnboarding: () => mockOnboardingState,
}));

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

function makeOnboarding(
  onboardingStatus: DriverOnboardingResponse['onboardingStatus'],
  canSubmitOnboarding: boolean,
): DriverOnboardingResponse {
  return {
    driverProfileId: 'dp-1',
    accountStatus: onboardingStatus === 'REJECTED' ? 'REJECTED' : 'PENDING_VERIFICATION',
    onboardingStatus,
    onboardingSubmittedAt: null,
    rejectionReason: onboardingStatus === 'REJECTED' ? 'Fix address' : null,
    verifiedAt: null,
    verificationHistory: [],
    eligibility: {
      driverProfileId: 'dp-1',
      userId: 'u-1',
      accountStatus: onboardingStatus === 'REJECTED' ? 'REJECTED' : 'PENDING_VERIFICATION',
      onboardingStatus,
      profileComplete: canSubmitOnboarding,
      missingProfileFields: canSubmitOnboarding ? [] : ['address'],
      driverDocuments: [],
      currentVehicle: canSubmitOnboarding
        ? {
            id: 'v-1',
            registrationNumber: 'MH12AB1234',
            vehicleType: 'SEDAN',
            verificationStatus: 'PENDING',
            rejectionReason: null,
          }
        : null,
      vehicleDocuments: [],
      canSubmitOnboarding,
      submissionBlockers: canSubmitOnboarding
        ? []
        : ['Complete required profile fields: Address'],
      canApproveVehicle: false,
      vehicleApprovalBlockers: [],
      canApproveDriverOnboarding: false,
      approvalBlockers: [],
      dispatchEligible: false,
      dispatchBlockers: [],
    },
  };
}

describe('ReviewSubmitScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockOnboardingState = {
      onboarding: makeOnboarding('PENDING_SUBMISSION', false),
      profile: null,
      vehicle: null,
      status: 'ready',
      error: null,
      isSubmitting: false,
      refreshAll: jest.fn(async () => {}),
      submitApplication: jest.fn(async () => makeOnboarding('PENDING_REVIEW', false)),
    };
  });

  it('disables submission and shows blockers when backend canSubmitOnboarding is false', async () => {
    await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ReviewSubmitScreen />
      </SafeAreaProvider>,
    );

    expect(screen.getByTestId('review-blockers-card')).toBeTruthy();
    expect(screen.getByText(/Complete required profile fields: Address/)).toBeTruthy();

    const submitButton = screen.getByTestId('review-submit-button');
    expect(submitButton.props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(submitButton);
    expect(screen.queryByTestId('review-confirm-panel')).toBeNull();
  });

  it('confirms, submits eligible application, and navigates back to dashboard', async () => {
    mockOnboardingState.onboarding = makeOnboarding('PENDING_SUBMISSION', true);

    await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ReviewSubmitScreen />
      </SafeAreaProvider>,
    );

    await fireEvent.press(screen.getByTestId('review-submit-button'));
    expect(screen.getByTestId('review-confirm-panel')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('review-confirm-submit'));

    await waitFor(() => {
      expect(mockOnboardingState.submitApplication).toHaveBeenCalledTimes(1);
      expect(mockReplace).toHaveBeenCalledWith('/(protected)');
    });
  });

  it('supports REJECTED resubmission and hides submit action during PENDING_REVIEW', async () => {
    mockOnboardingState.onboarding = makeOnboarding('REJECTED', true);

    const { rerender } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ReviewSubmitScreen />
      </SafeAreaProvider>,
    );

    expect(screen.getByText('Resubmit Application')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('review-submit-button'));
    expect(screen.getByText('Confirm Resubmission')).toBeTruthy();

    mockOnboardingState.onboarding = makeOnboarding('PENDING_REVIEW', false);
    await rerender(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ReviewSubmitScreen />
      </SafeAreaProvider>,
    );

    expect(screen.queryByTestId('review-submit-button')).toBeNull();
  });
});
