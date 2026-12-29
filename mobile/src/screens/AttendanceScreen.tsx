import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch } from '../api';
import { cardShadow, colors, formatINR } from '../theme';
import { BrandingInfo, InspectionItem, LeadItem, UserInfo } from '../types';

interface Props {
  user: UserInfo;
  branding: BrandingInfo;
  showLeads: boolean;
  showInspections: boolean;
  onGoToProfile: () => void;
  onOpenLeadsTab: () => void;
  onOpenInspectionsTab: () => void;
  onOpenChatTab: () => void;
  onSelectLead: (leadId: number) => void;
  onSelectInspection: (inspectionId: number) => void;
}

export default function AttendanceScreen({
  user,
  branding,
  showLeads,
  showInspections,
  onGoToProfile,
  onOpenLeadsTab,
  onOpenInspectionsTab,
  onOpenChatTab,
  onSelectLead,
  onSelectInspection,
}: Props) {
  const [data, setData] = useState<any>(null);
  const [totalLeads, setTotalLeads] = useState(0);
  const [recentLeads, setRecentLeads] = useState<LeadItem[]>([]);
  const [totalInspections, setTotalInspections] = useState(0);
  const [pendingInspections, setPendingInspections] = useState(0);
  const [recentInspections, setRecentInspections] = useState<InspectionItem[]>([]);
  const [workMode, setWorkMode] = useState<'WFO' | 'WFH' | 'FIELD'>('WFO');
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [nowText, setNowText] = useState(() =>
    new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  );
  const primary = branding.theme_primary || colors.primary;

  useEffect(() => {
    const id = setInterval(() => {
      setNowText(
        new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      );
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const load = useCallback(async () => {
    try {
      const [att, ld, insp] = await Promise.all([
        apiFetch('/api/attendance').catch(() => null),
        showLeads ? apiFetch('/api/leads?per=5').catch(() => null) : Promise.resolve(null),
        showInspections ? apiFetch('/api/inspections').catch(() => null) : Promise.resolve(null),
      ]);
      if (att) setData(att);
      if (ld) {
        const lRows: LeadItem[] = ld.rows || [];
        setRecentLeads(lRows.slice(0, 4));
        setTotalLeads(Number(ld.total ?? lRows.length));
      }
      if (insp) {
        const iRows: InspectionItem[] = insp.rows || [];
        setTotalInspections(Number(insp.total ?? iRows.length));
        setPendingInspections(iRows.filter((x) => x.status === 'draft').length);
        setRecentInspections(iRows.slice(0, 4));
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Could not load home dashboard.');
    }
  }, [showLeads, showInspections]);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const handlePunch = async (action: 'check_in' | 'check_out') => {
    setBusy(true);
    try {
      const res = await apiFetch('/api/attendance', {
        method: 'POST',
        body: JSON.stringify(action === 'check_in' ? { action, work_mode: workMode } : { action }),
      });
      Alert.alert(
        'Success',
        action === 'check_in' ? `Punched in at ${res.time}` : `Punched out at ${res.time}`
      );
      await load();
    } catch (err: any) {
      Alert.alert('Notice', err.message || 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  const myToday = data?.myToday;
  const profileComplete = data?.profileComplete !== false;
  const missingFields: string[] = data?.missingFields || [];
  const rows: any[] = (data?.rows || [])
    .filter((r: any) => Number(r.user_id) === Number(user.id))
    .slice(0, 30);

  const presentCount = rows.filter((r) => String(r.status || '').toLowerCase() === 'present').length;
  const lateCount = rows.filter((r) => String(r.status || '').toLowerCase() === 'late').length;
  const totalHours = rows.reduce((sum, r) => sum + Number(r.hours_worked || 0), 0);

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={{ padding: 16, paddingBottom: 112 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {/* Hero Punch Card */}
      <View style={styles.hero}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.greeting}>Hello, {user.name.split(' ')[0]} 👋</Text>
            <Text style={styles.role}>
              {user.role_name}
              {user.branch_name ? ` · ${user.branch_name}` : ''}
            </Text>
          </View>
          <View style={styles.clockPill}>
            <Text style={styles.clockText}>{nowText}</Text>
          </View>
        </View>

        <View style={styles.statusRow}>
          <View
            style={[
              styles.statusPill,
              {
                backgroundColor:
                  myToday?.check_in && !myToday?.check_out ? '#10B981' : 'rgba(255,255,255,0.12)',
              },
            ]}
          >
            <Text style={styles.statusText}>
              {myToday?.check_in && !myToday?.check_out
                ? `Punched In · ${String(myToday.check_in).slice(0, 5)} (${myToday.work_mode || 'WFO'})`
                : myToday?.check_out
                  ? `Completed · ${myToday.hours_worked || 0}h`
                  : 'Not Punched In'}
            </Text>
          </View>
        </View>

        {!profileComplete && !myToday?.check_in ? (
          <View style={styles.warnBox}>
            <Ionicons name="warning" size={18} color="#92400E" />
            <View style={{ flex: 1 }}>
              <Text style={styles.warnTitle}>Complete Profile to Punch In</Text>
              <Text style={styles.warnSub}>Missing: {missingFields.join(', ')}</Text>
            </View>
            <TouchableOpacity onPress={onGoToProfile} style={styles.warnBtn}>
              <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>Update</Text>
            </TouchableOpacity>
          </View>
        ) : !myToday?.check_in ? (
          <>
            <View style={styles.modeRow}>
              {(['WFO', 'WFH', 'FIELD'] as const).map((m) => (
                <TouchableOpacity
                  key={m}
                  onPress={() => setWorkMode(m)}
                  style={[
                    styles.modeChip,
                    workMode === m && { backgroundColor: primary, borderColor: primary },
                  ]}
                >
                  <Text style={[styles.modeText, workMode === m && { color: '#FFFFFF' }]}>
                    {m === 'WFO' ? 'Office' : m === 'WFH' ? 'WFH' : 'Field'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              onPress={() => handlePunch('check_in')}
              disabled={busy}
              style={[styles.punchBtn, { backgroundColor: '#10B981' }]}
            >
              {busy ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="log-in-outline" size={20} color="#FFFFFF" />
                  <Text style={styles.punchText}>Punch In Now</Text>
                </>
              )}
            </TouchableOpacity>
          </>
        ) : !myToday?.check_out ? (
          <TouchableOpacity
            onPress={() => handlePunch('check_out')}
            disabled={busy}
            style={[styles.punchBtn, { backgroundColor: colors.danger }]}
          >
            {busy ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="log-out-outline" size={20} color="#FFFFFF" />
                <Text style={styles.punchText}>Punch Out Now</Text>
              </>
            )}
          </TouchableOpacity>
        ) : (
          <View style={styles.doneBanner}>
            <Ionicons name="checkmark-circle" size={18} color="#10B981" />
            <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '600' }}>
              Today&apos;s shift completed ({String(myToday.check_in).slice(0, 5)} –{' '}
              {String(myToday.check_out).slice(0, 5)})
            </Text>
          </View>
        )}
      </View>

      {/* Main Dashboard KPI Grid */}
      <View style={styles.statGrid}>
        {showLeads && (
          <TouchableOpacity activeOpacity={0.85} onPress={onOpenLeadsTab} style={styles.statCard}>
            <View style={[styles.statIconBox, { backgroundColor: `${primary}15` }]}>
              <Ionicons name="flame" size={18} color={primary} />
            </View>
            <Text style={styles.statVal}>{totalLeads}</Text>
            <Text style={styles.statLbl}>Total Leads</Text>
          </TouchableOpacity>
        )}

        {showInspections && (
          <TouchableOpacity activeOpacity={0.85} onPress={onOpenInspectionsTab} style={styles.statCard}>
            <View style={[styles.statIconBox, { backgroundColor: '#EFF8FF' }]}>
              <Ionicons name="shield-checkmark" size={18} color="#175CD3" />
            </View>
            <Text style={styles.statVal}>{totalInspections}</Text>
            <Text style={styles.statLbl}>Total Inspections</Text>
          </TouchableOpacity>
        )}

        {showInspections && (
          <TouchableOpacity activeOpacity={0.85} onPress={onOpenInspectionsTab} style={styles.statCard}>
            <View style={[styles.statIconBox, { backgroundColor: '#FEF3C7' }]}>
              <Ionicons name="hourglass" size={18} color="#D97706" />
            </View>
            <Text style={styles.statVal}>{pendingInspections}</Text>
            <Text style={styles.statLbl}>Pending Inspect</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity activeOpacity={0.85} onPress={onOpenChatTab} style={styles.statCard}>
          <View style={[styles.statIconBox, { backgroundColor: '#ECFDF3' }]}>
            <Ionicons name="time" size={18} color="#059669" />
          </View>
          <Text style={styles.statVal}>{totalHours.toFixed(1)}h</Text>
          <Text style={styles.statLbl}>{presentCount} Present · {lateCount} Late</Text>
        </TouchableOpacity>
      </View>

      {/* Quick Actions Row */}
      <View style={styles.quickRow}>
        {showLeads && (
          <QuickBtn icon="people" label="Leads" color={primary} onPress={onOpenLeadsTab} />
        )}
        {showInspections && (
          <QuickBtn icon="clipboard" label="Inspect" color="#175CD3" onPress={onOpenInspectionsTab} />
        )}
        <QuickBtn icon="chatbubbles" label="Team Chat" color="#128C7E" onPress={onOpenChatTab} />
        <QuickBtn icon="person" label="Profile" color="#0E0E12" onPress={onGoToProfile} />
      </View>

      {/* Recent Inspections */}
      {showInspections && (
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Recent Inspections</Text>
            <TouchableOpacity onPress={onOpenInspectionsTab}>
              <Text style={[styles.seeAll, { color: primary }]}>See all</Text>
            </TouchableOpacity>
          </View>
          {recentInspections.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={{ color: colors.muted, fontSize: 12 }}>No inspections yet.</Text>
            </View>
          ) : (
            recentInspections.map((ins) => {
              const done = ins.status === 'submitted' || ins.status === 'reviewed';
              return (
                <TouchableOpacity
                  key={ins.id}
                  activeOpacity={0.85}
                  onPress={() => onSelectInspection(Number(ins.id))}
                  style={styles.itemCard}
                >
                  <View style={[styles.itemIcon, { backgroundColor: done ? '#ECFDF3' : '#FEF3C7' }]}>
                    <Ionicons
                      name={done ? 'checkmark-circle' : 'clipboard-outline'}
                      size={18}
                      color={done ? '#059669' : '#D97706'}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemTitle} numberOfLines={1}>
                      {ins.customer_name || ins.inspection_code}
                    </Text>
                    <Text style={styles.itemSub} numberOfLines={1}>
                      {[ins.brand_name, ins.model_name].filter(Boolean).join(' ') || 'Vehicle'}
                      {ins.reg_no ? ` · ${ins.reg_no}` : ''}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.itemPrice}>{formatINR(ins.estimated_price)}</Text>
                    <Text style={[styles.itemBadge, { color: done ? '#047857' : '#B45309' }]}>
                      {String(ins.status || 'draft').toUpperCase()}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </View>
      )}

      {/* Recent Leads */}
      {showLeads && (
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Recent Leads</Text>
            <TouchableOpacity onPress={onOpenLeadsTab}>
              <Text style={[styles.seeAll, { color: primary }]}>See all</Text>
            </TouchableOpacity>
          </View>
          {recentLeads.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={{ color: colors.muted, fontSize: 12 }}>No leads yet.</Text>
            </View>
          ) : (
            recentLeads.map((ld) => (
              <TouchableOpacity
                key={ld.id}
                activeOpacity={0.85}
                onPress={() => onSelectLead(Number(ld.id))}
                style={styles.itemCard}
              >
                <View style={[styles.itemIcon, { backgroundColor: `${primary}14` }]}>
                  <Ionicons name="person" size={17} color={primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle} numberOfLines={1}>
                    {ld.customer_name}
                  </Text>
                  <Text style={styles.itemSub} numberOfLines={1}>
                    {ld.lead_code} · {[ld.brand_name, ld.model_name].filter(Boolean).join(' ') || ld.city || '—'}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.itemPrice}>{formatINR(ld.expected_price)}</Text>
                  <Text style={[styles.itemBadge, { color: primary }]}>{ld.status_name || 'New'}</Text>
                </View>
              </TouchableOpacity>
            ))
          )}
        </View>
      )}

      {/* Recent Attendance History */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { marginBottom: 10 }]}>Recent Attendance</Text>
        {rows.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={{ color: colors.muted, fontSize: 12 }}>No attendance records yet.</Text>
          </View>
        ) : (
          rows.slice(0, 7).map((r) => (
            <View key={r.id} style={styles.itemCard}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>{r.work_date}</Text>
                <Text style={styles.itemSub}>
                  In: {r.check_in ? String(r.check_in).slice(0, 5) : '—'} · Out:{' '}
                  {r.check_out ? String(r.check_out).slice(0, 5) : '—'} · {r.work_mode || 'WFO'}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.itemPrice}>{r.hours_worked ? `${r.hours_worked}h` : '—'}</Text>
                <Text style={[styles.itemBadge, { color: '#047857' }]}>
                  {String(r.status || '').toUpperCase()}
                </Text>
              </View>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

function QuickBtn({
  icon,
  label,
  color,
  onPress,
}: {
  icon: any;
  label: string;
  color: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity activeOpacity={0.8} onPress={onPress} style={styles.quickBtn}>
      <View style={[styles.quickIcon, { backgroundColor: `${color}15` }]}>
        <Ionicons name={icon} size={18} color={color} />
      </View>
      <Text style={styles.quickLbl} numberOfLines={1}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  hero: {
    backgroundColor: colors.dark,
    borderRadius: 24,
    padding: 20,
    marginBottom: 14,
    ...cardShadow,
  },
  greeting: { fontSize: 22, fontWeight: '900', color: '#FFFFFF', letterSpacing: -0.4 },
  role: { fontSize: 12, color: '#A1A1AA', marginTop: 2, fontWeight: '600' },
  clockPill: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 11,
  },
  clockText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '700', fontVariant: ['tabular-nums'] },
  statusRow: { flexDirection: 'row', marginTop: 14 },
  statusPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 99 },
  statusText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  modeRow: { flexDirection: 'row', gap: 8, marginTop: 16 },
  modeChip: {
    flex: 1,
    height: 36,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeText: { color: '#E4E4E7', fontSize: 12, fontWeight: '600' },
  punchBtn: {
    marginTop: 12,
    height: 48,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  punchText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  warnBox: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FEF3C7',
    borderRadius: 14,
    padding: 12,
  },
  warnTitle: { fontSize: 12, fontWeight: '800', color: '#92400E' },
  warnSub: { fontSize: 11, color: '#B45309', marginTop: 2 },
  warnBtn: { backgroundColor: '#D97706', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10 },
  doneBanner: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(16,185,129,0.18)',
    borderRadius: 12,
    padding: 12,
  },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  statCard: {
    width: '48.4%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 15,
    ...cardShadow,
  },
  statIconBox: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  statVal: { fontSize: 24, fontWeight: '900', color: colors.text, letterSpacing: -0.5 },
  statLbl: { fontSize: 11.5, color: colors.muted, fontWeight: '600', marginTop: 2 },
  quickRow: { flexDirection: 'row', gap: 8, marginBottom: 18 },
  quickBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: 'center',
    gap: 6,
    ...cardShadow,
  },
  quickIcon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  quickLbl: { fontSize: 11, fontWeight: '700', color: colors.text },
  section: { marginBottom: 18 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sectionTitle: { fontSize: 15, fontWeight: '900', color: colors.text, letterSpacing: -0.2 },
  seeAll: { fontSize: 12, fontWeight: '700' },
  emptyCard: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 20, alignItems: 'center', ...cardShadow },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 13,
    marginBottom: 9,
    ...cardShadow,
  },
  itemIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  itemTitle: { fontSize: 13.5, fontWeight: '800', color: colors.text },
  itemSub: { fontSize: 11, color: colors.muted, marginTop: 2 },
  itemPrice: { fontSize: 12.5, fontWeight: '800', color: '#059669' },
  itemBadge: { fontSize: 9.5, fontWeight: '800', marginTop: 2 },
});
