import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AppButton,
  AppCard,
  AppHeader,
  AppInput,
  AppText,
  ErrorState,
  LoadingState,
} from '@/components';
import type { ValidationErrors } from '@/features/auth/validation';
import { useOnboarding } from '@/features/onboarding/OnboardingContext';
import {
  toUpdateDriverProfileRequest,
  validateProfileForm,
  type ProfileFormValues,
} from '@/features/onboarding/validation';
import { onboardingApi } from '@/services/onboarding/onboardingApi';
import { theme } from '@/theme';
import { semanticVariants } from '@/theme/variants';
import { ApiClientError } from '@/types/api';
import type { DriverProfileResponse } from '@/types/onboarding';

export interface ProfileScreenProps {
  updateProfileFn?: typeof onboardingApi.updateProfile;
}

function toInitialValues(profile: DriverProfileResponse | null): ProfileFormValues {
  return {
    fullName: profile?.fullName ?? '',
    phone: profile?.phone ?? '',
    address: profile?.address ?? '',
    city: profile?.city ?? '',
    state: profile?.state ?? '',
    country: profile?.country ?? '',
    postalCode: profile?.postalCode ?? '',
    drivingExperienceYears:
      profile?.drivingExperienceYears !== null &&
      profile?.drivingExperienceYears !== undefined
        ? String(profile.drivingExperienceYears)
        : '',
    languagesText: profile?.languages.join(', ') ?? '',
    emergencyContactName: profile?.emergencyContactName ?? '',
    emergencyContactPhone: profile?.emergencyContactPhone ?? '',
  };
}

