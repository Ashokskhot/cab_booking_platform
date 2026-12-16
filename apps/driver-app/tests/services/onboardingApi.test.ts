import type { ApiClient } from '@/services/api/apiClient';
import { createOnboardingApi } from '@/services/onboarding/onboardingApi';
import type { CreateVehicleRequest } from '@/types/onboarding';

describe('onboardingApi', () => {
  const sampleVehicle: CreateVehicleRequest = {
    registrationNumber: 'MH12AB1234',
    vehicleType: 'SEDAN',
    manufacturer: 'Toyota',
    model: 'Etios',
    manufacturingYear: 2023,
    seatingCapacity: 4,
    fuelType: 'DIESEL',
    color: 'White',
  };

  it('calls profile, onboarding, and vehicle endpoints with exact methods, paths, and payloads', async () => {
    const requestMock = jest.fn(async (path: string) => ({ path }));
    const mockClient = {
      request: requestMock,
    } as unknown as ApiClient;

    const api = createOnboardingApi(mockClient);

    expect(await api.getProfile()).toEqual({ path: '/drivers/me/profile' });
    expect(requestMock).toHaveBeenLastCalledWith('/drivers/me/profile', {
      method: 'GET',
      requiresAuth: true,
    });

    await api.updateProfile({
      fullName: 'Alex Driver',
      city: 'Pune',
      drivingExperienceYears: 0,
    });
    expect(requestMock).toHaveBeenLastCalledWith('/drivers/me/profile', {
      method: 'PATCH',
      body: {
        fullName: 'Alex Driver',
        city: 'Pune',
        drivingExperienceYears: 0,
      },
      requiresAuth: true,
    });

    await api.getOnboardingStatus();
    expect(requestMock).toHaveBeenLastCalledWith('/drivers/me/onboarding', {
      method: 'GET',
      requiresAuth: true,
    });

    await api.submitOnboarding();
    expect(requestMock).toHaveBeenLastCalledWith('/drivers/me/onboarding/submit', {
      method: 'POST',
      requiresAuth: true,
    });

    await api.registerVehicle(sampleVehicle);
    expect(requestMock).toHaveBeenLastCalledWith('/drivers/me/vehicle', {
      method: 'POST',
      body: sampleVehicle,
      requiresAuth: true,
    });

    await api.getCurrentVehicle();
    expect(requestMock).toHaveBeenLastCalledWith('/drivers/me/vehicle', {
      method: 'GET',
      requiresAuth: true,
    });

    await api.updateCurrentVehicle({ color: 'Silver' });
    expect(requestMock).toHaveBeenLastCalledWith('/drivers/me/vehicle', {
      method: 'PATCH',
      body: { color: 'Silver' },
      requiresAuth: true,
    });

    await api.replaceVehicle({
      ...sampleVehicle,
      registrationNumber: 'MH12CD5678',
    });
    expect(requestMock).toHaveBeenLastCalledWith('/drivers/me/vehicle/replace', {
      method: 'POST',
      body: {
        ...sampleVehicle,
        registrationNumber: 'MH12CD5678',
      },
      requiresAuth: true,
    });

    await api.getVehicleHistory();
    expect(requestMock).toHaveBeenLastCalledWith('/drivers/me/vehicles/history', {
      method: 'GET',
      requiresAuth: true,
    });
  });
});
