import React, { useCallback, useEffect } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { ScreenHeader } from '../components/common/ScreenHeader';
import {
  fetchRiasecResult,
  fetchAiCommunicationResult,
} from '../features/selfDiscovery/selfDiscoverySlice';
import { RouteNames } from '../navigation/routeNames';
import { colors, typography } from '../theme';
import { spacing } from '../theme/spacing';
import { IconSparkle } from '../components/icons/EducationIcons';

// ─── RIASEC category info (keyed by full name as returned by API) ─────────────
export const RIASEC_INFO: Record<string, { label: string; color: string; description: string }> = {
  Realistic:     { label: 'Realistic',     color: '#16A34A', description: 'Hands-on problem solver who prefers working with tools, machines or nature.' },
  Investigative: { label: 'Investigative', color: '#2563EB', description: 'Analytical thinker who enjoys research, science and exploring ideas.' },
  Artistic:      { label: 'Artistic',      color: '#9333EA', description: 'Creative individual drawn to art, music, writing and expression.' },
  Social:        { label: 'Social',        color: '#EA580C', description: 'People-oriented person who loves helping, teaching and collaborating.' },
  Enterprising:  { label: 'Enterprising',  color: '#CA8A04', description: 'Natural leader and persuader who thrives in business and sales.' },
  Conventional:  { label: 'Conventional',  color: '#0891B2', description: 'Detail-oriented organiser who excels at data, systems and structured tasks.' },
  R: { label: 'Realistic',     color: '#16A34A', description: 'Hands-on problem solver who prefers working with tools, machines or nature.' },
  I: { label: 'Investigative', color: '#2563EB', description: 'Analytical thinker who enjoys research, science and exploring ideas.' },
  A: { label: 'Artistic',      color: '#9333EA', description: 'Creative individual drawn to art, music, writing and expression.' },
  S: { label: 'Social',        color: '#EA580C', description: 'People-oriented person who loves helping, teaching and collaborating.' },
  E: { label: 'Enterprising',  color: '#CA8A04', description: 'Natural leader and persuader who thrives in business and sales.' },
  C: { label: 'Conventional',  color: '#0891B2', description: 'Detail-oriented organiser who excels at data, systems and structured tasks.' },
};

function IconBrain({ color = '#fff', size = 24 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M9.5 2a2.5 2.5 0 0 1 2.45 2H13a3 3 0 0 1 3 3v1a3 3 0 0 1-3 3H11v1h2a3 3 0 0 1 3 3v1a3 3 0 0 1-3 3h-.05A2.5 2.5 0 0 1 7 18.5v-13A2.5 2.5 0 0 1 9.5 2Z" stroke={color} strokeWidth="1.5" strokeLinejoin="round" />
      <Path d="M7 8.5H5a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h2" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
    </Svg>
  );
}

function IconVideo({ color = '#fff', size = 24 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="2" y="6" width="13" height="12" rx="2" stroke={color} strokeWidth="1.5" />
      <Path d="M15 10l5-3v10l-5-3V10Z" stroke={color} strokeWidth="1.5" strokeLinejoin="round" />
    </Svg>
  );
}

