import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  BackHandler,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { WebView } from 'react-native-webview';
import AudioRecorderPlayerClass from 'react-native-audio-recorder-player';
import Svg, { Path, Rect } from 'react-native-svg';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import {
  QuestionAnswer,
  QuestionRenderer,
  QUESTION_TYPE_MAP,
} from '../components/capability/QuestionRenderer';
import { ScreenHeader } from '../components/common/ScreenHeader';
import { submitTestAnswers } from '../features/capability/capabilitySlice';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, radius } from '../theme/spacing';
import { RouteNames } from '../navigation/routeNames';
import { resetToMainTabs } from '../navigation/resetToMainTabs';
import {
  IconHeadphones,
  IconClock,
  IconAlertTriangle,
  IconVideo,
  IconClose as IconCloseEdu,
  IconTimer,
  IconPlayTriangle,
} from '../components/icons/EducationIcons';

// ─── Types ────────────────────────────────────────────────────────────────────

type RouteParams = {
  topicName?: string;
  levelName?: string;
  /** For assigned tests: the user_id from the assigned test record (mirrors web's location.state.userId) */
  assignedUserId?: string;
};

/** Matches web's nowFormatted(): "2024-01-15 10:30:00" */
function nowFormatted(): string {
  return new Date().toISOString().replace('T', ' ').replace(/\..+/, '');
}

const emptyAnswer: QuestionAnswer = {
  choiceid: 0,
  mchoice: [],
  query: '',
  audio_location: null,
  video_location: null,
  file_location: null,
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getQuestionText(question: { question?: string; description?: string } | undefined): string {
  const d = question?.description?.trim();
  const q = question?.question?.trim();
  return d || q || 'No description provided.';
}

function isAnswered(answer: QuestionAnswer | undefined, typeId: number): boolean {
  if (!answer) return false;
  if (typeId === 1 || typeId === 6) return (answer.choiceid ?? 0) !== 0;
  if (typeId === 2) return (answer.mchoice?.length ?? 0) > 0;
  if (typeId === 3) return (answer.query?.trim()?.length ?? 0) > 0;
  if (typeId === 4) return !!answer.audio_location;
  if (typeId === 5) return !!answer.video_location;
  if (typeId === 7) return !!answer.file_location;
  return (answer.query?.trim()?.length ?? 0) > 0;
}

const BADGE_BLUE   = { bg: '#EEF3FF', text: colors.primary }; // Single Choice style
const BADGE_ORANGE = { bg: '#FFF7ED', text: '#C2410C' };       // Free Text style

const TYPE_BADGE: Record<number, { bg: string; text: string }> = {
  1: BADGE_BLUE,    // Single Choice
  2: BADGE_BLUE,    // Multiple Choice
  3: BADGE_BLUE,    // Free Text
  4: BADGE_BLUE,    // Voice
  5: BADGE_BLUE,    // Video
  6: BADGE_BLUE,    // Boolean
  7: BADGE_BLUE,    // File Upload
};

// ─── Question Image with skeleton loader ─────────────────────────────────────

function QuestionImage({ uri }: { uri: string }) {
  const [loaded, setLoaded] = useState(false);
  const shimmer = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmer, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(shimmer, { toValue: 0, duration: 900, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [shimmer]);

  const shimmerOpacity = shimmer.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] });

  return (
    <View style={styles.questionImageWrap}>
      {/* Skeleton shown until image loads */}
      {!loaded && (
        <Animated.View style={[styles.questionImageSkeleton, { opacity: shimmerOpacity }]}>
          <ActivityIndicator color="#C7D4F0" size="small" />
        </Animated.View>
      )}
      <Image
        source={{ uri }}
        style={[styles.questionImage, !loaded && styles.questionImageHidden]}
        resizeMode="cover"
        onLoad={() => setLoaded(true)}
      />
    </View>
  );
}

// ─── Question Audio Player ────────────────────────────────────────────────────

type PlayState = 'idle' | 'playing' | 'paused';

function fmtMs(ms: number) {
  const t = Math.floor(ms / 1000);
  return `${Math.floor(t / 60).toString().padStart(2, '0')}:${(t % 60).toString().padStart(2, '0')}`;
}

