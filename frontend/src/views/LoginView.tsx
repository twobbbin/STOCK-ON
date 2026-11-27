import React, { useEffect, useState } from 'react';
import { Lock, Mail } from 'lucide-react';
import { erpService, getRoleLabel } from '../services/erpService';
import { User } from '../types/erp';

interface LoginViewProps {
  onLoginSuccess: (user: User) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onLoginSuccess }) => {
  const [email, setEmail] = useState('exec.hq@stockon.co.kr');
  const [password, setPassword] = useState('stockon1234');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoAccounts, setDemoAccounts] = useState<User[]>([]);

  useEffect(() => {
    erpService.getDemoAccounts().then((res) => setDemoAccounts(res.data));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await erpService.login(email, password);
      onLoginSuccess(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : '로그인에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = async (account: User) => {
    setError('');
    setLoading(true);
    try {
      const res = await erpService.login(account.email, account.password);
      onLoginSuccess(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : '로그인에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F5F8] flex flex-col">
      {/* Top Corporate ERP Bar */}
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
          <span className="text-xs text-slate-200">재고·물류 및 전자결재 통합 ERP</span>
        </div>
        <span className="text-[11px] text-slate-300 hidden sm:inline">사내 업무 포털</span>
      </header>

      {/* Main Portal Box */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-4xl bg-white border border-[#D5DBE3] rounded-[4px] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Left Sign-in Form */}
          <div className="lg:col-span-5 p-6 sm:p-7 border-b lg:border-b-0 lg:border-r border-[#D5DBE3]">
            <div className="pb-4 border-b border-[#E5E9F0]">
              <h1 className="text-base font-bold text-slate-900">사내 계정 로그인</h1>
              <p className="text-[11px] text-slate-500 mt-1">
                부여받은 사내 이메일과 비밀번호로 로그인하십시오.
              </p>
            </div>

            {error && (
              <div className="mt-4 px-3 py-2 rounded-[3px] border border-[#FECACA] bg-[#FEF2F2] text-xs text-[#991B1B] font-medium">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1" htmlFor="login-email">
                  사내 이메일
                </label>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@stockon.co.kr"
                    className="w-full pl-8 pr-2.5 py-2 text-xs border border-[#CBD5E1] rounded-[3px] bg-white text-slate-900 focus:outline-none focus:border-[#1B365D] focus:ring-1 focus:ring-[#1B365D]"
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
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="비밀번호 입력"
                    className="w-full pl-8 pr-2.5 py-2 text-xs border border-[#CBD5E1] rounded-[3px] bg-white text-slate-900 focus:outline-none focus:border-[#1B365D] focus:ring-1 focus:ring-[#1B365D]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2 px-4 bg-[#1B365D] hover:bg-[#142947] text-white text-xs font-medium rounded-[3px] disabled:opacity-60"
              >
                {loading ? '인증 확인 중...' : '로그인'}
              </button>
            </form>

            <div className="mt-6 pt-4 border-t border-[#E5E9F0] text-[11px] text-slate-500 space-y-1">
              <div>운영 부서: 생활용품사업팀 · 화장품사업팀 · 건강식품사업팀</div>
              <div>업무 범위: 품목/거래처 · 발주/전자결재 · 입출고/LOT · 재고실사</div>
            </div>
          </div>

          {/* Right Account Directory Table */}
          <div className="lg:col-span-7 p-6 sm:p-7 bg-[#FAFBFD]">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E9F0]">
              <div>
                <h2 className="text-xs font-bold text-slate-900">권한·부서별 테스트 계정 바로가기</h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  행 클릭 시 해당 권한 계정으로 즉시 접속합니다. (공통 PW: <span className="font-mono">stockon1234</span>)
                </p>
              </div>
            </div>

            <div className="mt-3 border border-[#D5DBE3] rounded-[3px] bg-white overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-[#F4F6F9] border-b border-[#CBD5E1] text-[11px] text-slate-600">
                  <tr>
                    <th className="text-left font-semibold px-3 py-2">성명</th>
                    <th className="text-left font-semibold px-3 py-2">소속 부서</th>
                    <th className="text-left font-semibold px-3 py-2">권한</th>
                    <th className="text-left font-semibold px-3 py-2">계정 이메일</th>
                    <th className="text-right font-semibold px-3 py-2">접속</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E9F0]">
                  {demoAccounts.map((acc) => (
                    <tr
                      key={acc.id}
                      onClick={() => handleQuickLogin(acc)}
                      className="hover:bg-[#EDF3FA] cursor-pointer"
                    >
                      <td className="px-3 py-2 font-medium text-slate-900 whitespace-nowrap">
                        {acc.name} {acc.position}
                      </td>
                      <td className="px-3 py-2 text-slate-600 whitespace-nowrap">{acc.department}</td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <span className="inline-block px-1.5 py-0.5 text-[11px] font-medium bg-[#EDF3FA] text-[#1B365D] border border-[#C6D6EA] rounded-[2px]">
                          {getRoleLabel(acc.role)}
                        </span>
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] text-slate-600">{acc.email}</td>
                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        <span className="text-[11px] font-semibold text-[#1B365D]">로그인</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
