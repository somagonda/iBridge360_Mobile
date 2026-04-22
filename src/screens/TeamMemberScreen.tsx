import React from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { ScreenHeader } from '../components/common/ScreenHeader';
import { companyLinks } from '../config/companyLinks';
import { colors, typography } from '../theme';
import { spacing } from '../theme/spacing';

type MemberId = 'aman' | 'rajesh';

const MEMBERS: Record<
  MemberId,
  { title: string; name: string; role: string; bio: string; linkedIn: string; initials: string }
> = {
  aman: {
    title: 'Aman Mustafa',
    name: 'Aman Mustafa',
    role: 'Founder',
    bio:
      'Aman brings 20+ years of corporate experience leading global teams for Fortune 100 clients. He is passionate about mentoring Gen-Z and early-career professionals, combining people leadership with a practical focus on employability and growth.',
    linkedIn: companyLinks.linkedInAman,
    initials: 'AM',
  },
  rajesh: {
    title: 'Rajesh Shanmugam',
    name: 'Rajesh Shanmugam',
    role: 'Founder',
    bio:
      'Rajesh is a software engineer with 25 years of experience in application development across operational and data analytics domains. He has mentored more than a thousand professionals in database, data warehousing, and analytics technologies, and is passionate about transforming job seekers into empowered professionals.',
    linkedIn: companyLinks.linkedInRajesh,
    initials: 'RS',
  },
};

export function TeamMemberScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute();
  const rawId = (route.params as { memberId?: string } | undefined)?.memberId;
  const memberId: MemberId = rawId === 'rajesh' ? 'rajesh' : 'aman';
  const m = MEMBERS[memberId] ?? MEMBERS.aman;

  return (
    <View style={styles.root}>
      <ScreenHeader title={m.title} onBack={() => navigation.goBack()} />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.avatarWrap}>
          <View style={styles.avatar}>
            <Text style={styles.avatarInitials}>{m.initials}</Text>
          </View>
        </View>
        <Text style={styles.name}>{m.name}</Text>
        <Text style={styles.role}>{m.role}</Text>
        <Text style={styles.bio}>{m.bio}</Text>

        <Pressable style={({ pressed }) => [styles.liBtn, pressed && { opacity: 0.9 }]} onPress={() => Linking.openURL(m.linkedIn)}>
          <Text style={styles.liBtnText}>LinkedIn</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    paddingTop: spacing.md,
    alignItems: 'center',
  },
  avatarWrap: { marginBottom: 12 },
  avatar: {
    width: 120,
    height: 120,
    borderRadius: 12,
    backgroundColor: colors.primaryLight,
    borderWidth: 1,
    borderColor: colors.primaryMid,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontFamily: typography.extraBold,
    fontSize: 36,
    color: colors.primary,
  },
  name: {
    fontFamily: typography.extraBold,
    fontSize: 22,
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: 4,
  },
  role: {
    fontFamily: typography.bold,
    fontSize: 15,
    color: colors.primary,
    textAlign: 'center',
    marginBottom: 16,
  },
  bio: {
    fontFamily: typography.regular,
    fontSize: 15,
    lineHeight: 24,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: 24,
  },
  liBtn: {
    alignSelf: 'stretch',
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 8,
  },
  liBtnText: {
    fontFamily: typography.bold,
    fontSize: 16,
    color: colors.textInverse,
  },
});
