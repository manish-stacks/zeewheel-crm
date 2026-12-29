import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { can, handleApiError, HttpError, requireUser } from '@/lib/perm';
import { auditLog } from '@/lib/audit';
import { readSafeStorageFile } from '@/lib/upload';

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user, perms } = await requireUser();
    const { id } = await context.params;
    const attId = Number(id);
    const att = await DB.row<any>('SELECT * FROM attachments WHERE id = ?', [attId]);
    if (!att) throw new HttpError(404, 'File not found.');

    if (att.entity_type === 'document' && !can(perms, 'documents', 'download')) {
      throw new HttpError(403, 'You do not have permission to download vehicle documents.');
    }

    const file = await readSafeStorageFile(att.file_path);
    if (!file) throw new HttpError(404, 'File missing on disk.');

    const dl = new URL(req.url).searchParams.get('dl') === '1';
    if (dl || att.entity_type === 'document') {
      await auditLog('download_file', att.entity_type, Number(att.entity_id), null, { file: att.original_name }, user.id, req);
    }

    return new NextResponse(new Uint8Array(file.data), {
      status: 200,
      headers: {
        'Content-Type': att.mime || 'application/octet-stream',
        'Content-Disposition': `${dl ? 'attachment' : 'inline'}; filename="${String(att.original_name || 'file').replace(/"/g, '')}"`,
        'Cache-Control': 'private, max-age=3600',
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
