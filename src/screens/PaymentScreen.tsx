import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Snackbar, useSnackbar } from '../components/common/Snackbar';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import RazorpayCheckout from 'react-native-razorpay';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import {
  addProgramPayment,
  createRazorpayOrder,
  fetchProgramInfo,
} from '../features/programs/programsSlice';
import { ScreenHeader } from '../components/common/ScreenHeader';
import { colors, typography } from '../theme';
import { env } from '../config/env';
import { IconGraduationCap, IconCheck } from '../components/icons/EducationIcons';

type Params = { Payment: { programId: string; programName: string } };

type Step = 'learner' | 'cart';
type PaymentOption = 'full' | 'half' | 'inst1' | 'inst2';

const PAYMENT_OPTIONS: { key: PaymentOption; label: string; desc: string }[] = [
  { key: 'full',  label: 'Full Payment',      desc: 'Pay the complete amount at once' },
  { key: 'half',  label: 'Booking Fees',       desc: 'Pay 50% now to secure your spot' },
  { key: 'inst1', label: '1st Installment',    desc: 'Pay 50% as first installment' },
  { key: 'inst2', label: '2nd Installment',    desc: 'Pay remaining 50% as second installment' },
];

function FieldError({ msg }: { msg: string }) {
  return msg ? <Text style={s.fieldError}>{msg}</Text> : null;
}

