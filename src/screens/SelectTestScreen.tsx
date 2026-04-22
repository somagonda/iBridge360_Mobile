import React, { useEffect, useState } from 'react';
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
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { ScreenHeader } from '../components/common/ScreenHeader';
import {
  clearComplexityLevels,
  ComplexityLevel,
  fetchComplexityLevels,
  fetchTestQuestions,
} from '../features/capability/capabilitySlice';
import { RouteNames } from '../navigation/routeNames';
import { colors, typography } from '../theme';
import { spacing } from '../theme/spacing';
import { IconAlertTriangle, IconClipboard, IconChevronRight } from '../components/icons/EducationIcons';

type Params = {
  SelectTest: { topicId: string; topicName: string };
};

// ─── Blue palette — from app theme ───────────────────────────────────────────
const BLUE      = colors.primary;       // #1E5AA8 — buttons, needle, icon
const BLUE_SOFT = colors.primaryMid;    // #DBEAFE — borders, arc, ticks
const BLUE_PALE = colors.primaryLight;  // #EEF3FF — backgrounds

// ─── Icons ───────────────────────────────────────────────────────────────────

function IconInfo({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="10" stroke={BLUE} strokeWidth="2" />
      <Circle cx="12" cy="8" r="1.2" fill={BLUE} />
      <Path d="M12 11v5" stroke={BLUE} strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}

// Speedometer gauge: center (12,12), radius 8, viewBox 0 0 24 22
// Arc end-points (210° & 330°): (5.1, 16)  and (18.9, 16)
// Arc top (90°): (12, 4)   — content spans y=4..16, visually centred
// Needle tips (len 6): Low→(6.8,15)  Mid→(12,6)  High→(17.2,15)

function SpeedometerLow({ size = 38 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 22" fill="none">
      <Path d="M5.1 16 A8 8 0 1 1 18.9 16" stroke={BLUE_SOFT} strokeWidth="2.2" strokeLinecap="round" />
      <Path d="M5.1 16 L6.6 14.9 M12 4 L12 5.8 M18.9 16 L17.4 14.9"
        stroke={BLUE_SOFT} strokeWidth="1.2" strokeLinecap="round" />
      <Path d="M12 12 L6.8 15" stroke={BLUE} strokeWidth="2.5" strokeLinecap="round" />
      <Circle cx="12" cy="12" r="1.8" fill={BLUE} />
    </Svg>
  );
}

function SpeedometerMid({ size = 38 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 22" fill="none">
      <Path d="M5.1 16 A8 8 0 1 1 18.9 16" stroke={BLUE_SOFT} strokeWidth="2.2" strokeLinecap="round" />
      <Path d="M5.1 16 L6.6 14.9 M12 4 L12 5.8 M18.9 16 L17.4 14.9"
        stroke={BLUE_SOFT} strokeWidth="1.2" strokeLinecap="round" />
      <Path d="M12 12 L12 6" stroke={BLUE} strokeWidth="2.5" strokeLinecap="round" />
      <Circle cx="12" cy="12" r="1.8" fill={BLUE} />
    </Svg>
  );
}

function SpeedometerHigh({ size = 38 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 22" fill="none">
      <Path d="M5.1 16 A8 8 0 1 1 18.9 16" stroke={BLUE_SOFT} strokeWidth="2.2" strokeLinecap="round" />
      <Path d="M5.1 16 L6.6 14.9 M12 4 L12 5.8 M18.9 16 L17.4 14.9"
        stroke={BLUE_SOFT} strokeWidth="1.2" strokeLinecap="round" />
      <Path d="M12 12 L17.2 15" stroke={BLUE} strokeWidth="2.5" strokeLinecap="round" />
      <Circle cx="12" cy="12" r="1.8" fill={BLUE} />
    </Svg>
  );
}

type LevelTheme = {
  icon: React.ReactNode;
  color: string;
  bg: string;
  border: string;
  tag: string;
};

const BLUE_THEME = { color: BLUE, bg: BLUE_PALE, border: BLUE_SOFT, tag: '' };

/** Derive a visual theme from the level name */
function levelTheme(name: string, index: number): LevelTheme {
  const lower = name.toLowerCase();
  if (lower.includes('beg') || lower.includes('basic') || lower.includes('found')) {
    return { icon: <SpeedometerLow  size={38} />, ...BLUE_THEME };
  }
  if (lower.includes('int') || lower.includes('mid')) {
    return { icon: <SpeedometerMid  size={38} />, ...BLUE_THEME };
  }
  if (lower.includes('adv') || lower.includes('exp') || lower.includes('hard')) {
    return { icon: <SpeedometerHigh size={38} />, ...BLUE_THEME };
  }
  const icons = [<SpeedometerLow size={38} />, <SpeedometerMid size={38} />, <SpeedometerHigh size={38} />];
  return { icon: icons[index % icons.length], ...BLUE_THEME };
}

export function SelectTestScreen() {
  const route = useRoute<RouteProp<Params, 'SelectTest'>>();
  const navigation = useNavigation<any>();
  const dispatch = useAppDispatch();

  const capabilityUser = useAppSelector((s) => s.auth.capabilityUser);
  const ibridgeUser = useAppSelector((s) => s.auth.user);
  const userId =
    (capabilityUser as Record<string, unknown> | null)?.userid as string | undefined ??
    (capabilityUser as Record<string, unknown> | null)?.userId as string | undefined ??
    (capabilityUser as Record<string, unknown> | null)?._id as string | undefined ??
    ibridgeUser?._id;

  const { loading, error, complexityLevels, complexityLoading } = useAppSelector(
    (s) => s.capability,
  );

  const [selectedLevel, setSelectedLevel] = useState<ComplexityLevel | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [isStarting, setIsStarting] = useState(false);

  const { topicId = '', topicName = 'Assessment' } = route.params ?? {};

  // Fetch real complexity levels from API on mount
  useEffect(() => {
    dispatch(clearComplexityLevels());
    if (userId && topicId) {
      dispatch(fetchComplexityLevels({ topicId, userId }));
    }
  }, [dispatch, topicId, userId]);

  const handleGetStarted = (level: ComplexityLevel) => {
    setSelectedLevel(level);
    setShowConfirmModal(true);
  };

  const handleStartTest = async () => {
    if (!userId) {
      Alert.alert('Session error', 'User not found. Please sign in again.');
      return;
    }
    if (!topicId) {
      Alert.alert('Navigation error', 'Topic is missing. Go back and open the topic again.');
      return;
    }
    if (!selectedLevel) return;

    setIsStarting(true);
    try {
      const result = await dispatch(
        fetchTestQuestions({
          userId,
          topicId,
          skillId: selectedLevel.id,
          acronym: selectedLevel.acronym,
          skill: selectedLevel.name,
        }),
      );

      setShowConfirmModal(false);

      if (fetchTestQuestions.fulfilled.match(result)) {
        navigation.replace(RouteNames.Test, {
          topicName,
          levelName: selectedLevel.name,
        });
      } else {
        const msg = result.payload as string;
        Alert.alert(
          'Not enough questions',
          msg || 'No questions available for this level. Please try a different level.',
        );
      }
    } finally {
      setIsStarting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title={topicName}
        subtitle="Choose a difficulty level"
      />
      <ScrollView
        showsVerticalScrollIndicator={false}
        style={styles.fill}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled
      >
        {/* Instructions card */}
        <View style={styles.infoCard}>
          <View style={styles.infoIconWrap}>
            <IconInfo size={20} />
          </View>
          <View style={styles.infoBody}>
            <Text style={styles.infoTitle}>Before You Start</Text>
            <Text style={styles.infoItem}>• Test contains up to 20 questions</Text>
            <Text style={styles.infoItem}>• Mix of MCQ, voice and text questions</Text>
            <Text style={styles.infoItem}>• Skipped questions marked not attempted</Text>
            <Text style={styles.infoItem}>• Cannot go back once you move forward</Text>
            <Text style={styles.infoItem}>• Results appear after completion</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Choose Difficulty</Text>
        <Text style={styles.sectionSub}>
          Levels are tailored to this topic and your profile
        </Text>

        {/* Loading complexity */}
        {complexityLoading ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator color={colors.primary} size="small" />
            <Text style={styles.loadingText}>Loading available levels…</Text>
          </View>
        ) : null}

        {/* Error */}
        {error ? (
          <View style={styles.errorCard}>
            <View style={styles.errorRow}>
              <IconAlertTriangle size={18} color={colors.error} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          </View>
        ) : null}

        {/* Complexity level cards */}
        {!complexityLoading &&
          complexityLevels.map((level, index) => {
            const theme = levelTheme(level.name, index);
            return (
              <Pressable
                key={`${level.id}-${index}`}
                style={({ pressed }) => [styles.levelCard, pressed && styles.levelCardPressed]}
                onPress={() => handleGetStarted(level)}
                accessibilityRole="button"
                accessibilityLabel={`Start ${level.name}`}
              >
                <View style={styles.levelLeft}>
                  <View style={[styles.levelIconWrap, { backgroundColor: BLUE_PALE }]}>
                    {theme.icon}
                  </View>
                  <View style={styles.levelInfo}>
                    <Text style={styles.levelLabel}>{level.name}</Text>
                    <Text style={styles.levelDesc}>
                      {buildDescription(level.name)}
                    </Text>
                  </View>
                </View>

                <View style={styles.levelRight} pointerEvents="none">
                  <View style={styles.getStartedBtn}>
                    <View style={styles.getStartedInner}>
                      <Text style={styles.getStartedText}>Go</Text>
                      <IconChevronRight size={14} color="#FFFFFF" />
                    </View>
                  </View>
                </View>
              </Pressable>
            );
          })}

        {/* No levels fallback */}
        {!complexityLoading && complexityLevels.length === 0 ? (
          <View style={styles.emptyCard}>
            <IconClipboard size={40} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>No levels available</Text>
            <Text style={styles.emptySub}>
              This topic has no difficulty levels configured yet.
            </Text>
          </View>
        ) : null}

      </ScrollView>

      {/* Confirmation Modal — unchanged */}
      <Modal
        visible={showConfirmModal}
        transparent
        animationType="fade"
        onRequestClose={() => !isStarting && setShowConfirmModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Test Information</Text>

            <View style={styles.modalTable}>
              <ModalRow label="Topic" value={topicName} />
              <ModalRow label="Skill Level" value={selectedLevel?.name ?? ''} />
              <ModalRow label="Date" value={new Date().toISOString().split('T')[0]} />
            </View>

            <View style={styles.modalNote}>
              <View style={styles.modalNoteTitleRow}>
                <IconClipboard size={18} color={colors.primary} />
                <Text style={styles.modalNoteTitle}>Before you start</Text>
              </View>
              <Text style={styles.modalNoteItem}>
                • Test contains up to 20 questions
              </Text>
              <Text style={styles.modalNoteItem}>
                • Results appear instantly after completion
              </Text>
              <Text style={styles.modalNoteItem}>
                • Cannot go back once you move to next question
              </Text>
            </View>

            <View style={styles.modalActions}>
              <Pressable
                style={[styles.modalCancelBtn, isStarting && { opacity: 0.5 }]}
                disabled={isStarting}
                onPress={() => setShowConfirmModal(false)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.modalStartBtn, isStarting && { opacity: 0.7 }]}
                disabled={isStarting}
                onPress={handleStartTest}
              >
                {isStarting ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.modalStartText}>Start Test</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function ModalRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.modalRow}>
      <Text style={styles.modalRowLabel}>{label}</Text>
      <Text style={styles.modalRowValue}>{value}</Text>
    </View>
  );
}

