import React, { useEffect, useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import Svg, { Path } from 'react-native-svg';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { ScreenHeader } from '../components/common/ScreenHeader';
import { fetchUserResults } from '../features/capability/capabilitySlice';
import { RouteNames } from '../navigation/routeNames';
import { colors, typography } from '../theme';
import { spacing } from '../theme/spacing';

type Params = {
  ResultsList: { topicName?: string; topicId?: string };
};

function IconChevron({ color = colors.primary, size = 16 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M9 18l6-6-6-6" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function IconClipboard({ color = colors.primary, size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v0a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2Z" stroke={color} strokeWidth="2" />
    </Svg>
  );
}

/** Parses flexible date strings that Android's Date() may reject (e.g. "2024-01-15 10:30:00") */
function formatDate(raw?: string): string {
  if (!raw) return '—';
  // Replace space separator with 'T' for ISO 8601 compliance on Android
  const iso = String(raw).replace(' ', 'T');
  const d = new Date(iso);
  if (isNaN(d.getTime())) return raw; // fallback: show raw string
  return d.toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function ResultsListScreen() {
  const dispatch = useAppDispatch();
  const navigation = useNavigation<any>();
  const route = useRoute<RouteProp<Params, 'ResultsList'>>();
  const { topicName, topicId } = route.params ?? {};

  const capabilityUser = useAppSelector((s) => s.auth.capabilityUser);
  const ibridgeUser = useAppSelector((s) => s.auth.user);
  const userId =
    (capabilityUser as Record<string, unknown> | null)?.userid as string | undefined ??
    (capabilityUser as Record<string, unknown> | null)?.userId as string | undefined ??
    (capabilityUser as Record<string, unknown> | null)?._id as string | undefined ??
    ibridgeUser?._id;

  const { userResults, userResultsLoading } = useAppSelector((s) => s.capability);

  useEffect(() => {
    if (userId) dispatch(fetchUserResults(userId));
  }, [dispatch, userId]);

  const filtered = useMemo(() => {
    if (!topicName) return userResults;
    return userResults.filter(
      (r) => r.topicname?.toLowerCase() === topicName.toLowerCase(),
    );
  }, [userResults, topicName]);

  const title = topicName ?? 'All Results';

  return (
    <View style={styles.screen}>
      <ScreenHeader title={title} subtitle={`${filtered.length} test${filtered.length !== 1 ? 's' : ''}`} />

      {userResultsLoading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={styles.loadingText}>Loading results…</Text>
        </View>
      ) : filtered.length === 0 ? (
        <View style={styles.emptyWrap}>
          <IconClipboard color={colors.textMuted} size={44} />
          <Text style={styles.emptyTitle}>No results yet</Text>
          <Text style={styles.emptySub}>Complete a test to see your results here.</Text>
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
          {filtered.map((item, idx) => (
            <Pressable
              key={`${item?.test_id ?? 'r'}-${idx}`}
              style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
              onPress={() =>
                navigation.replace(RouteNames.ViewResults, {
                  testId: item?.test_id ?? '',
                  topicName: item?.topicname,
                  levelName: item?.skill_level,
                  resultUserId: userId, // pass the same userId used to fetch the list
                  exitToResultsList: true,
                })
              }
            >
              <View style={styles.cardLeft}>
                <View style={styles.cardIconWrap}>
                  <IconClipboard color={colors.primary} size={18} />
                </View>
                <View style={styles.cardInfo}>
                  <Text style={styles.cardTopic} numberOfLines={1}>
                    {item?.topicname || title}
                  </Text>
                  <Text style={styles.cardLevel} numberOfLines={1}>
                    {item?.skill_level || '—'}
                  </Text>
                  <Text style={styles.cardDate}>{formatDate(item?.insertedDate)}</Text>
                </View>
              </View>
              <View style={styles.cardRight}>
                <View style={styles.viewBadge}>
                  <Text style={styles.viewBadgeText}>View</Text>
                </View>
                <IconChevron color={colors.primary} size={16} />
              </View>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.md, gap: 10, paddingBottom: 32 },

  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { fontFamily: typography.regular, color: colors.textSecondary, fontSize: 14 },

  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: spacing.lg },
  emptyTitle: { fontFamily: typography.bold, fontSize: 17, color: colors.textPrimary },
  emptySub: { fontFamily: typography.regular, fontSize: 13, color: colors.textSecondary, textAlign: 'center' },

  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.primaryMid,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    shadowColor: colors.primary,
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  cardLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardIconWrap: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: colors.primaryLight,
    alignItems: 'center', justifyContent: 'center',
  },
  cardInfo: { flex: 1 },
  cardTopic: { fontFamily: typography.bold, fontSize: 14, color: colors.textPrimary },
  cardLevel: { fontFamily: typography.semiBold, fontSize: 12, color: colors.primary, marginTop: 2 },
  cardDate: { fontFamily: typography.regular, fontSize: 11, color: colors.textMuted, marginTop: 2 },

  cardRight: { alignItems: 'center', gap: 8, paddingLeft: 8 },
  viewBadge: {
    backgroundColor: colors.primaryLight,
    borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5,
    borderWidth: 1, borderColor: colors.primaryMid,
  },
  viewBadgeText: { fontFamily: typography.semiBold, fontSize: 11, color: colors.primary },
});
