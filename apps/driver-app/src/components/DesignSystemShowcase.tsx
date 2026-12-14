import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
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
  FormField,
  LoadingState,
  StatusBadge,
} from '@/components';
import { appInfo, getApiUrlConfigStatus } from '@/config/env';
import { theme } from '@/theme';

const BRAND_SWATCHES = [
  { label: 'Emerald', hex: theme.brand.emerald },
  { label: 'Orange', hex: theme.brand.orange },
  { label: 'Navy', hex: theme.brand.navy },
] as const;

export function DesignSystemShowcase() {
  const { width } = useWindowDimensions();
  const [sampleName, setSampleName] = useState('');
  const [sampleSecret, setSampleSecret] = useState('');
  const [hideSecret, setHideSecret] = useState(true);
  const [isLoadingDemo, setIsLoadingDemo] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  const apiStatus = getApiUrlConfigStatus();
  const isCompactWidth = width < 380;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            isCompactWidth ? styles.scrollContentCompact : null,
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.container}>
            <AppHeader
              title={appInfo.name}
              subtitle="Milestone 3 Design System Showcase"
              rightAction={<StatusBadge label="SDK 58" variant="info" />}
            />

            <AppCard variant="elevated">
              <AppText variant="caption" color="secondary">
                BRAND IDENTITY
              </AppText>
              <AppText variant="heading">Native UI Component Kit</AppText>
              <AppText variant="bodySmall" color="muted">
                Reusable native primitives styled from @cab-booking/design-tokens for Android
                devices.
              </AppText>
              <View style={styles.swatchRow}>
                {BRAND_SWATCHES.map((swatch) => (
                  <View key={swatch.label} style={styles.swatchItem}>
                    <View style={[styles.swatchColor, { backgroundColor: swatch.hex }]} />
                    <AppText variant="caption">{swatch.label}</AppText>
                    <AppText variant="caption" color="muted">
                      {swatch.hex}
                    </AppText>
                  </View>
                ))}
              </View>
            </AppCard>

            <AppCard variant="default">
              <AppText variant="title">Typography Hierarchy</AppText>
              <AppText variant="heading">Heading — Display Title</AppText>
              <AppText variant="title">Title — Section Heading</AppText>
              <AppText variant="subtitle">Subtitle — Emphasized Context</AppText>
              <AppText variant="body">Body — Primary readable paragraph copy.</AppText>
              <AppText variant="bodySmall" color="muted">
                Body Small — Supporting guidance and metadata text.
              </AppText>
              <AppText variant="label">Label — Interactive & Field Label</AppText>
              <AppText variant="caption" color="muted">
                Caption — Helper text and compact timestamps
              </AppText>
            </AppCard>

            <AppCard variant="default">
              <AppText variant="title">Buttons & States</AppText>
              <View style={styles.buttonStack}>
                <AppButton
                  title="Primary Action"
                  variant="primary"
                  leadingIcon="check"
                  onPress={() => setIsLoadingDemo((prev) => !prev)}
                />
                <AppButton
                  title="Secondary Action"
                  variant="secondary"
                  trailingIcon="arrow-right"
                  onPress={() => setIsLoadingDemo(false)}
                />
                <AppButton title="Outline Action" variant="outline" onPress={() => {}} />
                <AppButton title="Ghost Action" variant="ghost" onPress={() => {}} />
                <AppButton title="Danger Action" variant="danger" onPress={() => {}} />
                <AppButton title="Disabled State" variant="primary" disabled />
                <AppButton
                  title={isLoadingDemo ? 'Loading Demo Active' : 'Loading State'}
                  variant="primary"
                  loading
                />
              </View>
            </AppCard>

            <AppCard variant="default">
              <AppText variant="title">Inputs & Form Fields</AppText>
              <AppInput
                label="Contact Label"
                required
                placeholder="Enter sample text"
                value={sampleName}
                onChangeText={setSampleName}
                leadingIcon="account-outline"
                helperText="Supports focus highlight and helper captions."
              />
              <AppInput
                label="Protected Entry"
                placeholder="Enter sample code"
                value={sampleSecret}
                onChangeText={setSampleSecret}
                secureTextEntry={hideSecret}
                leadingIcon="lock-outline"
                trailingIcon={hideSecret ? 'eye-outline' : 'eye-off-outline'}
                trailingIconLabel={hideSecret ? 'Show value' : 'Hide value'}
                onTrailingIconPress={() => setHideSecret((prev) => !prev)}
              />
              <AppInput
                label="Validation Error Sample"
                placeholder="Required value"
                error="This field displays inline validation feedback."
              />
              <AppInput
                label="Read-Only Sample"
                value="Disabled input state"
                disabled
              />
              <FormField
                label="Generic FormField Wrapper"
                helperText="Works independently with any custom control."
              >
                <View style={styles.customFieldSlot}>
                  <AppText variant="bodySmall" color="muted">
                    Custom slot content
                  </AppText>
                </View>
              </FormField>
            </AppCard>

            <AppCard variant="outlined">
              <AppText variant="title">Card Variants & Badges</AppText>
              <AppText variant="bodySmall" color="muted">
                Semantic status badges render without domain-specific coupling:
              </AppText>
              <View style={styles.badgeWrap}>
                <StatusBadge label="Success" variant="success" />
                <StatusBadge label="Warning" variant="warning" />
                <StatusBadge label="Danger" variant="danger" />
                <StatusBadge label="Info" variant="info" />
                <StatusBadge label="Neutral" variant="neutral" />
              </View>
            </AppCard>

            <AppCard variant="default">
              <AppText variant="title">Feedback States</AppText>
              <LoadingState message="Synchronizing display preview..." size="small" />
              <ErrorState
                title="Connection Preview"
                description={
                  retryCount > 0
                    ? `Retry triggered ${retryCount} time(s).`
                    : 'Tap retry to verify interactive feedback handling.'
                }
                onRetry={() => setRetryCount((count) => count + 1)}
              />
              <EmptyState
                title="No Sample Items"
                description="Empty states keep layout spacing and actions consistent."
                actionLabel="Reset Retry Counter"
                onAction={() => setRetryCount(0)}
              />
            </AppCard>

            <AppCard variant="outlined">
              <AppText variant="caption" color="muted">
                Environment: {appInfo.androidPackage} ·{' '}
                {apiStatus.apiUrl ?? 'EXPO_PUBLIC_API_URL not configured'}
              </AppText>
            </AppCard>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[4],
    alignItems: 'center',
  },
  scrollContentCompact: {
    paddingHorizontal: theme.spacing[3],
  },
  container: {
    width: '100%',
    maxWidth: 560,
    gap: theme.spacing[4],
  },
  swatchRow: {
    flexDirection: 'row',
    gap: theme.spacing[3],
  },
  swatchItem: {
    flex: 1,
    backgroundColor: theme.colors.background,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing[3],
    gap: theme.spacing[1],
  },
  swatchColor: {
    width: 24,
    height: 24,
    borderRadius: theme.radius.full,
  },
  buttonStack: {
    gap: theme.spacing[3],
  },
  badgeWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing[2],
  },
  customFieldSlot: {
    minHeight: 44,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.mutedSurface,
    paddingHorizontal: theme.spacing[3],
    justifyContent: 'center',
  },
});
