import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { Screen } from '../components/common/Ui';
import {
  AssignedTest,
  CapabilityTopic,
  fetchAssignedTests,
  fetchPredefinedTestQuestions,
  fetchTopics,
} from '../features/capability/capabilitySlice';
import {
  IconAlertTriangle,
  IconBook,
  IconChevronRight,
  IconClipboard,
  IconTarget,
  TOPIC_FALLBACK_ICONS,
} from '../components/icons/EducationIcons';
import { RouteNames } from '../navigation/routeNames';
import { colors, typography } from '../theme';
import { spacing } from '../theme/spacing';

function TopicCard({
  topic,
  index,
  onPress,
}: {
  topic: CapabilityTopic;
  index: number;
  onPress: () => void;
}) {
  const FallbackIcon = TOPIC_FALLBACK_ICONS[index % TOPIC_FALLBACK_ICONS.length]!;
  return (
    <Pressable style={styles.topicCard} onPress={onPress}>
      {/* Icon / image */}
      {topic.imageUrl ? (
        <Image
          source={{ uri: topic.imageUrl }}
          style={styles.topicImage}
          resizeMode="contain"
        />
      ) : (
        <View style={styles.topicIconWrap}>
          <FallbackIcon size={22} color={colors.primary} />
        </View>
      )}

      <Text style={styles.topicName} numberOfLines={2}>
        {(topic.name ?? '').replace(/-/g, ' ')}
      </Text>

      {/* Stats row */}
      <View style={styles.topicStatsRow}>
        <View style={styles.topicStatItem}>
          <Text style={styles.topicStatNum}>{topic.totalQuestions ?? '—'}</Text>
          <Text style={styles.topicStatLabel}>Questions</Text>
        </View>
        <View style={styles.topicStatDivider} />
        <View style={styles.topicStatItem}>
          <Text style={styles.topicStatNum}>{topic.testsTaken ?? 0}</Text>
          <Text style={styles.topicStatLabel}>Results</Text>
        </View>
      </View>

      <View style={styles.startArrow}>
        <IconChevronRight size={16} color={colors.textInverse} />
      </View>
    </Pressable>
  );
}

function getSkillColor(skill: string | undefined): string {
  const s = (skill ?? '').toLowerCase();
  if (s.includes('beg')) return '#16A34A';
  if (s.includes('int') || s.includes('mid')) return '#CA8A04';
  if (s.includes('exp') || s.includes('adv')) return '#DC2626';
  return colors.primary;
}

function getSkillLabel(skill: string | undefined): string {
  const s = (skill ?? '').toLowerCase();
  if (s.includes('beg')) return 'Beginner';
  if (s.includes('int') || s.includes('mid')) return 'Intermediate';
  if (s.includes('exp') || s.includes('adv')) return 'Expert';
  return skill ?? 'Unknown';
}

function formatAssignedDate(raw: string): string {
  if (!raw) return '';
  const iso = raw.replace(' ', 'T');
  const d = new Date(iso);
  if (isNaN(d.getTime())) return raw;
  return d.toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' });
}

function AssignedTestCard({
  test,
  onPress,
}: {
  test: AssignedTest;
  onPress: () => void;
}) {
  const skillLabel = getSkillLabel(test?.skill);
  const skillColor = getSkillColor(test?.skill);
  return (
    <Pressable style={styles.assignedCard} onPress={onPress}>
      <View style={styles.assignedLeft}>
        <View style={styles.assignedIconWrap}>
          <IconClipboard size={22} color={colors.primary} />
        </View>
        <View style={styles.assignedInfo}>
          <Text style={styles.assignedTitle} numberOfLines={2}>
            {test?.title ?? ''}
          </Text>
          {!!test.topic && (
            <View style={styles.assignedTopicBadge}>
              <Text style={styles.assignedTopicText}>{test.topic}</Text>
            </View>
          )}
          <View style={styles.assignedMetaRow}>
            {!!test.skill && (
              <Text style={[styles.assignedSkill, { color: skillColor }]}>{skillLabel}</Text>
            )}
            {!!test.date && (
              <Text style={styles.assignedDate}>{formatAssignedDate(test.date)}</Text>
            )}
          </View>
          {!!test.id && (
            <Text style={styles.assignedTestId}>ID: {test.id}</Text>
          )}
        </View>
      </View>
      <View style={styles.attemptBtn}>
        <Text style={styles.attemptBtnText}>Start</Text>
      </View>
    </Pressable>
  );
}

