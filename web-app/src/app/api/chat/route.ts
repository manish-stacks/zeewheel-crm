import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { ensureExtendedTables } from '@/lib/ensure-tables';
import { nowMySQL } from '@/lib/helpers';
import { handleApiError, isSuper, requireUser } from '@/lib/perm';

const EDIT_WINDOW_MS = 15 * 60 * 1000;

async function enrichMessages(messages: any[], meId: number) {
  if (!messages.length) return [];
  const ids = messages.map((m) => Number(m.id));
  const [inSql, inParams] = DB.in(ids);

  const reactions = await DB.all<any>(
    `SELECT r.message_id, r.user_id, r.emoji, u.name AS user_name
     FROM chat_message_reactions r
     JOIN users u ON u.id = r.user_id
     WHERE r.message_id IN ${inSql}
     ORDER BY r.id ASC`,
    inParams
  );
  const rxMap = new Map<number, any[]>();
  for (const rx of reactions) {
    const mid = Number(rx.message_id);
    if (!rxMap.has(mid)) rxMap.set(mid, []);
    rxMap.get(mid)!.push({
      user_id: Number(rx.user_id),
      emoji: rx.emoji,
      user_name: rx.user_name,
    });
  }

  const replyIds = Array.from(
    new Set(messages.map((m) => (m.reply_to_id ? Number(m.reply_to_id) : 0)).filter((x) => x > 0))
  );
  const replyMap = new Map<number, any>();
  if (replyIds.length > 0) {
    const [rSql, rParams] = DB.in(replyIds);
    const replies = await DB.all<any>(
      `SELECT m.id, m.body, m.is_deleted, m.attachment_name, u.name AS sender_name
       FROM chat_messages m
       JOIN users u ON u.id = m.sender_id
       WHERE m.id IN ${rSql}`,
      rParams
    );
    for (const rp of replies) replyMap.set(Number(rp.id), rp);
  }

  return messages.map((m) => {
    let mentions: any[] = [];
    if (m.mentions_json) {
      try {
        mentions = JSON.parse(m.mentions_json);
      } catch {
        mentions = [];
      }
    }
    const mid = Number(m.id);
    return {
      ...m,
      id: mid,
      group_id: Number(m.group_id),
      sender_id: Number(m.sender_id),
      is_mine: Number(m.sender_id) === meId,
      reactions: rxMap.get(mid) || [],
      reply_to: m.reply_to_id ? replyMap.get(Number(m.reply_to_id)) || null : null,
      mentions,
    };
  });
}

