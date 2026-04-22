import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useCameraPermission, useMicrophonePermission } from 'react-native-vision-camera';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { fetchQuestionSets, setSelectInterviewName } from '../features/interview/interviewSlice';
import type { InterviewQuestionSet } from '../features/interview/interviewSlice';
import { parseAssessmentStructure } from '../features/interview/assessmentStructure';
import { Screen } from '../components/common/Ui';
import { RouteNames } from '../navigation/routeNames';
import { colors, typography } from '../theme';
import { spacing } from '../theme/spacing';
import {
  TOPIC_FALLBACK_ICONS,
  IconMicrophone,
  IconAlertTriangle,
  IconCheck,
  IconChevronRight,
} from '../components/icons/EducationIcons';

const SESSION_COLORS = [
  { bg: '#EFF6FF', accent: '#1D4ED8' },
  { bg: '#F0FDF4', accent: '#15803D' },
  { bg: '#FFF7ED', accent: '#C2410C' },
  { bg: '#FDF4FF', accent: '#7E22CE' },
  { bg: '#FFF1F2', accent: '#BE123C' },
];

const beginnerInstructions = [
  'Speak clearly and explain your thought process in simple terms.',
  'You will be evaluated for clarity, communication, and problem-solving basics.',
  "You're in control — start or stop recording anytime.",
  'Not happy with the take? Record again as many times as you want.',
  "If a question doesn't feel right, just skip it.",
  'You get all the controls: Start, Stop, Record Again, Submit, Skip.',
];

const proInstructions = [
  "You're in control — start or stop recording anytime.",
  'Not happy with the take? Record again as many times as you want.',
  "If a question doesn't feel right, just skip it.",
  'You will be evaluated for clarity, communication, and problem-solving basics.',
  'Answer with concise, structured responses — include examples when relevant.',
  'Camera stays on for the whole session.',
  'After each answer, tap Next to move on.',
  'Get ready! Your interview starts after the countdown (Pro mode).',
];

/** Sectioned flow — matches web copy for skill-based assessments. */
const sectionedInstructions = [
  'Complete Listening, then Reading, then Speaking — in that order.',
  'You can replay the listening audio while you answer questions in later sections.',
  'Reading may include passages plus MCQ or written questions.',
  'Speaking uses your microphone; you can skip a question if needed (no points).',
  'Camera and microphone must be allowed before you start.',
];

function SessionCard({
  item,
  index,
  onPress,
}: {
  item: InterviewQuestionSet;
  index: number;
  onPress: () => void;
}) {
  const scaleAnim = React.useRef(new Animated.Value(1)).current;
  const theme = SESSION_COLORS[index % SESSION_COLORS.length];
  const TopicIcon = TOPIC_FALLBACK_ICONS[index % TOPIC_FALLBACK_ICONS.length];
  const hasRemoteLogo = !!(item?.imageUrl && String(item.imageUrl).trim().length > 4);
  const structure = parseAssessmentStructure(item?.assessmentStructure);

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => Animated.spring(scaleAnim, { toValue: 0.98, useNativeDriver: true }).start()}
      onPressOut={() => Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true }).start()}
    >
      <Animated.View style={[styles.sessionCard, { transform: [{ scale: scaleAnim }] }]}>
        <View style={[styles.sessionAccent, { backgroundColor: theme.bg }]}>
          <View style={styles.sessionIconWrap}>
            <TopicIcon size={22} color={theme.accent} />
          </View>
        </View>
        <View style={styles.sessionBody}>
          {hasRemoteLogo ? (
            <Image
              source={{ uri: item.imageUrl }}
              style={styles.sessionLogo}
              resizeMode="contain"
              onError={() => {}}
            />
          ) : (
            <Image
              source={require('../assets/logo/Ibridge360.png')}
              style={styles.sessionLogo}
              resizeMode="contain"
            />
          )}
          <Text style={styles.sessionTitle} numberOfLines={2}>
            {item?.title ?? 'Topic'}
          </Text>
          <View style={styles.sessionMeta}>
            <View style={[styles.sessionTag, styles.sessionTagBlue]}>
              <Text style={[styles.sessionTagText, styles.sessionTagBlueText]}>
                {item?.count ?? 0} questions
              </Text>
            </View>
            {structure === 'sectioned' ? (
              <View style={[styles.sessionTag, { backgroundColor: '#F5F3FF' }]}>
                <Text style={[styles.sessionTagText, { color: '#5B21B6' }]}>Sectioned mode</Text>
              </View>
            ) : (
              <View style={[styles.sessionTag, styles.sessionTagBlue]}>
                <Text style={[styles.sessionTagText, styles.sessionTagBlueText]}>Classic mode</Text>
              </View>
            )}
          </View>
        </View>
        <View style={styles.sessionStartBtn}>
          <Text style={styles.sessionStartText}>Start</Text>
          <IconChevronRight size={14} color={colors.textInverse} />
        </View>
      </Animated.View>
    </Pressable>
  );
}

