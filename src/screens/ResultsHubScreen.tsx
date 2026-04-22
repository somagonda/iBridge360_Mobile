import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { fetchTopics } from '../features/capability/capabilitySlice';
import type { CapabilityTopic } from '../features/capability/capabilitySlice';
import { fetchInterviewResults } from '../features/interview/interviewSlice';
import type { InterviewResultRow } from '../features/interview/interviewSlice';
import {
  IconAlertTriangle,
  IconBarsChart,
  IconChevronRight,
  IconClipboard,
  IconTarget,
} from '../components/icons/EducationIcons';
import { Screen } from '../components/common/Ui';
import { RouteNames } from '../navigation/routeNames';
import { colors, typography } from '../theme';
import { spacing } from '../theme/spacing';

function formatSessionDate(isoOrString: string | undefined): string | null {
  if (!isoOrString?.trim()) return null;
  const d = new Date(isoOrString);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function InterviewReportRow({ result, onPress }: { result: InterviewResultRow; onPress: () => void }) {
  const isCompleted = result.status?.toUpperCase() === 'COMPLETED';
  const title = result.interviewName?.trim() || 'Interview';
  const dateLine = formatSessionDate(result.occurredAt);
  return (
    <Pressable onPress={onPress} style={iStyles.resultCard}>
      <View style={iStyles.resultLeft}>
        <View style={[iStyles.resultDot, { backgroundColor: isCompleted ? '#059669' : '#D97706' }]} />
        <View style={iStyles.resultTextCol}>
          <Text style={iStyles.resultTitle} numberOfLines={2}>
            {title}
          </Text>
          <Text style={iStyles.resultDate} numberOfLines={1}>
            {dateLine ?? `Session …${result.id.slice(-8)}`}
          </Text>
          <Text style={[iStyles.resultStatus, { color: isCompleted ? '#059669' : '#D97706' }]}>
            {isCompleted ? 'Completed' : 'In progress'}
          </Text>
        </View>
      </View>
      {isCompleted ? (
        <View style={iStyles.resultBadge}>
          <Text style={iStyles.resultBadgeText}>Report</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const iStyles = StyleSheet.create({
  resultCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E4EAF7',
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  resultLeft: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, flex: 1 },
  resultTextCol: { flex: 1, minWidth: 0 },
  resultDot: { width: 10, height: 10, borderRadius: 5, marginTop: 4 },
  resultTitle: { fontFamily: typography.bold, fontSize: 15, color: colors.textPrimary, marginBottom: 4 },
  resultDate: { fontFamily: typography.regular, fontSize: 13, color: colors.textSecondary, marginBottom: 4 },
  resultStatus: { fontFamily: typography.semiBold, fontSize: 12 },
  resultBadge: {
    backgroundColor: '#ECFDF5',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  resultBadgeText: { fontFamily: typography.bold, color: colors.success, fontSize: 12 },
});

export function ResultsHubScreen() {
  const navigation = useNavigation<any>();
  const dispatch = useAppDispatch();
  const [tab, setTab] = useState<'capability' | 'interview'>('capability');
  const [refreshing, setRefreshing] = useState(false);

  const capabilityUser = useAppSelector((s) => s.auth.capabilityUser);
  const ibridgeUser = useAppSelector((s) => s.auth.user);
  const capabilityUserId =
    (capabilityUser as Record<string, unknown> | null)?.userid as string | undefined ??
    (capabilityUser as Record<string, unknown> | null)?.userId as string | undefined ??
    (capabilityUser as Record<string, unknown> | null)?._id as string | undefined ??
    ibridgeUser?._id;

  const interviewUserId = useAppSelector((s) => s.auth.capabilityUser?.userid);
  const { topics, loading: capLoading, error: capError } = useAppSelector((s) => s.capability);
  const { results, loading: intLoading, error: intError } = useAppSelector((s) => s.interview);

  const safeTopics = Array.isArray(topics) ? topics : [];
  const safeResults = Array.isArray(results) ? results : [];
  const totalResults = safeTopics.reduce((sum, t) => sum + (t.testsTaken || 0), 0);

  const loadCapability = useCallback(() => {
    if (capabilityUserId) dispatch(fetchTopics(capabilityUserId));
  }, [capabilityUserId, dispatch]);

  const loadInterview = useCallback(() => {
    if (interviewUserId) dispatch(fetchInterviewResults(interviewUserId));
  }, [dispatch, interviewUserId]);

  const loadActive = useCallback(() => {
    if (tab === 'capability') loadCapability();
    else loadInterview();
  }, [tab, loadCapability, loadInterview]);

  useFocusEffect(
    useCallback(() => {
      const t = setTimeout(() => loadActive(), 0);
      return () => clearTimeout(t);
    }, [loadActive]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    loadActive();
    setTimeout(() => setRefreshing(false), 900);
  }, [loadActive]);

  const loading = tab === 'capability' ? capLoading : false;
  const error = tab === 'capability' ? capError : (typeof intError === 'string' ? intError : null);

  const topicRows = useMemo(
    () => safeTopics.filter((t: CapabilityTopic) => t.testsTaken > 0),
    [safeTopics],
  );

  if (!capabilityUserId) {
    return (
      <Screen>
        <View style={styles.emptyState}>
          <View style={styles.emptyIconWrap}>
            <IconBarsChart size={44} color={colors.primary} />
          </View>
          <Text style={styles.emptyTitle}>Account not linked</Text>
          <Text style={styles.emptySub}>Sign in again to view results.</Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView
        showsVerticalScrollIndicator={false}
        style={styles.fill}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
      >
        {/* <View style={styles.hero}>
          <Text style={styles.heroLabel}>YOUR PROGRESS</Text>
          <Text style={styles.heroTitle}>Results & reports</Text>
          <Text style={styles.heroSub}>
            Capability test scores and interview session reports in one place.
          </Text>
        </View> */}

        {/* <View style={styles.metrics}>
          <View style={[styles.metricCard, { borderLeftColor: colors.primary }]}>
            <Text style={styles.metricValue}>{totalResults}</Text>
            <Text style={styles.metricLabel}>Capability results</Text>
          </View>
          <View style={[styles.metricCard, { borderLeftColor: '#059669' }]}>
            <Text style={styles.metricValue}>{safeResults.length}</Text>
            <Text style={styles.metricLabel}>Interview reports</Text>
          </View>
        </View> */}

        <View style={styles.tabRow}>
          {(['capability', 'interview'] as const).map((t) => (
            <Pressable
              key={t}
              style={[styles.tab, tab === t && styles.tabActive]}
              onPress={() => setTab(t)}
            >
              <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
                {t === 'capability' ? 'Capability results' : 'Interview reports'}
              </Text>
              {tab === t && <View style={styles.tabLine} />}
            </Pressable>
          ))}
        </View>

        {loading ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator color={colors.primary} size="small" />
            <Text style={styles.loadingText}>Loading…</Text>
          </View>
        ) : null}

        {error ? (
          <View style={styles.errorCard}>
            <View style={styles.errorRow}>
              <IconAlertTriangle size={18} color={colors.error} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          </View>
        ) : null}

        {tab === 'capability' ? (
          <>
            {/* <Text style={styles.sectionSub}>Topic quizzes and assigned tests you have completed</Text> */}
            <Pressable
              style={({ pressed }) => [styles.viewAllBtn, pressed && { opacity: 0.75 }]}
              onPress={() => navigation.navigate(RouteNames.ResultsList, {})}
            >
              <View style={styles.viewAllBtnInner}>
                <Text style={styles.viewAllBtnText}>View all results</Text>
                <IconChevronRight size={16} color={colors.primary} />
              </View>
            </Pressable>

            {totalResults === 0 ? (
              <View style={styles.emptyCard}>
                <View style={styles.emptyCardIconWrap}>
                  <IconBarsChart size={36} color={colors.primary} />
                </View>
                <Text style={styles.emptyCardText}>No capability results yet</Text>
                <Text style={styles.emptyCardSub}>Complete a topic or assigned test under Capability.</Text>
              </View>
            ) : (
              <>
                {topicRows.map((t: CapabilityTopic, index: number) => (
                  <Pressable
                    key={`result-${t.id}-${index}`}
                    style={({ pressed }) => [styles.resultRow, pressed && { opacity: 0.85 }]}
                    onPress={() =>
                      navigation.navigate(RouteNames.ResultsList, {
                        topicName: t.name,
                        topicId: t.id,
                      })
                    }
                  >
                    <View style={styles.resultIconWrap}>
                      <IconClipboard size={20} color={colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.resultTopic} numberOfLines={1}>
                        {(t.name ?? '').replace(/-/g, ' ')}
                      </Text>
                      <Text style={styles.resultSub}>Tap to view results</Text>
                    </View>
                    <View style={styles.resultBadge}>
                      <Text style={styles.resultBadgeNum}>{t.testsTaken}</Text>
                    </View>
                  </Pressable>
                ))}
                <Pressable
                  style={({ pressed }) => [styles.resultRow, styles.resultRowAssigned, pressed && { opacity: 0.85 }]}
                  onPress={() => navigation.navigate(RouteNames.ResultsList, {})}
                >
                  <View style={[styles.resultIconWrap, { backgroundColor: '#FFF3E0' }]}>
                    <IconTarget size={20} color="#E65100" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.resultTopic}>All results</Text>
                    <Text style={styles.resultSub}>Includes topic & assigned test results</Text>
                  </View>
                  <View style={[styles.resultBadge, { backgroundColor: '#FFF3E0' }]}>
                    <IconChevronRight size={18} color="#E65100" />
                  </View>
                </Pressable>
              </>
            )}
          </>
        ) : (
          <>
            <Text style={styles.sectionSub}>Open a completed session to view the full report</Text>
            {!interviewUserId ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyCardText}>Interview user id missing</Text>
              </View>
            ) : safeResults.length === 0 ? (
              <View style={styles.emptyCard}>
                <View style={styles.emptyCardIconWrap}>
                  <IconBarsChart size={36} color={colors.primary} />
                </View>
                <Text style={styles.emptyCardText}>No interview reports yet</Text>
                <Text style={styles.emptyCardSub}>Complete a session under Interview to see reports here.</Text>
              </View>
            ) : (
              safeResults.map((result) => (
                <InterviewReportRow
                  key={result.id}
                  result={result}
                  onPress={() => {
                    if (interviewUserId && result.id) {
                      navigation.navigate(RouteNames.InterviewSessionReportRoot, {
                        sessionId: result.id,
                        interviewName: result.interviewName,
                      });
                    }
                  }}
                />
              ))
            )}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { paddingBottom: 32 },
  hero: {
    backgroundColor: colors.primary,
    borderRadius: 20,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  heroLabel: {
    fontFamily: typography.bold,
    color: 'rgba(255,255,255,0.65)',
    fontSize: 10,
    letterSpacing: 1.2,
    marginBottom: 6,
  },
  heroTitle: {
    fontFamily: typography.extraBold,
    color: colors.textInverse,
    fontSize: 22,
    lineHeight: 28,
    marginBottom: 8,
  },
  heroSub: {
    fontFamily: typography.regular,
    color: 'rgba(255,255,255,0.78)',
    fontSize: 13,
    lineHeight: 19,
  },
  metrics: { flexDirection: 'row', gap: 10, marginBottom: spacing.md },
  metricCard: {
    flex: 1,
    backgroundColor: colors.primaryLight,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderAccent,
    borderLeftWidth: 4,
    padding: 10,
    paddingLeft: 12,
  },
  metricValue: {
    fontFamily: typography.extraBold,
    color: colors.primary,
    fontSize: 20,
  },
  metricLabel: {
    fontFamily: typography.regular,
    color: colors.textSecondary,
    fontSize: 11,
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
  sectionSub: {
    fontFamily: typography.regular,
    color: colors.textSecondary,
    fontSize: 13,
    marginBottom: spacing.sm,
  },
  viewAllBtn: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primaryLight,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: colors.primaryMid,
    marginBottom: spacing.md,
  },
  viewAllBtnInner: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  viewAllBtnText: { fontFamily: typography.bold, fontSize: 12, color: colors.primary },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: spacing.md,
    justifyContent: 'center',
  },
  loadingText: { fontFamily: typography.regular, color: colors.textSecondary, fontSize: 14 },
  errorCard: {
    backgroundColor: '#FFEBEE',
    borderRadius: 10,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  errorText: { flex: 1, fontFamily: typography.regular, color: colors.error, fontSize: 13 },
  emptyCard: {
    backgroundColor: '#F8FAFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DCE5F5',
    borderStyle: 'dashed',
    padding: spacing.lg,
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  emptyCardIconWrap: { marginBottom: 10, alignItems: 'center' },
  emptyCardText: { fontFamily: typography.bold, color: colors.textPrimary, fontSize: 15, marginBottom: 4 },
  emptyCardSub: { fontFamily: typography.regular, color: colors.textMuted, fontSize: 13, textAlign: 'center' },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E4EAF7',
    padding: 12,
    marginBottom: 10,
    gap: 12,
    shadowColor: '#102A56',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  resultRowAssigned: {
    borderColor: '#FFE0CC',
    borderStyle: 'dashed',
    backgroundColor: '#FFFAF7',
  },
  resultIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#E8F5E9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultTopic: { fontFamily: typography.bold, fontSize: 14, color: colors.textPrimary },
  resultSub: { fontFamily: typography.regular, fontSize: 11, color: colors.textMuted, marginTop: 2 },
  resultBadge: {
    backgroundColor: colors.primaryLight,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
    alignItems: 'center',
  },
  resultBadgeNum: { fontFamily: typography.extraBold, fontSize: 16, color: colors.primary },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  emptyIconWrap: { marginBottom: spacing.md, alignItems: 'center' },
  emptyTitle: {
    fontFamily: typography.bold,
    fontSize: 18,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  emptySub: {
    fontFamily: typography.regular,
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
});
