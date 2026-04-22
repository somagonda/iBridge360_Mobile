import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import AudioRecorderPlayer from 'react-native-audio-recorder-player';
import { WebView } from 'react-native-webview';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import {
  beginInterviewSession,
  cancelInterviewSession,
  resetInterviewRun,
  submitAudioResponse,
  submitSectionQuestionAnswer,
} from '../features/interview/interviewSlice';
import { RouteNames } from '../navigation/routeNames';
import { ScreenHeader } from '../components/common/ScreenHeader';
import { colors, typography } from '../theme';
import { spacing } from '../theme/spacing';
import type { SectionQuestion } from '../features/interview/interviewSlice';
import { normalizeSectionTypeKey } from '../features/interview/assessmentStructure';

/** Collapsed preview length; longer reading / prompts get ▼/▲ expand. */
const LONG_TEXT_COLLAPSE_CHARS = 380;

const audioRecorder = new AudioRecorderPlayer();

function formatMmSs(totalSec: number) {
  const t = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(t / 60);
  const s = t % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

type RouteParams = { setId: string; interviewName?: string };

export function InterviewSectionedRunScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { setId = '', interviewName = 'Interview' } = (route.params ?? {}) as RouteParams;
  const dispatch = useAppDispatch();
  const { interviewSections, interviewSessionId, loading } = useAppSelector((s) => s.interview);

  const [phase, setPhase] = useState<'boot' | 'active' | 'done'>('boot');
  const [bootError, setBootError] = useState<string | null>(null);
  const [secIdx, setSecIdx] = useState(0);
  const [qIdx, setQIdx] = useState(0);
  const [textAnswer, setTextAnswer] = useState('');
  const [mcqSelected, setMcqSelected] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const sessionStartedRef = useRef(false);
  const hasSubmissionRef = useRef(false);
  const sessionIdRef = useRef<string | null>(null);

  const [recState, setRecState] = useState<'idle' | 'recording' | 'uploading'>('idle');
  const [recElapsedSec, setRecElapsedSec] = useState(0);
  const recTickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const [readingExpanded, setReadingExpanded] = useState(false);
  const [questionExpanded, setQuestionExpanded] = useState(false);

  useEffect(() => {
    sessionIdRef.current = interviewSessionId;
  }, [interviewSessionId]);

  const clearRecTimer = useCallback(() => {
    if (recTickRef.current) {
      clearInterval(recTickRef.current);
      recTickRef.current = null;
    }
    setRecElapsedSec(0);
  }, []);

  const flatProgress = useMemo(() => {
    let n = 0;
    let cur = 0;
    for (let si = 0; si < interviewSections.length; si++) {
      const qs = interviewSections[si]?.questions || [];
      for (let qi = 0; qi < qs.length; qi++) {
        if (si < secIdx || (si === secIdx && qi < qIdx)) n++;
        cur++;
      }
    }
    return { done: n, total: cur };
  }, [interviewSections, secIdx, qIdx]);

  const currentSection = interviewSections[secIdx];
  const currentQuestion = currentSection?.questions?.[qIdx] as SectionQuestion | undefined;
  const sectionKey = useMemo(
    () => normalizeSectionTypeKey(currentSection?.sectionType),
    [currentSection?.sectionType],
  );

  /** Match web InterviewSectionedRun: question-level clip/passage first, then section. */
  const listeningPassageUrl = useMemo(() => {
    const q = String(currentQuestion?.passageAudioUrl ?? '').trim();
    const s = String(currentSection?.passageAudioUrl ?? '').trim();
    return q || s || '';
  }, [currentQuestion?.passageAudioUrl, currentSection?.passageAudioUrl]);

  const readingPassageText = useMemo(() => {
    const q = String(currentQuestion?.passageText ?? '').trim();
    const s = String(currentSection?.passageText ?? '').trim();
    return q || s || '';
  }, [currentQuestion?.passageText, currentSection?.passageText]);

  const readingIsLong = readingPassageText.length > LONG_TEXT_COLLAPSE_CHARS;
  const readingDisplay =
    readingIsLong && !readingExpanded
      ? `${readingPassageText.slice(0, LONG_TEXT_COLLAPSE_CHARS).trim()}…`
      : readingPassageText;

  const questionPrompt = String(currentQuestion?.question ?? '').trim();
  const questionIsLong = questionPrompt.length > LONG_TEXT_COLLAPSE_CHARS;
  const questionDisplay =
    questionIsLong && !questionExpanded
      ? `${questionPrompt.slice(0, LONG_TEXT_COLLAPSE_CHARS).trim()}…`
      : questionPrompt;

  const progressPct =
    flatProgress.total > 0
      ? Math.min(100, Math.round(((flatProgress.done + 1) / flatProgress.total) * 100))
      : 0;

  useEffect(() => {
    const t = setTimeout(() => {
      dispatch(resetInterviewRun());
    }, 0);
    return () => {
      clearTimeout(t);
      const sid = sessionIdRef.current;
      if (sid && !hasSubmissionRef.current) {
        dispatch(cancelInterviewSession(sid)).catch(() => {});
      }
    };
  }, [dispatch]);

  useEffect(() => {
    const start = async () => {
      if (!setId || sessionStartedRef.current) return;
      sessionStartedRef.current = true;
      try {
        await dispatch(beginInterviewSession(setId)).unwrap();
        setPhase('active');
      } catch (e) {
        setBootError(String(e));
        sessionStartedRef.current = false;
      }
    };
    start();
  }, [dispatch, setId]);

  useEffect(() => {
    setTextAnswer('');
    setMcqSelected([]);
    setError(null);
    clearRecTimer();
    setRecState('idle');
    setReadingExpanded(false);
    setQuestionExpanded(false);
  }, [secIdx, qIdx, currentQuestion?.questionId, clearRecTimer]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    });
    return () => cancelAnimationFrame(id);
  }, [secIdx, qIdx, currentQuestion?.questionId]);

  useEffect(() => {
    return () => {
      clearRecTimer();
      audioRecorder.stopRecorder().catch(() => {});
    };
  }, [clearRecTimer]);

  const cancelIfEmpty = () => {
    const sid = interviewSessionId;
    if (!sid || hasSubmissionRef.current) return;
    dispatch(cancelInterviewSession(sid)).catch(() => {});
  };

  const goNext = useCallback(() => {
    const s = interviewSections[secIdx];
    const nextQ = qIdx + 1;
    if (nextQ < (s?.questions?.length || 0)) {
      setQIdx(nextQ);
      return;
    }
    const nextS = secIdx + 1;
    if (nextS < interviewSections.length) {
      setSecIdx(nextS);
      setQIdx(0);
      return;
    }
    setPhase('done');
    hasSubmissionRef.current = true;
  }, [interviewSections, secIdx, qIdx]);

  const handleSubmitMcqOrText = async () => {
    if (!interviewSessionId || !currentQuestion?.questionId) return;
    setError(null);
    const st = currentQuestion.questionSubtype || 'descriptive';
    try {
      if (st === 'mcq_single') {
        if (!mcqSelected.length) {
          setError('Select an option.');
          return;
        }
        await dispatch(
          submitSectionQuestionAnswer({
            sessionId: interviewSessionId,
            questionId: currentQuestion.questionId,
            selectedOptionIds: [mcqSelected[0]],
          }),
        ).unwrap();
      } else if (st === 'mcq_multiple') {
        if (!mcqSelected.length) {
          setError('Select at least one option.');
          return;
        }
        await dispatch(
          submitSectionQuestionAnswer({
            sessionId: interviewSessionId,
            questionId: currentQuestion.questionId,
            selectedOptionIds: mcqSelected,
          }),
        ).unwrap();
      } else if (st === 'descriptive') {
        if (!textAnswer.trim()) {
          setError('Enter your answer.');
          return;
        }
        await dispatch(
          submitSectionQuestionAnswer({
            sessionId: interviewSessionId,
            questionId: currentQuestion.questionId,
            textAnswer,
          }),
        ).unwrap();
      } else {
        setError('This question uses audio — use the recorder below.');
        return;
      }
      hasSubmissionRef.current = true;
      goNext();
    } catch (e) {
      setError(String(e));
    }
  };

  const handleSkipQuestion = async () => {
    if (!interviewSessionId || !currentQuestion?.questionId) return;
    setError(null);
    const st = currentQuestion.questionSubtype || 'descriptive';
    try {
      if (st === 'mcq_single' || st === 'mcq_multiple') {
        await dispatch(
          submitSectionQuestionAnswer({
            sessionId: interviewSessionId,
            questionId: currentQuestion.questionId,
            selectedOptionIds: [],
            skipped: true,
          }),
        ).unwrap();
      } else if (st === 'descriptive' || st === 'speaking_audio') {
        await dispatch(
          submitSectionQuestionAnswer({
            sessionId: interviewSessionId,
            questionId: currentQuestion.questionId,
            skipped: true,
          }),
        ).unwrap();
      } else return;
      hasSubmissionRef.current = true;
      goNext();
    } catch (e) {
      setError(String(e));
    }
  };

  const finishRecordingFlow = async (intendSkip: boolean) => {
    clearRecTimer();
    let filePath = '';
    try {
      filePath = await audioRecorder.stopRecorder();
    } catch {
      /* noop */
    }
    audioRecorder.removeRecordBackListener();

    if (intendSkip) {
      setRecState('idle');
      try {
        await dispatch(
          submitSectionQuestionAnswer({
            sessionId: interviewSessionId!,
            questionId: currentQuestion!.questionId!,
            skipped: true,
          }),
        ).unwrap();
        hasSubmissionRef.current = true;
        goNext();
      } catch (e) {
        setError(String(e));
      }
      return;
    }

    if (!filePath) {
      setRecState('idle');
      setError('No audio captured.');
      return;
    }

    setRecState('uploading');
    try {
      await dispatch(
        submitAudioResponse({
          sessionId: interviewSessionId!,
          questionId: currentQuestion!.questionId!,
          fileUri: filePath,
        }),
      ).unwrap();
      hasSubmissionRef.current = true;
      goNext();
    } catch (e) {
      setError(String(e));
    }
    setRecState('idle');
  };

  const onPressStartRecording = async () => {
    if (!interviewSessionId || !currentQuestion?.questionId) return;
    setError(null);
    clearRecTimer();
    try {
      await audioRecorder.startRecorder();
      setRecState('recording');
      setRecElapsedSec(0);
      recTickRef.current = setInterval(() => setRecElapsedSec((x) => x + 1), 1000);
    } catch (e) {
      setError(String(e));
    }
  };

  const onPressStopRecording = async () => {
    clearRecTimer();
    await finishRecordingFlow(false);
  };

  const onPressSkipWhileRecording = async () => {
    clearRecTimer();
    await finishRecordingFlow(true);
  };

  if (bootError) {
    return (
      <View style={styles.root}>
        <StatusBar backgroundColor={colors.surface} barStyle="dark-content" />
        <ScreenHeader
          title="Sectioned assessment"
          subtitle={interviewName}
          onBack={() => navigation.goBack()}
        />
        <View style={styles.centered}>
          <View style={styles.ctaColumn}>
            <Text style={styles.errTitle}>{bootError}</Text>
            <Pressable style={[styles.primaryBtn, styles.primaryBtnFull]} onPress={() => navigation.goBack()}>
              <Text style={styles.primaryBtnText}>Back</Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  if (loading.sessionStart || loading.questions || phase === 'boot') {
    return (
      <View style={styles.root}>
        <StatusBar backgroundColor={colors.surface} barStyle="dark-content" />
        <ScreenHeader
          title="Sectioned assessment"
          subtitle={interviewName}
          onBack={() => {
            cancelIfEmpty();
            navigation.goBack();
          }}
        />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.muted}>Starting assessment…</Text>
        </View>
      </View>
    );
  }

  if (phase === 'done') {
    const sid = interviewSessionId || sessionIdRef.current;
    return (
      <View style={styles.root}>
        <StatusBar backgroundColor={colors.surface} barStyle="dark-content" />
        <ScreenHeader title="Complete" subtitle={interviewName} onBack={() => navigation.popToTop()} />
        <View style={styles.centered}>
          <View style={styles.ctaColumn}>
            <Text style={styles.doneTitle}>Assessment complete</Text>
            <Pressable
              style={[styles.primaryBtn, styles.primaryBtnFull]}
              onPress={() =>
                navigation.replace(RouteNames.InterviewSessionReport, {
                  sessionId: sid,
                  interviewName: interviewName || 'Sectioned interview',
                })
              }
            >
              <Text style={styles.primaryBtnText}>View report</Text>
            </Pressable>
            <Pressable style={[styles.secondaryBtn, styles.secondaryBtnFull]} onPress={() => navigation.popToTop()}>
              <Text style={styles.secondaryBtnText}>Back to topics</Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  const st = currentQuestion?.questionSubtype || '';
  const listenSrc =
    listeningPassageUrl && sectionKey === 'listening'
      ? listeningPassageUrl.replace(/"/g, '').replace(/</g, '')
      : '';
  const htmlListen =
    listenSrc && sectionKey === 'listening'
      ? `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1" /></head><body style="margin:0;background:#fff"><audio controls playsinline style="width:100%" src="${listenSrc}"></audio></body></html>`
      : null;

  const progressTrailing =
    flatProgress.total > 0 ? (
      <Text style={styles.headerProgress}>{`${flatProgress.done + 1}/${flatProgress.total}`}</Text>
    ) : null;

  return (
    <View style={styles.root}>
      <StatusBar backgroundColor={colors.surface} barStyle="dark-content" />
      <ScreenHeader
        title="Sectioned assessment"
        subtitle={interviewName || 'Listening · Reading · Speaking'}
        onBack={() => {
          cancelIfEmpty();
          navigation.goBack();
        }}
        trailing={progressTrailing}
      />

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <Text style={styles.sectionMeta}>
            Section {secIdx + 1} of {interviewSections.length} · Question {flatProgress.done + 1} of{' '}
            {flatProgress.total || '—'}
          </Text>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
          </View>
          <Text style={styles.hint}>
            Complete each section in order. Listening may use a shared clip or a different audio per question;
            reading may show one passage or text per question — same as the web simulator.
          </Text>
        </View>

        {htmlListen ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              {String(currentQuestion?.passageAudioUrl ?? '').trim() ? 'Listening (this question)' : 'Listening'}
            </Text>
            <View style={styles.webWrap}>
              <WebView
                source={{ html: htmlListen }}
                style={styles.webview}
                allowsInlineMediaPlayback
                mediaPlaybackRequiresUserAction={false}
                scrollEnabled={false}
              />
            </View>
          </View>
        ) : null}

        {sectionKey === 'reading' && readingPassageText ? (
          <View style={styles.card}>
            <Pressable
              onPress={() => readingIsLong && setReadingExpanded((v) => !v)}
              disabled={!readingIsLong}
              style={({ pressed }) => [styles.readingHeaderPress, readingIsLong && pressed && styles.readingHeaderPressed]}
            >
              <View style={styles.readingTitleRow}>
                <Text style={styles.cardTitleFlex}>
                  {String(currentQuestion?.passageText ?? '').trim() ? 'Reading (this question)' : 'Reading passage'}
                </Text>
                {readingIsLong ? (
                  <Text style={styles.chevron}>{readingExpanded ? '▲' : '▼'}</Text>
                ) : null}
              </View>
              {readingIsLong ? (
                <Text style={styles.expandHint}>{readingExpanded ? 'Tap header to collapse' : 'Tap header to read full passage'}</Text>
              ) : null}
            </Pressable>
            <Text style={styles.readingText}>{readingDisplay}</Text>
          </View>
        ) : null}

        {sectionKey === 'speaking' ? (
          <View style={[styles.card, styles.speakingBanner]}>
            <Text style={styles.speakingBannerText}>
              Speaking — record a clear answer for each question. Stop uploads automatically.
            </Text>
          </View>
        ) : null}

        <View style={styles.card}>
          <View style={styles.questionHeaderRow}>
            <Text style={styles.questionTextFlex}>{questionDisplay}</Text>
            {questionIsLong ? (
              <Pressable
                onPress={() => setQuestionExpanded((v) => !v)}
                hitSlop={10}
                style={styles.questionChevronHit}
                accessibilityRole="button"
                accessibilityLabel={questionExpanded ? 'Show less question text' : 'Show full question text'}
              >
                <Text style={styles.chevron}>{questionExpanded ? '▲' : '▼'}</Text>
              </Pressable>
            ) : null}
          </View>
          {questionIsLong ? (
            <Text style={styles.expandHint}>{questionExpanded ? 'Showing full question' : 'Question truncated — tap ▼'}</Text>
          ) : null}

          {(st === 'mcq_single' || st === 'mcq_multiple') && (
            <View style={styles.mcqWrap}>
              <Text style={styles.note}>
                {st === 'mcq_single' ? 'Single choice — pick one option.' : 'Multiple choice — pick all that apply.'}
              </Text>
              {(currentQuestion?.options || []).map((opt) => {
                const id = String(opt.id ?? opt.value ?? opt.label ?? '');
                const selected = mcqSelected.includes(id);
                const toggle = () => {
                  if (st === 'mcq_single') setMcqSelected(selected ? [] : [id]);
                  else setMcqSelected((prev) => (selected ? prev.filter((x) => x !== id) : [...prev, id]));
                };
                return (
                  <Pressable
                    key={id}
                    onPress={toggle}
                    style={[styles.optionRow, selected && styles.optionRowSelected]}
                  >
                    <Text style={styles.optionText}>{opt.label ?? opt.text ?? id}</Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          {st === 'descriptive' && (
            <>
              <Text style={styles.note}>
                Written answer — type below or use Skip (no points).
              </Text>
              <TextInput
                style={styles.textarea}
                multiline
                placeholder="Type your answer…"
                placeholderTextColor={colors.textMuted}
                value={textAnswer}
                onChangeText={setTextAnswer}
              />
            </>
          )}

          {st === 'speaking_audio' && (
            <View style={styles.speakingBlock}>
              <Text style={styles.note}>
                Record your answer, or skip without audio (no points).
              </Text>
              {recState === 'idle' && (
                <View style={styles.rowBtns}>
                  <Pressable
                    style={[styles.outlineBtn, loading.audioSubmit && styles.disabled]}
                    disabled={loading.audioSubmit}
                    onPress={handleSkipQuestion}
                  >
                    <Text style={styles.outlineBtnText}>Skip question</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.primaryBtn, loading.audioSubmit && styles.disabled]}
                    disabled={loading.audioSubmit}
                    onPress={onPressStartRecording}
                  >
                    <Text style={styles.primaryBtnText}>Start recording</Text>
                  </Pressable>
                </View>
              )}
              {recState === 'recording' && (
                <View style={styles.recordingBox}>
                  <Text style={styles.recLabel}>Recording</Text>
                  <Text style={styles.recTime}>{formatMmSs(recElapsedSec)}</Text>
                  <Pressable style={styles.stopBtn} onPress={onPressStopRecording}>
                    <Text style={styles.primaryBtnText}>Stop and upload</Text>
                  </Pressable>
                  <Pressable style={styles.outlineBtnWide} onPress={onPressSkipWhileRecording}>
                    <Text style={styles.outlineBtnText}>Skip (discard recording)</Text>
                  </Pressable>
                </View>
              )}
              {recState === 'uploading' && (
                <View style={styles.uploading}>
                  <ActivityIndicator color={colors.primary} />
                  <Text style={styles.muted}>Uploading your answer…</Text>
                </View>
              )}
            </View>
          )}

          {error ? <Text style={styles.error}>{error}</Text> : null}

          {st !== 'speaking_audio' ? (
            <View style={styles.footerRow}>
              <Pressable
                style={[styles.outlineBtn, loading.audioSubmit && styles.disabled]}
                disabled={loading.audioSubmit}
                onPress={handleSkipQuestion}
              >
                <Text style={styles.outlineBtnText}>Skip question</Text>
              </Pressable>
              <Pressable
                style={[styles.primaryBtn, loading.audioSubmit && styles.disabled]}
                disabled={loading.audioSubmit}
                onPress={handleSubmitMcqOrText}
              >
                <Text style={styles.primaryBtnText}>
                  {loading.audioSubmit ? 'Submitting…' : 'Submit and continue'}
                </Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F4F6FB' },
  headerProgress: {
    fontFamily: typography.bold,
    fontSize: 13,
    color: colors.primary,
    minWidth: 36,
    textAlign: 'right',
  },
  scroll: { padding: spacing.md, paddingBottom: 40 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#E4EAF7',
  },
  sectionMeta: { fontFamily: typography.semiBold, fontSize: 13, color: colors.textSecondary, marginBottom: 8 },
  progressTrack: { height: 8, borderRadius: 4, backgroundColor: '#E8EDF7', overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: colors.primary },
  hint: { fontFamily: typography.regular, fontSize: 12, color: colors.textMuted, marginTop: 8 },
  cardTitle: { fontFamily: typography.bold, fontSize: 16, color: colors.textPrimary, marginBottom: 8 },
  readingHeaderPress: {
    marginBottom: 8,
    marginHorizontal: -4,
    paddingHorizontal: 4,
    paddingVertical: 4,
    borderRadius: 8,
  },
  readingHeaderPressed: { backgroundColor: '#F0F5FF' },
  readingTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitleFlex: { flex: 1, fontFamily: typography.bold, fontSize: 16, color: colors.textPrimary },
  chevron: {
    fontFamily: typography.bold,
    fontSize: 14,
    color: colors.primary,
    paddingHorizontal: 6,
    minWidth: 28,
    textAlign: 'center',
  },
  expandHint: {
    fontFamily: typography.regular,
    fontSize: 11,
    color: colors.textMuted,
    marginBottom: 6,
  },
  questionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginBottom: 12,
  },
  questionTextFlex: {
    flex: 1,
    fontFamily: typography.bold,
    fontSize: 16,
    color: colors.textPrimary,
    lineHeight: 24,
  },
  questionChevronHit: { padding: 4, marginTop: 0 },
  webWrap: { height: 72, borderRadius: 8, overflow: 'hidden' },
  webview: { flex: 1, backgroundColor: '#fff' },
  readingText: { fontFamily: typography.regular, fontSize: 14, color: colors.textPrimary, lineHeight: 22 },
  speakingBanner: { borderLeftWidth: 4, borderLeftColor: colors.primary },
  speakingBannerText: { fontFamily: typography.regular, fontSize: 13, color: colors.textSecondary },
  questionText: { fontFamily: typography.bold, fontSize: 16, color: colors.textPrimary, marginBottom: 12 },
  mcqWrap: { gap: 8, marginTop: 0 },
  note: { fontFamily: typography.regular, fontSize: 13, color: colors.textSecondary, marginBottom: 8 },
  optionRow: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E4EAF7',
    marginBottom: 8,
  },
  optionRowSelected: { borderColor: colors.primary, backgroundColor: '#F0F5FF' },
  optionText: { fontFamily: typography.medium, fontSize: 14, color: colors.textPrimary },
  textarea: {
    minHeight: 140,
    borderWidth: 1,
    borderColor: '#E4EAF7',
    borderRadius: 12,
    padding: 12,
    fontFamily: typography.regular,
    fontSize: 14,
    color: colors.textPrimary,
    textAlignVertical: 'top',
  },
  speakingBlock: { gap: 10 },
  rowBtns: { flexDirection: 'row', gap: 12, marginTop: 10 },
  footerRow: { flexDirection: 'row', gap: 12, marginTop: 18, flexWrap: 'wrap' },
  primaryBtnFull: { flexGrow: 0, flexShrink: 0, width: '100%' },
  primaryBtn: {
    flex: 1,
    minWidth: 120,
    minHeight: 50,
    backgroundColor: colors.primary,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { fontFamily: typography.bold, color: '#fff', fontSize: 14 },
  outlineBtn: {
    flex: 1,
    minWidth: 120,
    minHeight: 50,
    borderWidth: 1,
    borderColor: '#C5D0E6',
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  outlineBtnWide: {
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#C5D0E6',
    paddingVertical: 16,
    paddingHorizontal: 16,
    minHeight: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineBtnText: { fontFamily: typography.semiBold, color: colors.textPrimary, fontSize: 14 },
  recordingBox: {
    marginTop: 8,
    padding: 16,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colors.primary,
    backgroundColor: '#F8FAFF',
    alignItems: 'center',
  },
  recLabel: { fontFamily: typography.bold, fontSize: 12, color: colors.textSecondary, letterSpacing: 1 },
  recTime: { fontFamily: typography.extraBold, fontSize: 40, color: colors.textPrimary, marginVertical: 8 },
  stopBtn: {
    width: '100%',
    backgroundColor: '#0F172A',
    paddingVertical: 16,
    minHeight: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  uploading: { alignItems: 'center', paddingVertical: 24, gap: 8 },
  error: { color: colors.error, fontSize: 13, marginTop: 8, fontFamily: typography.medium },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 28,
    backgroundColor: '#F4F6FB',
  },
  ctaColumn: { width: '100%', maxWidth: 400, alignSelf: 'center', gap: 12 },
  errTitle: {
    fontFamily: typography.medium,
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: 16,
    width: '100%',
  },
  doneTitle: {
    fontFamily: typography.extraBold,
    fontSize: 22,
    color: colors.textPrimary,
    marginBottom: 8,
    textAlign: 'center',
    width: '100%',
  },
  muted: { marginTop: 12, fontFamily: typography.regular, color: colors.textMuted },
  secondaryBtn: {
    marginTop: 14,
    paddingVertical: 16,
    paddingHorizontal: 24,
    minHeight: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnFull: { marginTop: 0, width: '100%', borderWidth: 1, borderColor: '#C5D0E6', backgroundColor: '#fff' },
  secondaryBtnText: { fontFamily: typography.semiBold, color: colors.primary, fontSize: 15 },
  disabled: { opacity: 0.5 },
});
