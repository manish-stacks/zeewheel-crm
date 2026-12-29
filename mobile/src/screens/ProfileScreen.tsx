import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch, setToken } from '../api';
import { colors } from '../theme';
import { BrandingInfo, UserInfo } from '../types';

interface Props {
  user: UserInfo;
  branding: BrandingInfo;
  onLogout: () => void;
}

export default function ProfileScreen({ user, branding, onLogout }: Props) {
  const primary = branding.theme_primary || colors.primary;
  const [saving, setSaving] = useState(false);
  const [profileComplete, setProfileComplete] = useState(true);
  const [form, setForm] = useState({
    name: user.name,
    mobile: '',
    address: '',
    emergency_contact: '',
    designation: '',
    department: '',
    bank_account_holder: '',
    bank_name: '',
    bank_account_no: '',
    bank_ifsc: '',
    bank_upi: '',
  });

  useEffect(() => {
    apiFetch('/api/profile')
      .then((r) => {
        setProfileComplete(Boolean(r.profileComplete));
        setForm({
          name: r.user?.name || user.name,
          mobile: r.user?.mobile || '',
          address: r.profile?.address || '',
          emergency_contact: r.profile?.emergency_contact || '',
          designation: r.profile?.designation || '',
          department: r.profile?.department || '',
          bank_account_holder: r.profile?.bank_account_holder || '',
          bank_name: r.profile?.bank_name || '',
          bank_account_no: r.profile?.bank_account_no || '',
          bank_ifsc: r.profile?.bank_ifsc || '',
          bank_upi: r.profile?.bank_upi || '',
        });
      })
      .catch(() => {});
  }, [user.name]);

  const saveAll = async () => {
    setSaving(true);
    try {
      await apiFetch('/api/profile', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name,
          mobile: form.mobile,
          address: form.address,
          emergency_contact: form.emergency_contact,
          designation: form.designation,
          department: form.department,
        }),
      });
      await apiFetch('/api/profile', {
        method: 'POST',
        body: JSON.stringify({
          action: 'bank',
          bank_account_holder: form.bank_account_holder,
          bank_name: form.bank_name,
          bank_account_no: form.bank_account_no,
          bank_ifsc: form.bank_ifsc,
          bank_upi: form.bank_upi,
        }),
      });
      setProfileComplete(Boolean(form.mobile && form.address && form.emergency_contact));
      Alert.alert('Saved', 'Your profile & bank details have been updated.');
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Could not save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await setToken(null);
    onLogout();
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={{ padding: 16, paddingBottom: 112 }}>
      {/* Header Card */}
      <View style={[styles.hero, { backgroundColor: primary }]}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{user.name.slice(0, 1).toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{user.name}</Text>
          <Text style={styles.sub}>{user.role_name}{user.emp_code ? ` · ${user.emp_code}` : ''}</Text>
          <View style={styles.statusTag}>
            <Text style={styles.statusTagText}>
              {profileComplete ? 'Profile Complete' : 'Complete to Punch In'}
            </Text>
          </View>
        </View>
      </View>

      {/* Required Personal Info */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Personal Details (Required for Punch In)</Text>
        <Field label="Full Name *" value={form.name} onChange={(v) => setForm({ ...form, name: v })} />
        <Field label="Mobile Number *" value={form.mobile} onChange={(v) => setForm({ ...form, mobile: v })} keyboardType="phone-pad" />
        <Field label="Address *" value={form.address} onChange={(v) => setForm({ ...form, address: v })} />
        <Field label="Emergency Contact *" value={form.emergency_contact} onChange={(v) => setForm({ ...form, emergency_contact: v })} />
        <Field label="Designation" value={form.designation} onChange={(v) => setForm({ ...form, designation: v })} />
        <Field label="Department" value={form.department} onChange={(v) => setForm({ ...form, department: v })} />
      </View>

      {/* Optional Bank Details */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Bank Details (Optional)</Text>
        <Field label="Account Holder Name" value={form.bank_account_holder} onChange={(v) => setForm({ ...form, bank_account_holder: v })} />
        <Field label="Bank Name" value={form.bank_name} onChange={(v) => setForm({ ...form, bank_name: v })} />
        <Field label="Account Number" value={form.bank_account_no} onChange={(v) => setForm({ ...form, bank_account_no: v })} />
        <Field label="IFSC Code" value={form.bank_ifsc} onChange={(v) => setForm({ ...form, bank_ifsc: v.toUpperCase() })} />
        <Field label="UPI ID" value={form.bank_upi} onChange={(v) => setForm({ ...form, bank_upi: v })} />
      </View>

      <TouchableOpacity onPress={saveAll} disabled={saving} style={[styles.saveBtn, { backgroundColor: primary }]}>
        {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.saveText}>Save Profile</Text>}
      </TouchableOpacity>

      <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
        <Ionicons name="log-out-outline" size={18} color={colors.danger} />
        <Text style={styles.logoutText}>Sign Out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

function Field({
  label,
  value,
  onChange,
  keyboardType = 'default',
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  keyboardType?: any;
}) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        keyboardType={keyboardType}
        style={styles.input}
        placeholderTextColor="#A1A1AA"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  hero: {
    borderRadius: 22,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 16,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 22, fontWeight: '800', color: colors.dark },
  name: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  sub: { fontSize: 12, color: 'rgba(255,255,255,0.85)', marginTop: 2 },
  statusTag: {
    marginTop: 6,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  statusTagText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTitle: { fontSize: 14, fontWeight: '800', color: colors.text, marginBottom: 12 },
  label: { fontSize: 11, fontWeight: '700', color: colors.muted, marginBottom: 5 },
  input: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#FAFAFA',
    paddingHorizontal: 12,
    fontSize: 14,
    color: colors.text,
  },
  saveBtn: {
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  saveText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  logoutBtn: {
    marginTop: 12,
    height: 46,
    borderRadius: 14,
    backgroundColor: colors.roseBg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  logoutText: { color: colors.danger, fontSize: 14, fontWeight: '700' },
});
