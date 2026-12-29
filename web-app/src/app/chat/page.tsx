'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check, ChevronDown, Forward, LogOut, MessageSquare, Paperclip, Pencil, Pin,
  Plus, Reply, Search, Send, Smile, SmilePlus, Trash2, User, UserPlus, Users, X,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useApp } from '@/components/AppContext';
import { apiFetch, fdt, getImpersonateToken } from '@/lib/client';

const EDIT_WINDOW_MS = 15 * 60 * 1000;
const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
const EMOJIS = ['😀','😁','😂','🤣','😊','😍','😘','😎','🤩','🥳','👍','👏','🙏','💪','🔥','🎉','🎂','❤️','💯','✅','👌','🙌','😅','😉','😇','🤔','😢','😭','😡','🚀','⭐','💡','📌','☕','👋'];
const LINK_RE = /((?:https?:\/\/|www\.)[^\s<]+[^\s<.,;:!?)"'\]]|[\w.+-]+@[\w-]+\.[\w.-]+[a-zA-Z]|\+?\d[\d\s-]{8,13}\d)/g;

function initials(name?: string) {
  return String(name || '?').trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() || '').join('');
}

function renderMessageContent(content: string, mentions: any[], mine: boolean) {
  if (!content) return null;
  const names = Array.from(new Set((mentions || []).map((m: any) => m?.name).filter(Boolean))) as string[];
  const mentionRe = names.length
    ? new RegExp(`(@(?:${names.sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')}))(?=\\s|$)`, 'g')
    : null;
  const withMentions = (text: string, key: string) => {
    if (!mentionRe) return text;
    return text.split(mentionRe).map((part, i) =>
      part.startsWith('@') && names.includes(part.slice(1))
        ? (
          <span
            key={`${key}-${i}`}
            className={`rounded px-1 font-semibold ${mine ? 'bg-white/25 text-white' : 'bg-primary/15 text-primary dark:bg-blue-900/50 dark:text-blue-200'}`}
          >
            {part}
          </span>
        )
        : part
    );
  };
  return content.split(LINK_RE).map((part, i) => {
    if (i % 2 === 0) return <span key={i}>{withMentions(part, String(i))}</span>;
    const isEmail = !/^(https?:|www\.)/i.test(part) && part.includes('@');
    const isPhone = !isEmail && !/^(https?:|www\.)/i.test(part);
    const href = isEmail ? `mailto:${part}` : isPhone ? `tel:${part.replace(/[\s-]/g, '')}` : (part.startsWith('www.') ? `https://${part}` : part);
    return (
      <a
        key={i}
        href={href}
        target={isEmail || isPhone ? undefined : '_blank'}
        rel="noopener noreferrer"
        className={`underline underline-offset-2 break-all ${mine ? 'text-blue-100 hover:text-white' : 'text-primary hover:text-blue-800'}`}
      >
        {part}
      </a>
    );
  });
}

