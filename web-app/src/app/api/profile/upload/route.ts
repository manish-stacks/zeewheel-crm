import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { ensureExtendedTables } from '@/lib/ensure-tables';
import { can, handleApiError, isSuper, requireUser } from '@/lib/perm';
import { uploadEmployeeFile } from '@/lib/r2-storage';

const COL_MAP: Record<string, string> = {
  photo: 'photo_url',
  aadhaar: 'aadhaar_url',
  pan: 'pan_url',
};

export async function POST(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await ensureExtendedTables();

    const fd = await req.formData();
    const file = fd.get('file') as File | null;
    const kind = String(fd.get('type') || '').toLowerCase();
    const targetUserIdRaw = Number(fd.get('user_id') || 0);
    const isAdmin = isSuper(user) || can(perms, 'employees', 'edit');
    const targetUserId = targetUserIdRaw && isAdmin ? targetUserIdRaw : user.id;

    if (!file) {
      return NextResponse.json({ ok: false, error: 'Please select a file.' }, { status: 422 });
    }
    if (!COL_MAP[kind]) {
      return NextResponse.json({ ok: false, error: 'Invalid upload type.' }, { status: 422 });
    }
    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ ok: false, error: 'File must be under 5 MB.' }, { status: 422 });
    }

    const photoAllowed = ['image/jpeg', 'image/png', 'image/webp'];
    const docAllowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    const allowed = kind === 'photo' ? photoAllowed : docAllowed;
    if (file.type && !allowed.includes(file.type)) {
      return NextResponse.json(
        {
          ok: false,
          error: kind === 'photo'
            ? 'Profile photo must be JPG, PNG, or WebP.'
            : 'Document must be JPG, PNG, WebP, or PDF.',
        },
        { status: 422 }
      );
    }

    const uploaded = await uploadEmployeeFile(file, kind as 'photo' | 'aadhaar' | 'pan', targetUserId);
    const col = COL_MAP[kind];

    await DB.exec(
      `INSERT INTO employee_profiles (user_id, \`${col}\`)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE \`${col}\` = VALUES(\`${col}\`)`,
      [targetUserId, uploaded.url]
    );

    return NextResponse.json({
      ok: true,
      url: uploaded.url,
      storage: uploaded.storage,
      type: kind,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
