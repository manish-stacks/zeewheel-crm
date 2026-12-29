import { NextResponse } from 'next/server';
import { ensureRow, handleApiError, need, requireUser } from '@/lib/perm';
import { Upload } from '@/lib/upload';

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'inspections', 'edit', req);
    const id = Number((await context.params).id);
    await ensureRow(user, 'inspections', 'inspections', id);

    const fd = await req.formData();
    const file = fd.get('file') as File | null;
    if (!file) return NextResponse.json({ ok: false, error: 'No file selected.' }, { status: 422 });
    const category = String(fd.get('category') || 'photo');
    const phase = fd.get('phase') ? String(fd.get('phase')) : null;
    const remarks = fd.get('remarks') ? String(fd.get('remarks')) : null;

    const attId = await Upload.store(file, 'inspection', id, {
      category,
      phase,
      remarks,
      userId: user.id,
    });
    return NextResponse.json({ ok: true, id: attId, url: `/api/files/${attId}` });
  } catch (err) {
    return handleApiError(err);
  }
}
