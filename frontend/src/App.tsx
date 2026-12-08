/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { ToastContainer, ToastMessage } from './components/common/Toast';
import { Header } from './components/layout/Header';
import { Sidebar } from './components/layout/Sidebar';
import { SESSION_EXPIRED_EVENT } from './services/apiClient';
import { erpService } from './services/erpService';
import { EmergencyDelegation, MenuKey, User } from './types/erp';
import { ApprovalView } from './views/ApprovalView';
import { DashboardView } from './views/DashboardView';
import { HistoryView } from './views/HistoryView';
import { InboundView } from './views/InboundView';
import { InventoryView } from './views/InventoryView';
import { ItemManagementView } from './views/ItemManagementView';
import { LoginView } from './views/LoginView';
import { ConnectedOutboundView } from './views/ConnectedOutboundView';
import { PurchaseOrderView } from './views/PurchaseOrderView';
import { SystemAdminView } from './views/SystemAdminView';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [restoring, setRestoring] = useState(true);
  const [approvalTarget,setApprovalTarget] = useState<{type:'PO'|'OUTBOUND';id:string}|null>(null);
  const [activeMenu, setActiveMenu] = useState<MenuKey>('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [pendingApprovalCount, setPendingApprovalCount] = useState(0);
  const [activeDelegations, setActiveDelegations] = useState<EmergencyDelegation[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((type: 'success' | 'error', text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const syncContext = useCallback(async (currentUser: User | null) => {
    if (!currentUser) return;
    const currentPolicy = erpService.getUserPolicy(currentUser.role);
    const dels: EmergencyDelegation[] = [];
    setActiveDelegations(dels);

    const dash = await erpService.getDashboardData(currentUser);
    setPendingApprovalCount(dash.data.pendingApprovalsCount);

    setActiveMenu((prev) => {
      const allowed = new Set(currentPolicy.allowedMenus);
      if (dels.length > 0) allowed.add('approvals');
      return allowed.has(prev) ? prev : 'dashboard';
    });
  }, []);

  useEffect(() => {
    syncContext(user).catch((error) => notify('error', error instanceof Error ? error.message : '조회 실패'));
  }, [user, refreshTick, syncContext, notify]);

  useEffect(() => {
    let active = true;
    erpService.restoreSession().then((restored) => {
      if (active) setUser(restored);
    }).catch((error) => {
      if (active) notify('error', error instanceof Error ? error.message : '세션 확인 실패');
    }).finally(() => { if (active) setRestoring(false); });
    return () => { active = false; };
  }, [notify]);

  useEffect(() => {
    const onExpired = () => {
      setUser(null);
      setActiveMenu('dashboard');
      setMobileOpen(false);
      setPendingApprovalCount(0);
      setToasts([]);
      notify('error', '로그인 세션이 만료되었거나 인증이 유효하지 않습니다. 다시 로그인해 주세요.');
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, [notify]);

  const handleDataChanged = () => {
    setRefreshTick((t) => t + 1);
  };

  const handleLoginSuccess = (loggedInUser: User) => {
    setUser(loggedInUser);
    setActiveMenu('dashboard');
    setRefreshTick((t) => t + 1);
    notify('success', `${loggedInUser.name} (${loggedInUser.department})님으로 로그인되었습니다.`);
  };

  const handleLogout = async () => {
    await erpService.logout(user);
    setUser(null);
    setActiveMenu('dashboard');
  };


  if (restoring) return <div className="p-6 text-sm">인증 확인 중...</div>;

  if (!user) {
    return (
      <>
        <LoginView onLoginSuccess={handleLoginSuccess} />
        <ToastContainer
          toasts={toasts}
          onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
        />
      </>
    );
  }

  const currentPolicy = erpService.getUserPolicy(user.role);
  const navigate = (menu: MenuKey) => {
    setApprovalTarget(null);
    if (currentPolicy.allowedMenus.includes(menu)) setActiveMenu(menu);
    else notify('error', '접근 권한이 없습니다.');
  };
  const visibleMenu = currentPolicy.allowedMenus.includes(activeMenu) ? activeMenu : 'dashboard';

  return (
    <div className="min-h-screen bg-[#F3F5F8] flex flex-col">
      <Header
        user={user}
        policy={currentPolicy}
        activeMenu={activeMenu}
        activeDelegations={activeDelegations}
        onOpenMobileMenu={() => setMobileOpen(true)}
        onLogout={handleLogout}
        onNavigateHome={() => setActiveMenu('dashboard')}
      />

      <div className="flex-1 flex min-w-0">
        <Sidebar
          user={user}
          policy={currentPolicy}
          activeMenu={activeMenu}
          pendingApprovalCount={pendingApprovalCount}
          activeDelegations={activeDelegations}
          onSelectMenu={navigate}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
        />

        <main className="flex-1 min-w-0 p-4 sm:p-5 max-w-[1440px] w-full mx-auto">
          {visibleMenu === 'dashboard' && (
            <DashboardView
              user={user}
              onNavigate={navigate}
              onOpenApproval={(type,id)=>{if(currentPolicy.allowedMenus.includes('approvals')){setApprovalTarget({type,id});setActiveMenu('approvals');}}}
              refreshTick={refreshTick}
            />
          )}
          {visibleMenu === 'items' && (
            <ItemManagementView
              user={user}
              policy={currentPolicy}
              onNotify={notify}
              onDataChanged={handleDataChanged}
            />
          )}
          {visibleMenu === 'purchaseOrders' && (
            <PurchaseOrderView
              user={user}
              policy={currentPolicy}
              onNotify={notify}
              onDataChanged={handleDataChanged}
            />
          )}
          {visibleMenu === 'approvals' && (
            <ApprovalView
              initialTarget={approvalTarget}
              user={user}
              policy={currentPolicy}
              activeDelegations={activeDelegations}
              onNotify={notify}
              onDataChanged={handleDataChanged}
            />
          )}
          {visibleMenu === 'inbound' && (
            <InboundView
              user={user}
              policy={currentPolicy}
              onNotify={notify}
              onDataChanged={handleDataChanged}
            />
          )}
          {visibleMenu === 'outbound' && (
            <ConnectedOutboundView
              user={user}
              onNotify={notify}
              onDataChanged={handleDataChanged}
            />
          )}
          {visibleMenu === 'inventory' && (
            <InventoryView
              user={user}
              policy={currentPolicy}
              onNotify={notify}
              onDataChanged={handleDataChanged}
            />
          )}
          {visibleMenu === 'history' && (
            <HistoryView user={user} policy={currentPolicy} onNotify={notify} />
          )}
          {visibleMenu === 'system' && (
            <SystemAdminView
              user={user}
              onNotify={notify}
              onDataChanged={handleDataChanged}
            />
          )}
        </main>
      </div>

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
