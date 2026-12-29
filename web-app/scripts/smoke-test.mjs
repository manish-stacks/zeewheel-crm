const BASE = process.env.TEST_URL || 'http://127.0.0.1:3000';

async function main() {
  console.log(`Running GaadiDesk Next.js smoke tests against ${BASE}\n`);
  let failed = 0;

  // 1. Health check
  const h = await fetch(`${BASE}/api/health`);
  const hj = await h.json();
  console.log(`[${h.ok && hj.ok ? 'PASS' : 'FAIL'}] GET /api/health ->`, JSON.stringify(hj));
  if (!h.ok || !hj.ok) {
    console.error('Database health check failed. Make sure MySQL is running and database `crm` is imported.');
    process.exit(1);
  }

  // 2. Login
  const loginRes = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: process.env.TEST_EMAIL || 'admin@gaadidesk.local',
      password: process.env.TEST_PASSWORD || 'Admin@12345',
    }),
  });
  const loginJson = await loginRes.json();
  const cookie = loginRes.headers.get('set-cookie')?.split(';')[0] || '';
  if (!loginRes.ok || !loginJson.ok || !cookie) {
    console.error('[FAIL] POST /api/auth/login ->', loginRes.status, loginJson);
    process.exit(1);
  }
  console.log(`[PASS] POST /api/auth/login -> logged in as ${loginJson.user.name} (${loginJson.user.role_name})`);

  // 3. Test all authenticated GET endpoints
  const endpoints = [
    '/api/auth/me',
    '/api/dashboard?period=month',
    '/api/lookup',
    '/api/search?q=ga',
    '/api/notifications',
    '/api/leads',
    '/api/leads?view=kanban',
    '/api/followups?tab=due',
    '/api/bookings',
    '/api/inspections',
    '/api/purchases',
    '/api/payments',
    '/api/pickups',
    '/api/documents',
    '/api/inventory',
    '/api/resale?tab=listings',
    '/api/resale?tab=buyers',
    '/api/resale?tab=enquiries',
    '/api/sales',
    '/api/expenses',
    '/api/commissions',
    '/api/approvals',
    '/api/reports',
    '/api/reports?key=leads_by_source&period=month',
    '/api/reports?key=monthly_pnl&period=year',
    '/api/employees',
    '/api/branches',
    '/api/masters',
    '/api/masters?table=car_brands',
    '/api/settings',
    '/api/integrations',
    '/api/audit?tab=audit',
    '/api/audit?tab=logins',
    '/api/backup',
    '/api/trash',
    '/api/profile',
    '/api/branding',
    '/api/attendance',
    '/api/leaves',
    '/api/payroll',
    '/api/chat',
  ];

  for (const ep of endpoints) {
    try {
      const r = await fetch(`${BASE}${ep}`, { headers: { Cookie: cookie } });
      const j = await r.json();
      if (r.ok && j.ok) {
        console.log(`[PASS] GET ${ep}`);
      } else {
        failed++;
        console.error(`[FAIL] GET ${ep} -> ${r.status}`, j.error || j);
      }
    } catch (err) {
      failed++;
      console.error(`[FAIL] GET ${ep} ->`, err.message);
    }
  }

  // 4. Logout
  const out = await fetch(`${BASE}/api/auth/logout`, { method: 'POST', headers: { Cookie: cookie } });
  console.log(`[${out.ok ? 'PASS' : 'FAIL'}] POST /api/auth/logout`);

  console.log(`\nDone. Failed: ${failed}`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
