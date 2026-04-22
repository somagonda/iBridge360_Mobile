import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { fetchInterviewSubmissions } from '../features/interview/interviewSlice';
import { capabilityHttp } from '../services/http/clients';
import { ScreenHeader } from '../components/common/ScreenHeader';
import {
  computeTotals,
  formatAnswerDisplay,
  getLastAttempt,
  groupSubmissionsBySection,
  isMcqSubtype,
  labelsForOptionIds,
  parseMcqSelectedIds,
  scorePresentation,
  sectionMeta,
  sessionHasSectionedSections,
  type ReportSubmission,
} from '../features/interview/reportFormat';
import { ReportSectionIcon } from '../components/icons/EducationIcons';
import { colors, typography } from '../theme';
import { spacing } from '../theme/spacing';

type RouteParams = { sessionId: string; interviewName?: string };

export function InterviewSessionReportScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { sessionId = '', interviewName = 'Interview' } = (route.params ?? {}) as RouteParams;
  const dispatch = useAppDispatch();
  const userId = useAppSelector((s) => s.auth.capabilityUser?.userid);
  const { submissions, loading } = useAppSelector((s) => s.interview);
  const [refreshing, setRefreshing] = useState(false);
  const [bodyLanguage, setBodyLanguage] = useState<string | null>(null);
  const [loadingBody, setLoadingBody] = useState(true);

  const list = submissions as unknown as ReportSubmission[];

  const runFetch = useCallback(async () => {
    if (!sessionId || !userId) return;
    await dispatch(fetchInterviewSubmissions({ sessionId, userId })).unwrap();
  }, [dispatch, sessionId, userId]);

  useFocusEffect(
    useCallback(() => {
      runFetch().catch(() => {});
    }, [runFetch]),
  );

  useEffect(() => {
    if (!sessionId) return;
    let cancelled = false;
    const loadBody = async () => {
      setLoadingBody(true);
      try {
        const res = await capabilityHttp.get('interviewSimulator/bodyLanguageAnalysis', {
          params: { sessionId, _ts: Date.now() },
        });
        const raw = res?.data as { bodyLanguageAnalysis?: string };
        if (!cancelled) setBodyLanguage(raw?.bodyLanguageAnalysis ?? null);
      } catch {
        if (!cancelled) setBodyLanguage(null);
      } finally {
        if (!cancelled) setLoadingBody(false);
      }
    };
    loadBody();
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await runFetch();
      if (sessionId) {
        try {
          const res = await capabilityHttp.get('interviewSimulator/bodyLanguageAnalysis', {
            params: { sessionId, _ts: Date.now() },
          });
          const raw = res?.data as { bodyLanguageAnalysis?: string };
          setBodyLanguage(raw?.bodyLanguageAnalysis ?? null);
        } catch {
          /* noop */
        }
      }
    } finally {
      setRefreshing(false);
    }
  };

  const sectionGroups = useMemo(() => groupSubmissionsBySection(list), [list]);
  const sessionHasSectioned = useMemo(() => sessionHasSectionedSections(list), [list]);
  const totals = useMemo(() => computeTotals(list), [list]);

  const handleBack = () => navigation.goBack();

  const headerTitle = interviewName?.trim() || 'Interview';
  const headerSubtitle = sessionId?.trim()
    ? sessionId.length > 10
      ? `Session …${sessionId.slice(-8)}`
      : `Session ${sessionId}`
    : 'Session';

  if (loading.submissions && list.length === 0) {
    return (
      <View style={styles.root}>
        <StatusBar backgroundColor={colors.surface} barStyle="dark-content" />
        <ScreenHeader title={headerTitle} subtitle={headerSubtitle} onBack={handleBack} />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.muted}>Loading your results…</Text>
        </View>
      </View>
    );
  }

  if (!loading.submissions && list.length === 0) {
    return (
      <View style={styles.root}>
        <StatusBar backgroundColor={colors.surface} barStyle="dark-content" />
        <ScreenHeader title={headerTitle} subtitle={headerSubtitle} onBack={handleBack} />
        <ScrollView
          contentContainerStyle={styles.waitCard}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          <Text style={styles.emptyTitle}>No attempts recorded</Text>
          <Text style={styles.muted}>
            Complete at least one question, or pull down to refresh if you just finished the assessment.
          </Text>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar backgroundColor={colors.surface} barStyle="dark-content" />
      <ScreenHeader title={headerTitle} subtitle={headerSubtitle} onBack={handleBack} />

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>Score overview</Text>
          <View style={styles.totalsRow}>
            <View style={styles.totalCell}>
              <Text style={styles.totalLabel}>Auto-graded (MCQ)</Text>
              <Text style={styles.totalValue}>
                {totals.mcqEarned} / {totals.mcqMax || 0}
              </Text>
              <Text style={styles.totalHint}>1 point each</Text>
            </View>
            <View style={styles.totalCell}>
              <Text style={styles.totalLabel}>Expert (0–5)</Text>
              <Text style={styles.totalValue}>
                {totals.aiEarned} / {totals.aiMax || 0}
              </Text>
              <Text style={styles.totalHint}>Written + speaking</Text>
            </View>
            <View style={styles.totalCell}>
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={styles.totalValue}>
                {totals.combinedEarned} / {totals.combinedMax || 0}
              </Text>
              <Text style={styles.totalHint}>Combined</Text>
            </View>
          </View>
        </View>

        {sectionGroups.map(({ sectionType, items }) => {
          const meta = sectionMeta(sectionType, { sessionHasSectioned });
          return (
            <View key={sectionType} style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionIconWrap}>
                  <ReportSectionIcon kind={meta.iconKind} size={26} color={colors.primary} />
                </View>
                <View style={styles.sectionTitles}>
                  <Text style={styles.sectionTitle}>{meta.title}</Text>
                  <Text style={styles.sectionSub}>{meta.subtitle}</Text>
                </View>
              </View>
              {items.map((submission) => {
                const attempts = submission.attempts || [];
                const last = getLastAttempt(attempts);
                const subtype =
                  last?.questionSubtype ?? submission.attempts?.[0]?.questionSubtype ?? 'speaking_audio';
                const sp = scorePresentation(subtype, last?.score ?? null);
                const showAttemptLabels = !isMcqSubtype(subtype) && attempts.length > 1;
                const opts = submission.options;

                return (
                  <View key={String(submission.questionId)} style={styles.qBlock}>
                    <Text style={styles.qLabel}>Question</Text>
                    <Text style={styles.qText}>{submission.question}</Text>

                    {isMcqSubtype(subtype) && last ? (
                      <>
                        <Text style={styles.qLabel}>Your answer</Text>
                        <View style={styles.answerBox}>
                          <Text style={styles.answerText}>
                            {labelsForOptionIds(opts, parseMcqSelectedIds(last.answerText))}
                          </Text>
                        </View>
                        <Text style={styles.qLabel}>Correct answer</Text>
                        <View style={styles.answerBox}>
                          <Text style={styles.answerText}>
                            {labelsForOptionIds(opts, submission.correctOptionIds)}
                          </Text>
                        </View>
                      </>
                    ) : (
                      <>
                        <Text style={styles.qLabel}>Your response</Text>
                        {attempts.map((att) => (
                          <View key={String(att.attemptNo)} style={styles.answerBox}>
                            {showAttemptLabels ? (
                              <Text style={styles.attemptTag}>
                                Attempt {att.attemptNo}
                                {att.isFinal ? ' · Final' : ''}
                              </Text>
                            ) : null}
                            <Text style={styles.answerText}>
                              {formatAnswerDisplay(att.answerText, att.questionSubtype || subtype, opts)}
                            </Text>
                          </View>
                        ))}
                      </>
                    )}

                    {last?.aiFeedback ? (
                      <>
                        <Text style={[styles.qLabel, styles.feedbackGap]}>Expert feedback</Text>
                        <Text style={styles.feedbackText}>{last.aiFeedback}</Text>
                      </>
                    ) : null}

                    {sp ? (
                      <>
                        <Text style={[styles.qLabel, styles.feedbackGap]}>Score</Text>
                        <Text style={styles.scoreBig}>{sp.label}</Text>
                        <Text style={styles.scoreHint}>{sp.shortLabel}</Text>
                        <View style={styles.barTrack}>
                          <View style={[styles.barFill, { width: `${Math.min(100, sp.barFraction * 100)}%` }]} />
                        </View>
                      </>
                    ) : null}
                  </View>
                );
              })}
            </View>
          );
        })}

        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionIconWrap}>
              <ReportSectionIcon kind="video" size={26} color={colors.primary} />
            </View>
            <View style={styles.sectionTitles}>
              <Text style={styles.sectionTitle}>Body language analysis</Text>
              <Text style={styles.sectionSub}>From session snapshots (classic flow)</Text>
            </View>
          </View>
          <View style={styles.bodyLangBody}>
            {loadingBody ? (
              <ActivityIndicator color={colors.primary} />
            ) : bodyLanguage && bodyLanguage !== 'No data found' ? (
              <Text style={styles.bodyLangText}>{bodyLanguage}</Text>
            ) : (
              <Text style={styles.muted}>
                {bodyLanguage === 'No data found'
                  ? 'No camera snapshots were captured for this session.'
                  : 'Analysis will appear here when available.'}
              </Text>
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F4F6FB' },
  scroll: { padding: spacing.md, paddingBottom: 40 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 24 },
  muted: { fontFamily: typography.regular, color: colors.textMuted, fontSize: 13, lineHeight: 19, marginTop: 8 },
  waitCard: {
    margin: spacing.md,
    padding: spacing.lg,
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E4EAF7',
    flexGrow: 1,
    minHeight: 200,
  },
  emptyTitle: { fontFamily: typography.bold, fontSize: 18, color: colors.textPrimary, marginBottom: 8 },
  summaryCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#E4EAF7',
  },
  summaryTitle: { fontFamily: typography.extraBold, fontSize: 18, color: colors.textPrimary, marginBottom: 12 },
  totalsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  totalCell: {
    flex: 1,
    minWidth: 100,
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
    borderWidth: 1,
    borderColor: '#E4EAF7',
    borderRadius: 12,
    padding: 10,
    backgroundColor: '#FAFBFF',
  },
  totalLabel: { fontFamily: typography.bold, fontSize: 11, color: colors.textSecondary },
  totalValue: { fontFamily: typography.extraBold, fontSize: 18, color: colors.textPrimary, marginTop: 4 },
  totalHint: { fontFamily: typography.regular, fontSize: 10, color: colors.textMuted, marginTop: 2 },
  sectionCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#E4EAF7',
    overflow: 'hidden',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E8EDF7',
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
  },
  sectionIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
  },
  sectionTitles: { flex: 1 },
  sectionTitle: { fontFamily: typography.bold, fontSize: 17, color: colors.textPrimary },
  sectionSub: { fontFamily: typography.regular, fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  qBlock: {
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: '#F0F2F8',
  },
  qLabel: { fontFamily: typography.bold, fontSize: 14, color: colors.textSecondary, marginBottom: 6 },
  qText: { fontFamily: typography.regular, fontSize: 15, color: colors.textPrimary, lineHeight: 22, marginBottom: 12 },
  answerBox: {
    backgroundColor: '#F8FAFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E4EAF7',
    padding: 12,
    marginBottom: 10,
  },
  answerText: { fontFamily: typography.regular, fontSize: 14, color: colors.textPrimary, lineHeight: 20 },
  attemptTag: { fontFamily: typography.semiBold, fontSize: 12, color: colors.textSecondary, marginBottom: 6 },
  feedbackGap: { marginTop: 10 },
  feedbackText: { fontFamily: typography.regular, fontSize: 14, color: colors.textPrimary, lineHeight: 21 },
  scoreBig: { fontFamily: typography.extraBold, fontSize: 22, color: colors.textPrimary },
  scoreHint: { fontFamily: typography.regular, fontSize: 12, color: colors.textMuted, marginBottom: 8 },
  barTrack: { height: 8, borderRadius: 4, backgroundColor: '#E8EDF7', overflow: 'hidden', maxWidth: 220 },
  barFill: { height: '100%', backgroundColor: colors.primary },
  bodyLangBody: { padding: spacing.md },
  bodyLangText: { fontFamily: typography.regular, fontSize: 14, color: colors.textPrimary, lineHeight: 21 },
});