export function InterviewSimulatorScreen() {
  const navigation = useNavigation<any>();
  const dispatch = useAppDispatch();
  const { questionSets, loading, error } = useAppSelector((s) => s.interview);
  const safeSessions = Array.isArray(questionSets) ? questionSets : [];
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedSet, setSelectedSet] = useState<InterviewQuestionSet | null>(null);
  const [selectedMode, setSelectedMode] = useState<'beginner' | 'pro'>('beginner');
  const { hasPermission: hasCam, requestPermission: reqCam } = useCameraPermission();
  const { hasPermission: hasMic, requestPermission: reqMic } = useMicrophonePermission();
  const [permNote, setPermNote] = useState<string | null>(null);

  const modalAssessment = useMemo(
    () => (selectedSet ? parseAssessmentStructure(selectedSet.assessmentStructure) : 'classic'),
    [selectedSet],
  );

  const [refreshing, setRefreshing] = useState(false);

  const loadInterviewDashboard = useCallback(() => {
    dispatch(fetchQuestionSets());
  }, [dispatch]);

  useFocusEffect(
    useCallback(() => {
      // Defer past the current commit so we never dispatch while another stack screen
      // (e.g. InterviewClassicRunScreen) is still rendering — avoids React cross-render warnings.
      const t = setTimeout(() => {
        loadInterviewDashboard();
      }, 0);
      return () => clearTimeout(t);
    }, [loadInterviewDashboard]),
  );

  const onPullRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await dispatch(fetchQuestionSets()).unwrap();
    } catch {
      /* errors surface via slice error / toast if added */
    } finally {
      setRefreshing(false);
    }
  }, [dispatch]);

  const openSet = (item: InterviewQuestionSet) => {
    setSelectedSet(item);
    dispatch(setSelectInterviewName(item?.title ?? ''));
    setModalOpen(true);
    setPermNote(null);
  };

  const requestPermissions = async () => {
    setPermNote(null);
    const c = await reqCam();
    const m = await reqMic();
    if (!c || !m) setPermNote('Camera or microphone was not granted. Check system settings.');
  };

  const startInterview = () => {
    if (!selectedSet) return;
    const isSectioned = parseAssessmentStructure(selectedSet?.assessmentStructure) === 'sectioned';
    setModalOpen(false);
    if (isSectioned) {
      navigation.navigate(RouteNames.InterviewSectionedRun, {
        setId: selectedSet?.id ?? '',
        interviewName: selectedSet?.title ?? '',
      });
    } else {
      navigation.navigate(RouteNames.InterviewClassicRun, {
        setId: selectedSet?.id ?? '',
        mode: selectedMode,
        interviewName: selectedSet?.title ?? '',
      });
    }
    setSelectedSet(null);
  };

  return (
    <Screen>
      <ScrollView
        showsVerticalScrollIndicator={false}
        style={styles.fill}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onPullRefresh}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
      >
        <View style={styles.hero}>
          <View style={styles.heroLeft}>
            <Text style={styles.heroLabel}>INTERVIEW SIMULATOR</Text>
            <Text style={styles.heroTitle}>Ace your next{'\n'}interview</Text>
            <Text style={styles.heroSub}>
              Choose a topic: Sectioned = listening → reading → speaking. Classic = camera preview + timed recording
              (Beginner or Pro).
            </Text>
          </View>
          <View style={styles.heroIconWrap}>
            <IconMicrophone size={48} color="rgba(255,255,255,0.9)" />
          </View>
        </View>

        <View style={styles.tipsCard}>
          <Text style={styles.tipsTitle}>Before you start</Text>
          <View style={styles.tipsList}>
            {[
              'Allow camera and microphone when prompted',
              'Stable internet — assessments cannot be paused',
              'Sectioned topics: listening → reading → speaking. Classic topics: camera + Beginner or Pro recording.',
              'Completed session reports are in the Results tab.',
            ].map((line) => (
              <View key={line} style={styles.tipRow}>
                <IconCheck size={14} color={colors.successDark} />
                <Text style={styles.tipItem}>{line}</Text>
              </View>
            ))}
          </View>
        </View>

        {loading.questionSets ? (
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
            <Pressable style={styles.retryBtn} onPress={() => dispatch(fetchQuestionSets())}>
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          </View>
        ) : null}

        {!loading.questionSets && safeSessions.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyCardIconWrap}>
              <IconMicrophone size={40} color={colors.textMuted} />
            </View>
            <Text style={styles.emptyCardTitle}>No topics available</Text>
            <Text style={styles.emptyCardSub}>Interview topics will appear here.</Text>
          </View>
        ) : null}
        {safeSessions.map((item, index) => (
          <SessionCard key={item?.id ?? String(index)} item={item} index={index} onPress={() => openSet(item)} />
        ))}
      </ScrollView>

      <Modal visible={modalOpen} animationType="slide" transparent onRequestClose={() => setModalOpen(false)}>
        <View style={styles.modalOverlay}>
          <Pressable style={styles.modalBackdrop} onPress={() => setModalOpen(false)} />
          <View style={styles.modalSheet}>
            <View style={styles.modalTitleRow}>
              <Text style={styles.modalTitle}>Interview instructions</Text>
              <Pressable onPress={() => setModalOpen(false)} hitSlop={12} accessibilityLabel="Close">
                <Text style={styles.modalClose}>×</Text>
              </Pressable>
            </View>
            <View
              style={[
                styles.modalTypePill,
                modalAssessment === 'sectioned' ? styles.modalTypePillSectioned : styles.modalTypePillClassic,
              ]}
            >
              <Text
                style={[
                  styles.modalTypePillText,
                  modalAssessment === 'sectioned'
                    ? styles.modalTypePillTextSectioned
                    : styles.modalTypePillTextClassic,
                ]}
              >
                {modalAssessment === 'sectioned' ? 'Sectioned assessment' : 'Classic interview'}
              </Text>
            </View>
            <Text style={styles.modalTopic} numberOfLines={2}>
              {selectedSet?.title}
            </Text>
            {modalAssessment === 'sectioned' ? (
              <View style={styles.sectionedNote}>
                <Text style={styles.sectionedNoteText}>
                  Listening, reading, then speaking — same structure as on the web. Follow each section in order.
                </Text>
              </View>
            ) : (
              <View style={styles.classicNote}>
                <Text style={styles.classicNoteText}>
                  Classic mode uses a live camera preview, periodic snapshots for review, and recorded answers.
                  Pick Beginner (manual controls) or Pro (countdown then continuous flow).
                </Text>
              </View>
            )}

            <View style={styles.modalWarning}>
              <Text style={styles.modalWarningText}>
                <Text style={styles.modalWarningStrong}>Note: </Text>
                Use a stable internet connection. The test cannot be paused once started.
              </Text>
            </View>

            {modalAssessment !== 'sectioned' ? (
              <View style={styles.modeRow}>
                <Pressable
                  style={[styles.modeChip, selectedMode === 'beginner' && styles.modeChipOn]}
                  onPress={() => setSelectedMode('beginner')}
                >
                  <Text style={[styles.modeChipText, selectedMode === 'beginner' && styles.modeChipTextOn]}>
                    Beginner mode
                  </Text>
                </Pressable>
                <Pressable
                  style={[styles.modeChip, selectedMode === 'pro' && styles.modeChipOn]}
                  onPress={() => setSelectedMode('pro')}
                >
                  <Text style={[styles.modeChipText, selectedMode === 'pro' && styles.modeChipTextOn]}>Pro mode</Text>
                </Pressable>
              </View>
            ) : null}

            <ScrollView style={styles.modalScroll} nestedScrollEnabled>
              {modalAssessment === 'sectioned' ? (
                <>
                  <Text style={styles.modalSectionHeading}>How sectioned mode works</Text>
                  {sectionedInstructions.map((line, idx) => (
                    <View key={`s-${idx}`} style={styles.instrRow}>
                      <Text style={styles.instrBullet}>•</Text>
                      <Text style={styles.instrText}>{line}</Text>
                    </View>
                  ))}
                  <Text style={[styles.modalSectionHeading, styles.modalSectionHeadingSpaced]}>
                    What to expect
                  </Text>
                </>
              ) : null}
              {(selectedMode === 'pro' && modalAssessment !== 'sectioned'
                ? proInstructions
                : beginnerInstructions
              ).map((line, idx) => (
                <View key={idx} style={styles.instrRow}>
                  <Text style={styles.instrBullet}>•</Text>
                  <Text style={styles.instrText}>{line}</Text>
                </View>
              ))}
            </ScrollView>

            <View style={styles.permBox}>
              <Text style={styles.permTitle}>Camera & microphone</Text>
              <Text style={styles.permStatus}>
                Camera: {hasCam ? 'Granted' : 'Not granted'}
                {' · '}
                Mic: {hasMic ? 'Granted' : 'Not granted'}
              </Text>
              <Pressable style={styles.permBtn} onPress={requestPermissions}>
                <Text style={styles.permBtnText}>Allow access</Text>
              </Pressable>
              {permNote ? <Text style={styles.permErr}>{permNote}</Text> : null}
            </View>

            <View style={styles.modalActions}>
              <Pressable style={styles.outlineAction} onPress={() => setModalOpen(false)}>
                <Text style={styles.outlineActionText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.primaryAction, !hasCam || !hasMic ? styles.primaryDisabled : null]}
                onPress={startInterview}
                disabled={!hasCam || !hasMic}
              >
                <Text style={styles.primaryActionText}>
                  {modalAssessment === 'sectioned'
                    ? 'Start sectioned assessment'
                    : 'Start classic interview'}
                </Text>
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
    backgroundColor: '#0F172A',
    borderRadius: 20,
    padding: spacing.lg,
    marginBottom: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
  },
  heroLeft: { flex: 1, marginRight: spacing.sm },
  heroLabel: {
    fontFamily: typography.bold,
    color: 'rgba(255,255,255,0.5)',
    fontSize: 10,
    letterSpacing: 1.4,
    marginBottom: 6,
  },
  heroTitle: {
    fontFamily: typography.extraBold,
    color: colors.textInverse,
    fontSize: 22,
    lineHeight: 28,
    marginBottom: 8,
  },
  heroSub: { fontFamily: typography.regular, color: 'rgba(255,255,255,0.65)', fontSize: 13, lineHeight: 19 },
  heroIconWrap: { width: 56, height: 56, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },

  tipsCard: {
    backgroundColor: '#F0FDF4',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  tipsTitle: { fontFamily: typography.bold, fontSize: 14, color: colors.successDark, marginBottom: 10 },
  tipsList: { gap: 8 },
  tipRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  tipItem: { flex: 1, fontFamily: typography.regular, fontSize: 13, color: colors.success, lineHeight: 18 },

  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginBottom: spacing.md,
  },
  loadingText: { fontFamily: typography.regular, color: colors.textSecondary, fontSize: 14 },

  errorCard: {
    backgroundColor: '#FFEBEE',
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  errorText: { flex: 1, fontFamily: typography.regular, color: colors.error, fontSize: 13 },
  retryBtn: { marginTop: 8, alignSelf: 'flex-start' },
  retryText: { fontFamily: typography.bold, color: colors.error, fontSize: 14 },

  sessionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E4EAF7',
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
    elevation: 2,
  },
  sessionAccent: {
    width: 44,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sessionIconWrap: { alignItems: 'center', justifyContent: 'center' },
  sessionBody: { flex: 1, paddingVertical: 10, paddingHorizontal: 10, paddingRight: 6 },
  sessionLogo: { width: 52, height: 32, marginBottom: 6, borderRadius: 6, backgroundColor: '#F8FAFF' },
  sessionTitle: { fontFamily: typography.bold, fontSize: 14, color: colors.textPrimary, marginBottom: 6, lineHeight: 18 },
  sessionMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  sessionTag: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  /** Same blue pill as classic mode — used for question count on every topic card */
  sessionTagBlue: { backgroundColor: '#EFF6FF' },
  sessionTagBlueText: { color: '#1D4ED8' },
  sessionTagText: { fontFamily: typography.bold, fontSize: 10 },
  sessionStartBtn: {
    marginVertical: 8,
    marginRight: 10,
    marginLeft: 4,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 40,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 3,
  },
  sessionStartText: { fontFamily: typography.bold, color: colors.textInverse, fontSize: 12 },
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
  emptyCardIconWrap: { marginBottom: 10 },
  emptyCardTitle: { fontFamily: typography.bold, fontSize: 15, color: colors.textPrimary, marginBottom: 4 },
  emptyCardSub: { fontFamily: typography.regular, fontSize: 13, color: colors.textMuted, textAlign: 'center' },

  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  modalBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(15,23,42,0.45)' },
  modalSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: 32,
    maxHeight: '88%',
  },
  modalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 4,
  },
  modalTitle: { flex: 1, fontFamily: typography.extraBold, fontSize: 20, color: colors.textPrimary },
  modalClose: {
    fontSize: 28,
    lineHeight: 30,
    color: colors.textMuted,
    fontFamily: typography.regular,
    paddingHorizontal: 4,
  },
  modalTypePill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    marginBottom: 8,
  },
  modalTypePillSectioned: { backgroundColor: '#F5F3FF', borderWidth: 1, borderColor: '#DDD6FE' },
  modalTypePillClassic: { backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE' },
  modalTypePillText: { fontFamily: typography.bold, fontSize: 12 },
  modalTypePillTextSectioned: { color: '#5B21B6' },
  modalTypePillTextClassic: { color: '#1D4ED8' },
  modalTopic: { fontFamily: typography.medium, fontSize: 14, color: colors.textSecondary, marginTop: 4, marginBottom: 10 },
  classicNote: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  classicNoteText: { fontFamily: typography.regular, fontSize: 13, color: colors.textSecondary, lineHeight: 19 },
  modalWarning: {
    backgroundColor: '#FEF9C3',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FDE047',
    marginBottom: 12,
  },
  modalWarningText: { fontFamily: typography.regular, fontSize: 12, color: '#854D0E', lineHeight: 18 },
  modalWarningStrong: { fontFamily: typography.bold },
  modalSectionHeading: {
    fontFamily: typography.bold,
    fontSize: 13,
    color: colors.textPrimary,
    marginBottom: 8,
  },
  modalSectionHeadingSpaced: { marginTop: 12 },
  sectionedNote: {
    backgroundColor: '#F5F3FF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#DDD6FE',
    marginBottom: 12,
  },
  sectionedNoteText: { fontFamily: typography.regular, fontSize: 13, color: '#5B21B6', lineHeight: 19 },
  modeRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  modeChip: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 46,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeChipOn: { backgroundColor: '#0F172A' },
  modeChipText: { fontFamily: typography.semiBold, fontSize: 13, color: colors.textSecondary },
  modeChipTextOn: { color: '#fff' },
  modalScroll: { maxHeight: 260, marginBottom: 12 },
  instrRow: { flexDirection: 'row', gap: 8, marginBottom: 6 },
  instrBullet: { fontFamily: typography.bold, color: colors.primary, width: 14 },
  instrText: { flex: 1, fontFamily: typography.regular, fontSize: 13, color: colors.textPrimary, lineHeight: 19 },
  permBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  permTitle: { fontFamily: typography.bold, fontSize: 13, color: colors.textPrimary, marginBottom: 4 },
  permStatus: { fontFamily: typography.regular, fontSize: 12, color: colors.textSecondary, marginBottom: 8 },
  permBtn: {
    alignSelf: 'stretch',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 46,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#C7D2FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  permBtnText: { fontFamily: typography.semiBold, fontSize: 13, color: colors.primary },
  permErr: { fontFamily: typography.regular, fontSize: 12, color: colors.error, marginTop: 6 },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 8 },
  outlineAction: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingVertical: 16,
    paddingHorizontal: 12,
    minHeight: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineActionText: { fontFamily: typography.semiBold, color: colors.textPrimary },
  primaryAction: {
    flex: 1,
    backgroundColor: colors.primary,
    paddingVertical: 16,
    paddingHorizontal: 12,
    minHeight: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryDisabled: { opacity: 0.45 },
  primaryActionText: { fontFamily: typography.bold, color: '#fff', fontSize: 15 },
});
