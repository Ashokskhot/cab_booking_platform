# `@cab-booking/design-tokens`

Framework-independent design foundations shared by Cab Booking Platform clients.

This package contains design values and shared platform status mappings. It has no React, DOM, Tailwind, or React Native dependency.

## Package structure

- `src/index.ts` — strongly typed design tokens and platform status mappings.
- `src/tokens.css` — CSS custom properties for web applications.

## Installation

Add the workspace package to a client manifest:

```json
{
  "dependencies": {
    "@cab-booking/design-tokens": "workspace:*"
  }
}
```

## CSS usage

Import the CSS variables into the consuming application's stylesheet:

```css
@import "@cab-booking/design-tokens/tokens.css";
```

The stylesheet provides:

- Brand palette: emerald, orange and navy.
- Theme colors: background, surface, text, border and semantic colors.
- Semantic foreground and surface colors.
- Typography: Manrope font family, font sizes, weights and line heights.
- Spacing scale.
- Border radius scale.
- Elevation and shadow values.
- Light and dark themes.

The default theme is light. Add the `.dark` class to the application root to activate the dark theme.

Brand colors use the `--cb-brand-*` prefix. Theme colors use `--cb-color-*`.

## TypeScript usage

Import the typed token definitions:

```ts
import { designTokens } from '@cab-booking/design-tokens';

const primaryColor = designTokens.color.light.primary;
const warningColor = designTokens.color.light.warning;
const darkBackground = designTokens.color.dark.background;

const statusTone = designTokens.status.PENDING_VERIFICATION;
```

The exported `PlatformStatus` and `StatusTone` types provide shared status typing.

## Token conventions

- Use camelCase property names in TypeScript.
- Use kebab-case CSS custom property names.
- Use the `--cb-*` prefix for CSS variables to avoid naming collisions.
- Keep TypeScript and CSS token values synchronized.
- Maintain identical semantic property sets for light and dark themes.
- Use semantic colors rather than hardcoding colors in consuming applications.
- Preserve existing brand colors and their intended meaning.
- Keep application-specific aliases, such as Tailwind and shadcn variables, inside the consuming application.
- Add shared status mappings only when their visual meaning is stable across platform clients.

## Theme compatibility

The TypeScript token object and CSS variables must expose equivalent semantic tokens and synchronized values for both light and dark themes. TypeScript uses camelCase property names, while CSS uses kebab-case custom properties.

When adding or changing a token:

1. Update both TypeScript and CSS.
2. Provide values for both light and dark themes.
3. Preserve compatibility with existing consumers.
4. Update this documentation when the token structure changes.

## Framework independence

This package must remain independent of UI frameworks.

- React components belong in consuming applications.
- Tailwind and shadcn aliases belong in Admin Web.
- React Native components and platform-specific styling belong in Expo applications.
- Shared design values belong in this package.
