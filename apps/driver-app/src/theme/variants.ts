import type { TextStyle, ViewStyle } from 'react-native';

import { theme } from '@/theme';

export type AppTextVariant =
  | 'heading'
  | 'title'
  | 'subtitle'
  | 'body'
  | 'bodySmall'
  | 'label'
  | 'caption';

export type AppTextColor =
  | 'default'
  | 'muted'
  | 'primary'
  | 'secondary'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'onBrand';

export type AppButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type AppCardVariant = 'default' | 'elevated' | 'outlined';
export type SemanticVariant = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export const touchTargets = {
  minHeight: 48,
  headerActionSize: 48,
  iconHitSlop: 8,
} as const;

export const typographyVariants: Record<
  AppTextVariant,
  Pick<TextStyle, 'fontSize' | 'lineHeight' | 'fontWeight' | 'fontFamily'>
> = {
  heading: {
    fontFamily: theme.typography.fontFamily.sans,
    fontSize: theme.typography.fontSize['2xl'],
    lineHeight: theme.typography.lineHeight['2xl'],
    fontWeight: theme.typography.fontWeight.bold,
  },
  title: {
    fontFamily: theme.typography.fontFamily.sans,
    fontSize: theme.typography.fontSize.lg,
    lineHeight: theme.typography.lineHeight.lg,
    fontWeight: theme.typography.fontWeight.bold,
  },
  subtitle: {
    fontFamily: theme.typography.fontFamily.sans,
    fontSize: theme.typography.fontSize.base,
    lineHeight: theme.typography.lineHeight.base,
    fontWeight: theme.typography.fontWeight.medium,
  },
  body: {
    fontFamily: theme.typography.fontFamily.sans,
    fontSize: theme.typography.fontSize.base,
    lineHeight: theme.typography.lineHeight.base,
    fontWeight: theme.typography.fontWeight.regular,
  },
  bodySmall: {
    fontFamily: theme.typography.fontFamily.sans,
    fontSize: theme.typography.fontSize.sm,
    lineHeight: theme.typography.lineHeight.sm,
    fontWeight: theme.typography.fontWeight.regular,
  },
  label: {
    fontFamily: theme.typography.fontFamily.sans,
    fontSize: theme.typography.fontSize.sm,
    lineHeight: theme.typography.lineHeight.sm,
    fontWeight: theme.typography.fontWeight.semibold,
  },
  caption: {
    fontFamily: theme.typography.fontFamily.sans,
    fontSize: theme.typography.fontSize.xs,
    lineHeight: theme.typography.lineHeight.xs,
    fontWeight: theme.typography.fontWeight.medium,
  },
};

export const textColors: Record<AppTextColor, string> = {
  default: theme.colors.text,
  muted: theme.colors.textMuted,
  primary: theme.colors.primary,
  secondary: theme.colors.secondary,
  success: theme.colors.success,
  warning: theme.colors.warning,
  danger: theme.colors.destructive,
  info: theme.colors.info,
  onBrand: theme.colors.onBrand,
};

export interface ButtonVariantStyle {
  container: ViewStyle;
  pressed: ViewStyle;
  textColor: string;
  spinnerColor: string;
}

export const buttonVariants: Record<AppButtonVariant, ButtonVariantStyle> = {
  primary: {
    container: {
      backgroundColor: theme.colors.primary,
      borderWidth: 1,
      borderColor: theme.colors.primary,
    },
    pressed: {
      opacity: 0.88,
    },
    textColor: theme.colors.primaryForeground,
    spinnerColor: theme.colors.primaryForeground,
  },
  secondary: {
    container: {
      backgroundColor: theme.colors.secondary,
      borderWidth: 1,
      borderColor: theme.colors.secondary,
    },
    pressed: {
      opacity: 0.88,
    },
    textColor: theme.colors.secondaryForeground,
    spinnerColor: theme.colors.secondaryForeground,
  },
  outline: {
    container: {
      backgroundColor: theme.colors.surface,
      borderWidth: 1.5,
      borderColor: theme.colors.primary,
    },
    pressed: {
      backgroundColor: theme.colors.accentSurface,
    },
    textColor: theme.colors.primary,
    spinnerColor: theme.colors.primary,
  },
  ghost: {
    container: {
      backgroundColor: 'transparent',
      borderWidth: 1,
      borderColor: 'transparent',
    },
    pressed: {
      backgroundColor: theme.colors.mutedSurface,
    },
    textColor: theme.colors.text,
    spinnerColor: theme.colors.text,
  },
  danger: {
    container: {
      backgroundColor: theme.colors.destructive,
      borderWidth: 1,
      borderColor: theme.colors.destructive,
    },
    pressed: {
      opacity: 0.88,
    },
    textColor: theme.colors.destructiveForeground,
    spinnerColor: theme.colors.destructiveForeground,
  },
};

export const cardVariants: Record<AppCardVariant, ViewStyle> = {
  default: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  elevated: {
    backgroundColor: theme.colors.surface,
    borderWidth: 0,
    ...theme.elevation.md,
  },
  outlined: {
    backgroundColor: theme.colors.background,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
  },
};

export interface SemanticVariantStyle {
  backgroundColor: string;
  borderColor: string;
  textColor: string;
  indicatorColor: string;
}

export const semanticVariants: Record<SemanticVariant, SemanticVariantStyle> = {
  success: {
    backgroundColor: theme.colors.accentSurface,
    borderColor: theme.colors.success,
    textColor: theme.colors.accentForeground,
    indicatorColor: theme.colors.success,
  },
  warning: {
    backgroundColor: theme.colors.secondarySurface,
    borderColor: theme.colors.warning,
    textColor: theme.colors.secondaryForeground,
    indicatorColor: theme.colors.warning,
  },
  danger: {
    backgroundColor: 'rgba(220, 38, 38, 0.08)',
    borderColor: theme.colors.destructive,
    textColor: theme.colors.text,
    indicatorColor: theme.colors.destructive,
  },
  info: {
    backgroundColor: 'rgba(37, 99, 235, 0.08)',
    borderColor: theme.colors.info,
    textColor: theme.colors.text,
    indicatorColor: theme.colors.info,
  },
  neutral: {
    backgroundColor: theme.colors.mutedSurface,
    borderColor: theme.colors.border,
    textColor: theme.colors.text,
    indicatorColor: theme.colors.textMuted,
  },
};
