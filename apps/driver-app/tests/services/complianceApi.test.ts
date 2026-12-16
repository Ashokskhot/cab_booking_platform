import {
  UPLOAD_TIMEOUT_MS,
  type ApiClient,
  type ApiRequestOptions,
} from '@/services/api/apiClient';
import {
  createComplianceApi,
  type DocumentUploadPhase,
} from '@/services/compliance/complianceApi';
import { DocumentUploadValidationError } from '@/services/compliance/documentUpload';

type FormDataEntry = [string, unknown];
type FormDataPart = { fieldName: string; [key: string]: unknown };

function readFormDataEntries(formData: FormData): FormDataEntry[] {
  const candidate = formData as unknown as {
    getParts?: () => FormDataPart[];
    _parts?: FormDataEntry[];
    entries?: () => IterableIterator<FormDataEntry>;
  };

  if (typeof candidate.getParts === 'function') {
    return candidate.getParts().map((part) => [part.fieldName, part]);
  }
  if (Array.isArray(candidate._parts)) {
    return candidate._parts;
  }
  if (typeof candidate.entries === 'function') {
    return Array.from(candidate.entries());
  }
  return [];
}

describe('complianceApi', () => {
  it('uploads driver documents with conditional expiresAt and 60s timeout', async () => {
    const requestMock = jest.fn(async () => ({ id: 'doc-1' }));
    const mockClient = { request: requestMock } as unknown as ApiClient;
    const api = createComplianceApi(mockClient);
    const phases: DocumentUploadPhase[] = [];

    await api.uploadDriverDocument({
      documentType: 'DRIVING_LICENCE',
      expiresAt: '2029-12-31',
      file: {
        uri: 'file:///cache/licence.pdf',
        name: 'licence.pdf',
        mimeType: 'application/pdf',
        size: 2048,
      },
      onStatusChange: (phase) => phases.push(phase),
    });

    expect(phases).toEqual(['validating', 'uploading', 'completed']);
    expect(requestMock).toHaveBeenCalledTimes(1);

    const [path, options] = requestMock.mock.calls[0] as unknown as [
      string,
      ApiRequestOptions,
    ];
    expect(path).toBe('/drivers/me/documents');
    expect(options.method).toBe('POST');
    expect(options.requiresAuth).toBe(true);
    expect(options.timeoutMs).toBe(UPLOAD_TIMEOUT_MS);
    expect(options.body).toBeInstanceOf(FormData);

    const entries = readFormDataEntries(options.body as FormData);
    expect(entries).toHaveLength(3);
    expect(entries[0]).toEqual(['documentType', 'DRIVING_LICENCE']);
    expect(entries[1]).toEqual(['expiresAt', '2029-12-31']);
    expect(entries[2]?.[0]).toBe('file');
  });

  it('uploads vehicle documents without expiresAt when optional', async () => {
    const requestMock = jest.fn(async () => ({ id: 'doc-2' }));
    const mockClient = { request: requestMock } as unknown as ApiClient;
    const api = createComplianceApi(mockClient);

    const controller = new AbortController();
    const onUploadProgress = jest.fn();

    await api.uploadVehicleDocument({
      documentType: 'VEHICLE_REGISTRATION',
      expiresAt: '   ',
      file: {
        uri: 'content://media/external/images/media/42',
        fileName: 'rc.jpg',
        fileSize: 4096,
        mimeType: 'image/jpg',
      },
      signal: controller.signal,
      onUploadProgress,
    });

    const [path, options] = requestMock.mock.calls[0] as unknown as [
      string,
      ApiRequestOptions,
    ];
    expect(path).toBe('/drivers/me/vehicle/documents');
    expect(options.timeoutMs).toBe(UPLOAD_TIMEOUT_MS);
    expect(options.signal).toBe(controller.signal);
    expect(options.onUploadProgress).toBe(onUploadProgress);
    const entries = readFormDataEntries(options.body as FormData);
    expect(entries).toHaveLength(2);
    expect(entries[0]).toEqual(['documentType', 'VEHICLE_REGISTRATION']);
    expect(entries[1]?.[0]).toBe('file');
  });

  it('fails validation and emits failed phase before hitting the network', async () => {
    const requestMock = jest.fn();
    const mockClient = { request: requestMock } as unknown as ApiClient;
    const api = createComplianceApi(mockClient);
    const phases: DocumentUploadPhase[] = [];

    await expect(
      api.uploadDriverDocument({
        documentType: 'VEHICLE_INSURANCE',
        expiresAt: '2029-12-31',
        file: {
          uri: 'file:///cache/ins.pdf',
          name: 'ins.pdf',
          mimeType: 'application/pdf',
          size: 100,
        },
        onStatusChange: (phase) => phases.push(phase),
      }),
    ).rejects.toBeInstanceOf(DocumentUploadValidationError);

    expect(phases).toEqual(['validating', 'failed']);
    expect(requestMock).not.toHaveBeenCalled();
  });

  it('calls list, detail, and binary download endpoints with auth and blob handling', async () => {
    const blob = new Blob(['%PDF-1.7']);
    const requestMock = jest
      .fn()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce({ id: 'doc-1' })
      .mockResolvedValueOnce(blob)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce(blob);

    const mockClient = { request: requestMock } as unknown as ApiClient;
    const api = createComplianceApi(mockClient);

    await api.listDriverDocuments();
    expect(requestMock).toHaveBeenLastCalledWith('/drivers/me/documents', {
      method: 'GET',
      requiresAuth: true,
    });

    await api.getDriverDocument('doc-1');
    expect(requestMock).toHaveBeenLastCalledWith('/drivers/me/documents/doc-1', {
      method: 'GET',
      requiresAuth: true,
    });

    expect(await api.downloadDriverDocumentContent('doc-1')).toBe(blob);
    expect(requestMock).toHaveBeenLastCalledWith(
      '/drivers/me/documents/doc-1/content',
      {
        method: 'GET',
        requiresAuth: true,
        responseType: 'blob',
        timeoutMs: UPLOAD_TIMEOUT_MS,
      },
    );

    await api.listCurrentVehicleDocuments();
    expect(requestMock).toHaveBeenLastCalledWith('/drivers/me/vehicle/documents', {
      method: 'GET',
      requiresAuth: true,
    });

    expect(await api.downloadVehicleDocumentContent('doc-2')).toBe(blob);
    expect(requestMock).toHaveBeenLastCalledWith(
      '/drivers/me/vehicle/documents/doc-2/content',
      {
        method: 'GET',
        requiresAuth: true,
        responseType: 'blob',
        timeoutMs: UPLOAD_TIMEOUT_MS,
      },
    );
  });
});
