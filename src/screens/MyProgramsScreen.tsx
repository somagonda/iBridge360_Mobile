import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { FeatureCard } from '../components/common/FeatureCard';
import { Screen } from '../components/common/Ui';
import {
  fetchLearnerInsights,
  fetchPrograms,
  InsightsReport,
  Program,
} from '../features/programs/programsSlice';
import { RouteNames } from '../navigation/routeNames';
import { colors, typography } from '../theme';
import {
  IconClose,
  IconSparkle,
  IconGraduationCap,
  IconSearch,
  IconChevronRight,
} from '../components/icons/EducationIcons';

// ─── Helpers ──────────────────────────────────────────────────────────────────
function fmtTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(h)}:${pad(m)}:${pad(sec)}`;
}

function fmtDate(d: string) {
  try { return new Date(d).toLocaleDateString(undefined, { dateStyle: 'medium' }); }
  catch { return d; }
}

// ─── Learning Insights icons (SVG, no emoji) ────────────────────────────────
function IconInsightTimer({ size = 22, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth="1.75" />
      <Path d="M12 7v5l3 2" stroke={color} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function IconInsightPlay({ size = 22, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="5" width="14" height="14" rx="2.5" stroke={color} strokeWidth="1.75" />
      <Path d="M17 10l4-2.5v9L17 14v-4Z" stroke={color} strokeWidth="1.75" strokeLinejoin="round" />
    </Svg>
  );
}

function IconInsightTasks({ size = 22, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="5" y="3" width="14" height="18" rx="2" stroke={color} strokeWidth="1.75" />
      <Path d="M9 10l1.8 1.8 3.4-3.4" stroke={color} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M9.5 15.5h5.5M9.5 18h4" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
    </Svg>
  );
}

function IconInsightAssessment({ size = 22, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M5 4h14v16H5V4z" stroke={color} strokeWidth="1.75" strokeLinejoin="round" />
      <Path d="M8 8h8M8 11h6M8 14h5" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
      <Path d="M9 18.5l2 2 4.5-4.5" stroke={color} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function IconInsightHourglass({ size = 14, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M8 3h8M8 3v3l4 5 4-5V3M8 21h8M8 21v-3l4-5 4 5v3"
        stroke={color}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function IconInsightCalendar({ size = 14, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="4" y="5" width="16" height="15" rx="2" stroke={color} strokeWidth="1.6" />
      <Path d="M8 3v4M16 3v4M4 10h16" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
    </Svg>
  );
}

function IconInsightChart({ size = 48, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M4 20V4" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
      <Path d="M4 20h16" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
      <Path d="M7 16v-5M12 16V8M17 16v-8" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}

type InsightStatIcon = React.ComponentType<{ size?: number; color: string }>;

// ─── Learning Insights Modal ──────────────────────────────────────────────────
function LearningInsightsModal({
  visible,
  onClose,
  programName,
  programId,
  userId,
}: {
  visible: boolean;
  onClose: () => void;
  programName: string;
  programId: string;
  userId: string;
}) {
  const dispatch = useAppDispatch();
  const { insights, insightsLoading } = useAppSelector((s) => s.programs);

  useEffect(() => {
    if (visible && programId && userId) {
      dispatch(fetchLearnerInsights({ programId, userId }));
    }
  }, [visible, programId, userId, dispatch]);

  const ilearn = (insights as InsightsReport)?.ilearnData ?? {};
  const iBridge = (insights as InsightsReport)?.iBridgeData ?? {};
  const capability = (insights as InsightsReport)?.capabilityData ?? {};

  const totalCourseTime = Number(ilearn?.courseLengthDetails?.duration ?? 0);
  const totalActiveTime = Number(ilearn?.courseLengthDetails?.userCourseProgress ?? 0);
  const completedTasks = Number(iBridge?.completedTasks ?? 0);
  const totalTasks = Number(iBridge?.scheduleCount ?? 0);
  const testsAttended = Number(capability?.capabilityTestsTaken ?? 0);
  const courseRows = Array.isArray(ilearn?.courseData) ? ilearn.courseData! : [];

  const statItems: { label: string; value: string; Icon: InsightStatIcon }[] = [
    { label: 'Total course time', value: fmtTime(totalCourseTime), Icon: IconInsightTimer },
    { label: 'Total active time', value: fmtTime(totalActiveTime), Icon: IconInsightPlay },
    { label: 'Completed tasks', value: `${completedTasks}/${totalTasks}`, Icon: IconInsightTasks },
    { label: 'Capability tests', value: String(testsAttended), Icon: IconInsightAssessment },
  ];

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent={false}
    >
      <View style={ms.root}>
        {/* Header */}
        <View style={ms.header}>
          <View style={{ flex: 1 }}>
            <Text style={ms.headerTitle}>{programName}</Text>
            <Text style={ms.headerSub}>Learning Insights</Text>
          </View>
          <TouchableOpacity onPress={onClose} style={ms.closeBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <IconClose size={22} color={colors.textMuted} />
          </TouchableOpacity>
        </View>
        <View style={ms.divider} />

        {insightsLoading ? (
          <View style={ms.centered}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={ms.loadingTxt}>Loading your insights…</Text>
          </View>
        ) : (
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={ms.scroll}>
            {/* Stats row */}
            <View style={ms.statsGrid}>
              {statItems.map((item) => (
                <View key={item.label} style={ms.statCard}>
                  <View style={ms.statIconWrap}>
                    <item.Icon size={22} color={colors.primary} />
                  </View>
                  <Text style={ms.statValue}>{item.value}</Text>
                  <Text style={ms.statLabel}>{item.label}</Text>
                </View>
              ))}
            </View>

            {/* Per-course breakdown */}
            {courseRows.length > 0 && (
              <View style={ms.section}>
                <Text style={ms.sectionTitle}>Course Progress</Text>
                {courseRows.map((c, i) => {
                  const pct = Math.min(100, Number(c?.percentage ?? 0));
                  return (
                  <View key={i} style={ms.courseRow}>
                    <View style={ms.courseRowTop}>
                      <Text style={ms.courseName} numberOfLines={2}>{c?.title ?? 'Course'}</Text>
                      <Text style={ms.coursePct}>{Math.round(pct)}%</Text>
                    </View>
                    {/* Progress bar */}
                    <View style={ms.barTrack}>
                      <View style={[ms.barFill, { width: `${pct}%` }]} />
                    </View>
                    <View style={ms.courseRowBottom}>
                      <View style={ms.courseMetaWithIcon}>
                        {/* <IconInsightHourglass size={13} color={colors.textSecondary} /> */}
                        <Text style={ms.courseMeta}>{fmtTime(Number(c?.timeLeft ?? 0))} left</Text>
                      </View>
                      <View style={ms.courseMetaWithIcon}>
                        <IconInsightCalendar size={13} color={colors.textSecondary} />
                        <Text style={ms.courseMeta}>{fmtDate(String(c?.lastActivity ?? ''))}</Text>
                      </View>
                    </View>
                  </View>
                  );
                })}
              </View>
            )}

            {courseRows.length === 0 && !insightsLoading && (
              <View style={ms.empty}>
                <View style={ms.emptyIconWrap}>
                  <IconInsightChart size={48} color={colors.textMuted} />
                </View>
                <Text style={ms.emptyTitle}>No data yet</Text>
                <Text style={ms.emptySub}>Start watching videos to see your progress here.</Text>
              </View>
            )}
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}

// ─── Self Discovery section (added inside MyProgramsScreen scroll) ───────────
function IconBrain({ size = 22, color = '#fff' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M9.5 2a2.5 2.5 0 0 1 2.45 2H13a3 3 0 0 1 3 3v1a3 3 0 0 1-3 3H11v1h2a3 3 0 0 1 3 3v1a3 3 0 0 1-3 3h-.05A2.5 2.5 0 0 1 7 18.5v-13A2.5 2.5 0 0 1 9.5 2Z" stroke={color} strokeWidth="1.5" strokeLinejoin="round" />
      <Path d="M7 8.5H5a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h2" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
    </Svg>
  );
}

function IconVideoSmall({ size = 22, color = '#fff' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="2" y="6" width="13" height="12" rx="2" stroke={color} strokeWidth="1.5" />
      <Path d="M15 10l5-3v10l-5-3V10Z" stroke={color} strokeWidth="1.5" strokeLinejoin="round" />
    </Svg>
  );
}

function SelfDiscoverySection() {
  const navigation = useNavigation<any>();
  const { riasecResult, aiResult } = useAppSelector((s) => s.selfDiscovery);

  return (
    <View style={sdStyles.section}>
      <View style={sdStyles.sectionTitleRow}>
        <IconSparkle size={18} color={colors.primary} />
        <Text style={sdStyles.sectionTitle}>Self Discovery</Text>
      </View>
      <Text style={sdStyles.sectionSub}>Personality & communication assessments</Text>

      {/* RIASEC card */}
      <Pressable
        style={({ pressed }) => [sdStyles.card, pressed && { opacity: 0.9 }]}
        onPress={() =>
          navigation.navigate(
            riasecResult ? RouteNames.RiasecResult : RouteNames.RiasecTest,
          )
        }
      >
        <View style={[sdStyles.cardIcon, { backgroundColor: `${colors.primary}18` }]}>
          <IconBrain size={24} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={sdStyles.cardTitle}>Career Personality Test</Text>
          <Text style={sdStyles.cardSub}>Holland RIASEC assessment</Text>
        </View>
        <View style={[sdStyles.statusBadge, { backgroundColor: riasecResult ? '#DCFCE7' : colors.primaryLight, borderColor: riasecResult ? '#86EFAC' : colors.primaryMid }]}>
          <Text style={[sdStyles.statusText, { color: riasecResult ? '#16A34A' : colors.primary }]}>
            {riasecResult ? 'Done' : 'Start'}
          </Text>
        </View>
      </Pressable>

      {/* AI Communication card */}
      <Pressable
        style={({ pressed }) => [sdStyles.card, pressed && { opacity: 0.9 }]}
        onPress={() => navigation.navigate(RouteNames.AiCommunication)}
      >
        <View style={[sdStyles.cardIcon, { backgroundColor: '#EDE9FE' }]}>
          <IconVideoSmall size={24} color="#7C3AED" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={sdStyles.cardTitle}>AI Communication Improver</Text>
          <Text style={sdStyles.cardSub}>Record & get AI feedback</Text>
        </View>
        <View style={[sdStyles.statusBadge, { backgroundColor: aiResult?.comunicationVideoURL ? '#DCFCE7' : '#EDE9FE', borderColor: aiResult?.comunicationVideoURL ? '#86EFAC' : '#DDD6FE' }]}>
          <Text style={[sdStyles.statusText, { color: aiResult?.comunicationVideoURL ? '#16A34A' : '#7C3AED' }]}>
            {aiResult?.comunicationVideoURL ? 'Done' : 'Start'}
          </Text>
        </View>
      </Pressable>

      <Pressable
        style={sdStyles.viewAllBtn}
        onPress={() => navigation.navigate(RouteNames.SelfDiscovery)}
      >
        <View style={sdStyles.viewAllInner}>
          <Text style={sdStyles.viewAllText}>View all Self Discovery</Text>
          <IconChevronRight size={14} color={colors.primary} />
        </View>
      </Pressable>
    </View>
  );
}

const sdStyles = StyleSheet.create({
  section: { marginTop: 20, marginBottom: 8 },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
  sectionTitle: { fontFamily: typography.bold, fontSize: 16, color: colors.textPrimary },
  sectionSub: { fontFamily: typography.regular, fontSize: 12, color: colors.textSecondary, marginBottom: 12 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E8EDF5',
    gap: 12,
  },
  cardIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontFamily: typography.semiBold, fontSize: 14, color: colors.textPrimary },
  cardSub: { fontFamily: typography.regular, fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  statusBadge: { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1 },
  statusText: { fontFamily: typography.bold, fontSize: 12 },
  viewAllBtn: { alignSelf: 'flex-end', paddingVertical: 4, paddingHorizontal: 2 },
  viewAllInner: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  viewAllText: { fontFamily: typography.semiBold, fontSize: 13, color: colors.primary },
});

// ─── Main screen ──────────────────────────────────────────────────────────────
export function MyProgramsScreen() {
  const navigation = useNavigation<any>();
  const dispatch = useAppDispatch();
  const { assigned, explore, loading, error } = useAppSelector((s) => s.programs);
  const user = useAppSelector((s) => s.auth.user);
  const userId = user?._id ?? '';
  const [tab, setTab] = useState<'purchased' | 'available'>('purchased');
  const firstName = user?.firstName ?? 'Learner';

  // Insights modal state
  const [insightsItem, setInsightsItem] = useState<Program | null>(null);

  useEffect(() => {
    dispatch(fetchPrograms(userId));
  }, [dispatch, userId]);

  // Set of assigned program IDs for quick enrolled-check on available tab
  const assignedIds = useMemo(() => new Set(assigned.map((p) => p.id)), [assigned]);

  const list = tab === 'purchased' ? assigned : explore;

  const handleCardPress = useCallback((item: Program) => {
    if (tab === 'purchased') {
      navigation.navigate(RouteNames.ProgramDetail, {
        programId: item.id,
        programName: item.title,
      });
    } else if (!assignedIds.has(item.id)) {
      navigation.navigate(RouteNames.Payment, {
        programId: item.id,
        programName: item.title,
      });
    }
  }, [tab, assignedIds, navigation]);

  return (
    <>
      <StatusBar backgroundColor={colors.surface} barStyle="dark-content" />
      <Screen>
        <ScrollView showsVerticalScrollIndicator={false}>
          {/* Hero */}
          <View style={styles.hero}>
            <Text style={styles.welcome}>Welcome back, {firstName}</Text>
            <Text style={styles.title}>Continue your learning journey</Text>
            {/* <Text style={styles.subtitle}>{list.length} program{list.length !== 1 ? 's' : ''} in this section</Text> */}
            <View style={styles.metrics}>
              <View style={[styles.metricCard, { borderLeftColor: colors.primary }]}>
                <Text style={styles.metricValue}>{assigned.length}</Text>
                <Text style={styles.metricLabel}>Purchased</Text>
              </View>
              <View style={[styles.metricCard, { borderLeftColor: colors.success }]}>
                <Text style={styles.metricValue}>{explore.length}</Text>
                <Text style={styles.metricLabel}>Available</Text>
              </View>
            </View>
          </View>

          {/* Tabs */}
          <View style={styles.tabRow}>
            {(['purchased', 'available'] as const).map((t) => (
              <Pressable
                key={t}
                style={[styles.tab, tab === t && styles.tabActive]}
                onPress={() => setTab(t)}
              >
                <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
                  {t === 'purchased' ? 'Purchased programs' : 'Available programs'}
                </Text>
                {tab === t && <View style={styles.tabLine} />}
              </Pressable>
            ))}
          </View>

          {loading && (
            <View style={styles.loadingWrap}>
              <ActivityIndicator color={colors.primary} />
              <Text style={styles.meta}>Loading programs…</Text>
            </View>
          )}
          {error ? <Text style={styles.error}>{error}</Text> : null}

          {/* Cards */}
          {list.map((item) => {
            const enrolled = tab === 'available' && assignedIds.has(item.id);
            return (
              <FeatureCard
                key={item.id}
                title={item.title}
                subtitle={item.subtitle}
                imageUri={item.imageUrl}
                meta={item.meta}
                ctaLabel={
                  tab === 'purchased'
                    ? 'Start Learning'
                    : enrolled
                    ? undefined
                    : 'Buy Now'
                }
                isEnrolled={enrolled}
                onInsightsPress={
                  tab === 'purchased'
                    ? () => setInsightsItem(item)
                    : undefined
                }
                onPress={() => handleCardPress(item)}
              />
            );
          })}

          {!loading && list.length === 0 && (
            <View style={styles.empty}>
              <View style={styles.emptyIconWrap}>
                {tab === 'purchased' ? (
                  <IconGraduationCap size={44} color={colors.textMuted} />
                ) : (
                  <IconSearch size={44} color={colors.textMuted} />
                )}
              </View>
              <Text style={styles.emptyTitle}>
                {tab === 'purchased' ? 'No purchased programs yet' : 'No programs available'}
              </Text>
              <Text style={styles.emptySub}>
                {tab === 'purchased'
                  ? 'Browse available programs to get started.'
                  : 'Check back soon for new programs.'}
              </Text>
            </View>
          )}

          {/* ── Self Discovery section ─────────────────────────────────────── */}
          <SelfDiscoverySection />
        </ScrollView>
      </Screen>

      {/* Learning Insights Modal */}
      {insightsItem && (
        <LearningInsightsModal
          visible={!!insightsItem}
          onClose={() => setInsightsItem(null)}
          programName={insightsItem.title}
          programId={insightsItem.id}
          userId={userId}
        />
      )}
    </>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  hero: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.borderAccent,
    padding: 16,
    marginBottom: 14,
  },
  welcome: {
    fontFamily: typography.semiBold,
    color: colors.primary,
    fontSize: 14,
    marginBottom: 4,
  },
  title: {
    fontFamily: typography.bold,
    fontSize: 22,
    marginBottom: 4,
    color: colors.textPrimary,
  },
  subtitle: {
    fontFamily: typography.regular,
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: 14,
  },
  metrics: { flexDirection: 'row', gap: 10 },
  metricCard: {
    flex: 1,
    backgroundColor: colors.primaryLight,
    borderRadius: 10,
    borderWidth: 1,
    borderLeftWidth: 4,
    borderColor: colors.borderAccent,
    padding: 5,
    paddingLeft:12
  },
  metricValue: {
    fontFamily: typography.extraBold,
    color: colors.primary,
    fontSize: 22,
  },
  metricLabel: {
    fontFamily: typography.regular,
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },

  tabRow: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    position: 'relative',
  },
  tabActive: {},
  tabLine: {
    position: 'absolute',
    bottom: 0,
    left: '10%',
    right: '10%',
    height: 2.5,
    backgroundColor: colors.primary,
    borderRadius: 2,
  },
  tabText: {
    fontFamily: typography.regular,
    color: colors.textSecondary,
    fontSize: 13,
  },
  tabTextActive: {
    fontFamily: typography.bold,
    color: colors.primary,
  },

  loadingWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  meta:  { fontFamily: typography.regular, color: colors.textSecondary, fontSize: 13 },
  error: { fontFamily: typography.regular, marginBottom: 8, color: colors.error, fontSize: 13 },

  empty: { alignItems: 'center', paddingVertical: 40 },
  emptyIconWrap: { height: 56, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  emptyTitle: { fontFamily: typography.bold, fontSize: 16, color: colors.textPrimary, marginBottom: 6 },
  emptySub:   { fontFamily: typography.regular, fontSize: 13, color: colors.textSecondary, textAlign: 'center', paddingHorizontal: 24 },
});

// ─── Insights modal styles ─────────────────────────────────────────────────────
const ms = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: 18,
    paddingTop: 20,
  },
  headerTitle: { fontFamily: typography.bold, fontSize: 18, color: colors.textPrimary },
  headerSub:   { fontFamily: typography.regular, fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  closeBtn: {
    width: 34, height: 34, borderRadius: 17,
    backgroundColor: colors.gray100,
    alignItems: 'center', justifyContent: 'center',
  },
  closeIcon: { fontFamily: typography.bold, fontSize: 14, color: colors.textSecondary },
  divider: { height: 1, backgroundColor: colors.border },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingTxt: { fontFamily: typography.regular, color: colors.textSecondary, fontSize: 14 },
  scroll: { padding: 16, paddingBottom: 40 },

  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 20 },
  statCard: {
    flex: 1, minWidth: '44%',
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    alignItems: 'center',
  },
  statIconWrap: { height: 28, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  statValue: { fontFamily: typography.extraBold, fontSize: 20, color: colors.textPrimary, marginBottom: 4 },
  statLabel: { fontFamily: typography.regular, fontSize: 11, color: colors.textSecondary, textAlign: 'center' },

  section: { marginBottom: 20 },
  sectionTitle: {
    fontFamily: typography.bold, fontSize: 15,
    color: colors.textPrimary, marginBottom: 10,
  },
  courseRow: {
    backgroundColor: colors.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 8,
  },
  courseRowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 },
  courseName:  { fontFamily: typography.semiBold, fontSize: 14, color: colors.textPrimary, flex: 1, marginRight: 8 },
  coursePct:   { fontFamily: typography.bold, fontSize: 14, color: colors.primary },
  barTrack: {
    height: 6, backgroundColor: colors.gray100,
    borderRadius: 3, marginBottom: 8, overflow: 'hidden',
  },
  barFill:  { height: '100%', backgroundColor: colors.primary, borderRadius: 3 },
  courseRowBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  courseMetaWithIcon: { flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1 },
  courseMeta: { fontFamily: typography.regular, fontSize: 11, color: colors.textSecondary, flexShrink: 1 },

  empty:         { alignItems: 'center', paddingVertical: 60 },
  emptyIconWrap: { height: 56, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  emptyTitle: { fontFamily: typography.bold, fontSize: 16, color: colors.textPrimary, marginBottom: 6 },
  emptySub:   { fontFamily: typography.regular, fontSize: 13, color: colors.textSecondary, textAlign: 'center', paddingHorizontal: 24 },
});
