import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { handleApiError, need, requireUser } from '@/lib/perm';
import { Upload } from '@/lib/upload';
import { Purchase } from '@/lib/workflow';

export async function GET(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'documents', 'view', req);
    const purchaseId = Number(new URL(req.url).searchParams.get('purchase_id') || 0);
    const cond = purchaseId ? 'WHERE vd.purchase_id = ?' : '';
    const rows = await DB.all(
      `SELECT vd.*, dt.name AS doc_name, dt.is_required, p.purchase_code, c.name AS seller_name, vm.reg_no
       FROM vehicle_documents vd
       JOIN document_types dt ON dt.id = vd.document_type_id
       JOIN purchases p ON p.id = vd.purchase_id
       JOIN customers c ON c.id = p.customer_id
       LEFT JOIN vehicle_master vm ON vm.id = p.vehicle_id
       ${cond}
       ORDER BY vd.purchase_id DESC, dt.id LIMIT 300`,
      purchaseId ? [purchaseId] : []
    );
    return NextResponse.json({ ok: true, rows });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user, perms } = await requireUser();
    const ct = req.headers.get('content-type') || '';

    if (ct.includes('multipart/form-data')) {
      await need(user, perms, 'documents', 'create', req);
      const fd = await req.formData();
      const docId = Number(fd.get('id'));
      const file = fd.get('file') as File | null;
      if (!docId || !file) return NextResponse.json({ ok: false, error: 'Document ID and file are required.' }, { status: 422 });
      const attId = await Upload.store(file, 'document', docId, { category: 'vehicle_document', userId: user.id });
      await DB.update('vehicle_documents', { status: 'uploaded', attachment_id: attId }, 'id = ?', [docId]);
      return NextResponse.json({ ok: true, attachment_id: attId });
    }

    const body = await req.json();
    await need(user, perms, 'documents', 'approve', req);
    const id = Number(body.id);
    const doc = await DB.row<any>('SELECT * FROM vehicle_documents WHERE id = ?', [id]);
    if (!doc) return NextResponse.json({ ok: false, error: 'Document not found.' }, { status: 404 });
    await DB.update(
      'vehicle_documents',
      { status: body.status, remarks: body.remarks || null, verified_by: user.id },
      'id = ?',
      [id]
    );
    await Purchase.checkClosure(Number(doc.purchase_id), user.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
