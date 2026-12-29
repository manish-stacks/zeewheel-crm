import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { apiFetch, setToken } from '../api';
import { colors } from '../theme';
import { BrandingInfo, UserInfo } from '../types';

interface Props {
  branding: BrandingInfo;
  onLoggedIn: (user: UserInfo) => void;
  onBrandingRefresh?: () => void;
}

export default function LoginScreen({ branding, onLoggedIn }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const primary = branding.theme_primary || colors.primary;
  const insets = useSafeAreaInsets();

  const handleLogin = async () => {
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter both email and password.');
      return;
    }
    setBusy(true);
    try {
      const res = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password }),
      });
      if (res.token) {
        await setToken(res.token);
      }
      onLoggedIn(res.user);
    } catch (err: any) {
      setError(err?.message || 'Login failed. Please check your email and password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Obsidian Top Hero */}
      <View style={[styles.hero, { paddingTop: Math.max(insets.top + 28, 54) }]}>
        <View style={styles.logoBox}>
          <Image source={require('../../assets/logo-mark.png')} style={styles.logoImg} resizeMode="contain" />
        </View>
        <Text style={styles.brand}>{branding.company_name || 'ZeeWheel'}</Text>
        <Text style={styles.tagline}>{branding.company_tagline || 'Your Vision, Our Promise'}</Text>
      </View>

      {/* Sign-In Card */}
      <View style={[styles.card, { paddingBottom: Math.max(insets.bottom + 16, 24) }]}>
        <Text style={styles.heading}>Welcome back</Text>
        <Text style={styles.sub}>Sign in with your employee email &amp; password</Text>

        {error ? (
          <View style={styles.errBox}>
            <Ionicons name="alert-circle" size={16} color={colors.danger} />
            <Text style={styles.errText}>{error}</Text>
          </View>
        ) : null}

        <Text style={styles.label}>Email Address</Text>
        <View style={styles.inputWrap}>
          <Ionicons name="mail-outline" size={18} color={colors.muted} />
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="you@company.com"
            placeholderTextColor="#A1A1AA"
            autoCapitalize="none"
            keyboardType="email-address"
            style={styles.input}
          />
        </View>

        <Text style={[styles.label, { marginTop: 14 }]}>Password</Text>
        <View style={styles.inputWrap}>
          <Ionicons name="lock-closed-outline" size={18} color={colors.muted} />
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="Enter password"
            placeholderTextColor="#A1A1AA"
            secureTextEntry={!showPw}
            style={styles.input}
          />
          <TouchableOpacity onPress={() => setShowPw((v) => !v)}>
            <Ionicons name={showPw ? 'eye-off-outline' : 'eye-outline'} size={18} color={colors.muted} />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          onPress={handleLogin}
          disabled={busy}
          style={[styles.btn, { backgroundColor: primary, opacity: busy ? 0.7 : 1 }]}
        >
          {busy ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Text style={styles.btnText}>Sign in</Text>
              <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
            </>
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.dark },
  hero: {
    paddingBottom: 38,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  logoBox: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    padding: 9,
  },
  logoImg: { width: '100%', height: '100%' },
  brand: { fontSize: 25, fontWeight: '900', color: '#FFFFFF', letterSpacing: -0.4 },
  tagline: { fontSize: 13, color: '#A1A1AA', marginTop: 4 },
  card: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingHorizontal: 24,
    paddingTop: 30,
  },
  heading: { fontSize: 23, fontWeight: '900', color: colors.text, letterSpacing: -0.3 },
  sub: { fontSize: 13, color: colors.muted, marginTop: 4, marginBottom: 22 },
  errBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.roseBg,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  errText: { flex: 1, fontSize: 12, color: colors.danger, fontWeight: '600' },
  label: { fontSize: 12, fontWeight: '700', color: '#3F3F46', marginBottom: 6 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 50,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#FAFAFA',
    paddingHorizontal: 14,
  },
  input: { flex: 1, fontSize: 14, color: colors.text },
  btn: {
    marginTop: 24,
    height: 52,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  btnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
});
