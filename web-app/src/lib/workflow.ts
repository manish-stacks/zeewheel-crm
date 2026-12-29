import { DB } from './db';
import { auditLog, nextId } from './audit';
import { notifyUsers } from './notify';
import { cleanMobile, cleanReg, fdt, label, nn, nowMySQL, setting, todayISO, vehicleLabel } from './helpers';

// ------------------------------------------------------------------ Lead
export const Lead = {
  async activity(leadId: number, type: string, title: string, details: string | null = null, userId: number | null = null) {
    await DB.insert('lead_activities', {
      lead_id: leadId,
      user_id: userId,
      type,
      title: title.slice(0, 200),
      details,
    });
  },

  async statusId(slug: string): Promise<number | null> {
    const v = await DB.val<number>('SELECT id FROM lead_statuses WHERE slug = ?', [slug]);
    return v ? Number(v) : null;
  },

  async setStatus(
    leadId: number,
    status: string | number,
    note: string | null = null,
    force = false,
    userId: number | null = null
  ): Promise<boolean> {
    const newSt =
      typeof status === 'number'
        ? await DB.row<any>('SELECT * FROM lead_statuses WHERE id = ?', [status])
        : await DB.row<any>('SELECT * FROM lead_statuses WHERE slug = ?', [status]);
    if (!newSt) return false;
    const cur = await DB.row<any>(
      'SELECT s.* FROM leads l JOIN lead_statuses s ON s.id = l.status_id WHERE l.id = ?',
      [leadId]
    );
    if (!cur || Number(cur.id) === Number(newSt.id)) return false;
    if (!force && (cur.stage !== 'open' || Number(newSt.sort_order) < Number(cur.sort_order))) return false;
    await DB.update('leads', { status_id: newSt.id }, 'id = ?', [leadId]);
    await Lead.activity(leadId, 'status', `Status changed: ${cur.name} → ${newSt.name}`, note, userId);
    await auditLog('lead_status', 'lead', leadId, { status: cur.name }, { status: newSt.name }, userId);
    return true;
  },

  async assign(
    leadId: number,
    toUser: number | null,
    method = 'manual',
    reason: string | null = null,
    actorId: number | null = null
  ): Promise<void> {
    const lead = await DB.row<any>(
      `SELECT l.id, l.lead_code, l.assigned_to, c.name AS customer_name, b.name AS brand_name, m.name AS model_name
       FROM leads l
       JOIN customers c ON c.id = l.customer_id
       LEFT JOIN car_brands b ON b.id = l.brand_id
       LEFT JOIN car_models m ON m.id = l.model_id
       WHERE l.id = ?`,
      [leadId]
    );
    if (!lead || Number(lead.assigned_to || 0) === Number(toUser || 0)) return;
    const tl = toUser ? await DB.val<number>('SELECT team_leader_id FROM users WHERE id = ?', [toUser]) : null;
    await DB.update('leads', { assigned_to: toUser, team_leader_id: tl ?? null }, 'id = ?', [leadId]);
    await DB.insert('lead_assignments', {
      lead_id: leadId,
      from_user_id: lead.assigned_to,
      to_user_id: toUser,
      assigned_by: actorId,
      method,
      reason,
    });
    const names = await DB.pairs<string>('SELECT id, name FROM users WHERE id IN (?, ?)', [
      Number(lead.assigned_to || 0),
      Number(toUser || 0),
    ]);
    const fromName = names[String(lead.assigned_to)] || 'Unassigned';
    const toName = names[String(toUser)] || 'Unassigned';
    await Lead.activity(
      leadId,
      'assigned',
      `${lead.assigned_to ? 'Reassigned' : 'Assigned'}: ${fromName} → ${toName}`,
      reason,
      actorId
    );
    if (toUser) {
      await Lead.setStatus(leadId, 'assigned', null, false, actorId);
      await notifyUsers(
        [toUser],
        'lead_assigned',
        { lead_code: lead.lead_code, customer_name: lead.customer_name, vehicle: vehicleLabel(lead) },
        `/leads/${leadId}`
      );
    }
  },

  async duplicates(mobile?: string | null, reg?: string | null, excludeId?: number | null) {
    const conds: string[] = [];
    const params: unknown[] = [];
    const m = cleanMobile(mobile);
    if (m) {
      conds.push('(c.mobile = ? OR c.alt_mobile = ? OR c.whatsapp = ?)');
      params.push(m, m, m);
    }
    const r = cleanReg(reg);
    if (r) {
      conds.push('l.reg_no = ?');
      params.push(r);
    }
    if (conds.length === 0) return [];
    let sql = `SELECT l.id, l.lead_code, l.reg_no, l.created_at, c.name, c.mobile, s.name AS status_name, u.name AS assignee
               FROM leads l
               JOIN customers c ON c.id = l.customer_id
               JOIN lead_statuses s ON s.id = l.status_id
               LEFT JOIN users u ON u.id = l.assigned_to
               WHERE l.deleted_at IS NULL AND l.merged_into IS NULL AND (${conds.join(' OR ')})`;
    if (excludeId) {
      sql += ' AND l.id <> ?';
      params.push(excludeId);
    }
    return DB.all(`${sql} ORDER BY l.id DESC LIMIT 10`, params);
  },

  async autoAssignee(sourceId?: number | null, branchId?: number | null, area?: string | null): Promise<number | null> {
    const rules = await DB.all<any>('SELECT * FROM assignment_rules WHERE is_active = 1 ORDER BY priority, id');
    for (const r of rules) {
      let match = true;
      if (r.rule_type === 'source') match = Boolean(sourceId && Number(r.source_id) === Number(sourceId));
      else if (r.rule_type === 'branch') match = Boolean(branchId && Number(r.branch_id) === Number(branchId));
      else if (r.rule_type === 'area') {
        match = Boolean(area && r.area_keyword && area.toLowerCase().includes(String(r.area_keyword).toLowerCase()));
      }
      if (!match) continue;
      let ids = String(r.user_ids || '')
        .split(',')
        .map((x) => Number(x.trim()))
        .filter((x) => x > 0);
      if (ids.length === 0) continue;
      const [inSql, p] = DB.in(ids);
      const active = new Set(
        (await DB.col<number>(`SELECT id FROM users WHERE id IN ${inSql} AND is_active = 1 AND deleted_at IS NULL`, p)).map(Number)
      );
      ids = ids.filter((id) => active.has(id));
      if (ids.length === 0) continue;
      if (r.rule_type === 'employee') return ids[0];
      const pick = ids[Number(r.rr_pointer || 0) % ids.length];
      await DB.exec('UPDATE assignment_rules SET rr_pointer = rr_pointer + 1 WHERE id = ?', [r.id]);
      return pick;
    }

    // Fallback: auto round-robin to active Sales Executive / Lead Manager users when enabled
    const enabled = await setting('auto_assign_sales_exec', '1');
    if (enabled === '1') {
      const agents = (
        await DB.col<number>(
          `SELECT u.id FROM users u JOIN roles r ON r.id = u.role_id
           WHERE u.is_active = 1 AND u.deleted_at IS NULL
             AND r.slug = 'sales_exec'
           ORDER BY u.id ASC`
        )
      ).map(Number);
      if (agents.length > 0) {
        const ptr = Number((await setting('sales_exec_rr_pointer', 0)) || 0);
        const pick = agents[ptr % agents.length];
        await DB.exec(
          "INSERT INTO system_settings (setting_key, setting_value) VALUES ('sales_exec_rr_pointer', ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)",
          [String(ptr + 1)]
        );
        return pick;
      }
    }

    return null;
  },

  async create(d: Record<string, any>, method = 'manual', actorId: number | null = null): Promise<[number, string]> {
    return DB.tx(async () => {
      const mobile = cleanMobile(d.mobile);
      const cust = await DB.row<{ id: number }>('SELECT id FROM customers WHERE mobile = ? ORDER BY id DESC LIMIT 1', [mobile]);
      const custData: Record<string, any> = {
        name: d.customer_name || 'Unknown',
        mobile,
        alt_mobile: nn(cleanMobile(d.alt_mobile)),
        whatsapp: nn(cleanMobile(d.whatsapp)) || mobile,
        email: nn(d.email),
        customer_type: nn(d.customer_type) || 'individual',
        preferred_time: nn(d.preferred_time),
        city: nn(d.city),
      };
      let custId: number;
      if (cust) {
        await DB.update('customers', custData, 'id = ?', [cust.id]);
        custId = Number(cust.id);
      } else {
        custId = await DB.insert('customers', custData);
      }

      const code = await nextId('lead');
      const statusId = await Lead.statusId('new');
      const priority = ['high', 'medium', 'low'].includes(d.priority) ? d.priority : 'medium';

      const leadData = {
        lead_code: code,
        customer_id: custId,
        source_id: nn(d.source_id),
        campaign: nn(d.campaign),
        ad_set: nn(d.ad_set),
        ad_name: nn(d.ad_name),
        branch_id: nn(d.branch_id),
        status_id: statusId,
        priority,
        reg_no: cleanReg(d.reg_no),
        brand_id: nn(d.brand_id),
        model_id: nn(d.model_id),
        variant_id: nn(d.variant_id),
        mfg_year: nn(d.mfg_year),
        reg_year: nn(d.reg_year),
        fuel_type_id: nn(d.fuel_type_id),
        transmission_id: nn(d.transmission_id),
        category_id: nn(d.category_id),
        km_driven: nn(d.km_driven),
        vehicle_condition: nn(d.vehicle_condition),
        insurance_status: nn(d.insurance_status),
        rc_available: nn(d.rc_available),
        vehicle_location: nn(d.vehicle_location),
        area: nn(d.area),
        expected_price: nn(d.expected_price),
        customer_remarks: nn(d.customer_remarks),
        internal_notes: nn(d.internal_notes),
        custom_data: d.custom_data ? JSON.stringify(d.custom_data) : null,
        next_followup_at: nn(d.next_followup_at),
        created_by: actorId,
      };
      const id = await DB.insert('leads', leadData);
      const src = leadData.source_id
        ? await DB.val<string>('SELECT name FROM lead_sources WHERE id = ?', [leadData.source_id])
        : null;
      await Lead.activity(
        id,
        'created',
        `Lead created${src ? ` from ${src}` : ''}${method !== 'manual' ? ` (${method})` : ''}`,
        leadData.campaign ? `Campaign: ${leadData.campaign}` : null,
        actorId
      );
      await auditLog('create', 'lead', id, null, { lead_code: code, method }, actorId);

      let assignee: number | null = nn(d.assigned_to) ? Number(d.assigned_to) : null;
      let how = method === 'manual' ? 'manual' : method === 'import' ? 'import' : 'api';
      if (!assignee) {
        assignee = await Lead.autoAssignee(
          leadData.source_id ? Number(leadData.source_id) : null,
          leadData.branch_id ? Number(leadData.branch_id) : null,
          leadData.area || leadData.vehicle_location
        );
        how = 'auto';
      }
      if (assignee) {
        await Lead.assign(id, assignee, how, null, actorId);
      }
      if (leadData.next_followup_at) {
        await DB.insert('followups', {
          lead_id: id,
          user_id: assignee || actorId,
          due_at: leadData.next_followup_at,
          notes: 'First follow-up',
          created_by: actorId,
        });
      }
      return [id, code];
    });
  },

  async syncNextFollowup(leadId: number) {
    const next = await DB.val<string>(
      "SELECT MIN(due_at) FROM followups WHERE lead_id = ? AND status = 'pending'",
      [leadId]
    );
    await DB.update('leads', { next_followup_at: next ?? null }, 'id = ?', [leadId]);
  },

  async autoInspector(branchId?: number | null): Promise<number | null> {
    let ids = (
      await DB.col<number>(
        `SELECT u.id FROM users u JOIN roles r ON r.id = u.role_id
         WHERE u.is_active = 1 AND u.deleted_at IS NULL
           AND r.slug = 'inspector'
           ${branchId ? 'AND (u.branch_id = ? OR u.branch_id IS NULL)' : ''}
         ORDER BY u.id ASC`,
        branchId ? [branchId] : []
      )
    ).map(Number);
    if (ids.length === 0 && branchId) {
      ids = (
        await DB.col<number>(
          `SELECT u.id FROM users u JOIN roles r ON r.id = u.role_id
           WHERE u.is_active = 1 AND u.deleted_at IS NULL
             AND r.slug = 'inspector'
           ORDER BY u.id ASC`
        )
      ).map(Number);
    }
    if (ids.length === 0) return null;
    const ptr = Number((await setting('inspector_rr_pointer', 0)) || 0);
    const pick = ids[ptr % ids.length];
    await DB.exec(
      "INSERT INTO system_settings (setting_key, setting_value) VALUES ('inspector_rr_pointer', ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)",
      [String(ptr + 1)]
    );
    return pick;
  },
};

