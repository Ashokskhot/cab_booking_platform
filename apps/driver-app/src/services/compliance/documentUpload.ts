import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';

import type {
  ComplianceDocumentType,
  ReactNativeFilePart,
  UploadComplianceDocumentRequest,
} from '@/types/onboarding';

export const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024;

export const ALLOWED_DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
] as const;

export type AllowedDocumentMimeType =
  (typeof ALLOWED_DOCUMENT_MIME_TYPES)[number];

export type DocumentOwnerKind = 'driver' | 'vehicle';

export const DRIVER_DOCUMENT_TYPES = new Set<ComplianceDocumentType>([
  'DRIVING_LICENCE',
  'IDENTITY_PROOF',
  'ADDRESS_PROOF',
  'PAN',
  'OTHER_DRIVER',
]);

export const VEHICLE_DOCUMENT_TYPES = new Set<ComplianceDocumentType>([
  'VEHICLE_REGISTRATION',
  'VEHICLE_INSURANCE',
  'VEHICLE_FITNESS',
  'VEHICLE_PERMIT',
  'VEHICLE_PUC',
]);

export const DOCUMENT_TYPES_WITH_EXPIRY = new Set<ComplianceDocumentType>([
  'DRIVING_LICENCE',
  'VEHICLE_INSURANCE',
  'VEHICLE_FITNESS',
  'VEHICLE_PERMIT',
  'VEHICLE_PUC',
]);

export interface PickedDocumentAsset {
  uri: string;
  name?: string | null;
  fileName?: string | null;
  size?: number | null;
  fileSize?: number | null;
  mimeType?: string | null;
}

export interface PreparedDocumentUpload extends UploadComplianceDocumentRequest {
  file: ReactNativeFilePart & { type: AllowedDocumentMimeType };
  sizeBytes?: number;
}

export type DocumentPickResult =
  | { status: 'picked'; asset: PickedDocumentAsset }
  | { status: 'canceled' }
  | { status: 'permission_denied'; message: string };

export class DocumentUploadValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DocumentUploadValidationError';
  }
}

const MIME_SET = new Set<string>(ALLOWED_DOCUMENT_MIME_TYPES);

const EXTENSION_BY_MIME: Record<AllowedDocumentMimeType, string> = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
};

