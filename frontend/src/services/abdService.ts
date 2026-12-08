import { authenticatedFetch, remoteHttpRequest, wrapResponse } from './apiClient';
import type { Item, Supplier, PurchaseOrder, BusinessTeam, User } from '../types/erp';
const teams: Record<number, BusinessTeam> = {1:'생활용품사업팀',2:'화장품사업팀',3:'건강식품사업팀'};
type RawItem = {item_id:number;item_code:string;item_name:string;department_id:number;category:string;unit:string;unit_price:number;safety_stock:number;has_expiration:boolean;is_active:boolean;updated_at:string};
type RawSupplier = Pick<Supplier,'id'|'code'|'name'|'contactName'|'contactPhone'|'status'>;
function supplier(s: RawSupplier): Supplier { return {...s,id:String(s.id),contactName:s.contactName??'',contactPhone:s.contactPhone??'',businessNo:'',email:'',address:'',leadTimeDays:0,category:'생활용품사업팀'}; }
function id(v:string) { const n=Number(v); if(!Number.isSafeInteger(n)||n<=0) throw new Error('유효하지 않은 ID입니다.'); return n; }
export type SupplierItem = {itemId:number;itemCode:string;itemName:string;departmentId:number;departmentName:string;unit:string;unitPrice:number;isActive:boolean};
export const abdService = {
 getSupplierItems(v:string){return remoteHttpRequest<SupplierItem[]>(`/suppliers/${id(v)}/items`);},
 registerSupplierItems(v:string, ids:string[]){return remoteHttpRequest<void>(`/suppliers/${id(v)}/items`,{method:'POST',body:JSON.stringify({itemIds:ids.map(id)})});},
 removeSupplierItem(v:string,itemId:string){return remoteHttpRequest<void>(`/suppliers/${id(v)}/items/${id(itemId)}`,{method:'DELETE'});},
 async getItems() {
  const r=await authenticatedFetch('/items');
  if(!r.ok) throw new Error(`품목 조회 실패 (${r.status})`);
  const raw=await r.json(); const rows:RawItem[]=Array.isArray(raw)?raw:raw.value;
  if(!Array.isArray(rows)) throw new Error('품목 응답 형식 오류');
  return wrapResponse(rows.map((i):Item=>{if(!teams[i.department_id])throw new Error('알 수 없는 부서');return {id:String(i.item_id),sku:i.item_code,name:i.item_name,team:teams[i.department_id],category:i.category,unit:i.unit,unitPrice:i.unit_price,safetyStock:i.safety_stock,manageExpiry:i.has_expiration,status:i.is_active?'ACTIVE':'DISCONTINUED',updatedAt:i.updated_at,spec:'',supplierId:'',supplierName:'',barcode:''};}));
 },
 async getSuppliers(){const r=await remoteHttpRequest<RawSupplier[]>('/suppliers');return {...r,data:r.data.map(supplier)};},
 async saveSupplier(s:Pick<Supplier,'code'|'name'|'contactName'|'contactPhone'|'status'>&{id?:string},_actor:User){const r=await remoteHttpRequest<RawSupplier>(s.id?`/suppliers/${id(s.id)}`:'/suppliers',{method:s.id?'PUT':'POST',body:JSON.stringify({code:s.code,name:s.name,contactName:s.contactName,contactPhone:s.contactPhone,status:s.status})});return {...r,data:supplier(r.data)};},
 getPurchaseOrders(){return remoteHttpRequest<PurchaseOrder[]>('/purchase-orders');},
 getPurchaseOrder(idValue:string){return remoteHttpRequest<PurchaseOrder>(`/purchase-orders/${id(idValue)}`);},
 createPurchaseOrder(p:{approvalRequestMode?: 'NORMAL' | 'EMERGENCY_PROXY';emergencyReason?:string|null;team:BusinessTeam;supplierId:string;note:string;lines:{itemId:string;orderedQty:number}[]},_actor:User){return remoteHttpRequest<PurchaseOrder>('/purchase-orders',{method:'POST',body:JSON.stringify({...p,supplierId:id(p.supplierId),lines:p.lines.map(l=>({...l,itemId:id(l.itemId)}))})});},
 cancelPurchaseOrder(v:string,_actor:User){return remoteHttpRequest<PurchaseOrder>(`/purchase-orders/${id(v)}/cancel`,{method:'PATCH'});},
 processApproval(docType:'PO'|'OUTBOUND',docId:string,decision:'APPROVE'|'REJECT',comment:string){return remoteHttpRequest<{docType:string;docId:string;status:string;isDelegated:boolean;approverName:string}>('/approvals',{method:'POST',body:JSON.stringify({docType,docId:id(docId),decision,comment:comment.trim()})});}
};
