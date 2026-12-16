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
  EmptyState,
  ErrorState,
  LoadingState,
  StatusBadge,
} from '@/components';
import type { ValidationErrors } from '@/features/auth/validation';
import { OptionChipGroup } from '@/features/onboarding/components/OptionChipGroup';
import { useOnboarding } from '@/features/onboarding/OnboardingContext';
import {
  formatIsoDateDisplay,
  mapVehicleVerificationBadge,
} from '@/features/onboarding/statusMapping';
import {
  toVehicleRequest,
  validateVehicleForm,
  VEHICLE_FUEL_OPTIONS,
  VEHICLE_TYPE_OPTIONS,
  type VehicleFormValues,
} from '@/features/onboarding/validation';
import { onboardingApi } from '@/services/onboarding/onboardingApi';
import { theme } from '@/theme';
import { semanticVariants } from '@/theme/variants';
import { ApiClientError } from '@/types/api';
import type { VehicleResponse } from '@/types/onboarding';

export interface VehicleScreenProps {
  registerVehicleFn?: typeof onboardingApi.registerVehicle;
  updateCurrentVehicleFn?: typeof onboardingApi.updateCurrentVehicle;
  replaceVehicleFn?: typeof onboardingApi.replaceVehicle;
  getVehicleHistoryFn?: typeof onboardingApi.getVehicleHistory;
}

function emptyVehicleValues(): VehicleFormValues {
  return {
    registrationNumber: '',
    vehicleType: 'SEDAN',
    manufacturer: '',
    model: '',
    manufacturingYear: '',
    seatingCapacity: '',
    fuelType: 'PETROL',
    color: '',
  };
}

function toVehicleFormValues(vehicle: VehicleResponse | null): VehicleFormValues {
  if (!vehicle) {
    return emptyVehicleValues();
  }
  return {
    registrationNumber: vehicle.registrationNumber,
    vehicleType: vehicle.vehicleType,
    manufacturer: vehicle.manufacturer,
    model: vehicle.model,
    manufacturingYear: String(vehicle.manufacturingYear),
    seatingCapacity: String(vehicle.seatingCapacity),
    fuelType: vehicle.fuelType,
    color: vehicle.color,
  };
}

