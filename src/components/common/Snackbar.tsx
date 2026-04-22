import React, { useCallback, useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { IconCheck, IconClose, IconInfo } from '../icons/EducationIcons';
import { colors, typography } from '../../theme';
import { radius, spacing } from '../../theme/spacing';

export type SnackbarType = 'success' | 'error' | 'info';

interface SnackbarProps {
  visible: boolean;
  message: string;
  type?: SnackbarType;
  duration?: number;
  onHide: () => void;
}

const TYPE_CONFIG: Record<
  SnackbarType,
  { bg: string; border: string; textColor: string; icon: 'check' | 'close' | 'info' }
> = {
  success: { bg: '#F0FDF4', border: colors.success, textColor: colors.success, icon: 'check' },
  error: { bg: '#FEF2F2', border: colors.error, textColor: colors.error, icon: 'close' },
  info: { bg: '#EEF3FF', border: colors.primary, textColor: colors.primary, icon: 'info' },
};

export function Snackbar({
  visible,
  message,
  type = 'info',
  duration = 3000,
  onHide,
}: SnackbarProps) {
  const translateY = useRef(new Animated.Value(80)).current;
  const opacity    = useRef(new Animated.Value(0)).current;
  const timerRef   = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hide = useCallback(() => {
    Animated.parallel([
      Animated.timing(translateY, { toValue: 80, duration: 250, useNativeDriver: true }),
      Animated.timing(opacity,    { toValue: 0,  duration: 250, useNativeDriver: true }),
    ]).start(() => onHide());
  }, [translateY, opacity, onHide]);

  useEffect(() => {
    if (visible) {
      if (timerRef.current) clearTimeout(timerRef.current);

      Animated.parallel([
        Animated.spring(translateY, { toValue: 0, useNativeDriver: true, bounciness: 6 }),
        Animated.timing(opacity,    { toValue: 1, duration: 200, useNativeDriver: true }),
      ]).start();

      timerRef.current = setTimeout(hide, duration);
    } else {
      translateY.setValue(80);
      opacity.setValue(0);
    }

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [visible, duration, hide, translateY, opacity]);

  if (!visible) return null;

  const cfg = TYPE_CONFIG[type];

  return (
    <Animated.View
      style={[
        styles.container,
        { backgroundColor: cfg.bg, borderColor: cfg.border },
        { transform: [{ translateY }], opacity },
      ]}
    >
      <View style={[styles.iconWrap, { backgroundColor: cfg.border }]}>
        {cfg.icon === 'check' ? (
          <IconCheck size={14} color="#FFFFFF" />
        ) : cfg.icon === 'info' ? (
          <IconInfo size={14} color="#FFFFFF" />
        ) : (
          <IconClose size={14} color="#FFFFFF" />
        )}
      </View>
      <Text style={[styles.message, { color: cfg.textColor }]} numberOfLines={3}>
        {message}
      </Text>
      <TouchableOpacity onPress={hide} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
        <View style={styles.closeHit}>
          <IconClose size={16} color={cfg.textColor} />
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

/**
 * Hook for easily driving a Snackbar from anywhere.
 *
 * const { snackbar, showSnackbar } = useSnackbar();
 * // render <Snackbar {...snackbar} onHide={snackbar.onHide} /> in your JSX
 * // call  showSnackbar('Saved!', 'success')  to trigger it
 */
export function useSnackbar() {
  const [state, setState] = React.useState<{
    visible: boolean;
    message: string;
    type: SnackbarType;
  }>({ visible: false, message: '', type: 'info' });

  const showSnackbar = useCallback((message: string, type: SnackbarType = 'info') => {
    setState({ visible: true, message, type });
  }, []);

  const hideSnackbar = useCallback(() => {
    setState((s) => ({ ...s, visible: false }));
  }, []);

  return {
    snackbar: { ...state, onHide: hideSnackbar },
    showSnackbar,
  };
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: spacing.lg,
    left: spacing.md,
    right: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderRadius: radius.lg,
    paddingVertical: 12,
    paddingHorizontal: 14,
    shadowColor: '#000',
    shadowOpacity: 0.10,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
    zIndex: 9999,
  },
  iconWrap: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  message: {
    flex: 1,
    fontSize: 13,
    fontFamily: typography.semiBold,
    lineHeight: 18,
  },
  closeHit: {
    padding: 4,
    flexShrink: 0,
  },
});
