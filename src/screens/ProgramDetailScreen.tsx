import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  LayoutAnimation,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  UIManager,
  View,
} from 'react-native';

// Enable LayoutAnimation on Android
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}
import Svg, { Path } from 'react-native-svg';
import { RouteProp, useRoute } from '@react-navigation/native';
import DocumentPicker from 'react-native-document-picker';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { VimeoPlayer } from '../components/player/VimeoPlayer';
import { ScreenHeader } from '../components/common/ScreenHeader';
import { colors, typography } from '../theme';
import {
  CourseDocument,
  CourseItem,
  fetchAssignmentDocs,
  fetchProgramCoursesWithVideos,
  fetchVideoProgress,
  submitVideoAudit,
  uploadScenarioFile,
  createAssignmentDocument,
  VideoItem,
  VideoProgressRecord,
} from '../features/courses/courseSlice';
import {
  fetchNotes,
  addNote,
  deleteNote,
  Note,
} from '../features/notes/notesSlice';
import { ConfirmSheetModal } from '../components/common/ConfirmSheetModal';
import { DocumentViewerModal } from '../components/common/DocumentViewerModal';
import {
  IconCheck,
  IconDocument,
  IconVideo,
  IconTheater,
  IconAlertTriangle,
  IconUpload,
  IconPlayTriangle,
} from '../components/icons/EducationIcons';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const PLAYER_HEIGHT = Math.round(SCREEN_WIDTH * (9 / 16));

// Local aliases keep the StyleSheet readable while pointing to the theme
const BLUE       = colors.primary;
const BLUE_LIGHT = colors.primaryLight;
const BLUE_MID   = colors.primaryMid;

type Params = {
  ProgramDetail: { programId: string; programName?: string };
};

function fmtDuration(sec?: number): string {
  if (!sec) return '';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')} mins`;
}

// ─── Completion circle ────────────────────────────────────────────────────────
function CheckMark({ done }: { done: boolean }) {
  return done ? (
    <View style={S.checkFilled}>
      <IconCheck size={12} color="#FFFFFF" />
    </View>
  ) : (
    <View style={S.checkEmpty} />
  );
}

// ─── Video row ────────────────────────────────────────────────────────────────
function VideoRow({
  video,
  num,
  isPlaying,
  done,
  onPress,
}: {
  video: VideoItem;
  num: number;
  isPlaying: boolean;
  done: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity activeOpacity={0.65} style={[S.videoRow, isPlaying && S.videoRowActive]} onPress={onPress}>
      <View style={[S.numCircle, isPlaying && S.numCircleActive, done && !isPlaying && S.numCircleDone]}>
        {isPlaying ? (
          <IconPlayTriangle size={12} color="#FFFFFF" />
        ) : (
          <Text style={[S.numText, done && S.numTextDone]}>{num}</Text>
        )}
      </View>

      <View style={S.videoRowBody}>
        <Text
          style={[S.videoTitle, isPlaying && S.videoTitleActive, done && !isPlaying && S.videoTitleDone]}
          numberOfLines={2}
        >
          {video?.title ?? ''}
        </Text>
        <View style={S.videoMeta}>
          <View style={S.ccBadge}><Text style={S.ccText}>CC</Text></View>
          <Text style={S.metaText}>Video</Text>
          {video.duration ? (
            <><Text style={S.metaDot}>·</Text><Text style={S.metaText}>{fmtDuration(video.duration)}</Text></>
          ) : null}
        </View>
      </View>

      <CheckMark done={done} />
    </TouchableOpacity>
  );
}

function IconDeleteNote({ size = 18, color = colors.textMuted }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2M10 11v9M14 11v9M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Empty notes / notes hint — notepad with lines */
function IconEmptyNotes({ size = 44, color = colors.textMuted }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M7 4h10a2 2 0 012 2v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6a2 2 0 012-2z"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M9 10h7M9 13h7M9 16h5"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </Svg>
  );
}

// ─── Course section ───────────────────────────────────────────────────────────
const LAYOUT_ANIM = {
  duration: 250,
  create: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity },
  update: { type: LayoutAnimation.Types.easeInEaseOut },
  delete: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity },
};