export function CapabilityScreen() {
  const dispatch = useAppDispatch();
  const navigation = useNavigation<any>();

  const [mainTab, setMainTab] = useState<'topics' | 'assigned'>('topics');

  // Assigned test confirmation modal
  const [assignedModal, setAssignedModal] = useState<AssignedTest | null>(null);
  const [assignedStarting, setAssignedStarting] = useState(false);
  const [assignedError, setAssignedError] = useState('');

  const capabilityUser = useAppSelector((s) => s.auth.capabilityUser);
  const ibridgeUser = useAppSelector((s) => s.auth.user);
  const capabilityUserId =
    (capabilityUser as Record<string, unknown> | null)?.userid as string | undefined ??
    (capabilityUser as Record<string, unknown> | null)?.userId as string | undefined ??
    (capabilityUser as Record<string, unknown> | null)?._id as string | undefined ??
    ibridgeUser?._id;

  const { topics, assignedTests, loading, error } = useAppSelector((s) => s.capability);
  const safeTopics = Array.isArray(topics) ? topics : [];
  const safeAssignedTests = Array.isArray(assignedTests) ? assignedTests : [];

  // Start assigned test directly — no difficulty selection
  const handleStartAssignedTest = async (test: AssignedTest) => {
    if (!test?.questionpaperid) {
      setAssignedError('This test has no question paper assigned. Contact your mentor.');
      return;
    }
    setAssignedStarting(true);
    setAssignedError('');
    try {
      const result = await dispatch(
        fetchPredefinedTestQuestions({ paperId: test.questionpaperid, testId: test.id ?? '' }),
      );
      if (fetchPredefinedTestQuestions.fulfilled.match(result)) {
        setAssignedModal(null);
        navigation.navigate(RouteNames.Test, {
          topicName: test?.topic ?? test?.title ?? 'Test',
          levelName: getSkillLabel(test?.skill),
          assignedUserId: test?.user_id ?? undefined,  // mirrors web: userId: selectedTest.user_id
        });
      } else {
        setAssignedError((result.payload as string) || 'Failed to load questions.');
      }
    } catch {
      setAssignedError('Failed to start test. Please try again.');
    } finally {
      setAssignedStarting(false);
    }
  };

  const [refreshing, setRefreshing] = useState(false);

  const loadAll = useCallback(() => {
    if (!capabilityUserId) return;
    dispatch(fetchTopics(capabilityUserId));
    dispatch(fetchAssignedTests(capabilityUserId));
  }, [capabilityUserId, dispatch]);

  useEffect(() => { loadAll(); }, [loadAll]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    loadAll();
    // wait a short moment so the spinner feels responsive
    setTimeout(() => setRefreshing(false), 1200);
  }, [loadAll]);

  if (!capabilityUserId) {
    return (
      <Screen>
        <View style={styles.emptyState}>
          <View style={styles.emptyIconWrap}>
            <IconTarget size={40} color={colors.primary} />
          </View>
          <Text style={styles.emptyTitle}>Capability account not linked</Text>
          <Text style={styles.emptyText}>
            Your capability account could not be loaded. Please sign out and sign in again.
          </Text>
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

        {/* Hero Banner */}
        <View style={styles.hero}>
          <View style={styles.heroTextWrap}>
            <Text style={styles.heroLabel}>CAPABILITY ASSESSMENT</Text>
            <Text style={styles.heroTitle}>Test your skills,{'\n'}track your growth</Text>
            <Text style={styles.heroSub}>
              Choose a topic, select difficulty, and take a assessment to measure your expertise.
            </Text>
          </View>
        </View>

        <View style={styles.tabRow}>
          {(['topics', 'assigned'] as const).map((t) => {
            const active = mainTab === t;
            const count = t === 'topics' ? safeTopics.length : safeAssignedTests.length;
            return (
              <Pressable
                key={t}
                style={[styles.tab, active && styles.tabActive]}
                onPress={() => setMainTab(t)}
              >
                <View style={styles.tabInner}>
                  <Text style={[styles.tabText, active && styles.tabTextActive]}>
                    {t === 'topics' ? 'Topics' : 'Assigned'}
                  </Text>
                  <View style={[styles.tabCountBadge, active && styles.tabCountBadgeActive]}>
                    <Text style={[styles.tabCountText, active && styles.tabCountTextActive]}>{count}</Text>
                  </View>
                </View>
                {active ? <View style={styles.tabLine} /> : null}
              </Pressable>
            );
          })}
        </View>

        {loading ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator color={colors.primary} size="small" />
            <Text style={styles.loadingText}>Loading topics…</Text>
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

        {mainTab === 'topics' ? (
          <>
            <View style={styles.sectionRow}>
              {/* <Text style={styles.sectionTitle}>Topics</Text> */}
            </View>
            {/* <Text style={styles.sectionSub}>Select a topic to start a timed assessment</Text> */}

            {!loading && safeTopics.length === 0 ? (
              <View style={styles.emptyCard}>
                <View style={styles.emptyCardIconWrap}>
                  <IconBook size={36} color={colors.primary} />
                </View>
                <Text style={styles.emptyCardText}>No topics assigned yet.</Text>
                <Text style={styles.emptyCardSub}>Check back soon or contact your mentor.</Text>
              </View>
            ) : null}

            <View style={styles.topicsGrid}>
              {safeTopics.map((topic, index) => (
                <TopicCard
                  key={`${topic.id}-${index}`}
                  topic={topic}
                  index={index}
                  onPress={() =>
                    navigation.navigate(RouteNames.SelectTest, {
                      topicId: topic.id,
                      topicName: topic.name,
                    })
                  }
                />
              ))}
            </View>
          </>
        ) : (
          <>
            <View style={styles.sectionRow}>
              <Text style={styles.sectionTitle}>Assigned tests</Text>
            </View>
            <Text style={styles.sectionSub}>Tests assigned by your mentor</Text>

            {!loading && safeAssignedTests.length === 0 ? (
              <View style={styles.emptyCard}>
                <View style={styles.emptyCardIconWrap}>
                  <IconClipboard size={36} color={colors.primary} />
                </View>
                <Text style={styles.emptyCardText}>No tests assigned yet.</Text>
                <Text style={styles.emptyCardSub}>Your mentor will assign tests here.</Text>
              </View>
            ) : null}

            {safeAssignedTests.map((test, index) => (
              <AssignedTestCard
                key={`${test.id}-${index}`}
                test={test}
                onPress={() => { setAssignedError(''); setAssignedModal(test); }}
              />
            ))}
          </>
        )}

      </ScrollView>

      {/* ── Assigned Test Confirmation Modal ── */}
      <Modal
        visible={!!assignedModal}
        transparent
        animationType="fade"
        onRequestClose={() => { if (!assignedStarting) setAssignedModal(null); }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Start Assigned Test</Text>

            {assignedModal && (
              <>
                <View style={styles.modalDetailRow}>
                  <Text style={styles.modalDetailLabel}>Test</Text>
                  <Text style={styles.modalDetailValue} numberOfLines={2}>{assignedModal.title}</Text>
                </View>
                {!!assignedModal.topic && (
                  <View style={styles.modalDetailRow}>
                    <Text style={styles.modalDetailLabel}>Topic</Text>
                    <Text style={styles.modalDetailValue}>{assignedModal.topic}</Text>
                  </View>
                )}
                {!!assignedModal.skill && (
                  <View style={styles.modalDetailRow}>
                    <Text style={styles.modalDetailLabel}>Level</Text>
                    <Text style={[styles.modalDetailValue, { color: getSkillColor(assignedModal.skill) }]}>
                      {getSkillLabel(assignedModal.skill)}
                    </Text>
                  </View>
                )}
                {!!assignedModal.date && (
                  <View style={styles.modalDetailRow}>
                    <Text style={styles.modalDetailLabel}>Assigned on</Text>
                    <Text style={styles.modalDetailValue}>{formatAssignedDate(assignedModal.date)}</Text>
                  </View>
                )}
                <View style={styles.modalDetailRow}>
                  <Text style={styles.modalDetailLabel}>Test ID</Text>
                  <Text style={styles.modalDetailValue}>{assignedModal.id}</Text>
                </View>
              </>
            )}

            <View style={styles.modalInstructions}>
              <Text style={styles.modalInstrTitle}>Test Instructions</Text>
              {[
                'Test contains up to 20 questions',
                'Mix of single choice, multiple choice, voice & text questions',
                'Skipped questions are marked as not attempted',
                'Cannot go back once you move to next question',
                'Results appear instantly after completion',
              ].map((line, i) => (
                <Text key={i} style={styles.modalInstrItem}>• {line}</Text>
              ))}
            </View>

            {!!assignedError && (
              <Text style={styles.modalError}>{assignedError}</Text>
            )}

            <View style={styles.modalBtns}>
              <Pressable
                style={[styles.modalBtn, styles.modalBtnCancel]}
                onPress={() => { if (!assignedStarting) setAssignedModal(null); }}
                disabled={assignedStarting}
              >
                <Text style={styles.modalBtnCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.modalBtn, styles.modalBtnStart, assignedStarting && { opacity: 0.7 }]}
                onPress={() => assignedModal && handleStartAssignedTest(assignedModal)}
                disabled={assignedStarting}
              >
                {assignedStarting ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.modalBtnStartText}>Start Test</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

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
    flexDirection: 'row',
    alignItems: 'center',
  },
  heroTextWrap: { flex: 1, marginRight: spacing.sm },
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

  tabRow: {
    flexDirection: 'row',
    marginBottom: spacing.md,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    position: 'relative',
  },
  tabActive: {},
  tabInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  tabCountBadge: {
    minWidth: 26,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: colors.primaryMid,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabCountBadgeActive: {
    backgroundColor: colors.primary,
  },
  tabCountText: {
    fontFamily: typography.bold,
    fontSize: 12,
    color: colors.primary,
  },
  tabCountTextActive: {
    color: colors.textInverse,
  },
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
    fontSize: 14,
    color: colors.textSecondary,
  },
  tabTextActive: {
    fontFamily: typography.bold,
    fontSize: 14,
    color: colors.primary,
  },

  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
    gap: 10,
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

  sectionRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 4, gap: 8 },
  sectionTitle: {
    fontFamily: typography.extraBold,
    color: colors.textPrimary,
    fontSize: 18,
  },
  sectionSub: {
    fontFamily: typography.regular,
    color: colors.textSecondary,
    fontSize: 13,
    marginBottom: spacing.md,
  },

  topicsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  topicCard: {
    width: '47%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E4EAF7',
    borderTopWidth: 4,
    borderTopColor: colors.primary,
    padding: 14,
    shadowColor: '#102A56',
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 3,
  },
  topicIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  topicImage: { width: 44, height: 44, marginBottom: 10 },
  topicName: {
    fontFamily: typography.bold,
    fontSize: 15,
    color: colors.textPrimary,
    marginBottom: 6,
    lineHeight: 20,
  },
  topicStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 6,
  },
  topicStatItem: { alignItems: 'center', flex: 1 },
  topicStatNum: { fontFamily: typography.extraBold, fontSize: 15, color: colors.textPrimary },
  topicStatLabel: { fontFamily: typography.medium, fontSize: 10, color: colors.textMuted, marginTop: 1 },
  topicStatDivider: { width: 1, height: 24, backgroundColor: '#E4EAF7' },
  startArrow: {
    alignSelf: 'flex-end',
    width: 30,
    height: 30,
    borderRadius: 999,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },

  assignedCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E4EAF7',
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    shadowColor: '#102A56',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  assignedLeft: { flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 10 },
  assignedIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#FFF8E1',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  assignedInfo: { flex: 1 },
  assignedTitle: { fontFamily: typography.bold, fontSize: 14, color: colors.textPrimary, marginBottom: 4 },
  assignedTopicBadge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primaryLight,
    borderRadius: 20,
    paddingHorizontal: 8, paddingVertical: 3,
    marginBottom: 4,
  },
  assignedTopicText: { fontFamily: typography.semiBold, fontSize: 11, color: colors.primary },
  assignedMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
  assignedSkill: { fontFamily: typography.bold, fontSize: 11 },
  assignedDate: { fontFamily: typography.regular, fontSize: 11, color: colors.textMuted },
  assignedTestId: { fontFamily: typography.regular, fontSize: 10, color: colors.textMuted },
  assignedSub: { fontFamily: typography.regular, fontSize: 11, color: colors.textMuted },
  attemptBtn: {
    backgroundColor: colors.primary,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  attemptBtnText: { fontFamily: typography.bold, color: colors.textInverse, fontSize: 12 },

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
  emptyText: {
    fontFamily: typography.regular,
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },

  // ── Assigned test modal ──────────────────────────────────────────────────
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center', alignItems: 'center', padding: 20,
  },
  modalCard: {
    width: '100%', backgroundColor: '#fff', borderRadius: 20,
    padding: 20, maxHeight: '90%',
  },
  modalTitle: {
    fontFamily: typography.bold, fontSize: 18, color: colors.textPrimary,
    marginBottom: 14,
  },
  modalDetailRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'flex-start', paddingVertical: 7,
    borderBottomWidth: 1, borderBottomColor: '#F0F0F0',
  },
  modalDetailLabel: {
    fontFamily: typography.medium, fontSize: 13,
    color: colors.textSecondary, flex: 1,
  },
  modalDetailValue: {
    fontFamily: typography.semiBold, fontSize: 13,
    color: colors.textPrimary, flex: 2, textAlign: 'right',
  },
  modalInstructions: {
    backgroundColor: colors.primaryLight, borderLeftWidth: 3,
    borderLeftColor: colors.primary, borderRadius: 10,
    padding: 12, marginTop: 14, marginBottom: 4,
  },
  modalInstrTitle: {
    fontFamily: typography.bold, fontSize: 13, color: colors.textPrimary, marginBottom: 6,
  },
  modalInstrItem: {
    fontFamily: typography.regular, fontSize: 12,
    color: colors.textSecondary, marginBottom: 3, lineHeight: 18,
  },
  modalError: {
    fontFamily: typography.semiBold, fontSize: 13, color: '#DC2626',
    marginTop: 8, textAlign: 'center',
  },
  modalBtns: {
    flexDirection: 'row', gap: 10, marginTop: 16,
  },
  modalBtn: {
    flex: 1, borderRadius: 12, paddingVertical: 13,
    alignItems: 'center', justifyContent: 'center',
  },
  modalBtnCancel: {
    backgroundColor: '#F3F4F6',
  },
  modalBtnCancelText: {
    fontFamily: typography.semiBold, fontSize: 14, color: colors.textPrimary,
  },
  modalBtnStart: {
    backgroundColor: colors.primary,
  },
  modalBtnStartText: {
    fontFamily: typography.bold, fontSize: 14, color: '#fff',
  },
});
