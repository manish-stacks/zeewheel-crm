import bcrypt from 'bcryptjs';
import mysql from 'mysql2/promise';

async function main() {
  const c = await mysql.createConnection({
    host: '127.0.0.1',
    port: 3306,
    user: 'root',
    password: '',
    database: 'crm',
  });

  const hash = await bcrypt.hash('Password@123', 10);
  const [branches] = await c.query('SELECT id FROM branches LIMIT 1');
  let branchId = branches[0]?.id;
  if (!branchId) {
    const [r] = await c.query('INSERT INTO branches (name, city, is_active) VALUES (?,?,1)', ['Delhi HQ', 'New Delhi']);
    branchId = r.insertId;
  }

  const [roles] = await c.query('SELECT id, slug FROM roles');
  const roleMap = Object.fromEntries(roles.map((r) => [r.slug, r.id]));

  const ensureUser = async (empCode, name, email, mobile, roleSlug) => {
    const [ex] = await c.query('SELECT id, emp_code FROM users WHERE email = ?', [email]);
    if (ex.length > 0) {
      if (!ex[0].emp_code) {
        await c.query('UPDATE users SET emp_code = ? WHERE id = ?', [empCode, ex[0].id]);
      }
      return ex[0].id;
    }
    const [r] = await c.query(
      'INSERT INTO users (emp_code, name, email, mobile, password_hash, role_id, branch_id, is_active) VALUES (?,?,?,?,?,?,?,1)',
      [empCode, name, email, mobile, hash, roleMap[roleSlug], branchId]
    );
    return r.insertId;
  };

  const sales1 = await ensureUser('EMP-SE01', 'Rahul Sharma', 'rahul@sales.com', '9811100001', 'sales_exec');
  const sales2 = await ensureUser('EMP-SE02', 'Priya Verma', 'priya@sales.com', '9811100002', 'sales_exec');
  const insp1 = await ensureUser('EMP-IN01', 'Nishant Kumar', 'nishant@inspect.com', '9811100003', 'inspector');
  const insp2 = await ensureUser('EMP-IN02', 'Amit Patel', 'amit@inspect.com', '9811100004', 'inspector');
  console.log('Users ensured:', { sales1, sales2, insp1, insp2 });

  const [custEx] = await c.query('SELECT id FROM customers WHERE mobile = ?', ['9876543210']);
  let custId = custEx[0]?.id;
  if (!custId) {
    const [r] = await c.query(
      'INSERT INTO customers (name, mobile, whatsapp, city, customer_type) VALUES (?,?,?,?,?)',
      ['Vikram Mehta', '9876543210', '9876543210', 'New Delhi', 'individual']
    );
    custId = r.insertId;
  }

  const [leadEx] = await c.query('SELECT id FROM leads WHERE lead_code = ?', ['LD-TEST-1001']);
  let leadId = leadEx[0]?.id;
  if (!leadId) {
    const [src] = await c.query('SELECT id FROM lead_sources LIMIT 1');
    const [st] = await c.query('SELECT id FROM lead_statuses WHERE slug = ?', ['inspection_completed']);
    const [r] = await c.query(
      `INSERT INTO leads (lead_code, customer_id, source_id, branch_id, status_id, assigned_to, priority, reg_no, mfg_year, km_driven, area, vehicle_location, expected_price, customer_remarks, created_by)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,1)`,
      ['LD-TEST-1001', custId, src[0]?.id || null, branchId, st[0]?.id || 8, sales1, 'high', 'DL1CW9XXXX', 2017, 64297, 'Rohini', 'Sector 10 Rohini, New Delhi', 485000, 'Sample Meta Ads lead (PDF TUV300)']
    );
    leadId = r.insertId;
    await c.query(
      'INSERT INTO lead_activities (lead_id, user_id, type, title, details) VALUES (?,?,?,?,?)',
      [leadId, sales1, 'created', 'Lead created (Meta Ads)', 'Auto-assigned to Sales Executive Rahul Sharma']
    );
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 19).replace('T', ' ');
    await c.query(
      'INSERT INTO followups (lead_id, user_id, due_at, notes, status, created_by) VALUES (?,?,?,?,?,1)',
      [leadId, sales1, tomorrow, 'Call customer after inspection report', 'pending']
    );
  }

  const exactFailed = new Set([10, 11, 12, 13, 15, 16, 17, 18, 19, 20, 21, 25, 28, 37, 47]);
  const remarksMap = {
    3: 'OK (Mfg: 05/2017)',
    4: 'OK (Owner: 01)',
    5: 'TATA AIG: 27/06/2026 to 26/06/2027',
    9: 'OK (OTT)',
    10: 'NA',
    11: 'Scratches and dent',
    12: 'Scratches and dent',
    13: 'Scratches and dent',
    15: 'Scratches and dent',
    16: 'Scratches and dent',
    17: 'Scratches and dent',
    18: 'Scratches and dent',
    19: 'Scratches and dent',
    20: 'Scratches and dent',
    21: 'Scratches and dent',
    25: 'Scratched',
    28: 'Scratched, dent',
    37: 'NA',
    47: 'Minor sound',
    63: '3-4 MM',
    64: '3-4 MM',
    65: '3-4 MM',
    66: '3-4 MM',
    67: '3-4 MM',
    75: 'OK (64,297 km)',
    77: 'Heater not working',
    84: 'Seat cover damage',
    85: 'Seat cover damage',
  };

  const [inspEx] = await c.query('SELECT id FROM inspections WHERE inspection_code = ?', ['INS-TEST-1001']);
  let inspId = inspEx[0]?.id;
  if (!inspId) {
    const [r] = await c.query(
      `INSERT INTO inspections (inspection_code, lead_id, inspector_id, vehicle_title, reg_no, chassis_no, engine_no, mfg_year_month, reg_date, owner_count, inspection_date, odometer, overall_grade, overall_rating, passed_count, failed_count, major_faults, final_recommendation, estimated_price, status, submitted_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,NOW())`,
      [
        'INS-TEST-1001',
        leadId,
        insp1,
        'Mahindra & Mahindra Ltd. — TUV300 T8 AS mHawk100 (Diesel, Drizzle Silver)',
        'DL1CW9XXXX',
        'MA1NA2VZEH6E3XXXX',
        'VZH6E3XXXX',
        '05/2017',
        '01/07/2017',
        '01',
        '2026-12-20',
        64297,
        'B',
        'good',
        85,
        15,
        'Engine condition is good, minor sound only.\nScratched and dented all panels.\nAC working good.\nHeater not working.\nFront glass damage.\nSeat cover damage.\nGear knob damage.',
        'conditional',
        460000,
        'submitted',
      ]
    );
    inspId = r.insertId;
    const [chk] = await c.query('SELECT id, point_num, section, item FROM inspection_checklist WHERE is_active = 1 ORDER BY point_num');
    for (const ch of chk) {
      const isFail = exactFailed.has(ch.point_num);
      await c.query(
        'INSERT INTO inspection_items (inspection_id, checklist_id, section, item, item_status, rating, remarks) VALUES (?,?,?,?,?,?,?)',
        [inspId, ch.id, ch.section, ch.item, isFail ? 'fail' : 'pass', isFail ? 'major' : 'ok', remarksMap[ch.point_num] || (isFail ? 'Issue noted' : 'OK')]
      );
    }
    console.log('Seeded 100-point inspection:', inspId);
  } else {
    console.log('Inspection already exists:', inspId);
  }

  const [bkEx] = await c.query('SELECT id FROM bookings WHERE booking_code = ?', ['BK-TEST-1001']);
  if (bkEx.length === 0) {
    await c.query(
      'INSERT INTO bookings (booking_code, lead_id, inspector_id, branch_id, inspection_date, inspection_time, duration_min, address, status, created_by) VALUES (?,?,?,?,?,?,?,?,?,1)',
      ['BK-TEST-1001', leadId, insp1, branchId, '2026-12-20', '11:00', 60, 'Sector 10 Rohini, New Delhi', 'completed']
    );
  }

  const tables = [
    'users', 'branches', 'leads', 'followups', 'bookings', 'inspections', 'inspection_items',
    'purchases', 'purchase_payments', 'pickups', 'vehicle_documents', 'inventory',
    'resale_leads', 'sales', 'company_expenses', 'commissions',
    'attendance', 'leave_requests', 'payroll_runs', 'chat_messages',
  ];
  for (const t of tables) {
    try {
      const [cnt] = await c.query('SELECT COUNT(*) AS n FROM ??', [t]);
      console.log(`TABLE ${t}: ${cnt[0].n}`);
    } catch (e) {
      console.log(`TABLE ${t}: ERROR ${e.message}`);
    }
  }
  await c.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
