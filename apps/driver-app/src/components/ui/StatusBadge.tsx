import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { theme } from '@/theme';
import { semanticVariants, type SemanticVariant } from '@/theme/variants';

import { AppText } from './AppText';

export interface StatusBadgeProps {
  label: string;
  variant?: SemanticVariant;
  showDot?: boolean;
  accessibilityLabel?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

export function StatusBadge({
  label,
  variant = 'neutral',
  showDot = true,
  accessibilityLabel,
  testID,
  style,
}: StatusBadgeProps) {
  const palette = semanticVariants[variant];

  return (
    <View
      testID={testID}
      accessibilityRole="text"
      accessibilityLabel={accessibilityLabel ?? label}
      style={[
        styles.badge,
        {
          backgroundColor: palette.backgroundColor,
          borderColor: palette.borderColor,
        },
        style,
      ]}
    >
      {showDot ? (
        <View style={[styles.dot, { backgroundColor: palette.indicatorColor }]} />
      ) : null}
      <AppText variant="caption" style={{ color: palette.textColor }} numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[2],
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[1],
    borderRadius: theme.radius.full,
    borderWidth: 1,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: theme.radius.full,
  },
});
