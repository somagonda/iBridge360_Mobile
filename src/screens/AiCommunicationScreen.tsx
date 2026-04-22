import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Snackbar, useSnackbar } from '../components/common/Snackbar';
import { useNavigation } from '@react-navigation/native';
import { Camera, useCameraDevice, useCameraPermission, useMicrophonePermission } from 'react-native-vision-camera';
import type { VideoFile } from 'react-native-vision-camera';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { WebView } from 'react-native-webview';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { ScreenHeader } from '../components/common/ScreenHeader';
import {
  fetchAiCommunicationResult,
  uploadCommunicationVideo,
  resetAiResult,
  setAiUploadProgress,
} from '../features/selfDiscovery/selfDiscoverySlice';
import { RouteNames } from '../navigation/routeNames';
import { colors, typography } from '../theme';
import { spacing } from '../theme/spacing';
import { IconHeadphones } from '../components/icons/EducationIcons';

// ─── Icons ────────────────────────────────────────────────────────────────────
function IconVideo({ color = '#fff', size = 22 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="2" y="6" width="13" height="12" rx="2" stroke={color} strokeWidth="1.5" />
      <Path d="M15 10l5-3v10l-5-3V10Z" stroke={color} strokeWidth="1.5" strokeLinejoin="round" />
    </Svg>
  );
}

function IconFlip({ color = '#fff', size = 22 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M1 4v6h6M23 20v-6h-6" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function IconStop({ size = 22 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="4" y="4" width="16" height="16" rx="2" fill="#EF4444" />
    </Svg>
  );
}

function IconMic({ color = '#fff', size = 22 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="9" y="2" width="6" height="11" rx="3" stroke={color} strokeWidth="1.5" />
      <Path d="M5 10a7 7 0 0 0 14 0" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
      <Path d="M12 17v4M8 21h8" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
    </Svg>
  );
}

function IconPlay({ color = '#fff', size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M5 3l14 9-14 9V3Z" fill={color} />
    </Svg>
  );
}