// ------------------------------------------------------------------ Booking
export const Booking = {
  ACTIVE: ['requested', 'confirmed', 'inspector_assigned', 'on_the_way', 'reached', 'started'],

  async clash(
    inspectorId: number | null,
    date: string,
    time: string,
    durationMin: number,
    excludeId?: number | null
  ) {
    if (!inspectorId) return null;
    const toMin = (t: string) => {
      const [h, m] = t.split(':').map(Number);
      return (h || 0) * 60 + (m || 0);
    };
    const start = toMin(time);
    const end = start + durationMin;
    const [inSql, p] = DB.in(Booking.ACTIVE);
    const sql = `SELECT id, booking_code, inspection_time, duration_min
                 FROM bookings
                 WHERE inspector_id = ? AND inspection_date = ? AND status IN ${inSql}${excludeId ? ' AND id <> ?' : ''}`;
    const rows = await DB.all<any>(sql, [inspectorId, date, ...p, ...(excludeId ? [excludeId] : [])]);
    for (const r of rows) {
      const s = toMin(String(r.inspection_time));
      const e = s + Number(r.duration_min || 60);
      if (start < e && end > s) return r;
    }
    return null;
  },

  async history(
    id: number,
    from: string | null,
    to: string | null,
    oldSlot: string | null = null,
    newSlot: string | null = null,
    note: string | null = null,
    userId: number | null = null
  ) {
    await DB.insert('booking_history', {
      booking_id: id,
      user_id: userId,
      from_status: from,
      to_status: to,
      old_slot: oldSlot,
      new_slot: newSlot,
      note,
    });
  },
};

