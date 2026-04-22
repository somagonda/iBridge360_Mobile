import React, { useEffect, useRef, useState } from 'react';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import { getFocusedRouteNameFromRoute, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import {
  ActivityIndicator,
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, { Path, Rect, Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { clearError, clearInfo, forgotPassword, loginUser, registerUser, resetPassword } from '../features/auth/authSlice';
import { RouteNames } from './routeNames';
import { strings } from '../constants/strings/en';
import { AppButton, AppInput, ErrorText, FormCard, InfoText, PasswordInput, Screen, Subtitle, Title } from '../components/common/Ui';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { MyProgramsScreen } from '../screens/MyProgramsScreen';
import { CapabilityScreen } from '../screens/CapabilityScreen';
import { InterviewSimulatorScreen } from '../screens/InterviewSimulatorScreen';
import { InterviewSectionedRunScreen } from '../screens/InterviewSectionedRunScreen';
import { InterviewClassicRunScreen } from '../screens/InterviewClassicRunScreen';
import { InterviewSessionReportScreen } from '../screens/InterviewSessionReportScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { ResultsHubScreen } from '../screens/ResultsHubScreen';
import { ProgramDetailScreen } from '../screens/ProgramDetailScreen';
import { PaymentScreen } from '../screens/PaymentScreen';
import { SelectTestScreen } from '../screens/SelectTestScreen';
import { TestScreen } from '../screens/TestScreen';
import { TestResultScreen } from '../screens/TestResultScreen';
import { ResultsListScreen } from '../screens/ResultsListScreen';
import { ViewResultsScreen } from '../screens/ViewResultsScreen';
import { SelfDiscoveryScreen } from '../screens/SelfDiscoveryScreen';
import { RiasecTestScreen } from '../screens/RiasecTestScreen';
import { RiasecResultScreen } from '../screens/RiasecResultScreen';
import { AiCommunicationScreen } from '../screens/AiCommunicationScreen';
import { AboutUsScreen } from '../screens/AboutUsScreen';
import { ContactUsScreen } from '../screens/ContactUsScreen';
import { TeamMemberScreen } from '../screens/TeamMemberScreen';
import { AppHeader } from '../components/common/AppHeader';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
const ProgramsStack = createNativeStackNavigator();
const CapabilityStack = createNativeStackNavigator();
const InterviewStack = createNativeStackNavigator();

function InterviewStackNavigator() {
  return (
    <InterviewStack.Navigator screenOptions={{ headerShown: false }}>
      <InterviewStack.Screen name={RouteNames.InterviewStackHome} component={InterviewSimulatorScreen} />
      <InterviewStack.Screen name={RouteNames.InterviewSectionedRun} component={InterviewSectionedRunScreen} />
      <InterviewStack.Screen name={RouteNames.InterviewClassicRun} component={InterviewClassicRunScreen} />
      <InterviewStack.Screen name={RouteNames.InterviewSessionReport} component={InterviewSessionReportScreen} />
    </InterviewStack.Navigator>
  );
}

function AuthShell({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.authScroll} showsVerticalScrollIndicator={false}>
        <View style={styles.logoWrap}>
          <Image source={require('../assets/logo/Ibridge360.png')} style={styles.logo} resizeMode="contain" />
        </View>
        <FormCard>{children}</FormCard>
      </ScrollView>
    </Screen>
  );
}

// ─── Sign-In icon helpers ──────────────────────────────────────────────────────
function IconMail({ size = 18, color = colors.textMuted }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="2" y="4" width="20" height="16" rx="3" stroke={color} strokeWidth="1.8" />
      <Path d="M2 8l10 7 10-7" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
    </Svg>
  );
}
function IconLockSm({ size = 18, color = colors.textMuted }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="5" y="11" width="14" height="10" rx="2" stroke={color} strokeWidth="1.8" />
      <Path d="M8 11V7a4 4 0 0 1 8 0v4" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
    </Svg>
  );
}
function IconEyeSm({ visible, size = 18, color = colors.textMuted }: { visible: boolean; size?: number; color?: string }) {
  return visible ? (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" stroke={color} strokeWidth="1.8" />
      <Circle cx="12" cy="12" r="3" stroke={color} strokeWidth="1.8" />
    </Svg>
  ) : (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M1 1l22 22" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
    </Svg>
  );
}
function IconShield({ size = 14, color = colors.primary }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M12 2l8 4v6c0 5-4 9-8 10C8 21 4 17 4 12V6l8-4z" stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
      <Path d="M9 12l2 2 4-4" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

const { height: SCREEN_H } = Dimensions.get('window');

const SignInSchema = Yup.object({
  email:    Yup.string().min(3, 'Enter a valid username or email').required('Username / Email is required'),
  password: Yup.string().min(6, 'Password must be at least 6 characters').required('Password is required'),
});

function SignInScreen({ navigation }: { navigation: any }) {
  const dispatch = useAppDispatch();
  const { loading, error, info } = useAppSelector((s) => s.auth);
  const pwRef = useRef<TextInput | null>(null);

  useEffect(() => { dispatch(clearError()); dispatch(clearInfo()); }, []);

  const formik = useFormik({
    initialValues: { email: '', password: '' },
    validationSchema: SignInSchema,
    validateOnChange: true,
    validateOnBlur: true,
    onSubmit: (values) => {
      dispatch(clearError());
      dispatch(clearInfo());
      dispatch(loginUser({ email: values.email.trim(), password: values.password }));
    },
  });

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : -24}>
      <View style={si.root}>
        <StatusBar backgroundColor={colors.primary} barStyle="light-content" />
        <View style={si.hero}>
          <View style={[si.bubble, { width: 180, height: 180, top: -60, right: -50, opacity: 0.12 }]} />
          <View style={[si.bubble, { width: 120, height: 120, top: 20, right: 60, opacity: 0.08 }]} />
          <View style={[si.bubble, { width: 90, height: 90, bottom: 10, left: -20, opacity: 0.10 }]} />
          <Image source={require('../assets/logo/final illu (2).png')} style={[si.heroImg, { backgroundColor: 'transparent' }]} resizeMode="contain" />
          <View style={si.heroOverlay}>
            <Text style={si.heroTitle}>Welcome Back!</Text>
            <Text style={si.heroSub}>Sign in to continue your learning journey</Text>
          </View>
        </View>
        <ScrollView style={si.formScroll} contentContainerStyle={si.formContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <AuthField label="Username / Email"
            icon={<IconMail size={18} color={colors.textMuted} />}
            value={formik.values.email} onChangeText={formik.handleChange('email')}
            onBlur={() => formik.handleBlur('email')}
            placeholder="Enter your email or username"
            autoCapitalize="none" keyboardType="email-address" returnKeyType="next"
            onSubmitEditing={() => pwRef.current?.focus()}
            error={formik.touched.email ? formik.errors.email : undefined}
          />

          <AuthPwField label="Password"
            inputRef={pwRef} value={formik.values.password}
            onChangeText={formik.handleChange('password')}
            onBlur={() => formik.handleBlur('password')}
            placeholder="Enter your password" returnKeyType="done"
            onSubmitEditing={() => formik.handleSubmit()}
            error={formik.touched.password ? formik.errors.password : undefined}
          />

          <Pressable onPress={() => navigation.navigate(RouteNames.ForgotPassword)} style={si.forgotWrap}>
            <Text style={si.forgotTxt}>Forgot password?</Text>
          </Pressable>

          {!!error && <View style={si.apiErrorBox}><Text style={si.apiErrorTxt}>{error}</Text></View>}
          {!!info && !error && <View style={si.infoBox}><Text style={si.infoTxt}>{info}</Text></View>}
          <AuthButton label="Sign In" loading={loading} onPress={() => formik.handleSubmit()} />

          <View style={si.secureRow}>
            <IconShield size={13} color={colors.primary} />
            <Text style={si.secureTxt}>Your data is encrypted and secure</Text>
          </View>
          <View style={si.signUpRow}>
            <Text style={si.signUpHint}>Don't have an account? </Text>
            <Pressable onPress={() => navigation.navigate(RouteNames.SignUp)}>
              <Text style={si.signUpLink}>Sign Up</Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

// ─── iBridge360 logo rendered in code (transparent, white + red) ─────────────
function LogoMark() {
  return (
    <View style={{ alignItems: 'center', marginBottom: 20 }}>
      {/* Main wordmark row */}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
        {/* lowercase "i" with red diamond dot */}
        <View style={{ alignItems: 'center', marginRight: 1 }}>
          <View style={{
            width: 10, height: 10,
            backgroundColor: '#E53935',
            transform: [{ rotate: '45deg' }],
            marginBottom: 2,
          }} />
          <Text style={{
            color: '#fff', fontSize: 40, fontWeight: '900',
            lineHeight: 40, includeFontPadding: false,
          }}>i</Text>
        </View>
        <Text style={{
          color: '#fff', fontSize: 40, fontWeight: '900',
          lineHeight: 40, includeFontPadding: false,
        }}>Bridge360</Text>
      </View>
      {/* Tagline */}
      <Text style={{
        color: 'rgba(255,255,255,0.80)', fontSize: 13,
        letterSpacing: 0.5, marginTop: 5,
      }}>where  •  learning happens</Text>
    </View>
  );
}

// ─── Shared auth layout (blue hero + white form card) ────────────────────────
function AuthLayout({
  heroTitle,
  heroSub,
  children,
  compact = false,
}: {
  heroTitle: string;
  heroSub: string;
  children: React.ReactNode;
  compact?: boolean;
}) {
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : -24}
    >
      <View style={si.root}>
        <StatusBar backgroundColor={colors.primary} barStyle="light-content" />
        <View style={compact ? si.heroCompact : si.hero}>
          <View style={[si.bubble, { width: 180, height: 180, top: -60, right: -50, opacity: 0.12 }]} />
          <View style={[si.bubble, { width: 120, height: 120, top: 20, right: 60, opacity: 0.08 }]} />
          {!compact && (
            <Image
              source={require('../assets/logo/final illu (2).png')}
              style={[si.heroImg, { backgroundColor: 'transparent' }]}
              resizeMode="contain"
            />
          )}
          <View style={si.heroOverlay}>
            <Text style={si.heroTitle}>{heroTitle}</Text>
            <Text style={si.heroSub}>{heroSub}</Text>
          </View>
        </View>
        <ScrollView
          style={si.formScroll}
          contentContainerStyle={si.formContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

// ─── Reusable auth field ──────────────────────────────────────────────────────
function AuthField({
  label, icon, value, onChangeText, placeholder, keyboardType,
  secureTextEntry, returnKeyType, onSubmitEditing, inputRef,
  autoCapitalize, rightElement, error, onBlur,
}: {
  label: string; icon: React.ReactNode; value: string;
  onChangeText: (v: string) => void; placeholder: string;
  keyboardType?: any; secureTextEntry?: boolean; returnKeyType?: any;
  onSubmitEditing?: () => void; inputRef?: React.RefObject<TextInput | null>;
  autoCapitalize?: any; rightElement?: React.ReactNode;
  error?: string; onBlur?: () => void;
}) {
  const [focused, setFocused] = useState(false);
  const hasError = !!error;
  return (
    <View style={{ marginBottom: hasError ? 0 : 16 }}>
      <Text style={si.label}>{label}</Text>
      <View style={[si.inputWrap, focused && si.inputFocused, hasError && si.inputError, { marginBottom: hasError ? 2 : 18 }]}>
        <View style={si.inputIcon}>{icon}</View>
        <TextInput
          ref={inputRef} style={si.input} value={value}
          onChangeText={onChangeText} placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          autoCapitalize={autoCapitalize ?? 'sentences'} autoCorrect={false}
          keyboardType={keyboardType ?? 'default'} secureTextEntry={secureTextEntry}
          returnKeyType={returnKeyType ?? 'next'}
          onFocus={() => setFocused(true)}
          onBlur={() => { setFocused(false); onBlur?.(); }}
          onSubmitEditing={onSubmitEditing}
        />
        {rightElement}
      </View>
      {hasError && <Text style={si.fieldError}>{error}</Text>}
    </View>
  );
}

function AuthPwField({
  label, value, onChangeText, placeholder, returnKeyType,
  onSubmitEditing, inputRef, error, onBlur,
}: {
  label: string; value: string; onChangeText: (v: string) => void;
  placeholder: string; returnKeyType?: any; onSubmitEditing?: () => void;
  inputRef?: React.RefObject<TextInput | null>;
  error?: string; onBlur?: () => void;
}) {
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  const hasError = !!error;
  return (
    <View style={{ marginBottom: hasError ? 0 : 16 }}>
      <Text style={si.label}>{label}</Text>
      <View style={[si.inputWrap, focused && si.inputFocused, hasError && si.inputError, { marginBottom: hasError ? 2 : 18 }]}>
        <View style={si.inputIcon}>
          <IconLockSm size={18} color={hasError ? colors.error : focused ? colors.primary : colors.textMuted} />
        </View>
        <TextInput
          ref={inputRef} style={si.input} value={value}
          onChangeText={onChangeText} placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false}
          returnKeyType={returnKeyType ?? 'done'}
          onFocus={() => setFocused(true)}
          onBlur={() => { setFocused(false); onBlur?.(); }}
          onSubmitEditing={onSubmitEditing}
        />
        <Pressable onPress={() => setVisible((v) => !v)} style={si.eyeBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <IconEyeSm visible={visible} size={18} color={focused ? colors.primary : colors.textMuted} />
        </Pressable>
      </View>
      {hasError && <Text style={si.fieldError}>{error}</Text>}
    </View>
  );
}

// ─── Auth action button ───────────────────────────────────────────────────────
function AuthButton({ label, loading, onPress }: { label: string; loading?: boolean; onPress: () => void }) {
  return (
    <Pressable
      style={({ pressed }) => [si.signInBtn, pressed && si.signInBtnPressed, loading && si.signInBtnDisabled]}
      onPress={onPress}
      disabled={loading}
    >
      {loading ? <ActivityIndicator color="#fff" /> : <Text style={si.signInBtnTxt}>{label}</Text>}
    </Pressable>
  );
}

// ─── Error / info banners ─────────────────────────────────────────────────────
function AuthError({ msg }: { msg?: string | null }) {
  if (!msg) return null;
  return <View style={si.errorBox}><Text style={si.errorTxt}>{msg}</Text></View>;
}
function AuthInfo({ msg }: { msg?: string | null }) {
  if (!msg) return null;
  return <View style={si.infoBox}><Text style={si.infoTxt}>{msg}</Text></View>;
}

function IconPerson({ size = 18, color = colors.textMuted }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="7" r="4" stroke={color} strokeWidth="1.8" />
      <Path d="M4 21c0-4.418 3.582-8 8-8s8 3.582 8 8" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
    </Svg>
  );
}
function IconPhone({ size = 18, color = colors.textMuted }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C9.6 21 3 14.4 3 6c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1L6.6 10.8z" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
function IconKey({ size = 18, color = colors.textMuted }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="8" cy="15" r="4" stroke={color} strokeWidth="1.8" />
      <Path d="M12 11l8-8M18 6l2 2" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
    </Svg>
  );
}

// ─── Sign Up ──────────────────────────────────────────────────────────────────
const SignUpSchema = Yup.object({
  firstName:   Yup.string().min(2, 'Min 2 characters').required('First name is required'),
  lastName:    Yup.string().required('Last name is required'),
  userName:    Yup.string().required('Username is required'),
  email:       Yup.string().email('Enter a valid email').required('Email is required'),
  phoneNumber: Yup.string().matches(/^\+?\d{7,15}$/, 'Enter a valid phone number').required('Phone number is required'),
  education:   Yup.string().required('Education is required'),
  city:        Yup.string().required('City is required'),
  password:    Yup.string()
    .min(8, 'At least 8 characters')
    .matches(/[A-Z]/, 'Must contain an uppercase letter')
    .matches(/[0-9]/, 'Must contain a number')
    .matches(/[!@#$%^&*]/, 'Must contain a special char (!@#$%^&*)')
    .required('Password is required'),
});

function SignUpScreen({ navigation }: { navigation: any }) {
  const dispatch = useAppDispatch();
  const { loading, error, info } = useAppSelector((s) => s.auth);

  useEffect(() => { dispatch(clearError()); dispatch(clearInfo()); }, []);

  const lastNameRef  = useRef<TextInput | null>(null);
  const userNameRef  = useRef<TextInput | null>(null);
  const emailRef     = useRef<TextInput | null>(null);
  const phoneRef     = useRef<TextInput | null>(null);
  const educationRef = useRef<TextInput | null>(null);
  const cityRef      = useRef<TextInput | null>(null);
  const pwRef        = useRef<TextInput | null>(null);

  const formik = useFormik({
    initialValues: { firstName: '', lastName: '', userName: '', email: '', phoneNumber: '', education: '', city: '', password: '' },
    validationSchema: SignUpSchema,
    validateOnChange: true,
    validateOnBlur: true,
    onSubmit: async (values) => {
      dispatch(clearError());
      const result = await dispatch(registerUser({ ...values, email: values.email.trim() }));
      if (registerUser.fulfilled.match(result)) navigation.navigate(RouteNames.SignIn);
    },
  });

  const f = formik.values;
  const e = formik.errors;
  const t = formik.touched;

  return (
    <AuthLayout heroTitle="Create Account" heroSub="Join thousands of learners today" compact>
      <AuthInfo msg={info} />

      <AuthField label="First Name" icon={<IconPerson size={18} color={colors.textMuted} />}
        value={f.firstName} onChangeText={formik.handleChange('firstName')}
        onBlur={() => formik.handleBlur('firstName')} placeholder="First name"
        returnKeyType="next" onSubmitEditing={() => lastNameRef.current?.focus()}
        error={t.firstName ? e.firstName : undefined} />

      <AuthField label="Last Name" icon={<IconPerson size={18} color={colors.textMuted} />}
        inputRef={lastNameRef} value={f.lastName} onChangeText={formik.handleChange('lastName')}
        onBlur={() => formik.handleBlur('lastName')} placeholder="Last name"
        returnKeyType="next" onSubmitEditing={() => userNameRef.current?.focus()}
        error={t.lastName ? e.lastName : undefined} />

      <AuthField label="Username" icon={<IconPerson size={18} color={colors.textMuted} />}
        inputRef={userNameRef} value={f.userName} onChangeText={formik.handleChange('userName')}
        onBlur={() => formik.handleBlur('userName')} placeholder="Choose a username"
        autoCapitalize="none" returnKeyType="next" onSubmitEditing={() => emailRef.current?.focus()}
        error={t.userName ? e.userName : undefined} />

      <AuthField label="Email" icon={<IconMail size={18} color={colors.textMuted} />}
        inputRef={emailRef} value={f.email} onChangeText={formik.handleChange('email')}
        onBlur={() => formik.handleBlur('email')} placeholder="Email address"
        autoCapitalize="none" keyboardType="email-address" returnKeyType="next"
        onSubmitEditing={() => phoneRef.current?.focus()}
        error={t.email ? e.email : undefined} />

      <AuthField label="Phone Number" icon={<IconPhone size={18} color={colors.textMuted} />}
        inputRef={phoneRef} value={f.phoneNumber} onChangeText={formik.handleChange('phoneNumber')}
        onBlur={() => formik.handleBlur('phoneNumber')} placeholder="+91 98765 43210"
        keyboardType="phone-pad" returnKeyType="next" onSubmitEditing={() => educationRef.current?.focus()}
        error={t.phoneNumber ? e.phoneNumber : undefined} />

      <AuthField label="Education" icon={<IconKey size={18} color={colors.textMuted} />}
        inputRef={educationRef} value={f.education} onChangeText={formik.handleChange('education')}
        onBlur={() => formik.handleBlur('education')} placeholder="e.g. B.Tech, MBA, B.Sc"
        returnKeyType="next" onSubmitEditing={() => cityRef.current?.focus()}
        error={t.education ? e.education : undefined} />

      <AuthField label="City" icon={<IconPhone size={18} color={colors.textMuted} />}
        inputRef={cityRef} value={f.city} onChangeText={formik.handleChange('city')}
        onBlur={() => formik.handleBlur('city')} placeholder="Your city"
        returnKeyType="next" onSubmitEditing={() => pwRef.current?.focus()}
        error={t.city ? e.city : undefined} />

      <AuthPwField label="Password" inputRef={pwRef}
        value={f.password} onChangeText={formik.handleChange('password')}
        onBlur={() => formik.handleBlur('password')} placeholder="Create a strong password"
        returnKeyType="done" onSubmitEditing={() => formik.handleSubmit()}
        error={t.password ? e.password : undefined} />

      {!!error && <View style={si.apiErrorBox}><Text style={si.apiErrorTxt}>{error}</Text></View>}
      <AuthButton label="Create Account" loading={loading} onPress={() => formik.handleSubmit()} />

      <View style={[si.signUpRow, { marginTop: 8 }]}>
        <Text style={si.signUpHint}>Already have an account? </Text>
        <Pressable onPress={() => navigation.navigate(RouteNames.SignIn)}>
          <Text style={si.signUpLink}>Sign In</Text>
        </Pressable>
      </View>
    </AuthLayout>
  );
}

// ─── Forgot Password ──────────────────────────────────────────────────────────
const ForgotSchema = Yup.object({
  email: Yup.string().email('Enter a valid email address').required('Email is required'),
});

function ForgotPasswordScreen({ navigation }: { navigation: any }) {
  const dispatch = useAppDispatch();
  const { loading, error } = useAppSelector((s) => s.auth);
  const [sent, setSent] = useState(false);

  useEffect(() => { dispatch(clearError()); dispatch(clearInfo()); }, []);

  const formik = useFormik({
    initialValues: { email: '' },
    validationSchema: ForgotSchema,
    validateOnChange: true,
    validateOnBlur: true,
    onSubmit: async (values) => {
      dispatch(clearError());
      dispatch(clearInfo());
      const result = await dispatch(forgotPassword(values.email.trim()));
      if (forgotPassword.fulfilled.match(result)) setSent(true);
    },
  });

  return (
    <AuthLayout heroTitle="Forgot Password?" heroSub="Enter your email to receive a reset code">
      {sent ? (
        <View style={si.sentBox}>
          <View style={si.sentIconWrap}>
            <IconMail size={48} color={colors.primary} />
          </View>
          <Text style={si.sentTitle}>Check your email</Text>
          <Text style={si.sentMsg}>
            A password reset link has been sent to{' '}
            <Text style={{ fontFamily: typography.bold }}>{formik.values.email}</Text>.
            {'\n'}Please check your inbox.
          </Text>
          <Pressable style={si.signInBtn} onPress={() => navigation.navigate(RouteNames.SignIn)}>
            <Text style={si.signInBtnTxt}>Back to Sign In</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <AuthField label="Email Address"
            icon={<IconMail size={18} color={colors.textMuted} />}
            value={formik.values.email} onChangeText={formik.handleChange('email')}
            onBlur={() => formik.handleBlur('email')}
            placeholder="Enter your registered email"
            autoCapitalize="none" keyboardType="email-address" returnKeyType="done"
            onSubmitEditing={() => formik.handleSubmit()}
            error={formik.touched.email ? formik.errors.email : undefined}
          />

          {!!error && <View style={si.apiErrorBox}><Text style={si.apiErrorTxt}>{error}</Text></View>}
          <AuthButton label="Send Reset Link" loading={loading} onPress={() => formik.handleSubmit()} />

          <View style={[si.signUpRow, { marginTop: 16 }]}>
            <Text style={si.signUpHint}>Remember your password? </Text>
            <Pressable onPress={() => navigation.navigate(RouteNames.SignIn)}>
              <Text style={si.signUpLink}>Sign In</Text>
            </Pressable>
          </View>
        </>
      )}
    </AuthLayout>
  );
}

// ─── Reset Password ───────────────────────────────────────────────────────────
const ResetSchema = Yup.object({
  token:           Yup.string().required('Reset token is required'),
  password:        Yup.string()
    .min(8, 'At least 8 characters')
    .matches(/[A-Z]/, 'Must contain an uppercase letter')
    .matches(/[0-9]/, 'Must contain a number')
    .matches(/[!@#$%^&*]/, 'Must contain a special char (!@#$%^&*)')
    .required('Password is required'),
  confirmPassword: Yup.string()
    .oneOf([Yup.ref('password')], 'Passwords do not match')
    .required('Please confirm your password'),
});

function ResetPasswordScreen({ navigation }: { navigation: any }) {
  const dispatch = useAppDispatch();
  const { loading, error, info } = useAppSelector((s) => s.auth);

  useEffect(() => { dispatch(clearError()); dispatch(clearInfo()); }, []);

  const pwRef = useRef<TextInput | null>(null);
  const cpRef = useRef<TextInput | null>(null);

  const formik = useFormik({
    initialValues: { token: '', password: '', confirmPassword: '' },
    validationSchema: ResetSchema,
    validateOnChange: true,
    validateOnBlur: true,
    onSubmit: async (values) => {
      dispatch(clearError());
      dispatch(clearInfo());
      const result = await dispatch(resetPassword({ token: values.token.trim(), password: values.password, confirmPassword: values.confirmPassword }));
      if (resetPassword.fulfilled.match(result)) navigation.navigate(RouteNames.SignIn);
    },
  });

  const f = formik.values; const e = formik.errors; const t = formik.touched;

  return (
    <AuthLayout heroTitle="Reset Password" heroSub="Enter the token from your email and set a new password">
      <AuthInfo msg={info} />

      <AuthField label="Reset Token" icon={<IconKey size={18} color={colors.textMuted} />}
        value={f.token} onChangeText={formik.handleChange('token')}
        onBlur={() => formik.handleBlur('token')} placeholder="Paste token from email"
        autoCapitalize="none" returnKeyType="next" onSubmitEditing={() => pwRef.current?.focus()}
        error={t.token ? e.token : undefined} />

      <AuthPwField label="New Password" inputRef={pwRef}
        value={f.password} onChangeText={formik.handleChange('password')}
        onBlur={() => formik.handleBlur('password')} placeholder="New password"
        returnKeyType="next" onSubmitEditing={() => cpRef.current?.focus()}
        error={t.password ? e.password : undefined} />

      <AuthPwField label="Confirm Password" inputRef={cpRef}
        value={f.confirmPassword} onChangeText={formik.handleChange('confirmPassword')}
        onBlur={() => formik.handleBlur('confirmPassword')} placeholder="Confirm new password"
        returnKeyType="done" onSubmitEditing={() => formik.handleSubmit()}
        error={t.confirmPassword ? e.confirmPassword : undefined} />

      {!!error && <View style={si.apiErrorBox}><Text style={si.apiErrorTxt}>{error}</Text></View>}
      <AuthButton label="Reset Password" loading={loading} onPress={() => formik.handleSubmit()} />

      <View style={[si.signUpRow, { marginTop: 8 }]}>
        <Text style={si.signUpHint}>Back to </Text>
        <Pressable onPress={() => navigation.navigate(RouteNames.SignIn)}>
          <Text style={si.signUpLink}>Sign In</Text>
        </Pressable>
      </View>
    </AuthLayout>
  );
}

const renderTabHeader = () => <AppHeader />;

function IconPrograms({ color }: { color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="3" width="8" height="8" rx="1.5" stroke={color} strokeWidth="1.8" />
      <Rect x="13" y="3" width="8" height="8" rx="1.5" stroke={color} strokeWidth="1.8" />
      <Rect x="3" y="13" width="8" height="8" rx="1.5" stroke={color} strokeWidth="1.8" />
      <Path d="M13 17h8M17 13v8" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
    </Svg>
  );
}

function IconCapability({ color }: { color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth="1.8" />
      <Path d="M12 7v5l3 3" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function IconInterview({ color }: { color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path d="M4 4h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z" stroke={color} strokeWidth="1.8" />
      <Path d="M8 20h8M12 16v4" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
    </Svg>
  );
}

function IconResults({ color }: { color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path d="M4 19V5" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
      <Path d="M4 19h16" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
      <Path d="M7 15v-4M12 15V8M17 15v-6" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
    </Svg>
  );
}

function TabIcon({ icon }: { icon: React.ReactNode; color: string; focused: boolean }) {
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', width: 44, height: 32 }}>
      {icon}
    </View>
  );
}

function MainTabs() {
  const commonTabOptions = { header: renderTabHeader };
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: true,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: '#8A94A8',
        tabBarHideOnKeyboard: true,
        tabBarLabelStyle: {
          fontSize: 10,
          fontFamily: typography.semiBold,
          marginTop: 2,
        },
        tabBarStyle: {
          height: 68,
          paddingBottom: 10,
          paddingTop: 6,
          backgroundColor: '#FFFFFF',
          borderTopWidth: 1,
          borderTopColor: '#E8EDF5',
          elevation: 0,
          shadowOpacity: 0,
        },
        tabBarItemStyle: {
          borderRadius: 0,
        },
        tabBarButton: ({ children, onPress, onLongPress, style, accessibilityState }) => (
          <TouchableOpacity
            activeOpacity={1}
            onPress={onPress ?? undefined}
            onLongPress={onLongPress ?? undefined}
            style={style as any}
            accessibilityState={accessibilityState}
          >
            {children}
          </TouchableOpacity>
        ),
      }}
    >
      <Tab.Screen
        name={RouteNames.MyPrograms}
        component={ProgramsStackNavigator}
        options={{
          title: 'Programs',
          ...commonTabOptions,
          tabBarIcon: ({ color, focused }) => (
            <TabIcon focused={focused} color={color} icon={<IconPrograms color={color} />} />
          ),
        }}
      />
      <Tab.Screen
        name={RouteNames.Capability}
        component={CapabilityStackNavigator}
        options={{
          title: 'Capability',
          ...commonTabOptions,
          tabBarIcon: ({ color, focused }) => (
            <TabIcon focused={focused} color={color} icon={<IconCapability color={color} />} />
          ),
        }}
      />
      <Tab.Screen
        name={RouteNames.InterviewSimulator}
        component={InterviewStackNavigator}
        options={({ route }) => {
          const focusedRoute = getFocusedRouteNameFromRoute(route) ?? RouteNames.InterviewStackHome;
          const hideAppHeader =
            focusedRoute === RouteNames.InterviewSessionReport ||
            focusedRoute === RouteNames.InterviewSectionedRun ||
            focusedRoute === RouteNames.InterviewClassicRun;
          return {
            title: 'Interview',
            ...commonTabOptions,
            header: hideAppHeader ? () => null : renderTabHeader,
            tabBarIcon: ({ color, focused }) => (
              <TabIcon focused={focused} color={color} icon={<IconInterview color={color} />} />
            ),
          };
        }}
      />
      <Tab.Screen
        name={RouteNames.Results}
        component={ResultsHubScreen}
        options={{
          title: 'Results',
          ...commonTabOptions,
          tabBarIcon: ({ color, focused }) => (
            <TabIcon focused={focused} color={color} icon={<IconResults color={color} />} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

function ProgramsStackNavigator() {
  return (
    <ProgramsStack.Navigator screenOptions={{ headerShown: false }}>
      <ProgramsStack.Screen name="ProgramsHome" component={MyProgramsScreen} />
    </ProgramsStack.Navigator>
  );
}

function CapabilityStackNavigator() {
  return (
    <CapabilityStack.Navigator screenOptions={{ headerShown: false }}>
      <CapabilityStack.Screen name="CapabilityHome" component={CapabilityScreen} />
    </CapabilityStack.Navigator>
  );
}

function SplashScreen() {
  return (
    <View style={splashStyles.root}>
      <StatusBar backgroundColor={colors.primary} barStyle="light-content" />
      <View style={splashStyles.logoWrap}>
        <Image
          source={require('../assets/logo/final illu (2).png')}
          style={splashStyles.logo}
          resizeMode="contain"
        />
      </View>
      <ActivityIndicator color="rgba(255,255,255,0.7)" size="large" style={splashStyles.spinner} />
      <Text style={splashStyles.tagline}>Empowering your learning journey</Text>
    </View>
  );
}

const splashStyles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoWrap: { alignItems: 'center', marginBottom: 40 },
  logo: { width: 200, height: 80 },
  spinner: { marginBottom: 24 },
  tagline: {
    fontFamily: typography.regular,
    fontSize: 14,
    color: 'rgba(255,255,255,0.6)',
    letterSpacing: 0.5,
  },
});

export function AppNavigator() {
  const isAuthenticated = useAppSelector((s) => s.auth.isAuthenticated);
  const isBootstrapping = useAppSelector((s) => s.auth.isBootstrapping);

  // Block ALL navigation until stored tokens have been read.
  // Prevents the 2-3 second Login screen flash on app open.
  if (isBootstrapping) {
    return <SplashScreen />;
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {isAuthenticated ? (
          <>
            {/* MainTabs renders the bottom tab bar */}
            <Stack.Screen name="MainTabs" component={MainTabs} />
            <Stack.Screen
              name={RouteNames.Profile}
              component={ProfileScreen}
              options={{ animation: 'slide_from_right', headerShown: false }}
            />
            <Stack.Screen
              name={RouteNames.AboutUs}
              component={AboutUsScreen}
              options={{ animation: 'slide_from_right', headerShown: false }}
            />
            <Stack.Screen
              name={RouteNames.ContactUs}
              component={ContactUsScreen}
              options={{ animation: 'slide_from_right', headerShown: false }}
            />
            <Stack.Screen
              name={RouteNames.TeamMember}
              component={TeamMemberScreen}
              options={{ animation: 'slide_from_right', headerShown: false }}
            />
            {/* Full-screen screens — no tab bar, no AppHeader */}
            <Stack.Screen
              name={RouteNames.ProgramDetail}
              component={ProgramDetailScreen}
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name={RouteNames.Payment}
              component={PaymentScreen}
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name={RouteNames.SelectTest}
              component={SelectTestScreen}
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name={RouteNames.Test}
              component={TestScreen}
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name={RouteNames.TestResult}
              component={TestResultScreen}
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name={RouteNames.ResultsList}
              component={ResultsListScreen}
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name={RouteNames.ViewResults}
              component={ViewResultsScreen}
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name={RouteNames.InterviewSessionReportRoot}
              component={InterviewSessionReportScreen}
              options={{ animation: 'slide_from_right' }}
            />
            {/* Self Discovery */}
            <Stack.Screen
              name={RouteNames.SelfDiscovery}
              component={SelfDiscoveryScreen}
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name={RouteNames.RiasecTest}
              component={RiasecTestScreen}
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name={RouteNames.RiasecResult}
              component={RiasecResultScreen}
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name={RouteNames.AiCommunication}
              component={AiCommunicationScreen}
              options={{ animation: 'slide_from_right' }}
            />
          </>
        ) : (
          <>
            <Stack.Screen name={RouteNames.SignIn} component={SignInScreen} />
            <Stack.Screen name={RouteNames.SignUp} component={SignUpScreen} />
            <Stack.Screen name={RouteNames.ForgotPassword} component={ForgotPasswordScreen} />
            <Stack.Screen name={RouteNames.ResetPassword} component={ResetPasswordScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  authScroll: {
    paddingVertical: 28,
    flexGrow: 1,
    justifyContent: 'center',
  },
  logoWrap: {
    marginBottom: 14,
    alignItems: 'center',
  },
  logo: {
    width: 210,
    height: 50,
  },
  divider: {
    height: 1,
    backgroundColor: '#E6ECF7',
    marginBottom: 14,
  },
  label: {
    color: '#2C3A53',
    fontSize: 12,
    marginBottom: 6,
    fontWeight: '700',
  },
  link: {
    color: colors.primary,
    marginTop: 14,
    textAlign: 'center',
    fontWeight: '600',
  },
  securityNote: {
    color: '#3D5A9A',
    marginTop: 10,
    textAlign: 'center',
    fontSize: 12,
  },
  passwordHint: {
    backgroundColor: '#EEF3FF',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 4,
  },
  passwordHintTxt: {
    color: '#1E5AA8',
    fontSize: 11,
    textAlign: 'center',
  },
});

// ─── Sign-In screen dedicated styles ─────────────────────────────────────────
const si = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.primary,
  },

  // Blue hero
  hero: {
    backgroundColor: colors.primary,
    paddingTop: 52,
    paddingBottom: 32,
    paddingHorizontal: 28,
    alignItems: 'center',
    overflow: 'hidden',
  },
  heroCompact: {
    backgroundColor: colors.primary,
    paddingTop: 28,
    paddingBottom: 20,
    paddingHorizontal: 28,
    alignItems: 'center',
    overflow: 'hidden',
  },
  bubble: {
    position: 'absolute',
    borderRadius: 999,
    backgroundColor: '#fff',
  },
  heroImg: {
    width: 240,
    height: 68,
    marginBottom: 16,
  },
  heroOverlay: {
    alignItems: 'center',
  },
  heroTitle: {
    fontFamily: typography.bold,
    fontSize: 24,
    color: '#fff',
    marginBottom: 6,
    textAlign: 'center',
  },
  heroSub: {
    fontFamily: typography.regular,
    fontSize: 14,
    color: 'rgba(255,255,255,0.70)',
    textAlign: 'center',
    lineHeight: 20,
  },

  // White form card
  formScroll: {
    flex: 1,
    backgroundColor: colors.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  formContent: {
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 40,
  },

  // Error / info banners
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 14,
  },
  errorTxt: {
    fontFamily: typography.regular,
    fontSize: 13,
    color: colors.error,
    lineHeight: 19,
  },
  fieldError: {
    fontFamily: typography.regular,
    fontSize: 12,
    color: '#E05C5C',
    marginTop: 2,
    marginBottom: 4,
    marginLeft: 2,
  },
  apiErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderLeftWidth: 3,
    borderLeftColor: colors.error,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 4,
    marginBottom: 16,
  },
  apiErrorTxt: {
    fontFamily: typography.regular,
    fontSize: 13,
    color: colors.error,
    lineHeight: 18,
    flex: 1,
  },
  inputError: {
    borderColor: '#F5ABAB',
  },
  infoBox: {
    backgroundColor: colors.primaryLight,
    borderWidth: 1,
    borderColor: colors.primaryMid,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 16,
  },
  infoTxt: {
    fontFamily: typography.regular,
    fontSize: 13,
    color: colors.primary,
    lineHeight: 19,
  },

  // Form fields
  label: {
    fontFamily: typography.semiBold,
    fontSize: 13,
    color: colors.textPrimary,
    marginBottom: 7,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.border,
    paddingRight: 12,
  },
  inputFocused: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  inputIcon: {
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  input: {
    flex: 1,
    fontFamily: typography.regular,
    fontSize: 14,
    color: colors.textPrimary,
    paddingVertical: 14,
  },
  eyeBtn: {
    padding: 6,
  },

  // Forgot password
  forgotWrap: {
    alignSelf: 'flex-end',
    marginTop: 4,
    marginBottom: 16,
  },
  forgotTxt: {
    fontFamily: typography.semiBold,
    fontSize: 13,
    color: colors.primary,
  },

  // Sign In button
  signInBtn: {
    backgroundColor: colors.primary,
    borderRadius: 14,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    elevation: 3,
    shadowColor: colors.primary,
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  signInBtnPressed: { backgroundColor: colors.primaryDark },
  signInBtnDisabled: { opacity: 0.65 },
  signInBtnTxt: {
    fontFamily: typography.bold,
    fontSize: 16,
    color: '#fff',
    letterSpacing: 0.3,
  },

  // Secure note
  secureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginBottom: 24,
  },
  secureTxt: {
    fontFamily: typography.regular,
    fontSize: 12,
    color: colors.primary,
  },

  // Sign up
  sentBox: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  sentIconWrap: {
    marginBottom: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sentTitle: {
    fontFamily: typography.bold,
    fontSize: 20,
    color: colors.textPrimary,
    marginBottom: 10,
    textAlign: 'center',
  },
  sentMsg: {
    fontFamily: typography.regular,
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 28,
  },
  signUpRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  signUpHint: {
    fontFamily: typography.regular,
    fontSize: 14,
    color: colors.textSecondary,
  },
  signUpLink: {
    fontFamily: typography.bold,
    fontSize: 14,
    color: colors.primary,
  },

  // Password hint box
  hintBox: {
    backgroundColor: colors.primaryLight,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.primaryMid,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 16,
  },
  hintTxt: {
    fontFamily: typography.regular,
    fontSize: 12,
    color: colors.primary,
    textAlign: 'center',
    lineHeight: 18,
  },
});