const ISO_DATE_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})(?:[T\s]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/;

function extractFileExtension(fileNameOrUri: string | null | undefined): string {
  if (!fileNameOrUri) {
    return '';
  }

  const withoutQueryOrHash = fileNameOrUri.split(/[?#]/, 1)[0] ?? '';
  const lastSegment = withoutQueryOrHash.split('/').pop() ?? '';
  const dotIndex = lastSegment.lastIndexOf('.');
  if (dotIndex <= 0 || dotIndex === lastSegment.length - 1) {
    return '';
  }

  return lastSegment.slice(dotIndex).toLowerCase();
}

/**
 * Normalizes picker-reported MIME types to backend-allowed document types.
 * Falls back to filename/URI extension only when MIME type is omitted.
 */
export function normalizeMimeType(
  mimeType: string | null | undefined,
  fileNameOrUri?: string | null,
): AllowedDocumentMimeType {
  const normalized = mimeType?.trim().toLowerCase();

  if (normalized) {
    const mapped = normalized === 'image/jpg' ? 'image/jpeg' : normalized;
    if (MIME_SET.has(mapped)) {
      return mapped as AllowedDocumentMimeType;
    }
    throw new DocumentUploadValidationError(
      'Unsupported file format. Only PDF, JPEG, and PNG documents are accepted.',
    );
  }

  const extension = extractFileExtension(fileNameOrUri);
  if (extension === '.pdf') {
    return 'application/pdf';
  }
  if (extension === '.jpg' || extension === '.jpeg') {
    return 'image/jpeg';
  }
  if (extension === '.png') {
    return 'image/png';
  }

  throw new DocumentUploadValidationError(
    'Unable to determine file format. Select a PDF, JPEG, or PNG document.',
  );
}

export function validateIsoDateString(
  rawValue: string,
  now: Date = new Date(),
): string {
  const match = ISO_DATE_PATTERN.exec(rawValue);
  if (!match) {
    throw new DocumentUploadValidationError(
      'Expiry date must be a valid ISO date (YYYY-MM-DD).',
    );
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const calendarCheck = new Date(Date.UTC(year, month - 1, day));

  if (
    calendarCheck.getUTCFullYear() !== year ||
    calendarCheck.getUTCMonth() !== month - 1 ||
    calendarCheck.getUTCDate() !== day
  ) {
    throw new DocumentUploadValidationError(
      'Expiry date is not a valid calendar date.',
    );
  }

  const parsed = new Date(rawValue);
  if (Number.isNaN(parsed.getTime())) {
    throw new DocumentUploadValidationError('Expiry date is invalid.');
  }

  if (parsed.getTime() <= now.getTime()) {
    throw new DocumentUploadValidationError(
      'Expiry date must be in the future.',
    );
  }

  return rawValue;
}

function resolveUploadFileName(
  asset: PickedDocumentAsset,
  mimeType: AllowedDocumentMimeType,
): string {
  const rawName = (asset.name ?? asset.fileName ?? '').trim();
  const baseName = rawName.split('/').pop()?.trim() ?? '';
  if (baseName.length > 0) {
    return baseName;
  }

  return `document${EXTENSION_BY_MIME[mimeType]}`;
}

export function validatePickedDocument(
  asset: PickedDocumentAsset,
  documentType: ComplianceDocumentType,
  expiresAt?: string | null,
  owner?: DocumentOwnerKind,
  now: Date = new Date(),
): PreparedDocumentUpload {
  const isDriverType = DRIVER_DOCUMENT_TYPES.has(documentType);
  const isVehicleType = VEHICLE_DOCUMENT_TYPES.has(documentType);

  if (!isDriverType && !isVehicleType) {
    throw new DocumentUploadValidationError(
      'Document type is not recognized.',
    );
  }

  if (owner === 'driver' && !isDriverType) {
    throw new DocumentUploadValidationError(
      'Document type is not valid for a driver profile.',
    );
  }

  if (owner === 'vehicle' && !isVehicleType) {
    throw new DocumentUploadValidationError(
      'Document type is not valid for a vehicle.',
    );
  }

  const uri = asset.uri?.trim() ?? '';
  const lowerUri = uri.toLowerCase();
  if (
    uri.length === 0 ||
    (!lowerUri.startsWith('file://') && !lowerUri.startsWith('content://'))
  ) {
    throw new DocumentUploadValidationError(
      'Selected document must have a valid local file:// or content:// URI.',
    );
  }

  const reportedSize = asset.size ?? asset.fileSize;
  if (reportedSize !== undefined && reportedSize !== null) {
    if (!Number.isFinite(reportedSize) || reportedSize < 1) {
      throw new DocumentUploadValidationError(
        'A non-empty document file is required.',
      );
    }
    if (reportedSize > MAX_DOCUMENT_SIZE_BYTES) {
      throw new DocumentUploadValidationError(
        'Document exceeds the 10 MiB size limit.',
      );
    }
  }

  const normalizedMime = normalizeMimeType(
    asset.mimeType,
    asset.name ?? asset.fileName ?? uri,
  );

  const trimmedExpiry = expiresAt?.trim() ?? '';
  let validatedExpiry: string | undefined;

  if (trimmedExpiry.length > 0) {
    validatedExpiry = validateIsoDateString(trimmedExpiry, now);
  } else if (DOCUMENT_TYPES_WITH_EXPIRY.has(documentType)) {
    throw new DocumentUploadValidationError(
      'Expiry date is required for this document type.',
    );
  }

  return {
    documentType,
    ...(validatedExpiry ? { expiresAt: validatedExpiry } : {}),
    file: {
      uri,
      name: resolveUploadFileName(asset, normalizedMime),
      type: normalizedMime,
    },
    ...(reportedSize !== undefined && reportedSize !== null
      ? { sizeBytes: reportedSize }
      : {}),
  };
}

/**
 * Builds FormData matching Multer's field contract (`documentType`, optional non-empty
 * `expiresAt`, and `file`), keeping non-file fields at most 2.
 */
export function buildDocumentFormData(
  payload: UploadComplianceDocumentRequest | PreparedDocumentUpload,
): FormData {
  const formData = new FormData();
  formData.append('documentType', payload.documentType);

  const trimmedExpiry = payload.expiresAt?.trim();
  if (trimmedExpiry) {
    formData.append('expiresAt', trimmedExpiry);
  }

  const filePart: ReactNativeFilePart = {
    uri: payload.file.uri,
    name: payload.file.name,
    type: payload.file.type,
  };
  formData.append('file', filePart as unknown as Blob);

  return formData;
}

export interface DocumentPickerAdapter {
  getDocumentAsync: typeof DocumentPicker.getDocumentAsync;
}

export interface ImagePickerAdapter {
  requestMediaLibraryPermissionsAsync: typeof ImagePicker.requestMediaLibraryPermissionsAsync;
  launchImageLibraryAsync: typeof ImagePicker.launchImageLibraryAsync;
  requestCameraPermissionsAsync: typeof ImagePicker.requestCameraPermissionsAsync;
  launchCameraAsync: typeof ImagePicker.launchCameraAsync;
}

export async function pickDocumentFromDevice(
  picker: DocumentPickerAdapter = DocumentPicker,
): Promise<DocumentPickResult> {
  const result = await picker.getDocumentAsync({
    type: [...ALLOWED_DOCUMENT_MIME_TYPES],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || result.assets.length === 0) {
    return { status: 'canceled' };
  }

  const first = result.assets[0];
  if (!first) {
    return { status: 'canceled' };
  }

  return {
    status: 'picked',
    asset: {
      uri: first.uri,
      name: first.name,
      size: first.size,
      mimeType: first.mimeType,
    },
  };
}

export async function pickImageFromLibrary(
  picker: Pick<
    ImagePickerAdapter,
    'requestMediaLibraryPermissionsAsync' | 'launchImageLibraryAsync'
  > = ImagePicker,
): Promise<DocumentPickResult> {
  const permission = await picker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    return {
      status: 'permission_denied',
      message: 'Photo library access is required to choose a document image.',
    };
  }

  const result = await picker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: false,
    quality: 0.9,
  });

  if (result.canceled || result.assets.length === 0) {
    return { status: 'canceled' };
  }

  const first = result.assets[0];
  if (!first) {
    return { status: 'canceled' };
  }

  return {
    status: 'picked',
    asset: {
      uri: first.uri,
      fileName: first.fileName,
      fileSize: first.fileSize,
      mimeType: first.mimeType,
    },
  };
}

export async function captureDocumentWithCamera(
  picker: Pick<
    ImagePickerAdapter,
    'requestCameraPermissionsAsync' | 'launchCameraAsync'
  > = ImagePicker,
): Promise<DocumentPickResult> {
  const permission = await picker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    return {
      status: 'permission_denied',
      message: 'Camera access is required to capture a document photo.',
    };
  }

  const result = await picker.launchCameraAsync({
    mediaTypes: ['images'],
    allowsEditing: false,
    quality: 0.9,
  });

  if (result.canceled || result.assets.length === 0) {
    return { status: 'canceled' };
  }

  const first = result.assets[0];
  if (!first) {
    return { status: 'canceled' };
  }

  return {
    status: 'picked',
    asset: {
      uri: first.uri,
      fileName: first.fileName,
      fileSize: first.fileSize,
      mimeType: first.mimeType,
    },
  };
}
