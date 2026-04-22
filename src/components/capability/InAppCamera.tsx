import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
  useMicrophonePermission,
} from 'react-native-vision-camera';
import { WebView } from 'react-native-webview';
import { typography } from '../../theme/typography';
import { colors } from '../../theme/colors';
import { IconRefresh, IconClose, IconBan, IconCamera } from '../icons/EducationIcons';

// ─── Types ────────────────────────────────────────────────────────────────────

export type RecordedVideo = {
  uri: string;
  type: string;
  name: string;
};

interface InAppCameraProps {
  visible: boolean;
  onClose: () => void;
  onVideoReady: (video: RecordedVideo) => void;
}

// ─── Timer helper ─────────────────────────────────────────────────────────────

function fmtSecs(s: number) {
  return `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;
}

// ─── Preview screen ───────────────────────────────────────────────────────────

function VideoPreview({
  uri,
  onUse,
  onRetake,
}: {
  uri: string;
  onUse: () => void;
  onRetake: () => void;
}) {
  const html = `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<style>
  *{margin:0;padding:0;box-sizing:border-box;background:#000}
  html,body{width:100%;height:100%;display:flex;align-items:center;justify-content:center}
  video{width:100%;max-height:100vh;outline:none}
</style>
</head>
<body>
  <video controls autoplay playsinline>
    <source src="${uri}" type="video/mp4" />
  </video>
</body>
</html>`;

  return (
    <View style={S.previewWrap}>
      <StatusBar backgroundColor="#000" barStyle="light-content" />
      <WebView
        style={S.previewWebView}
        source={{ html, baseUrl: 'file:///' }}
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        javaScriptEnabled
        originWhitelist={['*', 'file://*']}
        allowFileAccess
        allowFileAccessFromFileURLs
        allowUniversalAccessFromFileURLs
        mixedContentMode="always"
      />
      <View style={S.previewBtnRow}>
        <Pressable
          style={({ pressed }) => [S.previewBtn, S.previewBtnRetake, pressed && { opacity: 0.8 }]}
          onPress={onRetake}
        >
          <Text style={S.previewBtnRetakeTxt}>Retake</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [S.previewBtn, S.previewBtnUse, pressed && { opacity: 0.85 }]}
          onPress={onUse}
        >
          <Text style={S.previewBtnUseTxt}>Use Video</Text>
        </Pressable>
      </View>
    </View>
  );
}

// ─── Main InAppCamera ─────────────────────────────────────────────────────────

export function InAppCamera({ visible, onClose, onVideoReady }: InAppCameraProps) {
  const [facing, setFacing] = useState<'front' | 'back'>('front');
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [permError, setPermError] = useState<string | null>(null);

  const cameraDevice = useCameraDevice(facing);
  const { hasPermission: hasCam,  requestPermission: reqCam  } = useCameraPermission();
  const { hasPermission: hasMic,  requestPermission: reqMic  } = useMicrophonePermission();

  const cameraRef = useRef<Camera>(null);
  const timerRef  = useRef<ReturnType<typeof setInterval> | null>(null);

  // Request permissions when modal opens
  useEffect(() => {
    if (!visible) return;
    (async () => {
      if (!hasCam)  { const ok = await reqCam();  if (!ok) { setPermError('Camera permission denied.'); return; } }
      if (!hasMic)  { const ok = await reqMic();  if (!ok) { setPermError('Microphone permission denied.'); return; } }
      setPermError(null);
    })();
  }, [visible, hasCam, hasMic, reqCam, reqMic]);

  // Cleanup on unmount / close
  useEffect(() => {
    if (!visible) {
      if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
      setRecording(false);
      setElapsed(0);
      setPreviewUri(null);
    }
  }, [visible]);

  const startRecording = useCallback(async () => {
    if (!cameraRef.current || recording) return;
    setElapsed(0);
    setRecording(true);
    timerRef.current = setInterval(() => setElapsed((t) => t + 1), 1000);
    cameraRef.current.startRecording({
      fileType: 'mp4',
      onRecordingFinished: (video) => {
        if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
        setRecording(false);
        setElapsed(0);
        setPreviewUri(`file://${video.path}`);
      },
      onRecordingError: () => {
        if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
        setRecording(false);
        setElapsed(0);
        setPermError('Recording failed. Please try again.');
      },
    });
  }, [recording]);

  const stopRecording = useCallback(async () => {
    if (!cameraRef.current || !recording) return;
    await cameraRef.current.stopRecording();
  }, [recording]);

  const handleUseVideo = () => {
    if (!previewUri) return;
    const fileName = `video_${Date.now()}.mp4`;
    onVideoReady({ uri: previewUri, type: 'video/mp4', name: fileName });
    onClose();
  };

  const handleRetake = () => {
    setPreviewUri(null);
  };

  if (!visible) return null;

  // ── Preview state ──
  if (previewUri) {
    return (
      <Modal visible transparent={false} animationType="slide" onRequestClose={() => { setPreviewUri(null); onClose(); }}>
        <VideoPreview uri={previewUri} onUse={handleUseVideo} onRetake={handleRetake} />
      </Modal>
    );
  }

  // ── Permission error ──
  if (permError) {
    return (
      <Modal visible transparent animationType="fade" onRequestClose={onClose}>
        <View style={S.errorOverlay}>
          <View style={S.errorCard}>
            <IconBan size={40} color={colors.error} />
            <Text style={S.errorTitle}>Permission Required</Text>
            <Text style={S.errorBody}>{permError}</Text>
            <Pressable style={S.errorBtn} onPress={onClose}>
              <Text style={S.errorBtnTxt}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    );
  }

  // ── No device yet ──
  if (!cameraDevice || !hasCam || !hasMic) {
    return (
      <Modal visible transparent animationType="fade" onRequestClose={onClose}>
        <View style={S.errorOverlay}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      </Modal>
    );
  }

  // ── Camera view ──
  return (
    <Modal visible transparent={false} animationType="slide" onRequestClose={onClose}>
      <StatusBar backgroundColor="#000" barStyle="light-content" />
      <View style={S.cameraWrap}>
        <Camera
          ref={cameraRef}
          style={S.camera}
          device={cameraDevice}
          isActive={visible && !previewUri}
          video
          audio
        />

        {/* Top bar — close + flip */}
        <View style={S.topBar}>
          <Pressable
            style={({ pressed }) => [S.iconBtn, pressed && { opacity: 0.7 }]}
            onPress={onClose}
          >
            <IconClose size={22} color="#FFFFFF" />
          </Pressable>

          {recording && (
            <View style={S.recPill}>
              <View style={S.recDot} />
              <Text style={S.recTime}>{fmtSecs(elapsed)}</Text>
            </View>
          )}

          <Pressable
            style={({ pressed }) => [S.iconBtn, pressed && { opacity: 0.7 }]}
            onPress={() => setFacing((f) => (f === 'back' ? 'front' : 'back'))}
            disabled={recording}
          >
            <View style={recording && { opacity: 0.3 }}>
              <IconRefresh size={22} color="#FFFFFF" />
            </View>
          </Pressable>
        </View>

        {/* Camera label */}
        <View style={S.facingLabel}>
          <View style={S.facingLabelInner}>
            <IconCamera size={16} color="#FFFFFF" />
            <Text style={S.facingLabelTxt}>
              {facing === 'front' ? 'Front camera' : 'Back camera'}
            </Text>
          </View>
        </View>

        {/* Record button */}
        <View style={S.bottomBar}>
          <Pressable
            style={({ pressed }) => [
              S.recordBtn,
              recording && S.recordBtnActive,
              pressed && { transform: [{ scale: 0.95 }] },
            ]}
            onPress={recording ? stopRecording : startRecording}
          >
            <View style={[S.recordInner, recording && S.recordInnerStop]} />
          </Pressable>
          <Text style={S.recordHint}>
            {recording ? 'Tap to stop' : 'Tap to record'}
          </Text>
        </View>
      </View>
    </Modal>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const S = StyleSheet.create({
  // Camera view
  cameraWrap: { flex: 1, backgroundColor: '#000' },
  camera:     { flex: 1 },

  topBar: {
    position: 'absolute',
    top: 0, left: 0, right: 0,
    paddingTop: 48,
    paddingHorizontal: 20,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  iconBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center', justifyContent: 'center',
  },
  recPill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
  },
  recDot: {
    width: 8, height: 8, borderRadius: 4,
    backgroundColor: '#EF4444',
  },
  recTime: { color: '#fff', fontSize: 13, fontFamily: typography.bold },

  facingLabel: {
    position: 'absolute',
    bottom: 140, left: 0, right: 0,
    alignItems: 'center',
  },
  facingLabelInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.3)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  facingLabelTxt: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 12,
    fontFamily: typography.regular,
  },

  bottomBar: {
    position: 'absolute',
    bottom: 40, left: 0, right: 0,
    alignItems: 'center', gap: 10,
  },
  recordBtn: {
    width: 76, height: 76, borderRadius: 38,
    borderWidth: 4, borderColor: '#fff',
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  recordBtnActive: { borderColor: '#EF4444' },
  recordInner: {
    width: 54, height: 54, borderRadius: 27,
    backgroundColor: '#EF4444',
  },
  recordInnerStop: {
    width: 28, height: 28, borderRadius: 6,
    backgroundColor: '#EF4444',
  },
  recordHint: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 12, fontFamily: typography.regular,
  },

  // Preview
  previewWrap: { flex: 1, backgroundColor: '#000' },
  previewWebView: { flex: 1 },
  previewBtnRow: {
    flexDirection: 'row', gap: 12,
    padding: 20, backgroundColor: '#111',
  },
  previewBtn: {
    flex: 1, paddingVertical: 14,
    borderRadius: 14, alignItems: 'center', justifyContent: 'center',
  },
  previewBtnRetake: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
  },
  previewBtnRetakeTxt: { color: '#fff', fontSize: 14, fontFamily: typography.semiBold },
  previewBtnUse:       { backgroundColor: colors.primary },
  previewBtnUseTxt:    { color: '#fff', fontSize: 14, fontFamily: typography.bold },

  // Error / loading
  errorOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.75)',
    alignItems: 'center', justifyContent: 'center', padding: 32,
  },
  errorCard: {
    backgroundColor: '#fff', borderRadius: 20, padding: 28,
    width: '100%', alignItems: 'center', gap: 10,
  },
  errorTitle: { fontSize: 17, fontFamily: typography.bold, color: '#111' },
  errorBody:  { fontSize: 13, fontFamily: typography.regular, color: '#6B7280', textAlign: 'center' },
  errorBtn: {
    marginTop: 6, backgroundColor: colors.primary,
    borderRadius: 12, paddingVertical: 12, paddingHorizontal: 32,
  },
  errorBtnTxt: { color: '#fff', fontFamily: typography.semiBold, fontSize: 14 },
});
