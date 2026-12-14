import { designTokens } from '@cab-booking/design-tokens';

import { getThemeColors, theme, toNativeColor, tokenSizeToNumber } from '@/theme';

describe('Driver App theme adapter', () => {
  it('converts rem and px token sizes into numeric values', () => {
    expect(tokenSizeToNumber('0')).toBe(0);
    expect(tokenSizeToNumber('0.25rem')).toBe(4);
    expect(tokenSizeToNumber('1rem')).toBe(16);
    expect(tokenSizeToNumber('1.5rem')).toBe(24);
    expect(tokenSizeToNumber('9999px')).toBe(9999);
  });

  it('converts CSS Color Level 4 rgb slash alpha syntax to rgba()', () => {
    expect(toNativeColor('rgb(16 37 74 / 40%)')).toBe('rgba(16, 37, 74, 0.4)');
    expect(toNativeColor('#188352')).toBe('#188352');
  });

  it('preserves shared brand tokens and derives native spacing, radii, and elevation', () => {
    expect(theme.brand).toEqual(designTokens.brand);
    expect(theme.colors.primary).toBe(designTokens.color.light.primary);
    expect(theme.colors.scrim).toBe('rgba(16, 37, 74, 0.4)');
    expect(theme.spacing[4]).toBe(16);
    expect(theme.radius.lg).toBe(12);
    expect(theme.elevation.md.elevation).toBe(3);
    expect(getThemeColors('dark').background).toBe(designTokens.color.dark.background);
  });
});
