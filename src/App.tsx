
import React, { Suspense, useEffect } from 'react';
import { useAuth } from './context/AuthContext';
import { useUI } from './context/UIContext';
import { useData } from './context/DataContext';
import { Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom';

import PasswordResetView from './components/PasswordResetView';
import Layout from './components/Layout';
import AppLoadingScreen from './components/AppLoadingScreen';
import LoginView from './components/LoginView';
import { Spinner, NotificationContainer, Button } from './components/ui';
import EditTicketModal from './components/EditTicketModal';
import ErrorBoundary from './components/ErrorBoundary';
import { ModuleErrorBoundary } from './shared/components/ui';
import { hasPermission, isAdminOrMaster, ROLE_DISPLAY_NAMES, requestModuleAccess, getDefaultRouteForUser, getDefaultViewForUser } from './rbac';
import { ShieldAlert, UserPlus, CheckCircle2 } from 'lucide-react';
import { UpdateNotificationPopup } from './components/UpdateNotificationPopup';
import { lazyRetry } from './utils/lazyRetry';

// Lazy load view components com auto-recuperação resiliente a novos deploys
const AuditingView = lazyRetry(() => import('./components/AuditingView'), 'AuditingView');
const BackupView = lazyRetry(() => import('./components/BackupView'), 'BackupView');
const UserManagementView = lazyRetry(() => import('./components/UserManagementView'), 'UserManagementView');
const ReportsView = lazyRetry(() => import('./components/ReportsView'), 'ReportsView');
const ProjectsView = lazyRetry(() => import('./components/projetos/ProjetosPdcaModuleView'), 'ProjectsView');
const WelcomeView = lazyRetry(() => import('./components/WelcomeView'), 'WelcomeView'); 
const BoletimView = lazyRetry(() => import('./components/BoletimView'), 'BoletimView');
const NcAc2View = lazyRetry(() => import('./components/NcAc2View'), 'NcAc2View');
const AlmoxarifadoModuleView = lazyRetry(() => import('./components/almoxarifado/AlmoxarifadoModuleView').then(m => ({ default: m.AlmoxarifadoModuleView })), 'AlmoxarifadoModuleView');
const ComprasSuprimentosModuleView = lazyRetry(() => import('./components/comprasSuprimentos/ComprasSuprimentosModuleView').then(m => ({ default: m.ComprasSuprimentosModuleView })), 'ComprasSuprimentosModuleView');
const GlpModuleView = lazyRetry(() => import('./components/glp/GlpModuleView').then(m => ({ default: m.GlpModuleView })), 'GlpModuleView');
const FogModuleView = lazyRetry(() => import('./components/fog/FogModuleView').then(m => ({ default: m.FogModuleView })), 'FogModuleView');
const HorasExtrasModuleView = lazyRetry(() => import('./components/horasExtras/HorasExtrasModuleView').then(m => ({ default: m.HorasExtrasModuleView })), 'HorasExtrasModuleView');
const CadastroColaboradoresModuleView = lazyRetry(() => import('./components/colaboradores/CadastroColaboradoresModuleView').then(m => ({ default: m.CadastroColaboradoresModuleView })), 'CadastroColaboradoresModuleView');
const OrdensServicoModuleView = lazyRetry(() => import('./components/ordensServico/OrdensServicoModuleView').then(m => ({ default: m.OrdensServicoModuleView })), 'OrdensServicoModuleView');
const InventarioPatrimonialModuleView = lazyRetry(() => import('./components/inventarioPatrimonial/InventarioPatrimonialModuleView').then(m => ({ default: m.InventarioPatrimonialModuleView })), 'InventarioPatrimonialModuleView');
const MovimentacaoCargaModuleView = lazyRetry(() => import('./components/movimentacaoCarga/MovimentacaoCargaModuleView').then(m => ({ default: m.MovimentacaoCargaModuleView })), 'MovimentacaoCargaModuleView');
const CafeTerceirosModuleView = lazyRetry(() => import('./components/cafeTerceiros/CafeTerceirosModuleView').then(m => ({ default: m.CafeTerceirosModuleView })), 'CafeTerceirosModuleView');
const AbsenteismoModuleView = lazyRetry(() => import('./components/absenteismo/AbsenteismoModuleView').then(m => ({ default: m.AbsenteismoModuleView })), 'AbsenteismoModuleView');
const LogisticaArmazemModuleView = lazyRetry(() => import('./components/logisticaArmazem/LogisticaArmazemModuleView').then(m => ({ default: m.LogisticaArmazemModuleView })), 'LogisticaArmazemModuleView');
const LogisticaBalancaModuleView = lazyRetry(() => import('./components/logisticaBalanca/LogisticaBalancaModuleView').then(m => ({ default: m.LogisticaBalancaModuleView })), 'LogisticaBalancaModuleView');
const ControleLotesModuleView = lazyRetry(() => import('./components/logisticaBalanca/ControleLotesModuleView').then(m => ({ default: m.ControleLotesModuleView })), 'ControleLotesModuleView');
const CalculadoraPaletizacaoModuleView = lazyRetry(() => import('./components/logisticaBalanca/CalculadoraPaletizacaoModuleView').then(m => ({ default: m.CalculadoraPaletizacaoModuleView })), 'CalculadoraPaletizacaoModuleView');
const PatioLogisticaModuleView = lazyRetry(() => import('./components/patioLogistica/PatioLogisticaModuleView').then(m => ({ default: m.PatioLogisticaModuleView })), 'PatioLogisticaModuleView');
const PortariaChecklistModuleView = lazyRetry(() => import('./components/patioLogistica/PortariaChecklistModuleView').then(m => ({ default: m.PortariaChecklistModuleView })), 'PortariaChecklistModuleView');
const NuvemIdeiasModuleView = lazyRetry(() => import('./components/nuvemIdeias/NuvemIdeiasModuleView').then(m => ({ default: m.NuvemIdeiasModuleView })), 'NuvemIdeiasModuleView');
const ControleGoteirasModuleView = lazyRetry(() => import('./components/controleGoteiras/ControleGoteirasModuleView').then(m => ({ default: m.ControleGoteirasModuleView })), 'ControleGoteirasModuleView');
const AvaliacaoDesempenhoModuleView = lazyRetry(() => import('./components/avaliacaoDesempenho/AvaliacaoDesempenhoModuleView').then(m => ({ default: m.AvaliacaoDesempenhoModuleView })), 'AvaliacaoDesempenhoModuleView');
const ClassificacaoRegistroModuleView = lazyRetry(() => import('./components/classificacao/ClassificacaoRegistroModuleView').then(m => ({ default: m.ClassificacaoRegistroModuleView })), 'ClassificacaoRegistroModuleView');
const FilaMaquinacaoModuleView = lazyRetry(() => import('./components/classificacao/FilaMaquinacaoModuleView').then(m => ({ default: m.FilaMaquinacaoModuleView })), 'FilaMaquinacaoModuleView');
const NecessidadeCompraModuleView = lazyRetry(() => import('./components/classificacao/necessidadeCompra/NecessidadeCompraModuleView').then(m => ({ default: m.NecessidadeCompraModuleView })), 'NecessidadeCompraModuleView');
const ProdutividadeOperacionalModuleView = lazyRetry(() => import('./components/produtividadeOperacional/ProdutividadeOperacionalModuleView').then(m => ({ default: m.ProdutividadeOperacionalModuleView })), 'ProdutividadeOperacionalModuleView');
const AssetsOperationView = lazyRetry(() => import('./components/AssetsOperationView'), 'AssetsOperationView');
const FichaDigitalAtivoPublicView = lazyRetry(() => import('./components/inventarioPatrimonial/pages/FichaDigitalAtivoPublicView').then(m => ({ default: m.FichaDigitalAtivoPublicView })), 'FichaDigitalAtivoPublicView');
const FogPublicCalendarView = lazyRetry(() => import('./components/fog/pages/FogPublicCalendarView').then(m => ({ default: m.FogPublicCalendarView })), 'FogPublicCalendarView');
const EmRevisaoModuleView = lazyRetry(() => import('./components/emRevisao/EmRevisaoModuleView').then(m => ({ default: m.EmRevisaoModuleView })), 'EmRevisaoModuleView');
const DespesasViagemModuleView = lazyRetry(() => import('./components/despesasViagem/DespesasViagemModuleView').then(m => ({ default: m.DespesasViagemModuleView })), 'DespesasViagemModuleView');
const RdvModuleView = lazyRetry(() => import('./components/rdv/RdvModuleView'), 'RdvModuleView');

const DespesasViagemRelatorioWrapper: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  return <DespesasViagemModuleView initialRdvId={id} />;
};

