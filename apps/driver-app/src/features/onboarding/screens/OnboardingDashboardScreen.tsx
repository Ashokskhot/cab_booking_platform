import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AppButton,
  AppCard,
  AppHeader,
  AppText,
  EmptyState,
  ErrorState,
  LoadingState,
  StatusBadge,
} from '@/components';
import { appInfo } from '@/config/env';
import { useAuth } from '@/features/auth/AuthContext';
import { OnboardingBanner } from '@/features/onboarding/components/OnboardingBanner';
import { useOnboarding } from '@/features/onboarding/OnboardingContext';
import {
  formatIsoDateDisplay,
  mapAccountStatusBadge,
  mapVerificationDecisionBadge,
  mapVehicleVerificationBadge,
} from '@/features/onboarding/statusMapping';
import { theme } from '@/theme';
import type { DriverOnboardingResponse } from '@/types/onboarding';

type ProtectedRoutePath =
  | '/(protected)/profile'
  | '/(protected)/documents'
  | '/(protected)/vehicle'
  | '/(protected)/vehicle-documents'
  | '/(protected)/review';

function getRecommendedAction(onboarding: DriverOnboardingResponse): {
  label: string;
  route: ProtectedRoutePath;
} {
  if (onboarding.onboardingStatus === 'PENDING_REVIEW') {
    const hasRejectedPersonalDoc = onboarding.eligibility.driverDocuments.some(
      (doc) => doc.status === 'REJECTED',
    );
    if (hasRejectedPersonalDoc) {
      return {
        label: 'Replace Rejected Personal Documents',
        route: '/(protected)/documents',
      };
    }

    const hasRejectedVehicleDoc = onboarding.eligibility.vehicleDocuments.some(
      (doc) => doc.status === 'REJECTED',
    );
    if (hasRejectedVehicleDoc) {
      return {
        label: 'Replace Rejected Vehicle Documents',
        route: '/(protected)/vehicle-documents',
      };
    }

    return {
      label: 'View Submitted Application',
      route: '/(protected)/review',
    };
  }

  const { eligibility } = onboarding;

  if (!eligibility.profileComplete) {
    return {
      label: 'Complete Personal Profile',
      route: '/(protected)/profile',
    };
  }

  if (
    eligibility.driverDocuments.some(
      (doc) => doc.required && !doc.satisfiedForSubmission,
    )
  ) {
    return {
      label: 'Upload Personal Documents',
      route: '/(protected)/documents',
    };
  }

  if (!eligibility.currentVehicle) {
    return {
      label: 'Register Vehicle',
      route: '/(protected)/vehicle',
    };
  }

  if (
    eligibility.vehicleDocuments.some(
      (doc) => doc.required && !doc.satisfiedForSubmission,
    )
  ) {
    return {
      label: 'Upload Vehicle Documents',
      route: '/(protected)/vehicle-documents',
    };
  }

  if (onboarding.onboardingStatus === 'APPROVED') {
    if (eligibility.currentVehicle.verificationStatus === 'REJECTED') {
      return {
        label: 'Update Vehicle Details',
        route: '/(protected)/vehicle',
      };
    }
    return {
      label: 'Review Application Details',
      route: '/(protected)/review',
    };
  }

  return {
    label:
      onboarding.onboardingStatus === 'REJECTED'
        ? 'Review & Resubmit Application'
        : 'Review & Submit Application',
    route: '/(protected)/review',
  };
}