export async function GET(req: Request) {
  try {
    const { user } = await requireUser();
    await ensureExtendedTables();
    const sp = new URL(req.url).searchParams;
    const mode = sp.get('mode') || '';

    if (mode === 'search') {
      const q = String(sp.get('q') || '').trim();
      if (q.length < 2) return NextResponse.json({ ok: true, results: [] });
      const like = `%${q}%`;
      const results = await DB.all<any>(
        `SELECT m.id, m.group_id, m.body, m.created_at, u.name AS sender_name, g.name AS group_name, g.type AS group_type
         FROM chat_messages m
         JOIN chat_groups g ON g.id = m.group_id
         JOIN users u ON u.id = m.sender_id
         WHERE m.is_deleted = 0
           AND m.body LIKE ?
           AND NOT EXISTS (SELECT 1 FROM chat_message_deletions d WHERE d.message_id = m.id AND d.user_id = ?)
           AND (g.is_default = 1 OR EXISTS (SELECT 1 FROM chat_group_members gm WHERE gm.group_id = g.id AND gm.user_id = ?)${isSuper(user) ? ' OR 1=1' : ''})
         ORDER BY m.id DESC
         LIMIT 40`,
        [like, user.id, user.id]
      );
      return NextResponse.json({ ok: true, results });
    }

    const groupId = Number(sp.get('group_id') || 0);

    const groupsRaw = await DB.all<any>(
      `SELECT g.*,
              (SELECT COUNT(*) FROM chat_group_members gm WHERE gm.group_id = g.id) AS member_count,
              (SELECT cm.body FROM chat_messages cm
                WHERE cm.group_id = g.id
                  AND NOT EXISTS (SELECT 1 FROM chat_message_deletions d WHERE d.message_id = cm.id AND d.user_id = ?)
                ORDER BY cm.id DESC LIMIT 1) AS last_message,
              (SELECT cm.created_at FROM chat_messages cm WHERE cm.group_id = g.id ORDER BY cm.id DESC LIMIT 1) AS last_message_at,
              (SELECT gm2.last_read_at FROM chat_group_members gm2 WHERE gm2.group_id = g.id AND gm2.user_id = ? LIMIT 1) AS my_last_read_at
       FROM chat_groups g
       WHERE g.is_default = 1
          OR EXISTS (SELECT 1 FROM chat_group_members gm WHERE gm.group_id = g.id AND gm.user_id = ?)
          ${isSuper(user) ? 'OR 1=1' : ''}
       ORDER BY COALESCE(g.updated_at, g.created_at) DESC, g.is_default DESC, g.id ASC`,
      [user.id, user.id, user.id]
    );

    const groupIds = groupsRaw.map((g) => Number(g.id));
    const membersByGroup = new Map<number, any[]>();
    if (groupIds.length > 0) {
      const [gSql, gParams] = DB.in(groupIds);
      const memRows = await DB.all<any>(
        `SELECT gm.group_id, gm.user_id, gm.role AS chat_role, gm.typing_at, u.name, u.email, r.name AS role_name
         FROM chat_group_members gm
         JOIN users u ON u.id = gm.user_id
         JOIN roles r ON r.id = u.role_id
         WHERE gm.group_id IN ${gSql}
         ORDER BY u.name ASC`,
        gParams
      );
      for (const mr of memRows) {
        const gid = Number(mr.group_id);
        if (!membersByGroup.has(gid)) membersByGroup.set(gid, []);
        membersByGroup.get(gid)!.push({
          id: Number(mr.user_id),
          name: mr.name,
          email: mr.email,
          role_name: mr.role_name,
          chat_role: mr.chat_role || 'MEMBER',
          typing_at: mr.typing_at,
        });
      }
    }

    const groups = await Promise.all(
      groupsRaw.map(async (g) => {
        const gid = Number(g.id);
        const members = membersByGroup.get(gid) || [];
        let displayName = g.name;
        if (String(g.type).toUpperCase() === 'DIRECT') {
          const other = members.find((m) => m.id !== user.id);
          if (other) displayName = other.name;
        }
        const lastRead = g.my_last_read_at || '1970-01-01 00:00:00';
        const unread = Number(
          (await DB.val(
            `SELECT COUNT(*) FROM chat_messages
             WHERE group_id = ?
               AND sender_id != ?
               AND is_deleted = 0
               AND created_at > ?
               AND NOT EXISTS (SELECT 1 FROM chat_message_deletions d WHERE d.message_id = chat_messages.id AND d.user_id = ?)`,
            [gid, user.id, lastRead, user.id]
          )) || 0
        );
        return {
          ...g,
          id: gid,
          display_name: displayName,
          unread_count: gid === groupId ? 0 : unread,
          members,
        };
      })
    );

    const activeGroupId = groupId || (groups[0] ? Number(groups[0].id) : 0);
    let messages: any[] = [];
    let pinnedMessages: any[] = [];
    let typingUsers: any[] = [];

    if (activeGroupId) {
      // Mark as read when viewing the thread
      await DB.exec(
        `INSERT INTO chat_group_members (group_id, user_id, last_read_at)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE last_read_at = VALUES(last_read_at)`,
        [activeGroupId, user.id, nowMySQL()]
      );

      const rawMsgs = await DB.all<any>(
        `SELECT m.*, u.name AS sender_name, r.name AS sender_role
         FROM chat_messages m
         JOIN users u ON u.id = m.sender_id
         JOIN roles r ON r.id = u.role_id
         WHERE m.group_id = ?
           AND NOT EXISTS (SELECT 1 FROM chat_message_deletions d WHERE d.message_id = m.id AND d.user_id = ?)
         ORDER BY m.id ASC
         LIMIT 300`,
        [activeGroupId, user.id]
      );
      messages = await enrichMessages(rawMsgs, user.id);
      pinnedMessages = messages.filter((m) => m.is_pinned && !m.is_deleted);

      const activeMembers = membersByGroup.get(activeGroupId) || [];
      const cutoff = Date.now() - 6000;
      typingUsers = activeMembers.filter((m) => {
        if (m.id === user.id || !m.typing_at) return false;
        const ts = new Date(String(m.typing_at).replace(' ', 'T') + '+05:30').getTime();
        return !Number.isNaN(ts) && ts > cutoff;
      });
    }

    const users = await DB.all<any>(
      `SELECT u.id, u.name, u.email, r.name AS role_name
       FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE u.is_active = 1 AND u.deleted_at IS NULL
       ORDER BY u.name ASC`
    );

    return NextResponse.json({
      ok: true,
      groups,
      activeGroupId,
      messages,
      pinnedMessages,
      typingUsers,
      users,
      me: user.id,
      isSuper: isSuper(user),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user } = await requireUser();
    await ensureExtendedTables();
    const body = await req.json();
    const action = String(body.action || 'send');
    const now = nowMySQL();

    if (action === 'typing') {
      const gid = Number(body.group_id);
      if (gid) {
        await DB.exec(
          `INSERT INTO chat_group_members (group_id, user_id, typing_at)
           VALUES (?, ?, ?)
           ON DUPLICATE KEY UPDATE typing_at = VALUES(typing_at)`,
          [gid, user.id, now]
        );
      }
      return NextResponse.json({ ok: true });
    }

    if (action === 'create_group') {
      const type = String(body.type || 'GROUP').toUpperCase() === 'DIRECT' ? 'DIRECT' : 'GROUP';
      const memberIds: number[] = Array.isArray(body.member_ids)
        ? Array.from(new Set(body.member_ids.map(Number).filter((x: number) => x > 0 && x !== user.id)))
        : [];

      if (type === 'DIRECT') {
        if (memberIds.length !== 1) {
          return NextResponse.json({ ok: false, error: 'Select one employee for a direct message.' }, { status: 422 });
        }
        const otherId = memberIds[0];
        const existing = await DB.val<number>(
          `SELECT g.id FROM chat_groups g
           WHERE g.type = 'DIRECT'
             AND EXISTS (SELECT 1 FROM chat_group_members gm WHERE gm.group_id = g.id AND gm.user_id = ?)
             AND EXISTS (SELECT 1 FROM chat_group_members gm WHERE gm.group_id = g.id AND gm.user_id = ?)
             AND (SELECT COUNT(*) FROM chat_group_members gm WHERE gm.group_id = g.id) = 2
           LIMIT 1`,
          [user.id, otherId]
        );
        if (existing) {
          return NextResponse.json({ ok: true, group_id: Number(existing), existing: true });
        }
        const gid = await DB.insert('chat_groups', {
          name: 'Direct Message',
          type: 'DIRECT',
          is_default: 0,
          created_by: user.id,
          updated_at: now,
        });
        await DB.exec('INSERT IGNORE INTO chat_group_members (group_id, user_id, role, last_read_at) VALUES (?, ?, ?, ?)', [gid, user.id, 'MEMBER', now]);
        await DB.exec('INSERT IGNORE INTO chat_group_members (group_id, user_id, role) VALUES (?, ?, ?)', [gid, otherId, 'MEMBER']);
        return NextResponse.json({ ok: true, group_id: gid });
      }

      const name = String(body.name || '').trim();
      if (!name) return NextResponse.json({ ok: false, error: 'Group name is required.' }, { status: 422 });
      const gid = await DB.insert('chat_groups', {
        name,
        description: body.description || null,
        type: 'GROUP',
        is_default: 0,
        created_by: user.id,
        updated_at: now,
      });
      await DB.exec('INSERT IGNORE INTO chat_group_members (group_id, user_id, role, last_read_at) VALUES (?, ?, ?, ?)', [gid, user.id, 'ADMIN', now]);
      for (const uid of memberIds) {
        await DB.exec('INSERT IGNORE INTO chat_group_members (group_id, user_id, role) VALUES (?, ?, ?)', [gid, uid, 'MEMBER']);
      }
      return NextResponse.json({ ok: true, group_id: gid });
    }

    if (action === 'rename_group') {
      const gid = Number(body.group_id);
      const name = String(body.name || '').trim();
      if (!gid || !name) return NextResponse.json({ ok: false, error: 'Group name is required.' }, { status: 422 });
      await DB.update('chat_groups', { name, updated_at: now }, 'id = ?', [gid]);
      return NextResponse.json({ ok: true });
    }

    if (action === 'add_members') {
      const gid = Number(body.group_id);
      const ids: number[] = Array.isArray(body.member_ids) ? body.member_ids.map(Number).filter((x: number) => x > 0) : [];
      for (const uid of ids) {
        await DB.exec('INSERT IGNORE INTO chat_group_members (group_id, user_id, role) VALUES (?, ?, ?)', [gid, uid, 'MEMBER']);
      }
      return NextResponse.json({ ok: true });
    }

    if (action === 'remove_member') {
      const gid = Number(body.group_id);
      const uid = Number(body.user_id);
      if (gid && uid) {
        await DB.exec('DELETE FROM chat_group_members WHERE group_id = ? AND user_id = ?', [gid, uid]);
      }
      return NextResponse.json({ ok: true });
    }

    if (action === 'leave_group') {
      const gid = Number(body.group_id);
      const g = await DB.row<any>('SELECT is_default FROM chat_groups WHERE id = ?', [gid]);
      if (g?.is_default) {
        return NextResponse.json({ ok: false, error: 'Cannot leave the default All Team group.' }, { status: 422 });
      }
      await DB.exec('DELETE FROM chat_group_members WHERE group_id = ? AND user_id = ?', [gid, user.id]);
      return NextResponse.json({ ok: true });
    }

    if (action === 'delete_group') {
      const gid = Number(body.group_id);
      const g = await DB.row<any>('SELECT id, is_default, created_by FROM chat_groups WHERE id = ?', [gid]);
      if (!g || g.is_default) {
        return NextResponse.json({ ok: false, error: 'Cannot delete the default group.' }, { status: 422 });
      }
      if (!isSuper(user) && Number(g.created_by) !== user.id) {
        return NextResponse.json({ ok: false, error: 'Only the group creator or Super Admin can delete this group.' }, { status: 403 });
      }
      await DB.exec('DELETE FROM chat_messages WHERE group_id = ?', [gid]);
      await DB.exec('DELETE FROM chat_group_members WHERE group_id = ?', [gid]);
      await DB.exec('DELETE FROM chat_groups WHERE id = ? AND is_default = 0', [gid]);
      return NextResponse.json({ ok: true });
    }

    if (action === 'react') {
      const mid = Number(body.message_id);
      const emoji = String(body.emoji || '').trim();
      if (!mid || !emoji) return NextResponse.json({ ok: false, error: 'message_id and emoji required.' }, { status: 422 });
      const existing = await DB.val<number>(
        'SELECT id FROM chat_message_reactions WHERE message_id = ? AND user_id = ? AND emoji = ?',
        [mid, user.id, emoji]
      );
      if (existing) {
        await DB.exec('DELETE FROM chat_message_reactions WHERE id = ?', [existing]);
      } else {
        await DB.insert('chat_message_reactions', { message_id: mid, user_id: user.id, emoji });
      }
      return NextResponse.json({ ok: true });
    }

    if (action === 'pin') {
      const mid = Number(body.message_id);
      const cur = await DB.val<number>('SELECT is_pinned FROM chat_messages WHERE id = ?', [mid]);
      await DB.update('chat_messages', { is_pinned: cur ? 0 : 1 }, 'id = ?', [mid]);
      return NextResponse.json({ ok: true, pinned: !cur });
    }

    if (action === 'edit') {
      const mid = Number(body.message_id);
      const text = String(body.body || '').trim();
      if (!mid || !text) return NextResponse.json({ ok: false, error: 'Message text required.' }, { status: 422 });
      const msg = await DB.row<any>('SELECT sender_id, created_at, is_deleted FROM chat_messages WHERE id = ?', [mid]);
      if (!msg || msg.is_deleted) return NextResponse.json({ ok: false, error: 'Message not found.' }, { status: 404 });
      if (Number(msg.sender_id) !== user.id) {
        return NextResponse.json({ ok: false, error: 'You can only edit your own messages.' }, { status: 403 });
      }
      const ageMs = Date.now() - new Date(String(msg.created_at).replace(' ', 'T') + '+05:30').getTime();
      if (!Number.isNaN(ageMs) && ageMs > EDIT_WINDOW_MS) {
        return NextResponse.json({ ok: false, error: 'Messages can only be edited within 15 minutes.' }, { status: 422 });
      }
      await DB.update('chat_messages', { body: text, is_edited: 1, edited_at: now }, 'id = ?', [mid]);
      return NextResponse.json({ ok: true });
    }

    if (action === 'delete_message') {
      const mid = Number(body.message_id);
      const scope = String(body.scope || 'me');
      if (scope === 'everyone') {
        const msg = await DB.row<any>('SELECT sender_id FROM chat_messages WHERE id = ?', [mid]);
        if (!msg) return NextResponse.json({ ok: false, error: 'Message not found.' }, { status: 404 });
        if (Number(msg.sender_id) !== user.id && !isSuper(user)) {
          return NextResponse.json({ ok: false, error: 'You can only delete your own messages for everyone.' }, { status: 403 });
        }
        await DB.update(
          'chat_messages',
          { is_deleted: 1, body: 'This message was deleted', attachment_url: null, attachment_name: null, attachment_type: null, is_pinned: 0 },
          'id = ?',
          [mid]
        );
      } else {
        await DB.exec('INSERT IGNORE INTO chat_message_deletions (message_id, user_id) VALUES (?, ?)', [mid, user.id]);
      }
      return NextResponse.json({ ok: true });
    }

    if (action === 'forward') {
      const mid = Number(body.message_id);
      const targets: number[] = Array.isArray(body.group_ids) ? body.group_ids.map(Number).filter((x: number) => x > 0) : [];
      if (!mid || targets.length === 0) {
        return NextResponse.json({ ok: false, error: 'Select at least one chat to forward to.' }, { status: 422 });
      }
      const orig = await DB.row<any>('SELECT * FROM chat_messages WHERE id = ?', [mid]);
      if (!orig || orig.is_deleted) return NextResponse.json({ ok: false, error: 'Original message not found.' }, { status: 404 });
      for (const gid of targets) {
        await DB.insert('chat_messages', {
          group_id: gid,
          sender_id: user.id,
          body: orig.body,
          attachment_url: orig.attachment_url,
          attachment_type: orig.attachment_type,
          attachment_name: orig.attachment_name,
          forwarded_from_id: orig.id,
        });
        await DB.update('chat_groups', { updated_at: now }, 'id = ?', [gid]);
      }
      return NextResponse.json({ ok: true, count: targets.length });
    }

    // Default: send message
    const groupId = Number(body.group_id);
    const text = String(body.body || '').trim();
    const attachUrl = body.attachment_url ? String(body.attachment_url) : null;
    if (!groupId || (!text && !attachUrl)) {
      return NextResponse.json({ ok: false, error: 'Message text or attachment is required.' }, { status: 422 });
    }
    const mentions = Array.isArray(body.mentions) ? body.mentions : [];
    const id = await DB.insert('chat_messages', {
      group_id: groupId,
      sender_id: user.id,
      body: text,
      reply_to_id: body.reply_to_id ? Number(body.reply_to_id) : null,
      attachment_url: attachUrl,
      attachment_type: body.attachment_type ? String(body.attachment_type) : null,
      attachment_name: body.attachment_name ? String(body.attachment_name) : null,
      mentions_json: mentions.length > 0 ? JSON.stringify(mentions) : null,
    });
    await DB.update('chat_groups', { updated_at: now }, 'id = ?', [groupId]);
    await DB.exec(
      `INSERT INTO chat_group_members (group_id, user_id, last_read_at, typing_at)
       VALUES (?, ?, ?, NULL)
       ON DUPLICATE KEY UPDATE last_read_at = VALUES(last_read_at), typing_at = NULL`,
      [groupId, user.id, now]
    );
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return handleApiError(err);
  }
}