function CourseSection({
  course, idx, playingVideoId, progress, onSelectVideo, onExpand,
}: {
  course: CourseItem; idx: number;
  playingVideoId: string | null; progress: VideoProgressRecord[];
  onSelectVideo: (v: VideoItem, cId: string) => void; onExpand: (cId: string) => void;
}) {
  const [expanded, setExpanded] = useState(idx === 0);
  // Animate only the chevron icon rotation
  const rotateAnim = useRef(new Animated.Value(idx === 0 ? 1 : 0)).current;

  const completedCount = useMemo(() => {
    if (progress.length === 0) return 0;
    return course.videos.filter((v) => {
      const rec = progress.find((r) => String(r.videoId) === String(v._id));
      return rec?.completed === true;
    }).length;
  }, [course.videos, progress]);

  const total = course.videos.length;
  const hasProgress = progress.length > 0;
  const pct = hasProgress
    ? (total > 0 ? Math.round((completedCount / total) * 100) : 0)
    : course.percentage;
  const allDone = pct === 100 && total > 0;
  const hasActive = course.videos.some((v) => v._id === playingVideoId);

  const toggle = useCallback(() => {
    // LayoutAnimation animates the height change of the entire list smoothly
    LayoutAnimation.configureNext(LAYOUT_ANIM);
    const next = !expanded;
    setExpanded(next);
    Animated.timing(rotateAnim, {
      toValue: next ? 1 : 0, duration: 220, useNativeDriver: true,
    }).start();
    if (next) onExpand(course._id);
  }, [expanded, rotateAnim, onExpand, course._id]);

  const chevronRotate = rotateAnim.interpolate({
    inputRange: [0, 1], outputRange: ['0deg', '-180deg'],
  });

  return (
    <View style={S.courseCard}>
      {/* ── Header row ── */}
      <TouchableOpacity activeOpacity={0.75} onPress={toggle} style={[
        S.courseHead,
        hasActive && S.courseHeadActive,
        allDone && S.courseHeadDone,
        expanded && S.courseHeadExpanded,
      ]}>
        {/* Number / checkmark badge */}
        <View style={[S.courseNum, hasActive && S.courseNumActive, allDone && S.courseNumDone]}>
          {allDone
            ? <IconCheck size={12} color="#FFFFFF" />
            : <Text style={[S.courseNumTxt, hasActive && S.courseNumTxtActive]}>{idx + 1}</Text>}
        </View>

        {/* Title + subtitle */}
        <View style={S.courseHeadMid}>
          <Text style={[S.courseTitle, hasActive && S.courseTitleActive]} numberOfLines={2}>
            {course.title}
          </Text>
          <Text style={S.courseSub}>
            {total} videos{hasProgress ? ` · ${completedCount}/${total} done` : ''}
          </Text>
        </View>

        {/* Percentage pill + chevron */}
        <View style={S.courseHeadRight}>
          <View style={[S.pctPill, allDone && S.pctPillDone, hasActive && S.pctPillActive]}>
            <Text style={[S.pctTxt, allDone && S.pctTxtDone, hasActive && S.pctTxtActive]}>{pct}%</Text>
          </View>
          <Animated.View style={[S.chevronWrap, { transform: [{ rotate: chevronRotate }] }]}>
            <Svg width={22} height={22} viewBox="0 0 24 24">
              <Path
                d="M5 9 L12 16 L19 9"
                fill="none"
                stroke={(hasActive || expanded) ? BLUE : '#8A94A8'}
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </Animated.View>
        </View>
      </TouchableOpacity>

      {/* ── Thin progress bar ── */}
      <View style={S.barTrack}>
        <View style={[S.barFill, {
          width: `${pct}%` as any,
          backgroundColor: allDone ? '#059669' : hasActive ? BLUE : '#93B4E0',
        }]} />
      </View>

      {/* ── Video list — only rendered when expanded ── */}
      {expanded && (
        <View style={S.videoList}>
          {course.videos.map((v, i) => {
            const rec = progress.find((r) => String(r.videoId) === String(v._id));
            return (
              <VideoRow
                key={v._id}
                video={v}
                num={i + 1}
                isPlaying={v._id === playingVideoId}
                done={rec?.completed === true}
                onPress={() => onSelectVideo(v, course._id)}
              />
            );
          })}
        </View>
      )}
    </View>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function getFileInfo(doc: CourseDocument) {
  const name = (doc.document?.name ?? doc.documentName ?? '').toLowerCase();
  if (name.endsWith('.pdf'))  return { label: 'PDF',  color: '#1E5AA8', bg: '#EEF3FF' };
  if (name.endsWith('.docx') || name.endsWith('.doc'))
                              return { label: 'DOC',  color: '#1E5AA8', bg: '#EEF3FF' };
  if (name.endsWith('.xlsx') || name.endsWith('.xls') || name.endsWith('.csv'))
                              return { label: 'XLS',  color: '#059669', bg: '#ECFDF5' };
  if (name.endsWith('.pptx') || name.endsWith('.ppt'))
                              return { label: 'PPT',  color: '#D97706', bg: '#FFFBEB' };
  return { label: 'FILE', color: '#6A6F73', bg: '#F7F9FA' };
}

function fmtTimestamp(secs: number): string {
  const s = Math.max(0, Math.floor(secs || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(sec).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${m}:${ss}`;
}

function fmtDate(dateStr: string): string {
  try {
    return new Date(dateStr).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  } catch { return dateStr; }
}

// ─── Document row ─────────────────────────────────────────────────────────────
function DocRow({ doc, onView }: { doc: CourseDocument; onView: (doc: CourseDocument) => void }) {
  const info = getFileInfo(doc);
  const name = doc.document?.name ?? doc.documentName ?? 'Unnamed File';
  return (
    <TouchableOpacity activeOpacity={0.7} style={MS.docRow} onPress={() => onView(doc)}>
      <View style={[MS.docIcon, { backgroundColor: info.bg }]}>
        <Text style={[MS.docTypeInIcon, { color: info.color }]}>{info.label}</Text>
      </View>
      <View style={MS.docMid}>
        <Text style={MS.docName} numberOfLines={2}>{name}</Text>
        <Text style={[MS.docType, { color: info.color }]}>{info.label}</Text>
      </View>
      <View style={[MS.viewBtn, { backgroundColor: info.bg }]}>
        <Text style={[MS.viewBtnTxt, { color: info.color }]}>View</Text>
      </View>
    </TouchableOpacity>
  );
}

// ─── More tab (full implementation) ──────────────────────────────────────────
type MoreTabProps = {
  courseId: string | null;
  videoId: string | null;
  programId: string;
  userId: string;
};

function MoreTab({ courseId, videoId, programId, userId }: MoreTabProps) {
  const dispatch = useAppDispatch();
  const [subTab, setSubTab] = useState<'documents' | 'scenarios' | 'notes'>('documents');
  const [noteText, setNoteText] = useState('');
  const [uploading, setUploading] = useState(false);
  // Document viewer modal state
  const [viewerDoc, setViewerDoc] = useState<{ url: string; name: string } | null>(null);
  const [notePendingDelete, setNotePendingDelete] = useState<Note | null>(null);
  const [deleteNoteLoading, setDeleteNoteLoading] = useState(false);

  // Redux state
  const courseDocuments = useAppSelector((s) => s.courses.courseDocuments);
  const assignmentDocs = useAppSelector((s) => s.courses.assignmentDocs);
  const { notesByVideo, fetchStatus: notesFetchStatus, addStatus } = useAppSelector((s) => s.notes);

  const allDocs: CourseDocument[] = courseId ? (courseDocuments[courseId] ?? []) : [];
  const documents = allDocs.filter(
    (d) => d.visibility && d.documentType?.toLowerCase() === 'document',
  );
  const scenarios = allDocs.filter(
    (d) => d.visibility && d.documentType?.toLowerCase() === 'scenarios',
  );
  const notes: Note[] = videoId ? (notesByVideo[videoId] ?? []) : [];
  const userAssignments: Record<string, boolean> = useMemo(() => {
    if (!courseId || !userId) return {};
    const docs = assignmentDocs[courseId]?.[userId] ?? [];
    const map: Record<string, boolean> = {};
    docs.forEach((d) => {
      const sid = typeof d.relatedScenarioId === 'string'
        ? d.relatedScenarioId
        : d.relatedScenarioId?._id ?? '';
      if (sid) map[sid] = true;
    });
    return map;
  }, [assignmentDocs, courseId, userId]);

  // Fetch assignment docs when scenarios tab opens
  useEffect(() => {
    if (subTab === 'scenarios' && courseId && userId) {
      dispatch(fetchAssignmentDocs({ courseId, userId }));
    }
  }, [subTab, courseId, userId, dispatch]);

  // Fetch notes when notes tab opens / video changes
  useEffect(() => {
    if (subTab === 'notes' && videoId && userId) {
      dispatch(fetchNotes({ userId, videoId }));
    }
  }, [subTab, videoId, userId, dispatch]);

  const openFile = (doc: CourseDocument) => {
    const url = doc.document?.link;
    if (!url) { Alert.alert('No file', 'This document has no attached file.'); return; }
    const name = doc.document?.name ?? doc.documentName ?? 'Document';
    // Show inline WebView viewer — no download, works for PDF/DOC/XLS/PPT
    setViewerDoc({ url, name });
  };

  const handleUploadScenario = async (scenario: CourseDocument) => {
    if (!courseId || !userId) return;
    try {
      const result = await DocumentPicker.pick({
        type: [
          DocumentPicker.types.pdf,
          DocumentPicker.types.doc,
          DocumentPicker.types.docx,
          DocumentPicker.types.xls,
          DocumentPicker.types.xlsx,
          DocumentPicker.types.ppt,
          DocumentPicker.types.pptx,
          DocumentPicker.types.csv,
        ],
      });
      const file = result[0];
      if (!file) return;

      setUploading(true);
      const fd = new FormData();
      fd.append('courseDocument', {
        uri: file.uri,
        name: file.name ?? 'upload',
        type: file.type ?? 'application/octet-stream',
      } as unknown as Blob);

      const fileInfo = await dispatch(uploadScenarioFile({ formData: fd })).unwrap();
      await dispatch(createAssignmentDocument({
        courseId,
        userId,
        relatedScenarioId: scenario._id,
        document: fileInfo,
      })).unwrap();
      await dispatch(fetchAssignmentDocs({ courseId, userId }));
      Alert.alert('Submitted!', 'Your work has been submitted successfully.');
    } catch (err: unknown) {
      if (DocumentPicker.isCancel(err)) return;
      Alert.alert('Upload failed', (err as Error)?.message ?? 'Something went wrong');
    } finally {
      setUploading(false);
    }
  };

  const handleAddNote = async () => {
    if (!noteText.trim() || !videoId || !courseId || !userId) return;
    try {
      await dispatch(addNote({
        userId, videoId, courseId, programId,
        noteText: noteText.trim(),
        videoTimestamp: 0,
      })).unwrap();
      setNoteText('');
    } catch {}
  };

  const handleDeleteNote = (note: Note) => {
    setNotePendingDelete(note);
  };

  const confirmDeleteNote = async () => {
    if (!notePendingDelete || !userId || !videoId) return;
    setDeleteNoteLoading(true);
    try {
      await dispatch(
        deleteNote({ noteId: notePendingDelete._id, userId, videoId }),
      ).unwrap();
      setNotePendingDelete(null);
    } catch {
      Alert.alert("Couldn't delete note", 'Please try again.');
    } finally {
      setDeleteNoteLoading(false);
    }
  };

  const SUB_TABS: { key: 'documents' | 'scenarios' | 'notes'; label: string; count?: number }[] = [
    { key: 'documents', label: 'Documents', count: documents.length },
    { key: 'scenarios', label: 'Scenarios', count: scenarios.length },
    { key: 'notes', label: 'Notes', count: notes.length || undefined },
  ];

  return (
    <View style={MS.wrap}>
      {/* Inline document viewer */}
      <DocumentViewerModal
        visible={viewerDoc !== null}
        url={viewerDoc?.url ?? ''}
        fileName={viewerDoc?.name ?? ''}
        onClose={() => setViewerDoc(null)}
      />

      <ConfirmSheetModal
        visible={notePendingDelete !== null}
        onClose={() => {
          if (!deleteNoteLoading) setNotePendingDelete(null);
        }}
        title="Delete note"
        subtitle="Remove this note from this video?"
        warningText="This action cannot be undone."
        noticeTone="info"
        cancelLabel="Cancel"
        confirmLabel="Delete"
        confirmVariant="primary"
        onConfirm={confirmDeleteNote}
        confirmLoading={deleteNoteLoading}
        headerIcon={
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 10,
              backgroundColor: colors.primaryLight,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <IconDeleteNote size={22} color={colors.primary} />
          </View>
        }
      />

      {/* ── Sticky sub-tab bar — outside ScrollView ── */}
      <View style={MS.subTabBar}>
        {SUB_TABS.map((t) => (
          <TouchableOpacity
            key={t.key}
            activeOpacity={0.7}
            style={[MS.subTab, subTab === t.key && MS.subTabActive]}
            onPress={() => setSubTab(t.key)}
          >
            <Text style={[MS.subTabTxt, subTab === t.key && MS.subTabTxtActive]}>
              {t.label}{t.count !== undefined ? ` (${t.count})` : ''}
            </Text>
            {subTab === t.key && <View style={MS.subTabLine} />}
          </TouchableOpacity>
        ))}
      </View>

      {/* ── Scrollable content — its own ScrollView ── */}
      <ScrollView style={MS.contentScroll} showsVerticalScrollIndicator={false} contentContainerStyle={MS.contentPad} keyboardShouldPersistTaps="handled">

        {/* Documents */}
        {subTab === 'documents' && (
          <View style={MS.section}>
            {documents.length === 0 ? (
              <View style={MS.empty}>
                <IconDocument size={40} color={colors.textMuted} />
                <Text style={MS.emptyTitle}>No documents yet</Text>
                <Text style={MS.emptySub}>Course materials will appear here when available.</Text>
              </View>
            ) : (
              documents.map((doc) => (
                <DocRow key={doc._id} doc={doc} onView={openFile} />
              ))
            )}
          </View>
        )}

        {/* Scenarios */}
        {subTab === 'scenarios' && (
          <View style={MS.section}>
            {scenarios.length === 0 ? (
              <View style={MS.empty}>
                <IconTheater size={40} color={colors.textMuted} />
                <Text style={MS.emptyTitle}>No scenarios yet</Text>
                <Text style={MS.emptySub}>Practice scenarios will appear here as you progress.</Text>
              </View>
            ) : (
              scenarios.map((sc) => {
                const alreadySubmitted = userAssignments[sc._id] === true;
                return (
                  <View key={sc._id} style={MS.scenarioCard}>
                    <DocRow doc={sc} onView={openFile} />
                    {alreadySubmitted ? (
                      <View style={MS.submittedBadge}>
                        <IconCheck size={14} color={colors.success} />
                        <Text style={MS.submittedTxt}>Already submitted</Text>
                      </View>
                    ) : (
                      <TouchableOpacity
                        activeOpacity={0.8}
                        style={MS.uploadBtn}
                        onPress={() => handleUploadScenario(sc)}
                        disabled={uploading}
                      >
                        {uploading ? (
                          <ActivityIndicator size="small" color="#FFF" />
                        ) : (
                          <>
                            <IconUpload size={16} color={colors.textInverse} />
                            <Text style={MS.uploadTxt}>Submit Work</Text>
                          </>
                        )}
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })
            )}
          </View>
        )}

        {/* Notes */}
        {subTab === 'notes' && (
          <View style={MS.section}>
            <View style={MS.notesHeader}>
              <Text style={MS.notesTitle}>My Notes</Text>
              <Text style={MS.notesHint}>Notes are saved per video and synced across all your devices.</Text>
            </View>

            {videoId ? (
              <View style={MS.noteInputWrap}>
                <TextInput
                  style={MS.noteInput}
                  placeholder="Write a note about this video…"
                  placeholderTextColor={colors.textMuted}
                  value={noteText}
                  onChangeText={setNoteText}
                  multiline
                  maxLength={2000}
                  textAlignVertical="top"
                />
                <View style={MS.noteInputFooter}>
                  <Text style={MS.noteCharCount}>{noteText.length}/2000</Text>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    style={[MS.addNoteBtn, (!noteText.trim() || addStatus === 'loading') && MS.addNoteBtnDisabled]}
                    onPress={handleAddNote}
                    disabled={!noteText.trim() || addStatus === 'loading'}
                  >
                    {addStatus === 'loading'
                      ? <ActivityIndicator size="small" color="#FFF" />
                      : <><Text style={MS.addNotePlus}>+</Text><Text style={MS.addNoteBtnTxt}>Add Note</Text></>}
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <View style={MS.empty}>
                <View style={MS.emptyIconWrap}>
                  <IconEmptyNotes size={44} color={colors.textMuted} />
                </View>
                <Text style={MS.emptyTitle}>Select a video first</Text>
                <Text style={MS.emptySub}>Notes are attached to the currently playing video.</Text>
              </View>
            )}

            {notesFetchStatus === 'loading' ? (
              <ActivityIndicator style={{ marginTop: 24 }} color={BLUE} />
            ) : notes.length === 0 && videoId ? (
              <View style={MS.empty}>
                <View style={MS.emptyIconWrap}>
                  <IconEmptyNotes size={44} color={colors.textMuted} />
                </View>
                <Text style={MS.emptyTitle}>No notes yet</Text>
                <Text style={MS.emptySub}>Type above and tap Add Note — the video timestamp is saved automatically.</Text>
              </View>
            ) : (
              <>
                {notes.length > 0 && (
                  <Text style={MS.notesCount}>{notes.length} {notes.length === 1 ? 'note' : 'notes'}</Text>
                )}
                {notes.map((note) => (
                  <View key={note._id} style={MS.noteCard}>
                    <View style={MS.noteCardLeft}>
                      <View style={MS.noteTimestampBadge}>
                        <IconPlayTriangle size={10} color={colors.primary} />
                        <Text style={MS.noteTimestampTxt}>{fmtTimestamp(note.videoTimestamp)}</Text>
                      </View>
                      <Text style={MS.noteText}>{note.noteText}</Text>
                      <Text style={MS.noteDate}>{fmtDate(note.createdAt)}</Text>
                    </View>
                    <TouchableOpacity
                      style={MS.noteDelBtn}
                      onPress={() => handleDeleteNote(note)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      accessibilityLabel="Delete note"
                      accessibilityRole="button"
                    >
                      <IconDeleteNote size={18} color={colors.textSecondary} />
                    </TouchableOpacity>
                  </View>
                ))}
              </>
            )}
          </View>
        )}

      </ScrollView>
    </View>
  );
}

// ─── Main screen ──────────────────────────────────────────────────────────────
type SelVideo = {
  id: string; url: string; courseId: string;
  duration?: number; title: string; courseTitle: string;
  courseImage?: string;
};

export function ProgramDetailScreen() {
  const route = useRoute<RouteProp<Params, 'ProgramDetail'>>();
  const dispatch = useAppDispatch();

  // Mirror web logic exactly: ilearnUser?._id || ilearnUser?.user?._id || iBridge _id
  // The iLearn /user/profile API can return either { _id } flat or { user: { _id } } nested.
  const userId = useAppSelector((s) => {
    const il = s.auth.ilearnUser as Record<string, any> | null;
    return (
      il?._id ||
      (il?.user as Record<string, any> | undefined)?._id ||
      s.auth.user?._id ||
      ''
    );
  });
  const { courses, loading, error, programTitle, videoProgress, progressError } =
    useAppSelector((s) => s.courses);

  const [sel, setSel] = useState<SelVideo | null>(null);
  const [tab, setTab] = useState<'content' | 'more'>('content');
  const auditRef = useRef(0);
  // Track currently selected courseId so we can re-fetch progress on userId change
  const selectedCourseIdRef = useRef<string | null>(null);

  const programIdParam = route.params?.programId ?? '';
  const programNameParam = route.params?.programName;

  const title = useMemo(
    () => programNameParam ?? programTitle ?? 'Course',
    [programTitle, programNameParam],
  );

  const totalVideos = useMemo(
    () => courses.reduce((n, c) => n + (c?.videos?.length ?? 0), 0),
    [courses],
  );

  const totalDone = useMemo(() => {
    let n = 0;
    Object.values(videoProgress).forEach((recs) => { n += recs.filter((r) => r.completed).length; });
    return n;
  }, [videoProgress]);

  // Fetch courses on mount
  useEffect(() => {
    if (!programIdParam) return;
    dispatch(fetchProgramCoursesWithVideos(programIdParam));
  }, [dispatch, programIdParam]);

  // Mirror web: fetch progress whenever selectedCourseId or userId changes
  // Web: useEffect(() => { if (!selectedCourseId || !userId) return; dispatch(fetchVideoProgress(...)) }, [selectedCourseId, userId, dispatch])
  const loadProgress = useCallback(
    (courseId: string) => {
      if (!userId || !courseId) return;
      selectedCourseIdRef.current = courseId;
      dispatch(fetchVideoProgress({ courseId, userId }));
    },
    [dispatch, userId],
  );

  // Auto-select first video when courses arrive
  useEffect(() => {
    const c = courses[0];
    const v = c?.videos?.[0];
    if (sel || !c || !v) return;
    setSel({
      id: v._id,
      url: v.embedUrl,
      courseId: c._id,
      duration: v.duration,
      title: v.title,
      courseTitle: c.title,
      courseImage: c.courseImage,
    });
    loadProgress(c._id);
  }, [courses, loadProgress]);

  // Re-fetch progress when userId resolves (e.g. after login exchange completes)
  useEffect(() => {
    if (!userId || courses.length === 0) return;
    // Re-fetch for currently selected course (or first course)
    const courseId = selectedCourseIdRef.current || courses[0]?._id;
    if (!courseId) return;
    loadProgress(courseId);
  }, [userId]); // intentionally only userId — re-run every time userId value changes

  const handleSelectVideo = useCallback(
    (v: VideoItem, courseId: string) => {
      const c = courses.find((x) => x._id === courseId);
      setSel({ id: v._id, url: v.embedUrl, courseId, duration: v.duration, title: v.title, courseTitle: c?.title ?? '', courseImage: c?.courseImage });
      // Web re-fetches progress every time selected course changes
      loadProgress(courseId);
    },
    [courses, loadProgress],
  );

  const handleProgress = useCallback(
    (seconds: number) => {
      if (!userId || !sel) return;
      const now = Date.now();
      if (now - auditRef.current < 15000) return;
      auditRef.current = now;

      dispatch(submitVideoAudit({
        userId, courseId: sel.courseId, videoId: sel.id,
        videoDuration: sel.duration ?? 0, videoProgress: seconds,
      }));

      // Refresh checkmarks when ≥90% watched — mirrors web useVideoAudit
      if (sel.duration && seconds >= sel.duration * 0.9) {
        loadProgress(sel.courseId);
      }
    },
    [dispatch, userId, sel, loadProgress],
  );

  return (
    <View style={S.root}>
      {/* Keep status bar white with dark icons to match the white header */}
      <StatusBar backgroundColor={colors.surface} barStyle="dark-content" />

      {/* Reusable header — no tab bar, no AppHeader */}
      <ScreenHeader
        title={title}
        subtitle={sel ? sel.title : undefined}
      />

      {/* 16:9 player */}
      <View style={S.playerWrap}>
        {sel?.url ? (
          <VimeoPlayer
            videoUrl={sel.url}
            thumbnail={sel.courseImage}
            disableForwardSeek={
              // Block forward seek until the video is marked completed
              !(videoProgress[sel.courseId] ?? []).find(
                r => String(r.videoId) === String(sel.id) && r.completed
              )
            }
            onProgress={handleProgress}
          />
        ) : (
          <View style={S.playerEmpty}>
            <View style={S.playerEmptyIconWrap}>
              <IconPlayTriangle size={32} color={colors.playerEmptyIcon} />
            </View>
            <Text style={S.playerEmptyTxt}>{loading ? 'Loading…' : 'Select a video'}</Text>
          </View>
        )}
      </View>

      {/* ── Sticky main tab bar — lives OUTSIDE the ScrollView ── */}
      <View style={S.tabBar}>
        {(['content', 'more'] as const).map((t) => (
          <Pressable key={t} style={S.tabItem} onPress={() => setTab(t)}>
            <Text style={[S.tabLabel, tab === t && S.tabLabelActive]}>
              {t === 'content' ? `Courses (${courses.length})` : 'More'}
            </Text>
            {tab === t && <View style={S.tabLine} />}
          </Pressable>
        ))}
      </View>

      {/* Error banners */}
      {error ? (
        <View style={S.errCard}>
          <View style={S.errRow}>
            <IconAlertTriangle size={18} color={colors.error} />
            <Text style={S.errTxt}>{error}</Text>
          </View>
        </View>
      ) : null}
      {progressError ? <View style={[S.errCard, { backgroundColor: '#FFF7ED' }]}><Text style={[S.errTxt, { color: '#C2410C' }]}>Progress error: {progressError}</Text></View> : null}

      {/* ── Course content — its own ScrollView ── */}
      {tab === 'content' && (
        loading ? (
          <View style={S.loadingWrap}>
            <ActivityIndicator size="large" color={BLUE} />
            <Text style={S.loadingTxt}>Loading courses…</Text>
          </View>
        ) : (
          <ScrollView style={S.scroll} showsVerticalScrollIndicator={false} contentContainerStyle={S.scrollPad}>
            <View style={{ paddingTop: 12 }}>
              {courses.length === 0 && (
                <View style={S.empty}>
                  <IconVideo size={40} color={colors.textMuted} />
                  <Text style={S.emptyTitle}>No content yet</Text>
                  <Text style={S.emptySub}>Videos will appear once available.</Text>
                </View>
              )}
              {(courses as CourseItem[]).map((c, i) => (
                <CourseSection
                  key={c._id}
                  course={c}
                  idx={i}
                  playingVideoId={sel?.id ?? null}
                  progress={videoProgress[c._id] ?? []}
                  onSelectVideo={handleSelectVideo}
                  onExpand={loadProgress}
                />
              ))}
            </View>
          </ScrollView>
        )
      )}

      {/* ── More tab — manages its own sticky sub-tabs + scroll ── */}
      {tab === 'more' && (
        <MoreTab
          courseId={sel?.courseId ?? null}
          videoId={sel?.id ?? null}
          programId={programIdParam}
          userId={userId}
        />
      )}
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const S = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.dark },

  playerWrap:      { width: SCREEN_WIDTH, height: PLAYER_HEIGHT, backgroundColor: colors.black },
  playerEmpty:     { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.darkSurface },
  playerEmptyTxt:  { fontFamily: typography.regular, color: colors.playerEmptyText, fontSize: 14 },

  scroll:    { flex: 1, backgroundColor: colors.background },
  scrollPad: { paddingBottom: 40 },

  titleBlock:    { padding: 16, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface },
  mainTitle:     { fontFamily: typography.extraBold, fontSize: 18, color: colors.textPrimary, lineHeight: 24, marginBottom: 8 },
  metaRow:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  metaInfo:      { fontFamily: typography.regular, fontSize: 13, color: colors.textSecondary },
  overallPill:   { backgroundColor: BLUE_LIGHT, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  overallPillTxt:{ fontFamily: typography.bold, color: BLUE, fontSize: 12 },

  tabBar:        { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface },
  tabItem:       { paddingHorizontal: 20, paddingVertical: 14, alignItems: 'center', position: 'relative' },
  tabLabel:      { fontFamily: typography.semiBold, fontSize: 15, color: colors.textSecondary },
  tabLabelActive:{ fontFamily: typography.bold, color: colors.textPrimary },
  tabLine:       { position: 'absolute', bottom: 0, left: 8, right: 8, height: 3, backgroundColor: colors.textPrimary, borderRadius: 2 },

  errCard: { margin: 16, backgroundColor: colors.errorSurface, borderRadius: 8, padding: 12 },
  errRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  errTxt:  { flex: 1, fontFamily: typography.regular, color: colors.error, fontSize: 13 },

  empty:      { alignItems: 'center', padding: 40 },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: colors.background },
  loadingTxt:  { fontFamily: typography.regular, fontSize: 14, color: colors.textSecondary },
  playerEmptyIconWrap: { marginBottom: 8, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontFamily: typography.bold,    fontSize: 16, color: colors.gray600, marginBottom: 6 },
  emptySub:   { fontFamily: typography.regular, fontSize: 13, color: colors.textMuted, textAlign: 'center' },

  // ── Course card ──
  courseCard: {
    marginHorizontal: 12, marginBottom: 10,
    borderRadius: 14, overflow: 'hidden',
    backgroundColor: colors.surface,
    shadowColor: colors.primary, shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08, shadowRadius: 8,
    elevation: 3,
  },

  // ── Course header row ──
  courseHead:         { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surfaceSubtle, paddingHorizontal: 14, paddingVertical: 14, minHeight: 70 },
  courseHeadExpanded: { backgroundColor: BLUE_LIGHT },
  courseHeadActive:   { backgroundColor: BLUE_LIGHT },
  courseHeadDone:     { backgroundColor: colors.successSurface },

  // ── Number badge ──
  courseNum:          { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primarySurface, alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginRight: 12 },
  courseNumActive:    { backgroundColor: BLUE },
  courseNumDone:      { backgroundColor: colors.success },
  courseNumTxt:       { fontFamily: typography.extraBold, fontSize: 14, color: colors.textSecondary },
  courseNumTxtActive: { color: colors.textInverse },

  // ── Title block ──
  courseHeadMid:     { flex: 1, marginRight: 8 },
  courseTitle:       { fontFamily: typography.bold,    fontSize: 14, color: colors.textPrimary,   lineHeight: 20, marginBottom: 3 },
  courseTitleActive: { color: BLUE },
  courseSub:         { fontFamily: typography.regular, fontSize: 12, color: colors.textSecondary },

  // ── Right side (pill + chevron) ──
  courseHeadRight: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  pctPill:         { backgroundColor: BLUE_MID, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3, minWidth: 42, alignItems: 'center' },
  pctPillDone:     { backgroundColor: colors.successLight },
  pctPillActive:   { backgroundColor: BLUE },
  pctTxt:          { fontFamily: typography.bold, fontSize: 12, color: BLUE },
  pctTxtDone:      { color: colors.success },
  pctTxtActive:    { color: colors.textInverse },

  chevronWrap: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },

  // ── Progress bar ──
  barTrack: { height: 3, backgroundColor: colors.borderAccent },
  barFill:  { height: 3 },

  // ── Video list container ──
  videoList: { backgroundColor: colors.surfaceAccent, borderTopWidth: 1, borderTopColor: colors.borderAccent },

  // ── Video row ──
  videoRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingLeft: 20, paddingRight: 14, paddingVertical: 13,
    borderBottomWidth: 1, borderBottomColor: colors.borderLight,
    backgroundColor: 'transparent', gap: 12, minHeight: 62,
  },
  videoRowActive:  { backgroundColor: BLUE_LIGHT },
  numCircle:       { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.gray100, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  numCircleActive: { backgroundColor: BLUE },
  numCircleDone:   { backgroundColor: colors.successCircle },
  numText:         { fontFamily: typography.bold,    fontSize: 12, color: colors.textSecondary },
  numTextDone:     { color: colors.success },
  videoRowBody:    { flex: 1 },
  videoTitle:       { fontFamily: typography.semiBold, fontSize: 13, color: colors.textPrimary,   lineHeight: 19, marginBottom: 3 },
  videoTitleActive: { color: BLUE },
  videoTitleDone:   { color: colors.textMuted },
  videoMeta:  { flexDirection: 'row', alignItems: 'center', gap: 5 },
  ccBadge:    { borderWidth: 1, borderColor: colors.textDisabled, borderRadius: 2, paddingHorizontal: 2 },
  ccText:     { fontFamily: typography.bold,    fontSize: 9,  color: colors.textMuted },
  metaText:   { fontFamily: typography.regular, fontSize: 11, color: colors.textMuted },
  metaDot:    { fontFamily: typography.regular, fontSize: 11, color: colors.textDisabled },

  // ── Completion circle ──
  checkFilled: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  checkEmpty:  { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: colors.textDisabled, flexShrink: 0 },

  // ── More tab ──
  moreWrap:      { padding: 16, gap: 12 },
  moreCard:      { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 12, borderWidth: 1, borderColor: colors.border, borderLeftWidth: 4, padding: 14, gap: 14, shadowColor: colors.black, shadowOpacity: 0.04, shadowRadius: 6, elevation: 2 },
  moreIcon:      { width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  moreEmoji:     { fontSize: 24 },
  moreBody:      { flex: 1 },
  moreTitle:     { fontFamily: typography.extraBold, fontSize: 15, marginBottom: 4 },
  moreDesc:      { fontFamily: typography.regular,   fontSize: 12, color: colors.textSecondary, lineHeight: 18 },
  moreChev:      { fontFamily: typography.regular,   fontSize: 22, color: colors.textMuted },
  moreNote:      { backgroundColor: colors.surfaceGray, borderRadius: 12, padding: 16, marginTop: 4 },
  moreNoteTitle: { fontFamily: typography.bold,    fontSize: 14, color: colors.textPrimary,   marginBottom: 6 },
  moreNoteTxt:   { fontFamily: typography.regular, fontSize: 13, color: colors.textSecondary, lineHeight: 19 },
});

// ─── More-tab specific styles (MS) ───────────────────────────────────────────
const MS = StyleSheet.create({
  wrap:          { flex: 1, backgroundColor: colors.background },
  contentScroll: { flex: 1 },
  contentPad:    { paddingBottom: 40 },

  // Sub-tab bar — sticky, lives outside ScrollView
  subTabBar:       { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface },
  subTab:          { flex: 1, alignItems: 'center', paddingVertical: 12, position: 'relative' },
  subTabActive:    {},
  subTabTxt:       { fontFamily: typography.semiBold, fontSize: 13, color: colors.textSecondary },
  subTabTxtActive: { fontFamily: typography.bold,     color: BLUE },
  subTabLine:      { position: 'absolute', bottom: 0, left: 8, right: 8, height: 2, backgroundColor: BLUE, borderRadius: 2 },

  section: { padding: 16, gap: 10 },

  // Empty state
  empty:         { alignItems: 'center', paddingVertical: 36, gap: 8 },
  emptyIconWrap: { height: 48, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontFamily: typography.bold,    fontSize: 15, color: colors.gray600 },
  emptySub:   { fontFamily: typography.regular, fontSize: 13, color: colors.textMuted, textAlign: 'center', lineHeight: 19, paddingHorizontal: 24 },

  // Document row
  docRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface,
    borderRadius: 10, borderWidth: 1, borderColor: colors.border,
    padding: 12, gap: 12,
    shadowColor: colors.black, shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
  docIcon:      { width: 44, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  docTypeInIcon: { fontFamily: typography.bold, fontSize: 11 },
  docMid:       { flex: 1 },
  docName:      { fontFamily: typography.semiBold, fontSize: 13, color: colors.textPrimary,   lineHeight: 18, marginBottom: 3 },
  docType:      { fontFamily: typography.bold,     fontSize: 11 },
  viewBtn:      { borderRadius: 6, paddingHorizontal: 10, paddingVertical: 5 },
  viewBtnTxt:   { fontFamily: typography.bold, fontSize: 12 },

  // Scenario card
  scenarioCard: {
    backgroundColor: colors.surface, borderRadius: 12, borderWidth: 1, borderColor: colors.border,
    overflow: 'hidden', shadowColor: colors.black, shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
  uploadBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: BLUE, margin: 12, marginTop: 8, borderRadius: 8,
    paddingVertical: 10, gap: 8,
  },
  uploadTxt:      { fontFamily: typography.bold,    fontSize: 14, color: colors.textInverse },
  submittedBadge: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.successSurface, margin: 12, marginTop: 8, borderRadius: 8, paddingVertical: 9, gap: 6,
  },
  submittedTxt: { fontFamily: typography.bold, fontSize: 13, color: colors.success },

  // Notes header
  notesHeader: { marginBottom: 4 },
  notesTitle:  { fontFamily: typography.extraBold, fontSize: 16, color: colors.textPrimary,   marginBottom: 4 },
  notesHint:   { fontFamily: typography.regular,   fontSize: 12, color: colors.textSecondary, lineHeight: 17 },

  // Note input
  noteInputWrap: {
    backgroundColor: colors.surface, borderRadius: 12, borderWidth: 1, borderColor: colors.border,
    padding: 12, shadowColor: colors.black, shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
  noteInput: {
    fontFamily: typography.regular,
    fontSize: 14, color: colors.textPrimary, minHeight: 80, textAlignVertical: 'top',
    lineHeight: 21, paddingVertical: Platform.OS === 'ios' ? 4 : 0,
  },
  noteInputFooter:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  noteCharCount:      { fontFamily: typography.regular, fontSize: 12, color: colors.textMuted },
  addNoteBtn:         { flexDirection: 'row', alignItems: 'center', backgroundColor: BLUE, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8, gap: 4 },
  addNoteBtnDisabled: { opacity: 0.5 },
  addNotePlus:        { fontFamily: typography.bold, fontSize: 18, color: colors.textInverse, lineHeight: 20 },
  addNoteBtnTxt:      { fontFamily: typography.bold, fontSize: 13, color: colors.textInverse },
  notesCount:         { fontFamily: typography.bold, fontSize: 11, color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 },

  // Note card
  noteCard: {
    flexDirection: 'row', backgroundColor: colors.surfaceGray, borderRadius: 12,
    borderWidth: 1, borderColor: colors.borderMid, padding: 14, gap: 10,
    shadowColor: colors.black, shadowOpacity: 0.03, shadowRadius: 4, elevation: 1,
  },
  noteCardLeft:       { flex: 1, gap: 6 },
  noteTimestampBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: BLUE_LIGHT, alignSelf: 'flex-start', borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3 },
  noteTimestampTxt:   { fontFamily: typography.bold,    fontSize: 12, color: BLUE },
  noteText:           { fontFamily: typography.regular, fontSize: 14, color: colors.textPrimary, lineHeight: 21 },
  noteDate:           { fontFamily: typography.regular, fontSize: 11, color: colors.textMuted },
  noteDelBtn:         { padding: 6, justifyContent: 'center', alignItems: 'center' },
});
