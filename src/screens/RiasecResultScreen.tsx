import React, { useEffect } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Svg, { Path } from 'react-native-svg';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { ScreenHeader } from '../components/common/ScreenHeader';
import { fetchRiasecResult } from '../features/selfDiscovery/selfDiscoverySlice';
import { RouteNames } from '../navigation/routeNames';
import { resetToMainTabs } from '../navigation/resetToMainTabs';
import { colors, typography } from '../theme';
import { spacing } from '../theme/spacing';

// ─── Constants ────────────────────────────────────────────────────────────────
// Max score per category = 10 questions × 5 points = 50  →  pct = score/50×100
const MAX_CATEGORY_SCORE = 50;

// Single-letter → full name fallback (API may return either)
const CODE_TO_FULL: Record<string, string> = {
  R: 'Realistic',
  I: 'Investigative',
  A: 'Artistic',
  S: 'Social',
  E: 'Enterprising',
  C: 'Conventional',
};

function resolveCategory(key: string): string {
  return PERSONALITY_DATA[key] ? key : (CODE_TO_FULL[key] ?? key);
}

function toPercent(score: number): string {
  return ((score / MAX_CATEGORY_SCORE) * 100).toFixed(1) + '%';
}

// ─── Personality data — tech / corporate careers & strengths only ─────────────
type PersonalityInfo = {
  title: string;
  description: string;
  fullDescription: string;
  careers: string[];
  strengths: string[];
  image: ReturnType<typeof require>;
};

const PERSONALITY_DATA: Record<string, PersonalityInfo> = {
  Realistic: {
    title: 'Realistic',
    description: 'Practical, detail-oriented doers who turn ideas into action.',
    fullDescription:
      'Realistic people are aggressive, prefer concrete versus abstract tasks, and detail oriented. They are systematic planners who like to turn ideas into actions.',
    image: require('../assets/riasec/realistic.png'),
    careers: ['DevOps Engineer', 'Systems Engineer', 'IT Infrastructure Specialist', 'Network Engineer', 'QA Engineer'],
    strengths: ['Hands-on technical problem solving', 'Systems thinking', 'Logical precision', 'Process execution'],
  },
  Investigative: {
    title: 'Investigative',
    description: 'Analytical, intellectual problem-solvers who explore and evaluate.',
    fullDescription:
      'Investigative people are intellectual, abstract, analytical, independent, and always try to find solutions. They like to observe, learn, investigate, analyze, evaluate, and solve problems.',
    image: require('../assets/riasec/investigative.png'),
    careers: ['Software Developer', 'Data Scientist', 'Business Analyst', 'Cybersecurity Analyst', 'AI/ML Engineer'],
    strengths: ['Analytical & critical thinking', 'Research & data interpretation', 'Independent decision making', 'Complex problem solving'],
  },
  Artistic: {
    title: 'Artistic',
    description: 'Creative, expressive, and imaginative innovators who value originality.',
    fullDescription:
      'Artistic people are creative, independent, expressive, imaginative, original, and intuitive. They like to write, create, imagine, generate new ideas and are appreciative.',
    image: require('../assets/riasec/artistic.png'),
    careers: ['UX/UI Designer', 'Product Designer', 'Content Strategist', 'Brand Manager', 'Creative Director'],
    strengths: ['Design thinking', 'Creative ideation', 'Storytelling & communication', 'User empathy'],
  },
  Social: {
    title: 'Social',
    description: 'Service-oriented, interactive individuals who teach, support, and communicate.',
    fullDescription:
      'Social people are service oriented, interested in educational activities, prefer social interaction. They like to inform, enlighten, train & develop others.',
    image: require('../assets/riasec/social.png'),
    careers: ['HR Business Partner', 'Learning & Development Manager', 'Corporate Trainer', 'Customer Success Manager', 'Talent Acquisition Specialist'],
    strengths: ['Stakeholder communication', 'Team collaboration', 'Conflict resolution', 'Coaching & mentoring'],
  },
  Enterprising: {
    title: 'Enterprising',
    description: 'Leadership-oriented individuals who persuade, manage, and lead others.',
    fullDescription:
      'Enterprising people like to work with people to influence, persuade, and lead them and to achieve organizational or financial goals. They tend to be assertive, ambitious, and energetic.',
    image: require('../assets/riasec/enterprising.png'),
    careers: ['Product Manager', 'Business Development Manager', 'Strategy Consultant', 'Sales Director', 'Startup Founder'],
    strengths: ['Strategic leadership', 'Persuasion & negotiation', 'Business acumen', 'Goal-setting & execution'],
  },
  Conventional: {
    title: 'Conventional',
    description: 'Detail-oriented, organized individuals who work with data and systems.',
    fullDescription:
      'Conventional people are practical, well controlled, sociable, systematic individuals who prefer structured tasks, and are disciplined. They like to work with data, and are very attentive to detail.',
    image: require('../assets/riasec/conventional.png'),
    careers: ['Financial Analyst', 'Project Manager', 'Operations Manager', 'Data Analyst', 'Compliance Officer'],
    strengths: ['Data-driven decision making', 'Process optimisation', 'Attention to detail', 'Organised execution'],
  },
};

