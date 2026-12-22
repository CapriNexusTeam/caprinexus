import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  Star,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Pencil,
  QrCode,
  X,
  Clock,
  AlertTriangle
} from 'lucide-react';
import { UserRole, View, AppUser } from '../types';
import { hasPermission, ROLE_DISPLAY_NAMES } from '../rbac';
import { MENU_ITEMS_CONFIG, MenuItemConfig } from './Sidebar';
import { QrCodeScannerModal } from './common/QrCodeScannerModal';
import { manutencaoService } from '../services/manutencaoService';
import { fetchUserFavoritesFromTurso, saveUserFavoritesToTurso } from '../services/tursoService';
import { AVATAR_UPDATED_EVENT, fetchUserAvatarFromTurso, loadUserAvatar, saveUserAvatar } from '../services/avatarStorage';
import { AvatarConfig } from '../types/avatar';
import AvatarRenderer from './avatar/AvatarRenderer';
import AvatarStudioModal from './avatar/AvatarStudioModal';
import { OsStatusGiroflex, useOsPendencySummary } from './manutencao/OsStatusGiroflex';
import { NcStatusGiroflex, useNcPendencySummary } from './nc_ac2/components/NcStatusGiroflex';

interface WelcomeViewProps {
  userRole?: UserRole;
  user?: AppUser;
  setView?: (view: View) => void;
}

const GROUP_BADGE_STYLES: Record<MenuItemConfig['group'], string> = {
  gestao: 'bg-indigo-500/15 text-indigo-400 border border-indigo-500/25',
  operacoes_armazem: 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/25',
  operacoes_classificacao: 'bg-amber-500/15 text-amber-400 border border-amber-500/25',
  operacoes_balanca: 'bg-sky-500/15 text-sky-400 border border-sky-500/25',
  manutencao: 'bg-orange-500/15 text-orange-400 border border-orange-500/25',
  admin: 'bg-rose-500/15 text-rose-400 border border-rose-500/25'
};

function formatarDataCompletaPtBr(date: Date): string {
  const weekday = date.toLocaleDateString('pt-BR', { weekday: 'long' });
  const day = String(date.getDate()).padStart(2, '0');
  const month = date.toLocaleDateString('pt-BR', { month: 'long' });
  const year = date.getFullYear();
  const weekdayCap = weekday.charAt(0).toUpperCase() + weekday.slice(1);
  return `${weekdayCap}, ${day} de ${month} de ${year}`;
}

