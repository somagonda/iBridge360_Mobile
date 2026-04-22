import React, { useCallback, useMemo } from 'react';
import {
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import Svg, { Circle, Path } from 'react-native-svg';
import { QuestionAnswer } from '../components/capability/QuestionRenderer';
import { CapabilityQuestion } from '../features/capability/capabilitySlice';
import { ScreenHeader } from '../components/common/ScreenHeader';
import { RouteNames } from '../navigation/routeNames';
import { resetToMainTabs } from '../navigation/resetToMainTabs';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, radius } from '../theme/spacing';

// ─── SVG icons ────────────────────────────────────────────────────────────────

function IconCheckCircle({ size = 64 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      <Circle cx="32" cy="32" r="32" fill="#DCFCE7" />
      <Circle cx="32" cy="32" r="24" fill="#16a34a" />
      <Path d="M20 32l9 9L44 23" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function IconHome({ color = '#fff', size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5Z" stroke={color} strokeWidth="2" strokeLinejoin="round" />
      <Path d="M9 21V12h6v9" stroke={color} strokeWidth="2" strokeLinejoin="round" />
    </Svg>
  );
}

function IconArrowRight({ color = '#fff', size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M5 12h14M13 6l6 6-6 6" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getQuestionText(q: CapabilityQuestion): string {
  return q?.description ?? q?.question ?? 'No description provided.';
}

function getAnswerSummary(answer: QuestionAnswer, question: CapabilityQuestion): string {
  const typeId = question?.questiontype_id;
  const choices = question?.choices ?? [];

  if (typeId === 1 || typeId === 6) {
    if (answer.choiceid === 0) return 'Skipped';
    const choice = choices.find((c) => c.choice_id === answer.choiceid);
    return choice ? choice.choice : `Choice #${answer.choiceid}`;
  }
  if (typeId === 2) {
    if ((answer.mchoice?.length ?? 0) === 0) return 'Skipped';
    const labels = answer.mchoice.map((id) => {
      const ch = choices.find((c) => String(c.choice_id) === id);
      return ch ? ch.choice : id;
    });
    return labels.join(', ');
  }
  if (typeId === 3) {
    return (answer.query?.trim() ?? '') || 'Skipped';
  }
  if (typeId === 4) {
    return answer.audio_location ? 'Audio recorded' : 'Skipped';
  }
  if (typeId === 5) {
    return answer.video_location ? 'Video uploaded' : 'Skipped';
  }
  if (typeId === 7) {
    return answer.file_location ? 'File uploaded' : 'Skipped';
  }
  return (answer.query?.trim() ?? '') || 'Skipped';
}

function isAnswered(answer: QuestionAnswer, typeId: number): boolean {
  if (typeId === 1 || typeId === 6) return answer.choiceid !== 0;
  if (typeId === 2) return (answer.mchoice?.length ?? 0) > 0;
  if (typeId === 3) return (answer.query?.trim() ?? '').length > 0;
  if (typeId === 4) return !!answer.audio_location;
  if (typeId === 5) return !!answer.video_location;
  if (typeId === 7) return !!answer.file_location;
  return (answer.query?.trim() ?? '').length > 0;
}

// ─── TestResultScreen ─────────────────────────────────────────────────────────

type RouteParams = {
  questions: CapabilityQuestion[];
  answers: Record<number, QuestionAnswer>;
  testId: string | null;
  topicName?: string;
  levelName?: string;
  /** The userId that was actually used to submit answers — passed to ViewResultsScreen for the fetch */
  resultUserId?: string;
};

const emptyAnswer: QuestionAnswer = {
  choiceid: 0, mchoice: [], query: '', audio_location: null, video_location: null, file_location: null,
};

export function TestResultScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { questions = [], answers = {}, testId, topicName = 'Test', levelName = '', resultUserId } = (route.params ?? {}) as RouteParams;

  // Intercept hardware back only while THIS screen is focused — navigates to Results tab.
  // useFocusEffect ensures the handler is removed when ViewResultsScreen is pushed on top,
  // so back from ViewResultsScreen works normally.
  useFocusEffect(
    useCallback(() => {
      const handler = BackHandler.addEventListener('hardwareBackPress', () => {
        resetToMainTabs(navigation, RouteNames.Results);
        return true;
      });
      return () => handler.remove();
    }, [navigation]),
  );

  const { answered } = useMemo(() => {
    let ans = 0;
    for (const q of questions) {
      const qid = q?.id;
      if (qid == null) continue;
      const a = answers[qid] ?? emptyAnswer;
      if (isAnswered(a, q?.questiontype_id ?? 0)) { ans++; }
    }
    return { answered: ans };
  }, [questions, answers]);

  const resultSubtitle = levelName || 'Result';

  const goToResults = () => resetToMainTabs(navigation, RouteNames.Results);

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title={topicName}
        subtitle={resultSubtitle}
        onBack={goToResults}
      />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        {/* ── Hero ── */}
        <View style={styles.hero}>
          <IconCheckCircle size={72} />
          <Text style={styles.heroTitle}>Test Submitted!</Text>
          <Text style={styles.heroSub}>
            Great effort! Your answers have been submitted successfully.
          </Text>
          {testId ? (
            <View style={styles.testIdBadge}>
              <Text style={styles.testIdText}>Test ID: {testId}</Text>
            </View>
          ) : null}
          <View style={styles.summaryRow}>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryNum}>{answered}</Text>
              <Text style={styles.summaryLabel}>Answered</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Text style={[styles.summaryNum, { color: '#CA8A04' }]}>{questions.length - answered}</Text>
              <Text style={styles.summaryLabel}>Skipped</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Text style={styles.summaryNum}>{questions.length}</Text>
              <Text style={styles.summaryLabel}>Total</Text>
            </View>
          </View>
        </View>

        {/* ── Actions ── */}
        <View style={styles.actionsCol}>
          {testId ? (
            <Pressable
              style={({ pressed }) => [styles.actionBtn, styles.actionBtnPrimary, pressed && { opacity: 0.85 }]}
              onPress={() =>
                navigation.replace(RouteNames.ViewResults, {
                  testId,
                  topicName,
                  levelName,
                  resultUserId, // pass through so ViewResultsScreen fetches with the correct userId
                })
              }
            >
              <IconArrowRight color="#fff" size={18} />
              <Text style={styles.actionBtnText}>View Detailed Results</Text>
            </Pressable>
          ) : null}

          <Pressable
            style={({ pressed }) => [styles.actionBtn, styles.actionBtnHome, pressed && { opacity: 0.85 }]}
            onPress={goToResults}
          >
            <IconHome color={colors.primary} size={18} />
            <Text style={[styles.actionBtnText, { color: colors.primary }]}>Back to Assessments</Text>
          </Pressable>
        </View>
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
  scroll: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xl,
    gap: 16,
  },
  // Hero
  hero: {
    alignItems: 'center',
    paddingTop: spacing.lg,
    gap: 10,
  },
  heroTitle: {
    fontSize: 26,
    fontFamily: typography.bold,
    color: colors.textPrimary,
  },
  heroSub: {
    fontSize: 14,
    fontFamily: typography.regular,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
  },
  testIdBadge: {
    backgroundColor: '#F3F4F6',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  testIdText: {
    fontSize: 12,
    fontFamily: typography.semiBold,
    color: '#6B7280',
  },
  summaryRow: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: '#E4EAF7',
    marginTop: 4,
    alignSelf: 'stretch',
  },
  summaryItem: { flex: 1, alignItems: 'center', gap: 4 },
  summaryNum: { fontFamily: typography.bold, fontSize: 22, color: colors.primary },
  summaryLabel: { fontFamily: typography.regular, fontSize: 12, color: '#6B7280' },
  summaryDivider: { width: 1, backgroundColor: '#E4EAF7', marginVertical: 4 },
  // Actions
  actionsCol: {
    gap: 10,
    marginTop: 4,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 15,
    borderRadius: radius.lg,
  },
  actionBtnPrimary: {
    backgroundColor: colors.primary,
  },
  actionBtnHome: {
    backgroundColor: '#EEF3FF',
    borderWidth: 1.5,
    borderColor: '#BFDBFE',
  },
  actionBtnText: {
    fontSize: 15,
    fontFamily: typography.semiBold,
    color: '#fff',
  },
});