// ------------------------------------------------------------------ Purchase
export const Purchase = {
  async totals(id: number) {
    const p = await DB.row<any>(
      'SELECT approved_price, negotiated_price, quoted_price, booking_amount FROM purchases WHERE id = ?',
      [id]
    );
    const sums = await DB.pairs<number>(
      "SELECT payment_type, SUM(amount) FROM purchase_payments WHERE purchase_id = ? AND status = 'approved' GROUP BY payment_type",
      [id]
    );
    const pending = Number(
      (await DB.val(
        "SELECT COALESCE(SUM(amount),0) FROM purchase_payments WHERE purchase_id = ? AND status = 'pending' AND payment_type <> 'refund'",
        [id]
      )) || 0
    );
    const booking = Number(sums.booking || 0);
    const advance = Number(sums.advance || 0);
    const balance = Number(sums.balance || 0);
    const refund = Number(sums.refund || 0);
    const paid = booking + advance + balance;
    const price = Number(p?.approved_price ?? p?.negotiated_price ?? 0);
    const net_paid = paid - refund;
    return {
      price,
      booking,
      advance,
      balance,
      paid,
      refund,
      net_paid,
      pending,
      outstanding: Math.max(0, price - net_paid),
    };
  },

  async refresh(id: number, actorId: number | null = null) {
    const p = await DB.row<any>('SELECT * FROM purchases WHERE id = ?', [id]);
    if (!p || ['cancelled', 'draft', 'pending_approval', 'rejected'].includes(p.status)) return;
    const t = await Purchase.totals(id);
    const hasInv = Boolean(await DB.val('SELECT 1 FROM inventory WHERE purchase_id = ?', [id]));
    let status = 'approved';
    if (t.price > 0 && t.net_paid >= t.price && hasInv) status = 'completed';
    else if (t.price > 0 && t.net_paid >= t.price) status = 'paid';
    else if (t.net_paid > 0 && t.net_paid <= t.booking) status = 'booked';
    else if (t.net_paid > 0) status = 'part_paid';

    if (status !== p.status) {
      await DB.update('purchases', { status }, 'id = ?', [id]);
      await Lead.activity(Number(p.lead_id), 'purchase', `Purchase ${p.purchase_code} → ${label(status)}`, null, actorId);
    }
    const leadStatus =
      status === 'booked'
        ? 'booking_confirmed'
        : status === 'part_paid'
          ? 'payment_pending'
          : status === 'paid' || status === 'completed'
            ? 'purchased'
            : null;
    if (leadStatus) await Lead.setStatus(Number(p.lead_id), leadStatus, null, false, actorId);
    if (status === 'completed') await Commission.onPurchase(id);
  },

  async priceChange(id: number, field: string, oldVal: unknown, newVal: unknown, reason: string | null, userId: number | null) {
    if (Number(oldVal || 0) === Number(newVal || 0)) return;
    await DB.insert('purchase_price_history', {
      purchase_id: id,
      field,
      old_value: oldVal ?? null,
      new_value: newVal ?? null,
      reason,
      user_id: userId,
    });
  },

  async pendingDocs(id: number): Promise<number> {
    const v = await DB.val(
      `SELECT COUNT(*) FROM vehicle_documents vd
       JOIN document_types dt ON dt.id = vd.document_type_id
       WHERE vd.purchase_id = ? AND dt.is_required = 1 AND vd.status NOT IN ('verified','not_applicable')`,
      [id]
    );
    return Number(v || 0);
  },

  async checkClosure(id: number, actorId: number | null = null) {
    const p = await DB.row<any>('SELECT lead_id, purchase_code FROM purchases WHERE id = ?', [id]);
    if (!p || !(await DB.val('SELECT 1 FROM inventory WHERE purchase_id = ?', [id]))) return;
    if ((await Purchase.pendingDocs(id)) === 0) {
      await Lead.setStatus(Number(p.lead_id), 'closed_won', 'Vehicle received and all required documents verified', false, actorId);
    } else {
      await Lead.setStatus(Number(p.lead_id), 'documentation_pending', null, false, actorId);
    }
  },
};

