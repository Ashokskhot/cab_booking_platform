import { StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';

import {
  textColors,
  typographyVariants,
  type AppTextColor,
  type AppTextVariant,
} from '@/theme/variants';

export interface AppTextProps extends TextProps {
  variant?: AppTextVariant;
  color?: AppTextColor;
  weight?: TextStyle['fontWeight'];
}

export function AppText({
  variant = 'body',
  color = 'default',
  weight,
  style,
  accessibilityRole,
  ...rest
}: AppTextProps) {
  const defaultRole =
    variant === 'heading' || variant === 'title' ? 'header' : accessibilityRole;

  return (
    <Text
      accessibilityRole={accessibilityRole ?? defaultRole}
      style={[
        styles.base,
        typographyVariants[variant],
        { color: textColors[color] },
        weight ? { fontWeight: weight } : null,
        style,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  base: {
    includeFontPadding: false,
  },
});