const ProtectedRoute: React.FC<{ requiredView: string; children: React.ReactNode }> = ({ requiredView, children }) => {
  const { user } = useAuth();
  const { setView, addNotification } = useUI();
  const [solicitado, setSolicitado] = React.useState(false);

  if (!user) return null;
  if (isAdminOrMaster(user)) {
    return <>{children}</>;
  }
  if (requiredView !== 'welcome' && !hasPermission(user, requiredView as any)) {
    const handleSolicitarAcesso = async () => {
      setSolicitado(true);
      try {
        if (user?.id) {
          const res = await requestModuleAccess(user.id, requiredView, requiredView, user);
          if (addNotification) {
            addNotification(res.message, 'success', 'Solicitação de Acesso');
          }
        } else if (addNotification) {
          addNotification('Sua solicitação de acesso a este módulo foi registrada e enviada aos administradores.', 'success', 'Solicitação de Acesso');
        }
      } catch (err: any) {
        if (addNotification) {
          addNotification(err?.message || 'Falha ao registrar solicitação.', 'error');
        }
      }
    };

    return (
      <div className="flex flex-col items-center justify-center p-6 sm:p-10 text-center min-h-[60vh]">
        <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-2xl flex items-center justify-center mb-4 border border-red-200 dark:border-red-800 shadow-sm">
          <ShieldAlert size={32} />
        </div>
        <h2 className="text-2xl font-black text-slate-800 dark:text-slate-100 mb-2">Acesso Restrito</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mb-6 leading-relaxed">
          Você não possui permissão para visualizar este módulo no momento.
        </p>

        {/* Ações: Destaque Prioritário em SOLICITAR ACESSO */}
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <button
            type="button"
            disabled={solicitado}
            onClick={handleSolicitarAcesso}
            className={`px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-wider flex items-center gap-2 shadow-xl transition-all cursor-pointer ${
              solicitado
                ? 'bg-emerald-600 text-white shadow-emerald-600/20 cursor-default'
                : 'bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 shadow-amber-500/25 active:scale-95'
            }`}
          >
            {solicitado ? (
              <>
                <CheckCircle2 size={16} />
                <span>SOLICITAÇÃO ENVIADA</span>
              </>
            ) : (
              <>
                <UserPlus size={16} />
                <span>SOLICITAR ACESSO</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setView('welcome')}
            className="px-5 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs uppercase tracking-wider transition-all cursor-pointer"
          >
            Voltar ao Início
          </button>
        </div>
      </div>
    );
  }
  return <>{children}</>;
};

const App: React.FC = () => {
  const location = useLocation();
  const rawPath = typeof window !== 'undefined' ? window.location.pathname : '';
  const rawHash = typeof window !== 'undefined' ? window.location.hash : '';
  const rawSearch = typeof window !== 'undefined' ? window.location.search : '';
  const rawHref = typeof window !== 'undefined' ? window.location.href : '';

  const checkAtivoPath = (str: string) => {
    return /^\/ativo\/[^\/?#]+/.test(str) || /^\/patrimonio\/[^\/?#]+/.test(str);
  };
  const isPublicAtivoRoute = 
    checkAtivoPath(location.pathname) || 
    checkAtivoPath(rawPath) || 
    /#\/(?:ativo|patrimonio)\/[^\/?#]+/.test(rawHash);

  const isPublicShareRoute = 
    location.pathname.startsWith('/r/') || 
    rawPath.startsWith('/r/') || 
    rawHash.includes('/r/') || 
    rawHref.includes('/r/') ||
    rawHref.includes('8F4K92XQ') ||
    rawHash.includes('8F4K92XQ') ||
    rawPath.includes('8F4K92XQ') ||
    location.pathname.startsWith('/v/') || 
    rawPath.startsWith('/v/') || 
    rawHash.includes('/v/') || 
    rawHref.includes('/v/');

  const isPublicFogRoute = 
    isPublicShareRoute ||
    location.pathname.startsWith('/calendario-pragas') || 
    location.pathname.startsWith('/fog-externo') ||
    rawPath.includes('calendario-pragas') ||
    rawPath.includes('fog-externo') ||
    rawHash.includes('calendario-pragas') ||
    rawHash.includes('fog-externo') ||
    rawSearch.includes('view_public_termonebulizacao') ||
    rawHash.includes('view_public_termonebulizacao') ||
    rawHref.includes('calendario-pragas') ||
    rawHref.includes('fog-externo');

  useEffect(() => {
    // Redireciona qualquer URL direta sem hash (ex: /ativo/TAG-001, /almoxarifado, /fog, /ordens_servico) para o HashRouter preservando o path
    if (window.location.pathname && window.location.pathname !== '/' && !window.location.hash) {
      window.location.replace('/#' + window.location.pathname + window.location.search);
    }
  }, []);

  const { user, isAuthLoading, forcePasswordChange, loginError, clearLoginError, handleLogout, handleAuth, handleLogin, handleRequestAccess } = useAuth();
  const { view, setTheme, theme, setView, goBack, canGoBack, addNotification, ticketFilter, setTicketFilter, unreadTalosNotificationCount, ticketForModal, setTicketForModal } = useUI();
  const { dataLoading, tickets, users, auditLogs, inventory, maintenancePlans, projects, recycledItems, guias, boletins, dashboardStats, sidebarCounts, logAction, loadMore, hasMore, capricornioAssets } = useData();

  // Redirecionamento automático pós-login para ficha técnica de ativo patrimonial escaneado via QR Code
  useEffect(() => {
    if (user) {
      try {
        const pendingRedirect = sessionStorage.getItem('redirect_after_login') || localStorage.getItem('redirect_after_login');
        if (pendingRedirect && pendingRedirect !== '/' && pendingRedirect !== '/welcome') {
          sessionStorage.removeItem('redirect_after_login');
          localStorage.removeItem('redirect_after_login');
          const cleanPath = pendingRedirect.startsWith('/') ? pendingRedirect : '/' + pendingRedirect;
          window.location.hash = '#' + cleanPath;
        }
      } catch (_) {}
    }
  }, [user]);

  useEffect(() => {
    const isDark = theme.startsWith('dark');
    const isSolid = theme.endsWith('-solid');
    const isRetro = theme === 'retro';

    document.documentElement.className = `${theme} ${isDark ? 'dark' : ''} ${isSolid ? 'theme-solid' : isRetro ? 'theme-retro' : 'theme-art'}`.trim();
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  // Higienização automática e única de dados simulados acumulados no localStorage do cliente
  useEffect(() => {
    try {
      const sanitizedFlag = 'talos_system_sanitized_v5';
      if (!localStorage.getItem(sanitizedFlag)) {
        // 1. Chaves de horas extras antigas
        localStorage.removeItem('talos_he_collaborators_v1');
        localStorage.removeItem('talos_he_collaborators_v2');
        localStorage.removeItem('talos_he_collaborators_v3');
        localStorage.removeItem('talos_he_overtime_records_v1');
        localStorage.removeItem('talos_he_overtime_records_v2');
        localStorage.removeItem('talos_he_overtime_records_v3');

        // 2. Chaves de ordens de serviço antigas
        localStorage.removeItem('capricornio_os_collaborators_v1');
        localStorage.removeItem('capricornio_os_collabs_v2');

        // 3. Chaves de plano de ação antigas
        localStorage.removeItem('capricornio_plano_collaborators_v1');
        localStorage.removeItem('capricornio_plano_acao_collabs_v2');

        // 4. Chaves antigas de absenteísmo com dados fictícios
        localStorage.removeItem('capricornio_absenteismo_records_v2');
        localStorage.removeItem('capricornio_ferias_records_v2');

        // 5. Config do almoxarifado com nomes fictícios
        const oldAlmox = localStorage.getItem('cap_almoxarifado_config_v1');
        if (oldAlmox) {
          try {
            const parsed = JSON.parse(oldAlmox);
            if (parsed && Array.isArray(parsed.responsaveis)) {
              parsed.responsaveis = parsed.responsaveis.filter((r: string) => !r.includes('(Almoxarife Líder)') && !r.includes('(Gestor)') && !r.includes('(Assistente)') && !r.includes('(Conferente)') && !r.includes('(Supervisor)'));
              localStorage.setItem('cap_almoxarifado_config_v1', JSON.stringify(parsed));
            }
          } catch (_) {}
        }

        // 6. Higienização cirúrgica do Boletim de Produção (expurga apenas dados mock de agosto/2026)
        const oldWarehouseProd = localStorage.getItem('talos_warehouse_entries_v3');
        if (oldWarehouseProd) {
          try {
            const parsed = JSON.parse(oldWarehouseProd);
            if (Array.isArray(parsed)) {
              // Preserva dados legítimos de usuários e remove apenas os gerados pelo mock (prod-202608*)
              const realOnly = parsed.filter(item => {
                if (!item || typeof item !== 'object') return false;
                const id = String(item.id || '');
                return !id.startsWith('prod-202608');
              });
              localStorage.setItem('talos_warehouse_entries_v3', JSON.stringify(realOnly));
              console.log(`[TALOS Sanitize] Registros mock de produção expurgados. Legítimos preservados: ${realOnly.length}`);
            }
          } catch (_) {}
        }

        // 7. Higienização de dados simulados em utilitários
        localStorage.removeItem('talos_warehouse_energy_v3_v2');
        localStorage.removeItem('talos_warehouse_nc_v3_v2');
        localStorage.removeItem('talos_warehouse_maintenance_v3_v2');
        localStorage.removeItem('talos_warehouse_gas_v3_v2');

        // 8. Higienização de NC/AC legadas com prefixo nc-rec-
        const oldNcAc = localStorage.getItem('talosq_nc_ac_records_v2');
        if (oldNcAc) {
          try {
            const parsed = JSON.parse(oldNcAc);
            if (Array.isArray(parsed)) {
              const realOnly = parsed.filter(item => !String(item.id || '').startsWith('nc-rec-'));
              localStorage.setItem('talosq_nc_ac_records_v2', JSON.stringify(realOnly));
            }
          } catch (_) {}
        }

        // 9. Higienização de chaves de sub-abas (navegação limpa na primeira aba padrão)
        localStorage.removeItem('talos_nuvem_ideias_subtab');
        localStorage.removeItem('talos_glp_active_subtab');
        localStorage.removeItem('talos_horas_extras_subtab');
        localStorage.removeItem('talos_avaliacao_desempenho_subtab');
        try {
          sessionStorage.removeItem('talos_warehouse_active_subtab');
        } catch (_) {}

        localStorage.setItem(sanitizedFlag, 'true');
        console.log('[TALOS Sanitize] Higienização v5 de integridade do sistema concluída com sucesso.');
      }
    } catch (e) {
      console.warn('[TALOS] Aviso na higienização de cache local:', e);
    }
  }, []);

  // Debug log to trace view state changes and diagnose any unintended resets
  useEffect(() => {
    const timestamp = new Date().toLocaleTimeString('pt-BR');
    console.log(`%c[Talos Navigation Debug] 📍 View ativa alterada para: "${view}" às ${timestamp}`, 'color: #3b82f6; font-weight: bold;');
    
    if (!view) {
      console.warn(`[Talos Navigation Debug] ⚠️ Atenção: 'view' está indefinido. Rastreamento:`, new Error().stack);
    }
  }, [view]);

  // Listener to monitor popstate (Browser Back / Forward buttons) and trace potential conflicts
  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      const currentHash = window.location.hash.replace(/^#\/?/, '').trim();
      const savedView = localStorage.getItem('talos_current_view');
      console.log(
        `%c[Talos Navigation Debug] 🧭 Browser Back/Forward navigation event ('popstate') detected!`,
        'color: #eab308; font-weight: bold;',
        {
          state: event.state,
          currentHash,
          activeView: view,
          savedViewInLocalStorage: savedView,
          fullLocation: window.location.href,
        }
      );

      if (currentHash && currentHash !== view) {
        console.warn(`[Talos Navigation Debug] ⚠️ Popstate detectou hash "${currentHash}" diferente do estado 'view' atual ("${view}"). Sincronizando estado.`);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [view]);
  

  const renderView = () => {
    if (!user) return null;
    const defaultRoute = getDefaultRouteForUser(user);

    return (
      <Routes>
        <Route path="/" element={<Navigate to="/welcome" replace />} />
        <Route path="/welcome" element={<WelcomeView userRole={user.role} user={user} setView={setView} />} />
        <Route path="/dashboard" element={<Navigate to="/welcome" replace />} />
        <Route path="/auditing" element={<ProtectedRoute requiredView="auditing"><AuditingView logs={auditLogs} isLoading={dataLoading} goBack={goBack} canGoBack={canGoBack} userRole={user.role} logAction={logAction} loadMore={() => loadMore('auditLogs')} hasMore={hasMore('auditLogs')} addNotification={addNotification} /></ProtectedRoute>} />
        <Route path="/backup" element={<ProtectedRoute requiredView="backup"><BackupView addNotification={addNotification} /></ProtectedRoute>} />
        <Route path="/user_management" element={<ProtectedRoute requiredView="user_management"><UserManagementView users={users} isLoading={dataLoading} goBack={goBack} canGoBack={canGoBack} logAction={logAction} addNotification={addNotification} loadMore={() => loadMore('users')} hasMore={hasMore('users')} /></ProtectedRoute>} />
        <Route path="/reports" element={<ProtectedRoute requiredView="reports"><ReportsView goBack={goBack} canGoBack={canGoBack} userRole={user.role} logAction={logAction} /></ProtectedRoute>} />
        <Route path="/projects" element={<ProtectedRoute requiredView="projects"><ProjectsView user={user} users={users} goBack={goBack} canGoBack={canGoBack} logAction={logAction} addNotification={addNotification} projects={projects} /></ProtectedRoute>} />
        <Route path="/boletim_producao" element={<ProtectedRoute requiredView="boletim_producao"><BoletimView boletins={boletins} goBack={goBack} canGoBack={canGoBack} logAction={logAction} addNotification={addNotification} /></ProtectedRoute>} />
        <Route path="/nc_ac" element={<Navigate to="/nc_ac2" replace />} />
        <Route path="/nc_ac2" element={<ProtectedRoute requiredView="nc_ac2"><NcAc2View currentUser={user} goBack={goBack} canGoBack={canGoBack} logAction={logAction} addNotification={addNotification} /></ProtectedRoute>} />
        <Route path="/almoxarifado" element={<ProtectedRoute requiredView="almoxarifado"><AlmoxarifadoModuleView /></ProtectedRoute>} />
        <Route path="/compras_suprimentos" element={<ProtectedRoute requiredView="compras_suprimentos"><ComprasSuprimentosModuleView /></ProtectedRoute>} />
        <Route path="/consumo_glp" element={<ProtectedRoute requiredView="consumo_glp"><GlpModuleView /></ProtectedRoute>} />
        <Route path="/fog" element={<ProtectedRoute requiredView="fog"><FogModuleView /></ProtectedRoute>} />
        <Route path="/horas_extras" element={<ProtectedRoute requiredView="horas_extras"><HorasExtrasModuleView /></ProtectedRoute>} />
        <Route path="/colaboradores" element={<ProtectedRoute requiredView="cadastro_colaboradores"><CadastroColaboradoresModuleView /></ProtectedRoute>} />
        <Route path="/cadastro_colaboradores" element={<Navigate to="/colaboradores" replace />} />
        <Route path="/ordens_servico" element={<ProtectedRoute requiredView="ordens_servico"><OrdensServicoModuleView /></ProtectedRoute>} />
        <Route path="/plano_acao" element={<Navigate to="/nc_ac2" replace />} />
        <Route path="/inventario_patrimonial" element={<ProtectedRoute requiredView="inventario_patrimonial"><InventarioPatrimonialModuleView /></ProtectedRoute>} />
        <Route path="/movimentacao_carga" element={<ProtectedRoute requiredView="movimentacao_carga"><MovimentacaoCargaModuleView /></ProtectedRoute>} />
        <Route path="/cafe_terceiros" element={<ProtectedRoute requiredView="cafe_terceiros"><CafeTerceirosModuleView /></ProtectedRoute>} />
        <Route path="/absenteismo" element={<ProtectedRoute requiredView="absenteismo"><AbsenteismoModuleView /></ProtectedRoute>} />
        <Route path="/logistica_armazem" element={<ProtectedRoute requiredView="logistica_armazem"><LogisticaArmazemModuleView /></ProtectedRoute>} />
        <Route path="/patio_logistica" element={<ProtectedRoute requiredView="patio_logistica"><PatioLogisticaModuleView /></ProtectedRoute>} />
        <Route path="/patio-logistica" element={<Navigate to="/patio_logistica" replace />} />
        <Route path="/patio_checklist_portaria" element={<Navigate to="/patio_logistica?tab=checklists&acesso=portaria" replace />} />
        <Route path="/checklist_portaria" element={<Navigate to="/patio_logistica?tab=checklists&acesso=portaria" replace />} />
        <Route path="/checklist-portaria" element={<Navigate to="/patio_logistica?tab=checklists&acesso=portaria" replace />} />
        <Route path="/patio_checklist_balanca" element={<Navigate to="/patio_logistica?tab=checklists&acesso=balanca" replace />} />
        <Route path="/checklist_balanca" element={<Navigate to="/patio_logistica?tab=checklists&acesso=balanca" replace />} />
        <Route path="/checklist-balanca" element={<Navigate to="/patio_logistica?tab=checklists&acesso=balanca" replace />} />
        <Route path="/patio_checklist_armazem" element={<Navigate to="/patio_logistica?tab=checklists&acesso=armazem" replace />} />
        <Route path="/checklist_armazem" element={<Navigate to="/patio_logistica?tab=checklists&acesso=armazem" replace />} />
        <Route path="/checklist-armazem" element={<Navigate to="/patio_logistica?tab=checklists&acesso=armazem" replace />} />
        <Route path="/patio_checklist_qualidade" element={<Navigate to="/patio_logistica?tab=checklists&acesso=qualidade" replace />} />
        <Route path="/checklist_qualidade" element={<Navigate to="/patio_logistica?tab=checklists&acesso=qualidade" replace />} />
        <Route path="/checklist-qualidade" element={<Navigate to="/patio_logistica?tab=checklists&acesso=qualidade" replace />} />
        <Route path="/patio_checklist_logistica" element={<Navigate to="/patio_logistica?tab=checklists&acesso=logistica" replace />} />
        <Route path="/checklist_logistica" element={<Navigate to="/patio_logistica?tab=checklists&acesso=logistica" replace />} />
        <Route path="/checklist-logistica" element={<Navigate to="/patio_logistica?tab=checklists&acesso=logistica" replace />} />
        <Route path="/checklists" element={<Navigate to="/patio_logistica?tab=checklists" replace />} />
        <Route path="/controle_lotes" element={<ProtectedRoute requiredView="controle_lotes"><ControleLotesModuleView /></ProtectedRoute>} />
        <Route path="/calculadora_paletizacao" element={<ProtectedRoute requiredView="calculadora_paletizacao"><CalculadoraPaletizacaoModuleView /></ProtectedRoute>} />
        <Route path="/logistica_balanca" element={<Navigate to="/controle_lotes" replace />} />
        <Route path="/nuvem_ideias" element={<ProtectedRoute requiredView="nuvem_ideias"><NuvemIdeiasModuleView /></ProtectedRoute>} />
        <Route path="/controle_goteiras" element={<ProtectedRoute requiredView="controle_goteiras"><ControleGoteirasModuleView /></ProtectedRoute>} />
        <Route path="/avaliacao_desempenho" element={<ProtectedRoute requiredView="avaliacao_desempenho"><AvaliacaoDesempenhoModuleView /></ProtectedRoute>} />
        <Route path="/classificacao_registro" element={<ProtectedRoute requiredView="classificacao_registro"><ClassificacaoRegistroModuleView /></ProtectedRoute>} />
        <Route path="/classificacao_fila" element={<ProtectedRoute requiredView="classificacao_fila"><FilaMaquinacaoModuleView /></ProtectedRoute>} />
        <Route path="/classificacao_necessidade_compra" element={<ProtectedRoute requiredView="classificacao_necessidade_compra"><NecessidadeCompraModuleView /></ProtectedRoute>} />
        <Route path="/necessidade_compra" element={<Navigate to="/classificacao_necessidade_compra" replace />} />
        <Route path="/necessidade-compra" element={<Navigate to="/classificacao_necessidade_compra" replace />} />
        <Route path="/produtividade_operacional" element={<ProtectedRoute requiredView="produtividade_operacional"><ProdutividadeOperacionalModuleView /></ProtectedRoute>} />
        <Route path="/despesas-viagem" element={<ProtectedRoute requiredView="despesas_viagem"><DespesasViagemModuleView /></ProtectedRoute>} />
        <Route path="/despesas_viagem" element={<Navigate to="/despesas-viagem" replace />} />
        <Route path="/despesas" element={<Navigate to="/despesas-viagem" replace />} />
        <Route path="/conferencia" element={<ProtectedRoute requiredView="despesas_viagem"><DespesasViagemModuleView initialTab="approvals" /></ProtectedRoute>} />
        <Route path="/relatorio/:id" element={<ProtectedRoute requiredView="despesas_viagem"><DespesasViagemRelatorioWrapper /></ProtectedRoute>} />
        <Route path="/reembolsos" element={<ProtectedRoute requiredView="despesas_viagem"><DespesasViagemModuleView initialTab="reembolsos" /></ProtectedRoute>} />
        <Route path="/viagens" element={<ProtectedRoute requiredView="despesas_viagem"><DespesasViagemModuleView initialTab="rdvs" /></ProtectedRoute>} />
        <Route path="/aprovacoes" element={<ProtectedRoute requiredView="despesas_viagem"><DespesasViagemModuleView initialTab="approvals" /></ProtectedRoute>} />
        <Route path="/cadastros" element={<ProtectedRoute requiredView="despesas_viagem"><DespesasViagemModuleView initialTab="admin" /></ProtectedRoute>} />
        <Route path="/acessos" element={<ProtectedRoute requiredView="despesas_viagem"><DespesasViagemModuleView initialTab="admin" /></ProtectedRoute>} />
        <Route path="/spec" element={<ProtectedRoute requiredView="despesas_viagem"><DespesasViagemModuleView initialTab="settings" /></ProtectedRoute>} />
        <Route path="/cartoes" element={<ProtectedRoute requiredView="despesas_viagem"><DespesasViagemModuleView initialTab="cartoes" /></ProtectedRoute>} />
        <Route path="/rdv" element={<ProtectedRoute requiredView="rdv"><RdvModuleView /></ProtectedRoute>} />
        <Route path="/operacoes-manutencao/rdv" element={<Navigate to="/rdv" replace />} />
        <Route path="/em_revisao" element={<ProtectedRoute requiredView="em_revisao"><EmRevisaoModuleView /></ProtectedRoute>} />
        <Route path="/revisao" element={<Navigate to="/em_revisao" replace />} />
        <Route path="/produtividade" element={<Navigate to="/produtividade_operacional" replace />} />
        <Route path="/classificacao" element={<Navigate to="/classificacao_registro" replace />} />
        <Route path="/classificacao_rebeneficio" element={<Navigate to="/classificacao_registro" replace />} />
        <Route path="/fila_maquinacao" element={<Navigate to="/classificacao_fila" replace />} />
        <Route path="/rebeneficio" element={<Navigate to="/classificacao_fila" replace />} />
        <Route path="/pcp" element={<Navigate to="/classificacao_fila" replace />} />
        <Route path="/ativos" element={<ProtectedRoute requiredView="ativos"><AssetsOperationView /></ProtectedRoute>} />
        <Route path="/ativo/:tag" element={<FichaDigitalAtivoPublicView />} />
        <Route path="/patrimonio/:codigo" element={<FichaDigitalAtivoPublicView />} />
        <Route path="/r/:token" element={<FogPublicCalendarView />} />
        <Route path="/v/:token" element={<FogPublicCalendarView />} />
        <Route path="/calendario-pragas" element={<FogPublicCalendarView />} />
        <Route path="/fog-externo" element={<Navigate to="/calendario-pragas" replace />} />
        <Route path="/notifications" element={<Navigate to="/welcome" replace />} />
        <Route path="/notificacoes" element={<Navigate to="/welcome" replace />} />
        <Route path="/armazem" element={<Navigate to="/boletim_producao" replace />} />
        <Route path="/producao" element={<Navigate to="/boletim_producao" replace />} />
        <Route path="/termonebulizacao" element={<Navigate to="/fog" replace />} />
        <Route path="/goteiras" element={<Navigate to="/controle_goteiras" replace />} />
        <Route path="/pluviometria" element={<Navigate to="/controle_goteiras" replace />} />
        <Route path="/manutencao" element={<Navigate to="/ordens_servico" replace />} />
        <Route path="/os" element={<Navigate to="/ordens_servico" replace />} />
        <Route path="/patrimonio" element={<Navigate to="/inventario_patrimonial" replace />} />
        <Route path="/estoque" element={<Navigate to="/almoxarifado" replace />} />
        <Route path="/glp" element={<Navigate to="/consumo_glp" replace />} />
        <Route path="/gas" element={<Navigate to="/consumo_glp" replace />} />
        <Route path="/balanca" element={<Navigate to="/controle_lotes" replace />} />
        <Route path="/operacao_balanca" element={<Navigate to="/controle_lotes" replace />} />
        <Route path="/controle-lotes" element={<Navigate to="/controle_lotes" replace />} />
        <Route path="/paletizacao" element={<Navigate to="/calculadora_paletizacao" replace />} />
        <Route path="/calculadora-paletizacao" element={<Navigate to="/calculadora_paletizacao" replace />} />
        <Route path="/patio" element={<Navigate to="/patio_logistica" replace />} />
        <Route path="/capriflow" element={<Navigate to="/patio_logistica" replace />} />
        <Route path="/desempenho" element={<Navigate to="/avaliacao_desempenho" replace />} />
        <Route path="/5w2h" element={<Navigate to="/nc_ac2" replace />} />
        <Route path="/he" element={<Navigate to="/horas_extras" replace />} />
        <Route path="/cargas" element={<Navigate to="/movimentacao_carga" replace />} />
        <Route path="/cafe" element={<Navigate to="/cafe_terceiros" replace />} />
        <Route path="/backups" element={<Navigate to="/backup" replace />} />

        {/* Redirecionamentos de rotas legadas */}
        <Route path="/list" element={<Navigate to="/ordens_servico" replace />} />
        <Route path="/my_tickets" element={<Navigate to="/ordens_servico" replace />} />
        <Route path="/new_ticket" element={<Navigate to="/ordens_servico" replace />} />
        <Route path="/preventive_maintenance" element={<Navigate to="/ordens_servico" replace />} />
        <Route path="/inventory_list" element={<Navigate to="/inventario_patrimonial" replace />} />
        <Route path="/maintenance_plans" element={<Navigate to="/ordens_servico" replace />} />

        {/* Rota Fallback Segura: Redireciona para a página inicial */}
        <Route path="*" element={<Navigate to="/welcome" replace />} />
      </Routes>
    );
  };
  
  // 1. Calendário Operacional Público de Termonebulização (Acesso Público Imediato sem Login nem Espera de Auth)
  if (isPublicFogRoute) {
    return (
      <ErrorBoundary>
        <Suspense fallback={<div className="h-screen w-screen flex items-center justify-center bg-slate-950 text-white"><Spinner /></div>}>
          <FogPublicCalendarView />
        </Suspense>
        <NotificationContainer />
      </ErrorBoundary>
    );
  }

  if (isAuthLoading) {
    return <AppLoadingScreen />;
  }
  
  if (forcePasswordChange) {
    return (
      <PasswordResetView />
    );
  }

  // 2. Ficha Digital do Ativo via QR Code (Mobile-First sem o Layout administrativo pesado)
  // Se usuário estiver autenticado, abre a Ficha do Ativo imediatamente com permissões do Firestore
  if (isPublicAtivoRoute && user) {
    return (
      <ErrorBoundary>
        <Suspense fallback={<div className="h-screen w-screen flex items-center justify-center bg-slate-950 text-white"><Spinner /></div>}>
          <Routes>
            <Route path="/ativo/:tag" element={<FichaDigitalAtivoPublicView />} />
            <Route path="/patrimonio/:codigo" element={<FichaDigitalAtivoPublicView />} />
            <Route path="*" element={<Navigate to="/welcome" replace />} />
          </Routes>
        </Suspense>
        <NotificationContainer />
      </ErrorBoundary>
    );
  }

  if (!user) {
    // Se o usuário acessou uma rota de ativo por QR Code mas não está autenticado,
    // preserva a URL de destino (ex: #/patrimonio/MOT-01 ou #/ativo/TAG-01) para redirecionamento imediato pós-login
    if (isPublicAtivoRoute) {
      try {
        const dest = window.location.hash ? window.location.hash.replace(/^#/, '') : (window.location.pathname + window.location.search);
        if (dest && dest !== '/' && dest !== '/welcome') {
          sessionStorage.setItem('redirect_after_login', dest);
          localStorage.setItem('redirect_after_login', dest);
        }
      } catch (_) {}
    }

    return (
      <>
        <LoginView
          onLogin={handleLogin}
          onRequestAccess={handleRequestAccess}
          loginError={loginError}
          clearError={clearLoginError}
        />
        <NotificationContainer />
      </>
    );
  }

  return (
    <>
      {ticketForModal && user && (
        <EditTicketModal
          isOpen={!!ticketForModal}
          onClose={() => setTicketForModal(null)}
          ticket={ticketForModal}
          logAction={logAction}
          userRole={user.role}
          userEmail={user.email}
        />
      )}
      <Layout 
        userEmail={user.email} 
        username={user.username}
        userRole={user.role} 
        user={user}
        view={view} 
        setView={setView} 
        onLogout={() => { logAction('logout'); handleLogout(); }} 
        ticketCount={sidebarCounts.tickets}
        preventiveCount={sidebarCounts.preventive}
        inventoryCount={sidebarCounts.inventory}
        plansCount={sidebarCounts.plans}
        projectsCount={sidebarCounts.projects}
        guiasCount={sidebarCounts.guias}
        unreadNotificationCount={unreadTalosNotificationCount}
        goBack={goBack}
        canGoBack={canGoBack}
        theme={theme}
        setTheme={setTheme}
      >
        <ErrorBoundary>
          <ModuleErrorBoundary key={view} moduleName={view}>
            <Suspense fallback={<div className="h-full w-full flex items-center justify-center"><Spinner /></div>}>
              {renderView()}
            </Suspense>
          </ModuleErrorBoundary>
        </ErrorBoundary>
      </Layout>
      <NotificationContainer />
      <UpdateNotificationPopup />
    </>
  );
};

export default App;
// cache bust
