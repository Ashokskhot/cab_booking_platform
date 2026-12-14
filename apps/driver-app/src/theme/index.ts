import { designTokens } from '@cab-booking/design-tokens';
import { Platform, type TextStyle, type ViewStyle } from 'react-native';

const ROOT_FONT_SIZE_PX = 16;

type FontWeightToken = TextStyle['fontWeight'];

/**
 * Converts a CSS rem/px token string (such as '0.75rem', '16px', '0') into a
 * React Native numeric density-independent pixel value.
 */
export function tokenSizeToNumber(value: string): number {
  const trimmed = value.trim();
  if (trimmed === '0') {
    return 0;
  }
  if (trimmed.endsWith('rem')) {
    const parsed = Number.parseFloat(trimmed.slice(0, -3));
    return Number.isFinite(parsed) ? Math.round(parsed * ROOT_FONT_SIZE_PX) : 0;
  }
  if (trimmed.endsWith('px')) {
    const parsed = Number.parseFloat(trimmed.slice(0, -2));
    return Number.isFinite(parsed) ? Math.round(parsed) : 0;
  }
  const numeric = Number.parseFloat(trimmed);
  return Number.isFinite(numeric) ? numeric : 0;
}

/**
 * Converts CSS Color Level 4 space/slash rgb() values (for example
 * 'rgb(16 37 74 / 40%)') into React Native compatible rgba() strings.
 */
