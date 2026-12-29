'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { LogIn, Pencil, Plus, Shield } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useApp } from '@/components/AppContext';
import { apiFetch, badgeCls } from '@/lib/client';

const SCOPES: Record<string, string> = {
  own: 'Own records',
  team: 'Own team',
  branch: 'Own branch(es)',
  all: 'Everything',
};

function timeAgo(d?: string | null): string {
  if (!d) return '—';
  const dt = new Date(String(d).replace(' ', 'T'));
  if (Number.isNaN(dt.getTime())) return '—';
  const diffSec = Math.floor((Date.now() - dt.getTime()) / 1000);
  if (diffSec < 60) return 'just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

export default function EmployeesPage() {
  const { user, toast, can, confirmDialog } = useApp();
  const [tab, setTab] = useState<'list' | 'roles'>('list');
  const [data, setData] = useState<any>({ rows: [], roles: [], sessions: [] });
  const [branches, setBranches] = useState<any[]>([]);

  // Filters
  const [q, setQ] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [branchFilter, setBranchFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'active' | 'inactive' | 'all'>('active');

  const load = useCallback(async () => {
    setData(await apiFetch('/api/employees'));
  }, []);

  useEffect(() => {
    load().catch(() => {});
    apiFetch('/api/lookup').then((r) => setBranches(r.branches || [])).catch(() => {});
  }, [load]);

  const filteredRows = useMemo(() => {
    const query = q.trim().toLowerCase();
    return (data.rows || []).filter((r: any) => {
      if (statusFilter === 'active' && !r.is_active) return false;
      if (statusFilter === 'inactive' && r.is_active) return false;
      if (roleFilter && String(r.role_id) !== roleFilter) return false;
      if (branchFilter && String(r.branch_id || '') !== branchFilter) return false;
      if (query) {
        const hay = `${r.name || ''} ${r.email || ''} ${r.mobile || ''} ${r.emp_code || ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [data.rows, q, roleFilter, branchFilter, statusFilter]);

  const toggleActive = async (id: number, active: boolean) => {
    const msg = active ? 'Re-activate this employee?' : 'Deactivate and sign out this employee?';
    if (!(await confirmDialog(msg, { danger: !active, confirmText: active ? 'Activate' : 'Deactivate' }))) return;
    try {
      await apiFetch('/api/employees', {
        method: 'POST',
        body: JSON.stringify({ action: 'toggle_active', id, is_active: active }),
      });
      toast(active ? 'Employee activated' : 'Employee deactivated');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const loginAs = async (emp: any) => {
    try {
      const res = await apiFetch('/api/auth/impersonate', {
        method: 'POST',
        body: JSON.stringify({ userId: Number(emp.id) }),
      });
      toast(`Opening ${res.targetName || emp.name} in a new tab...`);
      window.open(`/dashboard?impersonate=${encodeURIComponent(res.token)}`, '_blank', 'noopener');
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  return (
    <AppShell title="Employees & roles">
      <div className="mx-auto ">
        {/* Page Head */}
        <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Employees &amp; roles
            </h1>
            <p className="text-zinc-500 dark:text-zinc-400 mt-0.5 text-[13px]">
              Each employee gets a role&apos;s permissions, which you can then grant or revoke individually. Data scope decides whose records they see.
            </p>
          </div>
          {can('employees', 'create') && (
            <Link
              href="/employees/new"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-primary px-4 text-[13px] font-semibold text-white shadow-sm no-underline transition hover:brightness-110"
            >
              <Plus size={15} /> New employee
            </Link>
          )}
        </div>

        {/* Tabs */}
        <div className="mb-4 flex items-center gap-1 border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setTab('list')}
            className={`px-4 py-2.5 text-[13px] font-semibold transition ${
              tab === 'list'
                ? 'rounded-t-lg border border-b-0 border-primary bg-white text-primary dark:bg-slate-900 dark:text-primary'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            Employees ({filteredRows.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('roles')}
            className={`px-4 py-2.5 text-[13px] font-semibold transition ${
              tab === 'roles'
                ? 'rounded-t-lg border border-b-0 border-primary bg-white text-primary dark:bg-slate-900 dark:text-primary'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            Roles &amp; permission matrix ({(data.roles || []).length})
          </button>
        </div>

        {/* TAB 1: EMPLOYEES */}
        {tab === 'list' && (
          <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 overflow-hidden">
            {/* Filter bar matching screenshot */}
            <form
              onSubmit={(e) => e.preventDefault()}
              className="flex flex-wrap items-center gap-2.5 border-b border-slate-100 p-4 dark:border-slate-800"
            >
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Name, email, mobile, code"
                className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 min-w-[240px] flex-1"
              />
              <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
                <option value="">All roles</option>
                {(data.roles || []).map((r: any) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
              <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)}>
                <option value="">All branches</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as any)}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="all">All</option>
              </select>
              <button
                type="submit"
                className="inline-flex h-9 items-center rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
              >
                Apply
              </button>
            </form>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm [&_thead_th]:whitespace-nowrap [&_thead_th]:border-b [&_thead_th]:border-zinc-200 [&_thead_th]:bg-zinc-50/80 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-[11px] [&_thead_th]:font-bold [&_thead_th]:uppercase [&_thead_th]:tracking-wider [&_thead_th]:text-zinc-500 dark:[&_thead_th]:border-zinc-800 dark:[&_thead_th]:bg-zinc-800/50 dark:[&_thead_th]:text-zinc-400 [&_tbody_td]:border-b [&_tbody_td]:border-zinc-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3 [&_tbody_td]:align-middle [&_tbody_td]:text-zinc-700 dark:[&_tbody_td]:border-zinc-800 dark:[&_tbody_td]:text-zinc-200 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr]:transition [&_tbody_tr:hover]:bg-primary/5 dark:[&_tbody_tr:hover]:bg-primary/10">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Role</th>
                    <th>Branch / team leader</th>
                    <th>Data scope</th>
                    <th>Last login</th>
                    <th>Status</th>
                    <th className="text-right"></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-zinc-500 dark:text-zinc-400 py-10 text-center">
                        No employees found.
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((r: any) => {
                      const effectiveScope = r.data_scope || r.role_scope || 'own';
                      return (
                        <tr key={r.id}>
                          <td>
                            <div className="flex items-center gap-2">
                              <strong className="font-semibold text-slate-900 dark:text-white">{r.name}</strong>
                              {r.emp_code && (
                                <span className="text-[11px] font-medium text-slate-400">{r.emp_code}</span>
                              )}
                            </div>
                            <div className="text-zinc-500 dark:text-zinc-400 mt-0.5 text-xs">
                              {r.email} {r.mobile || ''}
                            </div>
                          </td>
                          <td>
                            <div className="text-[13px] text-slate-800 dark:text-slate-200">{r.role_name}</div>
                            {Number(r.overrides || 0) > 0 && (
                              <div className="text-zinc-500 dark:text-zinc-400 text-[11px]">{r.overrides} custom permission(s)</div>
                            )}
                          </td>
                          <td>
                            <div className="text-[13px] text-slate-800 dark:text-slate-200">{r.branch_name || '—'}</div>
                            {r.tl_name && <div className="text-zinc-500 dark:text-zinc-400 text-[11px]">{r.tl_name}</div>}
                          </td>
                          <td className="text-[13px]">
                            {SCOPES[effectiveScope] || effectiveScope}
                            {r.data_scope && <span className="text-zinc-500 dark:text-zinc-400 ml-1 text-[11px]">(custom)</span>}
                          </td>
                          <td className="text-zinc-500 dark:text-zinc-400 text-xs">{timeAgo(r.last_login_at)}</td>
                          <td>
                            <span className={badgeCls(r.is_active ? 'green' : 'red')}>
                              {r.is_active ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td>
                            <div className="flex items-center justify-end gap-1.5">
                              {user?.role_slug === 'super_admin' &&
                                !user?.impersonated_by &&
                                r.is_active &&
                                r.role_slug !== 'super_admin' &&
                                Number(r.id) !== Number(user?.id) && (
                                  <button
                                    type="button"
                                    onClick={() => loginAs(r)}
                                    title={`Login as ${r.name}`}
                                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300"
                                  >
                                    <LogIn size={13} /> Login as
                                  </button>
                                )}
                              <Link
                                href={`/employees/${r.id}/permissions`}
                                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 no-underline transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                              >
                                <Shield size={13} /> Access
                              </Link>
                              {can('employees', 'edit') && (
                                <Link
                                  href={`/employees/${r.id}`}
                                  title="Edit employee"
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 no-underline transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                >
                                  <Pencil size={13} />
                                </Link>
                              )}
                              {can('employees', 'delete') && Number(r.id) !== Number(user?.id) && (
                                <button
                                  type="button"
                                  onClick={() => toggleActive(Number(r.id), !r.is_active)}
                                  className={`inline-flex h-8 items-center rounded-lg border px-2.5 text-xs font-semibold transition ${
                                    r.is_active
                                      ? 'border-rose-200 bg-white text-rose-600 hover:bg-rose-50 dark:border-rose-900/60 dark:bg-slate-800 dark:text-rose-400'
                                      : 'border-emerald-200 bg-white text-emerald-600 hover:bg-emerald-50 dark:border-emerald-900/60 dark:bg-slate-800 dark:text-emerald-400'
                                  }`}
                                >
                                  {r.is_active ? 'Deactivate' : 'Activate'}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: ROLES & PERMISSION MATRIX */}
        {tab === 'roles' && (
          <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Roles</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm [&_thead_th]:whitespace-nowrap [&_thead_th]:border-b [&_thead_th]:border-zinc-200 [&_thead_th]:bg-zinc-50/80 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-[11px] [&_thead_th]:font-bold [&_thead_th]:uppercase [&_thead_th]:tracking-wider [&_thead_th]:text-zinc-500 dark:[&_thead_th]:border-zinc-800 dark:[&_thead_th]:bg-zinc-800/50 dark:[&_thead_th]:text-zinc-400 [&_tbody_td]:border-b [&_tbody_td]:border-zinc-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3 [&_tbody_td]:align-middle [&_tbody_td]:text-zinc-700 dark:[&_tbody_td]:border-zinc-800 dark:[&_tbody_td]:text-zinc-200 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr]:transition [&_tbody_tr:hover]:bg-primary/5 dark:[&_tbody_tr:hover]:bg-primary/10">
                <thead>
                  <tr>
                    <th>Role</th>
                    <th>Default data scope</th>
                    <th className="text-right">Permissions</th>
                    <th className="text-right">Employees</th>
                    <th className="text-right"></th>
                  </tr>
                </thead>
                <tbody>
                  {(data.roles || []).map((r: any) => (
                    <tr key={r.id}>
                      <td>
                        <strong className="font-semibold text-slate-900 dark:text-white">{r.name}</strong>
                        {r.description && <div className="text-zinc-500 dark:text-zinc-400 text-xs">{r.description}</div>}
                      </td>
                      <td>{SCOPES[r.data_scope] || r.data_scope}</td>
                      <td className="text-right font-medium">{r.slug === 'super_admin' ? 'All' : r.perms ?? 0}</td>
                      <td className="text-right font-medium">{r.users ?? 0}</td>
                      <td className="text-right">
                        <Link
                          href={`/employees/roles/${r.id}`}
                          className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 no-underline transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          Matrix
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
