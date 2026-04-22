import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { colors, typography } from '../../theme';
import { IconClose } from '../icons/EducationIcons';
import { radius } from '../../theme/spacing';

export type ConfirmSheetModalProps = {
  visible: boolean;
  onClose: () => void;
  title: string;
  titleColor?: string;
  subtitle?: string;
  /** Shown in a tinted notice box below the divider */
  warningText?: string;
  /** `danger` = soft red (default). `info` = soft blue (Profile sign-out style). */
  noticeTone?: 'danger' | 'info';
  errorText?: string | null;
  cancelLabel?: string;
  confirmLabel: string;
  /** Red destructive button vs primary (sign-out style) */
  confirmVariant?: 'destructive' | 'primary';
  onConfirm: () => void;
  confirmLoading?: boolean;
  headerIcon?: React.ReactNode;
};

export function ConfirmSheetModal({
  visible,
  onClose,
  title,
  titleColor,
  subtitle,
  warningText,
  noticeTone = 'danger',
  errorText,
  cancelLabel = 'Cancel',
  confirmLabel,
  confirmVariant = 'destructive',
  onConfirm,
  confirmLoading = false,
  headerIcon,
}: ConfirmSheetModalProps) {
  const canClose = !confirmLoading;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={() => canClose && onClose()}
      statusBarTranslucent={false}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <View style={styles.headerLeft}>
              {headerIcon}
              <Text style={[styles.modalTitle, titleColor ? { color: titleColor } : null]} numberOfLines={2}>
                {title}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => canClose && onClose()}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              disabled={!canClose}
            >
              <IconClose size={22} color={colors.textMuted} />
            </TouchableOpacity>
          </View>
          {subtitle ? <Text style={styles.modalSub}>{subtitle}</Text> : null}
          <View style={styles.modalDivider} />

          {warningText ? (
            <View style={noticeTone === 'info' ? styles.infoNoticeBox : styles.deleteWarningBox}>
              <Text style={noticeTone === 'info' ? styles.infoNoticeTxt : styles.deleteWarningTxt}>
                {warningText}
              </Text>
            </View>
          ) : null}

          {errorText ? (
            <View style={[styles.deleteWarningBox, styles.errorBox]}>
              <Text style={styles.errorTxt}>{errorText}</Text>
            </View>
          ) : null}

          <View style={[styles.confirmBtnRow, { marginTop: 20 }]}>
            <Pressable
              style={({ pressed }) => [styles.confirmBtnCancel, pressed && canClose && { opacity: 0.75 }]}
              onPress={onClose}
              disabled={!canClose}
            >
              <Text style={styles.confirmBtnCancelTxt}>{cancelLabel}</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [
                confirmVariant === 'destructive' ? styles.confirmBtnDelete : styles.confirmBtnPrimary,
                pressed && { opacity: 0.85 },
                confirmLoading && { opacity: 0.6 },
              ]}
              onPress={onConfirm}
              disabled={confirmLoading}
            >
              {confirmLoading ? (
                <ActivityIndicator color="#FFF" size="small" />
              ) : (
                <Text style={confirmVariant === 'destructive' ? styles.confirmBtnDeleteTxt : styles.confirmBtnPrimaryTxt}>
                  {confirmLabel}
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginRight: 8,
  },
  modalTitle: {
    flex: 1,
    fontFamily: typography.bold,
    fontSize: 18,
    color: colors.textPrimary,
  },
  modalClose: {
    fontFamily: typography.regular,
    fontSize: 18,
    color: colors.textSecondary,
    padding: 4,
  },
  modalSub: {
    fontFamily: typography.regular,
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: 12,
  },
  modalDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginBottom: 16,
  },
  deleteWarningBox: {
    backgroundColor: '#FFF5F5',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  errorBox: {
    backgroundColor: colors.errorSurface,
    borderColor: colors.errorSurface,
    marginTop: 8,
  },
  deleteWarningTxt: {
    fontFamily: typography.regular,
    fontSize: 13,
    color: colors.textPrimary,
    lineHeight: 20,
  },
  infoNoticeBox: {
    backgroundColor: colors.primaryLight,
    borderWidth: 1,
    borderColor: colors.primaryMid,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  infoNoticeTxt: {
    fontFamily: typography.regular,
    fontSize: 13,
    color: colors.primary,
    lineHeight: 20,
  },
  errorTxt: {
    fontFamily: typography.regular,
    fontSize: 13,
    color: colors.error,
    lineHeight: 20,
  },
  confirmBtnRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  confirmBtnCancel: {
    flex: 1,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  confirmBtnCancelTxt: {
    fontFamily: typography.semiBold,
    fontSize: 15,
    color: colors.textSecondary,
  },
  confirmBtnDelete: {
    flex: 1,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.error,
  },
  confirmBtnDeleteTxt: {
    fontFamily: typography.bold,
    fontSize: 15,
    color: '#FFF',
  },
  confirmBtnPrimary: {
    flex: 1,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  confirmBtnPrimaryTxt: {
    fontFamily: typography.bold,
    fontSize: 15,
    color: '#FFF',
  },
});
