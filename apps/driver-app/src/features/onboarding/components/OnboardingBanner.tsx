import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { AppCard, AppText, StatusBadge } from '@/components';
import {
  formatIsoDateDisplay,
  mapOnboardingStatusBadge,
} from '@/features/onboarding/statusMapping';
import { theme } from '@/theme';
import { semanticVariants, type SemanticVariant } from '@/theme/variants';
import type { DriverOnboardingResponse } from '@/types/onboarding';

export interface OnboardingBannerProps {
  onboarding: DriverOnboardingResponse;
  testID?: string;
}

function bannerMeta(onboarding: DriverOnboardingResponse): {
  title: string;
  description: string;
  tone: SemanticVariant;
  icon: 'clock-outline' | 'check-decagram' | 'alert-circle-outline' | 'clipboard-text-outline';
} {
  switch (onboarding.onboardingStatus) {
    case 'PENDING_REVIEW':
      return {
        title: 'Application Under Review',
        description: onboarding.onboardingSubmittedAt
          ? `Submitted on ${formatIsoDateDisplay(onboarding.onboardingSubmittedAt)}. Editing and uploads are locked while an administrator reviews your details.`
          : 'Your application is under review. Editing and uploads are temporarily locked.',
        tone: 'info',
        icon: 'clock-outline',
      };
    case 'REJECTED':
      return {
        title: 'Action Required: Application Rejected',
        description:
          onboarding.rejectionReason ??
          'Review the rejection feedback below, update the affected items, and resubmit your application.',
        tone: 'danger',
        icon: 'alert-circle-outline',
      };
    case 'APPROVED':
      return {
        title: 'Onboarding Approved',
        description: onboarding.eligibility.dispatchEligible
          ? 'Your driver profile, vehicle, and compliance documents meet all active dispatch requirements.'
          : 'Your onboarding is approved, but dispatch eligibility is currently paused until the remaining requirements below are resolved.',
        tone: onboarding.eligibility.dispatchEligible ? 'success' : 'warning',
        icon: onboarding.eligibility.dispatchEligible
          ? 'check-decagram'
          : 'alert-circle-outline',
      };
    case 'PENDING_SUBMISSION':
    default:
      return {
        title: onboarding.eligibility.canSubmitOnboarding
          ? 'Ready to Submit'
          : 'Complete Onboarding Requirements',
        description: onboarding.eligibility.canSubmitOnboarding
          ? 'All required profile, vehicle, and document steps are complete. Review your application and submit for verification.'
          : 'Finish the required profile, vehicle, and document steps below before submitting for verification.',
        tone: onboarding.eligibility.canSubmitOnboarding ? 'info' : 'warning',
        icon: 'clipboard-text-outline',
      };
  }
}

export function OnboardingBanner({
  onboarding,
  testID,
}: OnboardingBannerProps) {
  const statusBadge = mapOnboardingStatusBadge(onboarding.onboardingStatus);
  const meta = bannerMeta(onboarding);
  const palette = semanticVariants[meta.tone];

  return (
    <AppCard
      testID={testID ?? 'onboarding-banner'}
      variant="outlined"
      style={{
        backgroundColor: palette.backgroundColor,
        borderColor: palette.borderColor,
      }}
    >
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <MaterialCommunityIcons
            name={meta.icon}
            size={22}
            color={palette.indicatorColor}
            accessible={false}
          />
          <AppText
            variant="title"
            style={{ color: palette.textColor, flexShrink: 1 }}
          >
            {meta.title}
          </AppText>
        </View>
        <StatusBadge
          testID="onboarding-status-badge"
          label={statusBadge.label}
          variant={statusBadge.variant}
        />
      </View>

      <AppText variant="bodySmall" style={{ color: palette.textColor }}>
        {meta.description}
      </AppText>

      {onboarding.onboardingStatus === 'APPROVED' ? (
        <View style={styles.dispatchSection}>
          <View style={styles.dispatchRow}>
            <AppText variant="label">Dispatch Eligibility</AppText>
            <StatusBadge
              testID="dispatch-eligible-badge"
              label={
                onboarding.eligibility.dispatchEligible
                  ? 'Eligible for Dispatch'
                  : 'Not Eligible'
              }
              variant={
                onboarding.eligibility.dispatchEligible ? 'success' : 'warning'
              }
            />
          </View>
          {!onboarding.eligibility.dispatchEligible &&
          onboarding.eligibility.dispatchBlockers.length > 0 ? (
            <View style={styles.blockerList}>
              {onboarding.eligibility.dispatchBlockers.map((blocker) => (
                <AppText key={blocker} variant="caption" color="danger">
                  • {blocker}
                </AppText>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </AppCard>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: theme.spacing[2],
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[2],
    flex: 1,
    minWidth: 180,
  },
  dispatchSection: {
    gap: theme.spacing[2],
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    paddingTop: theme.spacing[3],
  },
  dispatchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: theme.spacing[2],
  },
  blockerList: {
    gap: theme.spacing[1],
  },
});
