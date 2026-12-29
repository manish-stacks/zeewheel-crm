import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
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
  onUnreadChange: (count: number) => void;
}

export default function NotificationsModal({ visible, primary, onClose, onUnreadChange }: Props) {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/notifications');
      const list = res.rows || [];
      setRows(list);
      onUnreadChange(Number(res.unread ?? list.filter((r: any) => !r.is_read).length));
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [onUnreadChange]);

  useEffect(() => {
    if (visible) load();
  }, [visible, load]);

  const markRead = async (id: number) => {
    try {
      await apiFetch('/api/notifications', { method: 'POST', body: JSON.stringify({ id }) });
      setRows((prev) => prev.map((r) => (Number(r.id) === id ? { ...r, is_read: 1 } : r)));
      onUnreadChange(rows.filter((r) => !r.is_read && Number(r.id) !== id).length);
    } catch {}
  };

  const markAllRead = async () => {
    try {
      await apiFetch('/api/notifications', { method: 'POST', body: JSON.stringify({ action: 'read_all' }) });
      setRows((prev) => prev.map((r) => ({ ...r, is_read: 1 })));
      onUnreadChange(0);
    } catch {}
  };

  return (
    <Modal visible={visible} transparent animationType="slide">
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <View style={styles.header}>
            <Text style={styles.title}>Notifications</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <TouchableOpacity onPress={markAllRead}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: primary }}>Mark all read</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <Ionicons name="close" size={18} color={colors.text} />
              </TouchableOpacity>
            </View>
          </View>

          {loading ? (
            <View style={styles.center}>
              <ActivityIndicator color={primary} />
            </View>
          ) : (
            <ScrollView style={{ maxHeight: 420 }}>
              {rows.length === 0 ? (
                <View style={styles.center}>
                  <Ionicons name="notifications-off-outline" size={32} color={colors.muted} />
                  <Text style={{ color: colors.muted, fontSize: 13, marginTop: 8 }}>You&apos;re all caught up!</Text>
                </View>
              ) : (
                rows.map((n) => {
                  const unread = !n.is_read;
                  return (
                    <TouchableOpacity
                      key={n.id}
                      onPress={() => unread && markRead(Number(n.id))}
                      style={[styles.row, unread && { backgroundColor: `${primary}0D` }]}
                    >
                      <View style={[styles.dot, { backgroundColor: unread ? primary : '#D4D4D8' }]} />
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.rowTitle, unread && { fontWeight: '800' }]}>
                          {n.title || n.type || 'Notification'}
                        </Text>
                        {n.message ? <Text style={styles.rowMsg}>{n.message}</Text> : null}
                        <Text style={styles.rowTime}>{n.created_at}</Text>
                      </View>
                    </TouchableOpacity>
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
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  title: { fontSize: 18, fontWeight: '800', color: colors.text },
  closeBtn: { width: 32, height: 32, borderRadius: 10, backgroundColor: '#F4F4F5', alignItems: 'center', justifyContent: 'center' },
  center: { alignItems: 'center', justifyContent: 'center', paddingVertical: 48 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 12, borderRadius: 14, marginBottom: 8, backgroundColor: '#FAFAFA', borderWidth: 1, borderColor: colors.border },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
  rowTitle: { fontSize: 13, fontWeight: '700', color: colors.text },
  rowMsg: { fontSize: 12, color: '#52525B', marginTop: 2 },
  rowTime: { fontSize: 10, color: colors.muted, marginTop: 4 },
});
