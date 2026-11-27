import React from 'react';
import { LogOut, Menu, RotateCcw } from 'lucide-react';
import { EmergencyDelegation, MenuKey, RolePermissionPolicy, User } from '../../types/erp';
import { NAV_ITEMS } from './Sidebar';

interface HeaderProps {
  user: User;
  policy: RolePermissionPolicy;
  activeMenu: MenuKey;
  activeDelegations: EmergencyDelegation[];
  onOpenMobileMenu: () => void;
  onLogout: () => void;
  onResetDemo: () => void;
  onNavigateHome: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  user,
  policy,
  activeMenu,
  activeDelegations,
  onOpenMobileMenu,
  onLogout,
  onResetDemo,
  onNavigateHome,
}) => {
  const currentNav = NAV_ITEMS.find((n) => n.key === activeMenu);

  return (
    <header className="sticky top-0 z-30 h-12 bg-[#1B365D] text-white border-b border-[#132846] px-4 flex items-center justify-between gap-4 no-print">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-1.5 -ml-1.5 rounded-[3px] text-slate-200 hover:bg-white/10"
          aria-label="메뉴 열기"
        >
          <Menu className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onNavigateHome}
          className="flex items-center gap-2 shrink-0 text-left focus:outline-none"
        >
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
          <span className="text-sm font-bold tracking-tight whitespace-nowrap">STOCK:ON</span>
        </button>

        <span className="text-white/25 hidden sm:inline">|</span>

        <div className="hidden sm:flex items-center gap-1.5 text-xs min-w-0">
          <span className="text-slate-300 whitespace-nowrap">{currentNav?.section || '업무'}</span>
          <span className="text-slate-400">/</span>
          <h1 className="font-semibold text-white truncate">{currentNav?.label || '대시보드'}</h1>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        {activeDelegations.length > 0 && (
          <span className="hidden md:inline-block text-[11px] font-medium text-amber-200 bg-white/10 border border-white/20 px-2 py-0.5 rounded-[2px] whitespace-nowrap">
            비상대결 수행중 ({activeDelegations[0].delegatorName} 위임)
          </span>
        )}

        <div className="hidden md:flex items-center gap-1.5 text-xs text-slate-200 whitespace-nowrap mr-1">
          <span className="font-semibold text-white">{user.name}</span>
          <span className="text-white/40" aria-hidden="true">·</span>
          <span>{user.department}</span>
          <span className="text-white/40" aria-hidden="true">·</span>
          <span className="text-slate-200">{policy.roleLabel}</span>
        </div>

        <button
          type="button"
          onClick={onResetDemo}
          title="초기 샘플 데이터로 복원"
          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-100 border border-white/25 rounded-[3px] hover:bg-white/10 whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3 h-3" />
          <span className="hidden sm:inline">초기화</span>
        </button>

        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-white bg-white/10 border border-white/25 rounded-[3px] hover:bg-white/20 whitespace-nowrap shrink-0"
        >
          <LogOut className="w-3 h-3" />
          <span>로그아웃</span>
        </button>
      </div>
    </header>
  );
};
