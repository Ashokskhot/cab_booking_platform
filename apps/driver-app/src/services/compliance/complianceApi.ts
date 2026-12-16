import {
  apiClient,
  UPLOAD_TIMEOUT_MS,
  type ApiClient,
  type UploadProgressInfo,
} from '@/services/api/apiClient';
import {
  buildDocumentFormData,
  validatePickedDocument,
  type DocumentOwnerKind,
  type PickedDocumentAsset,
} from '@/services/compliance/documentUpload';
import type {
  ComplianceDocumentResponse,
  ComplianceDocumentType,
} from '@/types/onboarding';

export type DocumentUploadPhase = 'validating' | 'uploading' | 'completed' | 'failed';

export interface UploadDocumentInput {
  documentType: ComplianceDocumentType;
  expiresAt?: string | null;
  file: PickedDocumentAsset;
  timeoutMs?: number;
  signal?: AbortSignal;
  onUploadProgress?: (progress: UploadProgressInfo) => void;
  onStatusChange?: (phase: DocumentUploadPhase) => void;
}

export function createComplianceApi(client: ApiClient = apiClient) {
  async function uploadScopedDocument(
    path: '/drivers/me/documents' | '/drivers/me/vehicle/documents',
    owner: DocumentOwnerKind,
    input: UploadDocumentInput,
  ): Promise<ComplianceDocumentResponse> {
    input.onStatusChange?.('validating');

    let formData: FormData;
    try {
      const prepared = validatePickedDocument(
        input.file,
        input.documentType,
        input.expiresAt,
        owner,
      );
      formData = buildDocumentFormData(prepared);
    } catch (error) {
      input.onStatusChange?.('failed');
      throw error;
    }

    input.onStatusChange?.('uploading');
    try {
      const result = await client.request<ComplianceDocumentResponse>(path, {
        method: 'POST',
        body: formData,
        requiresAuth: true,
        timeoutMs: input.timeoutMs ?? UPLOAD_TIMEOUT_MS,
        ...(input.signal ? { signal: input.signal } : {}),
        ...(input.onUploadProgress
          ? { onUploadProgress: input.onUploadProgress }
          : {}),
      });
      input.onStatusChange?.('completed');
      return result;
    } catch (error) {
      input.onStatusChange?.('failed');
      throw error;
    }
  }

  return {
    uploadDriverDocument(
      input: UploadDocumentInput,
    ): Promise<ComplianceDocumentResponse> {
      return uploadScopedDocument('/drivers/me/documents', 'driver', input);
    },

    listDriverDocuments(): Promise<ComplianceDocumentResponse[]> {
      return client.request<ComplianceDocumentResponse[]>(
        '/drivers/me/documents',
        {
          method: 'GET',
          requiresAuth: true,
        },
      );
    },

    getDriverDocument(
      documentId: string,
    ): Promise<ComplianceDocumentResponse> {
      return client.request<ComplianceDocumentResponse>(
        `/drivers/me/documents/${encodeURIComponent(documentId)}`,
        {
          method: 'GET',
          requiresAuth: true,
        },
      );
    },

    downloadDriverDocumentContent(documentId: string): Promise<Blob> {
      return client.request<Blob>(
        `/drivers/me/documents/${encodeURIComponent(documentId)}/content`,
        {
          method: 'GET',
          requiresAuth: true,
          responseType: 'blob',
          timeoutMs: UPLOAD_TIMEOUT_MS,
        },
      );
    },

    uploadVehicleDocument(
      input: UploadDocumentInput,
    ): Promise<ComplianceDocumentResponse> {
      return uploadScopedDocument(
        '/drivers/me/vehicle/documents',
        'vehicle',
        input,
      );
    },

    listCurrentVehicleDocuments(): Promise<ComplianceDocumentResponse[]> {
      return client.request<ComplianceDocumentResponse[]>(
        '/drivers/me/vehicle/documents',
        {
          method: 'GET',
          requiresAuth: true,
        },
      );
    },

    downloadVehicleDocumentContent(documentId: string): Promise<Blob> {
      return client.request<Blob>(
        `/drivers/me/vehicle/documents/${encodeURIComponent(documentId)}/content`,
        {
          method: 'GET',
          requiresAuth: true,
          responseType: 'blob',
          timeoutMs: UPLOAD_TIMEOUT_MS,
        },
      );
    },
  };
}

export const complianceApi = createComplianceApi();
