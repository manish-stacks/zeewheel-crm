import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { apiFetch, getBaseUrl } from '../api';
import { colors } from '../theme';
import { BrandingInfo, UserInfo } from '../types';

interface Props {
  user: UserInfo;
  branding: BrandingInfo;
  onUnreadChange?: (count: number) => void;
}

const QUICK_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
const SENDER_COLORS = ['#0F766E', '#B45309', '#6D28D9', '#0369A1', '#BE123C', '#15803D'];

function senderColor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % SENDER_COLORS.length;
  return SENDER_COLORS[Math.abs(h)];
}

function formatDayLabel(dateStr?: string | null): string {
  if (!dateStr) return '';
  const d = String(dateStr).slice(0, 10);
  const today = new Date().toISOString().slice(0, 10);
  const yest = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  if (d === today) return 'Today';
  if (d === yest) return 'Yesterday';
  return d;
}

export default function ChatScreen({ user, branding, onUnreadChange }: Props) {
  const [groups, setGroups] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<number | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [pinnedMessages, setPinnedMessages] = useState<any[]>([]);
  const [typingUsers, setTypingUsers] = useState<any[]>([]);
  const [baseUrl, setBaseUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // List search & in-chat search
  const [listSearch, setListSearch] = useState('');
  const [msgSearchOpen, setMsgSearchOpen] = useState(false);
  const [msgSearch, setMsgSearch] = useState('');

  // Composer state
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [replyTo, setReplyTo] = useState<any>(null);
  const [editingMsg, setEditingMsg] = useState<any>(null);

  // Action sheet & forward modal
  const [actionMsg, setActionMsg] = useState<any>(null);
  const [forwardMsg, setForwardMsg] = useState<any>(null);
  const [forwardTargets, setForwardTargets] = useState<number[]>([]);
  const [forwarding, setForwarding] = useState(false);

  // New chat / group modal
  const [newModal, setNewModal] = useState(false);
  const [newType, setNewType] = useState<'DIRECT' | 'GROUP'>('DIRECT');
  const [groupName, setGroupName] = useState('');
  const [selectedUserIds, setSelectedUserIds] = useState<number[]>([]);
  const [creating, setCreating] = useState(false);

  const listRef = useRef<FlatList<any>>(null);
  const primary = branding.theme_primary || colors.primary;

  useEffect(() => {
    getBaseUrl().then(setBaseUrl);
  }, []);

  const load = useCallback(
    async (gid?: number | null) => {
      try {
        const target = gid !== undefined ? gid : activeGroupId;
        const qs = target ? `?group_id=${target}` : '';
        const res = await apiFetch(`/api/chat${qs}`);
        const gList = res.groups || [];
        setGroups(gList);
        setUsers(res.users || []);
        const totalUnread = gList.reduce((acc: number, g: any) => acc + Number(g.unread_count || 0), 0);
        onUnreadChange?.(totalUnread);

        if (target) {
          setMessages(res.messages || []);
          setPinnedMessages(res.pinnedMessages || []);
          setTypingUsers(res.typingUsers || []);
        }
      } catch {
        // silent poll failure
      } finally {
        setLoading(false);
      }
    },
    [activeGroupId, onUnreadChange]
  );

  useEffect(() => {
    load(activeGroupId);
  }, [activeGroupId, load]);

  // Smooth polling while chat screen is mounted
  useEffect(() => {
    const id = setInterval(() => {
      load(activeGroupId);
    }, 4000);
    return () => clearInterval(id);
  }, [activeGroupId, load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load(activeGroupId);
    setRefreshing(false);
  };

  const sendOrEdit = async () => {
    const body = text.trim();
    if (!body || !activeGroupId) return;
    setSending(true);
    setText('');

    if (editingMsg) {
      const target = editingMsg;
      setEditingMsg(null);
      try {
        await apiFetch('/api/chat', {
          method: 'POST',
          body: JSON.stringify({ action: 'edit', message_id: target.id, body }),
        });
        await load(activeGroupId);
      } catch (err: any) {
        Alert.alert('Edit failed', err.message || 'Could not edit message.');
      } finally {
        setSending(false);
      }
      return;
    }

    const rp = replyTo;
    setReplyTo(null);
    try {
      await apiFetch('/api/chat', {
        method: 'POST',
        body: JSON.stringify({
          action: 'send',
          group_id: activeGroupId,
          body,
          reply_to_id: rp?.id || undefined,
        }),
      });
      await load(activeGroupId);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    } catch (err: any) {
      setText(body);
      Alert.alert('Error', err.message || 'Could not send message.');
    } finally {
      setSending(false);
    }
  };

  const pickAndSendAttachment = async () => {
    if (!activeGroupId) return;
    try {
      const pick = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
      if (pick.canceled || !pick.assets?.[0]) return;
      const asset = pick.assets[0];
      setUploading(true);
      const fd = new FormData();
      fd.append('file', {
        uri: asset.uri,
        name: asset.name || 'attachment',
        type: asset.mimeType || 'application/octet-stream',
      } as any);
      const up = await apiFetch('/api/chat/upload', { method: 'POST', body: fd });
      await apiFetch('/api/chat', {
        method: 'POST',
        body: JSON.stringify({
          action: 'send',
          group_id: activeGroupId,
          body: text.trim() || asset.name || 'Attachment',
          attachment_url: up.url,
          attachment_name: up.name || asset.name,
          attachment_type: up.type || asset.mimeType,
          reply_to_id: replyTo?.id || undefined,
        }),
      });
      setText('');
      setReplyTo(null);
      await load(activeGroupId);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    } catch (err: any) {
      Alert.alert('Upload failed', err.message || 'Could not send attachment.');
    } finally {
      setUploading(false);
    }
  };

  const reactToMsg = async (mid: number, emoji: string) => {
    setActionMsg(null);
    try {
      await apiFetch('/api/chat', {
        method: 'POST',
        body: JSON.stringify({ action: 'react', message_id: mid, emoji }),
      });
      await load(activeGroupId);
    } catch {}
  };

  const pinMsg = async (mid: number) => {
    setActionMsg(null);
    try {
      await apiFetch('/api/chat', {
        method: 'POST',
        body: JSON.stringify({ action: 'pin', message_id: mid }),
      });
      await load(activeGroupId);
    } catch {}
  };

  const deleteMsg = async (mid: number, scope: 'me' | 'everyone') => {
    setActionMsg(null);
    try {
      await apiFetch('/api/chat', {
        method: 'POST',
        body: JSON.stringify({ action: 'delete_message', message_id: mid, scope }),
      });
      await load(activeGroupId);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Could not delete message.');
    }
  };

  const submitForward = async () => {
    if (!forwardMsg || forwardTargets.length === 0) return;
    setForwarding(true);
    try {
      await apiFetch('/api/chat', {
        method: 'POST',
        body: JSON.stringify({
          action: 'forward',
          message_id: forwardMsg.id,
          group_ids: forwardTargets,
        }),
      });
      Alert.alert('Forwarded', `Message forwarded to ${forwardTargets.length} chat(s).`);
      setForwardMsg(null);
      setForwardTargets([]);
      await load(activeGroupId);
    } catch (err: any) {
      Alert.alert('Forward failed', err.message || 'Could not forward message.');
    } finally {
      setForwarding(false);
    }
  };

  const createChat = async () => {
    if (newType === 'DIRECT' && selectedUserIds.length !== 1) {
      Alert.alert('Select employee', 'Choose 1 team member for a direct message.');
      return;
    }
    if (newType === 'GROUP' && !groupName.trim()) {
      Alert.alert('Group name required', 'Please enter a name for the group.');
      return;
    }
    setCreating(true);
    try {
      const res = await apiFetch('/api/chat', {
        method: 'POST',
        body: JSON.stringify({
          action: 'create_group',
          type: newType,
          name: newType === 'GROUP' ? groupName.trim() : undefined,
          member_ids: selectedUserIds,
        }),
      });
      setNewModal(false);
      setGroupName('');
      setSelectedUserIds([]);
      setActiveGroupId(Number(res.group_id));
      await load(Number(res.group_id));
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Could not create chat.');
    } finally {
      setCreating(false);
    }
  };

  const toggleUser = (uid: number) => {
    if (newType === 'DIRECT') setSelectedUserIds([uid]);
    else setSelectedUserIds((prev) => (prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid]));
  };

  const activeGroup = groups.find((g) => Number(g.id) === Number(activeGroupId));

  const visibleMessages = useMemo(() => {
    const q = msgSearch.trim().toLowerCase();
    const list = q
      ? messages.filter(
          (m) =>
            String(m.body || '').toLowerCase().includes(q) ||
            String(m.sender_name || '').toLowerCase().includes(q)
        )
      : messages;
    return list;
  }, [messages, msgSearch]);

  const filteredGroups = useMemo(() => {
    const q = listSearch.trim().toLowerCase();
    if (!q) return groups;
    return groups.filter(
      (g) =>
        String(g.display_name || '').toLowerCase().includes(q) ||
        String(g.last_message || '').toLowerCase().includes(q)
    );
  }, [groups, listSearch]);

  // ---------- THREAD VIEW (WHATSAPP STYLE) ----------
  if (activeGroupId) {
    const latestPinned = pinnedMessages[pinnedMessages.length - 1];

    return (
      <KeyboardAvoidingView
        style={[styles.root, { backgroundColor: '#EFEAE2', paddingBottom: 78 }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 92 : 0}
      >
        {/* Thread Header */}
        <View style={styles.threadHeader}>
          <TouchableOpacity
            onPress={() => {
              setActiveGroupId(null);
              setReplyTo(null);
              setEditingMsg(null);
              setMsgSearchOpen(false);
              setMsgSearch('');
            }}
            style={styles.iconBtn}
          >
            <Ionicons name="arrow-back" size={20} color={colors.text} />
          </TouchableOpacity>
          <View style={[styles.avatarSm, { backgroundColor: activeGroup?.type === 'DIRECT' ? `${primary}18` : '#128C7E' }]}>
            {activeGroup?.type === 'DIRECT' ? (
              <Text style={[styles.avatarSmText, { color: primary }]}>
                {(activeGroup?.display_name || 'C').slice(0, 1).toUpperCase()}
              </Text>
            ) : (
              <Ionicons name="people" size={18} color="#FFFFFF" />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.threadTitle} numberOfLines={1}>
              {activeGroup?.display_name || 'Team Chat'}
            </Text>
            <Text style={styles.threadSub} numberOfLines={1}>
              {typingUsers.length > 0
                ? `${typingUsers[0].name} is typing…`
                : activeGroup?.type === 'DIRECT'
                  ? 'Direct message'
                  : `${activeGroup?.member_count || 1} members`}
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => {
              setMsgSearchOpen((v) => !v);
              setMsgSearch('');
            }}
            style={styles.iconBtn}
          >
            <Ionicons name={msgSearchOpen ? 'close' : 'search'} size={18} color={colors.text} />
          </TouchableOpacity>
        </View>

        {/* In-chat Search Bar */}
        {msgSearchOpen ? (
          <View style={styles.inChatSearch}>
            <Ionicons name="search" size={16} color={colors.muted} />
            <TextInput
              value={msgSearch}
              onChangeText={setMsgSearch}
              placeholder="Search messages in this chat..."
              placeholderTextColor="#A1A1AA"
              autoFocus
              style={{ flex: 1, fontSize: 13, color: colors.text }}
            />
          </View>
        ) : null}

        {/* Pinned Message Banner */}
        {latestPinned ? (
          <TouchableOpacity
            onPress={() => setActionMsg(latestPinned)}
            style={styles.pinnedBanner}
            activeOpacity={0.85}
          >
            <Ionicons name="pin" size={14} color="#0F766E" />
            <View style={{ flex: 1 }}>
              <Text style={styles.pinnedTitle}>Pinned Message</Text>
              <Text style={styles.pinnedBody} numberOfLines={1}>
                {latestPinned.body}
              </Text>
            </View>
          </TouchableOpacity>
        ) : null}

        {/* Messages Feed */}
        <FlatList
          ref={listRef}
          data={visibleMessages}
          keyExtractor={(m) => String(m.id)}
          contentContainerStyle={{ padding: 12, paddingBottom: 16 }}
          onContentSizeChange={() => !msgSearch && listRef.current?.scrollToEnd({ animated: false })}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Ionicons name="chatbubbles-outline" size={34} color="#71717A" />
              <Text style={styles.emptyText}>
                {msgSearch ? 'No matching messages.' : 'No messages yet. Say hi 👋'}
              </Text>
            </View>
          }
          renderItem={({ item, index }) => {
            const mine = Boolean(item.is_mine);
            const time = String(item.created_at || '').slice(11, 16);
            const curDay = String(item.created_at || '').slice(0, 10);
            const prevDay = index > 0 ? String(visibleMessages[index - 1]?.created_at || '').slice(0, 10) : '';
            const showDate = Boolean(curDay && curDay !== prevDay);

            const reactionGroups: [string, number][] = Array.isArray(item.reactions)
              ? Object.entries<number>(
                  item.reactions.reduce((acc: Record<string, number>, r: any) => {
                    acc[r.emoji] = (acc[r.emoji] || 0) + 1;
                    return acc;
                  }, {})
                )
              : [];

            return (
              <View>
                {showDate ? (
                  <View style={styles.dateWrap}>
                    <View style={styles.datePill}>
                      <Text style={styles.dateText}>{formatDayLabel(item.created_at)}</Text>
                    </View>
                  </View>
                ) : null}

                <TouchableOpacity
                  activeOpacity={0.88}
                  onLongPress={() => !item.is_deleted && setActionMsg(item)}
                  style={[styles.msgRow, mine ? { justifyContent: 'flex-end' } : { justifyContent: 'flex-start' }]}
                >
                  <View
                    style={[
                      styles.bubble,
                      mine ? styles.bubbleMine : styles.bubbleOther,
                      item.reactions?.length > 0 && { marginBottom: 12 },
                    ]}
                  >
                    {/* Sender Name in Groups */}
                    {!mine && activeGroup?.type !== 'DIRECT' ? (
                      <Text style={[styles.senderName, { color: senderColor(item.sender_name || '') }]}>
                        {item.sender_name}
                      </Text>
                    ) : null}

                    {/* Forwarded Badge */}
                    {item.forwarded_from_id ? (
                      <View style={styles.fwdRow}>
                        <Ionicons name="arrow-redo" size={11} color="#667781" />
                        <Text style={styles.fwdText}>Forwarded</Text>
                      </View>
                    ) : null}

                    {/* Reply Quote Box */}
                    {item.reply_to ? (
                      <View style={[styles.replyQuote, { borderLeftColor: mine ? '#0F766E' : senderColor(item.reply_to.sender_name || '') }]}>
                        <Text style={[styles.replyAuthor, { color: mine ? '#0F766E' : senderColor(item.reply_to.sender_name || '') }]}>
                          {item.reply_to.sender_name}
                        </Text>
                        <Text style={styles.replyBody} numberOfLines={2}>
                          {item.reply_to.body || item.reply_to.attachment_name || 'Attachment'}
                        </Text>
                      </View>
                    ) : null}

                    {/* Attachment Pill */}
                    {item.attachment_url && !item.is_deleted ? (
                      <TouchableOpacity
                        onPress={() => {
                          const url = item.attachment_url.startsWith('http')
                            ? item.attachment_url
                            : `${baseUrl}${item.attachment_url}`;
                          Linking.openURL(url);
                        }}
                        style={styles.attachBox}
                      >
                        <Ionicons
                          name={String(item.attachment_type || '').startsWith('image/') ? 'image-outline' : 'document-attach-outline'}
                          size={18}
                          color="#0F766E"
                        />
                        <Text style={styles.attachName} numberOfLines={1}>
                          {item.attachment_name || 'Open attachment'}
                        </Text>
                      </TouchableOpacity>
                    ) : null}

                    {/* Message Text */}
                    <Text style={[styles.msgText, item.is_deleted && styles.deletedText]}>
                      {item.is_deleted ? '🚫 This message was deleted' : item.body}
                    </Text>

                    {/* Footer: Pin / Edited / Time / Double Tick */}
                    <View style={styles.msgMeta}>
                      {item.is_pinned ? <Ionicons name="pin" size={10} color="#667781" /> : null}
                      {item.is_edited ? <Text style={styles.msgTime}>Edited ·</Text> : null}
                      <Text style={styles.msgTime}>{time}</Text>
                      {mine && !item.is_deleted ? (
                        <Ionicons name="checkmark-done" size={14} color="#53BDEB" />
                      ) : null}
                    </View>

                    {/* Floating WhatsApp-style Reactions */}
                    {reactionGroups.length > 0 ? (
                      <View style={[styles.reactionWrap, mine ? { right: 6 } : { left: 6 }]}>
                        {reactionGroups.map(([emoji, cnt]) => (
                          <TouchableOpacity
                            key={emoji}
                            onPress={() => reactToMsg(item.id, emoji)}
                            style={styles.reactionPill}
                          >
                            <Text style={{ fontSize: 11 }}>
                              {emoji} {(cnt as number) > 1 ? cnt : ''}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    ) : null}
                  </View>
                </TouchableOpacity>
              </View>
            );
          }}
        />

        {/* Reply / Edit Banner above composer */}
        {replyTo || editingMsg ? (
          <View style={styles.replyBanner}>
            <View style={[styles.bannerAccent, { backgroundColor: editingMsg ? '#D97706' : '#0F766E' }]} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.replyAuthor, { color: editingMsg ? '#D97706' : '#0F766E' }]}>
                {editingMsg ? 'Editing message' : `Replying to ${replyTo.sender_name}`}
              </Text>
              <Text style={styles.replyBody} numberOfLines={1}>
                {editingMsg ? editingMsg.body : replyTo.body || 'Attachment'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => {
                setReplyTo(null);
                setEditingMsg(null);
                setText('');
              }}
            >
              <Ionicons name="close-circle" size={20} color={colors.muted} />
            </TouchableOpacity>
          </View>
        ) : null}

        {/* WhatsApp Composer */}
        <View style={styles.composer}>
          <TouchableOpacity
            onPress={pickAndSendAttachment}
            disabled={uploading || Boolean(editingMsg)}
            style={styles.attachBtn}
          >
            {uploading ? (
              <ActivityIndicator size="small" color={primary} />
            ) : (
              <Ionicons name="attach" size={22} color="#54656F" />
            )}
          </TouchableOpacity>
          <TextInput
            value={text}
            onChangeText={(v) => {
              setText(v);
              if (activeGroupId && v.length === 1 && !editingMsg) {
                apiFetch('/api/chat', {
                  method: 'POST',
                  body: JSON.stringify({ action: 'typing', group_id: activeGroupId }),
                }).catch(() => {});
              }
            }}
            placeholder={editingMsg ? 'Edit message...' : 'Message'}
            placeholderTextColor="#8696A0"
            multiline
            style={styles.composerInput}
          />
          <TouchableOpacity
            onPress={sendOrEdit}
            disabled={sending || !text.trim()}
            style={[styles.sendBtn, { backgroundColor: '#128C7E', opacity: text.trim() ? 1 : 0.55 }]}
          >
            {sending ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Ionicons name={editingMsg ? 'checkmark' : 'send'} size={18} color="#FFFFFF" />
            )}
          </TouchableOpacity>
        </View>

        {/* WhatsApp Long-Press Action Sheet */}
        <Modal visible={Boolean(actionMsg)} transparent animationType="fade">
          <Pressable style={styles.backdrop} onPress={() => setActionMsg(null)}>
            <Pressable style={styles.sheetCard} onPress={(e) => e.stopPropagation()}>
              <View style={styles.emojiBar}>
                {QUICK_EMOJIS.map((em) => (
                  <TouchableOpacity
                    key={em}
                    onPress={() => reactToMsg(actionMsg.id, em)}
                    style={styles.emojiBtn}
                  >
                    <Text style={{ fontSize: 23 }}>{em}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <SheetAction
                icon="arrow-undo-outline"
                label="Reply"
                onPress={() => {
                  setEditingMsg(null);
                  setReplyTo(actionMsg);
                  setActionMsg(null);
                }}
              />
              <SheetAction
                icon="arrow-redo-outline"
                label="Forward"
                onPress={() => {
                  setForwardMsg(actionMsg);
                  setForwardTargets([]);
                  setActionMsg(null);
                }}
              />
              {actionMsg?.is_mine ? (
                <SheetAction
                  icon="create-outline"
                  label="Edit Message"
                  onPress={() => {
                    setReplyTo(null);
                    setEditingMsg(actionMsg);
                    setText(actionMsg.body || '');
                    setActionMsg(null);
                  }}
                />
              ) : null}
              <SheetAction
                icon="pin-outline"
                label={actionMsg?.is_pinned ? 'Unpin Message' : 'Pin Message'}
                onPress={() => pinMsg(actionMsg.id)}
              />
              <SheetAction
                icon="share-social-outline"
                label="Share / Copy Text"
                onPress={() => {
                  Share.share({ message: actionMsg?.body || '' }).catch(() => {});
                  setActionMsg(null);
                }}
              />
              <SheetAction
                icon="trash-outline"
                label="Delete for me"
                danger
                onPress={() => deleteMsg(actionMsg.id, 'me')}
              />
              {actionMsg?.is_mine ? (
                <SheetAction
                  icon="trash"
                  label="Delete for everyone"
                  danger
                  onPress={() => deleteMsg(actionMsg.id, 'everyone')}
                />
              ) : null}
            </Pressable>
          </Pressable>
        </Modal>

        {/* Forward Message Multi-Select Modal */}
        <Modal visible={Boolean(forwardMsg)} transparent animationType="slide">
          <Pressable style={styles.backdrop} onPress={() => setForwardMsg(null)}>
            <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
              <Text style={styles.modalTitle}>Forward to…</Text>
              <View style={styles.fwdPreviewBox}>
                <Text style={styles.fwdPreviewText} numberOfLines={2}>
                  {forwardMsg?.body || forwardMsg?.attachment_name || 'Attachment'}
                </Text>
              </View>

              <ScrollView style={{ maxHeight: 280, marginTop: 10 }}>
                {groups.map((g) => {
                  const gid = Number(g.id);
                  const sel = forwardTargets.includes(gid);
                  return (
                    <TouchableOpacity
                      key={gid}
                      onPress={() =>
                        setForwardTargets((prev) =>
                          prev.includes(gid) ? prev.filter((x) => x !== gid) : [...prev, gid]
                        )
                      }
                      style={[styles.userRow, sel && { backgroundColor: '#D9FDD3', borderColor: '#128C7E' }]}
                    >
                      <Ionicons
                        name={g.type === 'DIRECT' ? 'person-circle-outline' : 'people-circle-outline'}
                        size={26}
                        color={sel ? '#128C7E' : '#667781'}
                      />
                      <Text style={[styles.userName, { flex: 1, marginLeft: 10 }]}>{g.display_name}</Text>
                      <Ionicons
                        name={sel ? 'checkmark-circle' : 'ellipse-outline'}
                        size={20}
                        color={sel ? '#128C7E' : '#A1A1AA'}
                      />
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                <TouchableOpacity onPress={() => setForwardMsg(null)} style={[styles.modalBtn, { backgroundColor: '#F4F4F5' }]}>
                  <Text style={{ color: colors.text, fontWeight: '600' }}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={submitForward}
                  disabled={forwarding || forwardTargets.length === 0}
                  style={[
                    styles.modalBtn,
                    { backgroundColor: '#128C7E', opacity: forwardTargets.length > 0 ? 1 : 0.45 },
                  ]}
                >
                  {forwarding ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>
                      Forward ({forwardTargets.length})
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      </KeyboardAvoidingView>
    );
  }

  // ---------- CONVERSATION LIST ----------
  return (
    <View style={styles.root}>
      {/* Search Bar */}
      <View style={styles.searchWrap}>
        <Ionicons name="search" size={17} color={colors.muted} />
        <TextInput
          value={listSearch}
          onChangeText={setListSearch}
          placeholder="Search chats or messages..."
          placeholderTextColor="#A1A1AA"
          style={styles.searchInput}
        />
        {listSearch ? (
          <TouchableOpacity onPress={() => setListSearch('')}>
            <Ionicons name="close-circle" size={17} color={colors.muted} />
          </TouchableOpacity>
        ) : null}
      </View>

      {loading ? (
        <View style={styles.emptyWrap}>
          <ActivityIndicator size="large" color={primary} />
        </View>
      ) : (
        <FlatList
          data={filteredGroups}
          keyExtractor={(g) => String(g.id)}
          contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 148 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Ionicons name="chatbubbles-outline" size={38} color={colors.muted} />
              <Text style={styles.emptyText}>No conversations yet. Tap + to start chatting!</Text>
            </View>
          }
          renderItem={({ item }) => {
            const isDirect = String(item.type).toUpperCase() === 'DIRECT';
            const unread = Number(item.unread_count || 0);
            const lastTime = item.last_message_at ? String(item.last_message_at).slice(11, 16) : '';
            return (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => setActiveGroupId(Number(item.id))}
                style={styles.groupCard}
              >
                <View style={[styles.groupAvatar, { backgroundColor: isDirect ? `${primary}16` : '#128C7E' }]}>
                  {isDirect ? (
                    <Text style={[styles.groupAvatarText, { color: primary }]}>
                      {(item.display_name || 'U').slice(0, 1).toUpperCase()}
                    </Text>
                  ) : (
                    <Ionicons name="people" size={21} color="#FFFFFF" />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.groupTop}>
                    <Text style={styles.groupName} numberOfLines={1}>
                      {item.display_name}
                    </Text>
                    {lastTime ? (
                      <Text style={[styles.groupTime, unread > 0 && { color: '#128C7E' }]}>{lastTime}</Text>
                    ) : null}
                  </View>
                  <View style={styles.groupTop}>
                    <Text style={styles.groupLast} numberOfLines={1}>
                      {item.last_message || 'No messages yet'}
                    </Text>
                    {unread > 0 ? (
                      <View style={[styles.unreadBadge, { backgroundColor: '#25D366' }]}>
                        <Text style={styles.unreadText}>{unread > 99 ? '99+' : unread}</Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}

      {/* Floating New Chat Button */}
      <TouchableOpacity
        onPress={() => setNewModal(true)}
        style={[styles.fab, { backgroundColor: '#128C7E' }]}
        accessibilityLabel="New chat"
      >
        <Ionicons name="chatbubble-ellipses" size={24} color="#FFFFFF" />
      </TouchableOpacity>

      {/* New Chat / Group Modal */}
      <Modal visible={newModal} transparent animationType="slide">
        <Pressable style={styles.backdrop} onPress={() => setNewModal(false)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.modalTitle}>Start New Chat</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              {(['DIRECT', 'GROUP'] as const).map((t) => (
                <TouchableOpacity
                  key={t}
                  onPress={() => {
                    setNewType(t);
                    setSelectedUserIds([]);
                  }}
                  style={[styles.typeChip, newType === t && { backgroundColor: '#128C7E', borderColor: '#128C7E' }]}
                >
                  <Text style={[styles.typeChipText, newType === t && { color: '#FFFFFF' }]}>
                    {t === 'DIRECT' ? 'Direct Message' : 'New Group'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {newType === 'GROUP' ? (
              <TextInput
                value={groupName}
                onChangeText={setGroupName}
                placeholder="Group Name (e.g. Sales Team)"
                style={styles.modalInput}
              />
            ) : null}

            <Text style={styles.pickLabel}>Select Team Member{newType === 'GROUP' ? 's' : ''}</Text>
            <ScrollView style={{ maxHeight: 240 }}>
              {users
                .filter((u) => Number(u.id) !== Number(user.id))
                .map((u) => {
                  const sel = selectedUserIds.includes(Number(u.id));
                  return (
                    <TouchableOpacity
                      key={u.id}
                      onPress={() => toggleUser(Number(u.id))}
                      style={[styles.userRow, sel && { backgroundColor: '#D9FDD3', borderColor: '#128C7E' }]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.userName}>{u.name}</Text>
                        <Text style={styles.userRole}>{u.role_name}</Text>
                      </View>
                      <Ionicons
                        name={sel ? 'checkmark-circle' : 'ellipse-outline'}
                        size={20}
                        color={sel ? '#128C7E' : '#A1A1AA'}
                      />
                    </TouchableOpacity>
                  );
                })}
            </ScrollView>

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <TouchableOpacity onPress={() => setNewModal(false)} style={[styles.modalBtn, { backgroundColor: '#F4F4F5' }]}>
                <Text style={{ color: colors.text, fontWeight: '600' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={createChat} disabled={creating} style={[styles.modalBtn, { backgroundColor: '#128C7E' }]}>
                {creating ? <ActivityIndicator color="#FFFFFF" /> : <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Start Chat</Text>}
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function SheetAction({
  icon,
  label,
  danger,
  onPress,
}: {
  icon: any;
  label: string;
  danger?: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity onPress={onPress} style={styles.sheetRow}>
      <Ionicons name={icon} size={19} color={danger ? colors.danger : colors.text} />
      <Text style={[styles.sheetRowText, danger && { color: colors.danger }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 14,
    marginTop: 12,
    marginBottom: 8,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#F4F4F5',
    paddingHorizontal: 13,
  },
  searchInput: { flex: 1, fontSize: 13, color: colors.text },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 72, gap: 8 },
  emptyText: { fontSize: 13, color: colors.muted },
  groupCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#F4F4F5',
  },
  groupAvatar: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  groupAvatarText: { fontSize: 19, fontWeight: '800' },
  groupTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  groupName: { fontSize: 15, fontWeight: '700', color: '#111B21', flex: 1 },
  groupTime: { fontSize: 11, color: '#667781', fontWeight: '600' },
  groupLast: { fontSize: 13, color: '#667781', marginTop: 2, flex: 1 },
  unreadBadge: { minWidth: 21, height: 21, borderRadius: 11, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  unreadText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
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
  threadHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  iconBtn: { width: 34, height: 34, borderRadius: 11, backgroundColor: '#F4F4F5', alignItems: 'center', justifyContent: 'center' },
  avatarSm: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  avatarSmText: { fontSize: 16, fontWeight: '800' },
  threadTitle: { fontSize: 15, fontWeight: '800', color: '#111B21' },
  threadSub: { fontSize: 11, color: '#667781' },
  inChatSearch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  pinnedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  pinnedTitle: { fontSize: 10, fontWeight: '800', color: '#0F766E' },
  pinnedBody: { fontSize: 12, color: '#3B4A54' },
  dateWrap: { alignItems: 'center', marginVertical: 8 },
  datePill: { backgroundColor: '#E1F3FB', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 },
  dateText: { fontSize: 11, fontWeight: '700', color: '#54656F' },
  msgRow: { flexDirection: 'row', marginBottom: 6 },
  bubble: {
    maxWidth: '82%',
    borderRadius: 14,
    paddingHorizontal: 11,
    paddingVertical: 7,
    position: 'relative',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
  },
  bubbleMine: { backgroundColor: '#D9FDD3', borderTopRightRadius: 3 },
  bubbleOther: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 3 },
  senderName: { fontSize: 11, fontWeight: '800', marginBottom: 2 },
  fwdRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 2 },
  fwdText: { fontSize: 11, fontStyle: 'italic', color: '#667781' },
  replyQuote: {
    backgroundColor: 'rgba(0,0,0,0.05)',
    borderLeftWidth: 3,
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginBottom: 4,
  },
  replyAuthor: { fontSize: 11, fontWeight: '800' },
  replyBody: { fontSize: 12, color: '#54656F' },
  attachBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(0,0,0,0.05)',
    borderRadius: 9,
    paddingHorizontal: 9,
    paddingVertical: 7,
    marginBottom: 4,
  },
  attachName: { fontSize: 12, fontWeight: '700', color: '#0F766E', flex: 1 },
  msgText: { fontSize: 14.5, color: '#111B21', lineHeight: 20 },
  deletedText: { fontStyle: 'italic', color: '#667781' },
  msgMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 3, marginTop: 2 },
  msgTime: { fontSize: 10, color: '#667781' },
  reactionWrap: {
    position: 'absolute',
    bottom: -11,
    flexDirection: 'row',
    gap: 3,
  },
  reactionPill: {
    backgroundColor: '#FFFFFF',
    borderRadius: 99,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderWidth: 1,
    borderColor: '#E9EDEF',
    elevation: 2,
  },
  replyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  bannerAccent: { width: 3, height: 30, borderRadius: 2 },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 8,
    backgroundColor: '#EFEAE2',
  },
  attachBtn: {
    width: 42,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  composerInput: {
    flex: 1,
    minHeight: 44,
    maxHeight: 110,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingTop: 11,
    paddingBottom: 11,
    fontSize: 14.5,
    color: '#111B21',
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
  },
  backdrop: { flex: 1, backgroundColor: 'rgba(9,9,11,0.55)', justifyContent: 'flex-end' },
  sheetCard: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 18, paddingBottom: 26 },
  emojiBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingBottom: 12,
    marginBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F4F4F5',
  },
  emojiBtn: { padding: 4 },
  sheetRow: { flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 12 },
  sheetRowText: { fontSize: 14.5, fontWeight: '600', color: colors.text },
  modalCard: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 20, paddingBottom: 26 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
  fwdPreviewBox: { marginTop: 8, backgroundColor: '#F4F4F5', borderRadius: 10, padding: 10, borderLeftWidth: 3, borderLeftColor: '#128C7E' },
  fwdPreviewText: { fontSize: 12.5, color: '#3B4A54' },
  typeChip: { flex: 1, height: 38, borderRadius: 12, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FAFAFA' },
  typeChipText: { fontSize: 12, fontWeight: '700', color: colors.text },
  modalInput: { marginTop: 12, height: 44, borderRadius: 12, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, fontSize: 13, backgroundColor: '#FAFAFA', color: colors.text },
  pickLabel: { fontSize: 11, fontWeight: '700', color: colors.muted, marginTop: 14, marginBottom: 6, textTransform: 'uppercase' },
  userRow: { flexDirection: 'row', alignItems: 'center', padding: 11, borderRadius: 12, borderWidth: 1, borderColor: colors.border, marginBottom: 7, backgroundColor: '#FAFAFA' },
  userName: { fontSize: 13.5, fontWeight: '700', color: colors.text },
  userRole: { fontSize: 11, color: colors.muted },
  modalBtn: { flex: 1, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
