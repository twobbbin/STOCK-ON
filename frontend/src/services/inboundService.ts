import { inventoryRequest } from './inventoryService';
export interface ApprovedPurchase { purchaseId:number; requestNo:string; departmentName:string; supplierName:string; approvedAt:string; itemSummary?:string; }
export interface PurchaseLine {prItemId:number; itemId:number; itemCode:string; itemName:string; requestedQty:number; hasExpiration:boolean;}
export interface ReceiptLot {prItemId:number; itemId:number; lotNumber:string; manufactureDate:string|null; expirationDate:string|null; receivedQty:number;}
export interface Movement {movementId:number; departmentId:number; itemCode:string; itemName:string; lotNumber:string; movementType:'INBOUND'|'OUTBOUND'|'ADJUSTMENT'; beforeQty:number; changeQty:number; afterQty:number; actorName:string; occurredAt:string; refDocNo?:string; purchaseNo?:string; expirationDate?:string; unit?:string; reason?:string;}
export const inboundService={
 list:()=>inventoryRequest<ApprovedPurchase[]>('/inbounds/approved-purchases'),
 detail:(id:number)=>inventoryRequest<ApprovedPurchase & {status:string;items:PurchaseLine[]}>(`/inbounds/purchases/${id}`),
 complete:(id:number,note:string,items:ReceiptLot[])=>inventoryRequest<{inboundNo:string;message:string}>(`/inbounds/purchases/${id}/complete`,'POST',{note,items}),
 movements:()=>inventoryRequest<Movement[]>('/inventory/movements')
};