export const WelcomeView: React.FC<WelcomeViewProps> = ({
  userRole = 'requester',
  user,
  setView
}) => {
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [avatarStudioOpen, setAvatarStudioOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllModules, setShowAllModules] = useState(false);

  const userOrRole = user || userRole;
  const canAccessOsModule = hasPermission(userOrRole, 'ordens_servico');
  const osPendency = useOsPendencySummary(canAccessOsModule);
  const canAccessNcModule = hasPermission(userOrRole, 'nc_ac2');
  const ncPendency = useNcPendencySummary(canAccessNcModule);
  const displayName = user?.name || user?.displayName || user?.username || user?.email?.split('@')[0] || 'Colaborador';
  const avatarIdentity = user?.username || user?.email || user?.id || displayName;
  const userIdentifier = String(user?.id || user?.username || user?.email || 'anon').toLowerCase().trim();
  const storageKey = `talos_favorites_${userIdentifier}`;

  const [customAvatar, setCustomAvatar] = useState<AvatarConfig | null>(() => loadUserAvatar(avatarIdentity));
  const [favorites, setFavorites] = useState<View[]>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? (JSON.parse(saved) as View[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const syncAvatar = () => {
      setCustomAvatar(loadUserAvatar(avatarIdentity));
    };
    syncAvatar();
    void fetchUserAvatarFromTurso(avatarIdentity);
    window.addEventListener(AVATAR_UPDATED_EVENT, syncAvatar);
    return () => window.removeEventListener(AVATAR_UPDATED_EVENT, syncAvatar);
  }, [avatarIdentity]);

  useEffect(() => {
    if (!userIdentifier || userIdentifier === 'anon') return;
    fetchUserFavoritesFromTurso(userIdentifier)
      .then(cloudFavs => {
        if (Array.isArray(cloudFavs) && cloudFavs.length > 0) {
          setFavorites(cloudFavs as View[]);
          try {
            localStorage.setItem(storageKey, JSON.stringify(cloudFavs));
          } catch {}
        }
      })
      .catch(() => {});
  }, [userIdentifier, storageKey]);

  const handleToggleFavorite = (targetView: View, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setFavorites(prev => {
      const exists = prev.includes(targetView);
      const next = exists ? prev.filter(v => v !== targetView) : [...prev, targetView];
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {}
      if (userIdentifier && userIdentifier !== 'anon') {
        saveUserFavoritesToTurso(userIdentifier, next).catch(() => {});
      }
      return next;
    });
  };

  const allowedModules = useMemo(() => {
    const permitted = MENU_ITEMS_CONFIG.filter(item => hasPermission(userOrRole, item.view));
    const permittedMap = new Map(permitted.map(item => [item.view, item]));
    const favItems: MenuItemConfig[] = [];
    const seenFavs = new Set<View>();
    favorites.forEach(favView => {
      const match = permittedMap.get(favView);
      if (match && !seenFavs.has(favView)) {
        seenFavs.add(favView);
        favItems.push(match);
      }
    });
    const otherItems = permitted.filter(item => !seenFavs.has(item.view));
    return [...favItems, ...otherItems];
  }, [userOrRole, favorites]);

  const filteredModules = useMemo(() => {
    const q = searchQuery
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
    if (!q) return allowedModules;
    return allowedModules.filter(item =>
      item.label
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .includes(q)
    );
  }, [allowedModules, searchQuery]);

  const visibleModules = useMemo(() => {
    if (searchQuery.trim() || showAllModules) return filteredModules;
    const favCount = filteredModules.filter(item => favorites.includes(item.view)).length;
    return filteredModules.slice(0, Math.max(12, favCount));
  }, [filteredModules, searchQuery, showAllModules, favorites]);

  const setorLabel =
    user?.department ||
    ROLE_DISPLAY_NAMES[user?.role || userRole] ||
    String(user?.role || userRole);

  const formattedDate = useMemo(() => formatarDataCompletaPtBr(new Date()), []);

  const handleScanSuccess = (tag: string) => {
    manutencaoService.openNovaOsModal(tag);
  };

  return (
    <div className="relative w-full min-h-[calc(100vh-4rem)] bg-slate-950 text-white animate-fade-in">
      <div className="fixed inset-0 z-0 pointer-events-none" aria-hidden="true">
        <div className="absolute inset-0 bg-slate-950" />
        <div className="absolute inset-0 bg-radial from-amber-500/[0.04] via-transparent to-slate-950" />
      </div>

      <div className="relative z-10 max-w-6xl mx-auto px-6 pt-10 pb-12 space-y-8">
        {/* Cabeçalho da Home com Avatar Integrado à Saudação */}
        <div className="flex items-center gap-5">
          <div className="relative w-20 h-20 sm:w-24 sm:h-24 shrink-0">
            <AvatarRenderer
              config={customAvatar}
              name={displayName}
              sizeClass="w-full h-full text-2xl"
              className="ring-2 ring-amber-500/40 bg-slate-900 rounded-full"
              hideExtraBadge
            />
            <button
              type="button"
              onClick={() => setAvatarStudioOpen(true)}
              title="Personalizar avatar"
              aria-label="Personalizar avatar"
              className="absolute -bottom-0.5 -right-0.5 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-slate-800 hover:bg-indigo-600 text-slate-200 border border-slate-700 shadow-md flex items-center justify-center transition-colors cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight truncate">
              Olá, {displayName}
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5 truncate">
              {formattedDate} • Setor: {setorLabel}
            </p>
          </div>
        </div>

        {/* Alerta discreto e evidente de Verificação da Eficácia (NC/AC) */}
        {canAccessNcModule && ncPendency.eficaciaAlerts.length > 0 && (
          <div className="rounded-2xl border border-amber-500/35 bg-amber-950/20 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Clock size={16} className="text-amber-400 shrink-0" />
                <h2 className="text-xs sm:text-sm font-bold text-amber-200">
                  Verificação da Eficácia com Prazo Próximo ou Vencido ({ncPendency.eficaciaAlerts.length})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setView?.('nc_ac2')}
                className="text-[11px] font-semibold text-amber-300 hover:text-amber-200 flex items-center gap-1 cursor-pointer"
              >
                <span>Abrir módulo de NC</span>
                <ArrowUpRight size={13} />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {ncPendency.eficaciaAlerts.slice(0, 6).map(alerta => (
                <button
                  key={alerta.id}
                  type="button"
                  onClick={() => {
                    try {
                      sessionStorage.setItem('capri_ncac2_active_record_id', alerta.id);
                      sessionStorage.setItem('capri_ncac2_tratamento_record_id', alerta.id);
                    } catch {}
                    setView?.('nc_ac2');
                  }}
                  className="text-left p-2.5 rounded-xl bg-slate-900/75 hover:bg-slate-900 border border-slate-800 hover:border-amber-500/50 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-amber-300 shrink-0">
                        {alerta.numRegistro}
                      </span>
                      <span className="text-xs font-semibold text-slate-100 truncate">
                        {alerta.titulo}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Limite vigente: <strong className="text-slate-200">{alerta.prazoLimiteAtualBr}</strong> • {alerta.departamento}
                    </p>
                  </div>

                  <span
                    className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold border inline-flex items-center gap-1 ${
                      alerta.isVencido
                        ? 'bg-rose-500/20 text-rose-200 border-rose-500/40'
                        : 'bg-amber-500/20 text-amber-200 border-amber-500/40'
                    }`}
                  >
                    {alerta.isVencido && <AlertTriangle size={11} />}
                    <span>
                      {alerta.isVencido
                        ? `Vencida há ${Math.abs(alerta.diasRestantes)}d`
                        : alerta.diasRestantes === 0
                          ? 'Vence hoje'
                          : `${alerta.diasRestantes}d restante(s)`}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Barra de Seção: ACESSO RÁPIDO + Busca */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              ACESSO RÁPIDO
            </span>

            <div className="relative w-full sm:w-64">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Pesquisar módulo..."
                aria-label="Pesquisar módulo"
                className="w-full h-9 pl-9 pr-8 rounded-xl bg-slate-900/70 border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500/70 transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Limpar pesquisa"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 cursor-pointer"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          {/* Botão Mobile de QR Code: visível apenas no celular */}
          <div className="block md:hidden">
            <button
              type="button"
              onClick={() => setIsScannerOpen(true)}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg border border-blue-400/30 transition-all cursor-pointer"
            >
              <QrCode size={16} className="text-amber-300 shrink-0" />
              <span>Escanear QR Code (Abrir O.S.)</span>
            </button>
          </div>

          {/* Grade Compacta de Módulos (4 colunas no desktop) */}
          {visibleModules.length === 0 ? (
            <div className="rounded-xl bg-slate-900/50 border border-slate-800/80 p-8 text-center text-xs text-slate-400">
              Nenhum módulo encontrado para "{searchQuery}".
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {visibleModules.map(item => {
                const isFav = favorites.includes(item.view);
                const badgeClass = GROUP_BADGE_STYLES[item.group] || GROUP_BADGE_STYLES.gestao;

                return (
                  <div
                    key={item.view}
                    role="button"
                    tabIndex={0}
                    onClick={() => setView?.(item.view)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setView?.(item.view);
                      }
                    }}
                    className={`group px-4 py-3.5 rounded-xl border flex items-center justify-between gap-2.5 transition-all cursor-pointer select-none ${
                      isFav
                        ? 'border-amber-400/60 hover:border-amber-400/90 bg-gradient-to-br from-amber-500/[0.06] to-slate-900/60 shadow-sm shadow-amber-950/30'
                        : 'bg-slate-900/50 border-slate-800/80 hover:border-slate-700 hover:bg-slate-900/80'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${badgeClass}`}>
                        {item.icon}
                      </span>
                      <span className="text-xs font-semibold text-slate-100 truncate">
                        {item.label}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {item.view === 'nc_ac2' && canAccessNcModule && ncPendency.total > 0 && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold border animate-pulse ${
                            ncPendency.worstColor === 'red'
                              ? 'border-red-500/70 bg-red-500/20 text-red-200'
                              : ncPendency.worstColor === 'orange'
                              ? 'border-orange-500/60 bg-orange-500/20 text-orange-200'
                              : ncPendency.worstColor === 'amber'
                              ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                              : 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                          }`}
                          title={`${ncPendency.total} ocorrência(s) em aberto`}
                        >
                          <NcStatusGiroflex forceColor={ncPendency.worstColor || 'emerald'} compact />
                          <span>{ncPendency.total}</span>
                        </span>
                      )}
                      {item.view === 'ordens_servico' && canAccessOsModule && osPendency.total > 0 && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold border animate-pulse ${
                            osPendency.worstColor === 'red'
                              ? 'border-red-500/70 bg-red-500/20 text-red-200'
                              : osPendency.worstColor === 'orange'
                              ? 'border-orange-500/60 bg-orange-500/20 text-orange-200'
                              : osPendency.worstColor === 'amber'
                              ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                              : 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                          }`}
                          title={`${osPendency.total} O.S. pendente(s)`}
                        >
                          <OsStatusGiroflex status="ABERTA" forceColor={osPendency.worstColor || 'emerald'} compact />
                          <span>{osPendency.total}</span>
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={e => handleToggleFavorite(item.view, e)}
                        title={isFav ? 'Remover dos favoritos' : 'Fixar nos favoritos'}
                        aria-label={isFav ? 'Remover dos favoritos' : 'Fixar nos favoritos'}
                        className={`p-1 rounded-md transition-colors cursor-pointer ${
                          isFav
                            ? 'text-amber-400 hover:text-amber-300'
                            : 'text-slate-500 hover:text-amber-300 opacity-70 group-hover:opacity-100'
                        }`}
                      >
                        <Star size={13} className={isFav ? 'text-amber-400 fill-amber-400' : ''} />
                      </button>
                      <ArrowUpRight
                        size={14}
                        className="text-slate-500 group-hover:text-slate-300 transition-colors"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Botão Expandir / Recolher quando houver mais de 12 módulos */}
          {!searchQuery.trim() && filteredModules.length > 12 && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setShowAllModules(prev => !prev)}
                className="px-4 py-2 rounded-full bg-slate-900/80 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 text-xs font-semibold text-slate-300 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {showAllModules ? (
                  <>
                    <ChevronUp size={14} />
                    <span>Mostrar menos</span>
                  </>
                ) : (
                  <>
                    <ChevronDown size={14} />
                    <span>Mostrar todos os {filteredModules.length} módulos</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {/* Rodapé institucional discreto */}
        <div className="pt-6 border-t border-slate-900 text-center text-[11px] text-slate-500">
          Capricórnio Coffees • Ourinhos - SP
        </div>
      </div>

      {/* Modal Integrado de Leitura de QR Code (Mobile) */}
      <QrCodeScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onScan={handleScanSuccess}
      />

      {/* Estúdio Opcional de Avatar */}
      <AvatarStudioModal
        isOpen={avatarStudioOpen}
        onClose={() => setAvatarStudioOpen(false)}
        currentName={displayName}
        currentConfig={customAvatar}
        onSave={nextConfig => {
          saveUserAvatar(avatarIdentity, nextConfig);
          setCustomAvatar(nextConfig);
        }}
      />
    </div>
  );
};

export default WelcomeView;
