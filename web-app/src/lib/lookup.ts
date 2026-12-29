import { DB } from './db';
import { AuthUser } from './auth';
import { isSuper, permWhere } from './perm';
import { permHolders } from './notify';

export async function getBranches(all = false) {
  return DB.all<{ id: number; name: string; code: string; type: string }>(
    `SELECT id, name, code, type FROM branches ${all ? '' : 'WHERE is_active = 1'} ORDER BY name`
  );
}

export async function getYards() {
  const rows = await DB.all<{ id: number; name: string }>(
    "SELECT id, name FROM branches WHERE is_active = 1 AND type IN ('yard','both') ORDER BY name"
  );
  return rows.length > 0 ? rows : getBranches();
}

export async function getSources() {
  return DB.all<{ id: number; name: string }>('SELECT id, name FROM lead_sources WHERE is_active = 1 ORDER BY name');
}

export async function getStatuses() {
  return DB.all<{ id: number; slug: string; name: string; color: string; stage: string; sort_order: number }>(
    'SELECT * FROM lead_statuses WHERE is_active = 1 ORDER BY sort_order'
  );
}

export async function getBrands() {
  return DB.all<{ id: number; name: string }>('SELECT id, name FROM car_brands WHERE is_active = 1 ORDER BY name');
}

export async function getModels(brandId?: number | null) {
  if (!brandId) return [];
  return DB.all<{ id: number; name: string; brand_id: number }>(
    'SELECT id, name, brand_id FROM car_models WHERE brand_id = ? AND is_active = 1 ORDER BY name',
    [brandId]
  );
}

export async function getVariants(modelId?: number | null) {
  if (!modelId) return [];
  return DB.all<{ id: number; name: string; model_id: number }>(
    'SELECT id, name, model_id FROM car_variants WHERE model_id = ? AND is_active = 1 ORDER BY name',
    [modelId]
  );
}

export async function getFuels() {
  return DB.all<{ id: number; name: string }>('SELECT id, name FROM fuel_types WHERE is_active = 1 ORDER BY id');
}

export async function getTransmissions() {
  return DB.all<{ id: number; name: string }>('SELECT id, name FROM transmissions WHERE is_active = 1 ORDER BY id');
}

export async function getCategories() {
  return DB.all<{ id: number; name: string }>('SELECT id, name FROM vehicle_categories WHERE is_active = 1 ORDER BY id');
}

export async function getPaymentMethods() {
  return DB.col<string>('SELECT name FROM payment_methods WHERE is_active = 1 ORDER BY id');
}

export async function getExpenseCategories() {
  return DB.all<{ id: number; name: string }>('SELECT id, name FROM expense_categories WHERE is_active = 1 ORDER BY name');
}

export async function getRoles() {
  return DB.all<{ id: number; slug: string; name: string; data_scope: string }>('SELECT id, slug, name, data_scope FROM roles ORDER BY id');
}

export async function getUsers(perm?: string) {
  if (!perm) {
    return DB.all<{ id: number; name: string; role_name?: string }>(
      'SELECT u.id, u.name, r.name AS role_name FROM users u JOIN roles r ON r.id = u.role_id WHERE u.is_active = 1 AND u.deleted_at IS NULL ORDER BY u.name'
    );
  }
  const [m, a] = perm.split('.');
  const ids = await permHolders(m, a);
  if (ids.length === 0) return [];
  const [inSql, p] = DB.in(ids);
  return DB.all<{ id: number; name: string }>(`SELECT id, name FROM users WHERE id IN ${inSql} ORDER BY name`, p);
}

export async function getAssignableUsers(user: AuthUser) {
  const all = await getUsers('leads.edit');
  if (isSuper(user) || user.scope === 'all') return all;
  const [w, p] = await permWhere(user, 'users', 'u');
  const allowed = new Set((await DB.col<number>(`SELECT u.id FROM users u WHERE ${w}`, p)).map(Number));
  return all.filter((u) => allowed.has(Number(u.id)));
}

export function getYears(): number[] {
  const y = new Date().getFullYear();
  const out: number[] = [];
  for (let i = y; i >= 1985; i--) out.push(i);
  return out;
}

export const Lookup = {
  branches: getBranches,
  yards: getYards,
  sources: getSources,
  statuses: getStatuses,
  brands: getBrands,
  models: getModels,
  variants: getVariants,
  fuels: getFuels,
  transmissions: getTransmissions,
  categories: getCategories,
  paymentMethods: getPaymentMethods,
  expenseCategories: getExpenseCategories,
  roles: getRoles,
  users: getUsers,
  assignable: getAssignableUsers,
  years: getYears,
};