function buildDescription(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes('beg') || lower.includes('basic') || lower.includes('found')) {
    return 'Fundamental concepts. Perfect for getting started with this topic.';
  }
  if (lower.includes('int') || lower.includes('mid')) {
    return 'Applied knowledge and problem-solving. For those with some experience.';
  }
  if (lower.includes('adv') || lower.includes('exp') || lower.includes('hard')) {
    return 'Deep expertise and complex scenarios. Challenge your limits.';
  }
  return 'Test your knowledge at this skill level.';
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F7FC' },
  fill: { flex: 1 },
  scroll: { paddingHorizontal: spacing.md, paddingTop: spacing.md, paddingBottom: 32 },

  infoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: BLUE_PALE,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BLUE_SOFT,
    padding: 16,
    marginBottom: spacing.lg,
    gap: 12,
  },
  infoIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: BLUE_SOFT,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  infoBody: { flex: 1 },
  infoTitle: { fontFamily: typography.bold, fontSize: 14, color: BLUE, marginBottom: 8 },
  infoItem:  { fontFamily: typography.regular, fontSize: 13, color: '#374151', lineHeight: 22 },

  sectionTitle: { fontFamily: typography.extraBold, fontSize: 18, color: colors.textPrimary, marginBottom: 4 },
  sectionSub:   { fontFamily: typography.regular,   fontSize: 13, color: colors.textSecondary, marginBottom: spacing.md },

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

  levelCard: {
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: BLUE_SOFT,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    shadowColor: '#102A56',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  levelCardPressed: { opacity: 0.92 },
  levelLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    marginRight: 8,
    minWidth: 0,
  },
  levelIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginRight: 10,
    flexShrink: 0,
  },
  levelInfo: { flex: 1 },
  levelLabel: { fontFamily: typography.extraBold, fontSize: 16, color: colors.textPrimary, marginBottom: 4 },
  levelDesc:    { fontFamily: typography.regular, fontSize: 13, color: colors.textSecondary, lineHeight: 18 },

  levelRight: { alignItems: 'center', gap: 8, flexShrink: 0, justifyContent: 'center', alignSelf: 'center' },
  getStartedBtn: {
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: BLUE,
  },
  getStartedInner: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  getStartedText: { fontFamily: typography.bold, color: '#FFFFFF', fontSize: 13 },

  emptyCard: {
    backgroundColor: '#F8FAFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DCE5F5',
    padding: spacing.lg,
    alignItems: 'center',
    gap: 10,
    marginBottom: spacing.md,
  },
  emptyTitle: { fontFamily: typography.bold,    fontSize: 15, color: colors.textPrimary,   marginBottom: 4 },
  emptySub:   { fontFamily: typography.regular, fontSize: 13, color: colors.textMuted, textAlign: 'center' },

  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: spacing.lg,
    width: '100%',
    maxWidth: 400,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 10,
  },
  modalTitle: {
    fontFamily: typography.extraBold,
    fontSize: 20,
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  modalTable: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E4EAF7',
    overflow: 'hidden',
    marginBottom: spacing.md,
  },
  modalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F4FB',
  },
  modalRowLabel: { fontFamily: typography.semiBold, color: colors.textSecondary, fontSize: 13 },
  modalRowValue: { fontFamily: typography.bold,     color: colors.textPrimary,   fontSize: 13, maxWidth: '60%', textAlign: 'right' },
  modalNote: {
    backgroundColor: '#F0F5FF',
    borderRadius: 12,
    padding: 14,
    marginBottom: spacing.md,
  },
  modalNoteTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  modalNoteTitle: { fontFamily: typography.bold,    fontSize: 13, color: colors.textPrimary },
  modalNoteItem:  { fontFamily: typography.regular, fontSize: 12, color: colors.textSecondary, lineHeight: 20 },
  modalActions: { flexDirection: 'row', gap: 12 },
  modalCancelBtn: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: { fontFamily: typography.bold, color: colors.gray600, fontSize: 15 },
  modalStartBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: 12,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalStartText: { fontFamily: typography.bold, color: colors.textInverse, fontSize: 15 },
});
