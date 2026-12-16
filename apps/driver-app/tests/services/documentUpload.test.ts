import {
  buildDocumentFormData,
  captureDocumentWithCamera,
  DocumentUploadValidationError,
  MAX_DOCUMENT_SIZE_BYTES,
  normalizeMimeType,
  pickDocumentFromDevice,
  pickImageFromLibrary,
  validatePickedDocument,
} from '@/services/compliance/documentUpload';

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

describe('documentUpload', () => {
  const fixedNow = new Date('2026-12-14T12:00:00.000Z');

  describe('normalizeMimeType', () => {
    it('normalizes image/jpg to image/jpeg and preserves allowed MIME types', () => {
      expect(normalizeMimeType('image/jpg')).toBe('image/jpeg');
      expect(normalizeMimeType('IMAGE/JPEG')).toBe('image/jpeg');
      expect(normalizeMimeType('image/png')).toBe('image/png');
      expect(normalizeMimeType('application/pdf')).toBe('application/pdf');
    });

    it('falls back to filename or URI extension only when MIME type is omitted', () => {
      expect(normalizeMimeType(undefined, 'licence.pdf')).toBe('application/pdf');
      expect(normalizeMimeType('', 'file:///cache/photo.JPEG?v=1')).toBe('image/jpeg');
      expect(normalizeMimeType(null, 'scan.png')).toBe('image/png');
    });

    it('rejects unsupported MIME types even if filename ends with a supported extension', () => {
      expect(() => normalizeMimeType('image/webp', 'photo.jpg')).toThrow(
        DocumentUploadValidationError,
      );
      expect(() => normalizeMimeType('image/heic', 'photo.png')).toThrow(
        DocumentUploadValidationError,
      );
      expect(() => normalizeMimeType(undefined, 'archive.zip')).toThrow(
        DocumentUploadValidationError,
      );
    });
  });

  describe('validatePickedDocument', () => {
    it('accepts file:// and content:// URIs and prepares upload metadata', () => {
      const preparedFile = validatePickedDocument(
        {
          uri: 'file:///data/user/0/app/cache/dl.pdf',
          name: 'dl.pdf',
          mimeType: 'application/pdf',
          size: 512,
        },
        'DRIVING_LICENCE',
        '2029-12-31',
        'driver',
        fixedNow,
      );
      expect(preparedFile).toEqual({
        documentType: 'DRIVING_LICENCE',
        expiresAt: '2029-12-31',
        sizeBytes: 512,
        file: {
          uri: 'file:///data/user/0/app/cache/dl.pdf',
          name: 'dl.pdf',
          type: 'application/pdf',
        },
      });

      const preparedContent = validatePickedDocument(
        {
          uri: 'content://com.android.providers.media/document/123',
          fileName: 'rc-photo.jpg',
          mimeType: 'image/jpg',
          fileSize: MAX_DOCUMENT_SIZE_BYTES,
        },
        'VEHICLE_REGISTRATION',
        undefined,
        'vehicle',
        fixedNow,
      );
      expect(preparedContent.file).toEqual({
        uri: 'content://com.android.providers.media/document/123',
        name: 'rc-photo.jpg',
        type: 'image/jpeg',
      });
      expect(preparedContent.expiresAt).toBeUndefined();
    });

    it('rejects invalid URIs, empty files, and files over 10 MiB', () => {
      expect(() =>
        validatePickedDocument(
          { uri: 'https://example.com/doc.pdf', mimeType: 'application/pdf', size: 10 },
          'IDENTITY_PROOF',
        ),
      ).toThrow(DocumentUploadValidationError);

      expect(() =>
        validatePickedDocument(
          { uri: 'file:///cache/empty.pdf', mimeType: 'application/pdf', size: 0 },
          'IDENTITY_PROOF',
        ),
      ).toThrow(DocumentUploadValidationError);

      expect(() =>
        validatePickedDocument(
          {
            uri: 'file:///cache/huge.pdf',
            mimeType: 'application/pdf',
            size: MAX_DOCUMENT_SIZE_BYTES + 1,
          },
          'IDENTITY_PROOF',
        ),
      ).toThrow(DocumentUploadValidationError);
    });

    it('enforces expiry dates only on expiry-bearing document types and rejects past/invalid dates', () => {
      for (const expiryType of [
        'DRIVING_LICENCE',
        'VEHICLE_INSURANCE',
        'VEHICLE_FITNESS',
        'VEHICLE_PERMIT',
        'VEHICLE_PUC',
      ] as const) {
        expect(() =>
          validatePickedDocument(
            { uri: 'file:///cache/doc.pdf', mimeType: 'application/pdf', size: 100 },
            expiryType,
            '',
            undefined,
            fixedNow,
          ),
        ).toThrow(DocumentUploadValidationError);
      }

      expect(() =>
        validatePickedDocument(
          { uri: 'file:///cache/doc.pdf', mimeType: 'application/pdf', size: 100 },
          'DRIVING_LICENCE',
          '2026-02-30',
          'driver',
          fixedNow,
        ),
      ).toThrow(DocumentUploadValidationError);

      expect(() =>
        validatePickedDocument(
          { uri: 'file:///cache/doc.pdf', mimeType: 'application/pdf', size: 100 },
          'DRIVING_LICENCE',
          '2025-01-01',
          'driver',
          fixedNow,
        ),
      ).toThrow(DocumentUploadValidationError);

      // Optional-expiry document types succeed without an expiry date.
      expect(
        validatePickedDocument(
          { uri: 'file:///cache/id.png', mimeType: 'image/png', size: 100 },
          'IDENTITY_PROOF',
          '',
          'driver',
          fixedNow,
        ).expiresAt,
      ).toBeUndefined();
    });

    it('blocks driver document types for vehicle uploads and vice versa', () => {
      expect(() =>
        validatePickedDocument(
          { uri: 'file:///cache/doc.pdf', mimeType: 'application/pdf', size: 100 },
          'DRIVING_LICENCE',
          '2029-12-31',
          'vehicle',
          fixedNow,
        ),
      ).toThrow(DocumentUploadValidationError);

      expect(() =>
        validatePickedDocument(
          { uri: 'file:///cache/doc.pdf', mimeType: 'application/pdf', size: 100 },
          'VEHICLE_REGISTRATION',
          undefined,
          'driver',
          fixedNow,
        ),
      ).toThrow(DocumentUploadValidationError);
    });
  });

  describe('buildDocumentFormData', () => {
    it('appends at most 2 text fields plus file and omits empty expiresAt', () => {
      const withoutExpiry = buildDocumentFormData({
        documentType: 'IDENTITY_PROOF',
        expiresAt: '   ',
        file: {
          uri: 'file:///cache/id.png',
          name: 'id.png',
          type: 'image/png',
        },
      });
      const withoutExpiryEntries = readFormDataEntries(withoutExpiry);
      expect(withoutExpiryEntries).toHaveLength(2);
      expect(withoutExpiryEntries[0]).toEqual(['documentType', 'IDENTITY_PROOF']);
      expect(withoutExpiryEntries[1]?.[0]).toBe('file');
      expect(
        withoutExpiryEntries.some(([key]) => key === 'expiresAt'),
      ).toBe(false);

      const withExpiry = buildDocumentFormData({
        documentType: 'VEHICLE_INSURANCE',
        expiresAt: '2029-05-01',
        file: {
          uri: 'content://media/1',
          name: 'ins.pdf',
          type: 'application/pdf',
        },
      });
      const withExpiryEntries = readFormDataEntries(withExpiry);
      expect(withExpiryEntries).toHaveLength(3);
      expect(withExpiryEntries[0]).toEqual(['documentType', 'VEHICLE_INSURANCE']);
      expect(withExpiryEntries[1]).toEqual(['expiresAt', '2029-05-01']);
      expect(withExpiryEntries[2]?.[0]).toBe('file');
    });
  });

  describe('picker wrappers', () => {
    it('handles document selection and cancellation cleanly', async () => {
      const canceled = await pickDocumentFromDevice({
        getDocumentAsync: jest.fn(async () => ({
          canceled: true as const,
          assets: null,
        })),
      });
      expect(canceled).toEqual({ status: 'canceled' });

      const picked = await pickDocumentFromDevice({
        getDocumentAsync: jest.fn(async () => ({
          canceled: false as const,
          assets: [
            {
              uri: 'file:///cache/rc.pdf',
              name: 'rc.pdf',
              mimeType: 'application/pdf',
              size: 1024,
              lastModified: 1,
            },
          ],
        })),
      });
      expect(picked).toEqual({
        status: 'picked',
        asset: {
          uri: 'file:///cache/rc.pdf',
          name: 'rc.pdf',
          mimeType: 'application/pdf',
          size: 1024,
        },
      });
    });

    it('handles photo library and camera permissions, cancellation, and capture', async () => {
      const libraryDenied = await pickImageFromLibrary({
        requestMediaLibraryPermissionsAsync: jest.fn(async () => ({
          granted: false,
          canAskAgain: true,
          expires: 'never',
          status: 'denied',
        })),
        launchImageLibraryAsync: jest.fn(),
      } as unknown as Parameters<typeof pickImageFromLibrary>[0]);
      expect(libraryDenied.status).toBe('permission_denied');

      const libraryPicked = await pickImageFromLibrary({
        requestMediaLibraryPermissionsAsync: jest.fn(async () => ({
          granted: true,
          canAskAgain: true,
          expires: 'never',
          status: 'granted',
        })),
        launchImageLibraryAsync: jest.fn(async () => ({
          canceled: false,
          assets: [
            {
              uri: 'file:///cache/photo.jpg',
              width: 100,
              height: 100,
              fileName: 'photo.jpg',
              fileSize: 2048,
              mimeType: 'image/jpeg',
            },
          ],
        })),
      } as unknown as Parameters<typeof pickImageFromLibrary>[0]);
      expect(libraryPicked).toEqual({
        status: 'picked',
        asset: {
          uri: 'file:///cache/photo.jpg',
          fileName: 'photo.jpg',
          fileSize: 2048,
          mimeType: 'image/jpeg',
        },
      });

      const cameraDenied = await captureDocumentWithCamera({
        requestCameraPermissionsAsync: jest.fn(async () => ({
          granted: false,
          canAskAgain: true,
          expires: 'never',
          status: 'denied',
        })),
        launchCameraAsync: jest.fn(),
      } as unknown as Parameters<typeof captureDocumentWithCamera>[0]);
      expect(cameraDenied.status).toBe('permission_denied');

      const cameraCanceled = await captureDocumentWithCamera({
        requestCameraPermissionsAsync: jest.fn(async () => ({
          granted: true,
          canAskAgain: true,
          expires: 'never',
          status: 'granted',
        })),
        launchCameraAsync: jest.fn(async () => ({
          canceled: true,
          assets: null,
        })),
      } as unknown as Parameters<typeof captureDocumentWithCamera>[0]);
      expect(cameraCanceled).toEqual({ status: 'canceled' });
    });
  });
});
