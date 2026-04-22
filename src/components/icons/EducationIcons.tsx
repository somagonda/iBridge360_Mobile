/**
 * Corporate / education UI icons (SVG). Prefer these over emoji in product screens.
 */
import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors } from '../../theme';

export type IconProps = { size?: number; color?: string };

const defaultColor = colors.primary;

export function IconCheck({ size = 14, color = '#FFFFFF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M5 12l5 5L20 7" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function IconClose({ size = 14, color = colors.textSecondary }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M6 6l12 12M18 6L6 18" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

export function IconInfo({ size = 14, color = '#FFFFFF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth={1.8} />
      <Path d="M12 10v6M12 7h.01" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

export function IconAlertTriangle({ size = 18, color = colors.error }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3l10 18H2L12 3z"
        stroke={color}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <Path d="M12 9v4M12 16h.01" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

export function IconChevronRight({ size = 16, color = defaultColor }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M10 6l6 6-6 6" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function IconBarsChart({ size = 22, color = defaultColor }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M4 19V5M4 19h16" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Path d="M8 15v-4M12 15V8M16 15v-6" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

export function IconClipboard({ size = 22, color = defaultColor }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9 5h6l1 2h3v14H5V7h3l1-2z"
        stroke={color}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <Path d="M9 12h6M9 16h4" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
    </Svg>
  );
}

export function IconBook({ size = 22, color = defaultColor }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 5h6a2 2 0 0 1 2 2v13a1 1 0 0 0-1-1H5V5zM19 5h-6a2 2 0 0 0-2 2v13a1 1 0 0 1 1-1h7V5z"
        stroke={color}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function IconDocument({ size = 22, color = defaultColor }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M14 3H7v18h10V7l-3-4z"
        stroke={color}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <Path d="M14 3v4h4M9 13h6M9 17h4" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
    </Svg>
  );
}

export function IconMicrophone({ size = 22, color = defaultColor }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="9" y="3" width="6" height="11" rx="3" stroke={color} strokeWidth={1.6} />
      <Path d="M6 11a6 6 0 0 0 12 0M12 19v2" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
    </Svg>
  );
}

export function IconHeadphones({ size = 22, color = defaultColor }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 14v3a2 2 0 0 0 2 2h1v-7H6a2 2 0 0 0-2 2zm16 0v3a2 2 0 0 1-2 2h-1v-7h1a2 2 0 0 1 2 2z"
        stroke={color}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <Path d="M4 14a8 8 0 0 1 16 0" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
    </Svg>
  );
}

export function IconVideo({ size = 22, color = defaultColor }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="6" width="14" height="12" rx="2" stroke={color} strokeWidth={1.6} />
      <Path d="M17 10l4-2v8l-4-2v-4z" fill={color} />
    </Svg>
  );
}

export function IconGraduationCap({ size = 22, color = defaultColor }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M3 10l9-4 9 4-9 4-9-4z" stroke={color} strokeWidth={1.6} strokeLinejoin="round" />
      <Path d="M6 11.5V16c0 1 3 3 6 3s6-2 6-3v-4.5" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
    </Svg>
  );
}

export function IconSearch({ size = 22, color = defaultColor }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="10" cy="10" r="6" stroke={color} strokeWidth={1.8} />
      <Path d="M15 15l5 5" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

export function IconTarget({ size = 22, color = defaultColor }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="8" stroke={color} strokeWidth={1.6} />
      <Circle cx="12" cy="12" r="4" stroke={color} strokeWidth={1.6} />
      <Circle cx="12" cy="12" r="1.2" fill={color} />
    </Svg>
  );
}

export function IconBriefcase({ size = 22, color = defaultColor }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="4" y="8" width="16" height="11" rx="2" stroke={color} strokeWidth={1.6} />
      <Path d="M9 8V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" stroke={color} strokeWidth={1.6} />
    </Svg>
  );
}

export function IconBrain({ size = 22, color = defaultColor }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 4c-2 0-3 1.5-3 3 0 .5.1 1 .3 1.4C8 8.5 7 9.8 7 11.5 7 13 8 14.2 9.3 14.7 9.1 15 9 15.4 9 16c0 1.7 1.3 3 3 3s3-1.3 3-3c0-.6-.1-1-.3-1.3C16.2 14.2 17 13 17 11.5c0-1.7-1-3-2.3-3.6.2-.4.3-.9.3-1.4 0-1.5-1-3-3-3z"
        stroke={color}
        strokeWidth={1.4}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function IconRocket({ size = 22, color = defaultColor }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M12 3c3 3 4 7 4 11v5l-2-2-2 2-2-2-2 2v-5c0-4 1-8 4-11z" stroke={color} strokeWidth={1.5} strokeLinejoin="round" />
      <Path d="M12 14v3" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
    </Svg>
  );
}

export function IconLayers({ size = 22, color = defaultColor }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M12 4l8 4-8 4-8-4 8-4zM4 10l8 4 8-4M4 14l8 4 8-4" stroke={color} strokeWidth={1.5} strokeLinejoin="round" />
    </Svg>
  );
}

export function IconWrench({ size = 20, color = defaultColor }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.1-3.1a7 7 0 0 1-8.2 8.2l-6.4 6.4a1 1 0 0 1-1.4-1.4l6.4-6.4a7 7 0 0 1 3.5-11.7z"
        stroke={color}
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function IconFlask({ size = 20, color = defaultColor }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M10 2h4M11 2v6l-5 9a2 2 0 0 0 1.8 2.8h8.4a2 2 0 0 0 1.8-2.8l-5-9V2" stroke={color} strokeWidth={1.5} strokeLinejoin="round" />
    </Svg>
  );
}

