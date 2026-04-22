import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Camera, useCameraDevice, useCameraPermission, useMicrophonePermission } from 'react-native-vision-camera';
import AudioRecorderPlayer from 'react-native-audio-recorder-player';
import { useNavigation, useRoute } from '@react-navigation/native';
import { WebView } from 'react-native-webview';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import type { SectionQuestion } from '../features/interview/interviewSlice';
import {
  beginInterviewSession,
  cancelInterviewSession,
  goToNextQuestion,
  resetInterviewRun,
  submitAudioResponse,
  submitSnapshot,
} from '../features/interview/interviewSlice';
import { RouteNames } from '../navigation/routeNames';
import { ScreenHeader } from '../components/common/ScreenHeader';
import { colors, typography } from '../theme';
import { spacing } from '../theme/spacing';

const SNAPSHOT_MS = 5000;
const MAX_SAFE_RECORD_SECONDS = 600;
const LONG_TEXT_COLLAPSE_CHARS = 380;

const audioRecorder = new AudioRecorderPlayer();

type RouteParams = { setId: string; mode: 'beginner' | 'pro'; interviewName?: string };

export function InterviewClassicRunScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { setId = '', mode: modeParam, interviewName = 'Interview' } = (route.params ?? {}) as RouteParams;
  const mode = modeParam === 'beginner' ? 'beginner' : 'pro';

  const dispatch = useAppDispatch();
  const { interviewQuestions, currentQuestionIndex, interviewSessionId, selectInterviewName } = useAppSelector(
    (s) => s.interview,
  );

  const cameraRef = useRef<Camera>(null);
  const device = useCameraDevice('front');
  const { hasPermission: hasCam, requestPermission: reqCam } = useCameraPermission();
  const { hasPermission: hasMic, requestPermission: reqMic } = useMicrophonePermission();

  const [phase, setPhase] = useState<'prestart' | 'loading' | 'active' | 'finished'>(
    mode === 'beginner' ? 'loading' : 'prestart',
  );
  const [prestartLeft, setPrestartLeft] = useState(10);
  const [isRecording, setIsRecording] = useState(false);
  const [isSubmittingAudio, setIsSubmittingAudio] = useState(false);
  const [submittedMap, setSubmittedMap] = useState<Record<number, boolean>>({});
  const [recordSecondsLeft, setRecordSecondsLeft] = useState(0);
  const [startError, setStartError] = useState<string | null>(null);
  const [exitOpen, setExitOpen] = useState(false);
  const [readingExpanded, setReadingExpanded] = useState(false);
  const [questionExpanded, setQuestionExpanded] = useState(false);

  const sessionIdRef = useRef<string | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const hasAnySubmissionRef = useRef(false);
  const snapshotTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mountedRef = useRef(true);
  const hasStartedFirstProRecordingRef = useRef(false);
  const interviewBootRef = useRef(false);

  useEffect(() => {
    interviewBootRef.current = false;
  }, [setId]);

  const totalQuestions = interviewQuestions?.length || 0;
  const isLastQuestion = currentQuestionIndex >= Math.max(0, totalQuestions - 1);
  const currentQuestion = interviewQuestions?.[currentQuestionIndex] || null;

  const classicListenSrc = useMemo(() => {
    const u = String((currentQuestion as SectionQuestion | null)?.passageAudioUrl ?? '').trim();
    return u ? u.replace(/"/g, '').replace(/</g, '') : '';
  }, [currentQuestion]);

  const classicListenHtml = useMemo(
    () =>
      classicListenSrc
        ? `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1" /></head><body style="margin:0;background:#fff"><audio controls playsinline style="width:100%" src="${classicListenSrc}"></audio></body></html>`
        : null,
    [classicListenSrc],
  );

  const classicPassageText = useMemo(
    () => String((currentQuestion as SectionQuestion | null)?.passageText ?? '').trim(),
    [currentQuestion],
  );

  const classicReadingIsLong = classicPassageText.length > LONG_TEXT_COLLAPSE_CHARS;
  const classicReadingDisplay =
    classicReadingIsLong && !readingExpanded
      ? `${classicPassageText.slice(0, LONG_TEXT_COLLAPSE_CHARS).trim()}…`
      : classicPassageText;

  const classicQuestionPrompt = String(currentQuestion?.question ?? '').trim();
  const classicQuestionIsLong = classicQuestionPrompt.length > LONG_TEXT_COLLAPSE_CHARS;
  const classicQuestionDisplay =
    classicQuestionIsLong && !questionExpanded
      ? `${classicQuestionPrompt.slice(0, LONG_TEXT_COLLAPSE_CHARS).trim()}…`
      : classicQuestionPrompt;

  useEffect(() => {
    setReadingExpanded(false);
    setQuestionExpanded(false);
  }, [currentQuestionIndex, (currentQuestion as SectionQuestion | null)?.questionId]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    });
    return () => cancelAnimationFrame(id);
  }, [currentQuestionIndex, (currentQuestion as SectionQuestion | null)?.questionId]);

  const cancelSessionIfEmpty = () => {
    const sid = sessionIdRef.current;
    if (!sid || hasAnySubmissionRef.current) return;
    dispatch(cancelInterviewSession(sid)).catch(() => {});
  };

  const stopTimers = () => {
    if (snapshotTimerRef.current) clearInterval(snapshotTimerRef.current);
    if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
    if (countdownRef.current) clearInterval(countdownRef.current);
    snapshotTimerRef.current = null;
    recordingTimerRef.current = null;
    countdownRef.current = null;
  };

  const questionsRef = useRef(interviewQuestions);
  questionsRef.current = interviewQuestions;
  const indexRef = useRef(currentQuestionIndex);
  indexRef.current = currentQuestionIndex;

  const stopAudioRecording = async (): Promise<string | null> => {
    try {
      const path = await audioRecorder.stopRecorder();
      audioRecorder.removeRecordBackListener();
      setIsRecording(false);
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
      setRecordSecondsLeft(0);
      return path || null;
    } catch {
      setIsRecording(false);
      return null;
    }
  };

  const cleanupAll = useCallback(async () => {
    stopTimers();
    try {
      await audioRecorder.stopRecorder();
    } catch {
      /* noop */
    }
    try {
      audioRecorder.removeRecordBackListener();
    } catch {
      /* noop */
    }
    setIsRecording(false);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const t = setTimeout(() => {
      dispatch(resetInterviewRun());
    }, 0);
    return () => {
      clearTimeout(t);
      mountedRef.current = false;
      cancelSessionIfEmpty();
      cleanupAll();
    };
  }, [dispatch, cleanupAll]);

  useEffect(() => {
    if (!hasCam) reqCam();
    if (!hasMic) reqMic();
  }, [hasCam, hasMic, reqCam, reqMic]);

  const startSnapshots = (sid: string) => {
    if (snapshotTimerRef.current) clearInterval(snapshotTimerRef.current);
    snapshotTimerRef.current = setInterval(async () => {
      try {
        if (!cameraRef.current) return;
        const photo = await cameraRef.current.takePhoto({ flash: 'off' });
        const path = photo.path.startsWith('file://') ? photo.path : `file://${photo.path}`;
        await dispatch(submitSnapshot({ sessionId: sid, fileUri: path })).unwrap();
      } catch {
        /* ignore */
      }
    }, SNAPSHOT_MS);
  };

  const startInterview = useCallback(async () => {
    if (!setId) {
      setStartError('No interview set specified.');
      return;
    }
    setPhase('loading');
    setStartError(null);
    try {
      if (!hasCam || !hasMic) {
        await reqCam();
        await reqMic();
      }
      const payload = await dispatch(beginInterviewSession(setId)).unwrap();
      const sid = payload.sessionId;
      sessionIdRef.current = sid;
      setPhase('active');
      startSnapshots(sid);
    } catch {
      setStartError('Permissions denied or session failed.');
      setPhase(mode === 'beginner' ? 'loading' : 'prestart');
    }
  }, [dispatch, setId, hasCam, hasMic, reqCam, reqMic, mode]);

  const startInterviewRef = useRef(startInterview);
  startInterviewRef.current = startInterview;

  useEffect(() => {
    if (!setId || interviewBootRef.current) return;
    interviewBootRef.current = true;
    if (mode === 'beginner') {
      startInterviewRef.current();
    } else {
      setPrestartLeft(10);
      if (countdownRef.current) clearInterval(countdownRef.current);
      countdownRef.current = setInterval(() => {
        setPrestartLeft((p) => {
          if (p <= 1) {
            if (countdownRef.current) clearInterval(countdownRef.current);
            countdownRef.current = null;
            startInterviewRef.current();
            return 0;
          }
          return p - 1;
        });
      }, 1000);
    }
    return () => {
      if (countdownRef.current) clearInterval(countdownRef.current);
    };
  }, [setId, mode]);

  const startAudioRecording = async (autoStopSeconds: number) => {
    if (isRecording) return;
    try {
      await audioRecorder.startRecorder();
      setIsRecording(true);
      if (autoStopSeconds > 0) {
        setRecordSecondsLeft(autoStopSeconds);
        if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = setInterval(() => {
          setRecordSecondsLeft((prev) => {
            if (prev <= 1) {
              if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
              recordingTimerRef.current = null;
              (async () => {
                const path = await stopAudioRecording();
                const idx = indexRef.current;
                const q = questionsRef.current[idx];
                if (path && mountedRef.current && sessionIdRef.current && q?.questionId) {
                  setIsSubmittingAudio(true);
                  try {
                    await dispatch(
                      submitAudioResponse({
                        sessionId: sessionIdRef.current,
                        questionId: q.questionId,
                        fileUri: path,
                      }),
                    ).unwrap();
                    hasAnySubmissionRef.current = true;
                    setSubmittedMap((m) => ({ ...m, [idx]: true }));
                  } catch (e) {
                    Alert.alert('Upload failed', String(e));
                  } finally {
                    setIsSubmittingAudio(false);
                  }
                }
              })();
              return 0;
            }
            return prev - 1;
          });
        }, 1000);
      }
    } catch (e) {
      Alert.alert('Recorder', String(e));
    }
  };

  useEffect(() => {
    if (mode === 'pro' && phase === 'active' && !hasStartedFirstProRecordingRef.current && interviewQuestions.length > 0) {
      hasStartedFirstProRecordingRef.current = true;
      startAudioRecording(0);
    }
  }, [mode, phase, interviewQuestions.length]);

  useEffect(() => {
    if (phase !== 'active' || mode !== 'pro') return;
    if (currentQuestionIndex === 0) return;
    let cancelled = false;
    (async () => {
      await stopAudioRecording();
      if (!cancelled) await startAudioRecording(0);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentQuestionIndex, phase, mode]);

  const uploadAudioPath = async (filePath: string | null) => {
    if (!filePath || !interviewSessionId || !currentQuestion?.questionId) return;
    setIsSubmittingAudio(true);
    try {
      await dispatch(
        submitAudioResponse({
          sessionId: interviewSessionId,
          questionId: currentQuestion.questionId,
          fileUri: filePath,
        }),
      ).unwrap();
      hasAnySubmissionRef.current = true;
      setSubmittedMap((prev) => ({ ...prev, [currentQuestionIndex]: true }));
    } catch (e) {
      Alert.alert('Upload failed', String(e));
    } finally {
      setIsSubmittingAudio(false);
    }
  };

  const goReport = () => {
    const sid = interviewSessionId || sessionIdRef.current;
    if (!sid) return;
    navigation.replace(RouteNames.InterviewSessionReport, {
      sessionId: sid,
      interviewName: interviewName || selectInterviewName || 'Interview',
    });
  };

  const finishAndOpenReport = () => {
    setPhase('finished');
    void cleanupAll();
    setTimeout(() => goReport(), 0);
  };

  const continueToNext = () => {
    if (isLastQuestion) {
      finishAndOpenReport();
    } else {
      dispatch(goToNextQuestion());
    }
  };

  const skipCurrentQuestion = () => {
    if (isLastQuestion) {
      finishAndOpenReport();
    } else {
      dispatch(goToNextQuestion());
    }
  };

  const onProNext = async () => {
    if (isRecording) {
      const path = await stopAudioRecording();
      await uploadAudioPath(path);
      if (isLastQuestion) {
        setPhase('finished');
        await cleanupAll();
        setTimeout(() => goReport(), 0);
      } else {
        dispatch(goToNextQuestion());
      }
    }
  };

  const onBeginnerStop = async () => {
    const path = await stopAudioRecording();
    await uploadAudioPath(path);
  };

  if (!hasCam || !hasMic) {
    return (
      <View style={styles.centered}>
        <Text style={styles.title}>Camera & microphone</Text>
        <Text style={styles.muted}>Required for this interview.</Text>
        <Pressable style={styles.primaryBtn} onPress={() => { reqCam(); reqMic(); }}>
          <Text style={styles.primaryBtnText}>Grant permissions</Text>
        </Pressable>
      </View>
    );
  }

  if (!device) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const camActive = phase === 'active' || phase === 'prestart';

  const qTrailing = (
    <Text style={styles.headerQMeta}>
      Q{currentQuestionIndex + 1}/{totalQuestions || '—'}
    </Text>
  );

  return (
    <View style={styles.root}>
      <StatusBar backgroundColor={colors.surface} barStyle="dark-content" />
      <ScreenHeader
        title={mode === 'pro' ? 'Classic · Pro mode' : 'Classic · Beginner'}
        subtitle={interviewName || selectInterviewName || undefined}
        onBack={() => setExitOpen(true)}
        trailing={qTrailing}
      />

      <Modal visible={exitOpen} transparent animationType="fade" onRequestClose={() => setExitOpen(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setExitOpen(false)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={styles.modalTitle}>Exit test?</Text>
            <Text style={styles.modalBody}>Completed answers are kept. An empty session may be removed.</Text>
            <View style={styles.modalRow}>
              <Pressable style={styles.outlineBtn} onPress={() => setExitOpen(false)}>
                <Text style={styles.outlineBtnText}>Continue</Text>
              </Pressable>
              <Pressable
                style={styles.primaryBtn}
                onPress={() => {
                  setExitOpen(false);
                  cancelSessionIfEmpty();
                  cleanupAll();
                  navigation.popToTop();
                }}
              >
                <Text style={styles.primaryBtnText}>End</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        {phase === 'prestart' && (
          <View style={styles.card}>
            <Text style={styles.modeBadge}>Pro mode</Text>
            <Text style={styles.bigTimer}>{prestartLeft}s</Text>
            <Text style={styles.muted}>Interview starts automatically…</Text>
            {startError ? <Text style={styles.error}>{startError}</Text> : null}
          </View>
        )}

        {phase === 'loading' && (
          <View style={styles.card}>
            <ActivityIndicator color={colors.primary} size="large" />
            <Text style={styles.muted}>Preparing session…</Text>
            {startError ? <Text style={styles.error}>{startError}</Text> : null}
          </View>
        )}

        {phase === 'active' && currentQuestion && (
          <View style={styles.card}>
            {classicListenHtml ? (
              <View style={styles.mediaBlock}>
                <Text style={styles.mediaLabel}>Listen</Text>
                <View style={styles.webWrap}>
                  <WebView
                    source={{ html: classicListenHtml }}
                    style={styles.webview}
                    allowsInlineMediaPlayback
                    mediaPlaybackRequiresUserAction={false}
                    scrollEnabled={false}
                  />
                </View>
              </View>
            ) : null}
            {classicPassageText ? (
              <View style={styles.mediaBlock}>
                <Pressable
                  onPress={() => classicReadingIsLong && setReadingExpanded((v) => !v)}
                  disabled={!classicReadingIsLong}
                  style={({ pressed }) => [
                    styles.readingHeaderPress,
                    classicReadingIsLong && pressed && styles.readingHeaderPressed,
                  ]}
                >
                  <View style={styles.readingTitleRow}>
                    <Text style={[styles.mediaLabel, styles.mediaLabelFlex]}>Read</Text>
                    {classicReadingIsLong ? (
                      <Text style={styles.chevron}>{readingExpanded ? '▲' : '▼'}</Text>
                    ) : null}
                  </View>
                  {classicReadingIsLong ? (
                    <Text style={styles.expandHint}>
                      {readingExpanded ? 'Tap header to collapse' : 'Tap header for full passage'}
                    </Text>
                  ) : null}
                </Pressable>
                <Text style={styles.readingPassage}>{classicReadingDisplay}</Text>
              </View>
            ) : null}
            <View style={styles.questionRow}>
              <Text style={styles.questionFlex}>{classicQuestionDisplay}</Text>
              {classicQuestionIsLong ? (
                <Pressable
                  onPress={() => setQuestionExpanded((v) => !v)}
                  hitSlop={10}
                  style={styles.questionChevronHit}
                  accessibilityRole="button"
                  accessibilityLabel={questionExpanded ? 'Show less' : 'Show full question'}
                >
                  <Text style={styles.chevron}>{questionExpanded ? '▲' : '▼'}</Text>
                </Pressable>
              ) : null}
            </View>
            {classicQuestionIsLong ? (
              <Text style={styles.expandHintQuestion}>
                {questionExpanded ? 'Showing full question' : 'Question truncated — tap ▼'}
              </Text>
            ) : null}
            <View style={styles.statusArea}>
              {isRecording ? (
                <Text style={styles.recording}>● Recording…{recordSecondsLeft > 0 ? ` ${recordSecondsLeft}s` : ''}</Text>
              ) : isSubmittingAudio ? (
                <Text style={styles.muted}>Uploading answer…</Text>
              ) : submittedMap[currentQuestionIndex] ? (
                <Text style={styles.success}>Answer submitted</Text>
              ) : null}
            </View>

            {mode === 'beginner' && !isRecording && (
              <View style={styles.row}>
                {!submittedMap[currentQuestionIndex] ? (
                  <Pressable
                    style={styles.primaryBtn}
                    disabled={isSubmittingAudio}
                    onPress={() => startAudioRecording(MAX_SAFE_RECORD_SECONDS)}
                  >
                    <Text style={styles.primaryBtnText}>Start recording</Text>
                  </Pressable>
                ) : (
                  <Pressable
                    style={styles.primaryBtn}
                    disabled={isSubmittingAudio}
                    onPress={() => startAudioRecording(MAX_SAFE_RECORD_SECONDS)}
                  >
                    <Text style={styles.primaryBtnText}>Record again</Text>
                  </Pressable>
                )}
                {!submittedMap[currentQuestionIndex] ? (
                  <Pressable onPress={skipCurrentQuestion} style={styles.linkBtn}>
                    <Text style={styles.linkText}>Skip question</Text>
                  </Pressable>
                ) : null}
              </View>
            )}

            {mode === 'beginner' && isRecording && (
              <Pressable style={styles.dangerBtn} onPress={onBeginnerStop}>
                <Text style={styles.primaryBtnText}>Stop & submit</Text>
              </Pressable>
            )}

            <View style={styles.rowEnd}>
              {submittedMap[currentQuestionIndex] ? (
                <Pressable style={styles.primaryBtn} disabled={isSubmittingAudio} onPress={continueToNext}>
                  <Text style={styles.primaryBtnText}>
                    {isLastQuestion ? 'Finish' : 'Next question'}
                  </Text>
                </Pressable>
              ) : mode === 'pro' ? (
                isRecording ? (
                  <Pressable style={styles.primaryBtn} disabled={isSubmittingAudio} onPress={onProNext}>
                    <Text style={styles.primaryBtnText}>
                      {isLastQuestion ? 'Finish interview' : 'Next'}
                    </Text>
                  </Pressable>
                ) : (
                  <View style={styles.row}>
                    <ActivityIndicator color={colors.primary} />
                    <Text style={styles.muted}>Preparing recorder…</Text>
                  </View>
                )
              ) : null}
            </View>
          </View>
        )}

        {phase === 'finished' && (
          <View style={styles.card}>
            <Text style={styles.title}>Opening report…</Text>
            <ActivityIndicator color={colors.primary} />
          </View>
        )}

        <View style={styles.camWrap}>
          <Camera
            ref={cameraRef}
            style={styles.camera}
            device={device}
            isActive={camActive}
            photo
          />
          <View style={styles.proctorBadge}>
            <View style={[styles.dot, phase === 'active' && styles.dotOn]} />
            <Text style={styles.proctorText}>Live preview</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F4F6FB' },
  headerQMeta: {
    fontFamily: typography.bold,
    fontSize: 13,
    color: colors.primary,
    textAlign: 'right',
    minWidth: 44,
  },
  scroll: { padding: spacing.md, paddingBottom: 32 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#E4EAF7',
  },
  mediaBlock: { marginBottom: spacing.md },
  mediaLabel: {
    fontFamily: typography.semiBold,
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 6,
  },
  mediaLabelFlex: { flex: 1, marginBottom: 0 },
  readingHeaderPress: {
    marginBottom: 6,
    paddingVertical: 4,
    paddingHorizontal: 2,
    borderRadius: 8,
  },
  readingHeaderPressed: { backgroundColor: '#F0F5FF' },
  readingTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chevron: {
    fontFamily: typography.bold,
    fontSize: 14,
    color: colors.primary,
    minWidth: 28,
    textAlign: 'center',
  },
  expandHint: { fontFamily: typography.regular, fontSize: 11, color: colors.textMuted, marginBottom: 6 },
  questionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginBottom: 8,
  },
  questionFlex: {
    flex: 1,
    fontFamily: typography.bold,
    fontSize: 17,
    color: colors.textPrimary,
    lineHeight: 24,
  },
  questionChevronHit: { padding: 4 },
  expandHintQuestion: {
    fontFamily: typography.regular,
    fontSize: 11,
    color: colors.textMuted,
    marginBottom: 12,
  },
  webWrap: { height: 72, borderRadius: 8, overflow: 'hidden', borderWidth: 1, borderColor: '#E4EAF7' },
  webview: { flex: 1, backgroundColor: '#fff' },
  readingPassage: {
    fontFamily: typography.regular,
    fontSize: 14,
    color: colors.textPrimary,
    lineHeight: 22,
  },
  modeBadge: { fontFamily: typography.bold, color: colors.primary, marginBottom: 8 },
  bigTimer: { fontFamily: typography.extraBold, fontSize: 48, color: colors.primary, textAlign: 'center' },
  muted: { fontFamily: typography.regular, color: colors.textMuted, textAlign: 'center', marginTop: 8 },
  title: { fontFamily: typography.bold, fontSize: 18, color: colors.textPrimary, marginBottom: 8 },
  question: { fontFamily: typography.bold, fontSize: 17, color: colors.textPrimary, lineHeight: 24, marginBottom: 16 },
  statusArea: { minHeight: 48, alignItems: 'center', marginBottom: 16 },
  recording: { fontFamily: typography.bold, color: '#DC2626' },
  success: { fontFamily: typography.bold, color: '#059669' },
  row: { gap: 12, marginBottom: 12 },
  rowEnd: { marginTop: 8, alignItems: 'flex-end' },
  primaryBtn: {
    backgroundColor: colors.primary,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: 'center',
  },
  primaryBtnText: { fontFamily: typography.bold, color: '#fff', fontSize: 15 },
  outlineBtn: {
    borderWidth: 1,
    borderColor: '#C5D0E6',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  outlineBtnText: { fontFamily: typography.semiBold, color: colors.textPrimary },
  dangerBtn: { backgroundColor: '#DC2626', paddingVertical: 14, borderRadius: 12, alignItems: 'center', marginTop: 8 },
  linkBtn: { paddingVertical: 8 },
  linkText: { fontFamily: typography.semiBold, color: colors.textSecondary, textDecorationLine: 'underline' },
  camWrap: {
    borderRadius: 16,
    overflow: 'hidden',
    height: 220,
    backgroundColor: '#0F172A',
    borderWidth: 2,
    borderColor: '#fff',
  },
  camera: { flex: 1 },
  proctorBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#94A3B8' },
  dotOn: { backgroundColor: '#22C55E' },
  proctorText: { color: '#fff', fontSize: 10, fontFamily: typography.bold },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  error: { color: colors.error, marginTop: 8, textAlign: 'center' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.45)',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: { backgroundColor: '#fff', borderRadius: 16, padding: 20 },
  modalTitle: { fontFamily: typography.bold, fontSize: 18, marginBottom: 8, color: colors.textPrimary },
  modalBody: { fontFamily: typography.regular, fontSize: 14, color: colors.textSecondary, marginBottom: 16 },
  modalRow: { flexDirection: 'row', gap: 12, justifyContent: 'flex-end' },
});
