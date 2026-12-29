import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { ensureRow, handleApiError, HttpError, need, requireUser } from '@/lib/perm';
import { Lead } from '@/lib/workflow';
import { Upload } from '@/lib/upload';
import { computeGrade, gradeToOverallRating } from '@/lib/inspection-100';
import { nowMySQL, todayISO } from '@/lib/helpers';

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'inspections', 'view', req);
    const id = Number((await context.params).id);
    await ensureRow(user, 'inspections', 'inspections', id);

    const inspection = await DB.row<any>(
      `SELECT i.*, l.lead_code, l.reg_no AS lead_reg_no, l.mfg_year AS lead_mfg_year,
              l.km_driven AS lead_km_driven, l.vehicle_location AS lead_location,
              c.name AS customer_name, c.mobile, c.city,
              u.name AS inspector_name, u.id AS inspector_user_id,
              b.name AS brand_name, m.name AS model_name, v.name AS variant_name,
              ft.name AS fuel_name
       FROM inspections i
       JOIN leads l ON l.id = i.lead_id
       JOIN customers c ON c.id = l.customer_id
       LEFT JOIN users u ON u.id = i.inspector_id
       LEFT JOIN car_brands b ON b.id = COALESCE(i.brand_id, l.brand_id)
       LEFT JOIN car_models m ON m.id = COALESCE(i.model_id, l.model_id)
       LEFT JOIN car_variants v ON v.id = l.variant_id
       LEFT JOIN fuel_types ft ON ft.id = COALESCE(i.fuel_type_id, l.fuel_type_id)
       WHERE i.id = ?`,
      [id]
    );
    if (!inspection) throw new HttpError(404, 'Inspection not found.');

    const checklist = await DB.all<any>(
      `SELECT id, point_num, section, item, criteria, sort_order
       FROM inspection_checklist
       WHERE is_active = 1
       ORDER BY COALESCE(point_num, sort_order) ASC, id ASC`
    );

    const items = await DB.all<any>(
      `SELECT ii.*, ic.point_num, ic.section AS chk_section, ic.item AS chk_item, ic.criteria
       FROM inspection_items ii
       LEFT JOIN inspection_checklist ic ON ic.id = ii.checklist_id
       WHERE ii.inspection_id = ?
       ORDER BY COALESCE(ic.point_num, ii.id) ASC`,
      [id]
    );

    const attachments = await Upload.forEntity('inspection', id);
    return NextResponse.json({ ok: true, inspection, items, checklist, attachments });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { user, perms } = await requireUser();
    const id = Number((await context.params).id);
    await ensureRow(user, 'inspections', 'inspections', id);
    const cur = await DB.row<any>('SELECT * FROM inspections WHERE id = ?', [id]);
    if (!cur) throw new HttpError(404, 'Inspection not found.');
    const body = await req.json();

    if (body.action === 'reopen') {
      await need(user, perms, 'inspections', 'approve', req);
      await DB.update('inspections', { status: 'draft' }, 'id = ?', [id]);
      return NextResponse.json({ ok: true });
    }
    if (body.action === 'review') {
      await need(user, perms, 'inspections', 'approve', req);
      await DB.update(
        'inspections',
        { status: 'reviewed', reviewed_by: user.id, reviewed_at: nowMySQL() },
        'id = ?',
        [id]
      );
      return NextResponse.json({ ok: true });
    }

    await need(user, perms, 'inspections', 'edit', req);

    // Save 100-point checklist items safely
    let passedCount = Number(cur.passed_count || 0);
    let failedCount = Number(cur.failed_count || 0);

    if (Array.isArray(body.items)) {
      const checklistMeta = await DB.all<any>(
        'SELECT id, section, item FROM inspection_checklist WHERE is_active = 1'
      );
      const metaMap = new Map<number, { section: string; item: string }>();
      for (const cm of checklistMeta) {
        metaMap.set(Number(cm.id), { section: String(cm.section), item: String(cm.item) });
      }

      passedCount = 0;
      failedCount = 0;

      for (const item of body.items) {
        const cid = Number(item.checklist_id);
        if (!cid) continue;
        const meta = metaMap.get(cid);
        const rawStatus = String(item.item_status || '').toLowerCase();
        const itemStatus =
          rawStatus === 'pass' || rawStatus === 'ok'
            ? 'pass'
            : rawStatus === 'fail' || rawStatus === 'major'
              ? 'fail'
              : item.rating === 'ok'
                ? 'pass'
                : item.rating === 'major' || item.rating === 'minor'
                  ? 'fail'
                  : '';

        if (itemStatus === 'pass') passedCount++;
        else if (itemStatus === 'fail') failedCount++;

        const rating =
          itemStatus === 'pass'
            ? 'good'
            : itemStatus === 'fail'
              ? 'poor'
              : item.rating === 'good' || item.rating === 'average' || item.rating === 'poor' || item.rating === 'damaged' || item.rating === 'na'
                ? item.rating
                : item.rating === 'ok'
                  ? 'good'
                  : item.rating === 'minor'
                    ? 'average'
                    : item.rating === 'major'
                      ? 'poor'
                      : 'na';
        const existingId = await DB.val<number>(
          'SELECT id FROM inspection_items WHERE inspection_id = ? AND checklist_id = ? LIMIT 1',
          [id, cid]
        );
        const safeSection = (String(meta?.section || item.section || 'General').trim() || 'General').slice(0, 20);
        const safeItem = (String(meta?.item || item.item || `Check #${cid}`).trim() || `Check #${cid}`).slice(0, 80);
        const safeRemarks = item.remarks ? String(item.remarks).slice(0, 255) : null;
        if (existingId) {
          await DB.update(
            'inspection_items',
            {
              section: safeSection,
              item: safeItem,
              item_status: itemStatus || null,
              rating,
              remarks: safeRemarks,
            },
            'id = ?',
            [existingId]
          );
        } else {
          await DB.insert('inspection_items', {
            inspection_id: id,
            checklist_id: cid,
            section: safeSection,
            item: safeItem,
            item_status: itemStatus || null,
            rating,
            remarks: safeRemarks,
          });
        }
      }
    }

    const totalEvaluated = passedCount + failedCount;
    const autoGrade = totalEvaluated > 0 ? computeGrade(passedCount) : (cur.overall_grade || null);
    const overallGrade = body.overall_grade ? String(body.overall_grade).toUpperCase() : autoGrade;
    const overallRating =
      body.overall_rating || (overallGrade ? gradeToOverallRating(overallGrade) : cur.overall_rating);

    const updateData: Record<string, any> = {
      vehicle_title: body.vehicle_title !== undefined ? body.vehicle_title : cur.vehicle_title,
      reg_no: body.reg_no !== undefined ? body.reg_no : cur.reg_no,
      chassis_no: body.chassis_no !== undefined ? body.chassis_no : cur.chassis_no,
      engine_no: body.engine_no !== undefined ? body.engine_no : cur.engine_no,
      mfg_year_month: body.mfg_year_month !== undefined ? body.mfg_year_month : cur.mfg_year_month,
      reg_date: body.reg_date !== undefined ? body.reg_date : cur.reg_date,
      owner_count: body.owner_count !== undefined ? body.owner_count : cur.owner_count,
      inspection_date: body.inspection_date !== undefined ? body.inspection_date : (cur.inspection_date || todayISO()),
      odometer: body.odometer !== undefined ? (body.odometer ? Number(body.odometer) : null) : cur.odometer,
      overall_grade: overallGrade,
      overall_rating: overallRating,
      passed_count: passedCount,
      failed_count: failedCount,
      major_faults: body.major_faults !== undefined ? body.major_faults : cur.major_faults,
      final_recommendation: body.final_recommendation !== undefined ? body.final_recommendation : cur.final_recommendation,
      estimated_price: body.estimated_price !== undefined ? (body.estimated_price ? Number(body.estimated_price) : null) : cur.estimated_price,
      remarks: body.remarks !== undefined ? body.remarks : cur.remarks,
      damage_map: body.damage_map !== undefined ? JSON.stringify(body.damage_map) : cur.damage_map,
      lat: body.lat !== undefined ? (body.lat ? Number(body.lat) : null) : (body.gps_lat !== undefined ? (body.gps_lat ? Number(body.gps_lat) : null) : cur.lat),
      lng: body.lng !== undefined ? (body.lng ? Number(body.lng) : null) : (body.gps_lng !== undefined ? (body.gps_lng ? Number(body.gps_lng) : null) : cur.lng),
    };

    if (body.inspector_signature && String(body.inspector_signature).startsWith('data:image/png;base64,')) {
      updateData.inspector_signature = await Upload.storeDataUrl(body.inspector_signature, `insp-${id}`);
    }
    if (body.customer_signature && String(body.customer_signature).startsWith('data:image/png;base64,')) {
      updateData.customer_signature = await Upload.storeDataUrl(body.customer_signature, `cust-${id}`);
    }

    if (body.submit) {
      updateData.status = 'submitted';
      updateData.submitted_at = nowMySQL();
      if (!updateData.inspection_date) updateData.inspection_date = todayISO();

      const recLabel = updateData.final_recommendation ? ` · ${String(updateData.final_recommendation).toUpperCase()}` : '';
      const scoreText = `${passedCount}/100 Passed, ${failedCount}/100 Failed${overallGrade ? ` · Grade ${overallGrade}` : ''}${recLabel}`;
      await Lead.setStatus(
        Number(cur.lead_id),
        'inspection_completed',
        `100-Point Inspection ${cur.inspection_code} submitted (${scoreText})`,
        true,
        user.id
      );
      if (cur.booking_id) {
        await DB.update('bookings', { status: 'completed' }, 'id = ?', [cur.booking_id]);
      }
    }

    await DB.update('inspections', updateData, 'id = ?', [id]);
    return NextResponse.json({
      ok: true,
      passed_count: passedCount,
      failed_count: failedCount,
      overall_grade: overallGrade,
      status: updateData.status || cur.status,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
