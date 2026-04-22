import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { ScreenHeader } from '../components/common/ScreenHeader';
import { RouteNames } from '../navigation/routeNames';
import { clearError, clearInfo, fetchCurrentUser, logoutLocal, logoutUser, profileResetPassword } from '../features/auth/authSlice';
import { colors, typography } from '../theme';
import { radius, spacing } from '../theme/spacing';
import { authHttp } from '../services/http/clients';
import { parseAxiosError } from '../utils/error/parseAxiosError';
import { Snackbar, useSnackbar } from '../components/common/Snackbar';
import { IconClose, IconBan } from '../components/icons/EducationIcons';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

function IconProfileInfo({ color = colors.primary, size = 20 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth="1.7" />
      <Path d="M12 8v5" stroke={color} strokeWidth="2" strokeLinecap="round" />
      <Path d="M12 16h.01" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
    </Svg>
  );
}

function IconProfileMail({ color = colors.primary, size = 20 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="5" width="18" height="14" rx="2" stroke={color} strokeWidth="1.7" />
      <Path d="M3 7l9 5 9-5" stroke={color} strokeWidth="1.7" strokeLinecap="round" />
    </Svg>
  );
}

function IconLock({ color = colors.primary, size = 20 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="5" y="11" width="14" height="10" rx="2" stroke={color} strokeWidth="1.8" />
      <Path d="M8 11V7a4 4 0 0 1 8 0v4" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
      <Circle cx="12" cy="16" r="1.5" fill={color} />
    </Svg>
  );
}

function IconEye({ visible, color = colors.textSecondary, size = 20 }: { visible: boolean; color?: string; size?: number }) {
  return visible ? (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="12" cy="12" r="3" stroke={color} strokeWidth="1.8" />
    </Svg>
  ) : (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M1 1l22 22" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
    </Svg>
  );
}

