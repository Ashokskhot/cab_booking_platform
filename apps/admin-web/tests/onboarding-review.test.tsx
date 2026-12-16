import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AxiosHeaders } from 'axios';
import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios';
import React from 'react';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConfirmationDialog } from '@/components/confirmation-dialog';
import { ToastProvider } from '@/components/toast-provider';
import { ComplianceDetailPage } from '@/features/compliance/compliance-detail-page';
import { CompliancePage } from '@/features/compliance/compliance-page';
import { DashboardPage } from '@/features/dashboard/dashboard-page';
import { DriverDetailPage } from '@/features/drivers/driver-detail-page';
import { DriversPage } from '@/features/drivers/drivers-page';
import { VehicleDetailPage } from '@/features/vehicles/vehicle-detail-page';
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
    vi.restoreAllMocks();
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

  it('renders authenticated image preview with cleanup, replacement lineage, expired pending guard, and extension filename on download', async () => {
    originalAdapter = apiClient.defaults.adapter;
    const createObjectUrlSpy = vi.fn(() => 'blob:mock-doc-url');
    const revokeObjectUrlSpy = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: createObjectUrlSpy,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: revokeObjectUrlSpy,
    });

    const blob = new Blob(['png-bytes'], { type: 'image/png' });
    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/admin/documents/doc-rep-2') {
        return axiosOk(config, {
          ...vehicleDocumentFixture,
          id: 'doc-rep-2',
          documentType: 'DRIVING_LICENCE',
          mimeType: 'image/png',
          expiresAt: '2020-01-01T00:00:00.000Z',
          replacesDocumentId: 'doc-old-1',
          replaces: {
            id: 'doc-old-1',
            status: 'REPLACED',
            rejectionReason: 'Photo was cropped',
            submittedAt: '2026-12-09T10:00:00.000Z',
            reviewedAt: '2026-12-10T08:00:00.000Z',
          },
          replacedBy: null,
        });
      }
      if (config.url === '/admin/documents/doc-rep-2/content') {
        return {
          config,
          data: blob,
          headers: new AxiosHeaders(),
          status: 200,
          statusText: 'OK',
        };
      }
      throw new Error(`Unexpected request: ${config.url}`);
    };

    const anchorClickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const originalCreateElement = document.createElement.bind(document);
    let createdAnchor: HTMLAnchorElement | null = null;
    vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
      const el = originalCreateElement(tagName);
      if (tagName.toLowerCase() === 'a') {
        createdAnchor = el as HTMLAnchorElement;
      }
      return el;
    });

    const view = withProviders(
      <Routes>
        <Route path="/compliance/:documentId" element={<ComplianceDetailPage />} />
      </Routes>,
      '/compliance/doc-rep-2',
    );

    const previewImg = await screen.findByAltText('DRIVING LICENCE preview');
    expect(previewImg).toHaveAttribute('src', 'blob:mock-doc-url');
    expect(screen.getByText('Previous rejection feedback')).toBeVisible();
    expect(screen.getByText('Photo was cropped')).toBeVisible();
    expect(screen.getByRole('link', { name: 'View previous submission (REPLACED)' })).toHaveAttribute(
      'href',
      '/compliance/doc-old-1',
    );
    expect(screen.getByText('Document expired')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Approve document' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Download securely' }));
    await screen.findByText('Document download started');
    expect(anchorClickSpy).toHaveBeenCalled();
    expect(createdAnchor?.getAttribute('download')).toBe('compliance-document-driving-licence-doc-rep-2.png');

    view.unmount();
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:mock-doc-url');
  });

  it('renders authenticated PDF iframe preview cleanly', async () => {
    originalAdapter = apiClient.defaults.adapter;
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: vi.fn(() => 'blob:mock-pdf-url'),
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: vi.fn(),
    });

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/admin/documents/doc-veh-1') {
        return axiosOk(config, vehicleDocumentFixture);
      }
      if (config.url === '/admin/documents/doc-veh-1/content') {
        return {
          config,
          data: new Blob(['%PDF-1.7'], { type: 'application/pdf' }),
          headers: new AxiosHeaders(),
          status: 200,
          statusText: 'OK',
        };
      }
      throw new Error(`Unexpected request: ${config.url}`);
    };

    withProviders(
      <Routes>
        <Route path="/compliance/:documentId" element={<ComplianceDetailPage />} />
      </Routes>,
      '/compliance/doc-veh-1',
    );

    const frame = await screen.findByTitle('VEHICLE INSURANCE preview');
    expect(frame.tagName).toBe('IFRAME');
    expect(frame).toHaveAttribute('src', 'blob:mock-pdf-url');
  });

  it('invalidates cached driver query on vehicle approval, renders vehicle lineage links, and shows document rejection reasons', async () => {
    originalAdapter = apiClient.defaults.adapter;
    let driverFetches = 0;
    let vehicleVerificationStatus: 'PENDING' | 'APPROVED' = 'PENDING';

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/admin/drivers/driver-1') {
        driverFetches += 1;
        return axiosOk(config, {
          id: 'driver-1',
          name: 'Ramesh Kumar',
          phone: '9876543210',
          address: '100 Main Rd',
          city: 'Pune',
          state: 'MH',
          country: 'India',
          postalCode: '411001',
          drivingExperienceYears: 4,
          languages: ['Hindi'],
          emergencyContactName: 'Suresh',
          emergencyContactPhone: '9876543211',
          onboardingStatus: 'PENDING_REVIEW',
          onboardingSubmittedAt: '2026-12-12T10:00:00.000Z',
          rejectionReason: null,
          verifiedAt: null,
          createdAt: '2026-12-10T10:00:00.000Z',
          updatedAt: '2026-12-12T10:00:00.000Z',
          verificationStatus: 'PENDING',
          user: { id: 'user-1', email: 'ramesh@example.com', status: 'PENDING_VERIFICATION' },
          vehicles: [
            {
              id: 'veh-2',
              registrationNumber: 'MH12AB1234',
              manufacturer: 'Toyota',
              model: 'Etios',
              vehicleType: 'SEDAN',
              status: 'CURRENT',
              verificationStatus: vehicleVerificationStatus,
              createdAt: '2026-12-10T10:00:00.000Z',
            },
          ],
          documents: [],
          vehicleDocuments: [],
          verificationHistory: [],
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
            canApproveVehicle: true,
            vehicleApprovalBlockers: [],
            canApproveDriverOnboarding: vehicleVerificationStatus === 'APPROVED',
            approvalBlockers: vehicleVerificationStatus === 'APPROVED' ? [] : ['Current vehicle pending review'],
            dispatchEligible: false,
            dispatchBlockers: ['Driver onboarding pending', 'Vehicle insurance expired'],
          },
          activity: [],
        });
      }
      if (config.url === '/admin/vehicles/veh-2') {
        return axiosOk(config, {
          id: 'veh-2',
          driverProfileId: 'driver-1',
          registrationNumber: 'MH12AB1234',
          vehicleType: 'SEDAN',
          manufacturer: 'Toyota',
          model: 'Etios',
          manufacturingYear: 2023,
          seatingCapacity: 4,
          fuelType: 'PETROL',
          color: 'White',
          status: 'CURRENT',
          verificationStatus: vehicleVerificationStatus,
          replacesVehicleId: 'veh-1',
          replacedBy: null,
          createdAt: '2026-12-10T10:00:00.000Z',
          updatedAt: '2026-12-10T10:00:00.000Z',
          driver: {
            id: 'driver-1',
            name: 'Ramesh Kumar',
            user: { id: 'user-1', email: 'ramesh@example.com', status: 'PENDING_VERIFICATION' },
          },
          documents: [
            {
              ...vehicleDocumentFixture,
              id: 'veh-doc-old',
              status: 'REPLACED',
              rejectionReason: 'Blurry policy document',
            },
          ],
          reviewHistory: [],
          eligibility: {
            vehicle: {
              id: 'veh-2',
              registrationNumber: 'MH12AB1234',
              vehicleType: 'SEDAN',
              verificationStatus: vehicleVerificationStatus,
            },
            documents: [],
            canApproveVehicle: true,
            vehicleApprovalBlockers: [],
          },
        });
      }
      if (config.url === '/admin/vehicles/veh-2/approve') {
        vehicleVerificationStatus = 'APPROVED';
        return axiosOk(config, {});
      }
      throw new Error(`Unexpected request: ${config.url}`);
    };

    withProviders(
      <Routes>
        <Route path="/drivers/:driverId" element={<DriverDetailPage />} />
        <Route path="/vehicles/:vehicleId" element={<VehicleDetailPage />} />
      </Routes>,
      '/drivers/driver-1',
    );

    expect(await screen.findAllByText('Not eligible')).not.toHaveLength(0);
    expect(screen.getByText('Driver onboarding pending')).toBeVisible();
    expect(screen.getByText('Vehicle insurance expired')).toBeVisible();
    expect(driverFetches).toBe(1);

    fireEvent.click(screen.getByRole('link', { name: 'View' }));
    expect(await screen.findByText('MH12AB1234')).toBeVisible();
    expect(screen.getByRole('link', { name: 'View previous vehicle' })).toHaveAttribute('href', '/vehicles/veh-1');
    expect(screen.getByText('Blurry policy document')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Approve vehicle' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    await screen.findByText('Vehicle review saved');

    fireEvent.click(screen.getByRole('link', { name: 'Ramesh Kumar' }));
    await screen.findByText('Driver details');
    await waitFor(() => {
      expect(driverFetches).toBeGreaterThanOrEqual(2);
      expect(screen.getByRole('button', { name: 'Approve driver onboarding' })).toBeEnabled();
    });
  });

  it('hides premature Reject actions for PENDING_SUBMISSION drivers and distinguishes dashboard PENDING_REVIEW vs PENDING_SUBMISSION counts', async () => {
    originalAdapter = apiClient.defaults.adapter;
    const unsubmittedDriver = {
      id: 'driver-sub-1',
      name: 'Unsubmitted Driver',
      phone: '9999988888',
      onboardingStatus: 'PENDING_SUBMISSION',
      createdAt: '2026-12-10T10:00:00.000Z',
      updatedAt: '2026-12-10T10:00:00.000Z',
      verificationStatus: 'PENDING',
      user: { id: 'u-sub-1', email: 'sub@example.com', status: 'PENDING_VERIFICATION' },
      vehicles: [],
    };
    const submittedDriver = {
      id: 'driver-rev-1',
      name: 'Submitted Driver',
      phone: '9999977777',
      onboardingStatus: 'PENDING_REVIEW',
      createdAt: '2026-12-10T10:00:00.000Z',
      updatedAt: '2026-12-10T10:00:00.000Z',
      verificationStatus: 'PENDING',
      user: { id: 'u-rev-1', email: 'rev@example.com', status: 'PENDING_VERIFICATION' },
      vehicles: [],
    };

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/admin/drivers' && config.params?.onboardingStatus === 'PENDING_REVIEW') {
        return axiosOk(config, { items: [submittedDriver] }, { pagination: { page: 1, limit: 1, total: 3, totalPages: 3 } });
      }
      if (config.url === '/admin/drivers' && config.params?.onboardingStatus === 'PENDING_SUBMISSION') {
        return axiosOk(config, { items: [unsubmittedDriver] }, { pagination: { page: 1, limit: 1, total: 7, totalPages: 7 } });
      }
      if (config.url === '/admin/drivers') {
        return axiosOk(
          config,
          { items: [unsubmittedDriver, submittedDriver] },
          { pagination: { page: 1, limit: 20, total: 2, totalPages: 1 } },
        );
      }
      if (config.url === '/admin/drivers/driver-sub-1') {
        return axiosOk(config, {
          ...unsubmittedDriver,
          languages: [],
          documents: [],
          vehicleDocuments: [],
          verificationHistory: [],
          activity: [],
        });
      }
      return axiosOk(config, { items: [] }, { pagination: { page: 1, limit: 5, total: 0, totalPages: 0 } });
    };

    const dashView = withProviders(<DashboardPage />, '/dashboard');
    expect(await screen.findByText('Drivers awaiting review')).toBeVisible();
    expect(screen.getByText('3')).toBeVisible();
    expect(screen.getByText('Unsubmitted drivers')).toBeVisible();
    expect(screen.getByText('7')).toBeVisible();
    dashView.unmount();

    const driversView = withProviders(<DriversPage />, '/drivers');
    expect(await screen.findByText('Unsubmitted Driver')).toBeVisible();
    expect(screen.getByText('Submitted Driver')).toBeVisible();
    // Only Submitted Driver (PENDING_REVIEW) renders Reject/Approve action buttons.
    expect(screen.getAllByRole('button', { name: 'Reject' })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'Approve' })).toHaveLength(1);
    driversView.unmount();

    withProviders(
      <Routes>
        <Route path="/drivers/:driverId" element={<DriverDetailPage />} />
      </Routes>,
      '/drivers/driver-sub-1',
    );
    expect(await screen.findByText('PENDING SUBMISSION')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Reject onboarding' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Approve driver onboarding' })).toBeNull();
  });

  it('clears ConfirmationDialog reason input when reopened after cancellation', () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(
      <ConfirmationDialog
        open
        title="Reject item"
        description="Provide a reason"
        confirmLabel="Reject"
        requireReason
        onOpenChange={onOpenChange}
        onConfirm={() => {}}
      />,
    );

    const input = screen.getByLabelText('Reason') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'Stale reason' } });
    expect(input.value).toBe('Stale reason');

    rerender(
      <ConfirmationDialog
        open={false}
        title="Reject item"
        description="Provide a reason"
        confirmLabel="Reject"
        requireReason
        onOpenChange={onOpenChange}
        onConfirm={() => {}}
      />,
    );
    rerender(
      <ConfirmationDialog
        open
        title="Reject item"
        description="Provide a reason"
        confirmLabel="Reject"
        requireReason
        onOpenChange={onOpenChange}
        onConfirm={() => {}}
      />,
    );

    expect((screen.getByLabelText('Reason') as HTMLInputElement).value).toBe('');
  });
});
