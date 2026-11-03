import React from 'react';
import {
  Sparkles,
  Search,
  Menu,
  ShieldCheck,
  Plus,
  ArrowLeft,
  ChevronRight
} from 'lucide-react';
import { ActiveUser, StorageService } from '../services/storage';
import { RDVReport } from '../types/rdv';

interface HeaderProps {
  activeUser: ActiveUser;
  onChangeUserRole?: (role: ActiveUser['role']) => void;
  onOpenScanner: () => void;
  onOpenNewRDV: () => void;
  searchTerm: string;
  onSearchChange: (val: string) => void;
  onToggleSidebarMobile: () => void;
  onLogout?: () => void;
  selectedRdv?: RDVReport | null;
  onBack?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeUser,
  onChangeUserRole,
  onOpenScanner,
  onOpenNewRDV,
  searchTerm,
  onSearchChange,
  onToggleSidebarMobile,
  onLogout,
  selectedRdv,
  onBack
}) => {
  return (
    <header className="sticky top-0 z-30 bg-[#160811]/95 backdrop-blur-md border-b border-slate-800 px-3.5 sm:px-6 py-2.5 sm:py-3 shadow-md">
      <div className="flex items-center justify-between gap-3 sm:gap-4">
        {/* Left: Mobile hamburger, CapriGo Logo, Breadcrumb or Global Search */}
        <div className="flex items-center gap-2.5 sm:gap-3 flex-1 max-w-xl">
          <button
            onClick={onToggleSidebarMobile}
            className="lg:hidden p-2 text-slate-400 hover:text-white rounded-xl hover:bg-[#280d1e] transition-colors cursor-pointer shrink-0"
            aria-label="Abrir Menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* CapriGo brand logo */}
          <div className="flex items-center shrink-0">
            <img
              src="/assets/caprigo_logo.jpg"
              alt="CapriGo"
              className="h-8 sm:h-9 md:h-10 w-auto object-contain rounded-lg drop-shadow-sm select-none"
            />
          </div>

          {selectedRdv ? (
            <div className="flex items-center gap-2 text-xs truncate pl-1 sm:pl-2">
              <button
                onClick={onBack}
                className="inline-flex items-center gap-1 text-slate-400 hover:text-white font-medium hover:bg-slate-800 px-2 py-1 rounded-lg transition-colors cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Voltar para</span> Viagens
              </button>
              <ChevronRight className="w-3.5 h-3.5 text-slate-600 shrink-0" />
              <span className="font-mono font-bold text-rose-400 px-2 py-0.5 rounded bg-[#2b0f1e] border border-slate-700 shrink-0">
                {selectedRdv.code}
              </span>
              <span className="text-slate-200 truncate font-semibold hidden md:inline">
                {selectedRdv.title}
              </span>
            </div>
          ) : (
            <div className="relative w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={e => onSearchChange(e.target.value)}
                placeholder="Pesquisar por viagem, cidade, nota ou CNPJ..."
                className="w-full text-xs sm:text-sm pl-9 pr-4 py-2 rounded-xl bg-slate-800/80 border border-slate-700 text-slate-100 focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500 transition-all placeholder:text-slate-500"
              />
            </div>
          )}
        </div>

        {/* Right: Quick Actions & Profile Role Switch */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Quick Create Travel - strictly restricted to Viajantes */}
          {StorageService.canCreateRDV(activeUser) && (
            <button
              onClick={onOpenNewRDV}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-700 hover:border-rose-500/40 bg-slate-800/80 hover:bg-slate-800 text-slate-200 text-xs font-semibold shadow-xs transition-colors cursor-pointer btn-nova-viagem-pulse"
            >
              <Plus className="w-4 h-4 text-rose-400" />
              Nova Viagem
            </button>
          )}

          {/* Core Scanner Button - strictly restricted to Viajantes launching expenses */}
          {StorageService.canManageExpenses(activeUser) && (
            <button
              onClick={onOpenScanner}
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl bg-gradient-to-r from-rose-700 to-rose-600 hover:from-[#961e3f] hover:to-[#ba2752] text-white text-xs sm:text-sm font-bold shadow-md shadow-rose-600/20 transition-all transform hover:-translate-y-0.5 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-rose-300" />
              <span className="hidden xs:inline">Escanear Nota</span>
              <span className="xs:hidden">Escanear</span>
            </button>
          )}

          {/* Verified Profile Badge */}
          <div className="hidden md:flex items-center gap-2.5 pl-3 border-l border-slate-800">
            <div className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs ${
              StorageService.isAdminUser(activeUser)
                ? 'bg-purple-950/80 border border-purple-800 text-purple-300'
                : StorageService.isFinanceUser(activeUser)
                ? 'bg-blue-950/80 border border-blue-800 text-blue-300'
                : 'bg-[#3d1222] border border-rose-500/40 text-rose-400'
            }`}>
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="text-left">
              <span className="text-[10px] uppercase font-extrabold tracking-wider leading-none block text-slate-400">
                Perfil Autenticado
              </span>
              <span className={`text-xs font-bold block ${
                StorageService.isAdminUser(activeUser)
                  ? 'text-purple-300'
                  : StorageService.isFinanceUser(activeUser)
                  ? 'text-blue-300'
                  : 'text-emerald-400'
              }`}>
                {StorageService.isAdminUser(activeUser) ? 'Administrador' : StorageService.isFinanceUser(activeUser) ? 'Financeiro' : 'Viajante'}
              </span>
            </div>
          </div>

          {/* Logout Button */}
          {onLogout && (
            <button
              onClick={onLogout}
              title="Encerrar Sessão com Segurança"
              className="text-slate-300 hover:text-rose-300 px-2.5 py-1.5 rounded-xl border border-slate-700 hover:border-rose-800/80 bg-slate-800/80 hover:bg-[#341125] transition-all cursor-pointer text-xs flex items-center gap-1.5 shadow-sm"
            >
              <span>Sair</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};

