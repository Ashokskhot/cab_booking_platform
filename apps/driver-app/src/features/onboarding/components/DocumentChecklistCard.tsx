import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import {
  AppButton,
  AppCard,
  AppDatePicker,
  AppText,
  formatIsoToDisplayDate,
  getTomorrowLocalDate,
  StatusBadge,
} from '@/components';
import {
  formatFileSize,
  mapDocumentStatusBadge,
} from '@/features/onboarding/statusMapping';
import { validateDocumentExpiryInput } from '@/features/onboarding/validation';
import type { DocumentUploadPhase } from '@/services/compliance/complianceApi';
import {
  captureDocumentWithCamera,
  DocumentUploadValidationError,
  pickDocumentFromDevice,
  pickImageFromLibrary,
  validatePickedDocument,
  type DocumentOwnerKind,
  type DocumentPickResult,
  type PickedDocumentAsset,
} from '@/services/compliance/documentUpload';
import { theme } from '@/theme';
import { semanticVariants } from '@/theme/variants';
import { ApiClientError } from '@/types/api';
import type {
  ComplianceDocumentStatus,
  ComplianceDocumentType,
} from '@/types/onboarding';

export interface DocumentPickers {
  pickDocument?: () => Promise<DocumentPickResult>;
  pickImage?: () => Promise<DocumentPickResult>;
  captureCamera?: () => Promise<DocumentPickResult>;
}

export interface DocumentChecklistCardProps {
  documentType: ComplianceDocumentType;
  owner: DocumentOwnerKind;
  label: string;
  required: boolean;
  requiresExpiry: boolean;
  status: ComplianceDocumentStatus | 'MISSING';
  expiresAt: string | null;
  rejectionReason: string | null;
  existingMimeType?: string | null;
  existingSizeBytes?: number | null;
  isEditLocked: boolean;
  onUpload: (input: {
    documentType: ComplianceDocumentType;
    expiresAt?: string;
    file: PickedDocumentAsset;
    onStatusChange: (phase: DocumentUploadPhase) => void;
  }) => Promise<void>;
  pickers?: DocumentPickers;
  testIDPrefix?: string;
}

function isImageAsset(asset: PickedDocumentAsset): boolean {
  const mime = asset.mimeType?.trim().toLowerCase() ?? '';
  if (mime.startsWith('image/')) {
    return true;
  }
  const target = (asset.name ?? asset.fileName ?? asset.uri).toLowerCase();
  return target.endsWith('.jpg') || target.endsWith('.jpeg') || target.endsWith('.png');
}

