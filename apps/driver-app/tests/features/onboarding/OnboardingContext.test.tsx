import { act, render, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';

import {
  OnboardingProvider,
  useOnboarding,
} from '@/features/onboarding/OnboardingContext';
import { ApiClientError } from '@/types/api';
import type { AuthStatus, AuthUser } from '@/types/auth';
import type {
  DriverOnboardingResponse,
  DriverProfileResponse,
  VehicleResponse,
} from '@/types/onboarding';

let mockAuthState: {
  status: AuthStatus;
  user: AuthUser | null;
  refreshCurrentUser: jest.Mock;
} = {
  status: 'authenticated',
  user: {
    id: 'u-1',
    email: 'driver1@example.com',
    role: 'DRIVER',
    status: 'PENDING_VERIFICATION',
  },
  refreshCurrentUser: jest.fn(async () => mockAuthState.user!),
};

jest.mock('@/features/auth/AuthContext', () => ({
  useAuth: () => mockAuthState,
}));

function makeOnboarding(
  onboardingStatus: DriverOnboardingResponse['onboardingStatus'] = 'PENDING_SUBMISSION',
): DriverOnboardingResponse {
  return {
    driverProfileId: 'dp-1',
    accountStatus: 'PENDING_VERIFICATION',
    onboardingStatus,
    onboardingSubmittedAt: null,
    rejectionReason: null,
    verifiedAt: null,
    verificationHistory: [],
    eligibility: {
      driverProfileId: 'dp-1',
      userId: 'u-1',
      accountStatus: 'PENDING_VERIFICATION',
      onboardingStatus,
      profileComplete: true,
      missingProfileFields: [],
      driverDocuments: [],
      currentVehicle: null,
      vehicleDocuments: [],
      canSubmitOnboarding: true,
      submissionBlockers: [],
      canApproveVehicle: false,
      vehicleApprovalBlockers: [],
      canApproveDriverOnboarding: false,
      approvalBlockers: [],
      dispatchEligible: false,
      dispatchBlockers: [],
    },
  };
}

const sampleProfile: DriverProfileResponse = {
  id: 'dp-1',
  fullName: 'Alex Driver',
  phone: '9876543210',
  profilePhotoRef: null,
  address: '100 Main St',
  city: 'Pune',
  state: 'MH',
  country: 'India',
  postalCode: '411001',
  drivingExperienceYears: 0,
  languages: ['English'],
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

const sampleVehicle: VehicleResponse = {
  id: 'v-1',
  registrationNumber: 'MH12AB1234',
  vehicleType: 'SEDAN',
  manufacturer: 'Toyota',
  model: 'Etios',
  manufacturingYear: 2023,
  seatingCapacity: 4,
  fuelType: 'DIESEL',
  color: 'White',
  status: 'CURRENT',
  verificationStatus: 'PENDING',
  verifiedAt: null,
  rejectionReason: null,
  replacesVehicleId: null,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  reviewHistory: [],
  documents: [],
};

function Probe({
  onCapture,
}: {
  onCapture: (ctx: ReturnType<typeof useOnboarding>) => void;
}) {
  const ctx = useOnboarding();
  onCapture(ctx);
  return (
    <Text testID="probe-status">
      {`${ctx.status}:${ctx.onboarding?.onboardingStatus ?? 'none'}:${ctx.vehicle?.registrationNumber ?? 'no-vehicle'}:${String(ctx.isEditLocked)}`}
    </Text>
  );
}

describe('OnboardingContext', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuthState = {
      status: 'authenticated',
      user: {
        id: 'u-1',
        email: 'driver1@example.com',
        role: 'DRIVER',
        status: 'PENDING_VERIFICATION',
      },
      refreshCurrentUser: jest.fn(async () => mockAuthState.user!),
    };
  });

  it('hydrates onboarding state and treats 404 current vehicle as null empty state', async () => {
    let latest!: ReturnType<typeof useOnboarding>;
    const services = {
      getOnboardingStatus: jest.fn(async () => makeOnboarding('PENDING_SUBMISSION')),
      getProfile: jest.fn(async () => sampleProfile),
      getCurrentVehicle: jest.fn(async () => {
        throw new ApiClientError({
          message: 'Current vehicle not found',
          statusCode: 404,
          code: 'NOT_FOUND',
        });
      }),
      listDriverDocuments: jest.fn(async () => []),
      listCurrentVehicleDocuments: jest.fn(async () => {
        throw new ApiClientError({
          message: 'Current vehicle not found',
          statusCode: 404,
          code: 'NOT_FOUND',
        });
      }),
    };

    await render(
      <OnboardingProvider services={services}>
        <Probe onCapture={(ctx) => { latest = ctx; }} />
      </OnboardingProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('probe-status').props.children).toBe(
        'ready:PENDING_SUBMISSION:no-vehicle:false',
      );
    });
    expect(latest.vehicle).toBeNull();
    expect(latest.vehicleDocuments).toEqual([]);
    expect(latest.resourceErrors).toEqual({});
  });

  it('handles partial API failures without hiding successfully loaded resources', async () => {
    let latest!: ReturnType<typeof useOnboarding>;
    const services = {
      getOnboardingStatus: jest.fn(async () => makeOnboarding('PENDING_REVIEW')),
      getProfile: jest.fn(async () => sampleProfile),
      getCurrentVehicle: jest.fn(async () => sampleVehicle),
      listDriverDocuments: jest.fn(async () => {
        throw new ApiClientError({
          message: 'Document service unavailable',
          statusCode: 503,
          code: 'HTTP_ERROR',
        });
      }),
      listCurrentVehicleDocuments: jest.fn(async () => []),
    };

    await render(
      <OnboardingProvider services={services}>
        <Probe onCapture={(ctx) => { latest = ctx; }} />
      </OnboardingProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('probe-status').props.children).toBe(
        'ready:PENDING_REVIEW:MH12AB1234:true',
      );
    });
    expect(latest.isEditLocked).toBe(true);
    expect(latest.resourceErrors.driverDocuments).toBe(
      'Document service unavailable',
    );
  });

  it('submits onboarding, refreshes user and state, and resets when user switches', async () => {
    let latest!: ReturnType<typeof useOnboarding>;
    const submittedResponse = makeOnboarding('PENDING_REVIEW');
    const services = {
      getOnboardingStatus: jest
        .fn()
        .mockResolvedValueOnce(makeOnboarding('PENDING_SUBMISSION'))
        .mockResolvedValue(submittedResponse),
      getProfile: jest.fn(async () => sampleProfile),
      getCurrentVehicle: jest.fn(async () => sampleVehicle),
      listDriverDocuments: jest.fn(async () => []),
      listCurrentVehicleDocuments: jest.fn(async () => []),
      submitOnboarding: jest.fn(async () => submittedResponse),
    };

    const { rerender } = await render(
      <OnboardingProvider services={services}>
        <Probe onCapture={(ctx) => { latest = ctx; }} />
      </OnboardingProvider>,
    );

    await waitFor(() => {
      expect(latest.status).toBe('ready');
    });

    await act(async () => {
      await latest.submitApplication();
    });

    expect(services.submitOnboarding).toHaveBeenCalledTimes(1);
    expect(mockAuthState.refreshCurrentUser).toHaveBeenCalledTimes(1);
    expect(latest.isEditLocked).toBe(true);

    // Switch authenticated user -> resets state and reloads for new user.
    mockAuthState = {
      ...mockAuthState,
      status: 'unauthenticated',
      user: null,
    };

    await rerender(
      <OnboardingProvider services={services}>
        <Probe onCapture={(ctx) => { latest = ctx; }} />
      </OnboardingProvider>,
    );

    expect(screen.getByTestId('probe-status').props.children).toBe(
      'idle:none:no-vehicle:false',
    );
  });
});