// ------------------------------------------------------------------ Inventory
export const Inventory = {
  COST_TYPES: {
    repair: 'Repair',
    transport: 'Transportation',
    documentation: 'Documentation',
    fuel: 'Fuel',
    pickup: 'Pickup',
    other: 'Other',
  } as Record<string, string>,

  DEDUCTION_TYPES: {
    commission: 'Employee commission (paid out)',
    dealer_commission: 'Dealer commission',
  } as Record<string, string>,

  async createFromPurchase(
    purchaseId: number,
    branchId?: number | null,
    location?: string | null,
    actorId: number | null = null
  ): Promise<number> {
    return DB.tx(async () => {
      const existing = await DB.val<number>('SELECT id FROM inventory WHERE purchase_id = ? FOR UPDATE', [purchaseId]);
      if (existing) return Number(existing);
      const p = await DB.row<any>(
        `SELECT p.*, i.odometer FROM purchases p LEFT JOIN inspections i ON i.id = p.inspection_id WHERE p.id = ?`,
        [purchaseId]
      );
      if (!p || p.status === 'cancelled') throw new Error('Purchase is cancelled or missing.');
      const code = await nextId('stock');
      const id = await DB.insert('inventory', {
        stock_code: code,
        purchase_id: purchaseId,
        vehicle_id: p.vehicle_id,
        branch_id: branchId || p.branch_id,
        location: location || null,
        odometer: p.odometer ?? null,
        purchase_price: p.approved_price ?? p.negotiated_price,
        status: 'received',
        purchase_date: p.purchase_date || todayISO(),
        entry_date: todayISO(),
      });
      await DB.insert('inventory_history', {
        inventory_id: id,
        user_id: actorId,
        action: 'created',
        details: `Stock ${code} created from purchase ${p.purchase_code}`,
      });
      await Lead.activity(Number(p.lead_id), 'inventory', `Vehicle added to inventory as ${code}`, null, actorId);
      await Lead.setStatus(Number(p.lead_id), 'picked_up', null, false, actorId);
      await auditLog('create', 'inventory', id, null, { stock_code: code, purchase_id: purchaseId }, actorId);
      await Purchase.refresh(purchaseId, actorId);
      await Purchase.checkClosure(purchaseId, actorId);
      return id;
    });
  },

  async costs(invId: number) {
    const inv = await DB.row<any>('SELECT purchase_price FROM inventory WHERE id = ?', [invId]);
    const by = await DB.pairs<number>(
      'SELECT expense_type, SUM(amount) FROM vehicle_expenses WHERE inventory_id = ? GROUP BY expense_type',
      [invId]
    );
    const out: Record<string, number> = { purchase: Number(inv?.purchase_price || 0) };
    let exp = 0;
    for (const k of Object.keys(Inventory.COST_TYPES)) {
      out[k] = Number(by[k] || 0);
      exp += out[k];
    }
    out.expenses = exp;
    out.investment = out.purchase + exp;
    out.commission = Number(by.commission || 0);
    out.dealer_commission = Number(by.dealer_commission || 0);
    return out;
  },

  async log(id: number, action: string, details: string, userId: number | null = null) {
    await DB.insert('inventory_history', { inventory_id: id, user_id: userId, action, details });
  },
};

