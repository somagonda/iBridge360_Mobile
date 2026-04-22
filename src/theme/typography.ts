/**
 * ─── FONT FAMILY ──────────────────────────────────────────────────────────────
 * Change BASE_FONT to switch the entire app's typeface in one place.
 * The font files must be placed in src/assets/fonts/ and linked via
 * react-native.config.js  →  npx react-native-asset
 *
 * Font file naming convention expected:  <BASE_FONT>-<Weight>.ttf
 * e.g. Montserrat-Regular.ttf, Montserrat-Bold.ttf …
 * ──────────────────────────────────────────────────────────────────────────────
 */
const BASE_FONT = 'Montserrat'; // ← change only this line to swap the whole font

export const typography = {
  thin:            `${BASE_FONT}-Thin`,
  extraLight:      `${BASE_FONT}-ExtraLight`,
  light:           `${BASE_FONT}-Light`,
  regular:         `${BASE_FONT}-Regular`,
  medium:          `${BASE_FONT}-Medium`,
  semiBold:        `${BASE_FONT}-SemiBold`,
  bold:            `${BASE_FONT}-Bold`,
  extraBold:       `${BASE_FONT}-ExtraBold`,
  black:           `${BASE_FONT}-Black`,

  // Italic variants
  thinItalic:      `${BASE_FONT}-ThinItalic`,
  lightItalic:     `${BASE_FONT}-LightItalic`,
  italic:          `${BASE_FONT}-Italic`,
  mediumItalic:    `${BASE_FONT}-MediumItalic`,
  semiBoldItalic:  `${BASE_FONT}-SemiBoldItalic`,
  boldItalic:      `${BASE_FONT}-BoldItalic`,
} as const;

export type TypographyKey = keyof typeof typography;
