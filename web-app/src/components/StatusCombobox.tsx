'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';

export interface StatusOption {
  id: number | string;
  name: string;
  color?: string | null;
  stage?: string | null;
}

interface Props {
  options: StatusOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

export default function StatusCombobox({ options, value, onChange, placeholder = 'Select status…' }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = useMemo(
    () => options.find((o) => String(o.id) === String(value)) || null,
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        String(o.name || '').toLowerCase().includes(q) ||
        String(o.stage || '').toLowerCase().includes(q)
    );
  }, [options, query]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 30);
    } else {
      setQuery('');
    }
  }, [open]);

  const selectItem = (id: number | string) => {
    onChange(String(id));
    setOpen(false);
  };

  return (
    <div ref={wrapRef} className="relative w-full">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex h-10 w-full items-center justify-between gap-2 rounded-xl border bg-white px-3 text-left text-[13px] shadow-sm transition dark:bg-zinc-900 ${
          open
            ? 'border-primary ring-2 ring-primary/15'
            : 'border-zinc-200 hover:border-zinc-300 dark:border-zinc-700'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2">
          <span
            style={{ backgroundColor: selected?.color || '#71717A' }}
            className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-black/5"
          />
          <span className={`truncate font-semibold ${selected ? 'text-zinc-900 dark:text-zinc-100' : 'text-zinc-400'}`}>
            {selected ? selected.name : placeholder}
          </span>
        </span>
        <ChevronDown
          size={15}
          className={`shrink-0 text-zinc-400 transition-transform duration-150 ${open ? 'rotate-180 text-primary' : ''}`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-12 z-50 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-700 dark:bg-zinc-900">
          {/* Search box */}
          <div className="flex items-center gap-2 border-b border-zinc-100 px-3 py-2 dark:border-zinc-800">
            <Search size={14} className="shrink-0 text-zinc-400" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setOpen(false);
                if (e.key === 'Enter' && filtered.length > 0) {
                  e.preventDefault();
                  selectItem(filtered[0].id);
                }
              }}
              placeholder="Search status..."
              className="w-full bg-transparent text-xs text-zinc-800 outline-none placeholder:text-zinc-400 dark:text-zinc-100"
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} className="text-zinc-400 hover:text-zinc-700">
                <X size={13} />
              </button>
            )}
          </div>

          {/* Options list */}
          <div className="max-h-60 overflow-y-auto p-1.5">
            {filtered.length === 0 ? (
              <div className="py-5 text-center text-xs text-zinc-400">No matching status found</div>
            ) : (
              filtered.map((opt) => {
                const active = String(opt.id) === String(value);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => selectItem(opt.id)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition ${
                      active
                        ? 'bg-primary/10 font-bold text-primary'
                        : 'font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span
                        style={{ backgroundColor: opt.color || '#71717A' }}
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                      />
                      <span className="truncate">{opt.name}</span>
                    </span>
                    {active && <Check size={14} className="shrink-0 text-primary" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
