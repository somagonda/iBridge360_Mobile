import React from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { ScreenHeader } from '../components/common/ScreenHeader';
import { companyContact, companyLinks } from '../config/companyLinks';
import { colors, typography } from '../theme';
import { spacing } from '../theme/spacing';

function openUrl(url: string) {
  Linking.openURL(url).catch(() => {});
}

/* ─── Contact row icons ─── */
function IconPhone({ color = colors.primary, size = 22 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6.6 10.8c1.4 2.8 3.8 5.2 6.6 6.6l2.2-2.2c.3-.3.8-.4 1.2-.2 1 .4 2.1.6 3.2.6.7 0 1.2.5 1.2 1.2V20c0 .7-.5 1.2-1.2 1.2C9.4 21.2 2.8 14.6 2.8 6.2 2.8 5.5 3.3 5 4 5h2.1c.7 0 1.2.5 1.2 1.2 0 1.1.2 2.2.6 3.2.2.4.1.9-.2 1.2L6.6 10.8z"
        fill={color}
      />
    </Svg>
  );
}

function IconMail({ color = colors.primary, size = 22 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="5" width="18" height="14" rx="2" stroke={color} strokeWidth="1.8" />
      <Path d="M3 7l9 6 9-6" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
    </Svg>
  );
}

function IconPin({ color = colors.primary, size = 22 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 21s7-4.35 7-10a7 7 0 1 0-14 0c0 5.65 7 10 7 10z"
        stroke={color}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <Circle cx="12" cy="11" r="2.2" fill={color} />
    </Svg>
  );
}

/* ─── Social logos (white on brand tiles — this screen only) ─── */
const BRAND = {
  facebook: '#1877F2',
  linkedIn: '#0A66C2',
  youtube: '#FF0000',
} as const;

const SOCIAL_ICON_BOX = 48;
const SOCIAL_BRAND_RADIUS = 14;

function SocialIconFacebook({ size = 24 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="#FFFFFF">
      <Path d="M22 12a10 10 0 1 0-11.5 9.9v-7H7V12h3.5V9.5c0-3.4 2-5.3 5.2-5.3 1.5 0 3 .3 3 .3V8h-1.7c-1.7 0-2.2 1-2.2 2.1V12h3.8l-.6 2.9h-3.2v7A10 10 0 0 0 22 12z" />
    </Svg>
  );
}

function SocialIconLinkedIn({ size = 24 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="#FFFFFF">
      <Path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452z" />
    </Svg>
  );
}

function SocialIconYouTube({ size = 28 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="#FFFFFF">
      <Path d="M10 8.5v7l6.5-3.5L10 8.5z" />
    </Svg>
  );
}

function SocialIconInstagram({ size = 24 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="3" width="18" height="18" rx="5" stroke="#FFFFFF" strokeWidth="1.65" />
      <Circle cx="12" cy="12" r="4.2" stroke="#FFFFFF" strokeWidth="1.65" />
      <Circle cx="17.5" cy="6.5" r="1.25" fill="#FFFFFF" />
    </Svg>
  );
}

function InstagramGradientTile() {
  const id = 'contactIgGrad';
  const n = SOCIAL_ICON_BOX;
  return (
    <Svg width={n} height={n} style={StyleSheet.absoluteFillObject} viewBox={`0 0 ${n} ${n}`}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="1" x2="1" y2="0">
          <Stop offset="0" stopColor="#F58529" />
          <Stop offset="0.45" stopColor="#DD2A7B" />
          <Stop offset="1" stopColor="#8134AF" />
        </LinearGradient>
      </Defs>
      <Rect width={n} height={n} rx={SOCIAL_BRAND_RADIUS} fill={`url(#${id})`} />
    </Svg>
  );
}

type SocialEntry = {
  key: string;
  label: string;
  url: string;
  Icon: React.ComponentType<{ size?: number }>;
  brand: 'facebook' | 'linkedIn' | 'youtube' | 'instagram';
};

const SOCIALS: SocialEntry[] = [
  { key: 'fb', label: 'Facebook', url: companyLinks.facebook, Icon: SocialIconFacebook, brand: 'facebook' },
  { key: 'li', label: 'LinkedIn', url: companyLinks.linkedInCompany, Icon: SocialIconLinkedIn, brand: 'linkedIn' },
  { key: 'yt', label: 'YouTube', url: companyLinks.youtube, Icon: SocialIconYouTube, brand: 'youtube' },
  { key: 'ig', label: 'Instagram', url: companyLinks.instagram, Icon: SocialIconInstagram, brand: 'instagram' },
];

function ContactCard({
  children,
  icon,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.contactCard}>
      <View style={styles.iconBubble}>{icon}</View>
      <View style={styles.contactCardBody}>{children}</View>
    </View>
  );
}

