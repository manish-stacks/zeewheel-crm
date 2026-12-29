'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Pencil } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useApp } from '@/components/AppContext';
import { apiFetch, badgeCls } from '@/lib/client';

const SCOPES: Record<string, string> = {
  own: 'Own records',
  team: 'Own team',
  branch: 'Own branch(es)',
  all: 'Everything',
};

export default function EmployeePermissionsPage() {
  const { id } = useParams<{ id: string }>();
  const { user, can, toast } = useApp();
  const [emp, setEmp] = useState<any>(null);
  const [sessions, setSessions] = useState<any[]>([]);
  const [catalog, setCatalog] = useState<Record<string, { label: string; actions: Record<string, string> }>>({});
  const [permissions, setPermissions] = useState<any[]>([]);
  const [rolePermIds, setRolePermIds] = useState<Set<number>>(new Set());
  const [overrides, setOverrides] = useState<Record<number, number>>({});
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const empRes = await apiFetch('/api/employees');
    const found = (empRes.rows || []).find((u: any) => Number(u.id) === Number(id));
    setEmp(found || { id, name: `Employee #${id}` });
    setSessions((empRes.sessions || []).filter((s: any) => Number(s.user_id) === Number(id)));

    const matRes = await apiFetch(`/api/employees?mode=matrix&role_id=${found?.role_id || 0}&user_id=${id}`);
    setCatalog(matRes.catalog || {});
    setPermissions(matRes.permissions || []);
    setRolePermIds(new Set((matRes.rolePermIds || []).map(Number)));
    const ov: Record<number, number> = {};
    for (const o of matRes.userOverrides || []) {
      ov[Number(o.permission_id)] = o.allow ? 1 : 0;
    }
    setOverrides(ov);
  }, [id]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const isSuper = emp?.role_slug === 'super_admin';
  const editable = can('employees', 'edit') && !isSuper && (Number(emp?.id) !== Number(user?.id) || user?.role_slug === 'super_admin');

  const isOn = (pid: number) => {
    if (isSuper) return true;
    if (Object.prototype.hasOwnProperty.call(overrides, pid)) return overrides[pid] === 1;
    return rolePermIds.has(pid);
  };

  const toggle = (pid: number) => {
    if (!editable) return;
    const nextVal = !isOn(pid);
    const roleDefault = rolePermIds.has(pid);
    setOverrides((prev) => {
      const next = { ...prev };
      if (nextVal === roleDefault) {
        delete next[pid];
      } else {
        next[pid] = nextVal ? 1 : 0;
      }
      return next;
    });
  };

  const grouped = useMemo(() => {
    const map: Record<string, any[]> = {};
    for (const p of permissions) {
      if (!map[p.module]) map[p.module] = [];
      map[p.module].push(p);
    }
    return Object.entries(map);
  }, [permissions]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const list = Object.entries(overrides).map(([pid, allow]) => ({
        permission_id: Number(pid),
        allow,
      }));
      await apiFetch('/api/employees', {
        method: 'POST',
        body: JSON.stringify({ action: 'save_user_perms', user_id: Number(id), overrides: list }),
      });
      toast('Permissions saved!');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const revokeSession = async (sessionId: number) => {
    try {
      await apiFetch('/api/employees', {
        method: 'POST',
        body: JSON.stringify({ action: 'revoke_session', session_id: sessionId }),
      });
      toast('Session ended');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const effectiveScope = emp?.data_scope || emp?.role_scope || 'own';

  return (
    <AppShell title={`${emp?.name || 'Employee'} · access`}>
      <div className="mx-auto ">
        {/* Header */}
        <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="mb-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <Link href="/employees" className="text-slate-500 no-underline hover:text-primary dark:text-slate-400">
                Employees
              </Link>
              <span>/</span>
              <span>{emp?.name}</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {emp?.name} · access
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-slate-500 dark:text-slate-400">
              <span>Role <strong className="text-slate-800 dark:text-slate-200">{emp?.role_name || '—'}</strong></span>
              <span>Data scope <strong className="text-slate-800 dark:text-slate-200">{SCOPES[effectiveScope] || effectiveScope}</strong></span>
              <span className={badgeCls(emp?.is_active ? 'green' : 'red')}>
                {emp?.is_active ? 'Active' : 'Inactive'}
              </span>
            </div>
          </div>

          {can('employees', 'edit') && (
            <Link href={`/employees/${id}`} className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden no-underline">
              <Pencil size={14} /> Edit profile, role &amp; scope
            </Link>
          )}
        </div>

        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          {/* Left: Permission Matrix */}
          <form onSubmit={save} className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Permission matrix</h3>
              <span className="text-zinc-500 dark:text-zinc-400 text-xs">
                {isSuper
                  ? 'Super Admin always has full access'
                  : 'Ticked = allowed. Differences from the role are saved as overrides.'}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm [&_thead_th]:whitespace-nowrap [&_thead_th]:border-b [&_thead_th]:border-zinc-200 [&_thead_th]:bg-zinc-50/80 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-[11px] [&_thead_th]:font-bold [&_thead_th]:uppercase [&_thead_th]:tracking-wider [&_thead_th]:text-zinc-500 dark:[&_thead_th]:border-zinc-800 dark:[&_thead_th]:bg-zinc-800/50 dark:[&_thead_th]:text-zinc-400 [&_tbody_td]:border-b [&_tbody_td]:border-zinc-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3 [&_tbody_td]:align-middle [&_tbody_td]:text-zinc-700 dark:[&_tbody_td]:border-zinc-800 dark:[&_tbody_td]:text-zinc-200 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr]:transition [&_tbody_tr:hover]:bg-primary/5 dark:[&_tbody_tr:hover]:bg-primary/10">
                <thead>
                  <tr>
                    <th className="w-48">Module</th>
                    <th>Permissions</th>
                  </tr>
                </thead>
                <tbody>
                  {grouped.map(([mod, list]) => (
                    <tr key={mod}>
                      <td className="align-top font-semibold text-slate-800 dark:text-slate-200">
                        {catalog[mod]?.label || mod}
                      </td>
                      <td>
                        <div className="flex flex-wrap gap-x-5 gap-y-2">
                          {list.map((p: any) => {
                            const pid = Number(p.id);
                            const checked = isOn(pid);
                            const hasOv = Object.prototype.hasOwnProperty.call(overrides, pid);
                            return (
                              <label
                                key={pid}
                                className={`inline-flex items-center gap-1.5 text-xs ${
                                  editable ? 'cursor-pointer' : 'cursor-not-allowed opacity-75'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  disabled={!editable}
                                  onChange={() => toggle(pid)}
                                />
                                <span className="font-medium text-slate-700 dark:text-slate-200">
                                  {catalog[mod]?.actions?.[p.action] || p.action}
                                </span>
                                {hasOv && (
                                  <span
                                    className={`text-[10.5px] font-semibold ${
                                      overrides[pid] === 1 ? 'text-emerald-600' : 'text-rose-600'
                                    }`}
                                  >
                                    {overrides[pid] === 1 ? '+granted' : '−revoked'}
                                  </span>
                                )}
                              </label>
                            );
                          })}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {editable && (
              <div className="flex justify-end border-t border-slate-100 bg-slate-50/70 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-800/40">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save permissions'}
                </button>
              </div>
            )}
          </form>

          {/* Right: Active sessions */}
          <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-3.5 text-sm font-bold text-slate-900 dark:border-slate-800 dark:text-white">
              Active sessions ({sessions.length})
            </div>
            {sessions.length === 0 ? (
              <div className="text-zinc-500 dark:text-zinc-400 p-5 text-xs">No active sessions.</div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {sessions.map((s) => (
                  <div key={s.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium text-slate-700 dark:text-slate-200">
                        {String(s.user_agent || 'Unknown device').slice(0, 48)}
                      </div>
                      <div className="text-zinc-500 dark:text-zinc-400 mt-0.5 text-[11px]">{s.ip}</div>
                    </div>
                    {can('employees', 'edit') && (
                      <button
                        type="button"
                        onClick={() => revokeSession(s.id)}
                        className="inline-flex h-7 items-center rounded-md border border-rose-200 bg-white px-2.5 text-[11px] font-semibold text-rose-600 transition hover:bg-rose-50 dark:border-rose-900/60 dark:bg-slate-800 dark:text-rose-400"
                      >
                        End
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
