import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { FeatureCard } from '../components/common/FeatureCard';
import { Screen, Subtitle, Title } from '../components/common/Ui';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { typography } from '../theme/typography';

export function LearnerCourseScreen() {
  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false}>
        <Title>Learner Course</Title>
        <Subtitle>Videos, progress, learner insights and schedule</Subtitle>
        <View style={styles.progressBand}>
          <View>
            <Text style={styles.progressTitle}>Overall Progress</Text>
            <Text style={styles.progressValue}>0%</Text>
          </View>
          <Text style={styles.progressHint}>Start a program to unlock analytics</Text>
        </View>
        <FeatureCard
          title="Course Videos"
          subtitle="Integrated playlist with chapter-wise completion and continue watch support."
          meta="12 videos - 3h 20m"
          ctaLabel="Continue"
        />
        <FeatureCard
          title="Progress Tracker"
          subtitle="Visual progress across enrolled courses with milestones."
          meta="Current streak - 4 days"
          ctaLabel="View progress"
        />
        <FeatureCard
          title="Learner Insights"
          subtitle="Track learning time, topic completion, and strength areas."
          meta="Weekly report available"
          ctaLabel="Open insights"
        />
        <FeatureCard
          title="Schedule"
          subtitle="Upcoming sessions, reminders and planned study blocks."
          meta="Next class - Today 7:00 PM"
          ctaLabel="View schedule"
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  progressBand: {
    backgroundColor: '#FFFFFF',
    borderColor: '#DCE5F5',
    borderWidth: 1,
    borderRadius: 14,
    padding: spacing.md,
    marginBottom: spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressTitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  progressValue: {
    ...typography.title,
    color: colors.primary,
  },
  progressHint: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});