function IconPlay({ color = '#fff', size = 16 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M5 3l14 9-14 9V3Z" fill={color} />
    </Svg>
  );
}
function IconPauseQ({ color = '#fff', size = 16 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="6" y="4" width="4" height="16" rx="1" fill={color} />
      <Rect x="14" y="4" width="4" height="16" rx="1" fill={color} />
    </Svg>
  );
}

function QuestionAudioPlayer({ uri }: { uri: string }) {
  const playerRef = useRef<AudioRecorderPlayerClass | null>(null);
  const [playState, setPlayState] = useState<PlayState>('idle');
  const [pos, setPos]     = useState(0);
  const [dur, setDur]     = useState(0);

  useEffect(() => {
    return () => {
      if (playerRef.current) {
        playerRef.current.stopPlayer().catch(() => {});
        playerRef.current.removePlayBackListener();
        playerRef.current = null;
      }
    };
  }, []);

  // Reset player when question changes (uri changes)
  useEffect(() => {
    if (playerRef.current) {
      playerRef.current.stopPlayer().catch(() => {});
      playerRef.current.removePlayBackListener();
      playerRef.current = null;
    }
    setPlayState('idle');
    setPos(0);
    setDur(0);
  }, [uri]);

  const togglePlay = async () => {
    if (playState === 'playing') {
      try { await playerRef.current?.pausePlayer(); } catch {}
      setPlayState('paused');
      return;
    }
    if (playState === 'paused') {
      try { await playerRef.current?.resumePlayer(); } catch {}
      setPlayState('playing');
      return;
    }
    try {
      playerRef.current = new AudioRecorderPlayerClass();
      playerRef.current.addPlayBackListener((e) => {
        setPos(e.currentPosition);
        if (e.duration > 0) setDur(e.duration);
        if (e.currentPosition > 0 && e.currentPosition >= e.duration) {
          playerRef.current?.removePlayBackListener();
          playerRef.current = null;
          setPlayState('idle');
          setPos(0);
        }
      });
      await playerRef.current.startPlayer(uri);
      setPlayState('playing');
    } catch {
      playerRef.current = null;
      setPlayState('idle');
    }
  };

  const progress = dur > 0 ? Math.min(pos / dur, 1) : 0;

  return (
    <View style={styles.qAudioCard}>
      <View style={styles.qAudioLabelRow}>
        <IconHeadphones size={18} color={colors.primary} />
        <Text style={styles.qAudioLabel}>Listen to question audio</Text>
      </View>
      <View style={styles.qAudioRow}>
        <Pressable
          style={({ pressed }) => [
            styles.qAudioPlayBtn,
            playState === 'playing' && styles.qAudioPlayBtnActive,
            pressed && { opacity: 0.8 },
          ]}
          onPress={togglePlay}
        >
          {playState === 'playing'
            ? <IconPauseQ color="#fff" size={15} />
            : <IconPlay   color="#fff" size={15} />}
        </Pressable>
        <View style={styles.qAudioProgress}>
          <View style={styles.qAudioBg}>
            <View style={[styles.qAudioFill, { width: `${progress * 100}%` as unknown as number }]} />
          </View>
          <View style={styles.qAudioTimers}>
            <Text style={styles.qAudioTime}>{fmtMs(pos)}</Text>
            <Text style={styles.qAudioTime}>{fmtMs(dur)}</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

// ─── Timeout Modal ────────────────────────────────────────────────────────────

function TimeoutModal({
  visible,
  onContinue,
  onSubmit,
}: {
  visible: boolean;
  onContinue: () => void;
  onSubmit: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent>
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <View style={styles.modalIconWrap}>
            <IconClock size={36} color={colors.primary} />
          </View>
          <Text style={styles.modalTitle}>Time's Up!</Text>
          <Text style={styles.modalBody}>
            Your allocated 20 minutes have elapsed.{'\n'}
            You can still continue and submit the test.
          </Text>
          <View style={styles.modalDivider} />
          <Pressable
            style={({ pressed }) => [styles.modalBtnPrimary, pressed && { opacity: 0.85 }]}
            onPress={onContinue}
          >
            <Text style={styles.modalBtnPrimaryText}>Continue Test</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.modalBtnSecondary, pressed && { opacity: 0.7 }]}
            onPress={onSubmit}
          >
            <Text style={styles.modalBtnSecondaryText}>Submit Now</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

// ─── Exit Confirmation Modal ──────────────────────────────────────────────────

function ExitModal({
  visible,
  onStay,
  onExit,
}: {
  visible: boolean;
  onStay: () => void;
  onExit: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent>
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <View style={[styles.modalIconWrap, { backgroundColor: '#FEF9EC' }]}>
            <IconAlertTriangle size={36} color={colors.error} />
          </View>
          <Text style={styles.modalTitle}>Exit Test?</Text>
          <Text style={styles.modalBody}>
            Your progress will not be saved.{'\n'}
            Are you sure you want to leave?
          </Text>
          <View style={styles.modalDivider} />
          <Pressable
            style={({ pressed }) => [styles.modalBtnPrimary, pressed && { opacity: 0.85 }]}
            onPress={onStay}
          >
            <Text style={styles.modalBtnPrimaryText}>Continue Test</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.modalBtnSecondary, pressed && { opacity: 0.7 }]}
            onPress={onExit}
          >
            <Text style={[styles.modalBtnSecondaryText, { color: '#EF4444' }]}>
              Yes, Exit
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

// ─── Question Video Attachment ────────────────────────────────────────────────

function QuestionVideoAttachment({ uri }: { uri: string }) {
  const [modalVisible, setModalVisible] = useState(false);

  const videoHtml = `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; background: #000; }
  html, body { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; }
  video { width: 100%; max-height: 100vh; outline: none; }
</style>
</head>
<body>
  <video controls autoplay controlsList="nodownload" src="${uri}">
    Your browser does not support the video tag.
  </video>
</body>
</html>`;

  return (
    <>
      {/* Video player modal — glass overlay */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.videoModalOverlay}>
          {/* Glass card */}
          <View style={styles.videoModalCard}>
            {/* Floating title + close row */}
            <View style={styles.videoModalBar}>
              <View style={styles.videoModalTitleRow}>
                <IconVideo size={20} color="#FFFFFF" />
                <Text style={styles.videoModalTitle}>Question Video</Text>
              </View>
              <Pressable
                style={({ pressed }) => [styles.videoModalClose, pressed && { opacity: 0.7 }]}
                onPress={() => setModalVisible(false)}
                hitSlop={12}
              >
                <IconCloseEdu size={22} color="#FFFFFF" />
              </Pressable>
            </View>
            {/* Video */}
            <View style={styles.videoModalPlayer}>
              <WebView
                style={styles.videoModalWebView}
                source={{ html: videoHtml }}
                allowsInlineMediaPlayback
                mediaPlaybackRequiresUserAction={false}
                allowsFullscreenVideo
                javaScriptEnabled
                originWhitelist={['*']}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Inline card */}
      <View style={styles.qVideoCard}>
        <View style={styles.qVideoLeft}>
          <View style={styles.qVideoIconWrap}>
            <IconPlayTriangle size={14} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.qVideoLabel}>Question video attached</Text>
            <Text style={styles.qVideoSub}>Tap to watch before answering</Text>
          </View>
        </View>
        <Pressable
          style={({ pressed }) => [styles.qVideoBtn, pressed && { opacity: 0.8 }]}
          onPress={() => setModalVisible(true)}
        >
          <Text style={styles.qVideoBtnText}>Watch</Text>
        </Pressable>
      </View>
    </>
  );
}

