'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  page: number;
  pages: number;
  total: number;
  per?: number;
  onPageChange: (page: number) => void;
  onPerChange?: (per: number) => void;
}

export default function Pagination({
  page,
  pages,
  total,
  per = 25,
  onPageChange,
  onPerChange,
}: PaginationProps) {
  const safePages = Math.max(1, Number(pages || 1));
  const safePage = Math.min(Math.max(1, Number(page || 1)), safePages);
  const start = total === 0 ? 0 : (safePage - 1) * per + 1;
  const end = Math.min(total, safePage * per);

  const pageNums: (number | '...')[] = [];
  for (let i = 1; i <= safePages; i++) {
    if (i === 1 || i === safePages || (i >= safePage - 2 && i <= safePage + 2)) {
      pageNums.push(i);
    } else if (pageNums[pageNums.length - 1] !== '...') {
      pageNums.push('...');
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 bg-zinc-50/70 px-4 py-3 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-400">
      <div className="flex items-center gap-3">
        <span>
          Showing <strong className="font-semibold text-zinc-900 dark:text-zinc-100">{start}–{end}</strong> of{' '}
          <strong className="font-semibold text-zinc-900 dark:text-zinc-100">{total}</strong>
        </span>
        {onPerChange && (
          <select
            value={per}
            onChange={(e) => onPerChange(Number(e.target.value))}
            className="h-8 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
            aria-label="Rows per page"
          >
            <option value={10}>10 / page</option>
            <option value={25}>25 / page</option>
            <option value={50}>50 / page</option>
            <option value={100}>100 / page</option>
          </select>
        )}
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          <ChevronLeft size={14} /> Prev
        </button>

        {pageNums.map((num, idx) =>
          num === '...' ? (
            <span key={`dots-${idx}`} className="px-2 text-zinc-400">…</span>
          ) : (
            <button
              key={num}
              type="button"
              onClick={() => onPageChange(num)}
              className={`h-8 min-w-[32px] rounded-lg px-2 text-xs font-semibold transition ${
                num === safePage
                  ? 'bg-primary text-white shadow-sm '
                  : 'border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
              }`}
            >
              {num}
            </button>
          )
        )}

        <button
          type="button"
          disabled={safePage >= safePages}
          onClick={() => onPageChange(safePage + 1)}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          Next <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}