function IconClose({ color = '#fff', size = 20 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M18 6L6 18M6 6l12 12" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}

// ─── Guideline panel ──────────────────────────────────────────────────────────
const RECORD_GUIDELINES = [
  'Introduce yourself.',
  'Share details about your education.',
  'Describe your profession or the skills you possess.',
  'Discuss what you want to achieve in the next two years.',
];

const RECORD_BENEFITS = [
  'Improves Communication Skills.',
  'Provides AI-Enhanced Feedback.',
  'Helps in Interview Preparation.',
  'Highlights Strengths and Weaknesses.',
  'Builds Confidence.',
];

/** TTS uses a stable S3 key per user on the server; same URL string replays cached audio in WebView. */
function mediaUrlWithCacheBust(url: string | null | undefined, nonce: string): string {
  if (url == null || String(url).trim() === '') return '';
  const u = String(url).trim();
  const join = u.includes('?') ? '&' : '?';
  return `${u}${join}ibc_cb=${encodeURIComponent(nonce)}`;
}

function GuidelinePanel() {
  return (
    <View style={styles.guideCard}>
      <Text style={styles.guideTitle}>Recording Guidelines</Text>
      {RECORD_GUIDELINES.map((g) => (
        <View key={g} style={styles.guideRow}>
          <View style={styles.guideDot} />
          <Text style={styles.guideText}>{g}</Text>
        </View>
      ))}

      {/* <Text style={[styles.guideTitle, { marginTop: 12 }]}>Benefits</Text>
      {RECORD_BENEFITS.map((b) => (
        <View key={b} style={styles.guideRow}>
          <View style={[styles.guideDot, { backgroundColor: '#7C3AED' }]} />
          <Text style={styles.guideText}>{b}</Text>
        </View>
      ))} */}

      <View style={styles.guideTip}>
        <Text style={styles.guideTipText}>
          Click "Submit" only when you are satisfied with the recorded video.
        </Text>
      </View>
    </View>
  );
}

// ─── AI Results panel ─────────────────────────────────────────────────────────
function ScoreRing({ score }: { score: number }) {
  const pct = Math.min(100, Math.max(0, Number(score)));
  const color = pct >= 70 ? '#16A34A' : pct >= 40 ? '#CA8A04' : '#DC2626';
  return (
    <View style={styles.scoreRingWrap}>
      <View style={[styles.scoreRing, { borderColor: color }]}>
        <Text style={[styles.scoreRingNum, { color }]}>{Math.round(pct)}</Text>
        <Text style={styles.scoreRingLabel}>/ 100</Text>
      </View>
      <Text style={[styles.scoreRingTitle, { color }]}>
        {pct >= 70 ? 'Excellent' : pct >= 40 ? 'Good' : 'Needs Work'}
      </Text>
    </View>
  );
}

function AiResultsPanel({
  result,
  onRecordAgain,
  onRefreshStatus,
}: {
  result: {
    comunicationVideoURL?: string | null;
    aiFeedbackResponse?: string | null;
    aiCorrectedVersion?: string | null;
    aiTextToSpeechUrl?: string | null;
    performanceScore?: number | string | null;
  };
  onRecordAgain: () => void;
  /** Optional — refetch matrix score when video is saved but AI fields are not in DB yet */
  onRefreshStatus?: () => void;
}) {
  const [showVideo, setShowVideo] = useState(false);
  const [showAudio, setShowAudio] = useState(false);
  /** New nonce each time the audio modal opens so WebView does not reuse a cached MP3 at the same URL. */
  const [audioPlayNonce, setAudioPlayNonce] = useState('');

  const score = result.performanceScore != null ? Number(result.performanceScore) : null;

  const hasAiData = !!(result.aiFeedbackResponse || result.aiCorrectedVersion || result.aiTextToSpeechUrl || score != null);
  const hasVideo = !!result.comunicationVideoURL;
  const waitingForAiOnly = hasVideo && !hasAiData;

  return (
    <View style={styles.resultsWrap}>
      {/* Header */}
      <View style={styles.resultsHeaderRow}>
        <Text style={styles.resultsHeading}>
          {hasAiData ? 'AI Analysis Complete!' : 'Your recording'}
        </Text>
        <Pressable style={styles.recordAgainBtnInline} onPress={onRecordAgain}>
          <IconVideo color="#7C3AED" size={14} />
          <Text style={styles.recordAgainTextInline}>Record Again</Text>
        </Pressable>
      </View>

      {/* Score */}
      {score != null && <ScoreRing score={score} />}

      {/* No AI yet: don’t spin forever when we already have a playable video (server may lag behind S3) */}
      {!hasAiData && (
        <View style={styles.processingCard}>
          {waitingForAiOnly ? null : (
            <ActivityIndicator color="#7C3AED" size="small" style={{ marginBottom: 8 }} />
          )}
          <Text style={styles.processingTitle}>
            {waitingForAiOnly ? 'Feedback not ready yet' : 'AI is analysing your video…'}
          </Text>
          <Text style={styles.processingSub}>
            {waitingForAiOnly
              ? 'Your new video is saved. The server may still be generating feedback — check back in a moment or tap refresh.'
              : 'Feedback, corrected script, and audio will appear here once processing is complete.'}
          </Text>
          {waitingForAiOnly && onRefreshStatus ? (
            <Pressable style={styles.refreshStatusBtn} onPress={onRefreshStatus}>
              <Text style={styles.refreshStatusBtnTxt}>Check for updates</Text>
            </Pressable>
          ) : null}
        </View>
      )}

      {/* Video preview button */}
      {!!result.comunicationVideoURL && (
        <Pressable style={[styles.mediaBtn, { backgroundColor: '#7C3AED' }]} onPress={() => setShowVideo(true)}>
          <IconPlay color="#fff" size={16} />
          <Text style={styles.mediaBtnText}>Watch Your Recording</Text>
        </Pressable>
      )}

      {/* AI Feedback */}
      {!!result.aiFeedbackResponse && (
        <View style={styles.feedbackCard}>
          <Text style={styles.feedbackLabel}>AI Feedback</Text>
          <Text style={styles.feedbackText}>{result.aiFeedbackResponse}</Text>
        </View>
      )}

      {/* Corrected Script */}
      {!!result.aiCorrectedVersion && (
        <View style={[styles.feedbackCard, { borderLeftColor: '#7C3AED' }]}>
          <Text style={[styles.feedbackLabel, { color: '#7C3AED' }]}>Improved Script</Text>
          <Text style={styles.feedbackText}>{result.aiCorrectedVersion}</Text>
        </View>
      )}

      {/* TTS Audio */}
      {!!result.aiTextToSpeechUrl && (
        <Pressable
          style={[styles.mediaBtn, { backgroundColor: '#0891B2' }]}
          onPress={() => {
            const script = result.aiCorrectedVersion ?? '';
            const fb = result.aiFeedbackResponse ?? '';
            setAudioPlayNonce(`${Date.now()}_${script.length}_${fb.length}`);
            setShowAudio(true);
          }}
        >
          <IconMic color="#fff" size={16} />
          <Text style={styles.mediaBtnText}>Listen to AI-Enhanced Audio</Text>
        </Pressable>
      )}

      {/* Record Again — prominent bottom button */}
      {/* <Pressable style={styles.recordAgainBtn} onPress={onRecordAgain}>
        <IconVideo color="#7C3AED" size={16} />
        <Text style={styles.recordAgainText}>Record Again</Text>
      </Pressable> */}

      {/* Video modal */}
      <Modal visible={showVideo} animationType="fade" onRequestClose={() => setShowVideo(false)}>
        <View style={{ flex: 1, backgroundColor: '#000' }}>
          <Pressable style={styles.modalClose} onPress={() => setShowVideo(false)}>
            <IconClose color="#fff" size={22} />
          </Pressable>
          <WebView
            source={{ html: `<!DOCTYPE html><html><body style="margin:0;background:#000;display:flex;align-items:center;justify-content:center;height:100vh"><video controls autoplay style="width:100%;max-height:100vh"><source src="${result.comunicationVideoURL}" type="video/mp4"/></video></body></html>` }}
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            style={{ flex: 1 }}
          />
        </View>
      </Modal>

      {/* Audio modal */}
      <Modal visible={showAudio} transparent animationType="fade" onRequestClose={() => setShowAudio(false)}>
        <View style={styles.audioModalOverlay}>
          <View style={styles.audioModalCard}>
            <View style={styles.audioModalTitleRow}>
              <IconHeadphones size={20} color={colors.textPrimary} />
              <Text style={styles.audioModalTitle}>AI-enhanced audio</Text>
            </View>
            <WebView
              key={audioPlayNonce || 'audio'}
              source={{
                html: (() => {
                  const raw = result.aiTextToSpeechUrl ?? '';
                  const src = mediaUrlWithCacheBust(raw, audioPlayNonce || String(Date.now()));
                  const safeSrc = src.replace(/"/g, '%22');
                  return `<!DOCTYPE html><html><body style="margin:0;background:#1E1E2E;display:flex;align-items:center;justify-content:center;height:100vh"><audio controls autoplay style="width:90%"><source src="${safeSrc}"/></audio></body></html>`;
                })(),
              }}
              allowsInlineMediaPlayback
              mediaPlaybackRequiresUserAction={false}
              style={{ height: 80, borderRadius: 12 }}
            />
            <Pressable style={styles.audioCloseBtn} onPress={() => setShowAudio(false)}>
              <Text style={styles.audioCloseBtnText}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ─── In-App Camera (front-facing only, modern UI) ─────────────────────────────
function InAppRecorder({
  onVideoReady,
  onCancel,
}: {
  onVideoReady: (path: string) => void;
  onCancel: () => void;
}) {
  const cameraRef = useRef<Camera>(null);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Front camera only
  const device = useCameraDevice('front');
  const { hasPermission: hasCam, requestPermission: reqCam } = useCameraPermission();
  const { hasPermission: hasMic, requestPermission: reqMic } = useMicrophonePermission();

  useEffect(() => {
    if (!hasCam) reqCam();
    if (!hasMic) reqMic();
  }, [hasCam, hasMic, reqCam, reqMic]);

  const startRecording = useCallback(async () => {
    if (!cameraRef.current || recording) return;
    setElapsed(0);
    setRecording(true);
    timerRef.current = setInterval(() => setElapsed((e) => e + 1), 1000);

    cameraRef.current.startRecording({
      // Match web-style MP4 + H.264 so server FFmpeg/Whisper pipeline is more likely to succeed
      // (iOS default .mov often hit backend "Processing will complete shortly" without DB AI update).
      fileType: 'mp4',
      videoCodec: 'h264',
      onRecordingFinished: (video: VideoFile) => {
        if (timerRef.current) clearInterval(timerRef.current);
        setRecording(false);
        onVideoReady(video.path);
      },
      onRecordingError: (err) => {
        if (timerRef.current) clearInterval(timerRef.current);
        setRecording(false);
        Alert.alert('Recording Error', String(err.message));
      },
    });
  }, [recording, onVideoReady]);

  const stopRecording = useCallback(async () => {
    if (cameraRef.current && recording) {
      await cameraRef.current.stopRecording();
    }
  }, [recording]);

  const fmtTime = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  if (!hasCam || !hasMic) {
    return (
      <View style={camStyles.permWrap}>
        <View style={camStyles.permIcon}>
          <IconMic color="#7C3AED" size={36} />
        </View>
        <Text style={camStyles.permTitle}>Permissions Required</Text>
        <Text style={camStyles.permText}>
          Camera and microphone access is needed to record your introduction video.
        </Text>
        <Pressable style={camStyles.permBtn} onPress={() => { reqCam(); reqMic(); }}>
          <Text style={camStyles.permBtnText}>Grant Permissions</Text>
        </Pressable>
      </View>
    );
  }

  if (!device) {
    return (
      <View style={camStyles.permWrap}>
        <ActivityIndicator color="#7C3AED" size="large" />
        <Text style={camStyles.permText}>Starting front camera…</Text>
      </View>
    );
  }

  return (
    <View style={camStyles.root}>
      {/* Full-screen camera */}
      <Camera
        ref={cameraRef}
        device={device}
        isActive
        video
        audio
        style={camStyles.camera}
      />

      {/* Top bar: close + timer */}
      <View style={camStyles.topBar}>
        <Pressable style={camStyles.topBtn} onPress={onCancel}>
          <IconClose color="#fff" size={22} />
        </Pressable>

        {recording ? (
          <View style={camStyles.recBadge}>
            <View style={camStyles.recDotPulse} />
            <Text style={camStyles.recBadgeText}>{fmtTime(elapsed)}</Text>
          </View>
        ) : (
          <View style={camStyles.tipBadge}>
            <Text style={camStyles.tipBadgeText}>Front Camera</Text>
          </View>
        )}

        {/* Spacer to balance close button */}
        <View style={{ width: 44 }} />
      </View>

      {/* Hint text while idle */}
      {!recording && (
        <View style={camStyles.hintWrap}>
          <Text style={camStyles.hintText}>Tap the button below to start recording</Text>
        </View>
      )}

      {/* Bottom controls */}
      <View style={camStyles.bottomBar}>
        {/* Prompt pills */}
        {!recording && (
          <View style={camStyles.promptRow}>
            {['Introduce yourself', 'Share your goals', 'Describe your skills'].map((p) => (
              <View key={p} style={camStyles.promptPill}>
                <Text style={camStyles.promptPillText}>{p}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Record / Stop button */}
        <View style={camStyles.recordRow}>
          {recording ? (
            <Pressable style={camStyles.stopBtn} onPress={stopRecording}>
              <View style={camStyles.stopSquare} />
            </Pressable>
          ) : (
            <Pressable style={camStyles.recordBtn} onPress={startRecording}>
              <View style={camStyles.recordInner} />
            </Pressable>
          )}
        </View>
        <Text style={camStyles.recordLabel}>
          {recording ? 'Tap to stop recording' : 'Tap to record'}
        </Text>
      </View>
    </View>
  );
}

// ─── AiCommunicationScreen ────────────────────────────────────────────────────
export function AiCommunicationScreen() {
  const navigation = useNavigation<any>();
  const dispatch = useAppDispatch();
  const { snackbar, showSnackbar } = useSnackbar();

  const user = useAppSelector((s) => s.auth.user);
  const ilearnUser = useAppSelector((s) => s.auth.ilearnUser) as Record<string, unknown> | null;
  const { aiResult, aiLoading, aiUploading, aiUploadProgress, aiError } =
    useAppSelector((s) => s.selfDiscovery);

  const [showCamera, setShowCamera] = useState(false);
  // Track that upload completed so results panel shows even if comunicationVideoURL is null
  const [uploadDone, setUploadDone] = useState(false);

  /** Same id the web app sends: iBridge user _id (JWT subject), not iLearn-only id */
  const matrixUserId =
    user?._id ||
    (typeof ilearnUser?._id === 'string' ? ilearnUser._id : undefined) ||
    (typeof (ilearnUser?.user as Record<string, unknown> | undefined)?._id === 'string'
      ? ((ilearnUser?.user as Record<string, unknown>)._id as string)
      : undefined) ||
    '';

  useEffect(() => {
    if (matrixUserId) dispatch(fetchAiCommunicationResult(matrixUserId));
  }, [dispatch, matrixUserId]);

  /**
   * Do not hide the insights panel while refetching after upload — `aiLoading` would
   * otherwise clear `showResults` and briefly show neither results nor the record CTA.
   */
  const showResults =
    !aiUploading &&
    (uploadDone ||
      (!aiLoading && !!aiResult?.comunicationVideoURL));

  const handleVideoReady = useCallback(
    async (path: string) => {
      setShowCamera(false);
      if (!matrixUserId) {
        showSnackbar('Could not determine your account. Please sign in again.', 'error');
        return;
      }

      const normalizedPath = path.startsWith('file://') ? path : `file://${path}`;
      if (__DEV__) {
        console.warn('[AIComm] screen: dispatch upload', {
          pathTail: normalizedPath.slice(-48),
          userIdTail: matrixUserId.slice(-6),
        });
      }
      const uploadResult = await dispatch(
        uploadCommunicationVideo({
          videoPath: normalizedPath,
          userId: matrixUserId,
          onProgress: (pct) => dispatch(setAiUploadProgress(pct)),
        }),
      );

      if (uploadCommunicationVideo.fulfilled.match(uploadResult)) {
        if (__DEV__) {
          console.warn('[AIComm] screen: upload fulfilled', {
            hasVideo: !!(uploadResult.payload as { comunicationVideoURL?: string })?.comunicationVideoURL,
            hasFeedback: !!(uploadResult.payload as { aiFeedbackResponse?: string })?.aiFeedbackResponse,
          });
        }
        setUploadDone(true);
        showSnackbar('Video uploaded! Loading your feedback…', 'success');
        // Do not dispatch fetchAiCommunicationResult here — it would overwrite Redux with a
        // stale GET row (old video URL + old AI) before the DB matches this upload. The thunk
        // already merges getUserMatrixScore + polls until AI fields exist.
      } else {
        showSnackbar(
          (uploadResult.payload as string) || 'Upload failed. Please try again.',
          'error',
        );
      }
    },
    [dispatch, matrixUserId, showSnackbar],
  );

  const handleRecordAgain = () => {
    dispatch(resetAiResult());
    setUploadDone(false);
    setShowCamera(true);
  };

  // Show inline camera
  if (showCamera) {
    return (
      <View style={{ flex: 1 }}>
        <InAppRecorder
          onVideoReady={handleVideoReady}
          onCancel={() => setShowCamera(false)}
        />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="AI Communication"
        subtitle="Improve your communication"
        onBack={() => navigation.navigate(RouteNames.SelfDiscovery)}
      />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>

        <GuidelinePanel />

        {/* Full-screen loader only while uploading, or while fetching before we have any video URL */}
        {(aiUploading || (aiLoading && !aiResult?.comunicationVideoURL)) && (
          <View style={styles.uploadCard}>
            <ActivityIndicator color="#7C3AED" size="large" />
            <Text style={styles.uploadTitle}>
              {aiUploading ? 'Uploading & Analysing…' : 'Loading your results…'}
            </Text>
            {aiUploading && aiUploadProgress > 0 && (
              <>
                <View style={styles.uploadBarBg}>
                  <View style={[styles.uploadBarFill, { width: `${aiUploadProgress}%` }]} />
                </View>
                <Text style={styles.uploadPct}>{aiUploadProgress}%</Text>
              </>
            )}
            <Text style={styles.uploadSub}>
              {aiUploading
                ? 'Our AI is analysing your communication style. This may take a minute…'
                : 'Fetching your AI feedback…'}
            </Text>
          </View>
        )}

        {/* Error inline card */}
        {!!aiError && !aiUploading && !aiLoading && (
          <View style={styles.errorCard}>
            <Text style={styles.errorText}>{aiError}</Text>
            <Pressable style={styles.retryBtn} onPress={() => setShowCamera(true)}>
              <Text style={styles.retryBtnText}>Try Again</Text>
            </Pressable>
          </View>
        )}

        {/* Results — shown after upload or when existing result found */}
        {showResults && !aiError && (
          <AiResultsPanel
            result={aiResult ?? {}}
            onRecordAgain={handleRecordAgain}
            onRefreshStatus={
              matrixUserId ? () => dispatch(fetchAiCommunicationResult(matrixUserId)) : undefined
            }
          />
        )}

        {/* Record CTA — only shown when no result and not uploading */}
        {!showResults && !aiUploading && !aiLoading && !aiError && (
          <Pressable style={styles.recordCta} onPress={() => setShowCamera(true)}>
            <View style={styles.recordCtaIcon}>
              <IconVideo color="#7C3AED" size={36} />
            </View>
            <Text style={styles.recordCtaTitle}>Record Your Introduction</Text>
            <Text style={styles.recordCtaSub}>
              Record a 1–3 minute video introducing yourself. Our AI will analyse
              your communication style and provide personalised feedback.
            </Text>
            <View style={[styles.ctaBtn, { backgroundColor: '#7C3AED' }]}>
              <IconVideo color="#fff" size={18} />
              <Text style={styles.ctaBtnText}>Start Recording</Text>
            </View>
          </Pressable>
        )}
      </ScrollView>

      <Snackbar {...snackbar} />
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.md, paddingBottom: 32, gap: 14 },

  guideCard: { backgroundColor: '#fff', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E8EDF5' },
  guideTitle: { fontFamily: typography.bold, fontSize: 14, color: colors.textPrimary, marginBottom: 8 },
  guideRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 6 },
  guideDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary, marginTop: 7 },
  guideText: { fontFamily: typography.regular, fontSize: 13, color: colors.textSecondary, flex: 1, lineHeight: 19 },
  guideTip: { marginTop: 12, backgroundColor: '#EBF0FF', borderLeftWidth: 4, borderLeftColor: '#3758F9', borderTopRightRadius: 8, borderBottomRightRadius: 8, paddingVertical: 8, paddingHorizontal: 12 },
  guideTipText: { fontFamily: typography.regular, fontSize: 12, color: '#3758F9', lineHeight: 18 },

  recordCta: { backgroundColor: '#fff', borderRadius: 18, padding: 24, borderWidth: 1, borderColor: '#E8EDF5', alignItems: 'center', gap: 12 },
  recordCtaIcon: { width: 80, height: 80, borderRadius: 20, backgroundColor: '#EDE9FE', alignItems: 'center', justifyContent: 'center' },
  recordCtaTitle: { fontFamily: typography.bold, fontSize: 18, color: colors.textPrimary, textAlign: 'center' },
  recordCtaSub: { fontFamily: typography.regular, fontSize: 13, color: colors.textSecondary, textAlign: 'center', lineHeight: 20 },
  ctaBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 14, paddingHorizontal: 28, borderRadius: 12, marginTop: 4 },
  ctaBtnText: { fontFamily: typography.semiBold, fontSize: 14, color: '#fff' },

  uploadCard: { backgroundColor: '#fff', borderRadius: 16, padding: 24, alignItems: 'center', gap: 12, borderWidth: 1, borderColor: '#E8EDF5' },
  uploadTitle: { fontFamily: typography.bold, fontSize: 16, color: '#7C3AED', textAlign: 'center' },
  uploadBarBg: { width: '100%', height: 8, backgroundColor: '#EDE9FE', borderRadius: 4, overflow: 'hidden' },
  uploadBarFill: { height: '100%', backgroundColor: '#7C3AED', borderRadius: 4 },
  uploadPct: { fontFamily: typography.bold, fontSize: 14, color: '#7C3AED' },
  uploadSub: { fontFamily: typography.regular, fontSize: 13, color: colors.textSecondary, textAlign: 'center', lineHeight: 19 },

  errorCard: { backgroundColor: '#FEF2F2', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#FECACA', gap: 10 },
  errorText: { fontFamily: typography.regular, fontSize: 13, color: '#DC2626', lineHeight: 19 },
  retryBtn: { alignSelf: 'flex-start', backgroundColor: '#DC2626', borderRadius: 8, paddingVertical: 8, paddingHorizontal: 14 },
  retryBtnText: { fontFamily: typography.semiBold, fontSize: 13, color: '#fff' },

  resultsWrap: { gap: 14 },
  resultsHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  resultsHeading: { fontFamily: typography.bold, fontSize: 18, color: colors.textPrimary, flex: 1 },
  recordAgainBtnInline: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: '#7C3AED' },
  recordAgainTextInline: { fontFamily: typography.semiBold, fontSize: 12, color: '#7C3AED' },

  processingCard: { backgroundColor: '#F5F3FF', borderRadius: 12, padding: 16, alignItems: 'center', borderWidth: 1, borderColor: '#DDD6FE' },
  processingTitle: { fontFamily: typography.semiBold, fontSize: 14, color: '#7C3AED', marginBottom: 4 },
  processingSub: { fontFamily: typography.regular, fontSize: 12, color: colors.textSecondary, textAlign: 'center', lineHeight: 18 },
  refreshStatusBtn: {
    marginTop: 12,
    backgroundColor: '#7C3AED',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 10,
  },
  refreshStatusBtnTxt: { fontFamily: typography.semiBold, fontSize: 14, color: '#fff' },

  scoreRingWrap: { alignItems: 'center', gap: 6 },
  scoreRing: { width: 100, height: 100, borderRadius: 50, borderWidth: 6, alignItems: 'center', justifyContent: 'center' },
  scoreRingNum: { fontFamily: typography.bold, fontSize: 28 },
  scoreRingLabel: { fontFamily: typography.regular, fontSize: 11, color: colors.textSecondary },
  scoreRingTitle: { fontFamily: typography.semiBold, fontSize: 14 },

  mediaBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 13, paddingHorizontal: 20, borderRadius: 12 },
  mediaBtnText: { fontFamily: typography.semiBold, fontSize: 14, color: '#fff' },

  feedbackCard: { backgroundColor: '#fff', borderRadius: 14, padding: 14, borderLeftWidth: 4, borderLeftColor: '#7C3AED', borderWidth: 1, borderColor: '#E8EDF5' },
  feedbackLabel: { fontFamily: typography.bold, fontSize: 13, color: '#7C3AED', marginBottom: 6 },
  feedbackText: { fontFamily: typography.regular, fontSize: 13, color: colors.textSecondary, lineHeight: 20 },

  recordAgainBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 13, paddingHorizontal: 20, borderRadius: 12, borderWidth: 1.5, borderColor: '#7C3AED', backgroundColor: '#fff' },
  recordAgainText: { fontFamily: typography.semiBold, fontSize: 14, color: '#7C3AED' },

  modalClose: { position: 'absolute', top: 48, right: 16, zIndex: 10, backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 20, padding: 8 },

  audioModalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 24 },
  audioModalCard: { backgroundColor: '#fff', borderRadius: 18, padding: 20, gap: 12 },
  audioModalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 8,
  },
  audioModalTitle: { fontFamily: typography.bold, fontSize: 16, color: colors.textPrimary, textAlign: 'center' },
  audioCloseBtn: { backgroundColor: colors.primary, borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  audioCloseBtnText: { fontFamily: typography.semiBold, fontSize: 14, color: '#fff' },

});

// ─── Modern camera styles ──────────────────────────────────────────────────────
const camStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  camera: { ...StyleSheet.absoluteFillObject },

  // Top bar
  topBar: {
    position: 'absolute',
    top: 0, left: 0, right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 52,
    paddingHorizontal: 20,
    paddingBottom: 16,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  topBtn: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center', justifyContent: 'center',
  },
  recBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 7,
    backgroundColor: 'rgba(239,68,68,0.85)',
    borderRadius: 20, paddingHorizontal: 14, paddingVertical: 7,
  },
  recDotPulse: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#fff' },
  recBadgeText: { fontFamily: typography.bold, fontSize: 15, color: '#fff', letterSpacing: 1 },
  tipBadge: {
    backgroundColor: 'rgba(124,58,237,0.75)',
    borderRadius: 20, paddingHorizontal: 14, paddingVertical: 6,
  },
  tipBadgeText: { fontFamily: typography.semiBold, fontSize: 12, color: '#fff' },

  // Hint
  hintWrap: {
    position: 'absolute',
    top: '42%', left: 0, right: 0,
    alignItems: 'center',
  },
  hintText: {
    fontFamily: typography.regular, fontSize: 14,
    color: 'rgba(255,255,255,0.7)',
    backgroundColor: 'rgba(0,0,0,0.4)',
    paddingHorizontal: 18, paddingVertical: 8,
    borderRadius: 20,
  },

  // Bottom bar
  bottomBar: {
    position: 'absolute',
    bottom: 0, left: 0, right: 0,
    alignItems: 'center',
    paddingBottom: 48,
    paddingTop: 20,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  promptRow: {
    flexDirection: 'row', flexWrap: 'wrap',
    justifyContent: 'center', gap: 8, marginBottom: 24,
    paddingHorizontal: 20,
  },
  promptPill: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 14, paddingVertical: 6,
  },
  promptPillText: { fontFamily: typography.regular, fontSize: 12, color: 'rgba(255,255,255,0.85)' },

  recordRow: { marginBottom: 12, alignItems: 'center' },
  recordBtn: {
    width: 80, height: 80, borderRadius: 40,
    borderWidth: 4, borderColor: '#fff',
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  recordInner: { width: 58, height: 58, borderRadius: 29, backgroundColor: '#EF4444' },
  stopBtn: {
    width: 80, height: 80, borderRadius: 40,
    borderWidth: 4, borderColor: '#EF4444',
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(239,68,68,0.15)',
  },
  stopSquare: { width: 30, height: 30, borderRadius: 6, backgroundColor: '#EF4444' },
  recordLabel: {
    fontFamily: typography.regular, fontSize: 13,
    color: 'rgba(255,255,255,0.7)',
  },

  // Permissions
  permWrap: { flex: 1, backgroundColor: '#0F0A1E', alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16 },
  permIcon: { width: 80, height: 80, borderRadius: 20, backgroundColor: '#1E1040', alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  permTitle: { fontFamily: typography.bold, fontSize: 18, color: '#fff' },
  permText: { fontFamily: typography.regular, fontSize: 14, color: 'rgba(255,255,255,0.6)', textAlign: 'center', lineHeight: 21 },
  permBtn: { backgroundColor: '#7C3AED', borderRadius: 12, paddingVertical: 13, paddingHorizontal: 32 },
  permBtnText: { fontFamily: typography.semiBold, fontSize: 15, color: '#fff' },
});
