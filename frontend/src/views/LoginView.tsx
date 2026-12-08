import React, { useState } from 'react';
import { Eye, EyeOff, Lock, UserRound } from 'lucide-react';
import { erpService } from '../services/erpService';
import { User } from '../types/erp';

interface LoginViewProps {
  onLoginSuccess: (user: User) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onLoginSuccess }) => {
  const [loginId, setLoginId] = useState(()=>{try{return localStorage.getItem('stockon_saved_login_id')??'';}catch{return '';}});
  const [remember,setRemember]=useState(()=>{try{return !!localStorage.getItem('stockon_saved_login_id');}catch{return false;}});
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    if (!loginId.trim()) {
      setError('로그인 ID를 입력해 주세요.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await erpService.login(loginId.trim(), password);
      try { if(remember) localStorage.setItem('stockon_saved_login_id',loginId.trim()); else localStorage.removeItem('stockon_saved_login_id'); } catch { /* storage unavailable */ }
      onLoginSuccess(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : '로그인에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F5F8] flex flex-col">
      <header className="h-12 bg-[#1B365D] text-white px-6 flex items-center justify-between border-b border-[#132846]">
        <div className="flex items-center gap-2.5">
          <svg
            width="20"
            height="20"
            viewBox="0 0 28 28"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <rect width="28" height="28" rx="3" fill="#FFFFFF" fillOpacity="0.14" />
            <path
              d="M8 10.5L14 7L20 10.5V17.5L14 21L8 17.5V10.5Z"
              stroke="white"
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            <path d="M14 7V14M14 14L20 10.5M14 14L8 10.5" stroke="white" strokeWidth="1.5" />
          </svg>
          <span className="text-sm font-bold tracking-tight">STOCK:ON</span>
          <span className="text-white/30">|</span>
          <span className="text-xs text-slate-200">재고·물류 및 전자결재 통합 시스템</span>
        </div>
        <span className="text-[11px] text-slate-300 hidden sm:inline">사내 업무 포털</span>
      </header>
      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-md bg-white border border-[#D5DBE3] rounded-lg shadow-sm p-7 sm:p-9">
        <h1 className="text-xl font-bold text-slate-900">로그인</h1>
        <p className="mt-2 text-sm text-slate-500">발급받은 계정으로 로그인해 주세요.</p>
            {error && (
              <div role="alert" className="mt-4 px-3 py-2 rounded-[3px] border border-[#FECACA] bg-[#FEF2F2] text-xs text-[#991B1B] font-medium">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1" htmlFor="login-id">
                  로그인 ID
                </label>
                <div className="relative">
                  <UserRound className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-id"
                    type="text"
                    autoComplete="username"
                    required
                    value={loginId}
                    disabled={loading}
                    onChange={(e) => { setLoginId(e.target.value); setError(''); }}
                    placeholder="로그인 ID 입력"
                    className="w-full pl-8 pr-2.5 py-3 text-sm border border-[#CBD5E1] rounded-[3px] bg-white text-slate-900 focus:outline-none focus:border-[#1B365D] focus:ring-1 focus:ring-[#1B365D]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1" htmlFor="login-password">
                  비밀번호
                </label>
                <div className="relative">
                  <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    disabled={loading}
                    onChange={(e) => { setPassword(e.target.value); setError(''); }}
                    placeholder="비밀번호 입력"
                    className="w-full pl-8 pr-9 py-3 text-sm border border-[#CBD5E1] rounded-[3px] bg-white text-slate-900 focus:outline-none focus:border-[#1B365D] focus:ring-1 focus:ring-[#1B365D]"
                  />
                  <button type="button" aria-label={showPassword ? "비밀번호 숨기기" : "비밀번호 표시"} aria-pressed={showPassword} onClick={() => setShowPassword(v => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500">{showPassword ? <EyeOff size={16}/> : <Eye size={16}/>}</button>
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={remember} onChange={e=>{setRemember(e.target.checked);if(!e.target.checked){try{localStorage.removeItem('stockon_saved_login_id');}catch{}}}} className="accent-[#1B365D]"/>아이디 저장</label>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 bg-[#1B365D] hover:bg-[#142947] text-white text-sm font-medium rounded-[3px] disabled:opacity-60"
              >
                {loading ? '로그인 중...' : '로그인'}
              </button>
            </form>
        <p className="mt-6 pt-4 border-t border-slate-200 text-xs text-slate-500 text-center">계정 관련 문의는 시스템 관리자에게 연락해 주세요.</p>
        </div>
      </main>
      <footer className="bg-white border-t border-[#D5DBE3] px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
        <div className="flex flex-wrap items-center gap-4">
          <span>개인정보처리방침</span><span>이용약관</span><span>보안 서약</span>
        </div>
        <span>권장 환경: Chrome · Edge 최신 버전 | © 2026 주식회사 스톡온 유통</span>
      </footer>
    </div>
  );
};