// ------------------------------------------------------------------ Sale
export const Sale = {
  async totals(saleId: number) {
    const s = await DB.row<any>('SELECT final_price FROM sales WHERE id = ?', [saleId]);
    const sums = await DB.pairs<number>(
      "SELECT payment_type, SUM(amount) FROM sale_payments WHERE sale_id = ? AND status = 'approved' GROUP BY payment_type",
      [saleId]
    );
    const token = Number(sums.token || 0);
    const advance = Number(sums.advance || 0);
    const balance = Number(sums.balance || 0);
    const refund = Number(sums.refund || 0);
    const received = token + advance + balance;
    const price = Number(s?.final_price || 0);
    const net_received = received - refund;
    return {
      price,
      token,
      received,
      refund,
      net_received,
      outstanding: Math.max(0, price - net_received),
    };
  },

  async profit(invId: number, salePrice: number | null = null, saleId: number | null = null) {
    const c = await Inventory.costs(invId);
    const gross = salePrice !== null ? salePrice - c.investment : null;
    const purchaseId = Number((await DB.val('SELECT purchase_id FROM inventory WHERE id = ?', [invId])) || 0);
    let accrued = Number(
      (await DB.val(
        "SELECT COALESCE(SUM(amount),0) FROM commissions WHERE source_type = 'purchase' AND source_id = ? AND status <> 'cancelled'",
        [purchaseId]
      )) || 0
    );
    if (saleId) {
      accrued += Number(
        (await DB.val(
          "SELECT COALESCE(SUM(amount),0) FROM commissions WHERE source_type = 'sale' AND source_id = ? AND status <> 'cancelled'",
          [saleId]
        )) || 0
      );
    }
    const deductions = c.commission + c.dealer_commission + accrued;
    const net = gross !== null ? gross - deductions : null;
    const margin = gross !== null && salePrice && salePrice > 0 && net !== null ? Math.round((net / salePrice) * 10000) / 100 : null;
    return {
      ...c,
      investment: Number(c.investment || 0),
      purchase: Number(c.purchase || 0),
      expenses: Number(c.expenses || 0),
      commission: Number(c.commission || 0),
      dealer_commission: Number(c.dealer_commission || 0),
      sale: salePrice,
      gross,
      accrued_commission: accrued,
      deductions,
      net,
      margin,
    };
  },

  async refresh(saleId: number) {
    const s = await DB.row<any>('SELECT * FROM sales WHERE id = ?', [saleId]);
    if (!s || ['cancelled', 'delivered'].includes(s.status)) return;
    const t = await Sale.totals(saleId);
    let status = 'booked';
    if (t.price > 0 && t.net_received >= t.price) status = 'paid';
    else if (t.net_received > t.token) status = 'payment_pending';
    if (status !== s.status) await DB.update('sales', { status }, 'id = ?', [saleId]);
    if (s.resale_lead_id) {
      const rl = status === 'paid' ? 'payment_completed' : status === 'payment_pending' ? 'payment_pending' : 'booked';
      await DB.update('resale_leads', { status: rl }, 'id = ?', [s.resale_lead_id]);
    }
  },
};

