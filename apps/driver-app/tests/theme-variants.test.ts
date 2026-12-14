import { theme } from '@/theme';
import {
  buttonVariants,
  cardVariants,
  semanticVariants,
  touchTargets,
  typographyVariants,
} from '@/theme/variants';

describe('Driver App theme variants', () => {
  it('defines all typography, button, card, and semantic variants', () => {
    expect(Object.keys(typographyVariants)).toEqual([
      'heading',
      'title',
      'subtitle',
      'body',
      'bodySmall',
      'label',
      'caption',
    ]);
    expect(Object.keys(buttonVariants)).toEqual([
      'primary',
      'secondary',
      'outline',
      'ghost',
      'danger',
    ]);
    expect(Object.keys(cardVariants)).toEqual(['default', 'elevated', 'outlined']);
    expect(Object.keys(semanticVariants)).toEqual([
      'success',
      'warning',
      'danger',
      'info',
      'neutral',
    ]);
  });

  it('uses WCAG-accessible foreground colors and minimum 48dp touch targets', () => {
    expect(touchTargets.minHeight).toBe(48);
    expect(buttonVariants.secondary.textColor).toBe(theme.colors.secondaryForeground);
    expect(semanticVariants.success.textColor).toBe(theme.colors.accentForeground);
    expect(semanticVariants.warning.textColor).toBe(theme.colors.secondaryForeground);
  });
});
