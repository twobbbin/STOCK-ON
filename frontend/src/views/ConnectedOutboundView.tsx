import { useEffect, useState } from 'react';
import { RemoteOutboundView, type RemoteOutboundUser } from './RemoteOutboundView';
import type { RemoteOutboundItemOption } from '../components/documents/RemoteOutboundRequestDocument';
import { remoteHttpRequest } from '../services/apiClient';
import type { User } from '../types/erp';
interface Props { user: User; onNotify: (type: 'success'|'error', text: string)=>void; onDataChanged: ()=>void; }
export function ConnectedOutboundView({user,onNotify,onDataChanged}: Props) {
  const [actor,setActor] = useState<RemoteOutboundUser|null>(null);
  const [items,setItems] = useState<RemoteOutboundItemOption[]>([]);
  const [error,setError] = useState('');
  const [attempt,setAttempt] = useState(0);
  useEffect(()=>{
    let active=true;
    setActor(null); setError('');
    async function load(){
      const {data} = await remoteHttpRequest<Omit<RemoteOutboundUser,'departmentName'>>('/auth/me');
      const dept = data.departmentId === null ? '전사운영팀' : (await remoteHttpRequest<{deptName:string}>(`/departments/${data.departmentId}`)).data.deptName;
      const options = data.role === 'ROLE_STAFF' || data.role === 'ROLE_MANAGER' ? (await remoteHttpRequest<RemoteOutboundItemOption[]>('/outbound/items')).data : [];
      if(active){setItems(options);setActor({...data,departmentName:dept});}
    }
    load().catch(e=>{if(active)setError(e instanceof Error?e.message:'출고 정보 조회 실패');});
    return ()=>{active=false;};
  },[user.id,attempt]);
  if(error)return <div className="p-4 text-sm">{error} <button onClick={()=>setAttempt(x=>x+1)}>다시 시도</button></div>;
  if(!actor)return <div className="p-4 text-sm">출고 정보 조회 중...</div>;
  return <RemoteOutboundView user={actor} items={items} onNotify={onNotify} onDataChanged={async()=>{
    onDataChanged();
    if(actor.role==='ROLE_STAFF'||actor.role==='ROLE_MANAGER')setItems((await remoteHttpRequest<RemoteOutboundItemOption[]>('/outbound/items')).data);
  }}/>;
}