// ------------------------------------------------------------------ Commission
export const Commission = {
  async award(userId: number, rule: any, src: string, srcId: number, amount: number, note: string) {
    if (amount <= 0) return;
    await DB.exec(
      'INSERT IGNORE INTO commissions (user_id, rule_id, source_type, source_id, period, amount, notes) VALUES (?,?,?,?,?,?,?)',
      [userId, rule.id, src, srcId, todayISO().slice(0, 7), Math.round(amount * 100) / 100, note]
    );
  },

  async eligible(rule: any, candidates: (number | null | undefined)[]): Promise<number[]> {
    const unique = Array.from(new Set(candidates.filter((x): x is number => Boolean(x)).map(Number)));
    const out: number[] = [];
    for (const uid of unique) {
      if (rule.user_id && Number(rule.user_id) !== uid) continue;
      if (rule.role_id) {
        const rid = Number(await DB.val('SELECT role_id FROM users WHERE id = ?', [uid]));
        if (rid !== Number(rule.role_id)) continue;
      }
      out.push(uid);
    }
    return out;
  },

  async onPurchase(purchaseId: number) {
    const p = await DB.row<any>(
      'SELECT p.purchase_code, p.purchase_manager_id, p.inspector_id, l.assigned_to FROM purchases p JOIN leads l ON l.id = p.lead_id WHERE p.id = ?',
      [purchaseId]
    );
    if (!p) return;
    const rules = await DB.all<any>("SELECT * FROM commission_rules WHERE is_active = 1 AND rule_type = 'per_purchase'");
    for (const r of rules) {
      for (const uid of await Commission.eligible(r, [p.purchase_manager_id, p.inspector_id, p.assigned_to])) {
        await Commission.award(uid, r, 'purchase', purchaseId, Number(r.amount), `Purchase ${p.purchase_code}`);
      }
    }
  },

  async onSale(saleId: number) {
    const s = await DB.row<any>(
      'SELECT sale_code, sales_exec_id, inventory_id, final_price FROM sales WHERE id = ?',
      [saleId]
    );
    if (!s) return;
    for (const r of await DB.all<any>("SELECT * FROM commission_rules WHERE is_active = 1 AND rule_type = 'per_sale'")) {
      for (const uid of await Commission.eligible(r, [s.sales_exec_id])) {
        await Commission.award(uid, r, 'sale', saleId, Number(r.amount), `Sale ${s.sale_code}`);
      }
    }
    const c = await Inventory.costs(Number(s.inventory_id));
    const gross = Number(s.final_price) - c.investment;
    if (gross > 0) {
      for (const r of await DB.all<any>("SELECT * FROM commission_rules WHERE is_active = 1 AND rule_type = 'profit_percent'")) {
        for (const uid of await Commission.eligible(r, [s.sales_exec_id])) {
          await Commission.award(
            uid,
            r,
            'sale',
            saleId,
            (gross * Number(r.percent)) / 100,
            `${r.percent}% of gross profit on ${s.sale_code}`
          );
        }
      }
    }
  },

  async runTargets(period: string): Promise<number> {
    let added = 0;
    const rules = await DB.all<any>("SELECT * FROM commission_rules WHERE is_active = 1 AND rule_type = 'target_bonus'");
    for (const r of rules) {
      const users = r.user_id
        ? [Number(r.user_id)]
        : (
            await DB.col<number>(
              `SELECT id FROM users WHERE is_active = 1${r.role_id ? ` AND role_id = ${Number(r.role_id)}` : ''}`
            )
          ).map(Number);
      for (const uid of users) {
        const count =
          Number(
            (await DB.val(
              "SELECT COUNT(*) FROM purchases WHERE purchase_manager_id = ? AND status = 'completed' AND DATE_FORMAT(purchase_date,'%Y-%m') = ?",
              [uid, period]
            )) || 0
          ) +
          Number(
            (await DB.val(
              "SELECT COUNT(*) FROM sales WHERE sales_exec_id = ? AND status = 'delivered' AND DATE_FORMAT(delivered_at,'%Y-%m') = ?",
              [uid, period]
            )) || 0
          );
        if (count >= Number(r.target_count)) {
          const res = await DB.exec(
            'INSERT IGNORE INTO commissions (user_id, rule_id, source_type, source_id, period, amount, notes) VALUES (?,?,?,?,?,?,?)',
            [uid, r.id, 'target', Number(period.replace('-', '')), period, r.amount, `Target of ${r.target_count} met (${count}) in ${period}`]
          );
          added += Number(res.affectedRows || 0);
        }
      }
    }
    return added;
  },
};