// ─── Icon ─────────────────────────────────────────────────────────────────────
function IconHome({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5Z" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
      <Path d="M9 21V12h6v9" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
    </Svg>
  );
}

// ─── Category bar ─────────────────────────────────────────────────────────────
function CategoryBar({
  category,
  score,
  isTop,
}: {
  category: string;
  score: number;
  isTop: boolean;
}) {
  const info = PERSONALITY_DATA[category];
  const pct = Math.min(100, Math.max(0, (score / MAX_CATEGORY_SCORE) * 100));
  const label = info?.title ?? category;

  return (
    <View style={barStyles.row}>
      <View style={barStyles.labelRow}>
        <Text style={barStyles.label}>{label}</Text>
        {isTop && (
          <View style={barStyles.topBadge}>
            <Text style={barStyles.topBadgeText}>Top</Text>
          </View>
        )}
        <Text style={barStyles.pctText}>{toPercent(score)}</Text>
      </View>
      <View style={barStyles.barBg}>
        <View style={[barStyles.barFill, { width: `${pct}%` as any }]} />
      </View>
    </View>
  );
}

const barStyles = StyleSheet.create({
  row: { marginBottom: 14 },
  labelRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 5, gap: 6 },
  label: { fontFamily: typography.semiBold, fontSize: 13, color: colors.textPrimary, flex: 1 },
  topBadge: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: colors.primary },
  topBadgeText: { fontFamily: typography.bold, fontSize: 10, color: '#fff' },
  pctText: { fontFamily: typography.bold, fontSize: 13, color: colors.primary, minWidth: 48, textAlign: 'right' },
  barBg: { height: 10, backgroundColor: colors.primaryMid, borderRadius: 5, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 5, backgroundColor: colors.primary },
});