export function IconPalette({ size = 20, color = defaultColor }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3a7 7 0 1 0 7 7c0-1-1-2-2-2h-1.5a1.5 1.5 0 0 0-1.5 1.5V11a1 1 0 0 1-1 1H14"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
      />
      <Circle cx="7.5" cy="8.5" r="1" fill={color} />
      <Circle cx="10" cy="6" r="1" fill={color} />
      <Circle cx="14" cy="6" r="1" fill={color} />
    </Svg>
  );
}

export function IconUsers({ size = 20, color = defaultColor }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="9" cy="8" r="3" stroke={color} strokeWidth={1.5} />
      <Path d="M4 20v-1a4 4 0 0 1 4-4h2a4 4 0 0 1 4 4v1" stroke={color} strokeWidth={1.5} />
      <Circle cx="17" cy="9" r="2.5" stroke={color} strokeWidth={1.5} />
      <Path d="M15 20v-1a3 3 0 0 1 3-3" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
    </Svg>
  );
}

export function IconTrendingUp({ size = 20, color = defaultColor }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M4 16l4-4 4 4 8-8M14 8h6v6" stroke={color} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function IconMail({ size = 22, color = defaultColor }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="5" width="18" height="14" rx="2" stroke={color} strokeWidth={1.6} />
      <Path d="M3 8l9 6 9-6" stroke={color} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function IconClock({ size = 22, color = defaultColor }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth={1.6} />
      <Path d="M12 7v5l3 2" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Stopwatch-style timer (test countdown). */
export function IconTimer({ size = 22, color = defaultColor }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="13" r="8" stroke={color} strokeWidth={1.6} />
      <Path d="M12 9v4l2.5 1.5M9 3h6" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
    </Svg>
  );
}

export function IconPlayTriangle({ size = 16, color = defaultColor }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M8 5v14l11-7-11-7z" fill={color} />
    </Svg>
  );
}

export function IconPaperclip({ size = 18, color = defaultColor }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M21.44 11.05l-9.19 9.19a5 5 0 0 1-7.07-7.07l9.2-9.2a3 3 0 0 1 4.24 4.24l-9.2 9.2a1 1 0 0 1-1.41-1.41l8.49-8.48"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function IconRefresh({ size = 22, color = defaultColor }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 12a8 8 0 0 1 8-8h2M20 12a8 8 0 0 1-8 8h-2M20 4v4h-4M4 20v-4h4"
        stroke={color}
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function IconBan({ size = 22, color = defaultColor }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth={1.6} />
      <Path d="M5 5l14 14" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
    </Svg>
  );
}

export function IconCamera({ size = 20, color = defaultColor }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 9h2l2-2h8l2 2h2a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z"
        stroke={color}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <Circle cx="12" cy="14" r="3.2" stroke={color} strokeWidth={1.6} />
    </Svg>
  );
}

export function IconSparkle({ size = 20, color = defaultColor }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
      />
      <Circle cx="12" cy="12" r="2.5" fill={color} />
    </Svg>
  );
}

export function IconTheater({ size = 40, color = defaultColor }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M4 19V8l8-4 8 4v11" stroke={color} strokeWidth={1.5} strokeLinejoin="round" />
      <Path d="M8 12h8M8 15h5" stroke={color} strokeWidth={1.4} strokeLinecap="round" />
      <Path d="M6 19h12" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
    </Svg>
  );
}

export function IconUpload({ size = 18, color = defaultColor }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M12 16V4M8 8l4-4 4 4M5 20h14" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Topic card fallback icons (cycle by index). */
export const TOPIC_FALLBACK_ICONS: React.FC<IconProps>[] = [
  (p) => <IconLayers {...p} />,
  (p) => <IconBarsChart {...p} />,
  (p) => <IconTarget {...p} />,
  (p) => <IconBook {...p} />,
  (p) => <IconClipboard {...p} />,
  (p) => <IconBrain {...p} />,
  (p) => <IconRocket {...p} />,
  (p) => <IconBriefcase {...p} />,
];

export type ReportSectionIconKind = 'listening' | 'reading' | 'speaking' | 'clipboard' | 'video';

export function ReportSectionIcon({ kind, size = 26, color = defaultColor }: { kind: ReportSectionIconKind } & IconProps) {
  switch (kind) {
    case 'listening':
      return <IconHeadphones size={size} color={color} />;
    case 'reading':
      return <IconBook size={size} color={color} />;
    case 'speaking':
      return <IconMicrophone size={size} color={color} />;
    case 'video':
      return <IconVideo size={size} color={color} />;
    default:
      return <IconClipboard size={size} color={color} />;
  }
}

export type RiasecIconKey = 'R' | 'I' | 'A' | 'S' | 'E' | 'C';

export function RiasecCategoryIcon({ letter, size = 22, color }: { letter: string; size?: number; color: string }) {
  const k = letter?.trim()?.charAt(0)?.toUpperCase() as RiasecIconKey;
  switch (k) {
    case 'R':
      return <IconWrench size={size} color={color} />;
    case 'I':
      return <IconFlask size={size} color={color} />;
    case 'A':
      return <IconPalette size={size} color={color} />;
    case 'S':
      return <IconUsers size={size} color={color} />;
    case 'E':
      return <IconTrendingUp size={size} color={color} />;
    case 'C':
      return <IconClipboard size={size} color={color} />;
    default:
      return <IconLayers size={size} color={color} />;
  }
}
