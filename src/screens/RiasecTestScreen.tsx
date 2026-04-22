import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Svg, { Path } from 'react-native-svg';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { ScreenHeader } from '../components/common/ScreenHeader';
import {
  fetchRiasecQuestions,
  fetchRiasecResult,
  saveRiasecResult,
  RiasecCategoryScores,
} from '../features/selfDiscovery/selfDiscoverySlice';
import { RouteNames } from '../navigation/routeNames';
import { colors, typography } from '../theme';
import { spacing } from '../theme/spacing';

// ─── Scale options — mirrors web (5=Strongly Agree … 1=Strongly Disagree) ────
const SCALE: Array<{ value: number; label: string; fillColor: string; emptyColor: string; size: number }> = [
  { value: 5, label: 'Strongly\nAgree',    fillColor: '#16A34A', emptyColor: '#DCFCE7', size: 52 },
  { value: 4, label: 'Agree',              fillColor: '#4ADE80', emptyColor: '#D1FAE5', size: 42 },
  { value: 3, label: 'Neutral',            fillColor: '#9CA3AF', emptyColor: '#F3F4F6', size: 34 },
  { value: 2, label: 'Disagree',           fillColor: '#3B82F6', emptyColor: '#DBEAFE', size: 42 },
  { value: 1, label: 'Strongly\nDisagree', fillColor: '#1D4ED8', emptyColor: '#BFDBFE', size: 52 },
];

const QUESTIONS_PER_PAGE = 10;

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function IconCheck({ size = 16 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M5 13l4 4L19 7" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function IconChevron({ dir = 'right', size = 18, color = '#fff' }: { dir?: 'left' | 'right'; size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d={dir === 'right' ? 'M9 18l6-6-6-6' : 'M15 18l-6-6 6-6'}
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

// ─── Single question row ──────────────────────────────────────────────────────
function QuestionRow({
  qIndex,
  text,
  selected,
  onSelect,
}: {
  qIndex: number;
  text: string;
  selected?: number;
  onSelect: (value: number) => void;
}) {
  return (
    <View style={[styles.qRow, !!selected && styles.qRowAnswered]}>
      <Text style={styles.qNum}>{qIndex + 1}</Text>
      <Text style={styles.qText}>{text}</Text>

      <View style={styles.scaleRow}>
        <Text style={styles.scaleLabel}>Agree</Text>
        <View style={styles.circles}>
          {SCALE.map((opt) => {
            const isSelected = selected === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => onSelect(opt.value)}
                style={[
                  styles.circle,
                  {
                    width: opt.size,
                    height: opt.size,
                    borderRadius: opt.size / 2,
                    backgroundColor: isSelected ? opt.fillColor : opt.emptyColor,
                    borderColor: opt.fillColor,
                  },
                ]}
              >
                {isSelected && <IconCheck size={Math.round(opt.size * 0.4)} />}
              </Pressable>
            );
          })}
        </View>
        <Text style={[styles.scaleLabel, { color: '#1D4ED8' }]}>Disagree</Text>
      </View>
    </View>
  );
}

