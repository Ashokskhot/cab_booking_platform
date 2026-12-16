import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AppHeader,
  AppText,
  EmptyState,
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
import type { VehicleComplianceDocumentType } from '@/types/onboarding';

const MANDATORY_VEHICLE_DOC_FALLBACK: readonly {
  documentType: VehicleComplianceDocumentType;
  label: string;
  requiresExpiry: boolean;
}[] = [
  {
    documentType: 'VEHICLE_REGISTRATION',
    label: 'Vehicle registration (RC)',
    requiresExpiry: false,
  },
  {
    documentType: 'VEHICLE_INSURANCE',
    label: 'Vehicle insurance',
    requiresExpiry: true,
  },
  {
    documentType: 'VEHICLE_PUC',
    label: 'Pollution Under Control (PUC)',
    requiresExpiry: true,
  },
  {
    documentType: 'VEHICLE_FITNESS',
    label: 'Vehicle fitness certificate',
    requiresExpiry: true,
  },
  {
    documentType: 'VEHICLE_PERMIT',
    label: 'Commercial vehicle permit',
    requiresExpiry: true,
  },
];

export interface VehicleDocumentsScreenProps {
  uploadVehicleDocumentFn?: typeof complianceApi.uploadVehicleDocument;
  pickers?: DocumentPickers;
}

export function VehicleDocumentsScreen({
  uploadVehicleDocumentFn = complianceApi.uploadVehicleDocument,
  pickers,
}: VehicleDocumentsScreenProps) {
  const router = useRouter();
  const {
    onboarding,
    vehicle,
    vehicleDocuments,
    status,
    resourceErrors,
    isEditLocked,
    refreshAll,
    syncAfterMutation,
  } = useOnboarding();

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/(protected)');
  };

  if (status === 'loading' && !onboarding && !vehicle) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
        <View style={styles.centerWrap}>
          <LoadingState message="Loading vehicle documents..." />
        </View>
      </SafeAreaView>
    );
  }

  const hasCurrentVehicle = Boolean(
    vehicle || onboarding?.eligibility.currentVehicle,
  );

  if (!hasCurrentVehicle) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.container}>
            <AppHeader
              title="Vehicle Documents"
              showBack
              onBackPress={handleBack}
            />
            <EmptyState
              testID="vehicle-docs-no-vehicle"
              iconName="car-off"
              title="Register a vehicle first"
              description="You must register your current vehicle before uploading RC, insurance, PUC, fitness, and permit documents."
              actionLabel="Register Vehicle"
              onAction={() => router.push('/(protected)/vehicle')}
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const docsByType = new Map(
    vehicleDocuments.map((doc) => [doc.documentType, doc]),
  );

  const items =
    onboarding?.eligibility.vehicleDocuments ??
    MANDATORY_VEHICLE_DOC_FALLBACK.map((fallback) => {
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
  const regNumber =
    vehicle?.registrationNumber ??
    onboarding?.eligibility.currentVehicle?.registrationNumber;
  const hasRejectedDoc = items.some((item) => item.status === 'REJECTED');

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          <AppHeader
            title="Vehicle Documents"
            subtitle={
              regNumber
                ? `Vehicle: ${regNumber}`
                : 'Mandatory commercial vehicle compliance'
            }
            showBack
            onBackPress={handleBack}
          />

          {isEditLocked ? (
            <View
              testID="vehicle-docs-locked-banner"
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
                  ? 'Your application remains under review. Only rejected vehicle documents can be replaced; pending and approved documents stay locked.'
                  : 'Vehicle documents cannot be uploaded or replaced while your application is under administrator review.'}
              </AppText>
            </View>
          ) : null}

          {resourceErrors.vehicleDocuments ? (
            <ErrorState
              title="Unable to refresh vehicle documents"
              description={resourceErrors.vehicleDocuments}
              onRetry={() => void refreshAll()}
            />
          ) : null}

          {items.map((item) => {
            const existing = docsByType.get(item.documentType);
            return (
              <DocumentChecklistCard
                key={item.documentType}
                documentType={item.documentType}
                owner="vehicle"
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
                  await uploadVehicleDocumentFn(input);
                  await syncAfterMutation();
                }}
              />
            );
          })}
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
});
