import React from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Boxes,
  ClipboardList,
  FileCheck2,
  History,
  LayoutDashboard,
  Package,
  Settings,
  X,
} from 'lucide-react';
import { EmergencyDelegation, MenuKey, RolePermissionPolicy, User } from '../../types/erp';

export interface NavMenuItem {
  key: MenuKey;
  label: string;
  section: '업무 현황' | '기준 정보' | '발주·출고' | '물류·재고' | '관리자';
  icon: React.FC<{ className?: string }>;
}

export const NAV_ITEMS: NavMenuItem[] = [
  { key: 'dashboard', label: '대시보드', section: '업무 현황', icon: LayoutDashboard },
  { key: 'items', label: '품목·거래처 관리', section: '기준 정보', icon: Package },
  { key: 'purchaseOrders', label: '발주 관리', section: '발주·출고', icon: ClipboardList },
  { key: 'outbound', label: '출고 관리', section: '발주·출고', icon: ArrowUpFromLine },
  { key: 'approvals', label: '전자결재', section: '발주·출고', icon: FileCheck2 },
  { key: 'inbound', label: '입고 관리', section: '물류·재고', icon: ArrowDownToLine },
  { key: 'inventory', label: '재고·LOT 관리', section: '물류·재고', icon: Boxes },
  { key: 'history', label: '입출고 이력', section: '물류·재고', icon: History },
  { key: 'system', label: '시스템 관리', section: '관리자', icon: Settings },
];

interface SidebarProps {
  user: User;
  policy: RolePermissionPolicy;
  activeMenu: MenuKey;
  pendingApprovalCount: number;
  activeDelegations: EmergencyDelegation[];
  onSelectMenu: (menu: MenuKey) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  user,
  policy,
  activeMenu,
  pendingApprovalCount,
  activeDelegations,
  onSelectMenu,
  mobileOpen,
  onCloseMobile,
}) => {
  const hasDelegatedApproval = activeDelegations.length > 0;
  const allowedSet = new Set<MenuKey>(policy.allowedMenus);
  if (hasDelegatedApproval) {
    allowedSet.add('approvals');
  }

  const visibleItems = NAV_ITEMS.filter((item) => allowedSet.has(item.key));
  const sections: NavMenuItem['section'][] = [
    '업무 현황',
    '기준 정보',
    '발주·출고',
    '물류·재고',
    '관리자',
  ];

  const sidebarContent = (
    <div className="flex flex-col h-full w-[224px] bg-white text-slate-800 select-none">
      {/* Mobile Header inside drawer */}
      <div className="lg:hidden h-12 px-4 flex items-center justify-between border-b border-[#D5DBE3] bg-[#1B365D] text-white shrink-0">
        <span className="text-sm font-bold tracking-tight">STOCK:ON 시스템</span>
        <button
          type="button"
          onClick={onCloseMobile}
          className="p-1 rounded-[2px] text-slate-200 hover:text-white"
          aria-label="메뉴 닫기"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Sections */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4" aria-label="주 메뉴">
        {sections.map((sectionName) => {
          const sectionItems = visibleItems.filter((i) => i.section === sectionName);
          if (sectionItems.length === 0) return null;

          return (
            <div key={sectionName}>
              <div className="px-2.5 mb-1 text-[11px] font-semibold text-slate-400">
                {sectionName}
              </div>
              <div className="space-y-0.5">
                {sectionItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeMenu === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        onSelectMenu(item.key);
                        onCloseMobile();
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-[3px] text-[12.5px] transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-[#E8EEF6] text-[#1B365D] font-semibold'
                          : 'text-slate-700 font-medium hover:bg-[#F3F5F8] hover:text-slate-900'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            isActive ? 'text-[#1B365D]' : 'text-slate-400'
                          }`}
                        />
                        <span className="truncate">{item.key === 'items' && !policy.canManageItems ? '품목·거래처 조회' : item.label}</span>
                      </span>

                      {item.key === 'approvals' && pendingApprovalCount > 0 && (
                        <span
                          className={`ml-2 px-1.5 py-0.5 text-[10px] font-mono tabular-nums rounded-[2px] ${
                            isActive
                              ? 'bg-[#1B365D] text-white'
                              : 'bg-[#EDF3FA] text-[#1B365D] border border-[#C6D6EA]'
                          }`}
                        >
                          {pendingApprovalCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Bottom Account Context */}
      <div className="md:hidden px-3.5 py-3 border-t border-[#D5DBE3] bg-[#F8FAFC] shrink-0 text-[11px]">
        <div className="font-semibold text-slate-900 truncate">
          {user.name} {user.position}
        </div>
        <div className="text-slate-500 mt-0.5 truncate">
          {user.department} · {policy.roleLabel}
        </div>
        {hasDelegatedApproval && (
          <div className="mt-1.5 text-[#1B365D] font-semibold">
            비상대결 권한 활성 ({activeDelegations[0].delegatorName})
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 border-r border-[#D5DBE3] bg-white no-print">
        <div className="sticky top-12 h-[calc(100vh-3rem)]">{sidebarContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full border-r border-[#D5DBE3]">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
