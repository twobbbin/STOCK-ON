import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  currentPage: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}

export const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalItems,
  pageSize,
  onPageChange,
}) => {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const startIdx = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endIdx = Math.min(currentPage * pageSize, totalItems);

  const pages: number[] = [];
  for (let i = 1; i <= totalPages; i++) {
    pages.push(i);
  }

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 py-2 border-t border-[#D5DBE3] bg-[#F8FAFC] text-[11px] text-slate-600">
      <div className="tabular-nums">
        총 <span className="font-semibold text-slate-900">{totalItems}</span>건 ({startIdx}–{endIdx})
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          disabled={currentPage <= 1}
          aria-label="이전 페이지"
          className="inline-flex items-center justify-center w-7 h-7 rounded-[3px] border border-[#CBD5E1] bg-white text-slate-600 hover:bg-[#F3F5F8] disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>

        {pages.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onPageChange(p)}
            className={`inline-flex items-center justify-center min-w-7 h-7 px-2 rounded-[3px] border text-[11px] font-medium tabular-nums ${
              p === currentPage
                ? 'bg-[#1B365D] text-white border-[#1B365D]'
                : 'bg-white text-slate-700 border-[#CBD5E1] hover:bg-[#F3F5F8]'
            }`}
          >
            {p}
          </button>
        ))}

        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          disabled={currentPage >= totalPages}
          aria-label="다음 페이지"
          className="inline-flex items-center justify-center w-7 h-7 rounded-[3px] border border-[#CBD5E1] bg-white text-slate-600 hover:bg-[#F3F5F8] disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
