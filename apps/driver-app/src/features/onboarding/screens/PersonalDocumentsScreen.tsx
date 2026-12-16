import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AppButton,
  AppCard,
  AppHeader,
  AppText,
  ErrorState,
  LoadingState,
} from '@/components';
import {
  DocumentChecklistCard,
  type DocumentPickers,
} from '@/features/onboarding/components/DocumentChecklistCard';
import { useOnboarding } from '@/features/onboarding/OnboardingContext';
import { complianceApi } from '@/services/compliance/complianceApi';
import { theme } from '@/theme';
import { semanticVariants } from '@/theme/variants';
import type { DriverComplianceDocumentType } from '@/types/onboarding';

const MANDATORY_DRIVER_DOC_FALLBACK: readonly {
  documentType: DriverComplianceDocumentType;
  label: string;
  requiresExpiry: boolean;
}[] = [
  {
    documentType: 'DRIVING_LICENCE',
    label: 'Driving licence',
    requiresExpiry: true,
  },
  {
    documentType: 'IDENTITY_PROOF',
    label: 'Identity proof',
    requiresExpiry: false,
  },
];

const OPTIONAL_DRIVER_DOCS: readonly {
  documentType: DriverComplianceDocumentType;
  label: string;
  requiresExpiry: boolean;
}[] = [
  {
    documentType: 'ADDRESS_PROOF',
    label: 'Address proof',
    requiresExpiry: false,
  },
  {
    documentType: 'PAN',
    label: 'PAN card',
    requiresExpiry: false,
  },
  {
    documentType: 'OTHER_DRIVER',
    label: 'Other supporting document',
    requiresExpiry: false,
  },
];

export interface PersonalDocumentsScreenProps {
  uploadDriverDocumentFn?: typeof complianceApi.uploadDriverDocument;
  pickers?: DocumentPickers;
}

export function PersonalDocumentsScreen({
  uploadDriverDocumentFn = complianceApi.uploadDriverDocument,
  pickers,
}: PersonalDocumentsScreenProps) {
  const router = useRouter();
  const {
    onboarding,
    driverDocuments,
    status,
    resourceErrors,
    isEditLocked,
    refreshAll,
    syncAfterMutation,
  } = useOnboarding();
  const [showOptional, setShowOptional] = useState(false);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/(protected)');
  };

  if (status === 'loading' && !onboarding && driverDocuments.length === 0) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
        <View style={styles.centerWrap}>
          <LoadingState message="Loading personal documents..." />
        </View>
      </SafeAreaView>
    );
  }

  const docsByType = new Map(
    driverDocuments.map((doc) => [doc.documentType, doc]),
  );

  const mandatoryItems = onboarding?.eligibility.driverDocuments ??
    MANDATORY_DRIVER_DOC_FALLBACK.map((fallback) => {
      const existing = docsByType.get(fallback.documentType);
      return {
        documentType: fallback.documentType,
        label: fallback.label,
        required: true,
        requiresExpiry: fallback.requiresExpiry,
        documentId: existing?.id ?? null,
        status: existing?.status ?? ('MISSING' as const),
        expiresAt: existing?.expiresAt ?? null,
        isExpired: existing?.status === 'EXPIRED',
        rejectionReason: existing?.rejectionReason ?? null,
        satisfiedForSubmission: false,
        satisfiedForApproval: false,
      };
    });

  const info = semanticVariants.info;
  const hasRejectedDoc =
    mandatoryItems.some((item) => item.status === 'REJECTED') ||
    OPTIONAL_DRIVER_DOCS.some(
      (opt) => docsByType.get(opt.documentType)?.status === 'REJECTED',
    );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          <AppHeader
            title="Personal Documents"
            subtitle="Upload PDF, JPEG, or PNG files (max 10 MiB)"
            showBack
            onBackPress={handleBack}
          />

          {isEditLocked ? (
            <View
              testID="personal-docs-locked-banner"
              style={[
                styles.banner,
                {
                  backgroundColor: info.backgroundColor,
                  borderColor: info.borderColor,
                },
              ]}
            >
              <AppText variant="label" style={{ color: info.textColor }}>
                {hasRejectedDoc
                  ? 'Rejected Document Replacement Allowed'
                  : 'Documents Locked Under Review'}
              </AppText>
              <AppText variant="bodySmall" style={{ color: info.textColor }}>
                {hasRejectedDoc
                  ? 'Your application remains under review. Only rejected documents can be replaced; pending and approved documents stay locked.'
                  : 'Your onboarding submission is currently under administrator review.'}
              </AppText>
            </View>
          ) : null}

          {resourceErrors.driverDocuments ? (
            <ErrorState
              title="Unable to load document list"
              description={resourceErrors.driverDocuments}
              onRetry={() => void refreshAll()}
            />
          ) : null}

          {mandatoryItems.map((item) => {
            const existing = docsByType.get(item.documentType);
            return (
              <DocumentChecklistCard
                key={item.documentType}
                documentType={item.documentType}
                owner="driver"
                label={item.label}
                required={item.required}
                requiresExpiry={item.requiresExpiry}
                status={item.status}
                expiresAt={item.expiresAt}
                rejectionReason={item.rejectionReason}
                existingMimeType={existing?.mimeType}
                existingSizeBytes={existing?.sizeBytes}
                isEditLocked={isEditLocked}
                pickers={pickers}
                onUpload={async (input) => {
                  await uploadDriverDocumentFn(input);
                  await syncAfterMutation();
                }}
              />
            );
          })}

          <AppCard variant="outlined">
            <View style={styles.optionalHeader}>
              <View style={styles.optionalCopy}>
                <AppText variant="title">Optional Documents</AppText>
                <AppText variant="bodySmall" color="muted">
                  Address proof, PAN, or supporting driver documents.
                </AppText>
              </View>
              <AppButton
                testID="toggle-optional-driver-docs"
                title={showOptional ? 'Hide' : 'Show'}
                variant="outline"
                onPress={() => setShowOptional((prev) => !prev)}
              />
            </View>
          </AppCard>

          {showOptional
            ? OPTIONAL_DRIVER_DOCS.map((opt) => {
                const existing = docsByType.get(opt.documentType);
                return (
                  <DocumentChecklistCard
                    key={opt.documentType}
                    documentType={opt.documentType}
                    owner="driver"
                    label={opt.label}
                    required={false}
                    requiresExpiry={opt.requiresExpiry}
                    status={existing?.status ?? 'MISSING'}
                    expiresAt={existing?.expiresAt ?? null}
                    rejectionReason={existing?.rejectionReason ?? null}
                    existingMimeType={existing?.mimeType}
                    existingSizeBytes={existing?.sizeBytes}
                    isEditLocked={isEditLocked}
                    pickers={pickers}
                    onUpload={async (input) => {
                      await uploadDriverDocumentFn(input);
                      await syncAfterMutation();
                    }}
                  />
                );
              })
            : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  centerWrap: {
    flex: 1,
    justifyContent: 'center',
    padding: theme.spacing[4],
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[4],
  },
  container: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    gap: theme.spacing[4],
  },
  banner: {
    borderWidth: 1,
    borderRadius: theme.radius.md,
    padding: theme.spacing[3],
    gap: theme.spacing[1],
  },
  optionalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing[3],
  },
  optionalCopy: {
    flex: 1,
    gap: 2,
  },
});
