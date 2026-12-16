import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { VehicleScreen } from '@/features/onboarding/screens/VehicleScreen';
import type { VehicleResponse } from '@/types/onboarding';

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: () => false,
  }),
}));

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
  verificationStatus: 'REJECTED',
  verifiedAt: null,
  rejectionReason: 'Photo does not match plate',
  replacesVehicleId: null,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  reviewHistory: [],
  documents: [],
};

let mockOnboardingState: {
  vehicle: VehicleResponse | null;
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

describe('VehicleScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockOnboardingState = {
      vehicle: null,
      status: 'ready',
      resourceErrors: {},
      isEditLocked: false,
      refreshAll: jest.fn(async () => {}),
      syncAfterMutation: jest.fn(async () => {}),
    };
  });

  it('registers a vehicle when no current vehicle exists', async () => {
    const registerVehicleFn = jest.fn(async () => sampleVehicle);

    await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <VehicleScreen registerVehicleFn={registerVehicleFn} />
      </SafeAreaProvider>,
    );

    await fireEvent.changeText(screen.getByTestId('vehicle-reg-input'), 'mh12 cd 9999');
    await fireEvent.changeText(screen.getByTestId('vehicle-manufacturer-input'), 'Toyota');
    await fireEvent.changeText(screen.getByTestId('vehicle-model-input'), 'Innova');
    await fireEvent.changeText(screen.getByTestId('vehicle-year-input'), '2024');
    await fireEvent.changeText(screen.getByTestId('vehicle-seats-input'), '6');
    await fireEvent.changeText(screen.getByTestId('vehicle-color-input'), 'Silver');
    await fireEvent.press(screen.getByTestId('vehicle-type-SUV'));
    await fireEvent.press(screen.getByTestId('vehicle-fuel-DIESEL'));

    await fireEvent.press(screen.getByTestId('vehicle-submit-button'));

    await waitFor(() => {
      expect(registerVehicleFn).toHaveBeenCalledWith({
        registrationNumber: 'MH12 CD 9999',
        vehicleType: 'SUV',
        manufacturer: 'Toyota',
        model: 'Innova',
        manufacturingYear: 2024,
        seatingCapacity: 6,
        fuelType: 'DIESEL',
        color: 'Silver',
      });
    });
    expect(mockOnboardingState.syncAfterMutation).toHaveBeenCalledTimes(1);
  });

  it('displays rejection reason, warns before updating, and confirms update', async () => {
    mockOnboardingState.vehicle = sampleVehicle;
    const updateCurrentVehicleFn = jest.fn(async () => sampleVehicle);

    await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <VehicleScreen updateCurrentVehicleFn={updateCurrentVehicleFn} />
      </SafeAreaProvider>,
    );

    expect(screen.getByTestId('vehicle-rejection-reason')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('vehicle-color-input'), 'Black');
    await fireEvent.press(screen.getByTestId('vehicle-submit-button'));

    expect(screen.getByTestId('vehicle-confirm-panel')).toBeTruthy();
    expect(updateCurrentVehicleFn).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId('vehicle-confirm-proceed'));

    await waitFor(() => {
      expect(updateCurrentVehicleFn).toHaveBeenCalledWith(
        expect.objectContaining({ color: 'Black' }),
      );
    });
  });

  it('supports separate vehicle replacement and collapsible vehicle history', async () => {
    mockOnboardingState.vehicle = { ...sampleVehicle, verificationStatus: 'APPROVED', rejectionReason: null };
    const replaceVehicleFn = jest.fn(async () => ({
      ...sampleVehicle,
      id: 'v-2',
      registrationNumber: 'MH12XY8888',
    }));
    const getVehicleHistoryFn = jest.fn(async () => [
      { ...sampleVehicle, status: 'REPLACED' as const },
    ]);

    await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <VehicleScreen
          replaceVehicleFn={replaceVehicleFn}
          getVehicleHistoryFn={getVehicleHistoryFn}
        />
      </SafeAreaProvider>,
    );

    await fireEvent.press(screen.getByTestId('enter-replace-mode-button'));
    expect(screen.getByTestId('vehicle-replace-notice')).toBeTruthy();

    // Using same registration number must fail validation.
    await fireEvent.changeText(screen.getByTestId('vehicle-reg-input'), 'MH12AB1234');
    await fireEvent.changeText(screen.getByTestId('vehicle-manufacturer-input'), 'Honda');
    await fireEvent.changeText(screen.getByTestId('vehicle-model-input'), 'City');
    await fireEvent.changeText(screen.getByTestId('vehicle-year-input'), '2024');
    await fireEvent.changeText(screen.getByTestId('vehicle-seats-input'), '4');
    await fireEvent.changeText(screen.getByTestId('vehicle-color-input'), 'Blue');
    await fireEvent.press(screen.getByTestId('vehicle-submit-button'));
    expect(
      screen.getByText('Replacement vehicle must use a different registration number.'),
    ).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId('vehicle-reg-input'), 'MH12XY8888');
    await fireEvent.press(screen.getByTestId('vehicle-submit-button'));
    await fireEvent.press(screen.getByTestId('vehicle-confirm-proceed'));

    await waitFor(() => {
      expect(replaceVehicleFn).toHaveBeenCalledWith(
        expect.objectContaining({ registrationNumber: 'MH12XY8888' }),
      );
    });

    await fireEvent.press(screen.getByTestId('toggle-vehicle-history-button'));
    await waitFor(() => {
      expect(getVehicleHistoryFn).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId('history-vehicle-v-1')).toBeTruthy();
    });
  });

  it('locks vehicle form and hides edit/replace buttons during PENDING_REVIEW', async () => {
    mockOnboardingState.vehicle = sampleVehicle;
    mockOnboardingState.isEditLocked = true;

    await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <VehicleScreen />
      </SafeAreaProvider>,
    );

    expect(screen.getByTestId('vehicle-locked-banner')).toBeTruthy();
    expect(screen.getByTestId('vehicle-reg-input').props.editable).toBe(false);
    expect(screen.queryByTestId('vehicle-submit-button')).toBeNull();
    expect(screen.queryByTestId('enter-replace-mode-button')).toBeNull();
  });
});
