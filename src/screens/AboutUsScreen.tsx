import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ScreenHeader } from '../components/common/ScreenHeader';
import { RouteNames } from '../navigation/routeNames';
import { colors, typography } from '../theme';
import { spacing } from '../theme/spacing';

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <Text style={styles.sectionTitle}>{children}</Text>;
}

function Paragraph({ children }: { children: React.ReactNode }) {
  return <Text style={styles.body}>{children}</Text>;
}

export function AboutUsScreen() {
  const navigation = useNavigation<any>();

  return (
    <View style={styles.root}>
      <ScreenHeader title="About us" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Paragraph>
          At iBridge360, our learning solutions are powered by ML–AI technology and have a proven track record of
          driving both individual and business success. Our experiential learning approach allows learners to actively
          engage with the subject and develop practical, real-world skills that can be immediately applied.
        </Paragraph>

        <View style={styles.foundersBlock}>
          <Text style={styles.foundersHeading}>Founders</Text>
          <View style={styles.foundersRow}>
            <Pressable
              style={({ pressed }) => [styles.founderCard, pressed && { opacity: 0.85 }]}
              onPress={() => navigation.navigate(RouteNames.TeamMember, { memberId: 'aman' })}
            >
              <View style={styles.founderAvatar}>
                <Text style={styles.founderInitials}>AM</Text>
              </View>
              <Text style={styles.founderName}>Aman Mustafa</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.founderCard, pressed && { opacity: 0.85 }]}
              onPress={() => navigation.navigate(RouteNames.TeamMember, { memberId: 'rajesh' })}
            >
              <View style={styles.founderAvatar}>
                <Text style={styles.founderInitials}>RS</Text>
              </View>
              <Text style={styles.founderName}>Rajesh Shanmugam</Text>
            </Pressable>
          </View>
        </View>

        <SectionTitle>iBridge360</SectionTitle>
        <Paragraph>
          As an EdTech provider, we are committed to helping organizations boost employee productivity, build strong
          leadership pipelines, and create tailored learning experiences that align with their unique objectives. Our
          blended learning approach combines the best of online and in-person methods to provide a comprehensive and
          effective learning experience.
        </Paragraph>

        <SectionTitle>Our background</SectionTitle>
        <Paragraph>
          We bridge the skills gap between the talent supply and demand sides. We specialize in corporate learning and
          development, focusing on increasing productivity, reducing overhead costs, and up-skilling and cross-skilling
          individuals to build successful careers.
        </Paragraph>

        <SectionTitle>Challenges we face</SectionTitle>
        <Paragraph>
          We understand that we are at the cusp of a revolution where automation may reshape many roles by 2030, and
          that a large share of today’s students may pursue careers that are still emerging. Our mission is to help
          learners collaborate confidently with AI and technology—not fear it—so they stay employable and future-ready.
        </Paragraph>

        <SectionTitle>What we do</SectionTitle>
        <Paragraph>
          We help bridge the gap for graduates to acquire skills valued by organizations. We focus on just-in-time
          knowledge and help learners self-assess their capability improvements so progress is visible and actionable.
        </Paragraph>

        <SectionTitle>How we do it</SectionTitle>
        <Paragraph>
          We assess market-relevant skills, design bootcamps and programs aligned to industry needs, and use ML/AI
          algorithms to optimize the learning process—so practice, feedback, and outcomes stay connected.
        </Paragraph>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl * 1.5, paddingTop: spacing.md },
  body: {
    fontFamily: typography.regular,
    fontSize: 15,
    lineHeight: 24,
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  sectionTitle: {
    fontFamily: typography.bold,
    fontSize: 17,
    color: colors.primary,
    marginBottom: 8,
    marginTop: 4,
  },
  foundersBlock: { marginVertical: spacing.md },
  foundersHeading: {
    fontFamily: typography.bold,
    fontSize: 17,
    color: colors.primary,
    textAlign: 'center',
    marginBottom: 14,
  },
  foundersRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 28,
  },
  founderCard: { alignItems: 'center', width: 120 },
  founderAvatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.primaryLight,
    borderWidth: 2,
    borderColor: colors.primaryMid,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  founderInitials: {
    fontFamily: typography.extraBold,
    fontSize: 26,
    color: colors.primary,
  },
  founderName: {
    fontFamily: typography.semiBold,
    fontSize: 14,
    color: colors.textPrimary,
    textAlign: 'center',
  },
});
