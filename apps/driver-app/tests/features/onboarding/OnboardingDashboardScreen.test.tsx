import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { OnboardingDashboardScreen } from '@/features/onboarding/screens/OnboardingDashboardScreen';
import type {
  DriverOnboardingResponse,
  DriverProfileResponse,
  VehicleResponse,
} from '@/types/onboarding';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: () => false,
  }),
}));

const mockLogout = jest.fn(async () => {});
const mockRefreshUser = jest.fn(async () => ({
  id: 'u-1',
  email: 'driver@example.com',
  role: 'DRIVER' as const,
  status: 'PENDING_VERIFICATION' as const,
}));

jest.mock('@/features/auth/AuthContext', () => ({
  useAuth: () => ({
    status: 'authenticated',
    user: {
      id: 'u-1',
      email: 'driver@example.com',
      role: 'DRIVER',
      status: 'PENDING_VERIFICATION',
    },
    logout: mockLogout,
    refreshCurrentUser: mockRefreshUser,
  }),
}));

let mockOnboardingState: {
  onboarding: DriverOnboardingResponse | null;
  profile: DriverProfileResponse | null;
  vehicle: VehicleResponse | null;
  status: 'idle' | 'loading' | 'ready' | 'error';
  error: string | null;
  resourceErrors: Record<string, string>;
  isRefreshing: boolean;
  isEditLocked: boolean;
  refreshAll: jest.Mock;
};

jest.mock('@/features/onboarding/OnboardingContext', () => ({
  useOnboarding: () => mockOnboardingState,
}));

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

function makeOnboarding(
  status: DriverOnboardingResponse['onboardingStatus'],
  overrides: Partial<DriverOnboardingResponse> = {},
): DriverOnboardingResponse {
  return {
    driverProfileId: 'dp-1',
    accountStatus: status === 'APPROVED' ? 'ACTIVE' : 'PENDING_VERIFICATION',
    onboardingStatus: status,
    onboardingSubmittedAt: status === 'PENDING_REVIEW' ? '2026-12-10T00:00:00.000Z' : null,
    rejectionReason: status === 'REJECTED' ? 'Unclear driving licence photo' : null,
    verifiedAt: status === 'APPROVED' ? '2026-12-12T00:00:00.000Z' : null,
    verificationHistory: [],
    eligibility: {
      driverProfileId: 'dp-1',
      userId: 'u-1',
      accountStatus: status === 'APPROVED' ? 'ACTIVE' : 'PENDING_VERIFICATION',
      onboardingStatus: status,
      profileComplete: status !== 'PENDING_SUBMISSION',
      missingProfileFields: status === 'PENDING_SUBMISSION' ? ['address'] : [],
      driverDocuments: [
        {
          documentType: 'DRIVING_LICENCE',
          label: 'Driving licence',
          required: true,
          requiresExpiry: true,
          documentId: status === 'PENDING_SUBMISSION' ? null : 'doc-1',
          status: status === 'REJECTED' ? 'REJECTED' : status === 'PENDING_SUBMISSION' ? 'MISSING' : 'APPROVED',
          expiresAt: '2029-12-31T00:00:00.000Z',
          isExpired: false,
          rejectionReason: status === 'REJECTED' ? 'Blurry licence scan' : null,
          satisfiedForSubmission: status !== 'PENDING_SUBMISSION' && status !== 'REJECTED',
          satisfiedForApproval: status === 'APPROVED',
        },
      ],
      currentVehicle:
        status === 'PENDING_SUBMISSION'
          ? null
          : {
              id: 'v-1',
              registrationNumber: 'MH12AB1234',
              vehicleType: 'SEDAN',
              verificationStatus: status === 'APPROVED' ? 'APPROVED' : 'PENDING',
              rejectionReason: null,
            },
      vehicleDocuments: [],
      canSubmitOnboarding: false,
      submissionBlockers:
        status === 'PENDING_SUBMISSION' ? ['Complete required profile fields: Address'] : [],
      canApproveVehicle: false,
      vehicleApprovalBlockers: [],
      canApproveDriverOnboarding: false,
      approvalBlockers: [],
      dispatchEligible: false,
      dispatchBlockers:
        status === 'APPROVED' ? ['Vehicle insurance has expired'] : [],
    },
    ...overrides,
  };
}

describe('OnboardingDashboardScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockOnboardingState = {
      onboarding: makeOnboarding('PENDING_SUBMISSION'),
      profile: null,
      vehicle: null,
      status: 'ready',
      error: null,
      resourceErrors: {},
      isRefreshing: false,
      isEditLocked: false,
      refreshAll: jest.fn(async () => {}),
    };
  });

  it('renders PENDING_SUBMISSION blockers, recommended route, and trips empty state without fake trips', async () => {
    await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <OnboardingDashboardScreen />
      </SafeAreaProvider>,
    );

    expect(screen.getByTestId('submission-blockers-card')).toBeTruthy();
    expect(screen.getByText(/Complete required profile fields: Address/)).toBeTruthy();
    expect(screen.getByTestId('trips-empty-state')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('recommended-action-button'));
    expect(mockPush).toHaveBeenCalledWith('/(protected)/profile');
  });

  it('renders PENDING_REVIEW lock banner and submission date', async () => {
    mockOnboardingState.onboarding = makeOnboarding('PENDING_REVIEW');
    mockOnboardingState.isEditLocked = true;

    await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <OnboardingDashboardScreen />
      </SafeAreaProvider>,
    );

    expect(screen.getByText('Application Under Review')).toBeTruthy();
    expect(screen.getByText(/2026-12-10/)).toBeTruthy();
    expect(screen.queryByTestId('submission-blockers-card')).toBeNull();
  });

  it('renders REJECTED feedback and rejected document reasons prominently', async () => {
    mockOnboardingState.onboarding = makeOnboarding('REJECTED');

    await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <OnboardingDashboardScreen />
      </SafeAreaProvider>,
    );

    expect(screen.getByText('Action Required: Application Rejected')).toBeTruthy();
    expect(screen.getByText('Unclear driving licence photo')).toBeTruthy();
    expect(screen.getByTestId('rejected-items-summary')).toBeTruthy();
    expect(screen.getByText(/Blurry licence scan/)).toBeTruthy();
  });

  it('renders APPROVED status and backend dispatch eligibility & blockers without submit step', async () => {
    mockOnboardingState.onboarding = makeOnboarding('APPROVED');

    await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <OnboardingDashboardScreen />
      </SafeAreaProvider>,
    );

    expect(screen.getByTestId('dispatch-eligible-badge')).toBeTruthy();
    expect(screen.getByText(/Vehicle insurance has expired/)).toBeTruthy();
    expect(screen.queryByTestId('step-card-review')).toBeNull();
  });
});
