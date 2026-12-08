import React, { useEffect } from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
interface PaginationProps {
 currentPage:number; totalItems:number; pageSize:number;
 onPageChange:(page:number)=>void; onPageSizeChange?:(size:number)=>void;
}
export const Pagination:React.FC<PaginationProps>=({currentPage,totalItems,pageSize,onPageChange,onPageSizeChange})=>{
 const totalPages=Math.max(1,Math.ceil(totalItems/pageSize));
 const page=Math.max(1,Math.min(currentPage,totalPages));
 useEffect(()=>{if(currentPage!==page)onPageChange(page);},[currentPage,page,onPageChange]);
 const start=Math.max(1,Math.min(page-2,totalPages-4));
 const pages=Array.from({length:Math.min(5,totalPages)},(_,i)=>start+i);
 const btn='inline-flex items-center justify-center min-w-7 h-7 px-1.5 border border-[#CBD5E1] rounded-[3px] bg-white disabled:opacity-40 disabled:cursor-not-allowed';
 return <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-t border-[#D5DBE3] bg-[#F8FAFC] text-[11px] text-slate-600">
 <span className="tabular-nums">총 {totalItems.toLocaleString()}건 ({totalItems?(page-1)*pageSize+1:0}–{Math.min(page*pageSize,totalItems)})</span>
 <nav aria-label="페이지 이동" className="flex flex-wrap items-center gap-1">
 <button type="button" className={btn} disabled={page===1} onClick={()=>onPageChange(1)} aria-label="첫 페이지"><ChevronsLeft size={14}/></button>
 <button type="button" className={btn} disabled={page===1} onClick={()=>onPageChange(page-1)} aria-label="이전 페이지"><ChevronLeft size={14}/></button>
 {pages.map(p=><button type="button" key={p} aria-current={p===page?'page':undefined} className={btn+(p===page?' !bg-[#1B365D] !text-white':'')} onClick={()=>onPageChange(p)}>{p}</button>)}
 <button type="button" className={btn} disabled={page===totalPages} onClick={()=>onPageChange(page+1)} aria-label="다음 페이지"><ChevronRight size={14}/></button>
 <button type="button" className={btn} disabled={page===totalPages} onClick={()=>onPageChange(totalPages)} aria-label="마지막 페이지"><ChevronsRight size={14}/></button>
 <span className="ml-1">{page}/{totalPages}</span></nav>
 {onPageSizeChange&&<label>표시 건수 <select aria-label="페이지당 표시 건수" className="border border-[#CBD5E1] bg-white p-1" value={pageSize} onChange={e=>{onPageChange(1);onPageSizeChange(Number(e.target.value));}}>{[10,20,50].map(n=><option key={n} value={n}>{n}건</option>)}</select></label>}
 </div>;
};
