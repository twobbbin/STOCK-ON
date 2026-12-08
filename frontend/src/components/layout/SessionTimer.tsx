import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { expireSession, getSessionExpiry } from '../../services/apiClient';

export function SessionTimer() {
  const [remaining, setRemaining] = useState<number | null>(null);
  const [warn, setWarn] = useState(false);
  useEffect(() => {
    const token = sessionStorage.getItem('stockon_access_token');
    const expiry = getSessionExpiry(token);
    if (!token || expiry === null) return;
    let warned = false;
    const tick = () => {
      const seconds = Math.max(0, Math.ceil((expiry - Date.now()) / 1000));
      setRemaining(seconds);
      if (seconds === 0) expireSession(token);
      else if (seconds <= 300 && !warned) { warned = true; setWarn(true); }
    };
    tick();
    const interval = window.setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    return () => { window.clearInterval(interval); document.removeEventListener('visibilitychange', tick); };
  }, []);
  if (remaining === null) return null;
  const time = `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`;
  return <div className="relative shrink-0">
    <div title="로그인 세션 남은 시간" className={`flex items-center gap-1 px-2 py-1 border border-white/25 rounded-[3px] text-[11px] tabular-nums whitespace-nowrap ${remaining <= 60 ? 'text-red-200' : remaining <= 300 ? 'text-amber-200' : 'text-white'}`}>
      <Clock className="w-3 h-3" /><span className="hidden sm:inline">세션 만료</span><span>{time}</span>
    </div>
    {warn && remaining > 0 && <div role="status" className="absolute right-0 top-full mt-2 w-64 bg-white text-slate-800 border border-amber-400 shadow-lg rounded p-3 text-xs whitespace-normal">
      세션 만료까지 5분 이하 남았습니다. 작성 중인 문서를 만료 전에 확인하고 상신해 주세요.
      <button type="button" className="block mt-2 text-blue-800 underline" onClick={() => setWarn(false)}>확인</button>
    </div>}
  </div>;
}
