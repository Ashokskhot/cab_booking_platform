import { apiClient } from '@/lib/api-client';
import type { ApiResponse } from '@/types/api-response';
import type {
  AuditLog,
  CompanyProfile,
  CompanySummary,
  DocumentSummary,
  DriverDetail,
  DriverSummary,
  VehicleSummary,
  PlatformUser,
} from '../types/admin.types';

function data<T>(response: { data: ApiResponse<T> }): T {
  return response.data.data;
}

export type Paginated<T> = {
  items: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
};

function paginatedData<T>(
  response: { data: ApiResponse<{ items: T[] }> },
): Paginated<T> {
  const pagination = response.data.meta?.pagination;
  if (!pagination) {
    throw new Error('Paginated API response is missing pagination metadata');
  }
  return {
    items: response.data.data.items,
    meta: pagination,
  };
}

export const adminService = {
  async listDrivers(params: {
    page: number;
    limit: number;
    accountStatus?: string;
    verificationStatus?: string;
    onboardingStatus?: string;
    search?: string;
  }) {
    const response = await apiClient.get<ApiResponse<Paginated<DriverSummary>>>(
      '/admin/drivers',
      { params },
    );
    return paginatedData(response);
  },

  async getDriver(id: string) {
    const response = await apiClient.get<ApiResponse<DriverDetail>>(
      `/admin/drivers/${id}`,
    );
    return data(response);
  },

  verifyDriver(id: string) {
    return apiClient.post<ApiResponse<{ message: string }>>(
      `/admin/drivers/${id}/verify`,
    );
  },

  rejectDriver(id: string, remarks: string) {
    return apiClient.post<ApiResponse<{ message: string }>>(
      `/admin/drivers/${id}/reject`,
      { remarks },
    );
  },

  async listVehicles(params: {
    page: number;
    limit: number;
    status?: string;
    verificationStatus?: string;
    search?: string;
  }) {
    const response = await apiClient.get<ApiResponse<Paginated<VehicleSummary>>>(
      '/admin/vehicles',
      { params },
    );
    return paginatedData(response);
  },

  async getVehicle(id: string) {
    const response = await apiClient.get<ApiResponse<VehicleSummary>>(
      `/admin/vehicles/${id}`,
    );
    return data(response);
  },

  approveVehicle(id: string) {
    return apiClient.post<ApiResponse<VehicleSummary>>(
      `/admin/vehicles/${id}/approve`,
    );
  },

  rejectVehicle(id: string, reason: string) {
    return apiClient.post<ApiResponse<VehicleSummary>>(
      `/admin/vehicles/${id}/reject`,
      { reason },
    );
  },

  async listDocuments(params: {
    page: number;
    limit: number;
    status?: string;
    documentType?: string;
    search?: string;
  }) {
    const response = await apiClient.get<ApiResponse<Paginated<DocumentSummary>>>(
      '/admin/documents',
      { params },
    );
    return paginatedData(response);
  },

  async getDocument(id: string) {
    const response = await apiClient.get<ApiResponse<DocumentSummary>>(
      `/admin/documents/${id}`,
    );
    return data(response);
  },

  approveDocument(id: string) {
    return apiClient.post<ApiResponse<DocumentSummary>>(
      `/admin/documents/${id}/approve`,
    );
  },

  rejectDocument(id: string, reason: string) {
    return apiClient.post<ApiResponse<DocumentSummary>>(
      `/admin/documents/${id}/reject`,
      { reason },
    );
  },

  downloadDocument(id: string) {
    return apiClient.get(`/admin/documents/${id}/content`, {
      responseType: 'blob',
    });
  },

  async getAuditLog(
    page: number,
    limit: number,
    params: { search?: string; action?: string; targetEntity?: string } = {},
  ) {
    const response = await apiClient.get<ApiResponse<Paginated<AuditLog>>>(
      '/admin/audit-log',
      { params: { page, limit, ...params } },
    );
    return paginatedData(response);
  },

  async listCompanies(params: {
    page: number;
    limit: number;
    search?: string;
    accountStatus?: string;
    approvalStatus?: string;
  }) {
    const response = await apiClient.get<
      ApiResponse<Paginated<CompanySummary>>
    >('/admin/companies', { params });
    return paginatedData(response);
  },

  async getCompany(id: string) {
    const response = await apiClient.get<ApiResponse<CompanyProfile>>(
      `/admin/companies/${id}`,
    );
    return data(response);
  },

  async getCompanyApprovalHistory(id: string) {
    const response = await apiClient.get<
      ApiResponse<CompanyProfile['approvalHistory']>
    >(`/admin/companies/${id}/approval-history`);
    return data(response);
  },

  createCompany(payload: {
    companyName: string;
    registrationNumber?: string;
    contactPerson?: string;
    contactEmail?: string;
    email: string;
    password: string;
    phone: string;
    address: string;
  }) {
    return apiClient.post<ApiResponse<unknown>>('/admin/companies', payload);
  },

  createDriver(payload: {
    name: string;
    email: string;
    password: string;
    phone: string;
  }) {
    return apiClient.post<ApiResponse<unknown>>('/admin/drivers', payload);
  },

  async listUsers(params: {
    page: number;
    limit: number;
    search?: string;
    role?: string;
    status?: string;
  }) {
    const response = await apiClient.get<ApiResponse<Paginated<PlatformUser>>>(
      '/admin/users',
      { params },
    );
    return paginatedData(response);
  },

  async getUser(id: string) {
    const response = await apiClient.get<ApiResponse<PlatformUser>>(
      `/admin/users/${id}`,
    );
    return data(response);
  },

  approveCompany(id: string, remarks?: string) {
    return apiClient.post<ApiResponse<{ message: string }>>(
      `/admin/companies/${id}/approve`,
      { remarks },
    );
  },

  rejectCompany(id: string, remarks: string) {
    return apiClient.post<ApiResponse<{ message: string }>>(
      `/admin/companies/${id}/reject`,
      { remarks },
    );
  },

  suspendUser(id: string, reason: string) {
    return apiClient.post<ApiResponse<{ message: string }>>(
      `/admin/users/${id}/suspend`,
      { reason },
    );
  },

  reactivateUser(id: string, reason: string) {
    return apiClient.post<ApiResponse<{ message: string }>>(
      `/admin/users/${id}/reactivate`,
      { reason },
    );
  },
};