export function DocumentChecklistCard({
  documentType,
  owner,
  label,
  required,
  requiresExpiry,
  status,
  expiresAt,
  rejectionReason,
  existingMimeType,
  existingSizeBytes,
  isEditLocked,
  onUpload,
  pickers,
  testIDPrefix,
}: DocumentChecklistCardProps) {
  const badge = mapDocumentStatusBadge(status);
  const prefix = testIDPrefix ?? `doc-${documentType}`;

  const [editedExpiry, setEditedExpiry] = useState<string | null>(null);
  const [selectedAsset, setSelectedAsset] = useState<PickedDocumentAsset | null>(
    null,
  );
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadPhase, setUploadPhase] = useState<DocumentUploadPhase | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  const expiryInput = editedExpiry ?? (expiresAt ? expiresAt.slice(0, 10) : '');
  const isBusy = uploadPhase === 'validating' || uploadPhase === 'uploading';
  // During PENDING_REVIEW, only an individually REJECTED document can be replaced.
  const canEditDocument = !isEditLocked || status === 'REJECTED';
  const cardEditLocked = !canEditDocument;

  const handlePickResult = (result: DocumentPickResult) => {
    setUploadNotice(null);
    if (result.status === 'canceled') {
      return;
    }
    if (result.status === 'permission_denied') {
      setUploadError(result.message);
      return;
    }
    setUploadError(null);
    setSelectedAsset(result.asset);
  };

  const handlePickDocument = async () => {
    if (cardEditLocked || isBusy) return;
    const fn = pickers?.pickDocument ?? (() => pickDocumentFromDevice());
    handlePickResult(await fn());
  };

  const handlePickImage = async () => {
    if (cardEditLocked || isBusy) return;
    const fn = pickers?.pickImage ?? (() => pickImageFromLibrary());
    handlePickResult(await fn());
  };

  const handleCaptureCamera = async () => {
    if (cardEditLocked || isBusy) return;
    const fn = pickers?.captureCamera ?? (() => captureDocumentWithCamera());
    handlePickResult(await fn());
  };

  const handleUpload = async () => {
    if (cardEditLocked || isBusy) {
      return;
    }

    if (!selectedAsset) {
      setUploadError('Select a PDF, image, or camera photo before submitting.');
      return;
    }

    const expiryError = validateDocumentExpiryInput(expiryInput, documentType);
    if (expiryError) {
      setUploadError(expiryError);
      return;
    }

    try {
      const prepared = validatePickedDocument(
        selectedAsset,
        documentType,
        expiryInput,
        owner,
      );

      setUploadError(null);
      setUploadNotice(null);

      await onUpload({
        documentType,
        ...(prepared.expiresAt ? { expiresAt: prepared.expiresAt } : {}),
        file: selectedAsset,
        onStatusChange: (phase) => setUploadPhase(phase),
      });

      setSelectedAsset(null);
      setEditedExpiry(null);
      setUploadPhase('completed');
      setUploadNotice('Document uploaded and queued for administrator verification.');
    } catch (error) {
      setUploadPhase('failed');
      if (
        error instanceof DocumentUploadValidationError ||
        error instanceof ApiClientError ||
        error instanceof Error
      ) {
        setUploadError(error.message);
      } else {
        setUploadError('Unable to upload document right now. Please try again.');
      }
    }
  };

  const assetFileName =
    selectedAsset?.name ?? selectedAsset?.fileName ?? 'Selected file';
  const assetSize = selectedAsset?.size ?? selectedAsset?.fileSize;
  const danger = semanticVariants.danger;
  const info = semanticVariants.info;
  const success = semanticVariants.success;

  return (
    <AppCard testID={prefix} variant="elevated">
      <View style={styles.headerRow}>
        <View style={styles.titleBlock}>
          <AppText variant="title">{label}</AppText>
          <View style={styles.metaRow}>
            <StatusBadge
              label={required ? 'Mandatory' : 'Optional'}
              variant={required ? 'info' : 'neutral'}
              showDot={false}
            />
            {requiresExpiry ? (
              <AppText variant="caption" color="muted">
                Expiry required
              </AppText>
            ) : null}
          </View>
        </View>
        <StatusBadge
          testID={`${prefix}-status`}
          label={badge.label}
          variant={badge.variant}
        />
      </View>

      {expiresAt || existingMimeType ? (
        <View style={styles.detailsRow}>
          {expiresAt ? (
            <AppText variant="bodySmall" color="muted">
              Expires: {formatIsoToDisplayDate(expiresAt)}
            </AppText>
          ) : null}
          {existingMimeType ? (
            <AppText variant="caption" color="muted">
              Current file: {existingMimeType} · {formatFileSize(existingSizeBytes)}
            </AppText>
          ) : null}
        </View>
      ) : null}

      {rejectionReason ? (
        <View
          testID={`${prefix}-rejection`}
          style={[
            styles.callout,
            {
              backgroundColor: danger.backgroundColor,
              borderColor: danger.borderColor,
            },
          ]}
        >
          <AppText variant="label" style={{ color: danger.textColor }}>
            Rejection Reason
          </AppText>
          <AppText variant="bodySmall" style={{ color: danger.textColor }}>
            {rejectionReason}
          </AppText>
        </View>
      ) : null}

      {cardEditLocked ? (
        <View
          testID={`${prefix}-locked`}
          style={[
            styles.callout,
            {
              backgroundColor: info.backgroundColor,
              borderColor: info.borderColor,
            },
          ]}
        >
          <AppText variant="bodySmall" style={{ color: info.textColor }}>
            {status === 'APPROVED'
              ? 'This document has been approved and is locked under review.'
              : 'Uploads and replacements are locked while your application is under review.'}
          </AppText>
        </View>
      ) : (
        <View style={styles.controlsBlock}>
          {requiresExpiry ? (
            <AppDatePicker
              testID={`${prefix}-expiry-input`}
              pickerTestID={`${prefix}-expiry-native-picker`}
              label="Expiry Date"
              required
              placeholder="Select expiry date"
              helperText="Future expiry date required"
              value={expiryInput}
              minimumDate={getTomorrowLocalDate()}
              onChange={(isoDate) => {
                setEditedExpiry(isoDate);
                if (uploadError) setUploadError(null);
              }}
              disabled={isBusy || cardEditLocked}
            />
          ) : null}

          <View style={styles.pickerRow}>
            <AppButton
              testID={`${prefix}-pick-file`}
              title="Choose PDF / File"
              variant="outline"
              leadingIcon="file-document-outline"
              onPress={() => void handlePickDocument()}
              disabled={isBusy}
              style={styles.pickerButton}
            />
            <AppButton
              testID={`${prefix}-pick-library`}
              title="Photo Library"
              variant="outline"
              leadingIcon="image-outline"
              onPress={() => void handlePickImage()}
              disabled={isBusy}
              style={styles.pickerButton}
            />
            <AppButton
              testID={`${prefix}-pick-camera`}
              title="Take Photo"
              variant="outline"
              leadingIcon="camera-outline"
              onPress={() => void handleCaptureCamera()}
              disabled={isBusy}
              style={styles.pickerButton}
            />
          </View>

          {selectedAsset ? (
            <View testID={`${prefix}-selected-preview`} style={styles.previewCard}>
              {isImageAsset(selectedAsset) ? (
                <Image
                  source={{ uri: selectedAsset.uri }}
                  style={styles.previewImage}
                  accessibilityLabel={`${label} preview`}
                />
              ) : (
                <View style={styles.pdfIconTile}>
                  <MaterialCommunityIcons
                    name="file-pdf-box"
                    size={28}
                    color={theme.colors.secondary}
                    accessible={false}
                  />
                </View>
              )}
              <View style={styles.previewInfo}>
                <AppText variant="label" numberOfLines={1}>
                  {assetFileName}
                </AppText>
                <AppText variant="caption" color="muted">
                  {selectedAsset.mimeType ?? 'Format inferred'} ·{' '}
                  {formatFileSize(assetSize)}
                </AppText>
              </View>
            </View>
          ) : null}

          {uploadPhase === 'validating' || uploadPhase === 'uploading' ? (
            <AppText
              testID={`${prefix}-upload-phase`}
              variant="bodySmall"
              color="info"
            >
              {uploadPhase === 'validating'
                ? 'Validating selected document...'
                : 'Uploading document...'}
            </AppText>
          ) : null}

          {uploadError ? (
            <AppText
              testID={`${prefix}-error`}
              variant="bodySmall"
              color="danger"
              accessibilityRole="alert"
            >
              {uploadError}
            </AppText>
          ) : null}

          {uploadNotice ? (
            <View
              testID={`${prefix}-success`}
              style={[
                styles.callout,
                {
                  backgroundColor: success.backgroundColor,
                  borderColor: success.borderColor,
                },
              ]}
            >
              <AppText variant="bodySmall" style={{ color: success.textColor }}>
                {uploadNotice}
              </AppText>
            </View>
          ) : null}

          {selectedAsset || status === 'REJECTED' ? (
            <AppButton
              testID={`${prefix}-upload-button`}
              title={
                status === 'REJECTED'
                  ? 'Replace Document'
                  : status === 'MISSING'
                    ? 'Upload Document'
                    : 'Upload Replacement'
              }
              variant="primary"
              leadingIcon="cloud-upload-outline"
              loading={isBusy}
              disabled={isBusy}
              fullWidth
              onPress={() => void handleUpload()}
            />
          ) : null}
        </View>
      )}
    </AppCard>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: theme.spacing[2],
  },
  titleBlock: {
    flex: 1,
    gap: theme.spacing[1],
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: theme.spacing[2],
  },
  detailsRow: {
    gap: theme.spacing[1],
  },
  callout: {
    borderWidth: 1,
    borderRadius: theme.radius.md,
    padding: theme.spacing[3],
    gap: theme.spacing[1],
  },
  controlsBlock: {
    gap: theme.spacing[3],
  },
  pickerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing[2],
  },
  pickerButton: {
    flexGrow: 1,
  },
  previewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[3],
    padding: theme.spacing[3],
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.mutedSurface,
  },
  previewImage: {
    width: 56,
    height: 56,
    borderRadius: theme.radius.sm,
  },
  pdfIconTile: {
    width: 56,
    height: 56,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  previewInfo: {
    flex: 1,
    gap: 2,
  },
});
