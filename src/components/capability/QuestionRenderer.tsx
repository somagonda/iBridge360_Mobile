import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import DocumentPicker from 'react-native-document-picker';
import { launchImageLibrary } from 'react-native-image-picker';
import { InAppCamera } from './InAppCamera';
import AudioRecorderPlayerClass from 'react-native-audio-recorder-player';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useAppDispatch } from '../../app/hooks';
import { uploadAudio, uploadFile, uploadVideo } from '../../features/capability/uploadSlice';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing, radius } from '../../theme/spacing';

// ─── Types ────────────────────────────────────────────────────────────────────

export type QuestionTypeName =
  | 'Single Choice'
  | 'Multiple Choice'
  | 'Free Text'
  | 'Voice'
  | 'Video'
  | 'Boolean'
  | 'File Upload'
  | 'Unknown';

export const QUESTION_TYPE_MAP: Record<number, QuestionTypeName> = {
  1: 'Single Choice',
  2: 'Multiple Choice',
  3: 'Free Text',
  4: 'Voice',
  5: 'Video',
  6: 'Boolean',
  7: 'File Upload',
};

export type Question = {
  id: number;
  question: string;
  description?: string;
  questiontype_id: number;
  choices?: Array<{ choice_id: number; choice: string }>;
  image_location?: string;
  audio_location?: string;
  video_location?: string;
};

export type QuestionAnswer = {
  choiceid: number;
  mchoice: string[];
  query: string;
  audio_location: string | null;
  video_location: string | null;
  file_location: string | null;
};

// ─── SVG Icons ────────────────────────────────────────────────────────────────

