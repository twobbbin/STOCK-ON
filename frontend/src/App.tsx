/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { ToastContainer, ToastMessage } from './components/common/Toast';
import { Header } from './components/layout/Header';
import { Sidebar } from './components/layout/Sidebar';
import { erpService } from './services/erpService';
import { EmergencyDelegation, MenuKey, RolePermissionPolicy, User } from './types/erp';
import { ApprovalView } from './views/ApprovalView';
import { DashboardView } from './views/DashboardView';
import { HistoryView } from './views/HistoryView';
import { InboundView } from './views/InboundView';
import { InventoryView } from './views/InventoryView';
import { ItemManagementView } from './views/ItemManagementView';
import { LoginView } from './views/LoginView';
import { OutboundView } from './views/OutboundView';
import { PurchaseOrderView } from './views/PurchaseOrderView';
import { SystemAdminView } from './views/SystemAdminView';

export default function App() {
  const [user, setUser] = useState<User | null>(() => erpService.getCurrentSessionUser());
  const [activeMenu, setActiveMenu] = useState<MenuKey>('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [pendingApprovalCount, setPendingApprovalCount] = useState(0);
  const [activeDelegations, setActiveDelegations] = useState<EmergencyDelegation[]>([]);
  const [policy, setPolicy] = useState<RolePermissionPolicy>(() =>
    erpService.getUserPolicy(user?.role || 'GENERAL_STAFF')
  );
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
    setPolicy(currentPolicy);
    const dels = erpService.getActiveDelegationsForUser(currentUser.id);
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
    syncContext(user);
  }, [user, refreshTick, syncContext]);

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

  const handleResetDemo = async () => {
    await erpService.resetDemoData();
    const freshUser = erpService.getCurrentSessionUser();
    setUser(freshUser);
    setRefreshTick((t) => t + 1);
    notify('success', '초기 샘플 ERP 데이터로 복원되었습니다.');
  };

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

  return (
    <div className="min-h-screen bg-[#F3F5F8] flex flex-col">
      <Header
        user={user}
        policy={policy}
        activeMenu={activeMenu}
        activeDelegations={activeDelegations}
        onOpenMobileMenu={() => setMobileOpen(true)}
        onLogout={handleLogout}
        onResetDemo={handleResetDemo}
        onNavigateHome={() => setActiveMenu('dashboard')}
      />

      <div className="flex-1 flex min-w-0">
        <Sidebar
          user={user}
          policy={policy}
          activeMenu={activeMenu}
          pendingApprovalCount={pendingApprovalCount}
          activeDelegations={activeDelegations}
          onSelectMenu={setActiveMenu}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
        />

        <main className="flex-1 min-w-0 p-4 sm:p-5 max-w-[1440px] w-full mx-auto">
          {activeMenu === 'dashboard' && (
            <DashboardView
              user={user}
              onNavigate={setActiveMenu}
              refreshTick={refreshTick}
            />
          )}
          {activeMenu === 'items' && (
            <ItemManagementView
              user={user}
              policy={policy}
              onNotify={notify}
              onDataChanged={handleDataChanged}
            />
          )}
          {activeMenu === 'purchaseOrders' && (
            <PurchaseOrderView
              user={user}
              policy={policy}
              onNotify={notify}
              onDataChanged={handleDataChanged}
            />
          )}
          {activeMenu === 'approvals' && (
            <ApprovalView
              user={user}
              policy={policy}
              activeDelegations={activeDelegations}
              onNotify={notify}
              onDataChanged={handleDataChanged}
            />
          )}
          {activeMenu === 'inbound' && (
            <InboundView
              user={user}
              policy={policy}
              onNotify={notify}
              onDataChanged={handleDataChanged}
            />
          )}
          {activeMenu === 'outbound' && (
            <OutboundView
              user={user}
              policy={policy}
              onNotify={notify}
              onDataChanged={handleDataChanged}
            />
          )}
          {activeMenu === 'inventory' && (
            <InventoryView
              user={user}
              policy={policy}
              onNotify={notify}
              onDataChanged={handleDataChanged}
            />
          )}
          {activeMenu === 'history' && (
            <HistoryView user={user} policy={policy} onNotify={notify} />
          )}
          {activeMenu === 'system' && (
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