// ─── RiasecTestScreen ─────────────────────────────────────────────────────────
export function RiasecTestScreen() {
  const navigation = useNavigation<any>();
  const dispatch = useAppDispatch();
  const scrollRef = useRef<ScrollView>(null);

  const user = useAppSelector((s) => s.auth.user);
  const { riasecQuestions, riasecQuestionsLoading, riasecResult, riasecResultLoading, riasecSaving } =
    useAppSelector((s) => s.selfDiscovery);

  const [shuffled, setShuffled] = useState(riasecQuestions);
  const [page, setPage] = useState(0);
  // Map of globalIndex → { value, category }
  const [selections, setSelections] = useState<Record<number, { value: number; category: string }>>({});

  // ── Safety guard: verify no prior result exists before allowing test ──────
  // This catches network-delay race conditions where SelfDiscoveryScreen
  // had a stale null result and sent the user here incorrectly.
  useEffect(() => {
    if (!user?._id) return;
    // If result already in Redux, redirect immediately
    if (riasecResult) {
      navigation.replace(RouteNames.RiasecResult);
      return;
    }
    // Re-fetch from API to be 100% sure (network-delay guard)
    dispatch(fetchRiasecResult(user._id)).then((action) => {
      if (fetchRiasecResult.fulfilled.match(action) && action.payload) {
        navigation.replace(RouteNames.RiasecResult);
      }
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    dispatch(fetchRiasecQuestions());
  }, [dispatch]);

  useEffect(() => {
    if (riasecQuestions.length > 0) {
      setShuffled(shuffle(riasecQuestions));
    }
  }, [riasecQuestions]);

  const totalPages = Math.ceil(shuffled.length / QUESTIONS_PER_PAGE);
  const pageStart = page * QUESTIONS_PER_PAGE;
  const pageEnd   = pageStart + QUESTIONS_PER_PAGE;
  const currentQuestions = shuffled.slice(pageStart, pageEnd);

  const answeredTotal = Object.keys(selections).length;
  const answeredOnPage = useMemo(() => {
    let count = 0;
    for (let i = pageStart; i < pageEnd; i++) {
      if (selections[i] !== undefined) count++;
    }
    return count;
  }, [selections, pageStart, pageEnd]);

  const pageComplete = answeredOnPage === currentQuestions.length;
  const progress = shuffled.length > 0 ? answeredTotal / shuffled.length : 0;

  const handleSelect = useCallback((globalIndex: number, value: number, category: string) => {
    setSelections((prev) => ({ ...prev, [globalIndex]: { value, category } }));
  }, []);

  const handleNext = () => {
    if (!pageComplete) {
      Alert.alert('Incomplete', 'Please answer all questions on this page before continuing.');
      return;
    }
    setPage((p) => p + 1);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const handlePrev = () => {
    setPage((p) => Math.max(0, p - 1));
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const handleSubmit = async () => {
    if (!pageComplete) {
      Alert.alert('Incomplete', 'Please answer all questions on this page before submitting.');
      return;
    }
    if (!user?._id) {
      Alert.alert('Error', 'User not found. Please sign in again.');
      return;
    }

    const categoryScores: RiasecCategoryScores = {};
    let totalScore = 0;
    Object.values(selections).forEach(({ value, category }) => {
      categoryScores[category as keyof RiasecCategoryScores] =
        (categoryScores[category as keyof RiasecCategoryScores] ?? 0) + value;
      totalScore += value;
    });

    const result = await dispatch(
      saveRiasecResult({ userId: user._id, totalScore, categoryScores }),
    );
    if (saveRiasecResult.fulfilled.match(result)) {
      navigation.replace(RouteNames.RiasecResult);
    } else {
      Alert.alert('Error', (result.payload as string) || 'Failed to save results. Please try again.');
    }
  };

  // Show loading while either verifying prior result OR fetching questions
  if (riasecResultLoading || riasecQuestionsLoading || shuffled.length === 0) {
    return (
      <View style={styles.screen}>
        <ScreenHeader title="RIASEC Test" subtitle="Loading…" />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>
            {riasecResultLoading ? 'Checking your progress…' : 'Preparing your assessment…'}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Career Personality Test"
        subtitle={`Page ${page + 1} of ${totalPages}`}
        onBack={() => navigation.navigate(RouteNames.SelfDiscovery)}
      />

      {/* Progress bar */}
      <View style={styles.progressWrap}>
        <View style={styles.progressBg}>
          <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
        </View>
        <Text style={styles.progressLabel}>{answeredTotal} / {shuffled.length} answered</Text>
      </View>

      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        {currentQuestions.map((q, localIdx) => {
          const globalIdx = pageStart + localIdx;
          return (
            <QuestionRow
              key={q._id}
              qIndex={globalIdx}
              text={q.questionText}
              selected={selections[globalIdx]?.value}
              onSelect={(val) => handleSelect(globalIdx, val, q.category)}
            />
          );
        })}

        {/* Navigation buttons */}
        <View style={styles.navRow}>
          <Pressable
            style={[styles.navBtn, styles.navBtnOutline, page === 0 && styles.navBtnDisabled]}
            onPress={handlePrev}
            disabled={page === 0}
          >
            <IconChevron dir="left" color={page === 0 ? '#CBD5E1' : colors.primary} size={18} />
            <Text style={[styles.navBtnOutlineText, page === 0 && { color: '#CBD5E1' }]}>Previous</Text>
          </Pressable>

          {page < totalPages - 1 ? (
            <Pressable
              style={[styles.navBtn, styles.navBtnPrimary, !pageComplete && styles.navBtnDisabled]}
              onPress={handleNext}
              disabled={!pageComplete}
            >
              <Text style={styles.navBtnText}>Next</Text>
              <IconChevron dir="right" color={!pageComplete ? '#CBD5E1' : '#fff'} size={18} />
            </Pressable>
          ) : (
            <Pressable
              style={[styles.navBtn, styles.navBtnSubmit, (!pageComplete || riasecSaving) && styles.navBtnDisabled]}
              onPress={handleSubmit}
              disabled={!pageComplete || riasecSaving}
            >
              {riasecSaving ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.navBtnText}>Submit Test</Text>
              )}
            </Pressable>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.md, paddingBottom: 32, gap: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { fontFamily: typography.regular, fontSize: 14, color: colors.textSecondary },

  progressWrap: { paddingHorizontal: spacing.md, paddingVertical: 10, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E8EDF5' },
  progressBg: { height: 6, backgroundColor: '#E8EDF5', borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: colors.primary, borderRadius: 3 },
  progressLabel: { fontFamily: typography.semiBold, fontSize: 11, color: colors.textSecondary, marginTop: 4, textAlign: 'right' },

  qRow: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E8EDF5',
  },
  qRowAnswered: { borderColor: colors.primaryMid, backgroundColor: colors.primaryLight },
  qNum: { fontFamily: typography.bold, fontSize: 11, color: colors.primary, marginBottom: 4 },
  qText: { fontFamily: typography.regular, fontSize: 14, color: colors.textPrimary, lineHeight: 21, marginBottom: 14 },

  scaleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  scaleLabel: { fontFamily: typography.semiBold, fontSize: 10, color: '#16A34A', width: 38, textAlign: 'center', lineHeight: 14 },
  circles: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' },
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },

  navRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, gap: 12 },
  navBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 14, borderRadius: 12 },
  navBtnPrimary: { backgroundColor: colors.primary },
  navBtnSubmit: { backgroundColor: '#16A34A' },
  navBtnOutline: { borderWidth: 1.5, borderColor: colors.primary, backgroundColor: '#fff' },
  navBtnDisabled: { opacity: 0.4 },
  navBtnText: { fontFamily: typography.semiBold, fontSize: 14, color: '#fff' },
  navBtnOutlineText: { fontFamily: typography.semiBold, fontSize: 14, color: colors.primary },
});