function IconMic({ color = '#fff', size = 20 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M12 1a4 4 0 0 1 4 4v6a4 4 0 0 1-8 0V5a4 4 0 0 1 4-4Z" fill={color} />
      <Path d="M19 10a7 7 0 0 1-14 0" stroke={color} strokeWidth="2" strokeLinecap="round" />
      <Path d="M12 19v4M8 23h8" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function IconStop({ color = '#fff', size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="4" y="4" width="16" height="16" rx="2" fill={color} />
    </Svg>
  );
}

function IconVideo({ color = '#fff', size = 20 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M15 10l4.553-2.276A1 1 0 0 1 21 8.723v6.554a1 1 0 0 1-1.447.894L15 14v-4Z" fill={color} />
      <Rect x="2" y="7" width="13" height="11" rx="2" fill={color} />
    </Svg>
  );
}

function IconFile({ color = '#fff', size = 20 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8L14 2Z" stroke={color} strokeWidth="2" strokeLinejoin="round" />
      <Path d="M14 2v6h6M8 12h8M8 16h4" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}

function IconCheck({ color = '#fff', size = 16 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M5 12l5 5L20 7" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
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

function IconPause({ color = '#fff', size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="6" y="4" width="4" height="16" rx="1" fill={color} />
      <Rect x="14" y="4" width="4" height="16" rx="1" fill={color} />
    </Svg>
  );
}

// ─── Option Label Helper ──────────────────────────────────────────────────────

const OPTION_LABELS = ['A', 'B', 'C', 'D', 'E', 'F'];

// ─── Single Choice ────────────────────────────────────────────────────────────

function SingleChoiceRenderer({
  choices,
  value,
  onChange,
}: {
  choices: Array<{ choice_id: number; choice: string }>;
  value: QuestionAnswer;
  onChange: (v: QuestionAnswer) => void;
}) {
  return (
    <View style={styles.optionList}>
      {choices.map((ch, i) => {
        const selected = value.choiceid === ch.choice_id;
        return (
          <Pressable
            key={ch.choice_id}
            style={({ pressed }) => [
              styles.optionRow,
              selected && styles.optionRowSelected,
              pressed && { opacity: 0.8 },
            ]}
            onPress={() => onChange({ ...value, choiceid: ch.choice_id })}
          >
            <View style={[styles.optionLabel, selected && styles.optionLabelSelected]}>
              {selected
                ? <IconCheck color="#fff" size={14} />
                : <Text style={[styles.optionLabelText, selected && { color: '#fff' }]}>{OPTION_LABELS[i] ?? String(i + 1)}</Text>}
            </View>
            <Text style={[styles.optionText, selected && styles.optionTextSelected]}>
              {ch.choice}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ─── Multiple Choice ──────────────────────────────────────────────────────────

function MultipleChoiceRenderer({
  choices,
  value,
  onChange,
}: {
  choices: Array<{ choice_id: number; choice: string }>;
  value: QuestionAnswer;
  onChange: (v: QuestionAnswer) => void;
}) {
  return (
    <View style={styles.optionList}>
      <Text style={styles.hintText}>Select all that apply</Text>
      {choices.map((ch, i) => {
        const id = String(ch.choice_id);
        const selected = value.mchoice.includes(id);
        return (
          <Pressable
            key={ch.choice_id}
            style={({ pressed }) => [
              styles.optionRow,
              selected && styles.optionRowSelected,
              pressed && { opacity: 0.8 },
            ]}
            onPress={() =>
              onChange({
                ...value,
                mchoice: selected
                  ? value.mchoice.filter((m) => m !== id)
                  : [...value.mchoice, id],
              })
            }
          >
            <View style={[styles.checkBox, selected && styles.checkBoxSelected]}>
              {selected && <IconCheck color="#fff" size={12} />}
            </View>
            <Text style={[styles.optionText, selected && styles.optionTextSelected]}>
              {ch.choice}
            </Text>
            <Text style={styles.optionBadge}>{OPTION_LABELS[i] ?? String(i + 1)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ─── Boolean / True–False ─────────────────────────────────────────────────────

function BooleanRenderer({
  choices,
  value,
  onChange,
}: {
  choices: Array<{ choice_id: number; choice: string }>;
  value: QuestionAnswer;
  onChange: (v: QuestionAnswer) => void;
}) {
  const boolChoices =
    choices.length >= 2
      ? choices.slice(0, 2)
      : [
          { choice_id: 1, choice: 'True' },
          { choice_id: 2, choice: 'False' },
        ];

  return (
    <View style={styles.boolRow}>
      {boolChoices.map((ch) => {
        const selected = value.choiceid === ch.choice_id;
        const isTrue = ch.choice.toLowerCase().includes('true') || ch.choice_id === boolChoices[0].choice_id;
        const bg = selected ? (isTrue ? '#16a34a' : '#dc2626') : '#F3F4F6';
        const textColor = selected ? '#fff' : colors.textPrimary;
        return (
          <Pressable
            key={ch.choice_id}
            style={({ pressed }) => [
              styles.boolBtn,
              { backgroundColor: bg, borderColor: selected ? bg : '#E5E7EB' },
              pressed && { opacity: 0.8 },
            ]}
            onPress={() => onChange({ ...value, choiceid: ch.choice_id })}
          >
            <Text style={[styles.boolText, { color: textColor }]}>{ch.choice}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ─── Free Text ────────────────────────────────────────────────────────────────

function FreeTextRenderer({
  value,
  onChange,
}: {
  value: QuestionAnswer;
  onChange: (v: QuestionAnswer) => void;
}) {
  return (
    <View>
      <TextInput
        style={styles.textArea}
        multiline
        placeholder="Write your answer here…"
        placeholderTextColor="#9CA3AF"
        value={value.query}
        onChangeText={(text) => onChange({ ...value, query: text })}
        textAlignVertical="top"
      />
      <Text style={styles.charCount}>{value.query.length} characters</Text>
    </View>
  );
}

// ─── Voice / Audio ────────────────────────────────────────────────────────────

type RecState = 'idle' | 'recording' | 'stopping' | 'uploading';
type PlayState = 'idle' | 'playing' | 'paused';

function formatSecs(secs: number) {
  const m = Math.floor(secs / 60).toString().padStart(2, '0');
  const s = (secs % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function formatMs(ms: number) {
  return formatSecs(Math.floor(ms / 1000));
}

function VoiceRenderer({
  value,
  onChange,
}: {
  value: QuestionAnswer;
  onChange: (v: QuestionAnswer) => void;
}) {
  const dispatch = useAppDispatch();

  // Separate instances: recorder for capturing, player for playback.
  // Both are nulled after use so native modules reset cleanly.
  const recorderRef = useRef<AudioRecorderPlayerClass | null>(null);
  const playerRef   = useRef<AudioRecorderPlayerClass | null>(null);
  const timerRef    = useRef<ReturnType<typeof setInterval> | null>(null);
  // Local file URI kept so playback works offline, even before server URL is used
  const localUriRef = useRef<string | null>(null);

  const [recState,  setRecState]  = useState<RecState>('idle');
  const [elapsed,   setElapsed]   = useState(0);
  const [recError,  setRecError]  = useState<string | null>(null);

  const [playState, setPlayState] = useState<PlayState>('idle');
  const [playPos,   setPlayPos]   = useState(0);   // ms
  const [playDur,   setPlayDur]   = useState(0);   // ms

  // Cleanup everything on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (recorderRef.current) {
        recorderRef.current.stopRecorder().catch(() => {});
        recorderRef.current.removeRecordBackListener();
        recorderRef.current = null;
      }
      if (playerRef.current) {
        playerRef.current.stopPlayer().catch(() => {});
        playerRef.current.removePlayBackListener();
        playerRef.current = null;
      }
    };
  }, []);

  // ── Playback helpers ────────────────────────────────────────────────────────

  const stopPlayback = async () => {
    if (playerRef.current) {
      try { await playerRef.current.stopPlayer(); } catch {}
      playerRef.current.removePlayBackListener();
      playerRef.current = null;
    }
    setPlayState('idle');
    setPlayPos(0);
  };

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
    // Fresh play — prefer local file (no network wait), fall back to server URL
    const audioUri = localUriRef.current ?? value.audio_location ?? '';
    if (!audioUri) return;
    try {
      playerRef.current = new AudioRecorderPlayerClass();
      playerRef.current.addPlayBackListener((e) => {
        setPlayPos(e.currentPosition);
        if (e.duration > 0) setPlayDur(e.duration);
        // Auto-stop when finished
        if (e.currentPosition > 0 && e.currentPosition >= e.duration) {
          playerRef.current?.removePlayBackListener();
          playerRef.current = null;
          setPlayState('idle');
          setPlayPos(0);
        }
      });
      await playerRef.current.startPlayer(audioUri);
      setPlayState('playing');
    } catch {
      playerRef.current = null;
      setRecError('Could not play audio.');
      setPlayState('idle');
    }
  };

  // ── Recording helpers ───────────────────────────────────────────────────────

  const startRecording = async () => {
    await stopPlayback();
    setRecError(null);
    localUriRef.current = null;
    setPlayPos(0);
    setPlayDur(0);
    try {
      recorderRef.current = new AudioRecorderPlayerClass();
      await recorderRef.current.startRecorder();
      setElapsed(0);
      setRecState('recording');
      timerRef.current = setInterval(() => setElapsed((t) => t + 1), 1000);
    } catch {
      recorderRef.current = null;
      setRecError('Could not start recording. Check microphone permission.');
      setRecState('idle');
    }
  };

  const stopAndUpload = async () => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    setRecState('stopping');
    try {
      const fileUri = await recorderRef.current!.stopRecorder();
      recorderRef.current!.removeRecordBackListener();
      recorderRef.current = null;
      localUriRef.current = fileUri; // keep for local playback

      setRecState('uploading');
      const result = await dispatch(
        uploadAudio({ uri: fileUri, type: 'audio/mp4', name: 'answer-audio.m4a' }),
      );
      if (uploadAudio.fulfilled.match(result)) {
        onChange({ ...value, audio_location: result.payload });
        setPlayState('idle');
        setPlayPos(0);
      } else {
        setRecError('Upload failed. Please try recording again.');
      }
    } catch {
      recorderRef.current = null;
      setRecError('Something went wrong. Please try again.');
    } finally {
      setRecState('idle');
    }
  };

  // ── Derived ─────────────────────────────────────────────────────────────────

  const busy       = recState === 'stopping' || recState === 'uploading';
  const isRecording = recState === 'recording';
  const hasAudio   = !!value.audio_location;
  const progress   = playDur > 0 ? Math.min(playPos / playDur, 1) : 0;

  return (
    <View style={styles.mediaBox}>
      {/* Icon */}
      <View style={styles.mediaIconWrap}>
        <IconMic
          color={isRecording ? '#dc2626' : playState === 'playing' ? '#16a34a' : colors.primary}
          size={32}
        />
      </View>

      {/* Title */}
      <Text style={styles.mediaTitle}>
        {isRecording
          ? `Recording…  ${formatSecs(elapsed)}`
          : recState === 'stopping'  ? 'Stopping…'
          : recState === 'uploading' ? 'Uploading audio…'
          : hasAudio                 ? 'Audio ready'
          : 'Record your answer'}
      </Text>

      <Text style={styles.mediaSub}>
        {isRecording
          ? 'Tap Stop when finished'
          : hasAudio
          ? 'Preview below, then submit or record again'
          : 'Tap the button below to start recording'}
      </Text>

      {/* ── Audio Player (shown only after upload) ────────────────────────── */}
      {hasAudio && recState === 'idle' && (
        <View style={styles.audioPlayer}>
          {/* Uploaded badge */}
          <View style={styles.uploadedBadge}>
            <View style={styles.uploadedBadgeInner}>
              <IconCheck size={12} color="#15803D" />
              <Text style={styles.uploadedBadgeText}>Audio uploaded</Text>
            </View>
          </View>

          {/* Controls row */}
          <View style={styles.playerRow}>
            {/* Play / Pause button */}
            <Pressable
              style={({ pressed }) => [
                styles.playBtn,
                playState === 'playing' && styles.playBtnActive,
                pressed && { opacity: 0.8 },
              ]}
              onPress={togglePlay}
            >
              {playState === 'playing'
                ? <IconPause color="#fff" size={14} />
                : <IconPlay  color="#fff" size={14} />}
            </Pressable>

            {/* Progress + timers */}
            <View style={styles.progressWrap}>
              <View style={styles.progressBg}>
                <View style={[styles.progressFill, { width: `${progress * 100}%` as unknown as number }]} />
              </View>
              <View style={styles.playerTimerRow}>
                <Text style={styles.playerTimerTxt}>{formatMs(playPos)}</Text>
                <Text style={styles.playerTimerTxt}>{formatMs(playDur)}</Text>
              </View>
            </View>
          </View>
        </View>
      )}

      {/* Error */}
      {recError ? (
        <View style={styles.recErrorBox}>
          <Text style={styles.recErrorTxt}>{recError}</Text>
        </View>
      ) : null}

      {/* Record / Stop button */}
      <Pressable
        style={({ pressed }) => [
          styles.mediaBtn,
          isRecording && styles.mediaBtnStop,
          pressed && { opacity: 0.8 },
        ]}
        onPress={isRecording ? stopAndUpload : startRecording}
        disabled={busy}
      >
        {busy ? (
          <ActivityIndicator color="#fff" size="small" />
        ) : (
          <>
            {isRecording
              ? <IconStop color="#fff" size={18} />
              : <IconMic  color="#fff" size={18} />}
            <Text style={styles.mediaBtnText}>
              {isRecording ? 'Stop Recording' : hasAudio ? 'Record Again' : 'Start Recording'}
            </Text>
          </>
        )}
      </Pressable>
    </View>
  );
}

// ─── Video ────────────────────────────────────────────────────────────────────

function VideoRenderer({
  value,
  onChange,
}: {
  value: QuestionAnswer;
  onChange: (v: QuestionAnswer) => void;
}) {
  const dispatch = useAppDispatch();
  const [uploading, setUploading]       = useState(false);
  const [videoError, setVideoError]     = useState<string | null>(null);
  const [cameraOpen, setCameraOpen]     = useState(false);

  const uploadUri = async (uri: string, type: string, name: string) => {
    setVideoError(null);
    setUploading(true);
    const result = await dispatch(uploadVideo({ uri, type, name }));
    setUploading(false);
    if (uploadVideo.fulfilled.match(result)) {
      onChange({ ...value, video_location: result.payload });
    } else {
      setVideoError('Upload failed. Please try again.');
    }
  };

  const pickFromGallery = async () => {
    try {
      const response = await launchImageLibrary({ mediaType: 'video', selectionLimit: 1 });
      if (response.didCancel || response.errorCode) return;
      const asset = response.assets?.[0];
      if (asset?.uri) {
        uploadUri(asset.uri, asset.type ?? 'video/mp4', asset.fileName ?? 'video.mp4');
      }
    } catch {
      setVideoError('Could not open gallery. Please try again.');
    }
  };

  const hasVideo = !!value.video_location;

  return (
    <>
      {/* In-app camera */}
      <InAppCamera
        visible={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onVideoReady={(video) => {
          setCameraOpen(false);
          uploadUri(video.uri, video.type, video.name);
        }}
      />

      <View style={styles.mediaBox}>
        <View style={styles.mediaIconWrap}>
          <IconVideo color={hasVideo ? colors.primary : '#9CA3AF'} size={32} />
        </View>

        <Text style={styles.mediaTitle}>
          {uploading ? 'Uploading video…' : hasVideo ? 'Video uploaded!' : 'Record or upload a video'}
        </Text>
        <Text style={styles.mediaSub}>
          {hasVideo
            ? 'Tap below to replace with a new recording or file'
            : 'Record with your camera or choose from gallery'}
        </Text>

        {hasVideo && !uploading && (
          <View style={styles.uploadedBadge}>
            <View style={styles.uploadedBadgeInner}>
              <IconCheck size={12} color="#15803D" />
              <Text style={styles.uploadedBadgeText}>Video uploaded</Text>
            </View>
          </View>
        )}

        {videoError ? (
          <View style={styles.recErrorBox}>
            <Text style={styles.recErrorTxt}>{videoError}</Text>
          </View>
        ) : null}

        {/* Two action buttons */}
        <View style={styles.videoBtnRow}>
          <Pressable
            style={({ pressed }) => [styles.videoBtnHalf, styles.videoBtnCamera, pressed && { opacity: 0.8 }]}
            onPress={() => setCameraOpen(true)}
            disabled={uploading}
          >
            {uploading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                <IconVideo color="#fff" size={16} />
                <Text style={styles.mediaBtnText}>Record Video</Text>
              </>
            )}
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.videoBtnHalf, styles.videoBtnGallery, pressed && { opacity: 0.8 }]}
            onPress={pickFromGallery}
            disabled={uploading}
          >
            <IconFile color={colors.primary} size={16} />
            <Text style={[styles.mediaBtnText, { color: colors.primary }]}>
              {hasVideo ? 'Replace' : 'Gallery'}
            </Text>
          </Pressable>
        </View>
      </View>
    </>
  );
}

// ─── File Upload ──────────────────────────────────────────────────────────────

function FileUploadRenderer({
  value,
  onChange,
}: {
  value: QuestionAnswer;
  onChange: (v: QuestionAnswer) => void;
}) {
  const dispatch = useAppDispatch();
  const [uploading, setUploading] = useState(false);

  const pickFile = async () => {
    try {
      const file = await DocumentPicker.pickSingle({
        type: [DocumentPicker.types.allFiles],
      });
      setUploading(true);
      const result = await dispatch(
        uploadFile({
          uri: file.uri,
          type: file.type ?? 'application/octet-stream',
          name: file.name ?? 'file',
        }),
      );
      setUploading(false);
      if (uploadFile.fulfilled.match(result)) {
        onChange({ ...value, file_location: result.payload });
      }
    } catch (err) {
      if (DocumentPicker.isCancel(err)) return; // user dismissed — no error
      setUploading(false);
    }
  };

  return (
    <View style={styles.mediaBox}>
      <View style={styles.mediaIconWrap}>
        <IconFile color={value.file_location ? colors.primary : '#9CA3AF'} size={32} />
      </View>
      <Text style={styles.mediaTitle}>
        {value.file_location ? 'File uploaded' : 'Upload a file'}
      </Text>
      <Text style={styles.mediaSub}>
        {value.file_location ? 'Tap to replace the file' : 'Choose any file from your device'}
      </Text>
      {value.file_location && (
        <View style={styles.uploadedBadge}>
          <View style={styles.uploadedBadgeInner}>
            <IconCheck size={12} color="#15803D" />
            <Text style={styles.uploadedBadgeText}>File uploaded</Text>
          </View>
        </View>
      )}
      <Pressable
        style={({ pressed }) => [styles.mediaBtn, pressed && { opacity: 0.8 }]}
        onPress={pickFile}
        disabled={uploading}
      >
        {uploading ? (
          <ActivityIndicator color="#fff" size="small" />
        ) : (
          <>
            <IconFile color="#fff" size={18} />
            <Text style={styles.mediaBtnText}>
              {value.file_location ? 'Replace File' : 'Choose File'}
            </Text>
          </>
        )}
      </Pressable>
    </View>
  );
}

// ─── Main Renderer ────────────────────────────────────────────────────────────

export function QuestionRenderer({
  question,
  value,
  onChange,
}: {
  question: Question;
  value: QuestionAnswer;
  onChange: (v: QuestionAnswer) => void;
}) {
  const choices = Array.isArray(question.choices) ? question.choices : [];
  const { questiontype_id } = question;

  if (questiontype_id === 1) {
    return <SingleChoiceRenderer choices={choices} value={value} onChange={onChange} />;
  }
  if (questiontype_id === 2) {
    return <MultipleChoiceRenderer choices={choices} value={value} onChange={onChange} />;
  }
  if (questiontype_id === 3) {
    return <FreeTextRenderer value={value} onChange={onChange} />;
  }
  if (questiontype_id === 4) {
    return <VoiceRenderer value={value} onChange={onChange} />;
  }
  if (questiontype_id === 5) {
    return <VideoRenderer value={value} onChange={onChange} />;
  }
  if (questiontype_id === 6) {
    return <BooleanRenderer choices={choices} value={value} onChange={onChange} />;
  }
  if (questiontype_id === 7) {
    return <FileUploadRenderer value={value} onChange={onChange} />;
  }

  // Fallback: free text
  return <FreeTextRenderer value={value} onChange={onChange} />;
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  // Options
  optionList: {
    gap: 10,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: radius.lg,
    backgroundColor: '#FAFAFA',
  },
  optionRowSelected: {
    borderColor: colors.primary,
    backgroundColor: '#EEF3FF',
  },
  optionLabel: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    flexShrink: 0,
  },
  optionLabelSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  optionLabelText: {
    fontSize: 12,
    fontFamily: typography.bold,
    color: '#6B7280',
  },
  optionText: {
    flex: 1,
    fontSize: 15,
    fontFamily: typography.regular,
    color: colors.textPrimary,
    lineHeight: 22,
  },
  optionTextSelected: {
    color: colors.primary,
    fontFamily: typography.semiBold,
  },
  optionBadge: {
    fontSize: 11,
    fontFamily: typography.semiBold,
    color: '#9CA3AF',
  },
  hintText: {
    fontSize: 12,
    fontFamily: typography.regular,
    color: '#6B7280',
    marginBottom: 2,
  },
  checkBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  checkBoxSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  // Boolean
  boolRow: {
    flexDirection: 'row',
    gap: 12,
  },
  boolBtn: {
    flex: 1,
    paddingVertical: 20,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boolText: {
    fontSize: 17,
    fontFamily: typography.bold,
    letterSpacing: 0.3,
  },
  // Free Text
  textArea: {
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: radius.lg,
    minHeight: 140,
    padding: 14,
    backgroundColor: '#FAFAFA',
    fontSize: 15,
    fontFamily: typography.regular,
    color: colors.textPrimary,
    lineHeight: 22,
  },
  charCount: {
    textAlign: 'right',
    fontSize: 11,
    color: '#9CA3AF',
    marginTop: 4,
    fontFamily: typography.regular,
  },
  // Media (Voice/Video/File)
  mediaBox: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.md,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: radius.lg,
    backgroundColor: '#FAFAFA',
    gap: 8,
  },
  mediaIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#EEF3FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  mediaTitle: {
    fontSize: 15,
    fontFamily: typography.semiBold,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  mediaSub: {
    fontSize: 12,
    fontFamily: typography.regular,
    color: '#6B7280',
    textAlign: 'center',
  },
  uploadedBadge: {
    backgroundColor: '#F0FDF4',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  uploadedBadgeInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  uploadedBadgeText: {
    fontSize: 12,
    fontFamily: typography.semiBold,
    color: '#16a34a',
  },
  mediaBtn: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: radius.lg,
    minWidth: 160,
    justifyContent: 'center',
  },
  videoBtnRow: {
    flexDirection: 'row',
    gap: 10,
    alignSelf: 'stretch',
  },
  videoBtnHalf: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: radius.lg,
    minHeight: 46,
  },
  videoBtnCamera: {
    backgroundColor: colors.primary,
  },
  videoBtnGallery: {
    backgroundColor: '#EEF3FF',
    borderWidth: 1.5,
    borderColor: '#C7D8FF',
  },
  mediaBtnStop: {
    backgroundColor: '#dc2626',
  },
  mediaBtnText: {
    color: '#fff',
    fontSize: 14,
    fontFamily: typography.semiBold,
  },
  // Audio player
  audioPlayer: {
    alignSelf: 'stretch',
    gap: 10,
    alignItems: 'center',
  },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    gap: 10,
    backgroundColor: '#F0F5FF',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#D1E0FF',
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  playBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  playBtnActive: {
    backgroundColor: '#16a34a',
  },
  progressWrap: {
    flex: 1,
    gap: 4,
  },
  progressBg: {
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D1E0FF',
    overflow: 'hidden',
  },
  progressFill: {
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.primary,
  },
  playerTimerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  playerTimerTxt: {
    fontSize: 10,
    fontFamily: typography.regular,
    color: '#6B7280',
  },
  recErrorBox: {
    backgroundColor: '#FEF2F2',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignSelf: 'stretch',
  },
  recErrorTxt: {
    fontSize: 12,
    fontFamily: typography.regular,
    color: '#DC2626',
    textAlign: 'center',
  },
});
