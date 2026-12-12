# `@cab-booking/design-tokens`

Framework-independent design foundations shared by Cab Booking Platform
clients. This package has no React, DOM, or React Native dependency.

## Admin Web setup

Add the workspace package to a client manifest:

```json
{
  "dependencies": {
    "@cab-booking/design-tokens": "workspace:*"
  }
}
```

Import the CSS variables before consuming them in the client stylesheet:

```css
@import "@cab-booking/design-tokens/tokens.css";
```

The stylesheet defines the approved brand palette, semantic colors, Manrope
typography values, spacing scale, radii, elevation, and light/dark theme
variables. Add the `.dark` class to the application root to use the dark
semantic theme; brand colors remain available as `--cb-brand-*`. Use
`--cb-color-on-brand` for readable content on brand-colored surfaces.
Modal and drawer overlays use the theme-specific `--cb-color-scrim` token.

For code that needs typed token or status values, import the plain TypeScript
exports:

```ts
import { designTokens } from '@cab-booking/design-tokens';

const warningColor = designTokens.color.light.warning;
const statusTone = designTokens.status.PENDING_VERIFICATION;
```

## Conventions

- Keep this package limited to design values and shared status-tone definitions;
  UI components belong in their consuming applications.
- Use the `--cb-*` prefix for CSS custom properties to avoid collisions.
- Keep CSS custom properties and the TypeScript `designTokens` object in sync.
- Use semantic colors in components; reserve brand tokens for brand identity.
- Add new platform status mappings here only when they have a stable shared
  visual meaning. Do not define feature-specific UI or fabricate status values.
