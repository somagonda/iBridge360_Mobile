import React, { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { FeatureCard } from '../components/common/FeatureCard';
import { Screen, Subtitle, Title } from '../components/common/Ui';
import { strings } from '../constants/strings/en';
import { fetchPrograms } from '../features/programs/programsSlice';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { typography } from '../theme/typography';

export function DashboardScreen() {
  const dispatch = useAppDispatch();
  const { assigned, explore, loading, error } = useAppSelector((s) => s.programs);
  const user = useAppSelector((s) => s.auth.user);
  const userId = useAppSelector((s) => s.auth.user?._id);
  const safeAssigned = Array.isArray(assigned) ? assigned : [];
  const safeExplore = Array.isArray(explore) ? explore : [];
  const displayName = [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim() || 'Learner';

  useEffect(() => {
    dispatch(fetchPrograms(userId));
  }, [dispatch, userId]);

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <Text style={styles.greeting}>Welcome, {displayName}</Text>
          <Title>{strings.dashboard.title}</Title>
          <Subtitle>{strings.dashboard.subtitle}</Subtitle>
          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{safeAssigned.length}</Text>
              <Text style={styles.statLabel}>Assigned</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{safeExplore.length}</Text>
              <Text style={styles.statLabel}>Explore</Text>
            </View>
          </View>
        </View>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Assigned Programs</Text>
          <Text style={styles.sectionMeta}>{safeAssigned.length}</Text>
        </View>
        {loading ? <Text style={styles.infoText}>Loading assigned programs...</Text> : null}
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
        {safeAssigned.length > 0 ? (
          safeAssigned.map((item) => (
            <FeatureCard
              key={item.id}
              title={item.title}
              subtitle={item.subtitle}
              imageUri={item.imageUrl}
              meta={item.meta}
              ctaLabel="Start learning"
            />
          ))
        ) : (
          <FeatureCard title="No assigned programs yet" subtitle="Purchase or get assigned a program to start your learning journey." />
        )}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Explore Programs</Text>
          <Text style={styles.sectionMeta}>{safeExplore.length}</Text>
        </View>
        {safeExplore.length > 0 ? (
          safeExplore.map((item) => (
            <FeatureCard
              key={item.id}
              title={item.title}
              subtitle={item.subtitle}
              imageUri={item.imageUrl}
              meta={item.meta}
              ctaLabel="Enroll now"
            />
          ))
        ) : (
          <FeatureCard title="No explore programs available" subtitle="Program catalog will appear here with enroll and payment options." />
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: spacing.md,
    borderColor: '#DCE5F5',
    borderWidth: 1,
    marginBottom: spacing.md,
    shadowColor: '#1F2A44',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 4,
  },
  greeting: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '700',
    marginBottom: spacing.xs,
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#F6F9FF',
    borderRadius: 12,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderColor: '#E3EAF8',
    borderWidth: 1,
  },
  statValue: {
    ...typography.title,
    fontSize: 20,
    color: colors.primary,
  },
  statLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  sectionHeader: {
    marginTop: spacing.md,
    marginBottom: spacing.sm,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    ...typography.body,
    color: colors.textPrimary,
    fontWeight: '700',
  },
  sectionMeta: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  infoText: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  errorText: {
    ...typography.caption,
    color: colors.error,
    marginBottom: spacing.sm,
  },
});
