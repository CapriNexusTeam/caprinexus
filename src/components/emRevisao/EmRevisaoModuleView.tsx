import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useUI } from '../../context/UIContext';
import { useNotify } from '../../context/NotificationContext';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { 
  ItemEmRevisao, 
  isUserWilianjcr, 
  isUserAuthorizedForRevisao,
  getRevisorInfo,
  getStoredItensEmRevisao, 
  syncItensEmRevisao, 
  restaurarDaRevisao 
} from '../../services/revisaoService';
import { 
  Wrench, 
  RotateCcw, 
  ExternalLink, 
  ShieldAlert, 
  CheckCircle2, 
  Clock, 
  Layers, 
  User, 
  Info,
  Calendar,
  Sparkles
} from 'lucide-react';

export const EmRevisaoModuleView: React.FC = () => {
  const { user } = useAuth();
  const { setView } = useUI();
  const { notify } = useNotify();

  const isAuthorized = isUserAuthorizedForRevisao(user);
  const userIdent = user?.username || user?.email || 'Wilianjcr';

  const [itens, setItens] = useState<ItemEmRevisao[]>(() => getStoredItensEmRevisao());
  const [loading, setLoading] = useState<boolean>(true);
  const [restaurandoId, setRestaurandoId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!isAuthorized) {
      setLoading(false);
      return;
    }
    try {
      const data = await syncItensEmRevisao(userIdent);
      setItens(data);
    } catch (err) {
      console.warn('Erro ao carregar itens em revisão:', err);
    } finally {
      setLoading(false);
    }
  }, [isAuthorized, userIdent]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Listener para atualizações locais da lista
  useEffect(() => {
    const handleStorageChange = () => {
      setItens(getStoredItensEmRevisao());
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  const handleRestaurar = async (item: ItemEmRevisao) => {
    if (!confirm(`Deseja concluir a revisão e devolver o item "${item.label}" para a sua área original (${item.origem})?`)) {
      return;
    }

    setRestaurandoId(item.id);
    try {
      const updated = await restaurarDaRevisao(item.id, userIdent);
      setItens(updated);
      notify.success({
        title: 'Revisão Concluída',
        message: `O módulo "${item.label}" foi restaurado com sucesso para ${item.origem}.`
      });
      // Dispara evento customizado para a Sidebar atualizar em tempo real
      window.dispatchEvent(new Event('talos_revisao_updated'));
    } catch (err: any) {
      notify.error({
        title: 'Erro ao Restaurar',
        message: err.message || 'Não foi possível restaurar o item.'
      });
    } finally {
      setRestaurandoId(null);
    }
  };

  const handleInspecionar = (item: ItemEmRevisao) => {
    setView(item.viewKey);
  };

  // Bloqueio de segurança estrito: Somente administradores autorizados (Wilian JCR e Pedro Silvério)
  if (!isAuthorized) {
    return (
      <div className="relative min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-900/90 border border-slate-800 p-8 rounded-2xl shadow-2xl text-center space-y-4 backdrop-blur-md">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-500 flex items-center justify-center shadow-inner">
            <ShieldAlert size={32} />
          </div>
          <span className="inline-block px-3 py-1 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-400 text-xs font-mono font-black tracking-wider uppercase">
            ACESSO RESTRITO
          </span>
          <h2 className="text-xl font-black text-white uppercase tracking-wide">
            Acesso Não Autorizado
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
            Esta área é de acesso estritamente reservado aos administradores homologados (Wilian JCR & Pedro Silvério). Seu perfil atual não possui autorização para consultar os itens em revisão.
          </p>
          <button
            type="button"
            onClick={() => setView('welcome')}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold transition cursor-pointer"
          >
            Voltar à Tela Inicial
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen">
      {/* Background Exclusivo do Módulo (35% Opacidade conforme Regra 3) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/welcome_hero_bg.jpg?v=1" 
          alt="Área em Revisão CAPRI NEXUS" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/70"></div>
        <div className="absolute inset-0 bg-radial from-amber-500/10 via-transparent to-slate-950/80"></div>
      </div>

      <ModuleContainer className="relative z-10 p-3 sm:p-5 lg:p-7 space-y-6 max-w-[1600px] mx-auto min-h-screen text-slate-800 dark:text-slate-200">
        {/* Banner Oficial do Módulo */}
        <ModuleBanner
          title="Em Revisão"
          subtitle="Área exclusiva para triagem, validação e refinamento de módulos antes da permanência no sistema"
          badgeText="Acesso Exclusivo • Wilianjcr & Pedro Silvério"
          icon={<Wrench size={24} />}
          themeColor="amber"
          backgroundImage="/welcome_hero_bg.jpg?v=1"
        />

        {/* Métricas e Resumo Rápido */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                Itens em Revisão
              </span>
              <div className="text-2xl font-black text-amber-500 mt-1 font-mono">
                {itens.length}
              </div>
            </div>
            <div className="w-12 h-12 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center border border-amber-500/25">
              <Wrench size={22} />
            </div>
          </div>

          <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                Usuários Responsáveis
              </span>
              <div className="text-sm font-black text-slate-900 dark:text-white mt-1.5 flex items-center gap-1.5 flex-wrap">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[11px] font-mono font-bold">
                  [W] Wilian
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30 text-[11px] font-mono font-bold">
                  [P] Pedro
                </span>
              </div>
            </div>
            <div className="w-12 h-12 rounded-xl bg-blue-500/15 text-blue-500 flex items-center justify-center border border-blue-500/25">
              <User size={22} />
            </div>
          </div>

          <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                Origens Ativas
              </span>
              <div className="text-lg font-black text-emerald-600 dark:text-emerald-400 mt-1 font-mono">
                {new Set(itens.map(i => i.origem)).size}
              </div>
            </div>
            <div className="w-12 h-12 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center border border-emerald-500/25">
              <Layers size={22} />
            </div>
          </div>

          <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                Sincronização Nuvem
              </span>
              <div className="text-xs font-bold text-emerald-500 flex items-center gap-1.5 mt-2 font-mono">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                Turso DB Ativo
              </div>
            </div>
            <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center border border-slate-200 dark:border-slate-700">
              <Sparkles size={20} />
            </div>
          </div>
        </div>

        {/* Lista de Itens sob Revisão */}
        <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Wrench size={18} className="text-amber-500" />
              <h2 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-wider">
                Módulos e Recursos Sob Revisão
              </h2>
            </div>
            <span className="text-xs text-slate-500 font-medium font-mono">
              {itens.length} {itens.length === 1 ? 'item isolado' : 'itens isolados'}
            </span>
          </div>

          {loading ? (
            <div className="p-12 text-center text-slate-400 flex items-center justify-center gap-2">
              <span className="w-4 h-4 border-2 border-amber-500 border-t-transparent rounded-full animate-spin"></span>
              <span>Carregando itens em revisão...</span>
            </div>
          ) : itens.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-500 flex items-center justify-center">
                <CheckCircle2 size={32} />
              </div>
              <h3 className="text-base font-black text-slate-800 dark:text-slate-200">
                Nenhum Item Sob Revisão no Momento
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                Para isolar um módulo ou aba que necessite de revisão, passe o mouse sobre qualquer item na barra lateral ou em <strong>Favoritos</strong> e clique no ícone da chave de ferramenta (🔧).
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {itens.map(item => (
                <div 
                  key={item.id} 
                  className="p-4 sm:p-5 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      {/* Marca d'água de quem está revisando: [W] ou [P] */}
                      {(() => {
                        const revInfo = getRevisorInfo(item.enviadoPor);
                        return (
                          <span 
                            title={`Módulo sob revisão de ${revInfo.nome}`}
                            className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono font-black text-xs border shadow-xs select-none ${revInfo.badgeBg} ${revInfo.badgeText} ${revInfo.badgeBorder}`}
                          >
                            {revInfo.initial}
                          </span>
                        );
                      })()}

                      <span className="p-1.5 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                        <Wrench size={16} />
                      </span>
                      <h4 className="text-base font-black text-slate-900 dark:text-white truncate">
                        {item.label}
                      </h4>
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-[11px] font-bold uppercase tracking-wider">
                        Origem: {item.origem}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                        Em Revisão
                      </span>
                    </div>

                    <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400 font-medium">
                      <span className="flex items-center gap-1">
                        <Calendar size={13} className="opacity-70" />
                        Enviado em {new Date(item.dataEnvio).toLocaleDateString('pt-BR')} às {new Date(item.dataEnvio).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      {(() => {
                        const revInfo = getRevisorInfo(item.enviadoPor);
                        return (
                          <span className="flex items-center gap-1">
                            <User size={13} className="opacity-70" />
                            Responsável: <strong className={revInfo.badgeText}>{revInfo.nome}</strong> ({revInfo.initial})
                          </span>
                        );
                      })()}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleInspecionar(item)}
                      className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                      title="Abrir o módulo em tela cheia para testes e inspeção"
                    >
                      <ExternalLink size={14} />
                      <span>Abrir para Teste</span>
                    </button>

                    <button
                      type="button"
                      disabled={restaurandoId === item.id}
                      onClick={() => handleRestaurar(item)}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-md shadow-emerald-600/25 transition cursor-pointer"
                      title="Concluir a revisão e devolver o item para sua localização original"
                    >
                      <RotateCcw size={14} className={restaurandoId === item.id ? 'animate-spin' : ''} />
                      <span>Restaurar Item</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </ModuleContainer>
    </div>
  );
};

export default EmRevisaoModuleView;
