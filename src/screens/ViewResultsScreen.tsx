import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import RNPrint from 'react-native-print';
import { RouteProp, useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { RouteNames } from '../navigation/routeNames';
import { resetToMainTabs } from '../navigation/resetToMainTabs';
import Svg, { Circle, Path } from 'react-native-svg';
import { WebView } from 'react-native-webview';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { ScreenHeader } from '../components/common/ScreenHeader';
import { fetchResultSheet, ResultSheetItem } from '../features/capability/capabilitySlice';
import { colors, typography } from '../theme';
import { spacing } from '../theme/spacing';
import {
  IconHeadphones,
  IconVideo,
  IconPaperclip,
} from '../components/icons/EducationIcons';

type Params = {
  ViewResults: {
    testId: string;
    topicName?: string;
    levelName?: string;
    resultUserId?: string;
    /** When opened from ResultsListScreen — back returns to the list instead of resetting the root stack */
    exitToResultsList?: boolean;
  };
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function safeText(html = ''): string {
  return String(html)
    .replace(/<\/?[^>]+(>|$)/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .trim();
}

function getTypeId(q: ResultSheetItem) {
  return Number(q?.question_type_id ?? q?.questiontype_id ?? 0);
}
function isNonGradable(q: ResultSheetItem) {
  return q?.userResult === 'Non-Gradable' || [3, 4, 5].includes(getTypeId(q));
}
function isAudio(q: ResultSheetItem) { return getTypeId(q) === 4; }
function isVideo(q: ResultSheetItem) { return getTypeId(q) === 5; }
function isFile(q: ResultSheetItem)  { return getTypeId(q) === 7; }

// ─── SVG Icons ───────────────────────────────────────────────────────────────

function IconCheck({ size = 14 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M5 13l4 4L19 7" stroke="#16A34A" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
function IconX({ size = 14 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M18 6L6 18M6 6l12 12" stroke="#DC2626" strokeWidth="2.5" strokeLinecap="round" />
    </Svg>
  );
}
function IconMinus({ size = 14 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M5 12h14" stroke="#CA8A04" strokeWidth="2.5" strokeLinecap="round" />
    </Svg>
  );
}
function IconChevron({ open, size = 16 }: { open: boolean; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d={open ? 'M18 15l-6-6-6 6' : 'M6 9l6 6 6-6'}
        stroke={colors.textSecondary}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
function IconDownload({ size = 16 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"
        stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
function IconShare({ size = 16 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13"
        stroke={colors.primary} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
function IconClose({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M18 6L6 18M6 6l12 12" stroke={colors.textPrimary} strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}

function IconHome({ size = 18, color = '#fff' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5Z" stroke={color} strokeWidth="2" strokeLinejoin="round" />
      <Path d="M9 21V12h6v9" stroke={color} strokeWidth="2" strokeLinejoin="round" />
    </Svg>
  );
}

// ─── Stat chip ───────────────────────────────────────────────────────────────

function StatChip({ label, value, bg, textColor }: { label: string; value: number; bg: string; textColor: string }) {
  return (
    <View style={[styles.statChip, { backgroundColor: bg }]}>
      <Text style={[styles.statChipNum, { color: textColor }]}>{value}</Text>
      <Text style={[styles.statChipLabel, { color: textColor }]}>{label}</Text>
    </View>
  );
}

// ─── Media link button ───────────────────────────────────────────────────────

function MediaLinkBtn({
  label,
  icon,
  url,
  onOpenModal,
}: {
  label: string;
  icon: React.ReactNode;
  url: string;
  onOpenModal: (url: string, type: 'audio' | 'video') => void;
  type: 'audio' | 'video';
}) {
  const isAudioType = label.toLowerCase().includes('audio');
  return (
    <Pressable
      style={({ pressed }) => [styles.mediaLinkBtn, pressed && { opacity: 0.7 }]}
      onPress={() => onOpenModal(url, isAudioType ? 'audio' : 'video')}
    >
      <View style={styles.mediaLinkIcon}>{icon}</View>
      <Text style={styles.mediaLinkText}>{label}</Text>
    </Pressable>
  );
}

// ─── Media Modal ─────────────────────────────────────────────────────────────

function MediaModal({
  visible, url, type, onClose,
}: { visible: boolean; url: string; type: 'audio' | 'video'; onClose: () => void }) {
  const html = type === 'video'
    ? `<!DOCTYPE html><html><body style="margin:0;background:#000;display:flex;align-items:center;justify-content:center;height:100vh">
        <video controls autoplay style="width:100%;max-height:100vh;outline:none">
          <source src="${url}" type="video/mp4"/>
        </video></body></html>`
    : `<!DOCTYPE html><html><body style="margin:0;background:#1E1E2E;display:flex;align-items:center;justify-content:center;height:100vh">
        <audio controls autoplay style="width:90%">
          <source src="${url}"/>
        </audio></body></html>`;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.mediaModalOverlay}>
        <View style={[styles.mediaModalCard, type === 'audio' && styles.mediaModalCardAudio]}>
          <View style={styles.mediaModalHeader}>
            <View style={styles.mediaModalTitleRow}>
              {type === 'video' ? (
                <IconVideo size={20} color={colors.textPrimary} />
              ) : (
                <IconHeadphones size={20} color={colors.textPrimary} />
              )}
              <Text style={styles.mediaModalTitle}>{type === 'video' ? 'Video' : 'Audio'}</Text>
            </View>
            <Pressable onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <IconClose size={20} />
            </Pressable>
          </View>
          <WebView
            source={{ html }}
            style={styles.mediaModalWebView}
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            javaScriptEnabled
          />
        </View>
      </View>
    </Modal>
  );
}

// ─── Question card ───────────────────────────────────────────────────────────

function QuestionCard({
  q, index, onOpenMedia,
}: {
  q: ResultSheetItem;
  index: number;
  onOpenMedia: (url: string, type: 'audio' | 'video') => void;
}) {
  const [open, setOpen] = useState(true);

  const resultColor = q?.userResult === 'Correct' ? '#16A34A' : q?.userResult === 'Wrong' ? '#DC2626' : '#CA8A04';
  const resultBg    = q?.userResult === 'Correct' ? '#DCFCE7' : q?.userResult === 'Wrong' ? '#FEE2E2' : '#FEF9C3';
  const ResultIcon  = q?.userResult === 'Correct' ? <IconCheck size={12} /> : q?.userResult === 'Wrong' ? <IconX size={12} /> : <IconMinus size={12} />;

  const userAnswers: string[]    = Array.isArray(q?.user_answer)   ? (q.user_answer as string[]).map(safeText).filter(Boolean)   : [];
  const correctAnswers: string[] = Array.isArray(q?.actual_answer) ? (q.actual_answer as string[]).map(safeText).filter(Boolean) : [];
  const choices: string[]        = Array.isArray(q?.choice_name)   ? (q.choice_name as string[]).map(safeText).filter(Boolean)   : [];

  return (
    <View style={[styles.qCard, index % 2 !== 0 && styles.qCardAlt]}>
      {/* Header */}
      <Pressable style={styles.qHeader} onPress={() => setOpen((v) => !v)}>
        <Text style={styles.qNum}>{String(index + 1).padStart(2, '0')}</Text>
        <View style={styles.qHeaderMid}>
          <Text style={styles.qText} numberOfLines={open ? undefined : 2}>{safeText(q?.description)}</Text>
          <View style={[styles.resultChip, { backgroundColor: resultBg }]}>
            {ResultIcon}
            <Text style={[styles.resultChipText, { color: resultColor }]}>{q?.userResult ?? '—'}</Text>
          </View>
        </View>
        <IconChevron open={open} />
      </Pressable>

      {open && (
        <View style={styles.qBody}>
          {/* Choice list */}
          {choices.length > 0 && (
            <View style={styles.choicesGrid}>
              {choices.map((opt, i) => (
                <View key={i} style={styles.choiceItem}>
                  <Text style={styles.choiceNum}>{String(i + 1).padStart(2, '0')}</Text>
                  <Text style={styles.choiceText}>{opt}</Text>
                </View>
              ))}
            </View>
          )}

          {/* File upload */}
          {isFile(q) && (
            <View style={styles.mediaBlock}>
              <Text style={styles.mediaLabel}>Uploaded File</Text>
              {q?.userFile ? (
                (Array.isArray(q.userFile) ? q.userFile : [q.userFile]).map((fileUrl, fi) =>
                  typeof fileUrl === 'string' && fileUrl ? (
                    <Pressable
                      key={fi}
                      onPress={() => Linking.openURL(fileUrl).catch(() => {})}
                      style={({ pressed }) => [styles.mediaLinkBtn, pressed && { opacity: 0.7 }]}
                    >
                      <View style={styles.mediaLinkIcon}>
                        <IconPaperclip size={18} color={colors.primary} />
                      </View>
                      <Text style={styles.mediaLinkText}>View Uploaded File {fi + 1}</Text>
                    </Pressable>
                  ) : null,
                )
              ) : (
                <Text style={styles.mediaNote}>No file uploaded</Text>
              )}
            </View>
          )}

          {/* Audio question + user audio response */}
          {isAudio(q) && (
            <View style={styles.mediaRow}>
              {q.audio_location ? (
                <View style={[styles.mediaBlock, styles.mediaHalf]}>
                  <Text style={styles.mediaLabel}>Question Audio</Text>
                  <MediaLinkBtn
                    label="Play Audio"
                    icon={<IconHeadphones size={16} color={colors.primary} />}
                    url={q.audio_location ?? ''}
                    type="audio"
                    onOpenModal={onOpenMedia}
                  />
                </View>
              ) : null}
              {q.answeredAudio ? (
                <View style={[styles.mediaBlock, styles.mediaHalf, styles.mediaBlockBlue]}>
                  <Text style={[styles.mediaLabel, { color: colors.primary }]}>User Audio</Text>
                  <MediaLinkBtn
                    label="Play Response"
                    icon={<IconHeadphones size={16} color={colors.primary} />}
                    url={q.answeredAudio ?? ''}
                    type="audio"
                    onOpenModal={onOpenMedia}
                  />
                </View>
              ) : null}
            </View>
          )}

          {/* Video question + user video response */}
          {isVideo(q) && (
            <View style={styles.mediaRow}>
              {q.video_location ? (
                <View style={[styles.mediaBlock, styles.mediaHalf]}>
                  <Text style={styles.mediaLabel}>Question Video</Text>
                  <MediaLinkBtn
                    label="Watch Video"
                    icon={<IconVideo size={16} color={colors.primary} />}
                    url={q.video_location ?? ''}
                    type="video"
                    onOpenModal={onOpenMedia}
                  />
                </View>
              ) : null}
              {q.answeredVideo ? (
                <View style={[styles.mediaBlock, styles.mediaHalf, styles.mediaBlockBlue]}>
                  <Text style={[styles.mediaLabel, { color: colors.primary }]}>User Video</Text>
                  <MediaLinkBtn
                    label="Watch Response"
                    icon={<IconVideo size={16} color={colors.primary} />}
                    url={q.answeredVideo ?? ''}
                    type="video"
                    onOpenModal={onOpenMedia}
                  />
                </View>
              ) : null}
            </View>
          )}

          {/* Answer section */}
          {isNonGradable(q) ? (
            <View style={styles.answerBox}>
              <Text style={styles.answerLabel}>User Answer</Text>
              <Text style={styles.answerText}>
                {(userAnswers.join(', ') || q?.user_query) ?? 'No answer submitted'}
              </Text>
            </View>
          ) : (
            <View style={styles.answersRow}>
              <View style={[styles.answerBox, styles.answerBoxCorrect]}>
                <View style={styles.answerLabelRow}>
                  <IconCheck size={12} />
                  <Text style={[styles.answerLabel, { color: '#16A34A' }]}>Correct Answer</Text>
                </View>
                {correctAnswers.length > 0
                  ? correctAnswers.map((ans, i) => <Text key={i} style={[styles.answerText, { color: '#15803D' }]}>{ans}</Text>)
                  : <Text style={styles.answerTextMuted}>—</Text>}
              </View>

              <View style={[styles.answerBox, q?.userResult === 'Correct' ? styles.answerBoxCorrect : styles.answerBoxWrong]}>
                <View style={styles.answerLabelRow}>
                  {q?.userResult === 'Correct' ? <IconCheck size={12} /> : <IconX size={12} />}
                  <Text style={[styles.answerLabel, { color: resultColor }]}>User Answer</Text>
                </View>
                {userAnswers.length > 0
                  ? userAnswers.map((ans, i) => <Text key={i} style={[styles.answerText, { color: resultColor }]}>{ans}</Text>)
                  : <Text style={styles.answerTextMuted}>No answer submitted</Text>}
              </View>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

// ─── PDF HTML builder ─────────────────────────────────────────────────────────

function buildPdfHtml(
  data: ResultSheetItem[],
  topicName: string,
  levelName: string,
  testId: string,
  stats: { correct: number; wrong: number; non: number; total: number },
): string {
  const qRows = data.map((q, i) => {
    const userAnswers = Array.isArray(q.user_answer) ? (q.user_answer as string[]).map(safeText).filter(Boolean).join(', ') : q.user_query || '—';
    const correctAnswers = Array.isArray(q.actual_answer) ? (q.actual_answer as string[]).map(safeText).filter(Boolean).join(', ') : '—';
    const isNG = isNonGradable(q);
    const color = q.userResult === 'Correct' ? '#16A34A' : q.userResult === 'Wrong' ? '#DC2626' : '#CA8A04';
    const bg    = q.userResult === 'Correct' ? '#DCFCE7' : q.userResult === 'Wrong' ? '#FEE2E2' : '#FEF9C3';

    return `
      <div style="margin-bottom:12px;border:1px solid #E5E7EB;border-radius:8px;overflow:hidden;background:${i % 2 === 0 ? '#fff' : '#F9FAFB'}">
        <div style="display:flex;align-items:flex-start;padding:10px 14px;gap:10px">
          <span style="font-size:11px;font-weight:700;color:#6B7280;min-width:24px">${String(i + 1).padStart(2, '0')}</span>
          <div style="flex:1">
            <p style="margin:0 0 6px;font-size:13px;font-weight:600;color:#111827">${safeText(q.description)}</p>
            <span style="display:inline-block;padding:2px 8px;border-radius:20px;background:${bg};font-size:10px;font-weight:700;color:${color};text-transform:uppercase">${q.userResult}</span>
          </div>
        </div>
        <div style="padding:0 14px 10px 14px">
          ${isNG
            ? `<div style="background:#F9FAFB;border:1px solid #E5E7EB;border-radius:6px;padding:8px">
                 <p style="margin:0 0 4px;font-size:10px;font-weight:700;color:#6B7280;text-transform:uppercase">User Answer</p>
                 <p style="margin:0;font-size:12px;color:#374151">${userAnswers}</p>
               </div>`
            : `<div style="display:flex;gap:8px">
                 <div style="flex:1;background:#F0FDF4;border:1px solid #BBF7D0;border-radius:6px;padding:8px">
                   <p style="margin:0 0 4px;font-size:10px;font-weight:700;color:#16A34A;text-transform:uppercase">Correct Answer</p>
                   <p style="margin:0;font-size:12px;color:#15803D">${correctAnswers}</p>
                 </div>
                 <div style="flex:1;background:${q.userResult === 'Correct' ? '#F0FDF4' : '#FEF2F2'};border:1px solid ${q.userResult === 'Correct' ? '#BBF7D0' : '#FECACA'};border-radius:6px;padding:8px">
                   <p style="margin:0 0 4px;font-size:10px;font-weight:700;color:${color};text-transform:uppercase">User Answer</p>
                   <p style="margin:0;font-size:12px;color:${color}">${userAnswers || 'No answer submitted'}</p>
                 </div>
               </div>`
          }
        </div>
      </div>`;
  }).join('');

  return `<!DOCTYPE html><html><head><meta charset="UTF-8">
    <style>
      * { box-sizing: border-box; }
      body { font-family: -apple-system, sans-serif; margin: 0; padding: 20px; background: #F5F7FC; }
    </style>
  </head><body>
    <div style="background:#1E5AA8;color:#fff;padding:20px 24px;border-radius:12px;margin-bottom:20px">
      <h1 style="margin:0 0 4px;font-size:20px;font-weight:700">${topicName}</h1>
      <p style="margin:0;font-size:13px;opacity:0.85">${levelName} &nbsp;·&nbsp; Test ID: ${testId}</p>
    </div>

    <div style="display:flex;gap:10px;margin-bottom:20px">
      <div style="flex:1;background:#DCFCE7;border-radius:10px;padding:12px;text-align:center">
        <p style="margin:0;font-size:22px;font-weight:700;color:#16A34A">${stats.correct}</p>
        <p style="margin:4px 0 0;font-size:11px;font-weight:600;color:#16A34A">Correct</p>
      </div>
      <div style="flex:1;background:#FEE2E2;border-radius:10px;padding:12px;text-align:center">
        <p style="margin:0;font-size:22px;font-weight:700;color:#DC2626">${stats.wrong}</p>
        <p style="margin:4px 0 0;font-size:11px;font-weight:600;color:#DC2626">Wrong</p>
      </div>
      <div style="flex:1;background:#FEF9C3;border-radius:10px;padding:12px;text-align:center">
        <p style="margin:0;font-size:22px;font-weight:700;color:#CA8A04">${stats.non}</p>
        <p style="margin:4px 0 0;font-size:11px;font-weight:600;color:#CA8A04">Non-Grad.</p>
      </div>
      <div style="flex:1;background:#EEF3FF;border-radius:10px;padding:12px;text-align:center">
        <p style="margin:0;font-size:22px;font-weight:700;color:#1E5AA8">${stats.total}</p>
        <p style="margin:4px 0 0;font-size:11px;font-weight:600;color:#1E5AA8">Total</p>
      </div>
    </div>

    ${qRows}
  </body></html>`;
}

// ─── Screen ──────────────────────────────────────────────────────────────────

export function ViewResultsScreen() {
  const dispatch = useAppDispatch();
  const navigation = useNavigation<any>();
  const route = useRoute<RouteProp<Params, 'ViewResults'>>();
  const { testId, topicName = 'Results', levelName = '', resultUserId, exitToResultsList } = route.params ?? {};

  const capabilityUser = useAppSelector((s) => s.auth.capabilityUser);
  const ibridgeUser    = useAppSelector((s) => s.auth.user);
  // resultUserId (passed from TestScreen) takes priority — it's the exact userId used when submitting answers.
  // Fall back to the robust multi-field lookup for the "View All Results" path from ResultsListScreen.
  const userId: string =
    resultUserId ||
    (capabilityUser as Record<string, unknown> | null)?.userid as string | undefined ||
    (capabilityUser as Record<string, unknown> | null)?.userId as string | undefined ||
    (capabilityUser as Record<string, unknown> | null)?._id as string | undefined ||
    ibridgeUser?._id ||
    '';

  const { resultSheet, resultSheetLoading } = useAppSelector((s) => s.capability);

  const [filter, setFilter] = useState<'All' | 'Correct' | 'Wrong' | 'Non-Gradable'>('All');
  const [showPdfPreview, setShowPdfPreview] = useState(false);
  const [mediaModal, setMediaModal] = useState<{ url: string; type: 'audio' | 'video' } | null>(null);

  useEffect(() => {
    if (userId && testId) dispatch(fetchResultSheet({ userId, testId }));
  }, [dispatch, userId, testId]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (exitToResultsList && navigation.canGoBack()) {
          navigation.goBack();
        } else {
          resetToMainTabs(navigation, RouteNames.Results);
        }
        return true;
      });
      return () => sub.remove();
    }, [navigation, exitToResultsList]),
  );

  const stats = useMemo(() => {
    const correct = resultSheet.filter((d) => d.userResult === 'Correct').length;
    const wrong   = resultSheet.filter((d) => d.userResult === 'Wrong').length;
    const non     = resultSheet.filter((d) => d.userResult === 'Non-Gradable').length;
    return { total: resultSheet.length, correct, wrong, non };
  }, [resultSheet]);

  const filtered = useMemo(() => {
    if (filter === 'All') return resultSheet;
    return resultSheet.filter((q) => q.userResult === filter);
  }, [resultSheet, filter]);

  const pdfHtml = useMemo(
    () => resultSheet.length ? buildPdfHtml(resultSheet, topicName, levelName, testId ?? '', stats) : '',
    [resultSheet, topicName, levelName, testId, stats],
  );

  const handleDownloadPdf = async () => {
    if (!pdfHtml) return;
    try {
      await RNPrint.print({ html: pdfHtml });
    } catch (e) {
      console.warn('[ViewResults] PDF print failed:', String(e));
    }
  };

  const handleShareText = async () => {
    const lines: string[] = [
      `CAPABILITY TEST RESULTS`,
      `Topic: ${topicName}  |  Level: ${levelName}  |  Test ID: ${testId}`,
      `Correct: ${stats.correct}  Wrong: ${stats.wrong}  Non-Gradable: ${stats.non}  Total: ${stats.total}`,
      '',
    ];
    resultSheet.forEach((q, i) => {
      const ua = Array.isArray(q.user_answer) ? (q.user_answer as string[]).map(safeText).join(', ') : q.user_query || '—';
      const ca = Array.isArray(q.actual_answer) ? (q.actual_answer as string[]).map(safeText).join(', ') : '—';
      lines.push(`Q${i + 1}. [${q.userResult}] ${safeText(q.description)}`);
      if (!isNonGradable(q)) lines.push(`   Correct: ${ca}`);
      lines.push(`   Your answer: ${ua}`);
      lines.push('');
    });
    await Share.share({ title: `${topicName} Results`, message: lines.join('\n') });
  };

  const subtitle = levelName ? `${levelName}  ·  Test #${testId}` : `Test #${testId}`;
  const goToCapability = () => {
    if (exitToResultsList && navigation.canGoBack()) {
      navigation.goBack();
    } else {
      resetToMainTabs(navigation, RouteNames.Results);
    }
  };

  if (resultSheetLoading) {
    return (
      <View style={styles.screen}>
        <ScreenHeader title={topicName} subtitle="Loading results…" onBack={goToCapability} />
        <View style={styles.loadingWrap}>
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={styles.loadingText}>Fetching result sheet…</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScreenHeader title={topicName} subtitle={subtitle} onBack={goToCapability} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Stats row */}
        <View style={styles.statsRow}>
          <StatChip label="Correct"   value={stats.correct} bg="#DCFCE7" textColor="#16A34A" />
          <StatChip label="Wrong"     value={stats.wrong}   bg="#FEE2E2" textColor="#DC2626" />
          <StatChip label="Non-Grad." value={stats.non}     bg="#FEF9C3" textColor="#CA8A04" />
          <StatChip label="Total"     value={stats.total}   bg={colors.primaryLight} textColor={colors.primary} />
        </View>

        {/* Filter tabs */}
        <View style={styles.filterRow}>
          {(['All', 'Correct', 'Wrong', 'Non-Gradable'] as const).map((f) => (
            <Pressable
              key={f}
              style={[styles.filterTab, filter === f && styles.filterTabActive]}
              onPress={() => setFilter(f)}
            >
              <Text style={[styles.filterTabText, filter === f && styles.filterTabTextActive]}>
                {f === 'Non-Gradable' ? 'Non-Grad' : f}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Questions */}
        {filtered.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyText}>No questions match this filter.</Text>
          </View>
        ) : (
          <View style={styles.questionList}>
            {filtered.map((q, i) => (
              <QuestionCard
                key={`${q.question_id}-${i}`}
                q={q}
                index={i}
                onOpenMedia={(url, type) => setMediaModal({ url, type })}
              />
            ))}
          </View>
        )}

        {/* Action buttons */}
        <View style={styles.exportRow}>
          <Pressable
            style={({ pressed }) => [styles.exportBtn, pressed && { opacity: 0.8 }]}
            onPress={handleDownloadPdf}
            disabled={!resultSheet.length}
          >
            <IconDownload size={16} />
            <Text style={styles.exportBtnText}>Download PDF</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.exportBtnOutline, pressed && { opacity: 0.8 }]}
            onPress={goToCapability}
          >
            <IconHome size={16} color={colors.primary} />
            <Text style={styles.exportBtnOutlineText}>Assessments</Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* Media modal */}
      {mediaModal && (
        <MediaModal
          visible
          url={mediaModal.url}
          type={mediaModal.type}
          onClose={() => setMediaModal(null)}
        />
      )}

      {/* PDF preview modal — full-screen styled HTML report */}
      <Modal
        visible={showPdfPreview}
        animationType="slide"
        onRequestClose={() => setShowPdfPreview(false)}
      >
        <View style={styles.pdfModalScreen}>
          <View style={styles.pdfModalHeader}>
            <Text style={styles.pdfModalTitle}>Report Preview</Text>
            <View style={styles.pdfModalActions}>
              <Pressable
                style={({ pressed }) => [styles.pdfShareBtn, pressed && { opacity: 0.7 }]}
                onPress={handleDownloadPdf}
              >
                <IconDownload size={14} />
                <Text style={styles.pdfShareBtnText}>Print / Save</Text>
              </Pressable>
              <Pressable
                onPress={() => setShowPdfPreview(false)}
                style={({ pressed }) => [styles.pdfCloseBtn, pressed && { opacity: 0.7 }]}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <IconClose size={20} />
              </Pressable>
            </View>
          </View>
          {pdfHtml ? (
            <WebView
              source={{ html: pdfHtml }}
              style={styles.pdfWebView}
              javaScriptEnabled
              scalesPageToFit
              showsVerticalScrollIndicator={false}
            />
          ) : (
            <View style={styles.loadingWrap}>
              <ActivityIndicator color={colors.primary} size="large" />
            </View>
          )}
        </View>
      </Modal>
    </View>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  scroll: { paddingBottom: 32 },

  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { fontFamily: typography.regular, color: colors.textSecondary, fontSize: 14 },

  statsRow: { flexDirection: 'row', gap: 8, paddingHorizontal: spacing.md, paddingTop: spacing.md, paddingBottom: 4 },
  statChip: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 14, gap: 2 },
  statChipNum: { fontFamily: typography.bold, fontSize: 20, lineHeight: 24 },
  statChipLabel: { fontFamily: typography.semiBold, fontSize: 10 },

  filterRow: { flexDirection: 'row', gap: 6, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  filterTab: {
    flex: 1, alignItems: 'center', paddingVertical: 8,
    borderRadius: 20, backgroundColor: colors.primaryLight,
    borderWidth: 1, borderColor: colors.primaryMid,
  },
  filterTabActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  filterTabText: { fontFamily: typography.semiBold, fontSize: 11, color: colors.primary },
  filterTabTextActive: { color: '#fff' },

  questionList: { paddingHorizontal: spacing.md, gap: 0 },
  emptyWrap: { padding: spacing.lg, alignItems: 'center' },
  emptyText: { fontFamily: typography.regular, color: colors.textMuted, fontSize: 14 },

  qCard: { backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: colors.borderLight, overflow: 'hidden' },
  qCardAlt: { backgroundColor: '#F9FAFB' },
  qHeader: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 14, paddingVertical: 14, gap: 10 },
  qNum: { fontFamily: typography.bold, fontSize: 11, color: colors.textSecondary, width: 24, flexShrink: 0, paddingTop: 2 },
  qHeaderMid: { flex: 1, gap: 6 },
  qText: { fontFamily: typography.semiBold, fontSize: 14, color: colors.textPrimary, lineHeight: 20 },
  resultChip: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  resultChipText: { fontFamily: typography.bold, fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.4 },

  qBody: { paddingHorizontal: 14, paddingBottom: 14, gap: 10 },
  choicesGrid: { gap: 6 },
  choiceItem: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: '#fff', padding: 10, borderRadius: 10, borderWidth: 1, borderColor: colors.borderLight },
  choiceNum: { fontFamily: typography.bold, fontSize: 10, color: colors.textSecondary, width: 20, flexShrink: 0 },
  choiceText: { fontFamily: typography.regular, fontSize: 13, color: colors.textPrimary, flex: 1 },

  mediaRow: { flexDirection: 'row', gap: 8 },
  mediaBlock: { flex: 1, backgroundColor: '#fff', padding: 10, borderRadius: 10, borderWidth: 1, borderColor: colors.borderLight },
  mediaHalf: { flex: 1 },
  mediaBlockBlue: { borderColor: colors.primaryMid },
  mediaLabel: { fontFamily: typography.bold, fontSize: 10, color: colors.textSecondary, textTransform: 'uppercase', marginBottom: 6, letterSpacing: 0.4 },
  mediaNote: { fontFamily: typography.regular, fontSize: 12, color: colors.textPrimary },

  // Media link button (audio / video / file)
  mediaLinkBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 2 },
  mediaLinkIcon: { width: 22, alignItems: 'center', justifyContent: 'center' },
  mediaLinkText: { fontFamily: typography.semiBold, fontSize: 13, color: colors.primary, textDecorationLine: 'underline' },
  fileLinkBtn: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, marginTop: 2 },
  fileLinkText: { fontFamily: typography.semiBold, fontSize: 13, color: colors.primary, textDecorationLine: 'underline' },

  answersRow: { gap: 8 },
  answerBox: { backgroundColor: '#fff', padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.borderLight, gap: 4 },
  answerBoxCorrect: { borderColor: '#BBF7D0' },
  answerBoxWrong: { borderColor: '#FECACA' },
  answerLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 2 },
  answerLabel: { fontFamily: typography.bold, fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.4, color: colors.textSecondary },
  answerText: { fontFamily: typography.semiBold, fontSize: 13, color: colors.textPrimary, lineHeight: 18 },
  answerTextMuted: { fontFamily: typography.regular, fontSize: 12, color: colors.textMuted },

  exportRow: {
    flexDirection: 'row', gap: 10,
    marginHorizontal: spacing.md, marginTop: spacing.lg,
  },
  exportBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, backgroundColor: colors.primary, borderRadius: 16, paddingVertical: 14,
  },
  exportBtnText: { fontFamily: typography.bold, color: '#fff', fontSize: 14 },
  exportBtnOutline: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, backgroundColor: '#fff', borderRadius: 16, paddingVertical: 14,
    borderWidth: 1.5, borderColor: colors.primaryMid,
  },
  exportBtnOutlineText: { fontFamily: typography.bold, color: colors.primary, fontSize: 14 },

  // PDF preview modal
  pdfModalScreen: { flex: 1, backgroundColor: '#F5F7FC' },
  pdfModalHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#F0F2F8',
  },
  pdfModalTitle: { fontFamily: typography.bold, fontSize: 16, color: colors.textPrimary },
  pdfModalActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pdfShareBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: colors.primaryLight, borderRadius: 20,
    paddingHorizontal: 12, paddingVertical: 6,
    borderWidth: 1, borderColor: colors.primaryMid,
  },
  pdfShareBtnText: { fontFamily: typography.semiBold, fontSize: 12, color: colors.primary },
  pdfCloseBtn: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center',
  },
  pdfWebView: { flex: 1 },

  // Media modal
  mediaModalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  mediaModalCard: { width: '100%', height: 280, backgroundColor: '#000', borderRadius: 16, overflow: 'hidden' },
  mediaModalCardAudio: { height: 160, backgroundColor: '#1E1E2E' },
  mediaModalHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 14, paddingVertical: 10, backgroundColor: 'rgba(0,0,0,0.6)',
    position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10,
  },
  mediaModalTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mediaModalTitle: { fontFamily: typography.bold, fontSize: 14, color: '#fff' },
  mediaModalWebView: { flex: 1, marginTop: 40 },
});
