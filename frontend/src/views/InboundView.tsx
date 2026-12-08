import React,{useEffect,useState,useRef} from 'react';
import {QrCode,Search} from 'lucide-react';
import {BarcodeQrModal} from '../components/common/BarcodeQrModal';
import {Pagination} from '../components/common/Pagination';
import {ApprovalStatusBadge} from '../components/common/StatusBadge';
import {inboundService,ApprovedPurchase,PurchaseLine,ReceiptLot,Movement} from '../services/inboundService';
import {RolePermissionPolicy,User} from '../types/erp';
import {Modal} from '../components/common/Modal';
interface InboundViewProps {user:User;policy:RolePermissionPolicy;onNotify:(type:'success'|'error',text:string)=>void;onDataChanged:()=>void;}
const err=(e:unknown)=>e instanceof Error?e.message:String(e);
const newLot=(p:PurchaseLine):ReceiptLot=>({prItemId:p.prItemId,itemId:p.itemId,lotNumber:'',manufactureDate:null,expirationDate:null,receivedQty:p.requestedQty});
const input='w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px] bg-white font-mono';
const btn='px-3 py-1.5 text-xs font-medium border border-[#CBD5E1] rounded-[3px] bg-white text-slate-700 hover:bg-[#F3F5F8] disabled:opacity-50';
export const InboundView:React.FC<InboundViewProps>=({user,policy,onNotify,onDataChanged})=>{
 const [page,setPage]=useState(1); const [qrRecord,setQrRecord]=useState<Movement|null>(null); const [pageSize,setPageSize]=useState(10);
 const [orders,setOrders]=useState<ApprovedPurchase[]>([]),[history,setHistory]=useState<Movement[]>([]),[selected,setSelected]=useState<ApprovedPurchase|null>(null),[lines,setLines]=useState<PurchaseLine[]>([]),[lots,setLots]=useState<ReceiptLot[]>([]),[note,setNote]=useState(''),[busy,setBusy]=useState(false),[search,setSearch]=useState(''),[error,setError]=useState('');
 const [orderPage,setOrderPage]=useState(1); const [orderSize,setOrderSize]=useState(10);
 const lock=useRef(false);
 const load=async()=>{setError('');try{const [p,h]=await Promise.all([policy.canProcessInbound?inboundService.list():Promise.resolve([]),inboundService.movements()]);setOrders(p);setHistory(h.filter(m=>m.movementType==='INBOUND'&&(!policy.teamScopedOnly||m.departmentId===({'생활용품사업팀':1,'화장품사업팀':2,'건강식품사업팀':3,'전사운영팀':0}[user.department]))));}catch(e){setError(err(e));}};
 useEffect(()=>{void load();},[]);
 const open=async(p:ApprovedPurchase)=>{if(lock.current)return;lock.current=true;setBusy(true);try{const d=await inboundService.detail(p.purchaseId);if(d.status!=='APPROVED')throw new Error('승인된 발주만 입고할 수 있습니다.');setLines(d.items);setLots(d.items.map(newLot));setNote('');setSelected(p);}catch(e){onNotify('error',err(e));}finally{lock.current=false;setBusy(false);}};
 const update=(i:number,v:Partial<ReceiptLot>)=>setLots(old=>old.map((l,j)=>i===j?{...l,...v}:l));
 const submit=async()=>{if(!selected||lock.current)return;const keys=new Set<string>();for(const p of lines){const rows=lots.filter(l=>l.prItemId===p.prItemId);if(rows.reduce((s,l)=>s+l.receivedQty,0)!==p.requestedQty){onNotify('error',`${p.itemName}: 발주 수량과 입고 합계가 일치해야 합니다.`);return;}for(const l of rows){const key=`${l.itemId}:${l.lotNumber.trim().toLowerCase()}`;if(!l.lotNumber.trim()||keys.has(key)||!Number.isInteger(l.receivedQty)||l.receivedQty<1||(p.hasExpiration&&!l.expirationDate)||(l.manufactureDate&&l.expirationDate&&l.manufactureDate>l.expirationDate)){onNotify('error','LOT 번호, 중복, 수량 및 날짜를 확인하세요.');return;}keys.add(key);}}
 lock.current=true;setBusy(true);try{const r=await inboundService.complete(selected.purchaseId,note,lots.map(l=>({...l,lotNumber:l.lotNumber.trim()})));setSelected(null);onNotify('success',`${r.inboundNo} 입고 완료`);await load();onDataChanged();}catch(e){onNotify('error',err(e));}finally{lock.current=false;setBusy(false);}};
 const filteredRecords=history.filter(r=>[r.refDocNo,r.purchaseNo,r.lotNumber,r.itemName,r.itemCode].some(v=>String(v??'').toLowerCase().includes(search.trim().toLowerCase())));
 const pagedRecords=filteredRecords.slice((page-1)*pageSize,page*pageSize);
  return (
    <div className="space-y-4">
      <div className="pb-3 border-b border-[#D5DBE3]">
        <h2 className="text-sm font-bold text-slate-900">입고 및 LOT 등록 관리</h2>
        <p className="text-[11px] text-slate-500 mt-0.5">
          최종 승인된 발주서를 기준으로 실물 입고 처리 및 LOT·유효기간을 등록합니다.
        </p>
      </div>

      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
      {/* Approved POs Ready for Inbound */}
      <div className="bg-white border border-[#D5DBE3] rounded-[3px] overflow-hidden">
        <div className="px-3.5 py-2.5 bg-[#FAFBFD] border-b border-[#D5DBE3]">
          <h3 className="text-xs font-bold text-slate-900">
            입고 대기 승인 발주서 ({orders.length}건)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#F4F6F9] border-b border-[#CBD5E1] text-[11px] text-slate-600">
              <tr>
                <th className="text-left font-semibold px-3 py-2">발주번호</th>
                <th className="text-left font-semibold px-3 py-2">사업팀</th>
                <th className="text-left font-semibold px-3 py-2">거래처</th>
                <th className="text-left font-semibold px-3 py-2">발주 품목 / 잔여수량</th>
                <th className="text-left font-semibold px-3 py-2">승인일시</th>
                <th className="text-left font-semibold px-3 py-2">상태</th>
                <th className="text-right font-semibold px-3 py-2">처리</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E9F0]">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-6 text-center text-slate-500">
                    현재 입고 대기 중인 승인 발주서가 없습니다.
                  </td>
                </tr>
              ) : (
                orders.slice((orderPage-1)*orderSize,orderPage*orderSize).map((po) => (
                  <tr key={po.purchaseId} className="hover:bg-[#F8FAFC]">
                    <td className="px-3 py-2 font-mono font-semibold text-[#1B365D] whitespace-nowrap">
                      {po.requestNo}
                    </td>
                    <td className="px-3 py-2 text-slate-600 whitespace-nowrap">{po.departmentName}</td>
                    <td className="px-3 py-2 font-medium text-slate-900 whitespace-nowrap">
                      {po.supplierName}
                    </td>
                    <td className="px-3 py-2 text-slate-700">
                      {po.itemSummary || "입고 처리에서 상세 확인"}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {po.approvedAt}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <ApprovalStatusBadge status="APPROVED" />
                    </td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">
                      {policy.canProcessInbound ? (
                        <button
                          type="button"
                          disabled={busy} onClick={() => void open(po)}
                          className="px-2.5 py-1 rounded-[2px] bg-[#1B365D] text-white hover:bg-[#142947] text-[11px] font-medium"
                        >
                          입고·LOT 등록
                        </button>
                      ) : (
                        <span className="text-slate-400">권한 없음</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
 <Pagination currentPage={orderPage} totalItems={orders.length} pageSize={orderSize} onPageChange={setOrderPage} onPageSizeChange={setOrderSize}/>
      </div>

      {/* Inbound History Table */}
      <div className="bg-white border border-[#D5DBE3] rounded-[3px] overflow-hidden">
        <div className="px-3.5 py-2.5 bg-[#FAFBFD] border-b border-[#D5DBE3] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-slate-900">입고 및 LOT 등록 완료 내역</h3>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {setSearch(e.target.value);setPage(1);}}
              placeholder="입고번호, 발주번호, LOT, 품목 검색"
              className="w-full pl-8 pr-2.5 py-1 text-xs border border-[#CBD5E1] rounded-[3px] bg-white focus:outline-none focus:border-[#1B365D]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#F4F6F9] border-b border-[#CBD5E1] text-[11px] text-slate-600">
              <tr>
                <th className="text-left font-semibold px-3 py-2">입고번호</th>
                <th className="text-left font-semibold px-3 py-2">발주번호</th>
                <th className="text-left font-semibold px-3 py-2">SKU</th>
                <th className="text-left font-semibold px-3 py-2">품목명</th>
                <th className="text-left font-semibold px-3 py-2">LOT 번호</th>
                <th className="text-right font-semibold px-3 py-2">입고수량</th>
                <th className="text-left font-semibold px-3 py-2">유효기간</th>
                <th className="text-left font-semibold px-3 py-2">담당자 · 일시</th>
                <th className="text-right font-semibold px-3 py-2">라벨</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E9F0]">
              {pagedRecords.length===0 && <tr><td colSpan={9} className="px-3 py-6 text-center text-slate-500">입고 이력이 없습니다.</td></tr>}
              {pagedRecords.map((rec) => (
                <tr key={rec.movementId} className="hover:bg-[#F8FAFC]">
                  <td className="px-3 py-2 font-mono font-semibold text-slate-900 whitespace-nowrap">
                    {rec.refDocNo}
                  </td>
                  <td className="px-3 py-2 font-mono text-[#1B365D] whitespace-nowrap">
                    {rec.purchaseNo}
                  </td>
                  <td className="px-3 py-2 font-mono text-slate-600 whitespace-nowrap">{rec.itemCode}</td>
                  <td className="px-3 py-2 font-medium text-slate-900">{rec.itemName}</td>
                  <td className="px-3 py-2 font-mono font-medium text-slate-800 whitespace-nowrap">
                    {rec.lotNumber}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold text-[#1B365D] whitespace-nowrap">
                    +{rec.changeQty} {rec.unit ?? ""}
                  </td>
                  <td className="px-3 py-2 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                    {rec.expirationDate || '-'}
                  </td>
                  <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                    {rec.actorName} · <span className="font-mono">{rec.occurredAt}</span>
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      onClick={() => setQrRecord(rec)}
                      className="p-1 rounded-[2px] border border-[#CBD5E1] text-slate-600 hover:bg-[#F3F5F8]"
                      title="LOT 바코드/QR 보기"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination
          currentPage={page}
          totalItems={filteredRecords.length}
          pageSize={pageSize}
          onPageChange={setPage} onPageSizeChange={setPageSize}
        />
      </div>

      {selected && <Modal isOpen={true} onClose={()=>{if(!busy)setSelected(null);}} title={`입고 및 LOT 등록 — ${selected.requestNo}`} subtitle={`${selected.supplierName} (${selected.departmentName})`} maxWidthClass="max-w-3xl" footer={<><button className={btn} disabled={busy} onClick={()=>setSelected(null)}>취소</button><button type="submit" form="inbound-form" disabled={busy} className="px-3.5 py-1.5 text-xs font-medium rounded-[3px] bg-[#1B365D] text-white hover:bg-[#142947] disabled:opacity-50">입고 확정 및 재고 반영</button></>}>
      <form id="inbound-form" onSubmit={e=>{e.preventDefault();void submit();}} className="space-y-3 text-xs">
      {lines.map(p=><div key={p.prItemId} className="p-3.5 border border-[#D5DBE3] rounded-[3px] bg-[#FAFBFD] space-y-2.5">
      <div className="flex items-center justify-between border-b border-[#E5E9F0] pb-2"><div><span className="font-mono text-[#1B365D] font-semibold mr-2">{p.itemCode}</span><span className="font-semibold text-slate-900">{p.itemName}</span></div><span className="font-mono text-slate-600">입고 합계: {lots.filter(l=>l.prItemId===p.prItemId).reduce((s,l)=>s+l.receivedQty,0)} / {p.requestedQty}</span></div>
      {lots.map((l,i)=>l.prItemId===p.prItemId&&<div key={i} className="space-y-2 border-b border-[#E5E9F0] pb-2"><div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5"><label>금번 입고수량<input required type="number" min={1} max={p.requestedQty} step={1} className={input} value={l.receivedQty} onChange={e=>update(i,{receivedQty:Number(e.target.value)})}/></label><label className="sm:col-span-2">LOT 번호<input required maxLength={100} className={input} value={l.lotNumber} onChange={e=>update(i,{lotNumber:e.target.value})}/></label><label>제조일자<input type="date" className={input} value={l.manufactureDate??''} onChange={e=>update(i,{manufactureDate:e.target.value||null})}/></label>{p.hasExpiration&&<label>유효기간 만료일<input required type="date" className={input} value={l.expirationDate??''} onChange={e=>update(i,{expirationDate:e.target.value||null})}/></label>}</div><button type="button" className={btn} disabled={busy||lots.filter(x=>x.prItemId===p.prItemId).length===1} onClick={()=>setLots(old=>old.filter((_,j)=>j!==i))}>LOT 삭제</button></div>)}
      <button type="button" className={btn} disabled={busy} onClick={()=>setLots(old=>[...old,{...newLot(p),receivedQty:1}])}>LOT 추가</button></div>)}
      <label className="block">검수 비고<textarea className={input} maxLength={500} value={note} onChange={e=>setNote(e.target.value)}/></label></form></Modal>}
      {qrRecord && <BarcodeQrModal isOpen={true} onClose={()=>setQrRecord(null)} title="입고 LOT 바코드 및 QR 라벨" codeValue={qrRecord.lotNumber} sku={qrRecord.itemCode} itemName={qrRecord.itemName} lotNo={qrRecord.lotNumber} extraMeta={`입고 ${qrRecord.changeQty} ${qrRecord.unit??''}`}/>}
    </div>
  );
};
