import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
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

interface Props {
  visible: boolean;
  primary: string;
  onClose: () => void;
}

const COLORS: Record<string, { bg: string; border: string; swatch: string }> = {
  yellow: { bg: '#FEF9C3', border: '#FDE047', swatch: '#FCD34D' },
  green: { bg: '#DCFCE7', border: '#86EFAC', swatch: '#4ADE80' },
  blue: { bg: '#E0F2FE', border: '#7DD3FC', swatch: '#38BDF8' },
  pink: { bg: '#FFE4E6', border: '#FDA4AF', swatch: '#FB7185' },
  purple: { bg: '#EDE9FE', border: '#C4B5FD', swatch: '#A78BFA' },
};

export default function StickyNotesModal({ visible, primary, onClose }: Props) {
  const [notes, setNotes] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [color, setColor] = useState('yellow');
  const [reminderAt, setReminderAt] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/notes');
      setNotes(res.rows || []);
    } catch {
      setNotes([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (visible) {
      setAdding(false);
      setEditing(null);
      load();
    }
  }, [visible, load]);

  const startNew = () => {
    setEditing(null);
    setTitle('');
    setContent('');
    setColor('yellow');
    setReminderAt('');
    setAdding(true);
  };

  const startEdit = (n: any) => {
    setEditing(n);
    setTitle(n.title || '');
    setContent(n.content || '');
    setColor(n.color || 'yellow');
    setReminderAt(n.reminder_at ? String(n.reminder_at).slice(0, 16) : '');
    setAdding(true);
  };

  const save = async () => {
    if (!title.trim() && !content.trim()) {
      Alert.alert('Required', 'Write a note or title.');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await apiFetch('/api/notes', {
          method: 'PUT',
          body: JSON.stringify({
            id: editing.id,
            title: title.trim(),
            content: content.trim(),
            color,
            reminder_at: reminderAt.trim() || null,
          }),
        });
      } else {
        await apiFetch('/api/notes', {
          method: 'POST',
          body: JSON.stringify({
            title: title.trim(),
            content: content.trim(),
            color,
            reminder_at: reminderAt.trim() || null,
          }),
        });
      }
      setAdding(false);
      setEditing(null);
      await load();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Could not save note.');
    } finally {
      setSaving(false);
    }
  };

  const toggleFlag = async (n: any, field: 'is_pinned' | 'is_done') => {
    try {
      await apiFetch('/api/notes', {
        method: 'PUT',
        body: JSON.stringify({ id: n.id, [field]: n[field] ? 0 : 1 }),
      });
      await load();
    } catch {}
  };

  const remove = async (id: number) => {
    try {
      await apiFetch(`/api/notes?id=${id}`, { method: 'DELETE' });
      await load();
    } catch {}
  };

  return (
    <Modal visible={visible} transparent animationType="slide">
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          {/* Header */}
          <View style={styles.header}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={styles.iconBadge}>
                <Ionicons name="document-text" size={18} color="#D97706" />
              </View>
              <Text style={styles.title}>{adding ? (editing ? 'Edit Note' : 'New Sticky Note') : 'Sticky Notes'}</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {!adding ? (
                <TouchableOpacity onPress={startNew} style={[styles.addChip, { backgroundColor: primary }]}>
                  <Ionicons name="add" size={15} color="#FFFFFF" />
                  <Text style={styles.addChipText}>New</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity onPress={adding ? () => setAdding(false) : onClose} style={styles.closeBtn}>
                <Ionicons name="close" size={18} color={colors.text} />
              </TouchableOpacity>
            </View>
          </View>

          {adding ? (
            <View>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="Title (e.g. Call customer at 4 PM)"
                placeholderTextColor="#A1A1AA"
                style={styles.input}
              />
              <TextInput
                value={content}
                onChangeText={setContent}
                placeholder="Write your note or reminder..."
                placeholderTextColor="#A1A1AA"
                multiline
                style={[styles.input, { height: 96, textAlignVertical: 'top', paddingTop: 10 }]}
              />
              <TextInput
                value={reminderAt}
                onChangeText={setReminderAt}
                placeholder="Reminder YYYY-MM-DD HH:MM (optional)"
                placeholderTextColor="#A1A1AA"
                style={styles.input}
              />
              <View style={styles.swatchRow}>
                {Object.entries(COLORS).map(([k, s]) => (
                  <TouchableOpacity
                    key={k}
                    onPress={() => setColor(k)}
                    style={[
                      styles.swatch,
                      { backgroundColor: s.swatch },
                      color === k && styles.swatchActive,
                    ]}
                  />
                ))}
              </View>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                <TouchableOpacity onPress={() => setAdding(false)} style={[styles.btn, { backgroundColor: '#F4F4F5' }]}>
                  <Text style={{ fontWeight: '700', color: colors.text }}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={save} disabled={saving} style={[styles.btn, { backgroundColor: primary }]}>
                  {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={{ fontWeight: '700', color: '#FFFFFF' }}>Save Note</Text>}
                </TouchableOpacity>
              </View>
            </View>
          ) : loading ? (
            <View style={styles.center}>
              <ActivityIndicator color={primary} />
            </View>
          ) : (
            <ScrollView style={{ maxHeight: 430 }}>
              {notes.length === 0 ? (
                <View style={styles.center}>
                  <Ionicons name="document-text-outline" size={34} color="#D97706" />
                  <Text style={{ color: colors.muted, fontSize: 13, marginTop: 8 }}>No sticky notes yet.</Text>
                </View>
              ) : (
                notes.map((n) => {
                  const st = COLORS[n.color] || COLORS.yellow;
                  return (
                    <View
                      key={n.id}
                      style={[
                        styles.noteCard,
                        { backgroundColor: st.bg, borderColor: st.border, opacity: n.is_done ? 0.6 : 1 },
                      ]}
                    >
                      <View style={styles.noteTop}>
                        <TouchableOpacity style={{ flex: 1 }} onPress={() => startEdit(n)}>
                          <Text style={[styles.noteTitle, n.is_done && styles.strike]}>
                            {n.title || 'Quick Note'}
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => toggleFlag(n, 'is_pinned')} style={{ padding: 4 }}>
                          <Ionicons
                            name={n.is_pinned ? 'pin' : 'pin-outline'}
                            size={15}
                            color={n.is_pinned ? colors.dark : '#71717A'}
                          />
                        </TouchableOpacity>
                      </View>
                      <TouchableOpacity onPress={() => startEdit(n)}>
                        <Text style={[styles.noteBody, n.is_done && styles.strike]}>{n.content}</Text>
                      </TouchableOpacity>
                      {n.reminder_at ? (
                        <View style={styles.remPill}>
                          <Ionicons name="alarm-outline" size={11} color="#B45309" />
                          <Text style={styles.remText}>{String(n.reminder_at).slice(0, 16)}</Text>
                        </View>
                      ) : null}
                      <View style={styles.noteFoot}>
                        <TouchableOpacity onPress={() => toggleFlag(n, 'is_done')} style={styles.footBtn}>
                          <Ionicons name="checkmark-circle-outline" size={15} color="#047857" />
                          <Text style={{ fontSize: 11, fontWeight: '700', color: '#047857' }}>
                            {n.is_done ? 'Reopen' : 'Done'}
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => remove(Number(n.id))} style={styles.footBtn}>
                          <Ionicons name="trash-outline" size={15} color={colors.danger} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })
              )}
            </ScrollView>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(9,9,11,0.6)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 18, paddingBottom: 28 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  iconBadge: { width: 32, height: 32, borderRadius: 10, backgroundColor: '#FEF3C7', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '800', color: colors.text },
  addChip: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 },
  addChipText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  closeBtn: { width: 32, height: 32, borderRadius: 10, backgroundColor: '#F4F4F5', alignItems: 'center', justifyContent: 'center' },
  center: { alignItems: 'center', justifyContent: 'center', paddingVertical: 48 },
  input: {
    marginBottom: 10,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    fontSize: 13,
    backgroundColor: '#FAFAFA',
    color: colors.text,
  },
  swatchRow: { flexDirection: 'row', gap: 12, marginTop: 4 },
  swatch: { width: 30, height: 30, borderRadius: 15 },
  swatchActive: { borderWidth: 2.5, borderColor: '#0E0E12' },
  btn: { flex: 1, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  noteCard: { borderRadius: 16, borderWidth: 1, padding: 13, marginBottom: 10 },
  noteTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  noteTitle: { fontSize: 14, fontWeight: '800', color: colors.text },
  noteBody: { fontSize: 12.5, color: '#3F3F46', marginTop: 4, lineHeight: 18 },
  strike: { textDecorationLine: 'line-through' },
  remPill: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.75)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
  },
  remText: { fontSize: 10.5, fontWeight: '700', color: '#B45309' },
  noteFoot: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.06)' },
  footBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
