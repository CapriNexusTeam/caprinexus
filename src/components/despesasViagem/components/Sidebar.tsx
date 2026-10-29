import {
  LayoutDashboard,
  Plane,
  Receipt,
  CheckSquare,
  Sliders,
  X,
  LogOut,
  Users
} from 'lucide-react';
import { ActiveUser, StorageService } from '../services/storage';

export type NavigationTab =
  | 'dashboard'
  | 'rdvs'
  | 'expenses'
  | 'approvals'
  | 'settings'
  | 'admin';

interface SidebarProps {
  currentTab: NavigationTab;
  onSelectTab: (tab: NavigationTab) => void;
  pendingApprovalsCount: number;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  activeUser: ActiveUser;
  onLogout?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  pendingApprovalsCount,
  isOpenMobile,
  onCloseMobile,
  activeUser,
  onLogout
}) => {
  const isAdmin = StorageService.isAdminUser(activeUser);
  const isFinance = StorageService.isFinanceUser(activeUser);

  const navItems = isAdmin
    ? [
        {
          id: 'admin' as NavigationTab,
          label: 'Gestão de Usuários',
          hint: 'Contas e perfis de acesso',
          icon: <Users className="w-4 h-4" />
        },
        {
          id: 'approvals' as NavigationTab,
          label: 'Fila de Auditoria',
          hint: 'Conferência de despesas',
          icon: <CheckSquare className="w-4 h-4" />,
          badge: pendingApprovalsCount > 0 ? pendingApprovalsCount : undefined
        },
        {
          id: 'rdvs' as NavigationTab,
          label: 'Todas as Viagens',
          hint: 'Relatórios corporativos',
          icon: <Plane className="w-4 h-4" />
        },
        {
          id: 'settings' as NavigationTab,
          label: 'Políticas e Tetos',
          hint: 'Regras de reembolso',
          icon: <Sliders className="w-4 h-4" />
        }
      ]
    : isFinance
    ? [
        {
          id: 'approvals' as NavigationTab,
          label: 'Fila de Auditoria',
          hint: 'Conferência de despesas',
          icon: <CheckSquare className="w-4 h-4" />,
          badge: pendingApprovalsCount > 0 ? pendingApprovalsCount : undefined
        },
        {
          id: 'rdvs' as NavigationTab,
          label: 'Todas as Viagens',
          hint: 'Relatórios de colaboradores',
          icon: <Plane className="w-4 h-4" />
        },
        {
          id: 'expenses' as NavigationTab,
          label: 'Notas Fiscais',
          hint: 'Consulta de comprovantes',
          icon: <Receipt className="w-4 h-4" />
        },
        {
          id: 'settings' as NavigationTab,
          label: 'Políticas e Tetos',
          hint: 'Regras de reembolso',
          icon: <Sliders className="w-4 h-4" />
        }
      ]
    : [
        {
          id: 'dashboard' as NavigationTab,
          label: 'Minhas Viagens',
          hint: 'Viagem atual e relatórios',
          icon: <Plane className="w-4 h-4" />
        },
        {
          id: 'expenses' as NavigationTab,
          label: 'Meus Comprovantes',
          hint: 'Notas e recibos anexados',
          icon: <Receipt className="w-4 h-4" />
        },
        {
          id: 'settings' as NavigationTab,
          label: 'Regras de Reembolso',
          hint: 'Limites e políticas',
          icon: <Sliders className="w-4 h-4" />
        }
      ];


  return (
    <>
      {/* Mobile Backdrop */}
      {isOpenMobile && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs lg:hidden"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-40 w-64 bg-[#160811] text-slate-300 flex flex-col border-r border-slate-800 transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          isOpenMobile ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand / Logo */}
        <div className="p-4 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <img
              src="/assets/caprigo_logo.jpg"
              alt="CapriGo"
              className="h-10 w-auto object-contain rounded-lg"
            />
            <div className="min-w-0">
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#3d1222] text-rose-400 border border-rose-500/40 block tracking-wide w-fit">
                RDV Corporativo
              </span>
            </div>
          </div>
          <button
            onClick={onCloseMobile}
            className="lg:hidden text-slate-400 hover:text-white p-1 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 p-4 space-y-1.5 overflow-y-auto">
          <div className="text-[10px] font-bold text-rose-400/80 uppercase tracking-wider px-3 mb-2">
            Módulos Principais
          </div>
          {navItems.map(item => {
            const active = currentTab === item.id;
            const isAuditQueuePending = item.id === 'approvals' && pendingApprovalsCount > 0;
            const pulseClass = isAuditQueuePending
              ? (active ? 'btn-audit-queue-pulse-active' : 'btn-audit-queue-pulse border border-amber-500/50')
              : '';
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-rose-600 to-rose-500 text-white shadow-md shadow-rose-600/20'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-[#250d1b]'
                } ${pulseClass}`}
              >
                <div className="flex items-center gap-3">
                  <span className={active ? 'text-white' : isAuditQueuePending ? 'text-amber-400' : 'text-slate-400'}>{item.icon}</span>
                  <span>{item.label}</span>
                </div>
                {item.badge !== undefined && (
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      isAuditQueuePending && !active
                        ? 'badge-audit-queue-pulse'
                        : active
                        ? 'bg-white text-[#821a36]'
                        : 'bg-[#3d1e10] text-[#fcd34d] border border-[#78350f]/60'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* User Card at Bottom */}
        <div className="p-4 border-t border-slate-800 bg-[#1a0a14]">
          <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-800/80 border border-[#3d1428]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#821a36] to-[#f4728f] flex items-center justify-center text-white font-extrabold text-xs shadow-xs shrink-0">
                {activeUser.name.slice(0, 2).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-white truncate">{activeUser.name}</p>
                <p className="text-[10px] text-rose-400/80 truncate">{activeUser.role}</p>
              </div>
            </div>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                title="Sair do Sistema"
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-[#341124] transition-colors cursor-pointer shrink-0"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </aside>
    </>
  );
};