function IconUserOff({ color = colors.textSecondary, size = 20 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="10" cy="7" r="4" stroke={color} strokeWidth="1.8" />
      <Path d="M2 21c0-3.87 3.13-7 7-7h1" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
      <Path d="M17 14l4 4m0-4l-4 4" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function IconSignOut({ color = colors.primary, size = 28 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M16 17l5-5-5-5" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M21 12H9" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

type EditForm = {
  firstName: string;
  lastName: string;
  phoneNumber: string;
  city: string;
  education: string;
};

export function ProfileScreen() {
  const navigation = useNavigation<any>();
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user) as Record<string, string> | null;

  const firstName = String(user?.firstName ?? '');
  const lastName = String(user?.lastName ?? '');
  const email = String(user?.email ?? '');
  const initials = `${firstName?.[0] ?? 'L'}${lastName?.[0] ?? 'U'}`.toUpperCase();
  const fullName = [firstName, lastName].filter(Boolean).join(' ') || 'Learner User';

  const userRaw = user as Record<string, unknown> | null;
  const phone = String(userRaw?.phoneNumber || userRaw?.phone || userRaw?.mobile || userRaw?.mobileNumber || '');

  const initialForm: EditForm = {
    firstName,
    lastName,
    phoneNumber: phone,
    city: String(userRaw?.city ?? ''),
    education: String(userRaw?.education ?? ''),
  };

  const [form, setForm] = useState<EditForm>(initialForm);
  const [saving, setSaving] = useState(false);

  const isDirty =
    form.firstName.trim()    !== initialForm.firstName.trim()    ||
    form.lastName.trim()     !== initialForm.lastName.trim()     ||
    form.phoneNumber.trim()  !== initialForm.phoneNumber.trim()  ||
    form.city.trim()         !== initialForm.city.trim()         ||
    form.education.trim()    !== initialForm.education.trim();
  const { snackbar, showSnackbar } = useSnackbar();

  // Change password modal state
  const [pwModalVisible, setPwModalVisible] = useState(false);
  const [pwForm, setPwForm] = useState({ password: '', confirmPassword: '' });
  const [pwShowNew, setPwShowNew] = useState(false);
  const [pwShowConfirm, setPwShowConfirm] = useState(false);
  const [pwLocalError, setPwLocalError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);
  const [pwSaving, setPwSaving] = useState(false);

  // Sign-out modal state
  const [signOutModalVisible, setSignOutModalVisible] = useState(false);

  useEffect(() => {
    const raw = user as Record<string, unknown> | null;
    setForm({
      firstName: String(raw?.firstName ?? ''),
      lastName: String(raw?.lastName ?? ''),
      phoneNumber: String(raw?.phoneNumber || raw?.phone || raw?.mobile || raw?.mobileNumber || ''),
      city: String(raw?.city ?? ''),
      education: String(raw?.education ?? ''),
    });
  }, [user]);

  const onChange = (key: keyof EditForm, val: string) => {
    setForm((p) => ({ ...p, [key]: val }));
  };

  const handleSave = async () => {
    if (!form.firstName.trim() || !form.lastName.trim()) {
      showSnackbar('First name and last name are required.', 'error');
      return;
    }
    setSaving(true);
    try {
      await authHttp.put('/api/user/editProfile', {
        _id: userRaw?._id ?? userRaw?.id ?? '',
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        userName: String(userRaw?.userName ?? ''),
        phoneNumber: form.phoneNumber.trim(),
        city: form.city.trim(),
        education: form.education.trim(),
      });
      await dispatch(fetchCurrentUser());
      showSnackbar('Profile updated successfully.', 'success');
    } catch (e) {
      showSnackbar(parseAxiosError(e).message || 'Failed to update profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openPwModal = () => {
    setPwForm({ password: '', confirmPassword: '' });
    setPwLocalError(null);
    setPwSuccess(null);
    dispatch(clearError());
    dispatch(clearInfo());
    setPwModalVisible(true);
  };

  const handleChangePassword = async () => {
    setPwLocalError(null);
    setPwSuccess(null);
    const { password, confirmPassword } = pwForm;
    if (password.length < 8) { setPwLocalError('Password must be at least 8 characters.'); return; }
    if (!/[A-Z]/.test(password)) { setPwLocalError('Must contain at least one uppercase letter.'); return; }
    if (!/[0-9]/.test(password)) { setPwLocalError('Must contain at least one number.'); return; }
    if (!/[!@#$%^&*]/.test(password)) { setPwLocalError('Must contain at least one special character (!@#$%^&*).'); return; }
    if (password !== confirmPassword) { setPwLocalError('Passwords do not match.'); return; }
    setPwSaving(true);
    const result = await dispatch(profileResetPassword({ password, confirmPassword }));
    setPwSaving(false);
    if (profileResetPassword.fulfilled.match(result)) {
      setPwForm({ password: '', confirmPassword: '' });
      setPwModalVisible(false);
      showSnackbar(result.payload || 'Password updated successfully.', 'success');
    } else {
      setPwLocalError((result.payload as string) || 'Password update failed.');
    }
  };

  const handleSignOut = () => setSignOutModalVisible(true);

  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleDeleteAccount = () => {
    setDeleteError(null);
    setDeleteModalVisible(true);
  };

  const confirmDisableAccount = async () => {
    const userId = userRaw?._id ?? userRaw?.id ?? '';
    if (!userId) {
      setDeleteError('Unable to identify your account. Please sign in again.');
      return;
    }
    setDeleteLoading(true);
    setDeleteError(null);
    try {
      await authHttp.put('/api/adminDashboard/changeUserStatus', {
        userId,
        status: false,
      });
      setDeleteModalVisible(false);
      dispatch(logoutUser());
    } catch (e) {
      setDeleteLoading(false);
      setDeleteError(parseAxiosError(e).message || 'Failed to deactivate account.');
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#EEF3FC' }}>
      <ScreenHeader title="Profile" onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
      <>
      {/* ── Sign Out Modal (bottom sheet, same style as Change Password) ── */}
      <Modal
        visible={signOutModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setSignOutModalVisible(false)}
        statusBarTranslucent={false}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={styles.signOutIconWrap}>
                  <IconSignOut color={colors.primary} size={22} />
                </View>
                <Text style={styles.modalTitle}>Sign Out</Text>
              </View>
              <TouchableOpacity
                onPress={() => setSignOutModalVisible(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <IconClose size={22} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalSub}>You'll be signed out of your account. You can sign back in anytime.</Text>
            <View style={styles.modalDivider} />

            <View style={styles.signOutInfoBox}>
              <Text style={styles.signOutInfoTxt}>
                All your progress and data will be saved. Simply sign in again to continue learning.
              </Text>
            </View>

            <View style={[styles.confirmBtnRow, { marginTop: 20 }]}>
              <Pressable
                style={({ pressed }) => [styles.confirmBtnCancel, pressed && { opacity: 0.75 }]}
                onPress={() => setSignOutModalVisible(false)}
              >
                <Text style={styles.confirmBtnCancelTxt}>Stay</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.confirmBtnSignOut, pressed && { opacity: 0.85 }]}
                onPress={() => { setSignOutModalVisible(false); dispatch(logoutUser()); }}
              >
                <Text style={styles.confirmBtnSignOutTxt}>Sign Out</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Deactivate Account Modal (bottom sheet) ── */}
      <Modal
        visible={deleteModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => !deleteLoading && setDeleteModalVisible(false)}
        statusBarTranslucent={false}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <IconBan size={22} color={colors.error} />
                <Text style={[styles.modalTitle, { color: colors.error }]}>Disable Account</Text>
              </View>
              <TouchableOpacity
                onPress={() => { if (!deleteLoading) { setDeleteModalVisible(false); setDeleteError(null); } }}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <IconClose size={22} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalSub}>This action is irreversible — please read carefully</Text>
            <View style={styles.modalDivider} />

            <View style={styles.deleteWarningBox}>
              <Text style={styles.deleteWarningTxt}>
                Your account will be{' '}
                <Text style={{ fontFamily: typography.bold }}>permanently deactivated</Text>
                {' '}and you will be signed out immediately.{'\n'}To restore access, please contact support.
              </Text>
            </View>

            {deleteError ? (
              <View style={[styles.deleteWarningBox, { backgroundColor: colors.errorSurface, marginTop: 8 }]}>
                <Text style={[styles.deleteWarningTxt, { color: colors.error }]}>{deleteError}</Text>
              </View>
            ) : null}

            <View style={[styles.confirmBtnRow, { marginTop: 20 }]}>
              <Pressable
                style={({ pressed }) => [styles.confirmBtnCancel, pressed && { opacity: 0.75 }]}
                onPress={() => { setDeleteModalVisible(false); setDeleteError(null); }}
                disabled={deleteLoading}
              >
                <Text style={styles.confirmBtnCancelTxt}>Cancel</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.confirmBtnDelete, pressed && { opacity: 0.85 }, deleteLoading && { opacity: 0.6 }]}
                onPress={confirmDisableAccount}
                disabled={deleteLoading}
              >
                {deleteLoading
                  ? <ActivityIndicator color="#FFF" size="small" />
                  : <Text style={styles.confirmBtnDeleteTxt}>Disable Account</Text>}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Change Password Modal ── */}
      <Modal
        visible={pwModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setPwModalVisible(false)}
        statusBarTranslucent={false}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Change Password</Text>
              <TouchableOpacity onPress={() => setPwModalVisible(false)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <IconClose size={22} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalSub}>Enter a strong new password for your account</Text>
            <View style={styles.modalDivider} />

            {pwLocalError ? <Text style={styles.errorText}>{pwLocalError}</Text> : null}
            {pwSuccess ? <Text style={styles.successText}>{pwSuccess}</Text> : null}

            <Text style={styles.label}>New Password</Text>
            <View style={styles.pwInputWrap}>
              <TextInput
                style={styles.pwInput}
                value={pwForm.password}
                onChangeText={(v) => { setPwForm((p) => ({ ...p, password: v })); setPwLocalError(null); }}
                placeholder="New password"
                placeholderTextColor={colors.textMuted}
                secureTextEntry={!pwShowNew}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <TouchableOpacity onPress={() => setPwShowNew((v) => !v)} style={styles.pwEye}>
                <IconEye visible={pwShowNew} color={colors.textSecondary} size={20} />
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>Confirm Password</Text>
            <View style={styles.pwInputWrap}>
              <TextInput
                style={styles.pwInput}
                value={pwForm.confirmPassword}
                onChangeText={(v) => { setPwForm((p) => ({ ...p, confirmPassword: v })); setPwLocalError(null); }}
                placeholder="Confirm new password"
                placeholderTextColor={colors.textMuted}
                secureTextEntry={!pwShowConfirm}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="done"
                onSubmitEditing={handleChangePassword}
              />
              <TouchableOpacity onPress={() => setPwShowConfirm((v) => !v)} style={styles.pwEye}>
                <IconEye visible={pwShowConfirm} color={colors.textSecondary} size={20} />
              </TouchableOpacity>
            </View>

            <View style={styles.pwHintBox}>
              <Text style={styles.pwHintTxt}>Min 8 chars · uppercase · number · special char (!@#$%^&*)</Text>
            </View>

            <Pressable
              style={({ pressed }) => [styles.saveBtn, pressed && styles.saveBtnPressed, { marginTop: 12 }]}
              onPress={handleChangePassword}
              disabled={pwSaving}
            >
              {pwSaving ? <ActivityIndicator color="#FFF" /> : <Text style={styles.saveBtnText}>Update Password</Text>}
            </Pressable>
          </View>
        </View>
      </Modal>

      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ── 1. Account ── */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Account</Text>
            <Text style={styles.cardSub}>Your account information</Text>
          </View>
          <View style={styles.divider} />

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Full Name</Text>
            <Text style={styles.infoValue}>{fullName}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Email</Text>
            <Text style={styles.infoValue} numberOfLines={1}>{email || '—'}</Text>
          </View>
          <View style={[styles.infoRow, styles.infoRowLast]}>
            <Text style={styles.infoLabel}>Phone</Text>
            <Text style={styles.infoValue}>{phone || '—'}</Text>
          </View>
        </View>

        {/* ── About & contact ── */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>About iBridge360</Text>
            <Text style={styles.cardSub}>Company information</Text>
          </View>
          <View style={styles.divider} />
          <Pressable
            style={({ pressed }) => [styles.actionRow, pressed && { opacity: 0.7 }]}
            onPress={() => navigation.navigate(RouteNames.AboutUs)}
          >
            <View style={[styles.actionIcon, { backgroundColor: '#E8F4FF' }]}>
              <IconProfileInfo color={colors.primary} size={20} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.actionLabel}>About us</Text>
              <Text style={styles.actionSub}>Mission, founders, and how we work</Text>
            </View>
            <Text style={styles.actionArrow}>›</Text>
          </Pressable>
          <View style={styles.actionDivider} />
          <Pressable
            style={({ pressed }) => [styles.actionRow, pressed && { opacity: 0.7 }]}
            onPress={() => navigation.navigate(RouteNames.ContactUs)}
          >
            <View style={[styles.actionIcon, { backgroundColor: '#E0F7FA' }]}>
              <IconProfileMail color={colors.primary} size={20} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.actionLabel}>Contact us</Text>
              <Text style={styles.actionSub}>Phone, email, and office address</Text>
            </View>
            <Text style={styles.actionArrow}>›</Text>
          </Pressable>
        </View>

        {/* ── 2. Edit Profile ── */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Edit Profile</Text>
            <Text style={styles.cardSub}>Update your personal information</Text>
          </View>
          <View style={styles.divider} />

          <Text style={styles.label}>First Name</Text>
          <TextInput
            style={styles.input}
            value={form.firstName}
            onChangeText={(v) => onChange('firstName', v)}
            placeholder="First name"
            placeholderTextColor={colors.textSecondary}
          />

          <Text style={styles.label}>Last Name</Text>
          <TextInput
            style={styles.input}
            value={form.lastName}
            onChangeText={(v) => onChange('lastName', v)}
            placeholder="Last name"
            placeholderTextColor={colors.textSecondary}
          />

          <Text style={styles.label}>Phone Number</Text>
          <TextInput
            style={styles.input}
            value={form.phoneNumber}
            onChangeText={(v) => onChange('phoneNumber', v)}
            placeholder="e.g. +91 98765 43210"
            placeholderTextColor={colors.textMuted}
            keyboardType="phone-pad"
          />

          <Text style={styles.label}>Email</Text>
          <TextInput
            style={[styles.input, styles.inputDisabled]}
            value={email}
            editable={false}
            placeholderTextColor={colors.textSecondary}
          />
          <Text style={styles.hint}>Email cannot be changed here.</Text>

          <Text style={styles.label}>City</Text>
          <TextInput
            style={styles.input}
            value={form.city}
            onChangeText={(v) => onChange('city', v)}
            placeholder="City"
            placeholderTextColor={colors.textSecondary}
          />

          <Text style={styles.label}>Education</Text>
          <TextInput
            style={styles.input}
            value={form.education}
            onChangeText={(v) => onChange('education', v)}
            placeholder="e.g. B.Tech in Computer Science"
            placeholderTextColor={colors.textSecondary}
          />

          <Pressable
            style={[styles.saveBtn, (!isDirty || saving) && styles.saveBtnDisabled]}
            onPress={handleSave}
            disabled={!isDirty || saving}
          >
            {saving ? <ActivityIndicator color="#FFF" /> : <Text style={styles.saveBtnText}>Save Changes</Text>}
          </Pressable>
        </View>

        {/* ── 3. Account Control ── */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Account Control</Text>
            <Text style={styles.cardSub}>Security & account management</Text>
          </View>
          <View style={styles.divider} />

          {/* Change Password row */}
          <Pressable
            style={({ pressed }) => [styles.actionRow, pressed && { opacity: 0.7 }]}
            onPress={openPwModal}
          >
            <View style={[styles.actionIcon, { backgroundColor: colors.primaryLight }]}>
              <IconLock color={colors.primary} size={20} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.actionLabel}>Change Password</Text>
              <Text style={styles.actionSub}>Update your account password</Text>
            </View>
            <Text style={styles.actionArrow}>›</Text>
          </Pressable>

          <View style={styles.actionDivider} />

          {/* Disable Account row */}
          <Pressable
            style={({ pressed }) => [styles.actionRow, pressed && { opacity: 0.7 }]}
            onPress={handleDeleteAccount}
            disabled={deleteLoading}
          >
            <View style={[styles.actionIcon, { backgroundColor: colors.gray100 }]}>
              {deleteLoading
                ? <ActivityIndicator size="small" color={colors.textSecondary} />
                : <IconUserOff color={colors.gray500} size={20} />}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.actionLabel, { color: colors.error }]}>Disable Account</Text>
              <Text style={styles.actionSub}>Deactivate your account permanently</Text>
            </View>
            <Text style={styles.actionArrow}>›</Text>
          </Pressable>
        </View>

        {/* ── Sign Out ── */}
        <Pressable
          style={({ pressed }) => [styles.signOutBtn, pressed && { opacity: 0.8 }]}
          onPress={handleSignOut}
        >
          <Text style={styles.signOutText}>Sign Out</Text>
        </Pressable>
      </ScrollView>

      <Snackbar
        visible={snackbar.visible}
        message={snackbar.message}
        type={snackbar.type}
        onHide={snackbar.onHide}
      />
      </>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#EEF3FC' },
  scroll: { padding: spacing.md, paddingBottom: spacing.xl },

  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#DCE5F5',
    shadowColor: '#0A1A3A',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  cardHeader: { marginBottom: spacing.sm },
  cardTitle: { fontFamily: typography.bold,    fontSize: 16, color: colors.textPrimary },
  cardSub:   { fontFamily: typography.regular, fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  divider: { height: 1, backgroundColor: '#EEF1F8', marginBottom: spacing.md },

  label: {
    fontFamily: typography.bold,
    fontSize: 12,
    color: colors.textPrimary,
    marginBottom: 5,
  },
  input: {
    fontFamily: typography.regular,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    color: colors.textPrimary,
    fontSize: 14,
    backgroundColor: colors.surfaceAccent,
    marginBottom: spacing.md,
  },
  inputDisabled: {
    backgroundColor: '#F3F4F8',
    color: colors.textSecondary,
  },
  hint: {
    fontFamily: typography.regular,
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: -spacing.sm,
    marginBottom: spacing.sm,
  },
  errorText: {
    color: colors.error,
    fontSize: 12,
    marginBottom: spacing.sm,
  },
  successText: {
    color: colors.success,
    fontSize: 12,
    marginBottom: spacing.sm,
  },
  saveBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xs,
  },
  saveBtnPressed: { backgroundColor: colors.primaryDark },
  saveBtnDisabled: { backgroundColor: colors.gray300 },
  saveBtnText: { fontFamily: typography.bold, color: colors.textInverse, fontSize: 15 },

  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F3FA',
  },
  infoRowLast: { borderBottomWidth: 0 },
  infoLabel: { fontFamily: typography.regular, fontSize: 13, color: colors.textSecondary },
  infoValue: { fontFamily: typography.semiBold, fontSize: 13, color: colors.textPrimary, maxWidth: '60%', textAlign: 'right' },

  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    gap: 12,
  },
  actionIcon: {
    width: 40, height: 40, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center',
  },
  actionIconTxt: { fontSize: 18 },
  actionLabel: { fontFamily: typography.semiBold, fontSize: 14, color: colors.textPrimary },
  actionSub:   { fontFamily: typography.regular,  fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  actionArrow: { fontFamily: typography.bold, fontSize: 22, color: colors.textMuted, lineHeight: 24 },
  actionDivider: { height: 1, backgroundColor: '#EEF1F8', marginVertical: 4 },

  signOutBtn: {
    borderWidth: 1.5,
    borderColor: colors.error,
    borderRadius: radius.md,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
  },
  signOutText: { fontFamily: typography.bold, color: colors.error, fontSize: 15 },

  // Change Password modal (bottom sheet style)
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
  modalTitle: { fontFamily: typography.bold, fontSize: 18, color: colors.textPrimary },
  modalClose:  { fontFamily: typography.regular, fontSize: 18, color: colors.textSecondary, padding: 4 },
  modalSub:    { fontFamily: typography.regular, fontSize: 13, color: colors.textSecondary, marginBottom: 12 },
  modalDivider: { height: 1, backgroundColor: colors.border, marginBottom: 16 },

  pwInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAccent,
    marginBottom: spacing.md,
    paddingRight: 12,
  },
  pwInput: {
    flex: 1,
    fontFamily: typography.regular,
    fontSize: 14,
    color: colors.textPrimary,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
  },
  pwEye: { padding: 4 },
  pwHintBox: {
    backgroundColor: colors.primaryLight,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 4,
  },
  pwHintTxt: { fontFamily: typography.regular, color: colors.primary, fontSize: 11, textAlign: 'center' },

  deleteWarningBox: {
    backgroundColor: '#FFF5F5',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  deleteWarningTxt: {
    fontFamily: typography.regular,
    fontSize: 13,
    color: colors.error,
    lineHeight: 20,
  },

  // Centered confirm modals (sign-out & deactivate)
  confirmCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    marginHorizontal: 28,
    padding: 28,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
    alignSelf: 'center',
    width: '85%',
  },
  confirmIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  confirmIcon: { fontSize: 30 },
  confirmTitle: {
    fontFamily: typography.bold,
    fontSize: 20,
    color: colors.textPrimary,
    marginBottom: 8,
    textAlign: 'center',
  },
  confirmBody: {
    fontFamily: typography.regular,
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: 20,
  },
  confirmErrorBox: {
    backgroundColor: colors.errorSurface,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 16,
    width: '100%',
  },
  confirmErrorTxt: {
    fontFamily: typography.regular,
    fontSize: 12,
    color: colors.error,
    textAlign: 'center',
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
  confirmBtnSignOut: {
    flex: 1,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  confirmBtnSignOutTxt: {
    fontFamily: typography.bold,
    fontSize: 15,
    color: '#FFF',
  },

  signOutIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signOutInfoBox: {
    backgroundColor: colors.primaryLight,
    borderWidth: 1,
    borderColor: colors.primaryMid,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  signOutInfoTxt: {
    fontFamily: typography.regular,
    fontSize: 13,
    color: colors.primary,
    lineHeight: 20,
  },
});
