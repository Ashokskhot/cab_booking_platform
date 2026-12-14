import { MaterialCommunityIcons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { appInfo, getApiUrlConfigStatus } from '@/config/env';
import { theme } from '@/theme';

interface SwatchItem {
  label: string;
  hex: string;
}

const BRAND_SWATCHES: readonly SwatchItem[] = [
  { label: 'Emerald', hex: theme.brand.emerald },
  { label: 'Orange', hex: theme.brand.orange },
  { label: 'Navy', hex: theme.brand.navy },
];

export function FoundationWelcome() {
  const { width } = useWindowDimensions();
  const apiStatus = getApiUrlConfigStatus();
  const expoSdkVersion = Constants.expoConfig?.sdkVersion ?? '58';
  const isCompactWidth = width < 380;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          isCompactWidth ? styles.scrollContentCompact : null,
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          <View style={styles.heroCard}>
            <View style={styles.brandRow}>
              <View style={styles.iconTile}>
                <MaterialCommunityIcons
                  name="car-connected"
                  size={28}
                  color={theme.colors.onBrand}
                />
              </View>
              <View style={styles.brandCopy}>
                <Text style={styles.eyebrow}>DRIVER PLATFORM</Text>
                <Text style={styles.title}>{appInfo.name}</Text>
              </View>
            </View>

            <Text style={styles.subtitle}>
              Expo mobile foundation for corporate transportation and vehicle outsourcing
              drivers.
            </Text>

            <View style={styles.pillRow}>
              <View style={styles.statusPill}>
                <View style={styles.statusDot} />
                <Text style={styles.statusPillText}>Expo SDK {expoSdkVersion} Ready</Text>
              </View>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Brand & Theme Integration</Text>
            <Text style={styles.sectionBody}>
              Styled with the React Native theme adapter mapped from @cab-booking/design-tokens.
            </Text>

            <View style={styles.swatchRow}>
              {BRAND_SWATCHES.map((swatch) => (
                <View key={swatch.label} style={styles.swatchCard}>
                  <View style={[styles.swatchDot, { backgroundColor: swatch.hex }]} />
                  <Text style={styles.swatchLabel}>{swatch.label}</Text>
                  <Text style={styles.swatchHex}>{swatch.hex}</Text>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Environment Configuration</Text>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Android Package</Text>
              <Text style={styles.metaValue}>{appInfo.androidPackage}</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>API Endpoint</Text>
              <Text style={styles.metaValue} numberOfLines={2}>
                {apiStatus.apiUrl ?? 'Not configured (set EXPO_PUBLIC_API_URL)'}
              </Text>
            </View>
            {apiStatus.isLoopbackHost ? (
              <Text style={styles.warningNote}>
                Note: localhost/127.0.0.1 targets the Android device itself. Set
                EXPO_PUBLIC_API_URL to your computer&apos;s LAN IP when testing on a physical
                phone.
              </Text>
            ) : null}
          </View>

          <View style={styles.footerCard}>
            <MaterialCommunityIcons
              name="shield-check-outline"
              size={20}
              color={theme.colors.primary}
            />
            <Text style={styles.footerText}>
              Foundation milestone active. Authentication, onboarding, vehicle, and document
              workflows will be added in subsequent milestones.
            </Text>
          </View>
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
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[5],
    alignItems: 'center',
  },
  scrollContentCompact: {
    paddingHorizontal: theme.spacing[3],
  },
  container: {
    width: '100%',
    maxWidth: 540,
    gap: theme.spacing[4],
  },
  heroCard: {
    backgroundColor: theme.brand.navy,
    borderRadius: theme.radius.xl,
    padding: theme.spacing[5],
    gap: theme.spacing[3],
    ...theme.elevation.md,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[3],
  },
  iconTile: {
    width: 52,
    height: 52,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.brand.emerald,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandCopy: {
    flex: 1,
  },
  eyebrow: {
    color: theme.colors.secondary,
    fontSize: theme.typography.fontSize.xs,
    fontWeight: theme.typography.fontWeight.bold,
    letterSpacing: 1,
  },
  title: {
    color: theme.colors.onBrand,
    fontSize: theme.typography.fontSize['2xl'],
    lineHeight: theme.typography.lineHeight['2xl'],
    fontWeight: theme.typography.fontWeight.bold,
    fontFamily: theme.typography.fontFamily.sans,
  },
  subtitle: {
    color: theme.colors.mutedSurface,
    fontSize: theme.typography.fontSize.sm,
    lineHeight: theme.typography.lineHeight.sm,
    fontFamily: theme.typography.fontFamily.sans,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[2],
    backgroundColor: theme.colors.accentSurface,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[1],
    borderRadius: theme.radius.full,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.primary,
  },
  statusPillText: {
    color: theme.colors.accentForeground,
    fontSize: theme.typography.fontSize.xs,
    fontWeight: theme.typography.fontWeight.semibold,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing[4],
    gap: theme.spacing[3],
    ...theme.elevation.sm,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.typography.fontSize.lg,
    lineHeight: theme.typography.lineHeight.lg,
    fontWeight: theme.typography.fontWeight.bold,
    fontFamily: theme.typography.fontFamily.sans,
  },
  sectionBody: {
    color: theme.colors.textMuted,
    fontSize: theme.typography.fontSize.sm,
    lineHeight: theme.typography.lineHeight.sm,
    fontFamily: theme.typography.fontFamily.sans,
  },
  swatchRow: {
    flexDirection: 'row',
    gap: theme.spacing[3],
  },
  swatchCard: {
    flex: 1,
    backgroundColor: theme.colors.background,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing[3],
    gap: theme.spacing[1],
  },
  swatchDot: {
    width: 24,
    height: 24,
    borderRadius: theme.radius.full,
    marginBottom: theme.spacing[1],
  },
  swatchLabel: {
    color: theme.colors.text,
    fontSize: theme.typography.fontSize.xs,
    fontWeight: theme.typography.fontWeight.semibold,
  },
  swatchHex: {
    color: theme.colors.textMuted,
    fontSize: theme.typography.fontSize.xs,
  },
  metaRow: {
    gap: theme.spacing[1],
  },
  metaLabel: {
    color: theme.colors.textMuted,
    fontSize: theme.typography.fontSize.xs,
    fontWeight: theme.typography.fontWeight.semibold,
    textTransform: 'uppercase',
  },
  metaValue: {
    color: theme.colors.text,
    fontSize: theme.typography.fontSize.sm,
    lineHeight: theme.typography.lineHeight.sm,
    fontWeight: theme.typography.fontWeight.medium,
  },
  divider: {
    height: 1,
    backgroundColor: theme.colors.border,
  },
  warningNote: {
    color: theme.colors.warning,
    backgroundColor: theme.colors.secondarySurface,
    padding: theme.spacing[3],
    borderRadius: theme.radius.md,
    fontSize: theme.typography.fontSize.xs,
    lineHeight: theme.typography.lineHeight.xs,
  },
  footerCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing[3],
    backgroundColor: theme.colors.mutedSurface,
    borderRadius: theme.radius.lg,
    padding: theme.spacing[4],
  },
  footerText: {
    flex: 1,
    color: theme.colors.mutedForeground,
    fontSize: theme.typography.fontSize.xs,
    lineHeight: theme.typography.lineHeight.xs,
  },
});