// ─── TestScreen ───────────────────────────────────────────────────────────────

export function TestScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { topicName = 'Assessment', levelName = '', assignedUserId } = (route.params ?? {}) as RouteParams;

  const dispatch = useAppDispatch();
  const { questions, testId, loading } = useAppSelector((s) => s.capability);

  // Mirrors web's resolveUserId(): for assigned tests use assignedUserId first,
  // then fall back through all possible field names on capabilityUser.
  const capabilityUser = useAppSelector((s) => s.auth.capabilityUser);
  const ibridgeUser = useAppSelector((s) => s.auth.user);
  const userId: string =
    assignedUserId ||
    (capabilityUser as Record<string, unknown> | null)?.userid as string | undefined ||
    (capabilityUser as Record<string, unknown> | null)?.userId as string | undefined ||
    (capabilityUser as Record<string, unknown> | null)?._id as string | undefined ||
    ibridgeUser?._id ||
    '';

  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, QuestionAnswer>>({});
  const [submitting, setSubmitting] = useState(false);
  const [showExitModal, setShowExitModal] = useState(false);

  // ── 20-minute timer (mirrors web CustomTimer) ────────────────────────────
  const TEST_LIMIT_SECS = 1200; // 20 minutes
  const [timeElapsed, setTimeElapsed] = useState(0);
  const [timeExpired, setTimeExpired] = useState(false);
  const [showTimeoutModal, setShowTimeoutModal] = useState(false);
  const timerIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    timerIntervalRef.current = setInterval(() => {
      setTimeElapsed((prev) => prev + 1);
    }, 1000);
    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    };
  }, []);

  useEffect(() => {
    if (timeElapsed === TEST_LIMIT_SECS) {
      setTimeExpired(true);
      setShowTimeoutModal(true);
    }
  }, [timeElapsed]);

  // Intercept Android hardware back button
  const handleBackRequest = useCallback(() => {
    setShowExitModal(true);
    return true; // prevent default back navigation
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', handleBackRequest);
    return () => sub.remove();
  }, [handleBackRequest]);

  const confirmExit = () => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    setShowExitModal(false);
    resetToMainTabs(navigation, RouteNames.Results);
  };

  const scrollRef = useRef<ScrollView>(null);

  const question = questions[index];
  const currentValue = answers[question?.id] ?? emptyAnswer;
  const total = questions.length;
  const typeName = question ? (QUESTION_TYPE_MAP[question?.questiontype_id ?? 0] ?? 'Unknown') : '';
  const typeBadge = question
    ? (TYPE_BADGE[question?.questiontype_id ?? 0] ?? { bg: '#F3F4F6', text: '#374151' })
    : { bg: '#F3F4F6', text: '#374151' };

  const answeredCount = useMemo(
    () =>
      questions.filter((q) =>
        isAnswered(answers[q?.id] ?? emptyAnswer, q?.questiontype_id ?? 0),
      ).length,
    [questions, answers],
  );

  const readyPayload = useMemo(() => {
    const submitTime = nowFormatted();
    return questions.map((q) => {
      const answer = answers[q?.id] ?? emptyAnswer;
      return {
        userid: userId,
        questionId: q?.id ?? 0,
        choiceid: answer?.choiceid ?? 0,
        testid: testId ?? '',
        itime: submitTime,
        utime: submitTime,
        total,
        mchoice: answer?.mchoice ?? [],
        questionTypeId: q?.questiontype_id ?? 0,
        query: answer?.query ?? '',
        audio_location: answer?.audio_location ?? null,
        video_location: answer?.video_location ?? null,
        file_location: answer?.file_location ?? null,
        startTime: submitTime,
        endTime: submitTime,
        expiredTime: timeExpired,
      };
    });
  }, [answers, questions, testId, total, userId, timeExpired]);

  const scrollToTop = () =>
    scrollRef.current?.scrollTo({ y: 0, animated: true });

  const goToIndex = (next: number) => {
    setIndex(next);
    scrollToTop();
  };

  const submitTest = async () => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }

    // Debug — visible in Metro / Flipper logs
    console.warn('[TestScreen] submit userId:', userId, '| testId:', testId, '| questions:', questions.length);
    if (!userId) {
      Alert.alert('Session Error', 'Capability user ID is missing. Please sign out and sign in again.');
      return;
    }
    if (!testId) {
      Alert.alert('Session Error', 'Test ID is missing. Please restart the test.');
      return;
    }

    setSubmitting(true);
    const result = await dispatch(submitTestAnswers(readyPayload));
    setSubmitting(false);

    if (submitTestAnswers.fulfilled.match(result)) {
      console.warn('[TestScreen] submit: navigating to TestResult');
      navigation.replace(RouteNames.TestResult, {
        questions,
        answers,
        testId,
        topicName,
        levelName,
        resultUserId: userId,
      });
    } else {
      const errMsg = (result.payload as string) || 'Failed to submit test answers. Please try again.';
      console.warn('[TestScreen] submit error:', errMsg);
      Alert.alert('Submission Failed', errMsg, [{ text: 'Retry', onPress: submitTest }, { text: 'Cancel' }]);
    }
  };

  const handleNext = async () => {
    if (index < total - 1) {
      goToIndex(index + 1);
      return;
    }
    await submitTest();
  };

  const handleSkip = () => {
    if (index < total - 1) {
      goToIndex(index + 1);
    } else {
      handleNext();
    }
  };

  const headerTitle = topicName;
  const headerSubtitle = levelName
    ? `${levelName}  ·  ${answeredCount}/${total} answered`
    : `${answeredCount}/${total} answered`;

  if (!question) {
    return (
      <View style={styles.screen}>
        <ScreenHeader title={headerTitle} subtitle={headerSubtitle} />
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyTitle}>No Questions</Text>
          <Text style={styles.emptySub}>
            There are no questions available for this test.
          </Text>
          <Pressable style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Text style={styles.backBtnText}>Go Back</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // Timer display helpers
  const timerMins = Math.floor(timeElapsed / 60).toString().padStart(2, '0');
  const timerSecs = (timeElapsed % 60).toString().padStart(2, '0');
  const timerDisplay = `${timerMins}:${timerSecs}`;
  const timerWarning = timeElapsed >= 1080; // last 2 mins — yellow
  const timerDanger  = timeExpired;          // past 20 min — red

  const timerPill = (
    <View style={[
      styles.timerPill,
      timerWarning && !timerDanger && styles.timerPillWarning,
      timerDanger && styles.timerPillDanger,
    ]}>
      <View style={styles.timerPillInner}>
        {timerDanger ? (
          <IconClock size={16} color={colors.error} />
        ) : (
          <IconTimer size={16} color={timerWarning ? '#CA8A04' : colors.textSecondary} />
        )}
        <Text style={[
          styles.timerPillText,
          timerWarning && !timerDanger && styles.timerPillTextWarning,
          timerDanger && styles.timerPillTextDanger,
        ]}>
          {timerDisplay}
        </Text>
      </View>
    </View>
  );

  return (
    <View style={styles.screen}>
      {/* ── Timeout modal ── */}
      <TimeoutModal
        visible={showTimeoutModal}
        onContinue={() => setShowTimeoutModal(false)}
        onSubmit={() => { setShowTimeoutModal(false); submitTest(); }}
      />

      {/* ── Exit confirmation modal ── */}
      <ExitModal
        visible={showExitModal}
        onStay={() => setShowExitModal(false)}
        onExit={confirmExit}
      />

      {/* ── Back header with timer pill in trailing slot ── */}
      <ScreenHeader
        title={headerTitle}
        subtitle={headerSubtitle}
        trailing={timerPill}
        onBack={() => setShowExitModal(true)}
      />

      {/* ── Dot indicators ── */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.dotsScroll}
        contentContainerStyle={styles.dotsContent}
      >
        {questions.map((q, i) => {
          const done = isAnswered(answers[q?.id] ?? emptyAnswer, q?.questiontype_id ?? 0);
          return (
            <Pressable
              key={q.id}
              onPress={() => goToIndex(i)}
              style={[
                styles.dot,
                i === index && styles.dotActive,
                done && i !== index && styles.dotDone,
              ]}
            />
          );
        })}
      </ScrollView>

      {/* ── Main Scroll ── */}
      <ScrollView
        ref={scrollRef}
        style={styles.fill}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Question number + type badge */}
        <View style={styles.qMeta}>
          <Text style={styles.qNumber}>Question {index + 1} / {total}</Text>
          <View style={[styles.typeBadge, { backgroundColor: typeBadge.bg }]}>
            <Text style={[styles.typeBadgeText, { color: typeBadge.text }]}>
              {typeName}
            </Text>
          </View>
        </View>

        {/* Question description — always first */}
        <View style={styles.questionCard}>
          <Text style={styles.qText}>{getQuestionText(question)}</Text>
        </View>

        {/* Question image — below description */}
        {!!question?.image_location && (
          <QuestionImage uri={question.image_location} />
        )}

        {/* Question audio — inline player, below description */}
        {!!question?.audio_location && (
          <QuestionAudioPlayer uri={question.audio_location} />
        )}

        {/* Question video — tap to open in device player */}
        {!!question?.video_location && (
          <QuestionVideoAttachment uri={question.video_location} />
        )}

        {/* Answer section */}
        <Text style={styles.answerLabel}>Your Answer</Text>
        <QuestionRenderer
          question={question}
          value={currentValue}
          onChange={(v) =>
            setAnswers((prev) => ({ ...prev, [question?.id ?? 0]: v }))
          }
        />

        {/* Navigation buttons */}
        <View style={styles.navRow}>
          <Pressable
            style={({ pressed }) => [
              styles.navBtn,
              styles.navBtnSkip,
              isAnswered(currentValue, question?.questiontype_id ?? 0) && styles.navBtnSkipDisabled,
              pressed && { opacity: 0.7 },
            ]}
            onPress={handleSkip}
            disabled={submitting || loading || isAnswered(currentValue, question?.questiontype_id ?? 0)}
          >
            <Text style={[
              styles.navBtnSkipText,
              isAnswered(currentValue, question?.questiontype_id ?? 0) && styles.navBtnSkipTextDisabled,
            ]}>
              {index < total - 1 ? 'Skip' : 'Skip & Submit'}
            </Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.navBtn,
              styles.navBtnNext,
              !isAnswered(currentValue, question?.questiontype_id ?? 0) && styles.navBtnNextDisabled,
              pressed && { opacity: 0.85 },
            ]}
            onPress={handleNext}
            disabled={submitting || loading || !isAnswered(currentValue, question?.questiontype_id ?? 0)}
          >
            {submitting || loading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={styles.navBtnNextText}>
                {index < total - 1 ? 'Next →' : 'Submit Test'}
              </Text>
            )}
          </Pressable>
        </View>

        {index > 0 && (
          <Pressable
            style={({ pressed }) => [styles.prevLink, pressed && { opacity: 0.6 }]}
            onPress={() => goToIndex(index - 1)}
          >
            <Text style={styles.prevLinkText}>← Previous question</Text>
          </Pressable>
        )}
      </ScrollView>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F5F7FC',
  },
  fill: { flex: 1 },

  // Dots
  dotsScroll: {
    maxHeight: 32,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#F0F2F8',
  },
  dotsContent: {
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    paddingVertical: 10,
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#E5E7EB',
  },
  dotActive: {
    width: 22,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  dotDone: {
    backgroundColor: '#86EFAC',
  },

  // Scroll content
  scroll: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: 32,
    gap: 14,
  },

  // Question meta row
  qMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  qNumber: {
    fontSize: 12,
    fontFamily: typography.semiBold,
    color: '#6B7280',
  },
  typeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  typeBadgeText: {
    fontSize: 11,
    fontFamily: typography.bold,
    letterSpacing: 0.3,
  },

  // Question image
  questionImageWrap: {
    width: '100%',
    height: 160,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  questionImage: {
    width: '100%',
    height: 160,
    borderRadius: radius.lg,
  },
  questionImageHidden: {
    opacity: 0,
    position: 'absolute',
  },
  questionImageSkeleton: {
    width: '100%',
    height: 160,
    borderRadius: radius.lg,
    backgroundColor: '#E8EEFA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Question audio player
  qAudioCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: '#BFDBFE',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  qAudioLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  qAudioLabel: {
    flex: 1,
    fontSize: 12,
    fontFamily: typography.semiBold,
    color: colors.primary,
  },
  qAudioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  qAudioPlayBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  qAudioPlayBtnActive: {
    backgroundColor: '#1D4ED8',
  },
  qAudioProgress: {
    flex: 1,
    gap: 4,
  },
  qAudioBg: {
    height: 4,
    borderRadius: 2,
    backgroundColor: '#DBEAFE',
    overflow: 'hidden',
  },
  qAudioFill: {
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.primary,
  },
  qAudioTimers: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  qAudioTime: {
    fontSize: 10,
    fontFamily: typography.regular,
    color: '#6B7280',
  },

  // Question video attachment card
  qVideoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: '#BFDBFE',
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  qVideoLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  qVideoIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  qVideoLabel: {
    fontSize: 12,
    fontFamily: typography.semiBold,
    color: colors.primary,
  },
  qVideoSub: {
    fontSize: 11,
    fontFamily: typography.regular,
    color: '#6B7280',
    marginTop: 2,
  },
  qVideoBtn: {
    backgroundColor: colors.primary,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 7,
    flexShrink: 0,
  },
  qVideoBtnText: {
    fontSize: 12,
    fontFamily: typography.bold,
    color: '#fff',
  },
  videoModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  videoModalCard: {
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    overflow: 'hidden',
  },
  videoModalBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.12)',
  },
  videoModalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    marginRight: 8,
  },
  videoModalTitle: {
    fontSize: 14,
    fontFamily: typography.semiBold,
    color: '#fff',
  },
  videoModalClose: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoModalCloseTxt: {
    color: '#fff',
    fontSize: 13,
    fontFamily: typography.bold,
  },
  videoModalPlayer: {
    height: 240,
  },
  videoModalWebView: {
    flex: 1,
    backgroundColor: '#000',
  },

  mediaBanner: {
    backgroundColor: '#FFF7ED',
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#FED7AA',
  },
  mediaBannerText: {
    fontSize: 12,
    fontFamily: typography.regular,
    color: '#C2410C',
  },

  // Question card
  questionCard: {
    backgroundColor: '#fff',
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  qText: {
    fontSize: 15,
    fontFamily: typography.semiBold,
    color: colors.textPrimary,
    lineHeight: 23,
  },

  // Answer label
  answerLabel: {
    fontSize: 11,
    fontFamily: typography.bold,
    color: '#9CA3AF',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: -4,
  },

  // Navigation row
  navRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  navBtn: {
    paddingVertical: 14,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
  },
  navBtnSkip: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
  },
  navBtnSkipDisabled: {
    backgroundColor: '#F9FAFB',
    borderColor: '#F3F4F6',
  },
  navBtnSkipText: {
    fontSize: 14,
    fontFamily: typography.semiBold,
    color: '#6B7280',
  },
  navBtnSkipTextDisabled: {
    color: '#D1D5DB',
  },
  navBtnNext: {
    flex: 2,
    backgroundColor: colors.primary,
    shadowColor: colors.primary,
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  navBtnNextDisabled: {
    backgroundColor: '#CBD5E1',
    shadowOpacity: 0,
    elevation: 0,
  },
  navBtnNextText: {
    fontSize: 15,
    fontFamily: typography.bold,
    color: '#fff',
  },

  // Previous link
  prevLink: {
    alignSelf: 'center',
    paddingVertical: 4,
  },
  prevLinkText: {
    fontSize: 13,
    fontFamily: typography.regular,
    color: '#9CA3AF',
    textDecorationLine: 'underline',
  },

  // Empty state
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: 12,
  },
  emptyTitle: {
    fontSize: 20,
    fontFamily: typography.bold,
    color: colors.textPrimary,
  },
  emptySub: {
    fontSize: 14,
    fontFamily: typography.regular,
    color: '#6B7280',
    textAlign: 'center',
  },
  backBtn: {
    marginTop: 8,
    paddingVertical: 12,
    paddingHorizontal: 28,
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
  },
  backBtnText: {
    color: '#fff',
    fontSize: 15,
    fontFamily: typography.semiBold,
  },

  // Timer pill (lives in ScreenHeader trailing slot)
  timerPill: {
    backgroundColor: '#EEF3FF',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: '#D1E0FF',
  },
  timerPillWarning: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  timerPillDanger: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  timerPillInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  timerPillText: {
    fontSize: 12,
    fontFamily: typography.bold,
    color: colors.primary,
  },
  timerPillTextWarning: {
    color: '#B45309',
  },
  timerPillTextDanger: {
    color: '#DC2626',
  },

  // Timeout modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 28,
    width: '100%',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 10,
  },
  modalIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  modalTitle: {
    fontSize: 20,
    fontFamily: typography.bold,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  modalBody: {
    fontSize: 14,
    fontFamily: typography.regular,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 22,
  },
  modalDivider: {
    height: 1,
    backgroundColor: '#F3F4F6',
    alignSelf: 'stretch',
    marginVertical: 4,
  },
  modalBtnPrimary: {
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    paddingVertical: 14,
    alignSelf: 'stretch',
    alignItems: 'center',
  },
  modalBtnPrimaryText: {
    color: '#fff',
    fontSize: 15,
    fontFamily: typography.bold,
  },
  modalBtnSecondary: {
    paddingVertical: 10,
    alignSelf: 'stretch',
    alignItems: 'center',
  },
  modalBtnSecondaryText: {
    fontSize: 14,
    fontFamily: typography.semiBold,
    color: '#9CA3AF',
    textDecorationLine: 'underline',
  },
});