// ------------------------------------------------------------------ Automation
export async function runAutomationTick(force = false) {
  try {
    const last = Number((await setting('automation_last_run', 0)) || 0);
    const nowSec = Math.floor(Date.now() / 1000);
    if (!force && nowSec - last < 600) return;
    await DB.exec(
      "INSERT INTO system_settings (setting_key, setting_value) VALUES ('automation_last_run', ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)",
      [String(nowSec)]
    );
    const due = await DB.all<any>(
      `SELECT f.id, f.user_id, f.due_at, f.lead_id, l.lead_code, c.name
       FROM followups f
       JOIN leads l ON l.id = f.lead_id
       JOIN customers c ON c.id = l.customer_id
       WHERE f.status = 'pending' AND f.reminded_at IS NULL AND f.due_at <= NOW() + INTERVAL 30 MINUTE AND l.deleted_at IS NULL
       LIMIT 500`
    );
    for (const f of due) {
      await notifyUsers(
        [Number(f.user_id)],
        'followup_due',
        { customer_name: f.name, lead_code: f.lead_code, due_at: fdt(f.due_at) },
        `/leads/${f.lead_id}`
      );
      await DB.update('followups', { reminded_at: nowMySQL() }, 'id = ?', [f.id]);
    }
  } catch (err) {
    console.error('[AutoFlow automation]', err);
  }
}