export function ContactUsScreen() {
  return (
    <View style={styles.root}>
      <ScreenHeader title="Contact Us" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <Text style={styles.heroTitle}>We are here to help</Text>
          <Text style={styles.heroSub}>
            Reach us by phone or email for product questions, partnerships, or learner support. Office visits are by
            appointment.
          </Text>
        </View>

        <Text style={styles.sectionLabel}>Get in touch</Text>

        <ContactCard icon={<IconPhone size={22} color={colors.primary} />}>
          <Text style={styles.cardLabel}>Phone</Text>
          <Pressable onPress={() => openUrl(companyContact.phoneTel)} hitSlop={8}>
            <Text style={styles.cardValue}>{companyContact.phoneDisplay}</Text>
          </Pressable>
        </ContactCard>

        <ContactCard icon={<IconMail size={22} color={colors.primary} />}>
          <Text style={styles.cardLabel}>Email</Text>
          <Pressable onPress={() => openUrl(`mailto:${companyContact.email}`)} hitSlop={8}>
            <Text style={styles.cardValue}>{companyContact.email}</Text>
          </Pressable>
        </ContactCard>

        <ContactCard icon={<IconPin size={22} color={colors.primary} />}>
          <Text style={styles.cardLabel}>Head office</Text>
          <Text style={styles.cardAddressHint}>Bengaluru, Karnataka</Text>
          <Text style={styles.cardAddress}>{companyContact.headOfficeAddressLines.join('\n')}</Text>
        </ContactCard>

        <ContactCard icon={<IconPin size={22} color={colors.primary} />}>
          <Text style={styles.cardLabel}>Branch office</Text>
          <Text style={styles.cardAddressHint}>Hassan, Karnataka</Text>
          <Text style={styles.cardAddress}>{companyContact.branchOfficeAddressLines.join('\n')}</Text>
        </ContactCard>

        <Text style={[styles.sectionLabel, { marginTop: spacing.lg }]}>Follow us</Text>
        <Text style={styles.sectionHint}>Official company channels</Text>

        <View style={styles.socialRow}>
          {SOCIALS.map(({ key, label, url, Icon, brand }) => {
            const isInstagram = brand === 'instagram';
            const solid =
              brand === 'facebook'
                ? BRAND.facebook
                : brand === 'linkedIn'
                  ? BRAND.linkedIn
                  : brand === 'youtube'
                    ? BRAND.youtube
                    : undefined;
            return (
              <Pressable
                key={key}
                style={({ pressed }) => [styles.socialTile, pressed && styles.socialTilePressed]}
                onPress={() => openUrl(url)}
                accessibilityRole="link"
                accessibilityLabel={label}
              >
                <View style={styles.socialTileInner}>
                  <View style={styles.socialBrandWrap}>
                    {isInstagram ? (
                      <InstagramGradientTile />
                    ) : (
                      <View style={[styles.socialBrandSolid, { backgroundColor: solid! }]} />
                    )}
                    <View style={styles.socialIconLayer} pointerEvents="none">
                      <Icon size={brand === 'youtube' ? 28 : 24} />
                    </View>
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.footerBlock}>
          <Text style={styles.footerCopy}>Copyright © 2026 All rights reserved by iBridge360.</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xl * 1.5,
    paddingTop: spacing.sm,
  },
  hero: {
    backgroundColor: colors.primary,
    borderRadius: 16,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  heroTitle: {
    fontFamily: typography.extraBold,
    fontSize: 20,
    color: colors.textInverse,
    marginBottom: 8,
  },
  heroSub: {
    fontFamily: typography.regular,
    fontSize: 14,
    lineHeight: 21,
    color: 'rgba(255,255,255,0.88)',
  },
  sectionLabel: {
    fontFamily: typography.bold,
    fontSize: 13,
    letterSpacing: 0.6,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    marginBottom: 10,
    marginLeft: 2,
  },
  sectionHint: {
    fontFamily: typography.regular,
    fontSize: 12,
    color: colors.textMuted,
    marginTop: -6,
    marginBottom: 12,
    marginLeft: 2,
  },
  contactCard: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: spacing.md,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E8EDF5',
    shadowColor: '#0A1A3A',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  iconBubble: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  contactCardBody: {
    flex: 1,
    justifyContent: 'center',
    minHeight: 48,
  },
  cardLabel: {
    fontFamily: typography.medium,
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  cardValue: {
    fontFamily: typography.semiBold,
    fontSize: 16,
    color: colors.primary,
  },
  cardAddressHint: {
    fontFamily: typography.semiBold,
    fontSize: 12,
    color: colors.primary,
    marginBottom: 6,
  },
  cardAddress: {
    fontFamily: typography.regular,
    fontSize: 14,
    lineHeight: 22,
    color: colors.textPrimary,
  },
  socialRow: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 0,
  },
  socialTile: {
    flex: 1,
    minWidth: 0,
    maxWidth: '25%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 0,
    paddingHorizontal: 0,
    backgroundColor: 'transparent',
  },
  socialTilePressed: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
  socialTileInner: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    overflow: 'hidden',
  },
  socialBrandWrap: {
    position: 'relative',
    width: SOCIAL_ICON_BOX,
    height: SOCIAL_ICON_BOX,
    borderRadius: SOCIAL_BRAND_RADIUS,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  socialBrandSolid: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: SOCIAL_BRAND_RADIUS,
  },
  socialIconLayer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerBlock: {
    marginTop: spacing.xl,
    paddingTop: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: '#E5EAF4',
    alignItems: 'center',
  },
  footerCopy: {
    fontFamily: typography.medium,
    fontSize: 11,
    lineHeight: 16,
    color: colors.textMuted,
    textAlign: 'center',
    paddingHorizontal: spacing.sm,
    maxWidth: '100%',
  },
});
