import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch } from '../api';
import { colors } from '../theme';
import { BrandingInfo } from '../types';

interface Props {
  inspectionId: number;
  branding: BrandingInfo;
  onBack: () => void;
}

interface ChecklistPoint {
  id: number;
  point_num?: number | null;
  section: string;
  item: string;
  criteria?: string | null;
}

function calcGrade(passed: number): string {
  if (passed >= 90) return 'A';
  if (passed >= 75) return 'B';
  if (passed >= 55) return 'C';
  return 'D';
}

export default function InspectionDetailScreen({ inspectionId, branding, onBack }: Props) {
  const [data, setData] = useState<any>(null);
  const [checklist, setChecklist] = useState<ChecklistPoint[]>([]);
  const [statusMap, setStatusMap] = useState<Record<number, 'pass' | 'fail' | ''>>({});
  const [remarkMap, setRemarkMap] = useState<Record<number, string>>({});
  const [activeSection, setActiveSection] = useState<string>('ALL');

  const [estPrice, setEstPrice] = useState('');
  const [odometer, setOdometer] = useState('');
  const [regNo, setRegNo] = useState('');
  const [recommendation, setRecommendation] = useState('buy');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const primary = branding.theme_primary || colors.primary;

  const load = useCallback(async () => {
    try {
      const res = await apiFetch(`/api/inspections/${inspectionId}`);
      setData(res);
      const ins = res?.inspection || {};
      setEstPrice(ins.estimated_price ? String(ins.estimated_price) : '');
      setOdometer(ins.odometer || ins.lead_km_driven ? String(ins.odometer || ins.lead_km_driven) : '');
      setRegNo(ins.reg_no || ins.lead_reg_no || '');
      setRecommendation(ins.final_recommendation || 'buy');
      setNotes(ins.remarks || '');

      const chk: ChecklistPoint[] = Array.isArray(res?.checklist) ? res.checklist : [];
      setChecklist(chk);

      const sMap: Record<number, 'pass' | 'fail' | ''> = {};
      const rMap: Record<number, string> = {};
      for (const it of res?.items || []) {
        const cid = Number(it.checklist_id);
        if (!cid) continue;
        const st = String(it.item_status || '').toLowerCase();
        const rt = String(it.rating || '').toLowerCase();
        sMap[cid] =
          st === 'pass' || rt === 'good' || rt === 'ok'
            ? 'pass'
            : st === 'fail' || rt === 'poor' || rt === 'damaged' || rt === 'major'
              ? 'fail'
              : '';
        if (it.remarks) rMap[cid] = String(it.remarks);
      }
      setStatusMap(sMap);
      setRemarkMap(rMap);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Could not load inspection.');
    }
  }, [inspectionId]);

  useEffect(() => {
    load();
  }, [load]);

  const sections = useMemo(() => {
    const list: string[] = [];
    for (const c of checklist) {
      const s = c.section || 'General';
      if (!list.includes(s)) list.push(s);
    }
    return list;
  }, [checklist]);

  const filteredPoints = useMemo(() => {
    if (activeSection === 'ALL') return checklist;
    return checklist.filter((c) => (c.section || 'General') === activeSection);
  }, [checklist, activeSection]);

  const { passedCount, failedCount } = useMemo(() => {
    let p = 0;
    let f = 0;
    for (const v of Object.values(statusMap)) {
      if (v === 'pass') p++;
      else if (v === 'fail') f++;
    }
    return { passedCount: p, failedCount: f };
  }, [statusMap]);

  const grade = passedCount + failedCount > 0 ? calcGrade(passedCount) : '—';

  const markSectionAllPass = () => {
    setStatusMap((prev) => {
      const next = { ...prev };
      for (const c of filteredPoints) next[Number(c.id)] = 'pass';
      return next;
    });
  };

  const saveInspection = async (submit: boolean) => {
    setSaving(true);
    try {
      const items = checklist.map((c) => {
        const cid = Number(c.id);
        const st = statusMap[cid] || '';
        return {
          checklist_id: cid,
          section: String(c.section || 'General').slice(0, 20),
          item: String(c.item || `Check #${cid}`).slice(0, 80),
          item_status: st,
          rating: st === 'pass' ? 'good' : st === 'fail' ? 'poor' : 'na',
          remarks: remarkMap[cid] || null,
        };
      });

      const res = await apiFetch(`/api/inspections/${inspectionId}`, {
        method: 'PUT',
        body: JSON.stringify({
          reg_no: regNo.trim() || undefined,
          odometer: odometer ? Number(odometer) : undefined,
          estimated_price: estPrice ? Number(estPrice) : undefined,
          final_recommendation: recommendation,
          remarks: notes.trim(),
          overall_grade: grade !== '—' ? grade : undefined,
          items,
          submit,
        }),
      });

      Alert.alert(
        submit ? 'Inspection Submitted' : 'Draft Saved',
        `Score: ${res.passed_count}/100 Passed · ${res.failed_count}/100 Failed${res.overall_grade ? ` · Grade ${res.overall_grade}` : ''}`
      );
      if (submit) onBack();
      else await load();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Could not save inspection.');
    } finally {
      setSaving(false);
    }
  };

  if (!data?.inspection) {
    return (
      <View style={[styles.root, { alignItems: 'center', justifyContent: 'center' }]}>
        <ActivityIndicator size="large" color={primary} />
      </View>
    );
  }

  const ins = data.inspection;
  const vehicle = [ins.brand_name, ins.model_name, ins.variant_name, ins.lead_mfg_year].filter(Boolean).join(' ');

  return (
    <View style={styles.root}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color={colors.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.topCode}>{ins.inspection_code} · {String(ins.status || 'draft').toUpperCase()}</Text>
          <Text style={styles.topName} numberOfLines={1}>{ins.customer_name || 'Vehicle Inspection'}</Text>
        </View>
        {ins.mobile ? (
          <TouchableOpacity onPress={() => Linking.openURL(`tel:${ins.mobile}`)} style={styles.backBtn}>
            <Ionicons name="call" size={18} color={primary} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Live Score Strip */}
      <View style={styles.scoreStrip}>
        <View style={styles.scoreItem}>
          <Text style={[styles.scoreNum, { color: '#10B981' }]}>{passedCount}</Text>
          <Text style={styles.scoreLbl}>Pass</Text>
        </View>
        <View style={styles.scoreItem}>
          <Text style={[styles.scoreNum, { color: colors.danger }]}>{failedCount}</Text>
          <Text style={styles.scoreLbl}>Fail</Text>
        </View>
        <View style={styles.scoreItem}>
          <Text style={styles.scoreNum}>{passedCount + failedCount}/{checklist.length}</Text>
          <Text style={styles.scoreLbl}>Checked</Text>
        </View>
        <View style={styles.scoreItem}>
          <Text style={[styles.scoreNum, { color: '#F59E0B' }]}>{grade}</Text>
          <Text style={styles.scoreLbl}>Grade</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {/* Vehicle & Valuation Summary */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Vehicle &amp; Valuation</Text>
          {vehicle ? <Text style={styles.vehicleText}>{vehicle}</Text> : null}
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.fieldLbl}>Reg No</Text>
              <TextInput value={regNo} onChangeText={setRegNo} placeholder="DL01AB1234" style={styles.input} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.fieldLbl}>Odometer (KM)</Text>
              <TextInput value={odometer} onChangeText={setOdometer} keyboardType="numeric" placeholder="45000" style={styles.input} />
            </View>
          </View>
          <View style={{ marginTop: 10 }}>
            <Text style={styles.fieldLbl}>Estimated Valuation (₹)</Text>
            <TextInput value={estPrice} onChangeText={setEstPrice} keyboardType="numeric" placeholder="e.g. 450000" style={styles.input} />
          </View>

          <Text style={[styles.fieldLbl, { marginTop: 12 }]}>Final Recommendation</Text>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
            {[
              { k: 'buy', l: 'Buy', c: '#10B981' },
              { k: 'negotiate', l: 'Negotiate', c: '#F59E0B' },
              { k: 'reject', l: 'Reject', c: '#E11D48' },
            ].map((rec) => (
              <TouchableOpacity
                key={rec.k}
                onPress={() => setRecommendation(rec.k)}
                style={[styles.optBtn, recommendation === rec.k && { backgroundColor: rec.c, borderColor: rec.c }]}
              >
                <Text style={[styles.optText, recommendation === rec.k && { color: '#FFFFFF' }]}>{rec.l}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.fieldLbl, { marginTop: 12 }]}>Overall Summary / Remarks</Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            multiline
            placeholder="Overall vehicle condition notes..."
            style={[styles.input, { height: 68, textAlignVertical: 'top', paddingTop: 10 }]}
          />
        </View>

        {/* Section Filter Pills */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>100-Point Checklist ({filteredPoints.length})</Text>
          <TouchableOpacity onPress={markSectionAllPass}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: '#059669' }}>Mark Shown Pass</Text>
          </TouchableOpacity>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 12 }}>
          <TouchableOpacity
            onPress={() => setActiveSection('ALL')}
            style={[styles.secChip, activeSection === 'ALL' && { backgroundColor: primary, borderColor: primary }]}
          >
            <Text style={[styles.secChipText, activeSection === 'ALL' && { color: '#FFFFFF' }]}>All ({checklist.length})</Text>
          </TouchableOpacity>
          {sections.map((s) => (
            <TouchableOpacity
              key={s}
              onPress={() => setActiveSection(s)}
              style={[styles.secChip, activeSection === s && { backgroundColor: primary, borderColor: primary }]}
            >
              <Text style={[styles.secChipText, activeSection === s && { color: '#FFFFFF' }]}>{s}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Checklist Items */}
        {filteredPoints.map((pt, idx) => {
          const cid = Number(pt.id);
          const cur = statusMap[cid] || '';
          return (
            <View key={cid} style={styles.checkCard}>
              <Text style={styles.checkMeta}>
                #{pt.point_num ?? idx + 1} · {pt.section || 'General'}
              </Text>
              <Text style={styles.checkLabel}>{pt.item}</Text>
              {pt.criteria ? <Text style={styles.checkCriteria}>{pt.criteria}</Text> : null}
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                <TouchableOpacity
                  onPress={() => setStatusMap((p) => ({ ...p, [cid]: 'pass' }))}
                  style={[styles.optBtn, cur === 'pass' && { backgroundColor: '#10B981', borderColor: '#10B981' }]}
                >
                  <Text style={[styles.optText, cur === 'pass' && { color: '#FFFFFF' }]}>✓ Pass</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setStatusMap((p) => ({ ...p, [cid]: 'fail' }))}
                  style={[styles.optBtn, cur === 'fail' && { backgroundColor: '#E11D48', borderColor: '#E11D48' }]}
                >
                  <Text style={[styles.optText, cur === 'fail' && { color: '#FFFFFF' }]}>✗ Fail</Text>
                </TouchableOpacity>
              </View>
              {cur === 'fail' ? (
                <TextInput
                  value={remarkMap[cid] || ''}
                  onChangeText={(v) => setRemarkMap((p) => ({ ...p, [cid]: v }))}
                  placeholder="Describe issue / defect..."
                  style={[styles.input, { marginTop: 8, height: 38, fontSize: 12 }]}
                />
              ) : null}
            </View>
          );
        })}

        {/* Save Draft + Submit Buttons */}
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
          <TouchableOpacity
            onPress={() => saveInspection(false)}
            disabled={saving}
            style={[styles.submitBtn, { backgroundColor: '#18181B', flex: 0.9 }]}
          >
            <Text style={styles.submitText}>Save Draft</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => saveInspection(true)}
            disabled={saving}
            style={[styles.submitBtn, { backgroundColor: primary, flex: 1.3 }]}
          >
            {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.submitText}>Submit Inspection</Text>}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#F4F4F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topCode: { fontSize: 11, fontWeight: '700', color: colors.muted },
  topName: { fontSize: 15, fontWeight: '800', color: colors.text },
  scoreStrip: {
    flexDirection: 'row',
    backgroundColor: colors.dark,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  scoreItem: { flex: 1, alignItems: 'center' },
  scoreNum: { fontSize: 16, fontWeight: '800', color: '#FFFFFF' },
  scoreLbl: { fontSize: 10, fontWeight: '600', color: '#A1A1AA', marginTop: 1 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 15,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTitle: { fontSize: 14, fontWeight: '800', color: colors.text, marginBottom: 6 },
  vehicleText: { fontSize: 13, fontWeight: '600', color: '#3F3F46' },
  fieldLbl: { fontSize: 11, fontWeight: '700', color: colors.muted, marginBottom: 4 },
  input: {
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    fontSize: 13,
    backgroundColor: '#FAFAFA',
    color: colors.text,
  },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: colors.text },
  secChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#FFFFFF',
  },
  secChipText: { fontSize: 11, fontWeight: '700', color: '#52525B' },
  checkCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  checkMeta: { fontSize: 10, fontWeight: '700', color: colors.muted },
  checkLabel: { fontSize: 13, fontWeight: '700', color: colors.text, marginTop: 2 },
  checkCriteria: { fontSize: 11, color: colors.muted, marginTop: 2 },
  optBtn: {
    flex: 1,
    height: 34,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FAFAFA',
  },
  optText: { fontSize: 12, fontWeight: '700', color: colors.text },
  submitBtn: {
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});