export function PaymentScreen() {
  const route = useRoute<RouteProp<Params, 'Payment'>>();
  const navigation = useNavigation<any>();
  const dispatch = useAppDispatch();
  const { programId = '', programName = '' } = route.params ?? {};

  const user = useAppSelector((st) => st.auth.user) as Record<string, unknown> | null;
  const { programInfo, programInfoLoading } = useAppSelector((st) => st.programs);

  const [step, setStep] = useState<Step>('learner');
  const [paymentOption, setPaymentOption] = useState<PaymentOption>('full');
  const [submitting, setSubmitting] = useState(false);
  const { snackbar, showSnackbar } = useSnackbar();

  // Learner detail fields — pre-filled from auth (coerced to string)
  const [name, setName] = useState(
    [user?.firstName, user?.lastName].filter(Boolean).map(String).join(' ') || '',
  );
  const [email] = useState(String(user?.email ?? ''));
  const [confirmEmail, setConfirmEmail] = useState(String(user?.email ?? ''));
  const [phone, setPhone] = useState(String(user?.phoneNumber ?? user?.phone ?? ''));

  // Field-level errors
  const [phoneError, setPhoneError] = useState('');
  const [confirmEmailError, setConfirmEmailError] = useState('');

  useEffect(() => {
    if (!programId) return;
    dispatch(fetchProgramInfo(programId));
  }, [dispatch, programId]);

  // Auto-clear phone error when user types a valid number
  useEffect(() => {
    const digitsOnly = phone.replace(/\D/g, '');
    if (digitsOnly.length >= 10 && digitsOnly.length <= 15) setPhoneError('');
  }, [phone]);

  // ---------- Amounts (matching web calculation) ----------
  const price = Number(programInfo?.price ?? 0);
  const gst = +(price * 0.18).toFixed(2);
  const grandTotal = +(price + gst).toFixed(2);
  // Web uses grandTotal * 0.5 for all non-full options
  const halfAmount = Math.round(grandTotal * 0.5);
  const payableAmount = paymentOption === 'full' ? Math.round(grandTotal) : halfAmount;

  // ---------- Step 1 validation ----------
  const validateLearner = () => {
    let ok = true;
    // Strip all non-digit chars (spaces, dashes, +) before checking length
    const digitsOnly = phone.replace(/\D/g, '');
    if (!digitsOnly || digitsOnly.length < 10 || digitsOnly.length > 15) {
      setPhoneError('Enter a valid phone number (10–15 digits)');
      ok = false;
    } else {
      setPhoneError('');
    }
    if (!confirmEmail.trim() || confirmEmail.trim().toLowerCase() !== email.trim().toLowerCase()) {
      setConfirmEmailError('Emails do not match');
      ok = false;
    } else {
      setConfirmEmailError('');
    }
    return ok;
  };

  const handleContinue = () => {
    if (validateLearner()) setStep('cart');
  };

  // ---------- Pay ----------
  const handlePay = async () => {
    setSubmitting(true);
    try {
      // Backend addProgramPayment Joi schema requires exactly 10 digits for phoneNumber.
      // Strip all non-digits and take the last 10 digits (removes country code like 91).
      const phone10 = phone.replace(/\D/g, '').slice(-10);

      const orderResult = await dispatch(createRazorpayOrder({
        firstName: name.trim(),
        email: email.trim(),
        phoneNumber: phone.trim(),
        amount: payableAmount,
        programName: programInfo?.name ?? programName,
        programId,
        fullPayment: paymentOption === 'full',
      })).unwrap();

      const options = {
        description: 'Thank you for purchasing the course',
        image: 'https://ibridge.s3.us-east-2.amazonaws.com/IbridgeImages/iBridge360-logo.png',
        currency: orderResult.currency || 'INR',
        key: env.razorpayKey,
        amount: String(orderResult.amount),
        order_id: orderResult.id,
        name: programInfo?.name ?? programName,
        prefill: { name: name.trim(), email: email.trim(), contact: phone.trim() },
        theme: { color: colors.primary },
      };

      const paymentResponse = await RazorpayCheckout.open(options);

      await dispatch(addProgramPayment({
        firstName: name.trim(),
        email: email.trim(),
        phoneNumber: phone10,           // exactly 10 digits as required by backend
        transactionId: paymentResponse.razorpay_payment_id,
        orderId: paymentResponse.razorpay_order_id,
        programId,
        programName: programInfo?.name ?? programName,
        amount: orderResult.amount,
        outsideUser: !!user,
        fullPayment: paymentOption === 'full', // was missing — caused fullPayment: 0 in DB
      })).unwrap();

      showSnackbar(
        `Enrolled in "${programInfo?.name ?? programName}"! Check your email for receipt.`,
        'success',
      );
      setTimeout(() => navigation.goBack(), 2000);
    } catch (err: any) {
      // Razorpay SDK returns { code, description } on dismiss/failure
      if (err?.code === 0) {
        // User dismissed — silent
      } else {
        const msg =
          typeof err === 'string'
            ? err
            : err?.description || err?.message || 'Something went wrong. Please try again.';
        showSnackbar(msg, 'error');
      }
    } finally {
      setSubmitting(false);
    }
  };

  // ---------- Loading ----------
  if (programInfoLoading) {
    return (
      <View style={s.loadingRoot}>
        <StatusBar backgroundColor={colors.surface} barStyle="dark-content" />
        <ScreenHeader title="Enrollment" />
        <View style={s.loadingCenter}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={s.loadingTxt}>Loading program details…</Text>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={s.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar backgroundColor={colors.surface} barStyle="dark-content" />
      <ScreenHeader
        title={programInfo?.name ?? programName}
        subtitle={step === 'learner' ? 'Learner Details' : 'Cart Summary'}
      />

      {/* Step indicator */}
      <View style={s.stepRow}>
        {(['learner', 'cart'] as Step[]).map((st, i) => (
          <React.Fragment key={st}>
            <View style={s.stepItem}>
              <View style={[s.stepDot, step === st || (st === 'learner' && step === 'cart') ? s.stepDotActive : null]}>
                <Text style={[s.stepDotTxt, step === st || (st === 'learner' && step === 'cart') ? s.stepDotTxtActive : null]}>
                  {i + 1}
                </Text>
              </View>
              <Text style={[s.stepLabel, step === st ? s.stepLabelActive : null]}>
                {st === 'learner' ? 'Your Details' : 'Payment'}
              </Text>
            </View>
            {i < 1 && <View style={[s.stepLine, step === 'cart' ? s.stepLineActive : null]} />}
          </React.Fragment>
        ))}
      </View>

      <ScrollView
        style={s.scroll}
        contentContainerStyle={s.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ── STEP 1: Learner Details ── */}
        {step === 'learner' && (
          <View style={s.card}>
            <Text style={s.cardTitle}>Learner Details</Text>

            {/* Full Name – read-only */}
            <Text style={s.label}>Full Name</Text>
            <View style={[s.input, s.inputReadOnly]}>
              <Text style={s.readOnlyTxt}>{name || '—'}</Text>
            </View>

            {/* Email – read-only */}
            <Text style={s.label}>Email Address</Text>
            <View style={[s.input, s.inputReadOnly]}>
              <Text style={s.readOnlyTxt}>{email || '—'}</Text>
            </View>

            {/* Confirm Email */}
            <Text style={s.label}>Confirm Email Address</Text>
            <TextInput
              style={[s.input, confirmEmailError ? s.inputError : null]}
              value={confirmEmail}
              onChangeText={(v) => { setConfirmEmail(v); setConfirmEmailError(''); }}
              placeholder="Re-enter email"
              placeholderTextColor={colors.textMuted}
              keyboardType="email-address"
              autoCapitalize="none"
              returnKeyType="next"
            />
            <FieldError msg={confirmEmailError} />

            {/* Phone */}
            <Text style={s.label}>Phone Number</Text>
            <TextInput
              style={[s.input, phoneError ? s.inputError : null]}
              value={phone}
              onChangeText={(v) => { setPhone(v); setPhoneError(''); }}
              placeholder="Phone number"
              placeholderTextColor={colors.textMuted}
              keyboardType="phone-pad"
              returnKeyType="done"
            />
            <FieldError msg={phoneError} />

            <Pressable style={s.primaryBtn} onPress={handleContinue}>
              <Text style={s.primaryBtnTxt}>Continue →</Text>
            </Pressable>
          </View>
        )}

        {/* ── STEP 2: Cart Summary ── */}
        {step === 'cart' && (
          <>
            {/* Program card */}
            <View style={s.programCard}>
              {programInfo?.imageUrl ? (
                <Image
                  source={{ uri: String(programInfo.imageUrl) }}
                  style={s.programImg}
                  resizeMode="cover"
                />
              ) : (
                <View style={[s.programImg, s.programImgPlaceholder]}>
                  <IconGraduationCap size={40} color={colors.textMuted} />
                </View>
              )}
              <View style={s.programInfo}>
                <Text style={s.programName} numberOfLines={2}>
                  {programInfo?.name ?? programName}
                </Text>
                <Text style={s.programMeta}>Training type: Online</Text>
                <Text style={s.programMeta}>Access validity: 500 Hours</Text>
                {price > 0 && (
                  <Text style={s.programPrice}>₹{price.toLocaleString('en-IN')}</Text>
                )}
              </View>
            </View>

            {/* Payment options */}
            {price > 0 && (
              <View style={s.card}>
                <Text style={s.cardTitle}>Payment Options</Text>
                {PAYMENT_OPTIONS.map((opt) => (
                  <Pressable
                    key={opt.key}
                    style={[s.optionCard, paymentOption === opt.key && s.optionCardActive]}
                    onPress={() => setPaymentOption(opt.key)}
                  >
                    <View style={[s.radio, paymentOption === opt.key && s.radioActive]}>
                      {paymentOption === opt.key && <View style={s.radioDot} />}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[s.optionLabel, paymentOption === opt.key && s.optionLabelActive]}>
                        {opt.label}
                      </Text>
                      <Text style={s.optionDesc}>{opt.desc}</Text>
                    </View>
                    {paymentOption === opt.key && (
                      <IconCheck size={18} color={colors.primary} />
                    )}
                  </Pressable>
                ))}
              </View>
            )}

            {/* Price summary */}
            {price > 0 && (
              <View style={s.card}>
                <Text style={s.cardTitle}>Order Summary</Text>
                <View style={s.summaryCard}>
                  <View style={s.priceRow}>
                    <Text style={s.priceLabel}>Price</Text>
                    <Text style={s.priceValue}>₹{price.toLocaleString('en-IN')}</Text>
                  </View>
                  <View style={s.priceRow}>
                    <Text style={s.priceLabel}>GST (18%)</Text>
                    <Text style={s.priceValue}>₹{gst.toLocaleString('en-IN')}</Text>
                  </View>
                  <View style={s.summaryDivider} />
                  <View style={s.priceRow}>
                    <Text style={[s.priceLabel, { fontFamily: typography.semiBold }]}>Grand Total</Text>
                    <Text style={[s.priceValue, { fontFamily: typography.bold }]}>₹{grandTotal.toLocaleString('en-IN')}</Text>
                  </View>
                  {paymentOption !== 'full' && (
                    <>
                      <View style={s.summaryDivider} />
                      <View style={s.priceRow}>
                        <Text style={[s.priceLabel, { color: colors.primary, fontFamily: typography.semiBold }]}>
                          Payable Now
                        </Text>
                        <Text style={[s.priceValue, { color: colors.primary, fontFamily: typography.bold }]}>
                          ₹{halfAmount.toLocaleString('en-IN')}
                        </Text>
                      </View>
                    </>
                  )}
                </View>
              </View>
            )}

            {/* Action buttons */}
            <View style={s.actionRow}>
              <Pressable style={s.backBtn} onPress={() => setStep('learner')}>
                <Text style={s.backBtnTxt}>← Back</Text>
              </Pressable>
              <Pressable
                style={[s.payBtn, submitting && s.payBtnDisabled]}
                onPress={handlePay}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <Text style={s.payBtnTxt}>
                    {price > 0
                      ? `Pay ₹${payableAmount.toLocaleString('en-IN')}`
                      : 'Enroll Now'}
                  </Text>
                )}
              </Pressable>
            </View>
            <Text style={s.secureNote}>Secured by Razorpay · 256-bit SSL encryption</Text>
          </>
        )}
      </ScrollView>

      <Snackbar {...snackbar} />
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  loadingRoot: { flex: 1, backgroundColor: colors.surface },
  loadingCenter: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingTxt: { fontFamily: typography.regular, color: colors.textSecondary, fontSize: 14 },

  // Step indicator
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 14,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  stepItem: { alignItems: 'center', gap: 4 },
  stepDot: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: colors.surfaceAccent,
    borderWidth: 2, borderColor: colors.border,
    alignItems: 'center', justifyContent: 'center',
  },
  stepDotActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  stepDotTxt: { fontFamily: typography.bold, fontSize: 12, color: colors.textMuted },
  stepDotTxtActive: { color: '#FFF' },
  stepLabel: { fontFamily: typography.regular, fontSize: 11, color: colors.textMuted },
  stepLabelActive: { fontFamily: typography.semiBold, color: colors.primary },
  stepLine: { flex: 1, height: 2, backgroundColor: colors.border, marginHorizontal: 8, marginBottom: 14 },
  stepLineActive: { backgroundColor: colors.primary },

  scroll: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 40 },

  card: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTitle: {
    fontFamily: typography.bold,
    fontSize: 15,
    color: colors.textPrimary,
    marginBottom: 16,
  },

  label: { fontFamily: typography.semiBold, fontSize: 12, color: colors.textPrimary, marginBottom: 5 },
  input: {
    fontFamily: typography.regular,
    borderWidth: 1, borderColor: colors.border,
    borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12,
    backgroundColor: colors.surfaceAccent,
    color: colors.textPrimary, fontSize: 14,
    marginBottom: 12,
  },
  inputReadOnly: {
    backgroundColor: colors.background,
    borderColor: colors.border,
    justifyContent: 'center',
  },
  readOnlyTxt: {
    fontFamily: typography.regular,
    fontSize: 14,
    color: colors.textSecondary,
  },
  inputError: { borderColor: '#F5ABAB' },
  fieldError: {
    fontFamily: typography.regular, color: '#E05C5C',
    fontSize: 11, marginTop: -8, marginBottom: 10,
  },

  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  primaryBtnTxt: { fontFamily: typography.bold, color: '#FFF', fontSize: 16 },

  // Program card
  programCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.borderAccent,
    flexDirection: 'row',
    gap: 12,
  },
  programImg: {
    width: 90, height: 90,
    borderRadius: 10,
  },
  programImgPlaceholder: {
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  programInfo: { flex: 1, justifyContent: 'center', gap: 3 },
  programName: { fontFamily: typography.bold, fontSize: 15, color: colors.textPrimary },
  programMeta: { fontFamily: typography.regular, fontSize: 12, color: colors.textSecondary },
  programPrice: { fontFamily: typography.bold, fontSize: 14, color: colors.primary, marginTop: 4 },

  // Payment options
  optionCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderWidth: 1.5, borderColor: colors.border,
    borderRadius: 12, padding: 14, marginBottom: 10,
    backgroundColor: colors.surfaceAccent,
  },
  optionCardActive: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  radio: {
    width: 20, height: 20, borderRadius: 10,
    borderWidth: 2, borderColor: colors.border,
    alignItems: 'center', justifyContent: 'center',
  },
  radioActive: { borderColor: colors.primary },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary },
  optionLabel: { fontFamily: typography.semiBold, fontSize: 14, color: colors.textPrimary },
  optionLabelActive: { color: colors.primary },
  optionDesc: { fontFamily: typography.regular, fontSize: 12, color: colors.textSecondary, marginTop: 2 },

  // Summary
  summaryCard: {
    backgroundColor: colors.surfaceAccent,
    borderRadius: 10, padding: 14,
    borderWidth: 1, borderColor: colors.border,
  },
  priceRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  priceLabel: { fontFamily: typography.regular, fontSize: 13, color: colors.textSecondary },
  priceValue: { fontFamily: typography.semiBold, fontSize: 13, color: colors.textPrimary },
  summaryDivider: { height: 1, backgroundColor: colors.border, marginVertical: 4 },

  // Action row
  actionRow: { flexDirection: 'row', gap: 12, marginTop: 6, marginBottom: 10 },
  backBtn: {
    flex: 1,
    backgroundColor: colors.surfaceAccent,
    borderRadius: 12,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  backBtnTxt: { fontFamily: typography.semiBold, color: colors.textPrimary, fontSize: 15 },
  payBtn: {
    flex: 2,
    backgroundColor: colors.primary,
    borderRadius: 12,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  payBtnDisabled: { backgroundColor: colors.gray400 },
  payBtnTxt: { fontFamily: typography.bold, color: '#FFF', fontSize: 16 },
  secureNote: {
    fontFamily: typography.regular, fontSize: 11,
    color: colors.textMuted, textAlign: 'center', marginBottom: 8,
  },
});