export function OnboardingDashboardScreen() {
  const router = useRouter();
  const { user, logout, refreshCurrentUser } = useAuth();
  const {
    onboarding,
    profile,
    vehicle,
    status,
    error,
    resourceErrors,
    isRefreshing,
    refreshAll,
  } = useOnboarding();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const handleRefresh = async () => {
    await Promise.allSettled([refreshCurrentUser(), refreshAll()]);
  };

  const handleLogout = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      await logout();
    } finally {
      setIsSigningOut(false);
    }
  };

  if (status === 'loading' && !onboarding && !profile) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
        <View style={styles.centerWrap}>
          <LoadingState message="Loading driver onboarding..." />
        </View>
      </SafeAreaView>
    );
  }

  if (status === 'error' && !onboarding && !profile) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
        <View style={styles.centerWrap}>
          <ErrorState
            testID="dashboard-error-state"
            title="Unable to load onboarding"
            description={error ?? 'Please check your connection and try again.'}
            onRetry={() => void handleRefresh()}
          />
          <AppButton
            testID="dashboard-signout-error-button"
            title="Sign Out"
            variant="danger"
            leadingIcon="logout"
            fullWidth
            loading={isSigningOut}
            onPress={() => void handleLogout()}
          />
        </View>
      </SafeAreaView>
    );
  }

  const accountBadge = user ? mapAccountStatusBadge(user.status) : null;
  const eligibility = onboarding?.eligibility;
  const driverDocsReadyCount =
    eligibility?.driverDocuments.filter((d) => d.satisfiedForSubmission).length ?? 0;
  const driverDocsTotalCount = eligibility?.driverDocuments.length ?? 2;
  const vehicleDocsReadyCount =
    eligibility?.vehicleDocuments.filter((d) => d.satisfiedForSubmission).length ??
    0;
  const vehicleDocsTotalCount = eligibility?.vehicleDocuments.length ?? 5;

  const completedSteps = eligibility
    ? [
        eligibility.profileComplete,
        driverDocsReadyCount === driverDocsTotalCount,
        Boolean(eligibility.currentVehicle),
        vehicleDocsReadyCount === vehicleDocsTotalCount,
      ].filter(Boolean).length
    : 0;

  const recommended = onboarding ? getRecommendedAction(onboarding) : null;
  const nonFatalErrors = Object.values(resourceErrors).filter(
    (msg): msg is string => Boolean(msg),
  );

  const rejectedDocItems = [
    ...(eligibility?.driverDocuments ?? []),
    ...(eligibility?.vehicleDocuments ?? []),
  ].filter((item) => item.status === 'REJECTED' || item.status === 'EXPIRED');

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => void handleRefresh()}
            tintColor={theme.colors.primary}
          />
        }
      >
        <View style={styles.container}>
          <AppHeader
            title={appInfo.name}
            subtitle={profile?.fullName ?? user?.email ?? 'Driver Onboarding'}
            rightAction={
              accountBadge ? (
                <StatusBadge
                  testID="dashboard-account-status"
                  label={accountBadge.label}
                  variant={accountBadge.variant}
                />
              ) : undefined
            }
          />

          {onboarding ? (
            <OnboardingBanner onboarding={onboarding} />
          ) : (
            <ErrorState
              testID="onboarding-partial-error"
              title="Onboarding status unavailable"
              description={
                resourceErrors.onboarding ??
                'Could not fetch your verification status.'
              }
              onRetry={() => void handleRefresh()}
            />
          )}

          {nonFatalErrors.length > 0 && onboarding ? (
            <AppCard testID="partial-warning-card" variant="outlined">
              <AppText variant="label" color="warning">
                Some details failed to refresh
              </AppText>
              <AppText variant="bodySmall" color="muted">
                {nonFatalErrors[0]}
              </AppText>
              <AppButton
                title="Retry Refresh"
                variant="outline"
                leadingIcon="refresh"
                onPress={() => void handleRefresh()}
              />
            </AppCard>
          ) : null}

          {recommended ? (
            <AppCard variant="elevated">
              <View style={styles.rowBetween}>
                <AppText variant="title">Onboarding Progress</AppText>
                <AppText variant="label" color="primary" testID="onboarding-progress-text">
                  {completedSteps} of 4 steps ready
                </AppText>
              </View>
              <AppButton
                testID="recommended-action-button"
                title={recommended.label}
                variant="primary"
                trailingIcon="arrow-right"
                fullWidth
                onPress={() => router.push(recommended.route)}
              />
            </AppCard>
          ) : null}

          {onboarding &&
          onboarding.onboardingStatus !== 'APPROVED' &&
          onboarding.onboardingStatus !== 'PENDING_REVIEW' &&
          onboarding.eligibility.submissionBlockers.length > 0 ? (
            <AppCard testID="submission-blockers-card" variant="outlined">
              <AppText variant="title">Remaining Requirements</AppText>
              {onboarding.eligibility.submissionBlockers.map((blocker) => (
                <AppText key={blocker} variant="bodySmall" color="muted">
                  • {blocker}
                </AppText>
              ))}
            </AppCard>
          ) : null}

          {(onboarding?.onboardingStatus === 'REJECTED' ||
            onboarding?.onboardingStatus === 'PENDING_REVIEW') &&
          (rejectedDocItems.length > 0 ||
            onboarding.eligibility.currentVehicle?.rejectionReason) ? (
            <AppCard testID="rejected-items-summary" variant="outlined">
              <AppText variant="title" color="danger">
                Items Needing Attention
              </AppText>
              {onboarding.eligibility.currentVehicle?.rejectionReason ? (
                <AppText variant="bodySmall">
                  • Vehicle ({onboarding.eligibility.currentVehicle.registrationNumber}):{' '}
                  {onboarding.eligibility.currentVehicle.rejectionReason}
                </AppText>
              ) : null}
              {rejectedDocItems.map((item) => (
                <AppText key={item.documentType} variant="bodySmall">
                  • {item.label}:{' '}
                  {item.rejectionReason ?? 'Expired document must be replaced'}
                </AppText>
              ))}
            </AppCard>
          ) : null}

          <View style={styles.stepsSection}>
            <AppText variant="title">Onboarding Steps</AppText>

            <AppCard
              testID="step-card-profile"
              variant="default"
              onPress={() => router.push('/(protected)/profile')}
              accessibilityLabel="Personal Profile step"
            >
              <View style={styles.stepRow}>
                <MaterialCommunityIcons
                  name="account-circle-outline"
                  size={24}
                  color={theme.colors.primary}
                  accessible={false}
                />
                <View style={styles.stepCopy}>
                  <AppText variant="label">1. Personal Profile</AppText>
                  <AppText variant="bodySmall" color="muted">
                    {eligibility?.profileComplete
                      ? 'All mandatory fields completed'
                      : `${eligibility?.missingProfileFields.length ?? 0} required fields remaining`}
                  </AppText>
                </View>
                <StatusBadge
                  label={eligibility?.profileComplete ? 'Complete' : 'Incomplete'}
                  variant={eligibility?.profileComplete ? 'success' : 'warning'}
                />
              </View>
            </AppCard>

            <AppCard
              testID="step-card-driver-docs"
              variant="default"
              onPress={() => router.push('/(protected)/documents')}
              accessibilityLabel="Personal Documents step"
            >
              <View style={styles.stepRow}>
                <MaterialCommunityIcons
                  name="card-account-details-outline"
                  size={24}
                  color={theme.colors.primary}
                  accessible={false}
                />
                <View style={styles.stepCopy}>
                  <AppText variant="label">2. Personal Documents</AppText>
                  <AppText variant="bodySmall" color="muted">
                    {driverDocsReadyCount} of {driverDocsTotalCount} mandatory
                    documents ready
                  </AppText>
                </View>
                <StatusBadge
                  label={
                    driverDocsReadyCount === driverDocsTotalCount
                      ? 'Uploaded'
                      : 'Action Needed'
                  }
                  variant={
                    driverDocsReadyCount === driverDocsTotalCount
                      ? 'success'
                      : 'warning'
                  }
                />
              </View>
            </AppCard>

            <AppCard
              testID="step-card-vehicle"
              variant="default"
              onPress={() => router.push('/(protected)/vehicle')}
              accessibilityLabel="Vehicle Details step"
            >
              <View style={styles.stepRow}>
                <MaterialCommunityIcons
                  name="car-outline"
                  size={24}
                  color={theme.colors.primary}
                  accessible={false}
                />
                <View style={styles.stepCopy}>
                  <AppText variant="label">3. Vehicle Details</AppText>
                  <AppText variant="bodySmall" color="muted">
                    {vehicle
                      ? `${vehicle.registrationNumber} · ${vehicle.manufacturer} ${vehicle.model}`
                      : eligibility?.currentVehicle
                        ? eligibility.currentVehicle.registrationNumber
                        : 'No current vehicle registered'}
                  </AppText>
                </View>
                {eligibility?.currentVehicle ? (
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
            </AppCard>

            <AppCard
              testID="step-card-vehicle-docs"
              variant="default"
              onPress={() => router.push('/(protected)/vehicle-documents')}
              accessibilityLabel="Vehicle Documents step"
            >
              <View style={styles.stepRow}>
                <MaterialCommunityIcons
                  name="file-document-multiple-outline"
                  size={24}
                  color={theme.colors.primary}
                  accessible={false}
                />
                <View style={styles.stepCopy}>
                  <AppText variant="label">4. Vehicle Documents</AppText>
                  <AppText variant="bodySmall" color="muted">
                    {eligibility?.currentVehicle
                      ? `${vehicleDocsReadyCount} of ${vehicleDocsTotalCount} mandatory documents ready`
                      : 'Register a vehicle first'}
                  </AppText>
                </View>
                <StatusBadge
                  label={
                    !eligibility?.currentVehicle
                      ? 'Pending Vehicle'
                      : vehicleDocsReadyCount === vehicleDocsTotalCount
                        ? 'Uploaded'
                        : 'Action Needed'
                  }
                  variant={
                    !eligibility?.currentVehicle
                      ? 'neutral'
                      : vehicleDocsReadyCount === vehicleDocsTotalCount
                        ? 'success'
                        : 'warning'
                  }
                />
              </View>
            </AppCard>

            {onboarding?.onboardingStatus !== 'APPROVED' ? (
              <AppCard
                testID="step-card-review"
                variant="default"
                onPress={() => router.push('/(protected)/review')}
                accessibilityLabel="Review and Submit Application"
              >
                <View style={styles.stepRow}>
                  <MaterialCommunityIcons
                    name="check-circle-outline"
                    size={24}
                    color={theme.colors.secondary}
                    accessible={false}
                  />
                  <View style={styles.stepCopy}>
                    <AppText variant="label">5. Review & Submit</AppText>
                    <AppText variant="bodySmall" color="muted">
                      {onboarding?.onboardingStatus === 'PENDING_REVIEW'
                        ? 'Application submitted for administrator review'
                        : onboarding?.eligibility.canSubmitOnboarding
                          ? 'Ready for final verification review'
                          : 'Complete previous steps to unlock submission'}
                    </AppText>
                  </View>
                </View>
              </AppCard>
            ) : null}
          </View>

          {onboarding && onboarding.verificationHistory.length > 0 ? (
            <AppCard variant="outlined">
              <AppText variant="title">Verification History</AppText>
              {onboarding.verificationHistory.slice(0, 5).map((entry) => {
                const badge = mapVerificationDecisionBadge(entry.decision);
                return (
                  <View key={entry.id} style={styles.historyItem}>
                    <View style={styles.rowBetween}>
                      <StatusBadge label={badge.label} variant={badge.variant} />
                      <AppText variant="caption" color="muted">
                        {formatIsoDateDisplay(entry.createdAt)}
                      </AppText>
                    </View>
                    {entry.reason ? (
                      <AppText variant="bodySmall" color="muted">
                        {entry.reason}
                      </AppText>
                    ) : null}
                  </View>
                );
              })}
            </AppCard>
          ) : null}

          <View style={styles.stepsSection}>
            <AppText variant="title">Upcoming Trips</AppText>
            <EmptyState
              testID="trips-empty-state"
              iconName="road-variant"
              title="No assigned trips yet"
              description={
                onboarding?.eligibility.dispatchEligible
                  ? 'Trip assignments will appear here once corporate booking and dispatch are active.'
                  : 'Trip assignments will appear here when booking and dispatch are available and your onboarding and compliance requirements are approved.'
              }
            />
          </View>

          <AppCard variant="outlined">
            <View style={styles.controlsRow}>
              <AppButton
                testID="dashboard-refresh-button"
                title={isRefreshing ? 'Refreshing...' : 'Refresh Status'}
                variant="outline"
                leadingIcon="refresh"
                loading={isRefreshing}
                disabled={isSigningOut}
                onPress={() => void handleRefresh()}
                style={styles.controlButton}
              />
              <AppButton
                testID="dashboard-signout-button"
                title={isSigningOut ? 'Signing Out...' : 'Sign Out'}
                variant="danger"
                leadingIcon="logout"
                loading={isSigningOut}
                disabled={isRefreshing}
                onPress={() => void handleLogout()}
                style={styles.controlButton}
              />
            </View>
          </AppCard>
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
    gap: theme.spacing[4],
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
  stepsSection: {
    gap: theme.spacing[3],
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[3],
  },
  stepCopy: {
    flex: 1,
    gap: 2,
  },
  historyItem: {
    gap: theme.spacing[1],
    paddingTop: theme.spacing[2],
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  controlsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing[2],
  },
  controlButton: {
    flex: 1,
    minWidth: 140,
  },
});
