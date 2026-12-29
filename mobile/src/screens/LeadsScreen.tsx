import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch } from '../api';
import { colors, formatINR } from '../theme';
import { BrandingInfo, LeadItem } from '../types';

interface Props {
  branding: BrandingInfo;
  onSelectLead: (leadId: number, autoCall?: boolean) => void;
}

const STAGE_FILTERS = [
  { key: '', label: 'All Leads' },
  { key: 'new', label: 'New' },
  { key: 'contacted', label: 'Contacted' },
  { key: 'inspection', label: 'Inspection' },
  { key: 'negotiation', label: 'Negotiation' },
  { key: 'won', label: 'Won' },
];

const DATE_FILTERS = [
  { key: '', label: 'All Dates' },
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: '7d', label: '7 Days' },
  { key: 'month', label: 'This Month' },
];

export default function LeadsScreen({ branding, onSelectLead }: Props) {
  const [rows, setRows] = useState<LeadItem[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState('');
  const [stage, setStage] = useState('');
  const [period, setPeriod] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [dateModal, setDateModal] = useState(false);
  const [draftFrom, setDraftFrom] = useState('');
  const [draftTo, setDraftTo] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [addModal, setAddModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newLead, setNewLead] = useState({
    customer_name: '',
    mobile: '',
    city: '',
    reg_no: '',
    expected_price: '',
    customer_remarks: '',
  });
  const primary = branding.theme_primary || colors.primary;

  const load = useCallback(async (search = q, stg = stage, per = period, f = fromDate, t = toDate) => {
    try {
      const sp = new URLSearchParams({ per: '50' });
      if (search.trim()) sp.set('q', search.trim());
      if (stg) sp.set('stage', stg);
      if (per) sp.set('period', per);
      if (f) sp.set('from', f);
      if (t) sp.set('to', t);
      const res = await apiFetch(`/api/leads?${sp.toString()}`);
      setRows(res.rows || []);
      setTotal(Number(res.total ?? (res.rows?.length || 0)));
    } catch {
      setRows([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [q, stage, period, fromDate, toDate]);

  useEffect(() => {
    const t = setTimeout(() => load(q, stage, period, fromDate, toDate), 220);
    return () => clearTimeout(t);
  }, [q, stage, period, fromDate, toDate, load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load(q, stage, period, fromDate, toDate);
    setRefreshing(false);
  };

  const openWhatsApp = (mobile: string, name: string) => {
    const clean = (mobile || '').replace(/\D+/g, '');
    if (!clean) return;
    const num = clean.length === 10 ? `91${clean}` : clean;
    const text = encodeURIComponent(`Hello ${name}, regarding your vehicle enquiry.`);
    Linking.openURL(`https://wa.me/${num}?text=${text}`);
  };

  const createLead = async () => {
    if (!newLead.customer_name.trim() || newLead.mobile.replace(/\D+/g, '').length < 10) {
      Alert.alert('Required', 'Enter customer name and valid 10-digit mobile number.');
      return;
    }
    setCreating(true);
    try {
      const res = await apiFetch('/api/leads', {
        method: 'POST',
        body: JSON.stringify({
          customer_name: newLead.customer_name.trim(),
          mobile: newLead.mobile.replace(/\D+/g, ''),
          city: newLead.city.trim() || undefined,
          reg_no: newLead.reg_no.trim().toUpperCase() || undefined,
          expected_price: newLead.expected_price ? Number(newLead.expected_price) : undefined,
          customer_remarks: newLead.customer_remarks.trim() || undefined,
        }),
      });
      setAddModal(false);
      setNewLead({ customer_name: '', mobile: '', city: '', reg_no: '', expected_price: '', customer_remarks: '' });
      Alert.alert('Lead Created', `${res.lead_code} added successfully!`);
      await load(q, stage);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Could not create lead.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <View style={styles.root}>
      {/* Search Bar */}
      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color={colors.muted} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Search code, name, mobile, reg no..."
          placeholderTextColor="#A1A1AA"
          style={styles.searchInput}
        />
        {q ? (
          <TouchableOpacity onPress={() => setQ('')}>
            <Ionicons name="close-circle" size={18} color={colors.muted} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Stage Filter Pills */}
      <View style={{ marginBottom: 8 }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
        >
          {STAGE_FILTERS.map((f) => {
            const active = stage === f.key;
            return (
              <TouchableOpacity
                key={f.key || 'all'}
                onPress={() => setStage(f.key)}
                style={[styles.filterChip, active && { backgroundColor: primary, borderColor: primary }]}
              >
                <Text style={[styles.filterText, active && { color: '#FFFFFF' }]}>{f.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Date Filter Pills */}
      <View style={{ marginBottom: 6 }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 6 }}
        >
          {DATE_FILTERS.map((d) => {
            const active = period === d.key && !fromDate && !toDate;
            return (
              <TouchableOpacity
                key={d.key || 'all-dates'}
                onPress={() => {
                  setPeriod(d.key);
                  setFromDate('');
                  setToDate('');
                }}
                style={[
                  styles.filterChip,
                  { paddingVertical: 5, paddingHorizontal: 11 },
                  active && { backgroundColor: colors.dark, borderColor: colors.dark },
                ]}
              >
                <Text style={[styles.filterText, { fontSize: 11 }, active && { color: '#FFFFFF' }]}>
                  {d.label}
                </Text>
              </TouchableOpacity>
            );
          })}
          <TouchableOpacity
            onPress={() => {
              setDraftFrom(fromDate);
              setDraftTo(toDate);
              setDateModal(true);
            }}
            style={[
              styles.filterChip,
              { paddingVertical: 5, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', gap: 4 },
              (fromDate || toDate) && { backgroundColor: primary, borderColor: primary },
            ]}
          >
            <Ionicons name="calendar-outline" size={12} color={fromDate || toDate ? '#FFFFFF' : '#52525B'} />
            <Text style={[styles.filterText, { fontSize: 11 }, (fromDate || toDate) && { color: '#FFFFFF' }]}>
              {fromDate || toDate ? `${fromDate || '…'} → ${toDate || '…'}` : 'From → To'}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* Count Bar */}
      <View style={styles.countBar}>
        <Text style={styles.countText}>
          Showing <Text style={{ color: colors.text, fontWeight: '800' }}>{rows.length}</Text>
          {total > rows.length ? ` of ${total}` : ''} leads
        </Text>
        <Text style={styles.hintText}>Tap Call to auto-track duration</Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={primary} />
        </View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(it) => String(it.id)}
          contentContainerStyle={{ padding: 16, paddingTop: 6, paddingBottom: 148 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={
            <View style={styles.center}>
              <Ionicons name="people-outline" size={34} color={colors.muted} />
              <Text style={{ color: colors.muted, fontSize: 13, marginTop: 8 }}>No leads found.</Text>
            </View>
          }
          renderItem={({ item }) => {
            const vehicle = [item.brand_name, item.model_name, item.mfg_year].filter(Boolean).join(' ');
            const isCallSource = String(item.source_name || '').toLowerCase().includes('call');
            const badgeColor = item.status_color || primary;
            const priorityColor =
              item.priority === 'hot' ? '#E11D48' : item.priority === 'warm' ? '#D97706' : '#64748B';

            return (
              <TouchableOpacity
                activeOpacity={0.86}
                onPress={() => onSelectLead(item.id, false)}
                style={styles.card}
              >
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={styles.code}>{item.lead_code}</Text>
                      {item.priority ? (
                        <View style={[styles.prioDot, { backgroundColor: priorityColor }]} />
                      ) : null}
                      {isCallSource ? (
                        <View style={styles.callSourceTag}>
                          <Ionicons name="call" size={9} color="#0369A1" />
                          <Text style={styles.callSourceText}>Call Lead</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.name}>{item.customer_name}</Text>
                  </View>
                  <View style={[styles.badge, { backgroundColor: `${badgeColor}18` }]}>
                    <Text style={[styles.badgeText, { color: badgeColor }]}>
                      {item.status_name || 'New'}
                    </Text>
                  </View>
                </View>

                {vehicle ? (
                  <View style={styles.vehicleRow}>
                    <Ionicons name="car-sport-outline" size={14} color="#52525B" />
                    <Text style={styles.vehicle} numberOfLines={1}>
                      {vehicle}
                      {item.reg_no ? ` · ${item.reg_no}` : ''}
                    </Text>
                  </View>
                ) : null}

                <View style={styles.metaRow}>
                  <Text style={styles.meta} numberOfLines={1}>
                    {item.source_name || 'Direct'} · {item.city || item.area || '—'}
                    {item.inspector_name ? ` · Insp: ${item.inspector_name}` : ''}
                  </Text>
                  <Text style={styles.price}>{formatINR(item.expected_price)}</Text>
                </View>

                <View style={styles.actionRow}>
                  <TouchableOpacity
                    onPress={() => onSelectLead(item.id, true)}
                    style={[styles.miniBtn, { backgroundColor: primary, flex: 1.2 }]}
                  >
                    <Ionicons name="call" size={14} color="#FFFFFF" />
                    <Text style={styles.miniBtnText}>Call</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => openWhatsApp(item.whatsapp || item.mobile, item.customer_name)}
                    style={[styles.miniBtn, { backgroundColor: '#10B981', flex: 0.9 }]}
                  >
                    <Ionicons name="logo-whatsapp" size={14} color="#FFFFFF" />
                    <Text style={styles.miniBtnText}>WA</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => onSelectLead(item.id, false)}
                    style={[styles.miniBtn, { backgroundColor: '#F4F4F5', flex: 1 }]}
                  >
                    <Text style={[styles.miniBtnText, { color: colors.text }]}>Details</Text>
                    <Ionicons name="chevron-forward" size={14} color={colors.text} />
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}

      {/* Floating Quick Add Lead Button */}
      <TouchableOpacity
        onPress={() => setAddModal(true)}
        style={[styles.fab, { backgroundColor: primary }]}
        accessibilityLabel="Add new lead"
      >
        <Ionicons name="add" size={26} color="#FFFFFF" />
      </TouchableOpacity>

      {/* Custom Date-to-Date Filter Modal */}
      <Modal visible={dateModal} transparent animationType="slide">
        <Pressable style={styles.backdrop} onPress={() => setDateModal(false)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.modalTitle}>Filter by Date Range</Text>
            <Text style={styles.modalSub}>Enter dates in YYYY-MM-DD format (e.g. 2026-12-01).</Text>
            <TextInput
              value={draftFrom}
              onChangeText={setDraftFrom}
              placeholder="From Date (YYYY-MM-DD)"
              placeholderTextColor="#A1A1AA"
              style={styles.modalInput}
            />
            <TextInput
              value={draftTo}
              onChangeText={setDraftTo}
              placeholder="To Date (YYYY-MM-DD)"
              placeholderTextColor="#A1A1AA"
              style={styles.modalInput}
            />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <TouchableOpacity
                onPress={() => {
                  setFromDate('');
                  setToDate('');
                  setDraftFrom('');
                  setDraftTo('');
                  setDateModal(false);
                }}
                style={[styles.modalBtn, { backgroundColor: '#F4F4F5' }]}
              >
                <Text style={{ color: colors.text, fontWeight: '600' }}>Clear</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setPeriod('');
                  setFromDate(draftFrom.trim());
                  setToDate(draftTo.trim());
                  setDateModal(false);
                }}
                style={[styles.modalBtn, { backgroundColor: primary }]}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Apply Filter</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Quick Add Lead Modal */}
      <Modal visible={addModal} transparent animationType="slide">
        <Pressable style={styles.backdrop} onPress={() => setAddModal(false)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.modalTitle}>Quick Add Lead</Text>
            <Text style={styles.modalSub}>Add a new customer enquiry directly from the field.</Text>

            <TextInput
              value={newLead.customer_name}
              onChangeText={(v) => setNewLead((p) => ({ ...p, customer_name: v }))}
              placeholder="Customer Name *"
              placeholderTextColor="#A1A1AA"
              style={styles.modalInput}
            />
            <TextInput
              value={newLead.mobile}
              onChangeText={(v) => setNewLead((p) => ({ ...p, mobile: v }))}
              placeholder="Mobile Number *"
              keyboardType="phone-pad"
              placeholderTextColor="#A1A1AA"
              style={styles.modalInput}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TextInput
                value={newLead.city}
                onChangeText={(v) => setNewLead((p) => ({ ...p, city: v }))}
                placeholder="City"
                placeholderTextColor="#A1A1AA"
                style={[styles.modalInput, { flex: 1 }]}
              />
              <TextInput
                value={newLead.reg_no}
                onChangeText={(v) => setNewLead((p) => ({ ...p, reg_no: v }))}
                placeholder="Reg No"
                autoCapitalize="characters"
                placeholderTextColor="#A1A1AA"
                style={[styles.modalInput, { flex: 1 }]}
              />
            </View>
            <TextInput
              value={newLead.expected_price}
              onChangeText={(v) => setNewLead((p) => ({ ...p, expected_price: v }))}
              placeholder="Expected Price (₹)"
              keyboardType="numeric"
              placeholderTextColor="#A1A1AA"
              style={styles.modalInput}
            />
            <TextInput
              value={newLead.customer_remarks}
              onChangeText={(v) => setNewLead((p) => ({ ...p, customer_remarks: v }))}
              placeholder="Vehicle details / remarks..."
              multiline
              placeholderTextColor="#A1A1AA"
              style={[styles.modalInput, { height: 68, textAlignVertical: 'top', paddingTop: 10 }]}
            />

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <TouchableOpacity onPress={() => setAddModal(false)} style={[styles.modalBtn, { backgroundColor: '#F4F4F5' }]}>
                <Text style={{ color: colors.text, fontWeight: '600' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={createLead} disabled={creating} style={[styles.modalBtn, { backgroundColor: primary }]}>
                {creating ? <ActivityIndicator color="#FFFFFF" /> : <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Save Lead</Text>}
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 14,
    marginBottom: 10,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
  },
  searchInput: { flex: 1, fontSize: 13, color: colors.text },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#FFFFFF',
  },
  filterText: { fontSize: 12, fontWeight: '600', color: '#52525B' },
  countBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 4,
  },
  countText: { fontSize: 11, color: colors.muted, fontWeight: '600' },
  hintText: { fontSize: 10, color: '#A1A1AA', fontWeight: '500' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 64 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  code: { fontSize: 11, fontWeight: '700', color: colors.muted },
  prioDot: { width: 7, height: 7, borderRadius: 4 },
  callSourceTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 99,
  },
  callSourceText: { fontSize: 9, fontWeight: '700', color: '#0369A1' },
  name: { fontSize: 16, fontWeight: '800', color: colors.text, marginTop: 3 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  vehicleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  vehicle: { fontSize: 13, fontWeight: '600', color: '#3F3F46', flex: 1 },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  meta: { fontSize: 11, color: colors.muted, flex: 1 },
  price: { fontSize: 13, fontWeight: '800', color: '#059669' },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  miniBtn: {
    height: 36,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  miniBtnText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 88,
    width: 56,
    height: 56,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
  },
  backdrop: { flex: 1, backgroundColor: 'rgba(9,9,11,0.6)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
  modalSub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  modalInput: {
    marginTop: 10,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    fontSize: 13,
    color: colors.text,
    backgroundColor: '#FAFAFA',
  },
  modalBtn: { flex: 1, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
