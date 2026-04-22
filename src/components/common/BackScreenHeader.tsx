import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, typography } from '../../theme';
import { spacing } from '../../theme/spacing';

export type BackScreenHeaderProps = {
  title: string;
  subtitle?: string;
  onBack: () => void;
  /** Optional right control (e.g. progress text). Keep narrow so title stays readable. */
  right?: React.ReactNode;
};

/**
 * Consistent top bar with safe area, back affordance, and centered title — use across interview flows and reports.
 */
export function BackScreenHeader({ title, subtitle, onBack, right }: BackScreenHeaderProps) {
  const insets = useSafeAreaInsets();
  const padTop = Math.max(insets.top, spacing.sm);

  return (
    <View style={[styles.wrap, { paddingTop: padTop }]}>
      <View style={styles.row}>
        <Pressable
          onPress={onBack}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={styles.side}
        >
          <Text style={styles.backChevron}>←</Text>
          <Text style={styles.backLabel}>Back</Text>
        </Pressable>
        <View style={styles.center}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.subtitle} numberOfLines={2}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <View style={[styles.side, styles.sideRight]}>{right ?? null}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E4EAF7',
    paddingBottom: 10,
    paddingHorizontal: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
  },
  side: {
    width: 76,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  sideRight: { justifyContent: 'flex-end' },
  backChevron: {
    fontSize: 20,
    color: colors.primary,
    fontFamily: typography.semiBold,
    marginTop: -1,
  },
  backLabel: {
    fontFamily: typography.semiBold,
    fontSize: 15,
    color: colors.primary,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  title: {
    fontFamily: typography.bold,
    fontSize: 16,
    color: colors.textPrimary,
    textAlign: 'center',
    width: '100%',
  },
  subtitle: {
    fontFamily: typography.regular,
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 2,
    width: '100%',
  },
});
