import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { AxiosHeaders } from 'axios';
import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios';
import React from 'react';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { ToastProvider } from '@/components/toast-provider';
import { ComplianceDetailPage } from '@/features/compliance/compliance-detail-page';
import { CompliancePage } from '@/features/compliance/compliance-page';
import { DashboardPage } from '@/features/dashboard/dashboard-page';
import { DriverDetailPage } from '@/features/drivers/driver-detail-page';
import { apiClient } from '@/lib/api-client';

function axiosOk(
  config: InternalAxiosRequestConfig,
  data: unknown,
  meta: unknown = null,
) {
  return {
    config,
    data: { success: true, message: 'ok', data, meta },
    headers: new AxiosHeaders(),
    status: 200,
    statusText: 'OK',
  };
}

function withProviders(ui: ReactNode, initialPath = '/') {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <MemoryRouter initialEntries={[initialPath]}>{ui}</MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

const vehicleDocumentFixture = {
  id: 'doc-veh-1',
  driverProfileId: null,
  vehicleId: 'veh-1',
  documentType: 'VEHICLE_INSURANCE',
  status: 'PENDING',
  mimeType: 'application/pdf',
  sizeBytes: 2048,
  expiresAt: '2029-12-31T00:00:00.000Z',
  submittedAt: '2026-12-10T10:00:00.000Z',
  reviewedAt: null,
  rejectionReason: null,
  replacesDocumentId: null,
  createdAt: '2026-12-10T10:00:00.000Z',
  updatedAt: '2026-12-10T10:00:00.000Z',
  driverProfile: null,
  vehicle: {
    id: 'veh-1',
    registrationNumber: 'MH12XY9999',
    status: 'CURRENT',
    driver: {
      id: 'driver-1',
      name: 'Ramesh Kumar',
      user: { id: 'user-1', email: 'ramesh@example.com' },
    },
  },
  reviews: [],
};

describe('Admin Web driver onboarding and vehicle compliance rendering', () => {
  let originalAdapter: AxiosAdapter | undefined;

  afterEach(() => {
    if (originalAdapter) apiClient.defaults.adapter = originalAdapter;
  });

  it('renders vehicle-linked compliance documents in CompliancePage without crashing when driverProfile is null', async () => {
    originalAdapter = apiClient.defaults.adapter;
    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/admin/documents') {
        return axiosOk(
          config,
          { items: [vehicleDocumentFixture] },
          { pagination: { page: 1, limit: 20, total: 1, totalPages: 1 } },
        );
      }
      throw new Error(`Unexpected request: ${config.url}`);
    };

    withProviders(<CompliancePage />, '/compliance');
    expect(await screen.findByText('Ramesh Kumar')).toBeVisible();
    expect(screen.getByText('Vehicle: MH12XY9999')).toBeVisible();
  }, 15000);

  it('renders vehicle-linked compliance document detail without crashing when driverProfile is null', async () => {
    originalAdapter = apiClient.defaults.adapter;
    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/admin/documents/doc-veh-1') {
        return axiosOk(config, vehicleDocumentFixture);
      }
      throw new Error(`Unexpected request: ${config.url}`);
    };

    withProviders(
      <Routes>
        <Route path="/compliance/:documentId" element={<ComplianceDetailPage />} />
      </Routes>,
      '/compliance/doc-veh-1',
    );
    expect(await screen.findByText('Vehicle compliance document')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Ramesh Kumar' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'MH12XY9999' })).toBeVisible();
  });

  it('renders pending vehicle documents on the dashboard without crashing when driverProfile is null', async () => {
    originalAdapter = apiClient.defaults.adapter;
    const emptyPage = {
      data: { items: [] },
      meta: { pagination: { page: 1, limit: 5, total: 0, totalPages: 0 } },
    };

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/admin/documents' && config.params?.status === 'PENDING') {
        return axiosOk(
          config,
          { items: [vehicleDocumentFixture] },
          { pagination: { page: 1, limit: 5, total: 1, totalPages: 1 } },
        );
      }
      return axiosOk(config, emptyPage.data, emptyPage.meta);
    };

    withProviders(<DashboardPage />, '/dashboard');
    expect(await screen.findByText('Ramesh Kumar · MH12XY9999')).toBeVisible();
  });

  it('renders driver onboarding status, rejection reason, verification history, and surfaces approval errors', async () => {
    originalAdapter = apiClient.defaults.adapter;
    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/admin/drivers/driver-1') {
        return axiosOk(config, {
          id: 'driver-1',
          name: 'Ramesh Kumar',
          phone: '9876543210',
          address: '100 Main Rd',
          city: 'Pune',
          state: 'MH',
          country: 'India',
          postalCode: '411001',
          drivingExperienceYears: 0,
          languages: ['Hindi'],
          emergencyContactName: 'Suresh',
          emergencyContactPhone: '9876543211',
          onboardingStatus: 'PENDING_REVIEW',
          onboardingSubmittedAt: '2026-12-12T10:00:00.000Z',
          rejectionReason: 'Previous address mismatch',
          verifiedAt: null,
          createdAt: '2026-12-10T10:00:00.000Z',
          updatedAt: '2026-12-12T10:00:00.000Z',
          verificationStatus: 'PENDING',
          user: { id: 'user-1', email: 'ramesh@example.com', status: 'PENDING_VERIFICATION' },
          vehicles: [],
          documents: [],
          vehicleDocuments: [],
          verificationHistory: [
            {
              id: 'hist-1',
              decision: 'REJECTED',
              reason: 'Previous address mismatch',
              createdAt: '2026-12-11T10:00:00.000Z',
              actor: { id: 'admin-1', email: 'admin@example.com', role: 'SUPER_ADMIN' },
            },
          ],
          eligibility: {
            driverProfileId: 'driver-1',
            userId: 'user-1',
            accountStatus: 'PENDING_VERIFICATION',
            onboardingStatus: 'PENDING_REVIEW',
            profileComplete: true,
            missingProfileFields: [],
            driverDocuments: [],
            currentVehicle: null,
            vehicleDocuments: [],
            canSubmitOnboarding: true,
            submissionBlockers: [],
            canApproveVehicle: false,
            vehicleApprovalBlockers: ['No current vehicle registered'],
            canApproveDriverOnboarding: true,
            approvalBlockers: [],
            dispatchEligible: false,
            dispatchBlockers: ['Driver onboarding must be approved by an administrator'],
          },
          activity: [],
        });
      }
      if (config.url === '/admin/drivers/driver-1/verify') {
        throw {
          isAxiosError: true,
          response: {
            status: 409,
            data: { message: 'Current vehicle must be approved first' },
          },
        };
      }
      throw new Error(`Unexpected request: ${config.url}`);
    };

    withProviders(
      <Routes>
        <Route path="/drivers/:driverId" element={<DriverDetailPage />} />
      </Routes>,
      '/drivers/driver-1',
    );

    expect(await screen.findByText('PENDING REVIEW')).toBeVisible();
    expect(screen.getByText('Driver onboarding rejected')).toBeVisible();
    expect(screen.getAllByText('Previous address mismatch')).toHaveLength(2);
    expect(screen.getByText('Resubmitted for review')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Approve driver onboarding' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Verify' }));
    expect(await screen.findByText('Driver could not be updated')).toBeVisible();
    expect(screen.getByText('Current vehicle must be approved first')).toBeVisible();
  });
});