function IconCheck({ color = '#16A34A', size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="10" fill="#DCFCE7" />
      <Path d="M8 12l3 3 5-5" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function IconArrow({ color = '#fff', size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M5 12h14M13 6l6 6-6 6" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

// ─── Feature card ─────────────────────────────────────────────────────────────
function FeatureCard({
  icon,
  iconBg,
  tag,
  title,
  description,
  bullets,
  status,
  statusLabel,
  onPress,
  accentColor,
}: {
  icon: React.ReactNode;
  iconBg: string;
  tag: string;
  title: string;
  description: string;
  bullets: string[];
  status: 'not_started' | 'completed' | 'loading';
  statusLabel?: string;
  onPress: () => void;
  accentColor: string;
}) {
  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.92 }]}
      onPress={onPress}
    >
      {/* Top stripe */}
      <View style={[styles.cardStripe, { backgroundColor: accentColor }]} />

      <View style={styles.cardBody}>
        {/* Header row */}
        <View style={styles.cardHeader}>
          <View style={[styles.cardIconWrap, { backgroundColor: iconBg }]}>{icon}</View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <View style={[styles.tagBadge, { backgroundColor: `${accentColor}18`, borderColor: `${accentColor}40` }]}>
              <Text style={[styles.tagText, { color: accentColor }]}>{tag}</Text>
            </View>
            <Text style={styles.cardTitle}>{title}</Text>
          </View>
          {status === 'loading' && (
            <ActivityIndicator size="small" color={accentColor} />
          )}
          {status === 'completed' && <IconCheck color="#16A34A" size={22} />}
        </View>

        <Text style={styles.cardDesc}>{description}</Text>

        {/* Bullet points */}
        <View style={styles.bulletList}>
          {bullets.map((b, i) => (
            <View key={i} style={styles.bulletItem}>
              <View style={[styles.bulletDot, { backgroundColor: accentColor }]} />
              <Text style={styles.bulletText}>{b}</Text>
            </View>
          ))}
        </View>

        {/* CTA button */}
        <Pressable
          style={[styles.ctaBtn, { backgroundColor: accentColor }]}
          onPress={onPress}
        >
          <Text style={styles.ctaBtnText}>
            {status === 'completed' ? statusLabel ?? 'View Results' : 'Start Now'}
          </Text>
          <IconArrow color="#fff" size={16} />
        </Pressable>
      </View>
    </Pressable>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────
export function SelfDiscoveryScreen() {
  const navigation = useNavigation<any>();
  const dispatch = useAppDispatch();

  const user = useAppSelector((s) => s.auth.user);
  const userId = user?._id ?? '';

  const { riasecResult, riasecResultLoading, aiResult, aiLoading } =
    useAppSelector((s) => s.selfDiscovery);

  // Re-fetch every time screen is focused so result is always fresh
  // (handles: first load, returning from test, network delay on previous visit)
  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      dispatch(fetchRiasecResult(userId));
      dispatch(fetchAiCommunicationResult(userId));
    }, [dispatch, userId]),
  );

  // Keep the initial load too (instant first render if already in Redux)
  useEffect(() => {
    if (!userId) return;
    dispatch(fetchRiasecResult(userId));
  }, [dispatch, userId]);

  return (
    <View style={styles.screen}>
      <ScreenHeader title="Self Discovery" subtitle="Know yourself better" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        {/* Intro banner */}
        <View style={styles.introBanner}>
          <View style={styles.introTitleRow}>
            <IconSparkle size={20} color={colors.primary} />
            <Text style={styles.introTitle}>Discover your strengths</Text>
          </View>
          <Text style={styles.introSub}>
            Two science-backed assessments to understand your personality and
            sharpen your communication skills.
          </Text>
        </View>

        {/* RIASEC card */}
        <FeatureCard
          accentColor={colors.primary}
          iconBg={`${colors.primary}18`}
          icon={<IconBrain color={colors.primary} size={28} />}
          tag="RIASEC"
          title="Career Personality Test"
          description="Discover your Holland Code — the 6-dimension personality model used by career counsellors worldwide."
          bullets={[
            'Identifies your dominant career type',
            '~5 minutes to complete',
            'Instant personalised results',
          ]}
          status={
            riasecResultLoading
              ? 'loading'
              : riasecResult
              ? 'completed'
              : 'not_started'
          }
          statusLabel="View My Personality"
          onPress={() => {
            // Block navigation while still fetching — prevents stale null result
            // sending user to test screen when they have already completed it
            if (riasecResultLoading) return;
            navigation.navigate(
              riasecResult ? RouteNames.RiasecResult : RouteNames.RiasecTest,
            );
          }}
        />

        {/* AI Communication card */}
        <FeatureCard
          accentColor="#7C3AED"
          iconBg="#EDE9FE"
          icon={<IconVideo color="#7C3AED" size={28} />}
          tag="AI Communication"
          title="AI Communication Improver"
          description="Record a short self-introduction video. Our AI analyses your communication style and gives personalised feedback."
          bullets={[
            'AI-powered communication analysis',
            'AI corrected script + audio',
            'Performance score & improvement tips',
          ]}
          status={
            aiLoading
              ? 'loading'
              : aiResult?.comunicationVideoURL
              ? 'completed'
              : 'not_started'
          }
          statusLabel="View AI Feedback"
          onPress={() => navigation.navigate(RouteNames.AiCommunication)}
        />
      </ScrollView>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.md, paddingBottom: 32, gap: 16 },

  introBanner: {
    backgroundColor: colors.primaryLight,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.primaryMid,
    marginBottom: 4,
  },
  introTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  introTitle: { fontFamily: typography.bold, fontSize: 16, color: colors.primary },
  introSub: { fontFamily: typography.regular, fontSize: 13, color: colors.textSecondary, lineHeight: 19 },

  card: {
    backgroundColor: '#fff',
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E8EDF5',
    elevation: 2,
    shadowColor: '#0006',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 6,
  },
  cardStripe: { height: 4 },
  cardBody: { padding: 16 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  cardIconWrap: { width: 52, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  tagBadge: { alignSelf: 'flex-start', borderRadius: 8, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 2, marginBottom: 4 },
  tagText: { fontFamily: typography.semiBold, fontSize: 10 },
  cardTitle: { fontFamily: typography.bold, fontSize: 16, color: colors.textPrimary },
  cardDesc: { fontFamily: typography.regular, fontSize: 13, color: colors.textSecondary, lineHeight: 20, marginBottom: 12 },

  bulletList: { gap: 6, marginBottom: 16 },
  bulletItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  bulletDot: { width: 6, height: 6, borderRadius: 3, marginTop: 6 },
  bulletText: { fontFamily: typography.regular, fontSize: 13, color: colors.textSecondary, flex: 1, lineHeight: 19 },

  ctaBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 20 },
  ctaBtnText: { fontFamily: typography.semiBold, fontSize: 14, color: '#fff' },
});
