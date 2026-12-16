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
  StatusBadge,
} from '@/components';
import { OnboardingBanner } from '@/features/onboarding/components/OnboardingBanner';
import { useOnboarding } from '@/features/onboarding/OnboardingContext';
import {
  mapDocumentStatusBadge,
  mapVehicleVerificationBadge,
} from '@/features/onboarding/statusMapping';
import { theme } from '@/theme';
import { semanticVariants } from '@/theme/variants';
import { ApiClientError } from '@/types/api';

export function ReviewSubmitScreen() {
  const router = useRouter();
  const {
    onboarding,
    profile,
    vehicle,
    status,
    error,
    isSubmitting,
    refreshAll,
    submitApplication,
  } = useOnboarding();

  const [confirming, setConfirming] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/(protected)');
  };

  const handleConfirmSubmit = async () => {
    if (isSubmitting || !onboarding?.eligibility.canSubmitOnboarding) {
      return;
    }

    setSubmitError(null);
    try {
      await submitApplication();
      setConfirming(false);
      router.replace('/(protected)');
    } catch (err) {
      if (err instanceof ApiClientError) {
        setSubmitError(err.message);
      } else if (err instanceof Error) {
        setSubmitError(err.message);
      } else {
        setSubmitError('Unable to submit onboarding application.');
      }
    }
  };

  if (status === 'loading' && !onboarding) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
        <View style={styles.centerWrap}>
          <LoadingState message="Loading onboarding review..." />
        </View>
      </SafeAreaView>
    );
  }

  if (!onboarding) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
        <View style={styles.container}>
          <AppHeader
            title="Review & Submit"
            showBack
            onBackPress={handleBack}
          />
          <ErrorState
            title="Unable to load onboarding review"
            description={error ?? 'Please retry loading your application status.'}
            onRetry={() => void refreshAll()}
          />
        </View>
      </SafeAreaView>
    );
  }

  const { eligibility } = onboarding;
  const canSubmitStatus =
    onboarding.onboardingStatus === 'PENDING_SUBMISSION' ||
    onboarding.onboardingStatus === 'REJECTED';
  const submitAllowed = canSubmitStatus && eligibility.canSubmitOnboarding;
  const warning = semanticVariants.warning;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          <AppHeader
            title="Review & Submit"
            subtitle="Authoritative onboarding readiness check"
            showBack
            onBackPress={handleBack}
          />

          <OnboardingBanner onboarding={onboarding} />

          <AppCard variant="elevated">
            <View style={styles.rowBetween}>
              <AppText variant="title">Personal Profile</AppText>
              <StatusBadge
                label={eligibility.profileComplete ? 'Complete' : 'Incomplete'}
                variant={eligibility.profileComplete ? 'success' : 'warning'}
              />
            </View>
            {profile ? (
              <AppText variant="bodySmall" color="muted">
                {profile.fullName} · {profile.phone} ·{' '}
                {[profile.city, profile.state, profile.country]
                  .filter(Boolean)
                  .join(', ')}
              </AppText>
            ) : null}
            {!eligibility.profileComplete ? (
              <AppText variant="caption" color="danger">
                Missing: {eligibility.missingProfileFields.join(', ')}
              </AppText>
            ) : null}
          </AppCard>

          <AppCard variant="elevated">
            <AppText variant="title">Personal Documents</AppText>
            {eligibility.driverDocuments.map((doc) => {
              const badge = mapDocumentStatusBadge(doc.status);
              return (
                <View key={doc.documentType} style={styles.docSummaryRow}>
                  <View style={styles.docCopy}>
                    <AppText variant="label">{doc.label}</AppText>
                    {doc.rejectionReason ? (
                      <AppText variant="caption" color="danger">
                        {doc.rejectionReason}
                      </AppText>
                    ) : null}
                  </View>
                  <StatusBadge label={badge.label} variant={badge.variant} />
                </View>
              );
            })}
          </AppCard>

          <AppCard variant="elevated">
            <View style={styles.rowBetween}>
              <AppText variant="title">Current Vehicle</AppText>
              {eligibility.currentVehicle ? (
                <StatusBadge
                  label={
                    mapVehicleVerificationBadge(
                      eligibility.currentVehicle.verificationStatus,
                    ).label
                  }
                  variant={
                    mapVehicleVerificationBadge(
                      eligibility.currentVehicle.verificationStatus,
                    ).variant
                  }
                />
              ) : (
                <StatusBadge label="Missing" variant="neutral" />
              )}
            </View>
            {eligibility.currentVehicle ? (
              <View style={styles.vehicleCopy}>
                <AppText variant="bodySmall" color="muted">
                  {eligibility.currentVehicle.registrationNumber}
                  {vehicle
                    ? ` · ${vehicle.manufacturer} ${vehicle.model} (${vehicle.color})`
                    : ''}
                </AppText>
                {eligibility.currentVehicle.rejectionReason ? (
                  <AppText variant="caption" color="danger">
                    {eligibility.currentVehicle.rejectionReason}
                  </AppText>
                ) : null}
              </View>
            ) : (
              <AppText variant="bodySmall" color="muted">
                No current vehicle registered.
              </AppText>
            )}
          </AppCard>

          <AppCard variant="elevated">
            <AppText variant="title">Vehicle Documents</AppText>
            {eligibility.vehicleDocuments.map((doc) => {
              const badge = mapDocumentStatusBadge(doc.status);
              return (
                <View key={doc.documentType} style={styles.docSummaryRow}>
                  <View style={styles.docCopy}>
                    <AppText variant="label">{doc.label}</AppText>
                    {doc.rejectionReason ? (
                      <AppText variant="caption" color="danger">
                        {doc.rejectionReason}
                      </AppText>
                    ) : null}
                  </View>
                  <StatusBadge label={badge.label} variant={badge.variant} />
                </View>
              );
            })}
          </AppCard>

          {canSubmitStatus && eligibility.submissionBlockers.length > 0 ? (
            <AppCard testID="review-blockers-card" variant="outlined">
              <AppText variant="title" color="warning">
                Submission Blockers
              </AppText>
              {eligibility.submissionBlockers.map((blocker) => (
                <AppText key={blocker} variant="bodySmall" color="muted">
                  • {blocker}
                </AppText>
              ))}
            </AppCard>
          ) : null}

          {submitError ? (
            <ErrorState
              testID="review-submit-error"
              title="Submission failed"
              description={submitError}
            />
          ) : null}

          {canSubmitStatus ? (
            confirming ? (
              <View
                testID="review-confirm-panel"
                style={[
                  styles.banner,
                  {
                    backgroundColor: warning.backgroundColor,
                    borderColor: warning.borderColor,
                  },
                ]}
              >
                <AppText variant="label" style={{ color: warning.textColor }}>
                  {onboarding.onboardingStatus === 'REJECTED'
                    ? 'Confirm Resubmission'
                    : 'Confirm Onboarding Submission'}
                </AppText>
                <AppText variant="bodySmall" style={{ color: warning.textColor }}>
                  Once submitted, your profile, vehicle, and documents are locked
                  for administrator review until verification completes.
                </AppText>
                <View style={styles.confirmRow}>
                  <AppButton
                    testID="review-confirm-cancel"
                    title="Cancel"
                    variant="outline"
                    disabled={isSubmitting}
                    onPress={() => setConfirming(false)}
                    style={styles.confirmBtn}
                  />
                  <AppButton
                    testID="review-confirm-submit"
                    title={
                      isSubmitting
                        ? 'Submitting...'
                        : onboarding.onboardingStatus === 'REJECTED'
                          ? 'Confirm Resubmit'
                          : 'Confirm Submit'
                    }
                    variant="primary"
                    loading={isSubmitting}
                    disabled={isSubmitting}
                    onPress={() => void handleConfirmSubmit()}
                    style={styles.confirmBtn}
                  />
                </View>
              </View>
            ) : (
              <AppButton
                testID="review-submit-button"
                title={
                  onboarding.onboardingStatus === 'REJECTED'
                    ? 'Resubmit Application'
                    : 'Submit Application'
                }
                variant="primary"
                leadingIcon="send-check-outline"
                disabled={!submitAllowed || isSubmitting}
                loading={isSubmitting}
                fullWidth
                onPress={() => setConfirming(true)}
              />
            )
          ) : null}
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
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing[2],
  },
  docSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing[2],
    paddingTop: theme.spacing[2],
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  docCopy: {
    flex: 1,
    gap: 2,
  },
  vehicleCopy: {
    gap: theme.spacing[1],
  },
  banner: {
    borderWidth: 1,
    borderRadius: theme.radius.md,
    padding: theme.spacing[3],
    gap: theme.spacing[2],
  },
  confirmRow: {
    flexDirection: 'row',
    gap: theme.spacing[2],
  },
  confirmBtn: {
    flex: 1,
  },
});
