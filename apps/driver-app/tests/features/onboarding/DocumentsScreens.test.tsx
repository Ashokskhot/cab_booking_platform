import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { PersonalDocumentsScreen } from '@/features/onboarding/screens/PersonalDocumentsScreen';
import { VehicleDocumentsScreen } from '@/features/onboarding/screens/VehicleDocumentsScreen';
import type {
  ComplianceDocumentResponse,
  DriverOnboardingResponse,
  VehicleResponse,
} from '@/types/onboarding';

const mockPush = jest.fn();

jest.mock('@react-native-community/datetimepicker', () => {
  const React = jest.requireActual('react') as typeof import('react');
  const { Pressable, Text, View } = jest.requireActual(
    'react-native',
  ) as typeof import('react-native');

  return {
    __esModule: true,
    default: function MockDateTimePicker(props: {
      testID?: string;
      onValueChange?: (
        event: { nativeEvent: { timestamp: number; utcOffset: number } },
        date: Date,
      ) => void;
      onDismiss?: () => void;
    }) {
      return React.createElement(
        View,
        { testID: props.testID ?? 'mock-native-date-picker' },
        React.createElement(
          Pressable,
          {
            testID: `${props.testID}-pick-past`,
            onPress: () => {
              const past = new Date(2020, 0, 1, 12, 0, 0, 0);
              props.onValueChange?.(
                { nativeEvent: { timestamp: past.getTime(), utcOffset: 0 } },
                past,
              );
            },
          },
          React.createElement(Text, null, 'Pick Past Date'),
        ),
        React.createElement(
          Pressable,
          {
            testID: `${props.testID}-pick-future`,
            onPress: () => {
              const future = new Date(2029, 11, 31, 12, 0, 0, 0);
              props.onValueChange?.(
                { nativeEvent: { timestamp: future.getTime(), utcOffset: 0 } },
                future,
              );
            },
          },
          React.createElement(Text, null, 'Pick Future Date'),
        ),
        React.createElement(
          Pressable,
          {
            testID: `${props.testID}-dismiss`,
            onPress: () => {
              props.onDismiss?.();
            },
          },
          React.createElement(Text, null, 'Cancel Date'),
        ),
      );
    },
  };
});

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: () => false,
  }),
}));

let mockOnboardingState: {
  onboarding: DriverOnboardingResponse | null;
  vehicle: VehicleResponse | null;
  driverDocuments: ComplianceDocumentResponse[];
  vehicleDocuments: ComplianceDocumentResponse[];
  status: 'ready';
  resourceErrors: Record<string, string>;
  isEditLocked: boolean;
  refreshAll: jest.Mock;
  syncAfterMutation: jest.Mock;
};

jest.mock('@/features/onboarding/OnboardingContext', () => ({
  useOnboarding: () => mockOnboardingState,
}));

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

