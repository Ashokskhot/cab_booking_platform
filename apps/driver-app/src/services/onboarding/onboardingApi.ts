import { apiClient, type ApiClient } from '@/services/api/apiClient';
import type {
  CreateVehicleRequest,
  DriverOnboardingResponse,
  DriverProfileResponse,
  UpdateDriverProfileRequest,
  UpdateVehicleRequest,
  VehicleResponse,
} from '@/types/onboarding';

export function createOnboardingApi(client: ApiClient = apiClient) {
  return {
    getProfile(): Promise<DriverProfileResponse> {
      return client.request<DriverProfileResponse>('/drivers/me/profile', {
        method: 'GET',
        requiresAuth: true,
      });
    },

    updateProfile(
      payload: UpdateDriverProfileRequest,
    ): Promise<DriverProfileResponse> {
      return client.request<DriverProfileResponse>('/drivers/me/profile', {
        method: 'PATCH',
        body: payload,
        requiresAuth: true,
      });
    },

    getOnboardingStatus(): Promise<DriverOnboardingResponse> {
      return client.request<DriverOnboardingResponse>('/drivers/me/onboarding', {
        method: 'GET',
        requiresAuth: true,
      });
    },

    submitOnboarding(): Promise<DriverOnboardingResponse> {
      return client.request<DriverOnboardingResponse>(
        '/drivers/me/onboarding/submit',
        {
          method: 'POST',
          requiresAuth: true,
        },
      );
    },

    registerVehicle(payload: CreateVehicleRequest): Promise<VehicleResponse> {
      return client.request<VehicleResponse>('/drivers/me/vehicle', {
        method: 'POST',
        body: payload,
        requiresAuth: true,
      });
    },

    getCurrentVehicle(): Promise<VehicleResponse> {
      return client.request<VehicleResponse>('/drivers/me/vehicle', {
        method: 'GET',
        requiresAuth: true,
      });
    },

    updateCurrentVehicle(
      payload: UpdateVehicleRequest,
    ): Promise<VehicleResponse> {
      return client.request<VehicleResponse>('/drivers/me/vehicle', {
        method: 'PATCH',
        body: payload,
        requiresAuth: true,
      });
    },

    replaceVehicle(payload: CreateVehicleRequest): Promise<VehicleResponse> {
      return client.request<VehicleResponse>('/drivers/me/vehicle/replace', {
        method: 'POST',
        body: payload,
        requiresAuth: true,
      });
    },

    getVehicleHistory(): Promise<VehicleResponse[]> {
      return client.request<VehicleResponse[]>('/drivers/me/vehicles/history', {
        method: 'GET',
        requiresAuth: true,
      });
    },
  };
}

export const onboardingApi = createOnboardingApi();