export function VehicleScreen({
  registerVehicleFn = onboardingApi.registerVehicle,
  updateCurrentVehicleFn = onboardingApi.updateCurrentVehicle,
  replaceVehicleFn = onboardingApi.replaceVehicle,
  getVehicleHistoryFn = onboardingApi.getVehicleHistory,
}: VehicleScreenProps) {
  const router = useRouter();
  const {
    vehicle,
    status,
    resourceErrors,
    isEditLocked,
    refreshAll,
    syncAfterMutation,
  } = useOnboarding();

  const [modeOverride, setModeOverride] = useState<'replace' | null>(null);
  const [draft, setDraft] = useState<VehicleFormValues | null>(null);
  const [errors, setErrors] = useState<ValidationErrors<VehicleFormValues>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<'edit' | 'replace' | null>(
    null,
  );
  const [isSaving, setIsSaving] = useState(false);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyItems, setHistoryItems] = useState<VehicleResponse[] | null>(
    null,
  );

  const mode: 'register' | 'edit' | 'replace' =
    modeOverride === 'replace' && vehicle
      ? 'replace'
      : vehicle
        ? 'edit'
        : 'register';

  const baseValues =
    mode === 'replace' ? emptyVehicleValues() : toVehicleFormValues(vehicle);
  const values = draft ?? baseValues;

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/(protected)');
  };

  const handleFieldChange = <K extends keyof VehicleFormValues>(
    field: K,
    nextValue: VehicleFormValues[K],
  ) => {
    setDraft((prev) => ({
      ...(prev ?? baseValues),
      [field]: nextValue,
    }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (serverError) setServerError(null);
    if (savedNotice) setSavedNotice(null);
    if (confirmAction) setConfirmAction(null);
  };

  const handleEnterReplaceMode = () => {
    if (isEditLocked || isSaving || !vehicle) return;
    setModeOverride('replace');
    setDraft(emptyVehicleValues());
    setErrors({});
    setServerError(null);
    setSavedNotice(null);
    setConfirmAction(null);
  };

  const handleCancelReplaceMode = () => {
    setModeOverride(null);
    setDraft(null);
    setErrors({});
    setServerError(null);
    setConfirmAction(null);
  };

  const executeSave = async (action: 'register' | 'edit' | 'replace') => {
    if (isEditLocked || isSaving) return;

    setIsSaving(true);
    setServerError(null);
    setSavedNotice(null);

    try {
      const payload = toVehicleRequest(values);
      if (action === 'register') {
        await registerVehicleFn(payload);
        setDraft(null);
        setSavedNotice('Vehicle registered successfully.');
      } else if (action === 'edit') {
        await updateCurrentVehicleFn(payload);
        setDraft(null);
        setSavedNotice(
          'Vehicle details updated. Verification status reset to pending review.',
        );
      } else {
        await replaceVehicleFn(payload);
        setModeOverride(null);
        setDraft(null);
        setHistoryItems(null);
        setSavedNotice(
          'Vehicle replaced. Your previous vehicle has been moved to history.',
        );
      }

      setConfirmAction(null);
      await syncAfterMutation();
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
        setServerError('Unable to save vehicle details right now.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handlePrimaryAction = () => {
    if (isEditLocked || isSaving) return;

    const validationErrors = validateVehicleForm(values, {
      requireDifferentRegistrationFrom:
        mode === 'replace' ? vehicle?.registrationNumber : null,
    });

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setServerError(null);

    if (mode === 'register') {
      void executeSave('register');
    } else if (mode === 'edit') {
      setConfirmAction('edit');
    } else {
      setConfirmAction('replace');
    }
  };

  const handleToggleHistory = async () => {
    const nextOpen = !historyOpen;
    setHistoryOpen(nextOpen);
    if (!nextOpen || historyItems !== null || historyLoading) {
      return;
    }

    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const records = await getVehicleHistoryFn();
      setHistoryItems(records);
    } catch (error) {
      setHistoryError(
        error instanceof ApiClientError
          ? error.message
          : 'Unable to load vehicle history right now.',
      );
    } finally {
      setHistoryLoading(false);
    }
  };

  if (status === 'loading' && !vehicle && !resourceErrors.vehicle) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
        <View style={styles.centerWrap}>
          <LoadingState message="Loading vehicle details..." />
        </View>
      </SafeAreaView>
    );
  }

  if (!vehicle && resourceErrors.vehicle) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
        <View style={styles.container}>
          <AppHeader title="Vehicle Details" showBack onBackPress={handleBack} />
          <ErrorState
            title="Unable to load vehicle"
            description={resourceErrors.vehicle}
            onRetry={() => void refreshAll()}
          />
        </View>
      </SafeAreaView>
    );
  }

  const info = semanticVariants.info;
  const warning = semanticVariants.warning;
  const danger = semanticVariants.danger;
  const success = semanticVariants.success;
  const vehicleBadge = vehicle
    ? mapVehicleVerificationBadge(vehicle.verificationStatus)
    : null;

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
              title="Vehicle Details"
              subtitle="One current vehicle per driver"
              showBack
              onBackPress={handleBack}
            />

            {isEditLocked ? (
              <View
                testID="vehicle-locked-banner"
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
                  Vehicle registration, edits, and replacement are locked while
                  your application is under administrator review.
                </AppText>
              </View>
            ) : null}

            {vehicle ? (
              <AppCard testID="current-vehicle-summary" variant="outlined">
                <View style={styles.rowBetween}>
                  <View style={styles.summaryTitle}>
                    <AppText variant="title">{vehicle.registrationNumber}</AppText>
                    <AppText variant="bodySmall" color="muted">
                      {vehicle.manufacturer} {vehicle.model} ({vehicle.manufacturingYear})
                    </AppText>
                  </View>
                  {vehicleBadge ? (
                    <StatusBadge
                      testID="vehicle-verification-badge"
                      label={vehicleBadge.label}
                      variant={vehicleBadge.variant}
                    />
                  ) : null}
                </View>

                {vehicle.rejectionReason ? (
                  <View
                    testID="vehicle-rejection-reason"
                    style={[
                      styles.banner,
                      {
                        backgroundColor: danger.backgroundColor,
                        borderColor: danger.borderColor,
                      },
                    ]}
                  >
                    <AppText variant="label" style={{ color: danger.textColor }}>
                      Vehicle Rejection Reason
                    </AppText>
                    <AppText variant="bodySmall" style={{ color: danger.textColor }}>
                      {vehicle.rejectionReason}
                    </AppText>
                  </View>
                ) : null}

                {!isEditLocked ? (
                  <View style={styles.modeRow}>
                    {mode === 'replace' ? (
                      <AppButton
                        testID="cancel-replace-mode-button"
                        title="Back to Edit Current Vehicle"
                        variant="outline"
                        fullWidth
                        onPress={handleCancelReplaceMode}
                        disabled={isSaving}
                      />
                    ) : (
                      <AppButton
                        testID="enter-replace-mode-button"
                        title="Replace With Another Vehicle"
                        variant="outline"
                        leadingIcon="swap-horizontal"
                        fullWidth
                        onPress={handleEnterReplaceMode}
                        disabled={isSaving}
                      />
                    )}
                  </View>
                ) : null}
              </AppCard>
            ) : null}

            {mode === 'replace' && vehicle ? (
              <View
                testID="vehicle-replace-notice"
                style={[
                  styles.banner,
                  {
                    backgroundColor: warning.backgroundColor,
                    borderColor: warning.borderColor,
                  },
                ]}
              >
                <AppText variant="label" style={{ color: warning.textColor }}>
                  Replace Current Vehicle
                </AppText>
                <AppText variant="bodySmall" style={{ color: warning.textColor }}>
                  Your existing vehicle ({vehicle.registrationNumber}) will move
                  to history. The new vehicle must use a different registration
                  number and will require document uploads and verification.
                </AppText>
              </View>
            ) : null}

            {serverError ? (
              <ErrorState
                testID="vehicle-save-error"
                title="Vehicle action failed"
                description={serverError}
              />
            ) : null}

            {savedNotice ? (
              <View
                testID="vehicle-save-success"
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
              <AppText variant="title">
                {mode === 'register'
                  ? 'Register Your Vehicle'
                  : mode === 'replace'
                    ? 'Replacement Vehicle Details'
                    : 'Edit Current Vehicle'}
              </AppText>

              <AppInput
                testID="vehicle-reg-input"
                label="Registration Number"
                required
                autoCapitalize="characters"
                placeholder="e.g. MH12AB1234"
                value={values.registrationNumber}
                onChangeText={(text) =>
                  handleFieldChange('registrationNumber', text)
                }
                error={errors.registrationNumber}
                disabled={isEditLocked || isSaving}
              />

              <OptionChipGroup
                label="Vehicle Type"
                required
                options={VEHICLE_TYPE_OPTIONS}
                value={values.vehicleType}
                onChange={(next) => handleFieldChange('vehicleType', next)}
                disabled={isEditLocked || isSaving}
                testIDPrefix="vehicle-type"
              />

              <AppInput
                testID="vehicle-manufacturer-input"
                label="Manufacturer"
                required
                placeholder="e.g. Toyota"
                value={values.manufacturer}
                onChangeText={(text) => handleFieldChange('manufacturer', text)}
                error={errors.manufacturer}
                disabled={isEditLocked || isSaving}
              />

              <AppInput
                testID="vehicle-model-input"
                label="Model"
                required
                placeholder="e.g. Etios"
                value={values.model}
                onChangeText={(text) => handleFieldChange('model', text)}
                error={errors.model}
                disabled={isEditLocked || isSaving}
              />

              <AppInput
                testID="vehicle-year-input"
                label="Manufacturing Year"
                required
                keyboardType="number-pad"
                placeholder="e.g. 2023"
                value={values.manufacturingYear}
                onChangeText={(text) =>
                  handleFieldChange('manufacturingYear', text)
                }
                error={errors.manufacturingYear}
                disabled={isEditLocked || isSaving}
              />

              <AppInput
                testID="vehicle-seats-input"
                label="Seating Capacity"
                required
                keyboardType="number-pad"
                placeholder="e.g. 4"
                value={values.seatingCapacity}
                onChangeText={(text) =>
                  handleFieldChange('seatingCapacity', text)
                }
                error={errors.seatingCapacity}
                disabled={isEditLocked || isSaving}
              />

              <OptionChipGroup
                label="Fuel Type"
                required
                options={VEHICLE_FUEL_OPTIONS}
                value={values.fuelType}
                onChange={(next) => handleFieldChange('fuelType', next)}
                disabled={isEditLocked || isSaving}
                testIDPrefix="vehicle-fuel"
              />

              <AppInput
                testID="vehicle-color-input"
                label="Colour"
                required
                placeholder="e.g. White"
                value={values.color}
                onChangeText={(text) => handleFieldChange('color', text)}
                error={errors.color}
                disabled={isEditLocked || isSaving}
              />

              {confirmAction ? (
                <View
                  testID="vehicle-confirm-panel"
                  style={[
                    styles.banner,
                    {
                      backgroundColor: warning.backgroundColor,
                      borderColor: warning.borderColor,
                    },
                  ]}
                >
                  <AppText variant="label" style={{ color: warning.textColor }}>
                    {confirmAction === 'edit'
                      ? 'Confirm Vehicle Update'
                      : 'Confirm Vehicle Replacement'}
                  </AppText>
                  <AppText variant="bodySmall" style={{ color: warning.textColor }}>
                    {confirmAction === 'edit'
                      ? 'Saving vehicle edits resets your vehicle verification status to Pending Review, requiring administrator re-verification.'
                      : `Replacing ${vehicle?.registrationNumber ?? 'your current vehicle'} moves it into history and requires verifying the new vehicle and its documents.`}
                  </AppText>
                  <View style={styles.confirmButtons}>
                    <AppButton
                      testID="vehicle-confirm-cancel"
                      title="Cancel"
                      variant="outline"
                      disabled={isSaving}
                      onPress={() => setConfirmAction(null)}
                      style={styles.confirmBtn}
                    />
                    <AppButton
                      testID="vehicle-confirm-proceed"
                      title={
                        isSaving
                          ? 'Saving...'
                          : confirmAction === 'edit'
                            ? 'Confirm Update'
                            : 'Confirm Replace'
                      }
                      variant={
                        confirmAction === 'replace' ? 'secondary' : 'primary'
                      }
                      loading={isSaving}
                      disabled={isSaving}
                      onPress={() => void executeSave(confirmAction)}
                      style={styles.confirmBtn}
                    />
                  </View>
                </View>
              ) : !isEditLocked ? (
                <AppButton
                  testID="vehicle-submit-button"
                  title={
                    isSaving
                      ? 'Saving...'
                      : mode === 'register'
                        ? 'Register Vehicle'
                        : mode === 'replace'
                          ? 'Replace Vehicle'
                          : 'Save Vehicle Changes'
                  }
                  variant={mode === 'replace' ? 'secondary' : 'primary'}
                  leadingIcon="car-cog"
                  loading={isSaving}
                  disabled={isSaving}
                  fullWidth
                  onPress={handlePrimaryAction}
                />
              ) : null}
            </AppCard>

            {vehicle ? (
              <AppCard variant="outlined">
                <View style={styles.rowBetween}>
                  <View style={styles.summaryTitle}>
                    <AppText variant="title">Vehicle History</AppText>
                    <AppText variant="bodySmall" color="muted">
                      Previously replaced vehicles
                    </AppText>
                  </View>
                  <AppButton
                    testID="toggle-vehicle-history-button"
                    title={historyOpen ? 'Hide' : 'Show'}
                    variant="outline"
                    onPress={() => void handleToggleHistory()}
                  />
                </View>

                {historyOpen ? (
                  historyLoading ? (
                    <LoadingState
                      size="small"
                      message="Loading vehicle history..."
                    />
                  ) : historyError ? (
                    <ErrorState
                      title="Unable to load history"
                      description={historyError}
                      onRetry={() => {
                        setHistoryItems(null);
                        setHistoryOpen(false);
                        void handleToggleHistory();
                      }}
                    />
                  ) : historyItems && historyItems.length > 0 ? (
                    <View style={styles.historyList}>
                      {historyItems.map((item) => (
                        <View
                          key={item.id}
                          testID={`history-vehicle-${item.id}`}
                          style={styles.historyItem}
                        >
                          <View style={styles.rowBetween}>
                            <AppText variant="label">
                              {item.registrationNumber}
                            </AppText>
                            <StatusBadge label={item.status} variant="neutral" />
                          </View>
                          <AppText variant="bodySmall" color="muted">
                            {item.manufacturer} {item.model} ({item.manufacturingYear}) ·{' '}
                            {formatIsoDateDisplay(item.createdAt)}
                          </AppText>
                        </View>
                      ))}
                    </View>
                  ) : (
                    <EmptyState
                      title="No previous vehicles"
                      description="Replaced vehicles will appear here."
                    />
                  )
                ) : null}
              </AppCard>
            ) : null}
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
    gap: theme.spacing[2],
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing[2],
  },
  summaryTitle: {
    flex: 1,
    gap: 2,
  },
  modeRow: {
    paddingTop: theme.spacing[1],
  },
  confirmButtons: {
    flexDirection: 'row',
    gap: theme.spacing[2],
  },
  confirmBtn: {
    flex: 1,
  },
  historyList: {
    gap: theme.spacing[2],
  },
  historyItem: {
    paddingTop: theme.spacing[2],
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    gap: theme.spacing[1],
  },
});