function makeBaseOnboarding(hasVehicle = true): DriverOnboardingResponse {
  return {
    driverProfileId: 'dp-1',
    accountStatus: 'REJECTED',
    onboardingStatus: 'REJECTED',
    onboardingSubmittedAt: null,
    rejectionReason: 'Document rejected',
    verifiedAt: null,
    verificationHistory: [],
    eligibility: {
      driverProfileId: 'dp-1',
      userId: 'u-1',
      accountStatus: 'REJECTED',
      onboardingStatus: 'REJECTED',
      profileComplete: true,
      missingProfileFields: [],
      driverDocuments: [
        {
          documentType: 'DRIVING_LICENCE',
          label: 'Driving licence',
          required: true,
          requiresExpiry: true,
          documentId: 'doc-dl',
          status: 'REJECTED',
          expiresAt: '2029-12-31T00:00:00.000Z',
          isExpired: false,
          rejectionReason: 'Licence number cropped',
          satisfiedForSubmission: false,
          satisfiedForApproval: false,
        },
        {
          documentType: 'IDENTITY_PROOF',
          label: 'Identity proof',
          required: true,
          requiresExpiry: false,
          documentId: null,
          status: 'MISSING',
          expiresAt: null,
          isExpired: false,
          rejectionReason: null,
          satisfiedForSubmission: false,
          satisfiedForApproval: false,
        },
      ],
      currentVehicle: hasVehicle
        ? {
            id: 'v-1',
            registrationNumber: 'MH12AB1234',
            vehicleType: 'SEDAN',
            verificationStatus: 'PENDING',
            rejectionReason: null,
          }
        : null,
      vehicleDocuments: [
        {
          documentType: 'VEHICLE_REGISTRATION',
          label: 'Vehicle registration (RC)',
          required: true,
          requiresExpiry: false,
          documentId: null,
          status: 'MISSING',
          expiresAt: null,
          isExpired: false,
          rejectionReason: null,
          satisfiedForSubmission: false,
          satisfiedForApproval: false,
        },
        {
          documentType: 'VEHICLE_INSURANCE',
          label: 'Vehicle insurance',
          required: true,
          requiresExpiry: true,
          documentId: null,
          status: 'MISSING',
          expiresAt: null,
          isExpired: false,
          rejectionReason: null,
          satisfiedForSubmission: false,
          satisfiedForApproval: false,
        },
      ],
      canSubmitOnboarding: false,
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

describe('PersonalDocumentsScreen & VehicleDocumentsScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockOnboardingState = {
      onboarding: makeBaseOnboarding(true),
      vehicle: {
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
      },
      driverDocuments: [],
      vehicleDocuments: [],
      status: 'ready',
      resourceErrors: {},
      isEditLocked: false,
      refreshAll: jest.fn(async () => {}),
      syncAfterMutation: jest.fn(async () => {}),
    };
  });

  it('shows rejection reason, handles permission denial & cancellation, validates expiry, and uploads document', async () => {
    const uploadDriverDocumentFn = jest.fn(async (input) => {
      input.onStatusChange?.('validating');
      input.onStatusChange?.('uploading');
      input.onStatusChange?.('completed');
      return { id: 'doc-new' } as ComplianceDocumentResponse;
    });

    const pickers = {
      pickDocument: jest
        .fn()
        .mockResolvedValueOnce({ status: 'canceled' })
        .mockResolvedValueOnce({
          status: 'picked',
          asset: {
            uri: 'file:///cache/dl-new.pdf',
            name: 'dl-new.pdf',
            mimeType: 'application/pdf',
            size: 4096,
          },
        }),
      pickImage: jest.fn(async () => ({
        status: 'permission_denied' as const,
        message: 'Photo library access denied',
      })),
      captureCamera: jest.fn(async () => ({ status: 'canceled' as const })),
    };

    await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <PersonalDocumentsScreen
          uploadDriverDocumentFn={uploadDriverDocumentFn}
          pickers={pickers}
        />
      </SafeAreaProvider>,
    );

    expect(screen.getByTestId('doc-DRIVING_LICENCE-rejection')).toBeTruthy();
    expect(screen.getByText('Licence number cropped')).toBeTruthy();

    // Permission denied displays message cleanly.
    await fireEvent.press(screen.getByTestId('doc-DRIVING_LICENCE-pick-library'));
    expect(screen.getByText('Photo library access denied')).toBeTruthy();

    // Cancel keeps state clean.
    await fireEvent.press(screen.getByTestId('doc-DRIVING_LICENCE-pick-file'));
    expect(screen.queryByTestId('doc-DRIVING_LICENCE-selected-preview')).toBeNull();

    // Existing expiry displays in DD MMM YYYY format; non-expiry docs do not render an expiry picker.
    expect(screen.getByText('Expires: 31 Dec 2029')).toBeTruthy();
    expect(screen.getByText('31 Dec 2029')).toBeTruthy();
    expect(screen.queryByTestId('doc-IDENTITY_PROOF-expiry-input')).toBeNull();

    // Valid pick -> test picker cancellation keeps previous date, past date rejection, then valid upload.
    await fireEvent.press(screen.getByTestId('doc-DRIVING_LICENCE-pick-file'));
    expect(screen.getByTestId('doc-DRIVING_LICENCE-selected-preview')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('doc-DRIVING_LICENCE-expiry-input'));
    await fireEvent.press(
      screen.getByTestId('doc-DRIVING_LICENCE-expiry-native-picker-dismiss'),
    );
    expect(screen.getByText('31 Dec 2029')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('doc-DRIVING_LICENCE-expiry-input'));
    await fireEvent.press(
      screen.getByTestId('doc-DRIVING_LICENCE-expiry-native-picker-pick-past'),
    );
    expect(screen.getByText('01 Jan 2020')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('doc-DRIVING_LICENCE-upload-button'));
    expect(screen.getByTestId('doc-DRIVING_LICENCE-error')).toBeTruthy();
    expect(uploadDriverDocumentFn).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId('doc-DRIVING_LICENCE-expiry-input'));
    await fireEvent.press(
      screen.getByTestId('doc-DRIVING_LICENCE-expiry-native-picker-pick-future'),
    );
    expect(screen.getByText('31 Dec 2029')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('doc-DRIVING_LICENCE-upload-button'));

    await waitFor(() => {
      expect(uploadDriverDocumentFn).toHaveBeenCalledWith(
        expect.objectContaining({
          documentType: 'DRIVING_LICENCE',
          expiresAt: '2029-12-31',
        }),
      );
      expect(uploadDriverDocumentFn).toHaveBeenCalledTimes(1);
      expect(mockOnboardingState.syncAfterMutation).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByTestId('doc-DRIVING_LICENCE-success')).toBeTruthy();
  });

  it('allows replacing only REJECTED personal documents during PENDING_REVIEW while locking APPROVED and PENDING documents', async () => {
    const uploadDriverDocumentFn = jest.fn(async () => ({
      id: 'doc-dl-replaced',
    }) as ComplianceDocumentResponse);

    const underReviewOnboarding = makeBaseOnboarding(true);
    underReviewOnboarding.accountStatus = 'PENDING_VERIFICATION';
    underReviewOnboarding.onboardingStatus = 'PENDING_REVIEW';
    underReviewOnboarding.rejectionReason = null;
    underReviewOnboarding.eligibility.driverDocuments = [
      {
        documentType: 'DRIVING_LICENCE',
        label: 'Driving licence',
        required: true,
        requiresExpiry: true,
        documentId: 'doc-dl',
        status: 'REJECTED',
        expiresAt: '2029-12-31T00:00:00.000Z',
        isExpired: false,
        rejectionReason: 'Licence number cropped',
        satisfiedForSubmission: false,
        satisfiedForApproval: false,
      },
      {
        documentType: 'IDENTITY_PROOF',
        label: 'Identity proof',
        required: true,
        requiresExpiry: false,
        documentId: 'doc-id',
        status: 'APPROVED',
        expiresAt: null,
        isExpired: false,
        rejectionReason: null,
        satisfiedForSubmission: true,
        satisfiedForApproval: true,
      },
    ];
    mockOnboardingState.onboarding = underReviewOnboarding;
    mockOnboardingState.isEditLocked = true;
    mockOnboardingState.driverDocuments = [
      {
        id: 'doc-opt-pan',
        driverProfileId: 'dp-1',
        vehicleId: null,
        documentType: 'PAN',
        status: 'PENDING',
        mimeType: 'application/pdf',
        sizeBytes: 1024,
        expiresAt: null,
        submittedAt: '2026-12-10T00:00:00.000Z',
        reviewedAt: null,
        rejectionReason: null,
        replacesDocumentId: null,
        createdAt: '2026-12-10T00:00:00.000Z',
        updatedAt: '2026-12-10T00:00:00.000Z',
      },
    ];

    const pickers = {
      pickDocument: jest.fn(async () => ({
        status: 'picked' as const,
        asset: {
          uri: 'file:///cache/dl-fixed.pdf',
          name: 'dl-fixed.pdf',
          mimeType: 'application/pdf',
          size: 2048,
        },
      })),
    };

    const { rerender } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <PersonalDocumentsScreen
          uploadDriverDocumentFn={uploadDriverDocumentFn}
          pickers={pickers}
        />
      </SafeAreaProvider>,
    );

    expect(screen.getByTestId('personal-docs-locked-banner')).toBeTruthy();

    // APPROVED IDENTITY_PROOF stays read-only.
    expect(screen.getByTestId('doc-IDENTITY_PROOF-locked')).toBeTruthy();
    expect(screen.queryByTestId('doc-IDENTITY_PROOF-pick-file')).toBeNull();

    // PENDING optional PAN stays read-only when expanded.
    await fireEvent.press(screen.getByTestId('toggle-optional-driver-docs'));
    expect(screen.getByTestId('doc-PAN-locked')).toBeTruthy();
    expect(screen.queryByTestId('doc-PAN-pick-file')).toBeNull();

    // REJECTED DRIVING_LICENCE keeps rejection reason visible and shows Replace Document action.
    expect(screen.getByTestId('doc-DRIVING_LICENCE-rejection')).toBeTruthy();
    expect(screen.getByText('Licence number cropped')).toBeTruthy();
    expect(screen.queryByTestId('doc-DRIVING_LICENCE-locked')).toBeNull();
    expect(screen.getByText('Replace Document')).toBeTruthy();

    // Replacing the rejected document uploads and refreshes document state.
    await fireEvent.press(screen.getByTestId('doc-DRIVING_LICENCE-pick-file'));
    await fireEvent.press(screen.getByTestId('doc-DRIVING_LICENCE-upload-button'));

    await waitFor(() => {
      expect(uploadDriverDocumentFn).toHaveBeenCalledTimes(1);
      expect(mockOnboardingState.syncAfterMutation).toHaveBeenCalledTimes(1);
    });

    // Once refreshed to PENDING, card becomes read-only.
    underReviewOnboarding.eligibility.driverDocuments[0] = {
      ...underReviewOnboarding.eligibility.driverDocuments[0]!,
      status: 'PENDING',
      rejectionReason: null,
    };
    await rerender(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <PersonalDocumentsScreen
          uploadDriverDocumentFn={uploadDriverDocumentFn}
          pickers={pickers}
        />
      </SafeAreaProvider>,
    );
    expect(screen.getByTestId('doc-DRIVING_LICENCE-locked')).toBeTruthy();
    expect(screen.queryByTestId('doc-DRIVING_LICENCE-pick-file')).toBeNull();
  });

  it('allows replacing only REJECTED vehicle documents during PENDING_REVIEW', async () => {
    const uploadVehicleDocumentFn = jest.fn(async () => ({
      id: 'vdoc-ins-new',
    }) as ComplianceDocumentResponse);

    const underReviewOnboarding = makeBaseOnboarding(true);
    underReviewOnboarding.accountStatus = 'PENDING_VERIFICATION';
    underReviewOnboarding.onboardingStatus = 'PENDING_REVIEW';
    underReviewOnboarding.rejectionReason = null;
    underReviewOnboarding.eligibility.vehicleDocuments = [
      {
        documentType: 'VEHICLE_REGISTRATION',
        label: 'Vehicle registration (RC)',
        required: true,
        requiresExpiry: false,
        documentId: 'vdoc-rc',
        status: 'APPROVED',
        expiresAt: null,
        isExpired: false,
        rejectionReason: null,
        satisfiedForSubmission: true,
        satisfiedForApproval: true,
      },
      {
        documentType: 'VEHICLE_INSURANCE',
        label: 'Vehicle insurance',
        required: true,
        requiresExpiry: true,
        documentId: 'vdoc-ins',
        status: 'REJECTED',
        expiresAt: '2030-01-01T00:00:00.000Z',
        isExpired: false,
        rejectionReason: 'Policy page blurry',
        satisfiedForSubmission: false,
        satisfiedForApproval: false,
      },
    ];
    mockOnboardingState.onboarding = underReviewOnboarding;
    mockOnboardingState.isEditLocked = true;

    await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <VehicleDocumentsScreen
          uploadVehicleDocumentFn={uploadVehicleDocumentFn}
          pickers={{
            pickDocument: jest.fn(async () => ({
              status: 'picked' as const,
              asset: {
                uri: 'content://media/ins-new.pdf',
                name: 'ins-new.pdf',
                mimeType: 'application/pdf',
                size: 2048,
              },
            })),
          }}
        />
      </SafeAreaProvider>,
    );

    expect(screen.getByTestId('vehicle-docs-locked-banner')).toBeTruthy();
    expect(screen.getByTestId('doc-VEHICLE_REGISTRATION-locked')).toBeTruthy();
    expect(screen.queryByTestId('doc-VEHICLE_REGISTRATION-pick-file')).toBeNull();

    expect(screen.getByTestId('doc-VEHICLE_INSURANCE-rejection')).toBeTruthy();
    expect(screen.getByText('Policy page blurry')).toBeTruthy();
    expect(screen.getByText('Replace Document')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('doc-VEHICLE_INSURANCE-pick-file'));
    await fireEvent.press(screen.getByTestId('doc-VEHICLE_INSURANCE-upload-button'));

    await waitFor(() => {
      expect(uploadVehicleDocumentFn).toHaveBeenCalledTimes(1);
      expect(mockOnboardingState.syncAfterMutation).toHaveBeenCalledTimes(1);
    });
  });

  it('shows EmptyState on VehicleDocumentsScreen when driver has no current vehicle', async () => {
    mockOnboardingState.vehicle = null;
    mockOnboardingState.onboarding = makeBaseOnboarding(false);

    await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <VehicleDocumentsScreen />
      </SafeAreaProvider>,
    );

    expect(screen.getByTestId('vehicle-docs-no-vehicle')).toBeTruthy();
    await fireEvent.press(screen.getByText('Register Vehicle'));
    expect(mockPush).toHaveBeenCalledWith('/(protected)/vehicle');
  });

  it('renders vehicle document upload cards and locks during PENDING_REVIEW', async () => {
    const uploadVehicleDocumentFn = jest.fn(async () => ({
      id: 'vdoc-1',
    }) as ComplianceDocumentResponse);

    const { rerender } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <VehicleDocumentsScreen
          uploadVehicleDocumentFn={uploadVehicleDocumentFn}
          pickers={{
            pickDocument: jest.fn(async () => ({
              status: 'picked' as const,
              asset: {
                uri: 'content://media/rc.pdf',
                name: 'rc.pdf',
                mimeType: 'application/pdf',
                size: 1024,
              },
            })),
          }}
        />
      </SafeAreaProvider>,
    );

    await fireEvent.press(screen.getByTestId('doc-VEHICLE_REGISTRATION-pick-file'));
    await fireEvent.press(screen.getByTestId('doc-VEHICLE_REGISTRATION-upload-button'));

    await waitFor(() => {
      expect(uploadVehicleDocumentFn).toHaveBeenCalledTimes(1);
    });

    mockOnboardingState.isEditLocked = true;
    await rerender(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <VehicleDocumentsScreen />
      </SafeAreaProvider>,
    );

    expect(screen.getByTestId('vehicle-docs-locked-banner')).toBeTruthy();
    expect(screen.queryByTestId('doc-VEHICLE_REGISTRATION-pick-file')).toBeNull();
  });
});