// ─── RiasecResultScreen ───────────────────────────────────────────────────────
export function RiasecResultScreen() {
  const navigation = useNavigation<any>();
  const dispatch = useAppDispatch();

  const user = useAppSelector((s) => s.auth.user);
  const { riasecResult, riasecResultLoading } = useAppSelector((s) => s.selfDiscovery);

  useEffect(() => {
    if (user?._id && !riasecResult) dispatch(fetchRiasecResult(user._id));
  }, [dispatch, user?._id, riasecResult]);

  if (riasecResultLoading || !riasecResult) {
    return (
      <View style={styles.screen}>
        <ScreenHeader title="Your Personality" subtitle="Loading results…" />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Fetching your results…</Text>
        </View>
      </View>
    );
  }

  // Sorted results (mirrors web)
  const rawScores = riasecResult.categoryScores ?? {};
  const sorted = (Object.entries(rawScores) as [string, number][])
    .map(([key, score]) => ({ category: resolveCategory(key), score }))
    .sort((a, b) => b.score - a.score);

  const topCategory = sorted[0]?.category ?? '';
  const topInfo = PERSONALITY_DATA[topCategory];
  const topScore = sorted[0]?.score ?? 0;
  const topPct = toPercent(topScore);

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Your Personality"
        subtitle="RIASEC Results"
        onBack={() => navigation.navigate(RouteNames.SelfDiscovery)}
      />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>

        {/* ── Hero: image + overlay ─────────────────────────────────────── */}
        <View style={styles.hero}>
          {topInfo?.image && (
            <Image
              source={topInfo.image}
              style={styles.heroImage}
              resizeMode="contain"
            />
          )}
          <View style={styles.heroOverlay}>
            <View style={styles.heroTitleRow}>
              <Text style={styles.heroType}>{topInfo?.title ?? topCategory}</Text>
              <View style={styles.heroPctBadge}>
                <Text style={styles.heroPct}>{topPct}</Text>
              </View>
            </View>
            <Text style={styles.heroDesc}>{topInfo?.description}</Text>
          </View>
        </View>

        {/* ── Full description ──────────────────────────────────────────── */}
        {!!topInfo?.fullDescription && (
          <View style={styles.section}>
            <Text style={styles.fullDesc}>{topInfo.fullDescription}</Text>
          </View>
        )}

        {/* ── Category Breakdown ────────────────────────────────────────── */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Category Breakdown</Text>
          {sorted.map(({ category, score }, idx) => (
            <CategoryBar
              key={category}
              category={category}
              score={score}
              isTop={idx === 0}
            />
          ))}
        </View>

        {/* ── Suggested Careers ─────────────────────────────────────────── */}
        {!!topInfo?.careers?.length && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Suggested Careers</Text>
            <View style={styles.chipGrid}>
              {topInfo.careers.map((c) => (
                <View key={c} style={styles.chip}>
                  <Text style={styles.chipText}>{c}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* ── Your Strengths ────────────────────────────────────────────── */}
        {!!topInfo?.strengths?.length && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Your Strengths</Text>
            {topInfo.strengths.map((s) => (
              <View key={s} style={styles.strengthRow}>
                <View style={styles.strengthDot} />
                <Text style={styles.strengthText}>{s}</Text>
              </View>
            ))}
          </View>
        )}

        {/* ── Back button ───────────────────────────────────────────────── */}
        <Pressable
          style={styles.backBtn}
          onPress={() => resetToMainTabs(navigation, RouteNames.MyPrograms)}
        >
          <IconHome size={16} />
          <Text style={styles.backBtnText}>Back to Programs</Text>
        </Pressable>

      </ScrollView>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  scroll: { paddingBottom: 36 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { fontFamily: typography.regular, fontSize: 14, color: colors.textSecondary },

  // Hero
  hero: { backgroundColor: colors.primaryLight, overflow: 'hidden' },
  heroImage: { width: '100%', height: 280 },
  heroOverlay: {
    backgroundColor: 'rgba(30,90,168,0.82)',
    paddingHorizontal: spacing.md,
    paddingVertical: 18,
    paddingBottom: 24,
  },
  heroTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  heroPctBadge: { backgroundColor: 'rgba(255,255,255,0.22)', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4 },
  heroPct: { fontFamily: typography.bold, fontSize: 18, color: '#fff' },
  heroType: { fontFamily: typography.bold, fontSize: 22, color: '#fff' },
  heroDesc: { fontFamily: typography.regular, fontSize: 13, color: 'rgba(255,255,255,0.9)', lineHeight: 20 },

  // Sections
  section: {
    backgroundColor: colors.surface,
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    borderRadius: 16,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.primaryMid,
  },
  sectionTitle: { fontFamily: typography.bold, fontSize: 15, color: colors.textPrimary, marginBottom: 14 },
  fullDesc: { fontFamily: typography.regular, fontSize: 14, color: colors.textSecondary, lineHeight: 22 },

  // Career chips
  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 6,
    backgroundColor: colors.primaryLight,
  },
  chipText: { fontFamily: typography.semiBold, fontSize: 13, color: colors.primary },

  // Strengths
  strengthRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  strengthDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  strengthText: { fontFamily: typography.regular, fontSize: 14, color: colors.textSecondary },

  // Back button
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: colors.primary,
  },
  backBtnText: { fontFamily: typography.semiBold, fontSize: 14, color: '#fff' },
});