export function ProfileScreen({
  updateProfileFn = onboardingApi.updateProfile,
}: ProfileScreenProps) {
  const router = useRouter();
  const {
    profile,
    onboarding,
    status,
    resourceErrors,
    isEditLocked,
    refreshAll,
    syncAfterMutation,
  } = useOnboarding();

  const [draft, setDraft] = useState<ProfileFormValues | null>(null);
  const [errors, setErrors] = useState<ValidationErrors<ProfileFormValues>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const values = draft ?? toInitialValues(profile);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/(protected)');
  };

  const handleChange = (field: keyof ProfileFormValues, value: string) => {
    setDraft((prev) => ({
      ...(prev ?? toInitialValues(profile)),
      [field]: value,
    }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (serverError) setServerError(null);
    if (savedNotice) setSavedNotice(null);
  };

  const handleSave = async () => {
    if (isEditLocked || isSaving) {
      return;
    }

    const validationErrors = validateProfileForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setServerError(null);
    setSavedNotice(null);
    setIsSaving(true);

    try {
      await updateProfileFn(toUpdateDriverProfileRequest(values));
      await syncAfterMutation();
      setDraft(null);
      setSavedNotice('Personal profile saved successfully.');
    } catch (error) {
      if (error instanceof ApiClientError) {
        setServerError(
          error.fieldErrors.length > 0
            ? error.fieldErrors[0] ?? error.message
            : error.message,
        );
      } else if (error instanceof Error) {
        setServerError(error.message);
      } else {
        setServerError('Unable to save your profile right now.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const missingFields = onboarding?.eligibility.missingProfileFields ?? [];
  const info = semanticVariants.info;
  const success = semanticVariants.success;
  const warning = semanticVariants.warning;

  if (status === 'loading' && !profile) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
        <View style={styles.centerWrap}>
          <LoadingState message="Loading personal profile..." />
        </View>
      </SafeAreaView>
    );
  }

  if (!profile && resourceErrors.profile) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
        <View style={styles.container}>
          <AppHeader
            title="Personal Profile"
            showBack
            onBackPress={handleBack}
          />
          <ErrorState
            title="Unable to load profile"
            description={resourceErrors.profile}
            onRetry={() => void refreshAll()}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.container}>
            <AppHeader
              title="Personal Profile"
              subtitle="Driver contact, address, and emergency details"
              showBack
              onBackPress={handleBack}
            />

            {isEditLocked ? (
              <View
                testID="profile-locked-banner"
                style={[
                  styles.banner,
                  {
                    backgroundColor: info.backgroundColor,
                    borderColor: info.borderColor,
                  },
                ]}
              >
                <AppText variant="label" style={{ color: info.textColor }}>
                  Read-Only During Review
                </AppText>
                <AppText variant="bodySmall" style={{ color: info.textColor }}>
                  Your application is under administrator review. Profile changes
                  are locked until review finishes.
                </AppText>
              </View>
            ) : missingFields.length > 0 ? (
              <View
                testID="profile-missing-fields-banner"
                style={[
                  styles.banner,
                  {
                    backgroundColor: warning.backgroundColor,
                    borderColor: warning.borderColor,
                  },
                ]}
              >
                <AppText variant="label" style={{ color: warning.textColor }}>
                  Required Fields Incomplete
                </AppText>
                <AppText variant="bodySmall" style={{ color: warning.textColor }}>
                  Missing: {missingFields.join(', ')}
                </AppText>
              </View>
            ) : null}

            {serverError ? (
              <ErrorState
                testID="profile-save-error"
                title="Could not save profile"
                description={serverError}
              />
            ) : null}

            {savedNotice ? (
              <View
                testID="profile-save-success"
                style={[
                  styles.banner,
                  {
                    backgroundColor: success.backgroundColor,
                    borderColor: success.borderColor,
                  },
                ]}
              >
                <AppText variant="bodySmall" style={{ color: success.textColor }}>
                  {savedNotice}
                </AppText>
              </View>
            ) : null}

            <AppCard variant="elevated">
              <AppInput
                testID="profile-fullname-input"
                label="Full Name"
                required
                value={values.fullName}
                onChangeText={(text) => handleChange('fullName', text)}
                error={errors.fullName}
                disabled={isEditLocked || isSaving}
              />
              <AppInput
                testID="profile-phone-input"
                label="Phone Number"
                required
                keyboardType="phone-pad"
                value={values.phone}
                onChangeText={(text) => handleChange('phone', text)}
                error={errors.phone}
                disabled={isEditLocked || isSaving}
              />
              <AppInput
                testID="profile-address-input"
                label="Street Address"
                required
                multiline
                value={values.address}
                onChangeText={(text) => handleChange('address', text)}
                error={errors.address}
                disabled={isEditLocked || isSaving}
              />
              <AppInput
                testID="profile-city-input"
                label="City"
                required
                value={values.city}
                onChangeText={(text) => handleChange('city', text)}
                error={errors.city}
                disabled={isEditLocked || isSaving}
              />
              <AppInput
                testID="profile-state-input"
                label="State / Province"
                required
                value={values.state}
                onChangeText={(text) => handleChange('state', text)}
                error={errors.state}
                disabled={isEditLocked || isSaving}
              />
              <AppInput
                testID="profile-country-input"
                label="Country"
                required
                value={values.country}
                onChangeText={(text) => handleChange('country', text)}
                error={errors.country}
                disabled={isEditLocked || isSaving}
              />
              <AppInput
                testID="profile-postalcode-input"
                label="Postal Code"
                required
                value={values.postalCode}
                onChangeText={(text) => handleChange('postalCode', text)}
                error={errors.postalCode}
                disabled={isEditLocked || isSaving}
              />
              <AppInput
                testID="profile-experience-input"
                label="Driving Experience (Years)"
                required
                keyboardType="number-pad"
                helperText="Enter whole years from 0 to 80 (0 is valid)."
                value={values.drivingExperienceYears}
                onChangeText={(text) =>
                  handleChange('drivingExperienceYears', text)
                }
                error={errors.drivingExperienceYears}
                disabled={isEditLocked || isSaving}
              />
              <AppInput
                testID="profile-languages-input"
                label="Languages Spoken"
                helperText="Optional. Comma-separated (e.g. English, Hindi)."
                value={values.languagesText}
                onChangeText={(text) => handleChange('languagesText', text)}
                error={errors.languagesText}
                disabled={isEditLocked || isSaving}
              />
              <AppInput
                testID="profile-emergency-name-input"
                label="Emergency Contact Name"
                required
                value={values.emergencyContactName}
                onChangeText={(text) =>
                  handleChange('emergencyContactName', text)
                }
                error={errors.emergencyContactName}
                disabled={isEditLocked || isSaving}
              />
              <AppInput
                testID="profile-emergency-phone-input"
                label="Emergency Contact Phone"
                required
                keyboardType="phone-pad"
                value={values.emergencyContactPhone}
                onChangeText={(text) =>
                  handleChange('emergencyContactPhone', text)
                }
                error={errors.emergencyContactPhone}
                disabled={isEditLocked || isSaving}
              />

              {!isEditLocked ? (
                <AppButton
                  testID="profile-save-button"
                  title={isSaving ? 'Saving Profile...' : 'Save Personal Profile'}
                  variant="primary"
                  leadingIcon="content-save-outline"
                  loading={isSaving}
                  disabled={isSaving}
                  fullWidth
                  onPress={() => void handleSave()}
                />
              ) : null}
            </AppCard>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  flex: {
    flex: 1,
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
