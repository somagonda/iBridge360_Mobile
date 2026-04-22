import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAppSelector } from '../../app/hooks';
import { RouteNames } from '../../navigation/routeNames';
import { colors, typography } from '../../theme';

export function AppHeader() {
  const navigation = useNavigation<any>();
  const user = useAppSelector((s) => s.auth.user);
  const initials = `${user?.firstName?.[0] ?? 'L'}${user?.lastName?.[0] ?? 'U'}`;
  return (
    <View style={styles.container}>
      <View>
        <Image source={require('../../assets/logo/Ibridge360.png')} style={styles.logo} resizeMode="contain" />
      </View>
      <View style={styles.right}>
        <Pressable
          style={styles.avatar}
          onPress={() => navigation.navigate(RouteNames.Profile)}
          accessibilityLabel="Open profile"
        >
          <Text style={styles.avatarText}>{initials.toUpperCase()}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 60,
    backgroundColor: '#FFFFFF',
    borderBottomColor: '#E5EAF4',
    borderBottomWidth: 1,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  logo: {
    width: 135,
    height: 35,
    resizeMode: 'contain',
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#EAF0FF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#D6E0F8',
  },
  avatarText: {
    fontFamily: typography.bold,
    color: colors.primary,
  },
});
