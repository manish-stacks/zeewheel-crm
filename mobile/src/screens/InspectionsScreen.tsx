import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Linking,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch } from '../api';
import { colors, formatINR } from '../theme';
import { BrandingInfo, InspectionItem } from '../types';

interface Props {
  branding: BrandingInfo;
  onSelectInspection: (id: number) => void;
}

const STATUS_FILTERS = [
  { key: '', label: 'All' },
  { key: 'draft', label: 'Pending / Draft' },
  { key: 'submitted', label: 'Submitted' },
  { key: 'reviewed', label: 'Reviewed' },
];

const DATE_FILTERS = [
  { key: '', label: 'All Dates' },
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: '7d', label: '7 Days' },
  { key: 'month', label: 'This Month' },
];

export default function InspectionsScreen({ branding, onSelectInspection }: Props) {
  const [rows, setRows] = useState<InspectionItem[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [period, setPeriod] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const primary = branding.theme_primary || colors.primary;

  const load = useCallback(async () => {
    try {
      const sp = new URLSearchParams();
      if (statusFilter) sp.set('status', statusFilter);
      if (period) sp.set('period', period);
      const qs = sp.toString();
      const res = await apiFetch(`/api/inspections${qs ? `?${qs}` : ''}`);
      setRows(res.rows || []);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, period]);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  return (
    <View style={styles.root}>
      {/* Filter Pills */}
      <View style={{ paddingVertical: 12 }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
        >
          {STATUS_FILTERS.map((f) => {
            const active = statusFilter === f.key;
            return (
              <TouchableOpacity
                key={f.key || 'all'}
                onPress={() => setStatusFilter(f.key)}
                style={[styles.filterChip, active && { backgroundColor: primary, borderColor: primary }]}
              >
                <Text style={[styles.filterText, active && { color: '#FFFFFF' }]}>{f.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 6, marginTop: 8 }}
        >
          {DATE_FILTERS.map((d) => {
            const active = period === d.key;
            return (
              <TouchableOpacity
                key={d.key || 'all-dates'}
                onPress={() => setPeriod(d.key)}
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
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={primary} />
        </View>
      ) : (
        <FlatList
          contentContainerStyle={{ padding: 16, paddingTop: 2, paddingBottom: 112 }}
          data={rows}
          keyExtractor={(it) => String(it.id)}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={
            <View style={styles.center}>
              <Ionicons name="clipboard-outline" size={34} color={colors.muted} />
              <Text style={{ color: colors.muted, marginTop: 8, fontSize: 13 }}>No inspections found.</Text>
            </View>
          }
          renderItem={({ item }) => {
            const isSubmitted = item.status === 'submitted' || item.status === 'reviewed';
            const badgeBg = isSubmitted ? colors.emeraldBg : colors.amberBg;
            const badgeFg = isSubmitted ? '#047857' : '#B45309';
            const passed = Number(item.passed_count || 0);
            const failed = Number(item.failed_count || 0);
            const evaluated = passed + failed;

            return (
              <TouchableOpacity
                activeOpacity={0.86}
                onPress={() => onSelectInspection(item.id)}
                style={styles.card}
              >
                <View style={styles.top}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.code}>
                      {item.inspection_code}
                      {item.overall_grade ? ` · Grade ${item.overall_grade}` : ''}
                    </Text>
                    <Text style={styles.name}>{item.customer_name || 'Customer'}</Text>
                  </View>
                  <View style={[styles.badge, { backgroundColor: badgeBg }]}>
                    <Text style={[styles.badgeText, { color: badgeFg }]}>
                      {String(item.status || 'draft').replace(/_/g, ' ').toUpperCase()}
                    </Text>
                  </View>
                </View>

                <Text style={styles.vehicle}>
                  {[item.brand_name, item.model_name, item.mfg_year].filter(Boolean).join(' ') || 'Vehicle'}
                  {item.reg_no ? ` · ${item.reg_no}` : ''}
                </Text>

                {evaluated > 0 ? (
                  <View style={styles.scoreRow}>
                    <View style={styles.scorePill}>
                      <Text style={{ fontSize: 10, fontWeight: '700', color: '#047857' }}>✓ {passed} Pass</Text>
                    </View>
                    <View style={[styles.scorePill, { backgroundColor: colors.roseBg }]}>
                      <Text style={{ fontSize: 10, fontWeight: '700', color: colors.danger }}>✗ {failed} Fail</Text>
                    </View>
                    <Text style={styles.scoreTotal}>{evaluated}/100 checked</Text>
                  </View>
                ) : null}

                <View style={styles.bottom}>
                  <Text style={styles.meta}>Est. {formatINR(item.estimated_price)}</Text>
                  <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                    {item.mobile ? (
                      <TouchableOpacity
                        onPress={() => Linking.openURL(`tel:${item.mobile}`)}
                        style={styles.callIconBtn}
                      >
                        <Ionicons name="call" size={14} color={primary} />
                      </TouchableOpacity>
                    ) : null}
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                      <Text style={{ color: primary, fontWeight: '700', fontSize: 12 }}>
                        {isSubmitted ? 'View Report' : 'Start 100-Pt'}
                      </Text>
                      <Ionicons name="chevron-forward" size={14} color={primary} />
                    </View>
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#FFFFFF',
  },
  filterText: { fontSize: 12, fontWeight: '600', color: '#52525B' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 72 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  code: { fontSize: 11, fontWeight: '700', color: colors.muted },
  name: { fontSize: 16, fontWeight: '800', color: colors.text, marginTop: 2 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  badgeText: { fontSize: 10, fontWeight: '700' },
  vehicle: { fontSize: 13, fontWeight: '600', color: '#3F3F46', marginTop: 8 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  scorePill: { backgroundColor: colors.emeraldBg, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 99 },
  scoreTotal: { fontSize: 11, color: colors.muted, fontWeight: '600' },
  bottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  meta: { fontSize: 12, fontWeight: '800', color: '#059669' },
  callIconBtn: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: '#F4F4F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
