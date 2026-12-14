import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { theme } from '@/theme';
import { cardVariants, type AppCardVariant } from '@/theme/variants';

export interface AppCardProps {
  variant?: AppCardVariant;
  padding?: keyof typeof theme.spacing;
  onPress?: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

export function AppCard({
  variant = 'default',
  padding = 4,
  onPress,
  disabled = false,
  accessibilityLabel,
  accessibilityHint,
  testID,
  style,
  children,
}: AppCardProps) {
  const paddingValue = theme.spacing[padding];

  if (onPress) {
    return (
      <Pressable
        testID={testID}
        onPress={disabled ? undefined : onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ disabled }}
        style={({ pressed }) => [
          styles.base,
          { padding: paddingValue },
          cardVariants[variant],
          pressed && !disabled ? styles.pressed : null,
          disabled ? styles.disabled : null,
          style,
        ]}
      >
        {children}
      </Pressable>
    );
  }

  return (
    <View
      testID={testID}
      style={[styles.base, { padding: paddingValue }, cardVariants[variant], style]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: theme.radius.lg,
    gap: theme.spacing[3],
  },
  pressed: {
    opacity: 0.9,
  },
  disabled: {
    opacity: 0.6,
  },
});
