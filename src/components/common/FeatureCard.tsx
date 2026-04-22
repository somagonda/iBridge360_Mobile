import React from 'react';
import { ImageBackground, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors, typography } from '../../theme';
import { IconCheck } from '../icons/EducationIcons';
import { radius, spacing } from '../../theme/spacing';

type FeatureCardProps = {
  title: string;
  subtitle: string;
  meta?: string;
  ctaLabel?: string;
  imageUri?: string;
  /** Called when the CTA button is pressed */
  onPress?: () => void;
  /** If provided, shows a tappable "Learning insights" link */
  onInsightsPress?: () => void;
  /** When true the CTA button is replaced with an "Enrolled" badge */
  isEnrolled?: boolean;
};

export function FeatureCard({
  title,
  subtitle,
  meta,
  ctaLabel,
  imageUri,
  onPress,
  onInsightsPress,
  isEnrolled,
}: FeatureCardProps) {
  const source = imageUri
    ? { uri: imageUri }
    : require('../../assets/images/program-placeholder.jpg');

  return (
    <Pressable style={styles.card} onPress={onPress}>
      <ImageBackground
        source={source}
        style={styles.banner}
        imageStyle={styles.bannerImage}
      >
        <View style={styles.bannerOverlay}>
          <Text style={styles.title}>{title}</Text>
          {meta ? <Text style={styles.meta}>{meta}</Text> : null}
        </View>
      </ImageBackground>

      <View style={styles.body}>
        <Text style={styles.subtitle} numberOfLines={3}>{subtitle}</Text>

        <View style={styles.ctaRow}>
          {/* Left side: Learning insights (purchased only) */}
          {onInsightsPress ? (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={(e) => {
                e.stopPropagation?.();
                onInsightsPress();
              }}
            >
              <Text style={styles.insight}>Learning insights</Text>
            </TouchableOpacity>
          ) : (
            <View />
          )}

          {/* Right side: CTA or Enrolled badge */}
          {isEnrolled ? (
            <View style={styles.enrolledBadge}>
              <IconCheck size={14} color={colors.success} />
              <Text style={styles.enrolledTxt}>Enrolled</Text>
            </View>
          ) : ctaLabel ? (
            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.ctaBtn}
              onPress={onPress}
            >
              <Text style={styles.ctaTxt}>{ctaLabel}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: '#DCE5F5',
    borderWidth: 1,
    borderRadius: radius.md,
    overflow: 'hidden',
    marginBottom: spacing.md,
    shadowColor: '#102A56',
    shadowOpacity: 0.07,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  banner: {
    minHeight: 170,
    justifyContent: 'flex-end',
  },
  bannerImage: {
    borderTopLeftRadius: radius.md,
    borderTopRightRadius: radius.md,
  },
  bannerOverlay: {
    backgroundColor: 'rgba(10, 22, 47, 0.50)',
    padding: spacing.md,
  },
  title: {
    fontFamily: typography.bold,
    fontSize: 18,
    color: colors.textInverse,
    marginBottom: spacing.xs,
  },
  meta: {
    fontFamily: typography.regular,
    color: colors.primaryLight,
    fontSize: 13,
    marginTop: spacing.xs,
  },
  body: { padding: spacing.md },
  subtitle: {
    fontFamily: typography.regular,
    color: colors.textSecondary,
    fontSize: 15,
    lineHeight: 22,
    marginBottom: spacing.md,
  },
  ctaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  // Learning insights — matches original plain-text style
  insight: {
    fontFamily: typography.semiBold,
    color: colors.textPrimary,
    fontSize: 14,
  },

  // CTA button
  ctaBtn: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 18,
  },
  ctaTxt: {
    fontFamily: typography.semiBold,
    color: colors.textInverse,
    fontSize: 14,
  },

  // Enrolled badge
  enrolledBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.successLight,
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  enrolledTxt: {
    fontFamily: typography.semiBold,
    color: colors.success,
    fontSize: 13,
  },
});
