import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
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
import * as DocumentPicker from 'expo-document-picker';
import { apiFetch } from '../api';
import { colors, formatDuration, formatINR } from '../theme';
import { BrandingInfo, InspectorOption } from '../types';

interface Props {
  leadId: number;
  autoCall?: boolean;
  branding: BrandingInfo;
  onBack: () => void;
  onOpenInspection?: (inspectionId: number) => void;
}

export default function LeadDetailScreen({ leadId, autoCall, branding, onBack, onOpenInspection }: Props) {
  const [data, setData] = useState<any>(null);
  const [statuses, setStatuses] = useState<any[]>([]);
  const [inspectors, setInspectors] = useState<InspectorOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Call tracking state
  const [callModal, setCallModal] = useState(false);
  const callStartRef = useRef<number | null>(null);
  const autoCallFiredRef = useRef(false);
  const [callDuration, setCallDuration] = useState(0);
  const [callOutcome, setCallOutcome] = useState('connected');
  const [callNotes, setCallNotes] = useState('');
  const [autoCallId, setAutoCallId] = useState<number | null>(null);
  const [statusSearch, setStatusSearch] = useState('');
  const [statusModal, setStatusModal] = useState(false);
  const [recordingFile, setRecordingFile] = useState<any>(null);
  const [savingCall, setSavingCall] = useState(false);

  // Inspector assignment modal
  const [inspectorModal, setInspectorModal] = useState(false);
  const [assignBusy, setAssignBusy] = useState(false);

  // Quick note & follow-up modals
  const [noteText, setNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [followupModal, setFollowupModal] = useState(false);
  const [followupDue, setFollowupDue] = useState('');
  const [followupNotes, setFollowupNotes] = useState('');
  const [savingFollowup, setSavingFollowup] = useState(false);

  const primary = branding.theme_primary || colors.primary;
  const recordingEnabled = Boolean(branding.call_recording_enabled);

  const load = useCallback(async () => {
    try {
      const [res, lk] = await Promise.all([
        apiFetch(`/api/leads/${leadId}`),
        apiFetch('/api/lookup').catch(() => ({ statuses: [], inspectors: [] })),
      ]);
      setData(res);
      setStatuses(lk.statuses || []);
      setInspectors(lk.inspectors || []);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Could not load lead.');
    } finally {
      setLoading(false);
    }
  }, [leadId]);

  useEffect(() => {
    load();
  }, [load]);

  const startCall = useCallback((mobile: string) => {
    callStartRef.current = Date.now();
    Linking.openURL(`tel:${mobile}`);
  }, []);

  // Trigger dialer immediately if user tapped "Call" from Leads list
  useEffect(() => {
    if (autoCall && !autoCallFiredRef.current && data?.lead?.mobile) {
      autoCallFiredRef.current = true;
      startCall(data.lead.mobile);
    }
  }, [autoCall, data?.lead?.mobile, startCall]);

  // Automatically measure AND auto-save call duration when returning from the phone dialer
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && callStartRef.current) {
        const secs = Math.max(1, Math.round((Date.now() - callStartRef.current) / 1000));
        callStartRef.current = null;
        setCallDuration(secs);
        setCallOutcome('connected');
        setAutoCallId(null);
        setCallModal(true);

        // Auto-save immediately so Admin gets the duration even if user dismisses the modal!
        apiFetch('/api/calls/log', {
          method: 'POST',
          body: JSON.stringify({
            lead_id: leadId,
            direction: 'outgoing',
            outcome: 'connected',
            duration_sec: secs,
            notes: 'Auto-logged from mobile dialer',
          }),
        })
          .then((res) => {
            if (res?.call_id) setAutoCallId(Number(res.call_id));
            load();
          })
          .catch(() => {});
      }
    });
    return () => sub.remove();
  }, [leadId, load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const openWhatsApp = (mobile: string, name: string) => {
    const clean = (mobile || '').replace(/\D+/g, '');
    const num = clean.length === 10 ? `91${clean}` : clean;
    const text = encodeURIComponent(`Hello ${name}, regarding your vehicle enquiry.`);
    Linking.openURL(`https://wa.me/${num}?text=${text}`);
    apiFetch(`/api/leads/${leadId}/actions`, {
      method: 'POST',
      body: JSON.stringify({ action: 'whatsapp', message: `WhatsApp opened for ${name}` }),
    }).catch(() => {});
  };

  const pickRecording = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: 'audio/*' });
    if (!res.canceled && res.assets?.[0]) {
      setRecordingFile(res.assets[0]);
    }
  };

  const saveCallLog = async () => {
    setSavingCall(true);
    try {
      if (recordingFile && recordingEnabled) {
        const fd = new FormData();
        if (autoCallId) fd.append('call_id', String(autoCallId));
        fd.append('lead_id', String(leadId));
        fd.append('direction', 'outgoing');
        fd.append('outcome', callOutcome);
        fd.append('duration_sec', String(callDuration));
        fd.append('notes', callNotes);
        fd.append('recording', {
          uri: recordingFile.uri,
          name: recordingFile.name || `call-${leadId}.m4a`,
          type: recordingFile.mimeType || 'audio/mp4',
        } as any);
        await apiFetch('/api/calls/log', { method: 'POST', body: fd });
      } else {
        await apiFetch('/api/calls/log', {
          method: 'POST',
          body: JSON.stringify({
            call_id: autoCallId || undefined,
            lead_id: leadId,
            direction: 'outgoing',
            outcome: callOutcome,
            duration_sec: callDuration,
            notes: callNotes,
          }),
        });
      }
      setCallModal(false);
      setCallNotes('');
      setAutoCallId(null);
      setRecordingFile(null);
      Alert.alert('Call Logged', `Saved ${formatDuration(callDuration)} (${callOutcome.replace('_', ' ')})`);
      await load();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Could not log call.');
    } finally {
      setSavingCall(false);
    }
  };

  const assignInspector = async (inspectorId?: number) => {
    setAssignBusy(true);
    try {
      const res = await apiFetch(`/api/leads/${leadId}/actions`, {
        method: 'POST',
        body: JSON.stringify(
          inspectorId ? { action: 'assign_inspector', inspector_id: inspectorId } : { action: 'assign_inspector' }
        ),
      });
      setInspectorModal(false);
      Alert.alert('Assigned', `Sent to ${res.inspector_name} (${res.inspection_code})`);
      await load();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Could not assign inspector.');
    } finally {
      setAssignBusy(false);
    }
  };

  const updateStatus = async (statusId: number) => {
    try {
      await apiFetch(`/api/leads/${leadId}/actions`, {
        method: 'POST',
        body: JSON.stringify({ action: 'status', status_id: statusId }),
      });
      await load();
    } catch (err: any) {
      Alert.alert('Error', err.message);
    }
  };

  const addNote = async () => {
    if (!noteText.trim()) return;
    setSavingNote(true);
    try {
      await apiFetch(`/api/leads/${leadId}/actions`, {
        method: 'POST',
        body: JSON.stringify({ action: 'note', note: noteText.trim() }),
      });
      setNoteText('');
      await load();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Could not add note.');
    } finally {
      setSavingNote(false);
    }
  };

  const addFollowup = async () => {
    if (!followupDue.trim()) {
      Alert.alert('Required', 'Please enter due date/time (e.g. 2026-12-30 11:00).');
      return;
    }
    setSavingFollowup(true);
    try {
      await apiFetch(`/api/leads/${leadId}/actions`, {
        method: 'POST',
        body: JSON.stringify({ action: 'followup', due_at: followupDue.trim(), notes: followupNotes.trim() }),
      });
      setFollowupModal(false);
      setFollowupDue('');
      setFollowupNotes('');
      await load();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Could not schedule follow-up.');
    } finally {
      setSavingFollowup(false);
    }
  };

  const completeFollowup = async (fid: number) => {
    try {
      await apiFetch(`/api/leads/${leadId}/actions`, {
        method: 'POST',
        body: JSON.stringify({ action: 'complete_followup', followup_id: fid, outcome: 'Done via mobile' }),
      });
      await load();
    } catch (err: any) {
      Alert.alert('Error', err.message);
    }
  };

  if (loading || !data?.lead) {
    return (
      <View style={[styles.root, { alignItems: 'center', justifyContent: 'center' }]}>
        <ActivityIndicator size="large" color={primary} />
      </View>
    );
  }

  const l = data.lead;
  const calls: any[] = data.calls || [];
  const followups: any[] = data.followups || [];
  const inspections: any[] = data.inspections || [];
  const activities: any[] = data.activities || [];
  const vehicle = [l.brand_name, l.model_name, l.variant_name, l.mfg_year].filter(Boolean).join(' ');
  const totalCallSec = calls.reduce((acc, c) => acc + Number(c.duration_sec || 0), 0);

  return (
    <View style={styles.root}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color={colors.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.topCode}>{l.lead_code} · {l.source_name || 'Direct'}</Text>
          <Text style={styles.topName} numberOfLines={1}>{l.customer_name}</Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: `${l.status_color || primary}18` }]}>
          <Text style={[styles.statusText, { color: l.status_color || primary }]}>{l.status_name}</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Hero Card */}
        <View style={styles.hero}>
          <Text style={styles.heroTitle}>{l.customer_name}</Text>
          {vehicle ? <Text style={styles.heroSub}>{vehicle}{l.reg_no ? ` · ${l.reg_no}` : ''}</Text> : null}
          <Text style={styles.heroMeta}>
            Expected: {formatINR(l.expected_price)}  ·  {l.city || l.area || '—'}
          </Text>
          <Text style={styles.heroMeta}>
            Total Calls: {calls.length} ({formatDuration(totalCallSec)})  ·  Assigned: {l.assignee_name || 'Unassigned'}
          </Text>

          <View style={styles.heroActions}>
            <TouchableOpacity onPress={() => startCall(l.mobile)} style={[styles.actBtn, { backgroundColor: primary }]}>
              <Ionicons name="call" size={16} color="#FFFFFF" />
              <Text style={styles.actText}>Call &amp; Track</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => openWhatsApp(l.whatsapp || l.mobile, l.customer_name)}
              style={[styles.actBtn, { backgroundColor: '#10B981' }]}
            >
              <Ionicons name="logo-whatsapp" size={16} color="#FFFFFF" />
              <Text style={styles.actText}>WhatsApp</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity onPress={() => setInspectorModal(true)} disabled={assignBusy} style={styles.inspBtn}>
            <Ionicons name="clipboard-outline" size={16} color="#FFFFFF" />
            <Text style={styles.actText}>{assignBusy ? 'Assigning…' : 'Assign to Inspector'}</Text>
          </TouchableOpacity>
        </View>

        {/* Sleek Searchable Status Picker Button */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Lead Status</Text>
          <TouchableOpacity
            activeOpacity={0.82}
            onPress={() => { setStatusSearch(''); setStatusModal(true); }}
            style={styles.statusPickerBtn}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: l.status_color || primary }} />
              <Text style={styles.statusPickerText} numberOfLines={1}>{l.status_name || 'Select status'}</Text>
            </View>
            <Ionicons name="chevron-down" size={18} color={colors.muted} />
          </TouchableOpacity>
        </View>

        {/* Customer & Vehicle Details (Same as Web Panel) */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Customer &amp; Vehicle Details</Text>
          <View style={styles.infoGrid}>
            <InfoRow label="Mobile" value={l.mobile} />
            <InfoRow label="Alt Mobile" value={l.alt_mobile} />
            <InfoRow label="Email" value={l.email} />
            <InfoRow label="City / Area" value={[l.city, l.area].filter(Boolean).join(', ')} />
            <InfoRow label="Fuel / Trans." value={[l.fuel_name, l.transmission_name].filter(Boolean).join(' · ')} />
            <InfoRow label="KM Driven" value={l.km_driven ? `${Number(l.km_driven).toLocaleString('en-IN')} km` : null} />
            <InfoRow label="RC / Insurance" value={[l.rc_available, l.insurance_status].filter(Boolean).join(' · ')} />
            <InfoRow label="Location" value={l.vehicle_location} />
          </View>
          {l.customer_remarks ? (
            <View style={styles.remarkBox}>
              <Text style={styles.remarkLabel}>Customer Remarks</Text>
              <Text style={styles.remarkText}>{l.customer_remarks}</Text>
            </View>
          ) : null}
        </View>

        {/* Linked Inspections */}
        {inspections.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Inspections ({inspections.length})</Text>
            {inspections.map((ins) => (
              <TouchableOpacity
                key={ins.id}
                onPress={() => onOpenInspection?.(Number(ins.id))}
                style={styles.itemRow}
              >
                <Ionicons name="clipboard-outline" size={16} color={primary} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle}>
                    {ins.inspection_code} · {String(ins.status || '').toUpperCase()}
                  </Text>
                  <Text style={styles.itemSub}>
                    Inspector: {ins.inspector_name || '—'} · Est: {formatINR(ins.estimated_price)}
                  </Text>
                </View>
                {onOpenInspection ? <Ionicons name="chevron-forward" size={16} color={colors.muted} /> : null}
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Follow-ups */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={[styles.cardTitle, { marginBottom: 0 }]}>Follow-ups ({followups.length})</Text>
            <TouchableOpacity onPress={() => setFollowupModal(true)}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: primary }}>+ Schedule</Text>
            </TouchableOpacity>
          </View>
          {followups.length === 0 ? (
            <Text style={styles.mutedText}>No follow-ups scheduled.</Text>
          ) : (
            followups.slice(0, 6).map((f) => (
              <View key={f.id} style={styles.itemRow}>
                <Ionicons
                  name={f.status === 'done' ? 'checkmark-circle' : 'calendar-outline'}
                  size={16}
                  color={f.status === 'done' ? '#10B981' : primary}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle}>{f.due_at}</Text>
                  <Text style={styles.itemSub}>{f.notes || '—'}</Text>
                </View>
                {f.status !== 'done' && (
                  <TouchableOpacity onPress={() => completeFollowup(Number(f.id))} style={styles.doneBtn}>
                    <Text style={styles.doneBtnText}>Done</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))
          )}
        </View>

        {/* Call History */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={[styles.cardTitle, { marginBottom: 0 }]}>Call History ({calls.length})</Text>
            <TouchableOpacity onPress={() => { setCallDuration(0); setCallModal(true); }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: primary }}>+ Log Call</Text>
            </TouchableOpacity>
          </View>
          {calls.length === 0 ? (
            <Text style={styles.mutedText}>No calls recorded yet.</Text>
          ) : (
            calls.slice(0, 10).map((c) => (
              <View key={c.id} style={styles.itemRow}>
                <Ionicons
                  name={c.direction === 'incoming' ? 'call-outline' : 'arrow-up-circle-outline'}
                  size={16}
                  color={c.direction === 'incoming' ? '#0369A1' : primary}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle}>
                    {c.direction === 'incoming' ? 'Incoming' : 'Outgoing'} · {String(c.outcome || '').replace('_', ' ')} ·{' '}
                    {formatDuration(Number(c.duration_sec || 0))}
                  </Text>
                  <Text style={styles.itemSub}>
                    {c.user_name || 'System'} · {c.notes || '—'}
                    {c.recording_url ? '  • Recorded' : ''}
                  </Text>
                </View>
              </View>
            ))
          )}
        </View>

        {/* Add Note */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Add Quick Note</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput
              value={noteText}
              onChangeText={setNoteText}
              placeholder="Write a note for timeline..."
              placeholderTextColor="#A1A1AA"
              style={[styles.modalInput, { flex: 1, marginTop: 0 }]}
            />
            <TouchableOpacity
              onPress={addNote}
              disabled={savingNote || !noteText.trim()}
              style={[styles.addBtn, { backgroundColor: primary, opacity: noteText.trim() ? 1 : 0.5 }]}
            >
              {savingNote ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Ionicons name="send" size={16} color="#FFFFFF" />}
            </TouchableOpacity>
          </View>
        </View>

        {/* Timeline */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Timeline ({activities.length})</Text>
          {activities.slice(0, 15).map((a) => (
            <View key={a.id} style={styles.itemRow}>
              <Ionicons name="time-outline" size={15} color={colors.muted} />
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>{a.title}</Text>
                {a.description ? <Text style={styles.itemSub}>{a.description}</Text> : null}
                <Text style={styles.itemSub}>{a.user_name || 'System'} · {a.created_at}</Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>

      {/* Call Log & Recording Modal */}
      <Modal visible={callModal} transparent animationType="slide">
        <Pressable style={styles.backdrop} onPress={() => setCallModal(false)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.modalTitle}>
              {autoCallId ? `✓ Call Auto-Saved (${formatDuration(callDuration)})` : `Log Call (${formatDuration(callDuration)})`}
            </Text>
            <Text style={styles.modalSub}>
              {autoCallId
                ? 'Duration already saved for Admin. Add notes, outcome or recording (optional).'
                : 'Save call duration and outcome for admin tracking.'}
            </Text>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
              {['connected', 'not_answered', 'busy', 'call_back'].map((o) => (
                <TouchableOpacity
                  key={o}
                  onPress={() => setCallOutcome(o)}
                  style={[styles.chip, callOutcome === o && { backgroundColor: primary, borderColor: primary }]}
                >
                  <Text style={[styles.chipText, callOutcome === o && { color: '#FFFFFF' }]}>
                    {o.replace('_', ' ')}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TextInput
              value={String(callDuration)}
              onChangeText={(v) => setCallDuration(Number(v.replace(/\D+/g, '') || 0))}
              keyboardType="numeric"
              placeholder="Duration in seconds"
              style={styles.modalInput}
            />
            <TextInput
              value={callNotes}
              onChangeText={setCallNotes}
              placeholder="What did the customer say?"
              multiline
              style={[styles.modalInput, { height: 74, textAlignVertical: 'top', paddingTop: 10 }]}
            />

            {recordingEnabled ? (
              <TouchableOpacity onPress={pickRecording} style={styles.recBtn}>
                <Ionicons name="mic-outline" size={16} color={primary} />
                <Text style={{ fontSize: 12, fontWeight: '700', color: primary }} numberOfLines={1}>
                  {recordingFile ? `Attached: ${recordingFile.name}` : 'Attach Call Recording (Admin Enabled)'}
                </Text>
              </TouchableOpacity>
            ) : (
              <Text style={styles.recHint}>Call recording upload is off (enable in Admin Settings).</Text>
            )}

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <TouchableOpacity onPress={() => setCallModal(false)} style={[styles.modalBtn, { backgroundColor: '#F4F4F5' }]}>
                <Text style={{ color: colors.text, fontWeight: '600' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={saveCallLog} disabled={savingCall} style={[styles.modalBtn, { backgroundColor: primary }]}>
                {savingCall ? <ActivityIndicator color="#FFFFFF" /> : <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Save Call</Text>}
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Searchable Lead Status Modal */}
      <Modal visible={statusModal} transparent animationType="slide">
        <Pressable style={styles.backdrop} onPress={() => setStatusModal(false)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.modalTitle}>Update Lead Status</Text>
            <Text style={styles.modalSub}>Search &amp; tap any status to update instantly.</Text>
            <View style={styles.statusSearchWrap}>
              <Ionicons name="search" size={16} color={colors.muted} />
              <TextInput
                value={statusSearch}
                onChangeText={setStatusSearch}
                placeholder="Search status..."
                placeholderTextColor="#A1A1AA"
                autoFocus
                style={{ flex: 1, fontSize: 14, color: colors.text }}
              />
              {statusSearch ? (
                <TouchableOpacity onPress={() => setStatusSearch('')}>
                  <Ionicons name="close-circle" size={17} color={colors.muted} />
                </TouchableOpacity>
              ) : null}
            </View>
            <ScrollView style={{ maxHeight: 300, marginTop: 10 }}>
              {statuses
                .filter((s) =>
                  !statusSearch.trim() ||
                  String(s.name || '').toLowerCase().includes(statusSearch.trim().toLowerCase())
                )
                .map((s) => {
                  const active = Number(l.status_id) === Number(s.id);
                  return (
                    <TouchableOpacity
                      key={s.id}
                      onPress={() => {
                        setStatusModal(false);
                        updateStatus(Number(s.id));
                      }}
                      style={[
                        styles.statusRow,
                        active && { backgroundColor: `${primary}12`, borderColor: primary },
                      ]}
                    >
                      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: s.color || primary }} />
                      <Text style={[styles.statusRowText, active && { color: primary, fontWeight: '800' }]}>
                        {s.name}
                      </Text>
                      {active ? <Ionicons name="checkmark-circle" size={18} color={primary} /> : null}
                    </TouchableOpacity>
                  );
                })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Inspector Picker Modal */}
      <Modal visible={inspectorModal} transparent animationType="slide">
        <Pressable style={styles.backdrop} onPress={() => setInspectorModal(false)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.modalTitle}>Assign to Inspector</Text>
            <Text style={styles.modalSub}>Choose Auto-Assign or select an Inspection Executive.</Text>

            <TouchableOpacity
              onPress={() => assignInspector(undefined)}
              disabled={assignBusy}
              style={[styles.inspOption, { backgroundColor: `${primary}14`, borderColor: primary, marginTop: 12 }]}
            >
              <Ionicons name="flash" size={16} color={primary} />
              <Text style={{ fontWeight: '700', color: primary, flex: 1 }}>Auto-Assign Available Inspector</Text>
            </TouchableOpacity>

            <ScrollView style={{ maxHeight: 240, marginTop: 8 }}>
              {inspectors.map((ins) => (
                <TouchableOpacity
                  key={ins.id}
                  onPress={() => assignInspector(Number(ins.id))}
                  disabled={assignBusy}
                  style={styles.inspOption}
                >
                  <Ionicons name="person-outline" size={16} color={colors.text} />
                  <Text style={{ fontWeight: '600', color: colors.text, flex: 1 }}>{ins.name}</Text>
                  <Ionicons name="chevron-forward" size={15} color={colors.muted} />
                </TouchableOpacity>
              ))}
            </ScrollView>

            <TouchableOpacity onPress={() => setInspectorModal(false)} style={[styles.modalBtn, { backgroundColor: '#F4F4F5', marginTop: 12, flex: 0 }]}>
              <Text style={{ color: colors.text, fontWeight: '600' }}>Close</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Schedule Follow-up Modal */}
      <Modal visible={followupModal} transparent animationType="slide">
        <Pressable style={styles.backdrop} onPress={() => setFollowupModal(false)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.modalTitle}>Schedule Follow-up</Text>
            <Text style={styles.modalSub}>Format: YYYY-MM-DD HH:MM (e.g. 2026-12-30 14:30)</Text>
            <TextInput
              value={followupDue}
              onChangeText={setFollowupDue}
              placeholder="2026-12-30 14:30"
              style={styles.modalInput}
            />
            <TextInput
              value={followupNotes}
              onChangeText={setFollowupNotes}
              placeholder="Follow-up purpose / notes"
              multiline
              style={[styles.modalInput, { height: 70, textAlignVertical: 'top', paddingTop: 10 }]}
            />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <TouchableOpacity onPress={() => setFollowupModal(false)} style={[styles.modalBtn, { backgroundColor: '#F4F4F5' }]}>
                <Text style={{ color: colors.text, fontWeight: '600' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={addFollowup} disabled={savingFollowup} style={[styles.modalBtn, { backgroundColor: primary }]}>
                {savingFollowup ? <ActivityIndicator color="#FFFFFF" /> : <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Save</Text>}
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <View style={styles.infoCell}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoVal}>{value}</Text>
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
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  statusText: { fontSize: 11, fontWeight: '700' },
  hero: { backgroundColor: colors.dark, borderRadius: 22, padding: 18, marginBottom: 14 },
  heroTitle: { fontSize: 20, fontWeight: '800', color: '#FFFFFF' },
  heroSub: { fontSize: 13, color: '#E4E4E7', marginTop: 4, fontWeight: '600' },
  heroMeta: { fontSize: 11, color: '#A1A1AA', marginTop: 4 },
  heroActions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  actBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  inspBtn: {
    marginTop: 10,
    height: 42,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.14)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  actText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardTitle: { fontSize: 14, fontWeight: '800', color: colors.text, marginBottom: 10 },
  statusPickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 46,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#FAFAFA',
    paddingHorizontal: 14,
  },
  statusPickerText: { fontSize: 14, fontWeight: '700', color: colors.text },
  statusSearchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#FAFAFA',
    paddingHorizontal: 12,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#FFFFFF',
    marginBottom: 7,
  },
  statusRowText: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.text },
  mutedText: { color: colors.muted, fontSize: 12 },
  infoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  infoCell: { width: '47%' },
  infoLabel: { fontSize: 10, fontWeight: '700', color: colors.muted, textTransform: 'uppercase' },
  infoVal: { fontSize: 12, fontWeight: '600', color: colors.text, marginTop: 2 },
  remarkBox: {
    marginTop: 12,
    backgroundColor: '#FAFAFA',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  remarkLabel: { fontSize: 10, fontWeight: '700', color: colors.muted },
  remarkText: { fontSize: 12, color: colors.text, marginTop: 3 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#FAFAFA',
  },
  chipText: { fontSize: 12, fontWeight: '600', color: colors.text, textTransform: 'capitalize' },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#F4F4F5',
  },
  itemTitle: { fontSize: 13, fontWeight: '700', color: colors.text },
  itemSub: { fontSize: 11, color: colors.muted, marginTop: 2 },
  doneBtn: { backgroundColor: colors.emeraldBg, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  doneBtnText: { fontSize: 11, fontWeight: '700', color: '#047857' },
  addBtn: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  backdrop: { flex: 1, backgroundColor: 'rgba(9,9,11,0.65)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
  modalSub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  modalInput: {
    marginTop: 12,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    fontSize: 13,
    color: colors.text,
    backgroundColor: '#FAFAFA',
  },
  recBtn: {
    marginTop: 12,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
  },
  recHint: { marginTop: 10, fontSize: 11, color: colors.muted, textAlign: 'center' },
  inspOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 8,
    backgroundColor: '#FAFAFA',
  },
  modalBtn: { flex: 1, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