export function toNativeColor(value: string): string {
  const match = value
    .trim()
    .match(/^rgb\(\s*(\d+)\s+(\d+)\s+(\d+)\s*\/\s*(\d+(?:\.\d+)?)%\s*\)$/i);

  if (!match) {
    return value;
  }

  const [, r, g, b, percent] = match;
  const alpha = Number(percent) / 100;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

type RawColorSet = Record<keyof typeof designTokens.color.light, string>;

function adaptColorSet(source: RawColorSet) {
  return {
    background: toNativeColor(source.background),
    surface: toNativeColor(source.surface),
    scrim: toNativeColor(source.scrim),
    onBrand: toNativeColor(source.onBrand),
    text: toNativeColor(source.text),
    textMuted: toNativeColor(source.textMuted),
    border: toNativeColor(source.border),
    primary: toNativeColor(source.primary),
    primaryForeground: toNativeColor(source.primaryForeground),
    secondary: toNativeColor(source.secondary),
    secondarySurface: toNativeColor(source.secondarySurface),
    secondaryForeground: toNativeColor(source.secondaryForeground),
    accentSurface: toNativeColor(source.accentSurface),
    accentForeground: toNativeColor(source.accentForeground),
    mutedSurface: toNativeColor(source.mutedSurface),
    mutedForeground: toNativeColor(source.mutedForeground),
    destructiveForeground: toNativeColor(source.destructiveForeground),
    success: toNativeColor(source.success),
    warning: toNativeColor(source.warning),
    destructive: toNativeColor(source.destructive),
    info: toNativeColor(source.info),
  };
}

export type NativeColorPalette = ReturnType<typeof adaptColorSet>;

const fontFamilySans = Platform.select({
  android: 'sans-serif',
  ios: 'System',
  default: 'System',
});

const fontSizes = {
  xs: tokenSizeToNumber(designTokens.typography.fontSize.xs),
  sm: tokenSizeToNumber(designTokens.typography.fontSize.sm),
  base: tokenSizeToNumber(designTokens.typography.fontSize.base),
  lg: tokenSizeToNumber(designTokens.typography.fontSize.lg),
  xl: tokenSizeToNumber(designTokens.typography.fontSize.xl),
  '2xl': tokenSizeToNumber(designTokens.typography.fontSize['2xl']),
  '3xl': tokenSizeToNumber(designTokens.typography.fontSize['3xl']),
  '4xl': tokenSizeToNumber(designTokens.typography.fontSize['4xl']),
} as const;

const spacing = {
  0: tokenSizeToNumber(designTokens.spacing['0']),
  1: tokenSizeToNumber(designTokens.spacing['1']),
  2: tokenSizeToNumber(designTokens.spacing['2']),
  3: tokenSizeToNumber(designTokens.spacing['3']),
  4: tokenSizeToNumber(designTokens.spacing['4']),
  5: tokenSizeToNumber(designTokens.spacing['5']),
  6: tokenSizeToNumber(designTokens.spacing['6']),
  8: tokenSizeToNumber(designTokens.spacing['8']),
  10: tokenSizeToNumber(designTokens.spacing['10']),
  12: tokenSizeToNumber(designTokens.spacing['12']),
  16: tokenSizeToNumber(designTokens.spacing['16']),
} as const;

const radius = {
  none: tokenSizeToNumber(designTokens.radius.none),
  sm: tokenSizeToNumber(designTokens.radius.sm),
  md: tokenSizeToNumber(designTokens.radius.md),
  lg: tokenSizeToNumber(designTokens.radius.lg),
  xl: tokenSizeToNumber(designTokens.radius.xl),
  '2xl': tokenSizeToNumber(designTokens.radius['2xl']),
  full: tokenSizeToNumber(designTokens.radius.full),
} as const;

const fontWeights: Record<keyof typeof designTokens.typography.fontWeight, FontWeightToken> = {
  regular: String(designTokens.typography.fontWeight.regular) as FontWeightToken,
  medium: String(designTokens.typography.fontWeight.medium) as FontWeightToken,
  semibold: String(designTokens.typography.fontWeight.semibold) as FontWeightToken,
  bold: String(designTokens.typography.fontWeight.bold) as FontWeightToken,
  extrabold: String(designTokens.typography.fontWeight.extrabold) as FontWeightToken,
};

function computeLineHeight(size: number, multiplier: number): number {
  return Math.round(size * multiplier);
}

const lineHeights = {
  xs: computeLineHeight(fontSizes.xs, designTokens.typography.lineHeight.normal),
  sm: computeLineHeight(fontSizes.sm, designTokens.typography.lineHeight.normal),
  base: computeLineHeight(fontSizes.base, designTokens.typography.lineHeight.normal),
  lg: computeLineHeight(fontSizes.lg, designTokens.typography.lineHeight.tight),
  xl: computeLineHeight(fontSizes.xl, designTokens.typography.lineHeight.tight),
  '2xl': computeLineHeight(fontSizes['2xl'], designTokens.typography.lineHeight.tight),
  '3xl': computeLineHeight(fontSizes['3xl'], designTokens.typography.lineHeight.tight),
  '4xl': computeLineHeight(fontSizes['4xl'], designTokens.typography.lineHeight.tight),
} as const;

type NativeElevationStyle = Pick<
  ViewStyle,
  'shadowColor' | 'shadowOffset' | 'shadowOpacity' | 'shadowRadius' | 'elevation'
>;

const elevation: Record<keyof typeof designTokens.elevation, NativeElevationStyle> = {
  none: {
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  sm: {
    shadowColor: designTokens.brand.navy,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  md: {
    shadowColor: designTokens.brand.navy,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  lg: {
    shadowColor: designTokens.brand.navy,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 6,
  },
};

export const lightColors = adaptColorSet(designTokens.color.light);
export const darkColors = adaptColorSet(designTokens.color.dark);

export function getThemeColors(scheme: 'light' | 'dark' = 'light'): NativeColorPalette {
  return scheme === 'dark' ? darkColors : lightColors;
}

export const theme = {
  brand: designTokens.brand,
  colors: lightColors,
  typography: {
    fontFamily: {
      sans: fontFamilySans,
    },
    fontSize: fontSizes,
    fontWeight: fontWeights,
    lineHeight: lineHeights,
  },
  spacing,
  radius,
  elevation,
  status: designTokens.status,
} as const;

export type AppTheme = typeof theme;
