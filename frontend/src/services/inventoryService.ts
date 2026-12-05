import { API_CONFIG, wrapResponse } from './apiClient';
import type { BusinessTeam, InventoryLot, Item } from '../types/erp';
import { abdService } from './abdService';
const teams: Record<number, BusinessTeam> = {1:'생활용품사업팀',2:'화장품사업팀',3:'건강식품사업팀'};
function team(id:number):BusinessTeam { if(!teams[id]) throw new Error('알 수 없는 부서'); return teams[id]; }
export async function inventoryRequest<T>(path:string, method='GET', body?:unknown):Promise<T> {
 const token=sessionStorage.getItem('stockon_access_token');
 const response=await fetch(`${API_CONFIG.BASE_URL}${path}`, {method,headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const raw=await response.text();
 let data: any;
 try { data=raw ? JSON.parse(raw) : null; } catch { data=null; }
 if(!response.ok) throw new Error(data?.message || (response.status===409?'데이터가 변경되었거나 이미 처리되었습니다. 다시 조회해 주세요.':`API 요청 실패 (${response.status})`));
 if(data===null) throw new Error('서버 응답 형식이 올바르지 않습니다.');
 return data as T;
}
type RawLot={lotId:number;itemId:number;departmentId:number;itemCode:string;itemName:string;unit:string;quantity:number;lotNumber:string;manufactureDate?:string;expirationDate?:string;receivedAt:string;version:number;expirationStatus:string};
function lot(r:RawLot):InventoryLot {return {id:String(r.lotId),itemId:String(r.itemId),sku:r.itemCode,itemName:r.itemName,team:team(r.departmentId),unit:r.unit,quantity:r.quantity,lotNo:r.lotNumber,manufacturedDate:r.manufactureDate??'',expiryDate:r.expirationDate??null,inboundDate:r.receivedAt,warehouseZone:'공용 창고',poNo:'',version:r.version,status:r.quantity===0?'DEPLETED':r.expirationStatus==='EXPIRED'?'EXPIRED':r.expirationStatus==='EXPIRING'?'EXPIRING_SOON':'NORMAL'};}
export const inventoryService={
 async getItems(){const r=await abdService.getItems();return {...r,data:r.data.map(i=>({...i,barcode:i.sku}))};},
 async saveItem(p:Omit<Item,'id'|'updatedAt'>&{id?:string}){
 const departmentId=Number(Object.keys(teams).find(k=>teams[Number(k)]===p.team));
 const body={departmentId,itemCode:p.sku,itemName:p.name,category:p.category,unit:p.unit,hasExpiration:p.manageExpiry,safetyStock:p.safetyStock,unitPrice:p.unitPrice};
 const result=await inventoryRequest<{itemId:number;message:string}>(p.id?`/items/${p.id}`:'/items',p.id?'PUT':'POST',body);
 const id=String(result.itemId);
 if(p.status==='DISCONTINUED'||p.id) await inventoryRequest(`/items/${id}/status`,'PATCH',{active:p.status==='ACTIVE'});
 const item=(await this.getItems()).data.find(i=>i.id===id);if(!item)throw new Error('저장된 품목을 다시 조회할 수 없습니다.');return wrapResponse(item,result.message);
 },
 async getLots(){return wrapResponse((await inventoryRequest<RawLot[]>('/inventory')).map(lot));},
 async adjust(l:InventoryLot,actualQty:number,reason:string){if(l.version===undefined)throw new Error('LOT를 다시 조회하세요.');return inventoryRequest<{message:string}>(`/stocktakes/lots/${l.id}`,'POST',{actualQty,expectedVersion:l.version,reason});},
 async safetyStock(id:string,safetyStock:number){return inventoryRequest<{message:string}>(`/inventory/items/${id}/safety-stock`,'PATCH',{safetyStock});}
};
