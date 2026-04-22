/**
 * ─── APP COLOR PALETTE ────────────────────────────────────────────────────────
 * Single source of truth for every color in the app.
 * Never use a hardcoded hex string anywhere else — always import from here.
 * ──────────────────────────────────────────────────────────────────────────────
 */
export const colors = {
  // ── Brand / Primary ─────────────────────────────────────────────────────────
  primary:         '#1E5AA8',
  primaryDark:     '#174A8C',
  primaryLight:    '#EEF3FF',   // soft blue bg for pills / highlights
  primaryMid:      '#DBEAFE',   // slightly deeper blue tint
  primarySurface:  '#F0F4FF',   // course-head expanded bg

  // ── Backgrounds ─────────────────────────────────────────────────────────────
  background:      '#F5F7FA',   // main scroll / screen bg
  surface:         '#FFFFFF',   // cards, modals, tab bars
  surfaceSubtle:   '#F8FAFF',   // course header default bg
  surfaceAccent:   '#FAFBFF',   // video list bg
  surfaceGray:     '#F9FAFB',   // note cards

  // ── Text ────────────────────────────────────────────────────────────────────
  textPrimary:     '#1C1D1F',   // headings & body
  textSecondary:   '#6A6F73',   // subtitles / meta
  textMuted:       '#9CA3AF',   // placeholders / disabled text
  textDisabled:    '#CBD5E0',   // dots / separators
  textInverse:     '#FFFFFF',   // text on dark backgrounds

  // ── Borders ─────────────────────────────────────────────────────────────────
  border:          '#EBEBEB',   // card / tab bar borders
  borderLight:     '#F3F4F6',   // video row dividers
  borderMid:       '#E5E7EB',   // note cards
  borderAccent:    '#EEF3FF',   // video list top border / bar track

  // ── Success / Green ─────────────────────────────────────────────────────────
  success:         '#059669',   // completed check / progress
  successLight:    '#D1FAE5',   // 100 % pill bg
  successSurface:  '#ECFDF5',   // submitted badge bg
  successDark:     '#2E7D32',   // darker green (legacy)
  successCircle:   '#DCFCE7',   // done number-circle bg

  // ── Error / Danger ──────────────────────────────────────────────────────────
  error:           '#DC2626',
  errorDark:       '#C62828',
  errorSurface:    '#FEF2F2',

  // ── Neutral grays ───────────────────────────────────────────────────────────
  gray50:          '#F9FAFB',
  gray100:         '#F3F4F6',
  gray200:         '#E5E7EB',
  gray300:         '#D1D5DB',
  gray400:         '#9CA3AF',
  gray500:         '#6B7280',
  gray600:         '#374151',   // empty-state title

  // ── Player / Dark surfaces ──────────────────────────────────────────────────
  dark:            '#1C1D1F',   // video screen bg, headings
  darkSurface:     '#2D2F31',   // empty player bg
  black:           '#000000',   // player background

  // ── Overlay / Transparent ───────────────────────────────────────────────────
  overlayWhiteLight:  'rgba(255,255,255,0.12)',
  overlayWhiteMid:    'rgba(255,255,255,0.22)',
  overlayBlueLight:   'rgba(30,90,168,0.08)',
  overlayDarkLight:   'rgba(0,0,0,0.04)',
  overlayDarkMid:     'rgba(0,0,0,0.06)',
  overlayDarkHover:   'rgba(0,0,0,0.14)',

  // ── Player empty state text ─────────────────────────────────────────────────
  playerEmptyIcon: 'rgba(255,255,255,0.30)',
  playerEmptyText: 'rgba(255,255,255,0.50)',
} as const;

export type ColorName = keyof typeof colors;