export default function ChatPage() {
  const { toast, confirmDialog } = useApp();
  const [groupId, setGroupId] = useState<number>(0);
  const [data, setData] = useState<any>({ groups: [], messages: [], pinnedMessages: [], typingUsers: [], users: [], me: 0, isSuper: false });
  const [sidebarSearch, setSidebarSearch] = useState('');

  // Composer state
  const [msg, setMsg] = useState('');
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [replyingTo, setReplyingTo] = useState<any | null>(null);
  const [editingMsg, setEditingMsg] = useState<any | null>(null);
  const [showEmoji, setShowEmoji] = useState(false);
  const [pendingMentions, setPendingMentions] = useState<{ id: number; name: string }[]>([]);
  const [showMentionPicker, setShowMentionPicker] = useState(false);
  const [mentionQuery, setMentionQuery] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const lastTypingPingRef = useRef(0);
  const prevMsgCountRef = useRef(0);
  const [flashId, setFlashId] = useState<number | null>(null);

  // Modals / Popovers
  const [showNew, setShowNew] = useState(false);
  const [newType, setNewType] = useState<'DIRECT' | 'GROUP'>('DIRECT');
  const [groupName, setGroupName] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<number[]>([]);
  const [showMembers, setShowMembers] = useState(false);
  const [renameDraft, setRenameDraft] = useState('');
  const [addMemberIds, setAddMemberIds] = useState<number[]>([]);
  const [showPinned, setShowPinned] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQ, setSearchQ] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [forwardingMsg, setForwardingMsg] = useState<any | null>(null);
  const [forwardTargets, setForwardTargets] = useState<number[]>([]);
  const [rxPickerFor, setRxPickerFor] = useState<number | null>(null);

  const load = useCallback(async (gid?: number) => {
    const target = gid ?? groupId;
    const res = await apiFetch(`/api/chat${target ? `?group_id=${target}` : ''}`);
    setData(res);
    if (!target && res.activeGroupId) setGroupId(res.activeGroupId);
  }, [groupId]);

  useEffect(() => {
    load().catch(() => {});
    const t = setInterval(() => load().catch(() => {}), 3000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    const count = (data.messages || []).length;
    if (count > prevMsgCountRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: prevMsgCountRef.current === 0 ? 'auto' : 'smooth' });
    }
    prevMsgCountRef.current = count;
  }, [data.messages]);

  const activeGroup = useMemo(
    () => (data.groups || []).find((g: any) => Number(g.id) === Number(groupId)),
    [data.groups, groupId]
  );

  const filteredGroups = useMemo(() => {
    const q = sidebarSearch.trim().toLowerCase();
    if (!q) return data.groups || [];
    return (data.groups || []).filter((g: any) =>
      String(g.display_name || g.name || '').toLowerCase().includes(q)
    );
  }, [data.groups, sidebarSearch]);

  const mentionCandidates = useMemo(() => {
    const pool = activeGroup?.members || data.users || [];
    const q = mentionQuery.toLowerCase();
    return pool.filter((u: any) => Number(u.id) !== Number(data.me) && String(u.name || '').toLowerCase().includes(q)).slice(0, 6);
  }, [activeGroup, data.users, data.me, mentionQuery]);

  const pingTyping = () => {
    if (!groupId || Date.now() - lastTypingPingRef.current < 3000) return;
    lastTypingPingRef.current = Date.now();
    apiFetch('/api/chat', { method: 'POST', body: JSON.stringify({ action: 'typing', group_id: groupId }) }).catch(() => {});
  };

  const handleMsgChange = (val: string) => {
    setMsg(val);
    pingTyping();
    const m = val.match(/@([^\s@]*)$/);
    if (m) {
      setMentionQuery(m[1]);
      setShowMentionPicker(true);
    } else {
      setShowMentionPicker(false);
    }
  };

  const insertMention = (u: any) => {
    setMsg((prev) => prev.replace(/@([^\s@]*)$/, `@${u.name} `));
    setPendingMentions((prev) => (prev.some((x) => x.id === Number(u.id)) ? prev : [...prev, { id: Number(u.id), name: u.name }]));
    setShowMentionPicker(false);
  };

  const sendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!msg.trim() || !groupId || sending) return;
    setSending(true);
    try {
      if (editingMsg) {
        await apiFetch('/api/chat', {
          method: 'POST',
          body: JSON.stringify({ action: 'edit', message_id: editingMsg.id, body: msg }),
        });
        toast('Message updated');
        setEditingMsg(null);
      } else {
        await apiFetch('/api/chat', {
          method: 'POST',
          body: JSON.stringify({
            action: 'send',
            group_id: groupId,
            body: msg,
            reply_to_id: replyingTo?.id || null,
            mentions: pendingMentions,
          }),
        });
        setReplyingTo(null);
        setPendingMentions([]);
      }
      setMsg('');
      setShowEmoji(false);
      await load(groupId);
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSending(false);
    }
  };

  const uploadFile = async (file: File) => {
    if (!groupId) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const headers: Record<string, string> = {};
      const imp = getImpersonateToken();
      if (imp) headers['Authorization'] = `Bearer ${imp}`;
      const res = await fetch('/api/chat/upload', { method: 'POST', body: fd, headers, credentials: 'same-origin' });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || 'Upload failed');
      await apiFetch('/api/chat', {
        method: 'POST',
        body: JSON.stringify({
          action: 'send',
          group_id: groupId,
          body: msg.trim() || (file.type.startsWith('image/') ? '' : file.name),
          attachment_url: json.url,
          attachment_name: json.name,
          attachment_type: json.type,
          reply_to_id: replyingTo?.id || null,
        }),
      });
      setMsg('');
      setReplyingTo(null);
      await load(groupId);
      toast('Attachment sent');
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith('image/')) {
        const f = items[i].getAsFile();
        if (f) {
          e.preventDefault();
          uploadFile(f);
          return;
        }
      }
    }
  };

  const createChat = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/api/chat', {
        method: 'POST',
        body: JSON.stringify({ action: 'create_group', type: newType, name: groupName, member_ids: selectedMembers }),
      });
      toast(newType === 'DIRECT' ? 'Direct chat opened' : 'Group created');
      setShowNew(false);
      setGroupName('');
      setSelectedMembers([]);
      prevMsgCountRef.current = 0;
      setGroupId(res.group_id);
      await load(res.group_id);
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const react = async (mid: number, emoji: string) => {
    setRxPickerFor(null);
    await apiFetch('/api/chat', { method: 'POST', body: JSON.stringify({ action: 'react', message_id: mid, emoji }) });
    await load(groupId);
  };

  const togglePin = async (mid: number) => {
    const res = await apiFetch('/api/chat', { method: 'POST', body: JSON.stringify({ action: 'pin', message_id: mid }) });
    toast(res.pinned ? 'Message pinned' : 'Message unpinned');
    await load(groupId);
  };

  const deleteMsg = async (mid: number, scope: 'me' | 'everyone') => {
    if (scope === 'everyone' && !(await confirmDialog('Delete this message for everyone?'))) return;
    try {
      await apiFetch('/api/chat', { method: 'POST', body: JSON.stringify({ action: 'delete_message', message_id: mid, scope }) });
      await load(groupId);
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const doSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQ.trim().length < 2) return;
    const res = await apiFetch(`/api/chat?mode=search&q=${encodeURIComponent(searchQ.trim())}`);
    setSearchResults(res.results || []);
  };

  const doForward = async () => {
    if (!forwardingMsg || forwardTargets.length === 0) return;
    try {
      await apiFetch('/api/chat', {
        method: 'POST',
        body: JSON.stringify({ action: 'forward', message_id: forwardingMsg.id, group_ids: forwardTargets }),
      });
      toast(`Forwarded to ${forwardTargets.length} chat(s)`);
      setForwardingMsg(null);
      setForwardTargets([]);
      await load(groupId);
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const jumpTo = (mid: number) => {
    const el = document.getElementById(`msg-${mid}`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setFlashId(mid);
    setTimeout(() => setFlashId((c) => (c === mid ? null : c)), 1500);
  };

  return (
    <AppShell title="Team Chat">
      <div className="mx-auto grid  grid-cols-1 gap-4 lg:grid-cols-[300px_1fr]" style={{ height: 'calc(100vh - 118px)', minHeight: 540 }}>
        {/* SIDEBAR */}
        <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 flex flex-col overflow-hidden p-3">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
              <MessageSquare size={17} className="text-primary" /> Chats
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => { setShowSearch((v) => !v); setSearchResults([]); }}
                title="Search all messages"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                <Search size={14} />
              </button>
              <button
                type="button"
                onClick={() => { setShowNew(true); setSelectedMembers([]); setGroupName(''); }}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-primary px-2.5 text-xs font-semibold text-white hover:brightness-110"
              >
                <Plus size={13} /> New
              </button>
            </div>
          </div>

          <input
            type="search"
            value={sidebarSearch}
            onChange={(e) => setSidebarSearch(e.target.value)}
            placeholder="Filter chats..."
            className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 mb-2.5 w-full text-xs"
          />

          <div className="flex-1 space-y-1 overflow-y-auto pr-0.5">
            {filteredGroups.map((g: any) => {
              const active = Number(g.id) === Number(groupId);
              const isDM = String(g.type).toUpperCase() === 'DIRECT';
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    prevMsgCountRef.current = 0;
                    setGroupId(Number(g.id));
                    setShowPinned(false);
                    load(Number(g.id));
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition ${
                    active
                      ? 'bg-primary text-white shadow-sm'
                      : 'text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    active ? 'bg-white/20 text-white' : isDM ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-primary/15 text-primary dark:bg-blue-900/40 dark:text-primary'
                  }`}>
                    {isDM ? initials(g.display_name) : <Users size={15} />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[13px] font-semibold">{g.display_name || g.name}</span>
                      {Number(g.unread_count || 0) > 0 && (
                        <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white">
                          {g.unread_count}
                        </span>
                      )}
                    </div>
                    <div className={`truncate text-[11px] ${active ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'}`}>
                      {g.last_message || (isDM ? 'Direct message' : `${g.member_count} members`)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* MAIN CHAT */}
        <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 flex flex-col overflow-hidden p-0">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary dark:bg-blue-900/40 dark:text-primary">
                {String(activeGroup?.type).toUpperCase() === 'DIRECT' ? <User size={16} /> : <Users size={16} />}
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-slate-900 dark:text-white">
                  {activeGroup?.display_name || activeGroup?.name || 'Select a chat'}
                </div>
                <div className="text-zinc-500 dark:text-zinc-400 text-[11px]">
                  {(data.typingUsers || []).length > 0
                    ? <span className="font-medium text-emerald-600">{data.typingUsers.map((u: any) => u.name).join(', ')} typing...</span>
                    : activeGroup
                      ? (String(activeGroup.type).toUpperCase() === 'DIRECT' ? 'Direct message' : `${activeGroup.member_count} members`)
                      : ''}
                </div>
              </div>
            </div>
            {activeGroup && (
              <div className="flex items-center gap-1.5">
                {(data.pinnedMessages || []).length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowPinned((v) => !v)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300"
                  >
                    <Pin size={12} /> {data.pinnedMessages.length} Pinned
                  </button>
                )}
                {String(activeGroup.type).toUpperCase() !== 'DIRECT' && (
                  <button
                    type="button"
                    onClick={() => { setRenameDraft(activeGroup.name || ''); setShowMembers(true); }}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    <Users size={13} /> Members
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Pinned bar */}
          {showPinned && (data.pinnedMessages || []).length > 0 && (
            <div className="border-b border-amber-200 bg-amber-50/70 px-4 py-2 text-xs dark:border-amber-900/50 dark:bg-amber-950/30">
              <div className="mb-1 flex items-center justify-between font-semibold text-amber-900 dark:text-amber-200">
                <span><Pin size={12} className="mr-1 inline" /> Pinned Messages</span>
                <button type="button" onClick={() => setShowPinned(false)}><X size={13} /></button>
              </div>
              <div className="space-y-1">
                {data.pinnedMessages.map((pm: any) => (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => jumpTo(pm.id)}
                    className="block w-full truncate rounded px-2 py-1 text-left hover:bg-amber-100 dark:hover:bg-amber-900/40"
                  >
                    <strong>{pm.sender_name}:</strong> {pm.body || pm.attachment_name || 'Attachment'}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 space-y-5 overflow-y-auto bg-slate-50/60 p-4 pt-12 dark:bg-slate-950/40">
            {(data.messages || []).length === 0 ? (
              <div className="text-zinc-500 dark:text-zinc-400 py-16 text-center text-sm">No messages yet. Say hello!</div>
            ) : (
              data.messages.map((m: any) => {
                const mine = Boolean(m.is_mine);
                const ageMs = Date.now() - new Date(String(m.created_at).replace(' ', 'T') + '+05:30').getTime();
                const canEdit = mine && !m.is_deleted && !Number.isNaN(ageMs) && ageMs <= EDIT_WINDOW_MS;
                const groupedRx = new Map<string, { emoji: string; count: number; mine: boolean; names: string[] }>();
                for (const rx of m.reactions || []) {
                  const cur = groupedRx.get(rx.emoji) || { emoji: rx.emoji, count: 0, mine: false, names: [] };
                  cur.count++;
                  if (Number(rx.user_id) === Number(data.me)) cur.mine = true;
                  cur.names.push(rx.user_name);
                  groupedRx.set(rx.emoji, cur);
                }
                const isImg = m.attachment_url && String(m.attachment_type || '').startsWith('image/');

                return (
                  <div
                    key={m.id}
                    id={`msg-${m.id}`}
                    className={`group flex ${mine ? 'justify-end' : 'justify-start'} ${flashId === m.id ? 'rounded-xl bg-amber-100/70 p-1 dark:bg-amber-900/30' : ''}`}
                  >
                    <div className={`relative max-w-[78%] sm:max-w-[68%] ${mine ? 'items-end' : 'items-start'} flex flex-col`}>
                      {/* Hover quick actions (invisible pb-2 bridge prevents mouseleave gap) */}
                      {!m.is_deleted && (
                        <div className={`absolute -top-9 z-10 hidden pb-2 group-hover:flex ${mine ? 'right-0' : 'left-0'}`}>
                          <div className="flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white p-0.5 shadow-md dark:border-slate-700 dark:bg-slate-900">
                          <button type="button" title="React" onClick={() => setRxPickerFor(rxPickerFor === m.id ? null : m.id)} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800"><SmilePlus size={12} /></button>
                          <button type="button" title="Reply" onClick={() => setReplyingTo(m)} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800"><Reply size={12} /></button>
                          <button type="button" title="Forward" onClick={() => { setForwardingMsg(m); setForwardTargets([]); }} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800"><Forward size={12} /></button>
                          <button type="button" title={m.is_pinned ? 'Unpin' : 'Pin'} onClick={() => togglePin(m.id)} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800"><Pin size={12} /></button>
                          {canEdit && <button type="button" title="Edit" onClick={() => { setEditingMsg(m); setMsg(m.body); setReplyingTo(null); }} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800"><Pencil size={12} /></button>}
                          <button type="button" title="Delete for me" onClick={() => deleteMsg(m.id, 'me')} className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"><Trash2 size={12} /></button>
                          {(mine || data.isSuper) && (
                            <button type="button" title="Delete for everyone" onClick={() => deleteMsg(m.id, 'everyone')} className="rounded px-1 text-[10px] font-semibold text-rose-600 hover:bg-rose-50">All</button>
                          )}
                          </div>
                        </div>
                      )}

                      {rxPickerFor === m.id && (
                        <div className={`absolute -top-[4.5rem] z-20 flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-1 shadow-lg dark:border-slate-700 dark:bg-slate-900 ${mine ? 'right-0' : 'left-0'}`}>
                          {QUICK_REACTIONS.map((em) => (
                            <button key={em} type="button" onClick={() => react(m.id, em)} className="text-base transition hover:scale-125">{em}</button>
                          ))}
                        </div>
                      )}

                      <div className={`rounded-2xl px-3.5 py-2 shadow-sm ${
                        m.is_deleted
                          ? 'border border-dashed border-slate-300 bg-slate-100 italic text-slate-500 dark:border-slate-700 dark:bg-slate-800/50'
                          : mine
                            ? 'bg-primary text-white'
                            : 'border border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'
                      }`}>
                        {!mine && !m.is_deleted && (
                          <div className="mb-0.5 text-[11px] font-bold text-primary dark:text-primary">
                            {m.sender_name} <span className="font-normal text-slate-400">· {m.sender_role}</span>
                          </div>
                        )}
                        {m.forwarded_from_id && !m.is_deleted && (
                          <div className={`mb-1 flex items-center gap-1 text-[10px] italic ${mine ? 'text-blue-100' : 'text-slate-400'}`}>
                            <Forward size={10} /> Forwarded
                          </div>
                        )}
                        {m.reply_to && !m.is_deleted && (
                          <button
                            type="button"
                            onClick={() => jumpTo(m.reply_to.id)}
                            className={`mb-1.5 block w-full rounded-lg border-l-2 px-2.5 py-1 text-left text-[11px] ${
                              mine ? 'border-white/70 bg-white/15 text-blue-50' : 'border-primary bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            <div className="font-semibold">{m.reply_to.sender_name}</div>
                            <div className="truncate">{m.reply_to.is_deleted ? 'Deleted message' : (m.reply_to.body || m.reply_to.attachment_name || 'Attachment')}</div>
                          </button>
                        )}
                        {m.attachment_url && !m.is_deleted && (
                          isImg ? (
                            <a href={m.attachment_url} target="_blank" rel="noopener noreferrer" className="mb-1.5 block">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={m.attachment_url} alt={m.attachment_name || 'image'} className="max-h-60 rounded-lg object-cover" />
                            </a>
                          ) : (
                            <a
                              href={m.attachment_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`mb-1.5 flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs underline ${mine ? 'bg-white/15 text-white' : 'bg-slate-100 text-primary dark:bg-slate-800 dark:text-primary'}`}
                            >
                              <Paperclip size={13} /> {m.attachment_name || 'Attachment'}
                            </a>
                          )
                        )}
                        {m.body && (
                          <div className="whitespace-pre-wrap break-words text-[13.5px] leading-relaxed">
                            {m.is_deleted ? m.body : renderMessageContent(m.body, m.mentions, mine)}
                          </div>
                        )}
                        <div className={`mt-1 flex items-center justify-end gap-1.5 text-[10px] ${mine && !m.is_deleted ? 'text-blue-100' : 'text-slate-400'}`}>
                          {Boolean(m.is_pinned) && <Pin size={9} />}
                          {Boolean(m.is_edited) && <span>edited</span>}
                          <span>{fdt(m.created_at)}</span>
                        </div>
                      </div>

                      {groupedRx.size > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {Array.from(groupedRx.values()).map((r) => (
                            <button
                              key={r.emoji}
                              type="button"
                              title={r.names.join(', ')}
                              onClick={() => react(m.id, r.emoji)}
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                                r.mine
                                  ? 'border-primary/30 bg-primary/10 text-primary dark:bg-primary/15 dark:text-blue-200'
                                  : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                              }`}
                            >
                              <span>{r.emoji}</span> <span>{r.count}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          {/* Reply / Edit preview */}
          {(replyingTo || editingMsg) && (
            <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-primary/10 px-4 py-2 text-xs dark:border-slate-800 dark:bg-primary/15">
              <div className="min-w-0 truncate">
                <strong className="text-primary dark:text-primary">
                  {editingMsg ? 'Editing message: ' : `Replying to ${replyingTo.sender_name}: `}
                </strong>
                <span className="text-zinc-500 dark:text-zinc-400">{(editingMsg || replyingTo).body || (editingMsg || replyingTo).attachment_name}</span>
              </div>
              <button type="button" onClick={() => { setReplyingTo(null); setEditingMsg(null); setMsg(''); }}><X size={14} /></button>
            </div>
          )}

          {/* @mention picker */}
          {showMentionPicker && mentionCandidates.length > 0 && (
            <div className="border-t border-slate-200 bg-white px-3 py-1.5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap gap-1">
                {mentionCandidates.map((u: any) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => insertMention(u)}
                    className="rounded-full border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-primary/10 hover:text-primary dark:border-slate-700"
                  >
                    @{u.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Emoji tray */}
          {showEmoji && (
            <div className="flex flex-wrap gap-1 border-t border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
              {EMOJIS.map((em) => (
                <button key={em} type="button" onClick={() => setMsg((p) => p + em)} className="rounded p-1 text-lg hover:bg-slate-100 dark:hover:bg-slate-800">{em}</button>
              ))}
            </div>
          )}

          {/* Composer */}
          <form onSubmit={sendMessage} className="flex items-end gap-2 border-t border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
            <input ref={fileRef} type="file" className="hidden" onChange={(e) => e.target.files?.[0] && uploadFile(e.target.files[0])} />
            <button type="button" disabled={uploading} onClick={() => fileRef.current?.click()} title="Attach file" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300">
              <Paperclip size={16} />
            </button>
            <button type="button" onClick={() => setShowEmoji((v) => !v)} title="Emoji" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300">
              <Smile size={16} />
            </button>
            <textarea
              rows={1}
              value={msg}
              onChange={(e) => handleMsgChange(e.target.value)}
              onPaste={handlePaste}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder={editingMsg ? 'Edit message...' : `Message ${activeGroup?.display_name || 'team'}... (type @ to mention)`}
              className="max-h-32 min-h-[40px] flex-1 resize-none rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[13.5px] outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <button type="submit" disabled={sending || !msg.trim()} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50">
              {editingMsg ? <Check size={15} /> : <Send size={15} />} {editingMsg ? 'Save' : 'Send'}
            </button>
          </form>
        </div>
      </div>

      {/* NEW CHAT / GROUP MODAL */}
      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={createChat} className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 w-full max-w-md space-y-3 p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">New Conversation</h3>
              <button type="button" onClick={() => setShowNew(false)}><X size={16} /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => { setNewType('DIRECT'); setSelectedMembers([]); }} className={`rounded-lg border py-2 text-xs font-semibold ${newType === 'DIRECT' ? 'border-primary bg-primary/10 text-primary' : 'border-slate-200'}`}>Direct Message</button>
              <button type="button" onClick={() => { setNewType('GROUP'); setSelectedMembers([]); }} className={`rounded-lg border py-2 text-xs font-semibold ${newType === 'GROUP' ? 'border-primary bg-primary/10 text-primary' : 'border-slate-200'}`}>New Group</button>
            </div>
            {newType === 'GROUP' && (
              <input required placeholder="Group name (e.g. Sales Team)" value={groupName} onChange={(e) => setGroupName(e.target.value)} className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" />
            )}
            <div className="max-h-56 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2 dark:border-slate-700">
              {(data.users || []).filter((u: any) => Number(u.id) !== Number(data.me)).map((u: any) => (
                <label key={u.id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-xs hover:bg-slate-50 dark:hover:bg-slate-800">
                  <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                    type={newType === 'DIRECT' ? 'radio' : 'checkbox'}
                    name="member"
                    checked={selectedMembers.includes(Number(u.id))}
                    onChange={() => {
                      const uid = Number(u.id);
                      if (newType === 'DIRECT') setSelectedMembers([uid]);
                      else setSelectedMembers((p) => (p.includes(uid) ? p.filter((x) => x !== uid) : [...p, uid]));
                    }}
                  />
                  <span className="font-medium">{u.name}</span>
                  <span className="text-zinc-500 dark:text-zinc-400 ml-auto">{u.role_name}</span>
                </label>
              ))}
            </div>
            <button type="submit" disabled={selectedMembers.length === 0} className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden w-full">
              {newType === 'DIRECT' ? 'Start Chat' : 'Create Group'}
            </button>
          </form>
        </div>
      )}

      {/* MEMBERS MODAL */}
      {showMembers && activeGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 w-full max-w-md space-y-3 p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">{activeGroup.name} · Members</h3>
              <button type="button" onClick={() => setShowMembers(false)}><X size={16} /></button>
            </div>
            <div className="flex gap-2">
              <input value={renameDraft} onChange={(e) => setRenameDraft(e.target.value)} className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 flex-1 text-xs" placeholder="Rename group" />
              <button
                type="button"
                onClick={async () => {
                  await apiFetch('/api/chat', { method: 'POST', body: JSON.stringify({ action: 'rename_group', group_id: activeGroup.id, name: renameDraft }) });
                  toast('Group renamed');
                  await load(groupId);
                }}
                className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden"
              >
                Rename
              </button>
            </div>
            <div className="max-h-44 space-y-1 overflow-y-auto">
              {(activeGroup.members || []).map((m: any) => (
                <div key={m.id} className="flex items-center justify-between rounded px-2 py-1.5 text-xs hover:bg-slate-50 dark:hover:bg-slate-800">
                  <div>
                    <strong>{m.name}</strong> <span className="text-zinc-500 dark:text-zinc-400">· {m.role_name}</span>
                  </div>
                  {!activeGroup.is_default && m.id !== data.me && (
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch('/api/chat', { method: 'POST', body: JSON.stringify({ action: 'remove_member', group_id: activeGroup.id, user_id: m.id }) });
                        await load(groupId);
                      }}
                      className="text-rose-600 hover:underline"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>
            {!activeGroup.is_default && (
              <div className="space-y-2 border-t border-slate-200 pt-2 dark:border-slate-700">
                <div className="flex items-center gap-1 text-xs font-semibold"><UserPlus size={13} /> Add Members</div>
                <div className="flex flex-wrap gap-1">
                  {(data.users || [])
                    .filter((u: any) => !(activeGroup.members || []).some((m: any) => m.id === Number(u.id)))
                    .map((u: any) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => setAddMemberIds((p) => (p.includes(Number(u.id)) ? p.filter((x) => x !== Number(u.id)) : [...p, Number(u.id)]))}
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] ${addMemberIds.includes(Number(u.id)) ? 'border-primary bg-primary/10 text-primary' : 'border-slate-200'}`}
                      >
                        + {u.name}
                      </button>
                    ))}
                </div>
                {addMemberIds.length > 0 && (
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch('/api/chat', { method: 'POST', body: JSON.stringify({ action: 'add_members', group_id: activeGroup.id, member_ids: addMemberIds }) });
                      setAddMemberIds([]);
                      toast('Members added');
                      await load(groupId);
                    }}
                    className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden w-full"
                  >
                    Add Selected ({addMemberIds.length})
                  </button>
                )}
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch('/api/chat', { method: 'POST', body: JSON.stringify({ action: 'leave_group', group_id: activeGroup.id }) });
                      setShowMembers(false);
                      setGroupId(0);
                      await load(0);
                    }}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    <LogOut size={13} /> Leave
                  </button>
                  {(data.isSuper || Number(activeGroup.created_by) === Number(data.me)) && (
                    <button
                      type="button"
                      onClick={async () => {
                        if (!(await confirmDialog('Delete this group and all its messages?'))) return;
                        await apiFetch('/api/chat', { method: 'POST', body: JSON.stringify({ action: 'delete_group', group_id: activeGroup.id }) });
                        setShowMembers(false);
                        setGroupId(0);
                        await load(0);
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-rose-200 bg-rose-50 py-1.5 text-xs font-semibold text-rose-700"
                    >
                      <Trash2 size={13} /> Delete Group
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SEARCH MODAL */}
      {showSearch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 w-full max-w-lg space-y-3 p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Search Messages</h3>
              <button type="button" onClick={() => setShowSearch(false)}><X size={16} /></button>
            </div>
            <form onSubmit={doSearch} className="flex gap-2">
              <input value={searchQ} onChange={(e) => setSearchQ(e.target.value)} placeholder="Type keyword (min 2 chars)..." className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 flex-1 text-xs" />
              <button type="submit" className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden">Search</button>
            </form>
            <div className="max-h-72 space-y-1.5 overflow-y-auto">
              {searchResults.length === 0 ? (
                <div className="text-zinc-500 dark:text-zinc-400 py-6 text-center text-xs">No matching messages.</div>
              ) : (
                searchResults.map((r: any) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setShowSearch(false);
                      setGroupId(Number(r.group_id));
                      load(Number(r.group_id));
                      setTimeout(() => jumpTo(Number(r.id)), 400);
                    }}
                    className="block w-full rounded-lg border border-slate-200 p-2.5 text-left text-xs hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                  >
                    <div className="flex justify-between font-semibold">
                      <span>{r.sender_name} <span className="text-zinc-500 dark:text-zinc-400 font-normal">in {r.group_name}</span></span>
                      <span className="text-zinc-500 dark:text-zinc-400 font-normal">{fdt(r.created_at)}</span>
                    </div>
                    <div className="mt-1 truncate text-slate-600 dark:text-slate-300">{r.body}</div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* FORWARD MODAL */}
      {forwardingMsg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 w-full max-w-sm space-y-3 p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Forward Message</h3>
              <button type="button" onClick={() => setForwardingMsg(null)}><X size={16} /></button>
            </div>
            <div className="max-h-56 space-y-1 overflow-y-auto">
              {(data.groups || []).map((g: any) => (
                <label key={g.id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-xs hover:bg-slate-50 dark:hover:bg-slate-800">
                  <input
                    type="checkbox"
                    checked={forwardTargets.includes(Number(g.id))}
                    onChange={() => setForwardTargets((p) => (p.includes(Number(g.id)) ? p.filter((x) => x !== Number(g.id)) : [...p, Number(g.id)]))}
                  />
                  <span>{g.display_name || g.name}</span>
                </label>
              ))}
            </div>
            <button type="button" disabled={forwardTargets.length === 0} onClick={doForward} className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden w-full">
              Forward ({forwardTargets.length})
            </button>
          </div>
        </div>
      )}
    </AppShell>
  );
}
