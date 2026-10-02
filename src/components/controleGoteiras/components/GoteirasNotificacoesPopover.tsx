// src/components/controleGoteiras/components/GoteirasNotificacoesPopover.tsx
// Componente de Notificações Exclusivas do Módulo de Pluviometria e Goteiras com Controle Individual por Usuário
// Itens 5, 24 e 25: Portal mobile com z-index absoluto, remoção imediata de pendentes ao marcar lido e persistência por usuário.

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { 
  Bell, 
  Lightbulb, 
  CheckCircle2, 
  ChevronRight, 
  X, 
  CloudRain, 
  Droplets,
  Layers,
  Check,
  CheckCheck,
  Inbox
} from 'lucide-react';
import { GoteiraSugestao, GoteiraRecord, PluviometroRegistro, GoteiraLog } from '../types';
import { useAuth } from '../../../context/AuthContext';

export interface GoteirasNotificacoesPopoverProps {
  sugestoes: GoteiraSugestao[];
  recordsGoteiras?: GoteiraRecord[];
  recordsGoteirasCount?: number;
  goteirasPendentesCount?: number;
  ultimosRegistrosPluv?: PluviometroRegistro[];
  logs?: GoteiraLog[];
  onNavigateToTab: (tabId: 'painel_analise' | 'registro_goteiras' | 'sugestoes' | 'logs') => void;
}

interface ModuleNotification {
  id: string;
  tipo: 'SUGESTAO' | 'GOTEIRA' | 'CHUVA' | 'EVENTO';
  titulo: string;
  detalhes: string;
  subdetalhes?: string;
  dataHora: string;
  timestamp: number;
  targetTab: 'painel_analise' | 'registro_goteiras' | 'sugestoes' | 'logs';
}

// Helper oficial para formatação brasileira de Data e Hora: DD/MM/AAAA — HH:mm (Item 21)
const formatarDataHoraBR = (data?: string, hora?: string): string => {
  if (!data && !hora) return '-';
  
  let dataFormatada = data || '';
  if (dataFormatada.includes('-')) {
    const parts = dataFormatada.split('-');
    if (parts.length === 3 && parts[0].length === 4) {
      dataFormatada = `${parts[2].padStart(2, '0')}/${parts[1].padStart(2, '0')}/${parts[0]}`;
    }
  }

  if (data && data.includes('T')) {
    try {
      const d = new Date(data);
      if (!isNaN(d.getTime())) {
        const dia = String(d.getDate()).padStart(2, '0');
        const mes = String(d.getMonth() + 1).padStart(2, '0');
        const ano = d.getFullYear();
        const hh = String(d.getHours()).padStart(2, '0');
        const mm = String(d.getMinutes()).padStart(2, '0');
        return `${dia}/${mes}/${ano} — ${hh}:${mm}`;
      }
    } catch {}
  }

  const horaFormatada = hora ? (hora.length > 5 ? hora.slice(0, 5) : hora) : '';
  if (dataFormatada && horaFormatada) {
    return `${dataFormatada} — ${horaFormatada}`;
  }
  return dataFormatada || horaFormatada || '-';
};

export const GoteirasNotificacoesPopover: React.FC<GoteirasNotificacoesPopoverProps> = ({
  sugestoes = [],
  recordsGoteiras = [],
  ultimosRegistrosPluv = [],
  logs = [],
  onNavigateToTab
}) => {
  const { user } = useAuth();
  const currentUserId = user?.id || user?.email || user?.username || 'usuario_padrao';

  const [isOpen, setIsOpen] = useState(false);
  const [activeListTab, setActiveListTab] = useState<'pendentes' | 'historico'>('pendentes');
  const popoverRef = useRef<HTMLDivElement>(null);

  // Armazenamento individual de IDs lidos no LocalStorage por usuário (Itens 24 e 25)
  const storageKey = `capri_nexus_read_notifs_goteiras_${currentUserId.replace(/[^a-zA-Z0-9_]/g, '_')}`;

  const [readIds, setReadIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Salva no LocalStorage sempre que a lista de lidas mudar
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(readIds));
    } catch (e) {
      console.warn('Erro ao salvar leituras no localStorage:', e);
    }
  }, [readIds, storageKey]);

  // Fecha o popover ao clicar fora no desktop
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Construção consolidada de notificações EXCLUSIVAS do módulo
  const notifications = useMemo<ModuleNotification[]>(() => {
    const list: ModuleNotification[] = [];

    // 1. Sugestões do módulo
    sugestoes.forEach((s) => {
      const isPendente = s.status === 'PENDENTE';
      const ts = s.dataHoraIso ? new Date(s.dataHoraIso).getTime() : Date.now();

      list.push({
        id: `sug_${s.id}`,
        tipo: 'SUGESTAO',
        titulo: isPendente ? 'Sugestão Pendente' : 'Nova Sugestão',
        detalhes: s.sugestao,
        subdetalhes: `Onde se Aplica: ${s.ondeSeAplica || 'Geral'} | Por: ${s.criadoPor || 'Colaborador'}`,
        dataHora: formatarDataHoraBR(s.data, s.hora),
        timestamp: isNaN(ts) ? Date.now() : ts,
        targetTab: 'sugestoes'
      });
    });

    // 2. Apontamentos recentes de chuva
    ultimosRegistrosPluv.slice(0, 5).forEach((p) => {
      const ts = p.criadoEm ? new Date(p.criadoEm).getTime() : Date.now();
      list.push({
        id: `pluv_${p.id}`,
        tipo: 'CHUVA',
        titulo: `Novo Apontamento de Chuva (${p.volumeMm} mm)`,
        detalhes: `Medição pluviométrica de ${p.volumeMm} mm registrada no telhado.`,
        subdetalhes: `Data: ${formatarDataHoraBR(p.data, p.hora)}`,
        dataHora: formatarDataHoraBR(p.data, p.hora),
        timestamp: isNaN(ts) ? Date.now() : ts,
        targetTab: 'registro_goteiras'
      });
    });

    // 3. Goteiras recentes ou pendentes
    recordsGoteiras.slice(0, 8).forEach((r) => {
      const ts = r.criadoEm ? new Date(r.criadoEm).getTime() : Date.now() - 100000;
      list.push({
        id: `got_${r.id}`,
        tipo: 'GOTEIRA',
        titulo: `Goteira #${r.id} (${r.status})`,
        detalhes: `Local: ${r.localRua || 'Galpão'}${r.numeroTerca ? ` | Terça ${r.numeroTerca}` : ''}`,
        subdetalhes: `Prioridade: ${r.prioridade} | Posição: ${r.quadradoPosicao || '-'}`,
        dataHora: formatarDataHoraBR(r.dataVerificacao),
        timestamp: isNaN(ts) ? Date.now() : ts,
        targetTab: 'registro_goteiras'
      });
    });

    // Ordenação decrescente: mais recentes primeiro
    return list.sort((a, b) => b.timestamp - a.timestamp);
  }, [sugestoes, ultimosRegistrosPluv, recordsGoteiras]);

  // Lista de Pendentes (Não Lidas) para este usuário (Item 24 e 25)
  const pendingNotifications = useMemo(() => {
    return notifications.filter(n => !readIds.includes(n.id));
  }, [notifications, readIds]);

  // Lista de Histórico (Já Lidas) para este usuário
  const historyNotifications = useMemo(() => {
    return notifications.filter(n => readIds.includes(n.id));
  }, [notifications, readIds]);

  const unreadCount = pendingNotifications.length;

  // Marcar uma como lida -> SOME IMEDIATAMENTE da lista de pendentes (Item 24)
  const handleMarkAsRead = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!readIds.includes(id)) {
      setReadIds(prev => [...prev, id]);
    }
  };

  // Marcar todas como lidas -> esvazia imediatamente a lista de pendentes
  const handleMarkAllAsRead = () => {
    const allIds = notifications.map(n => n.id);
    setReadIds(allIds);
  };

  // Abrir notificação: marca como lida (some dos pendentes) e navega para a aba correta
  const handleNotificationClick = (item: ModuleNotification) => {
    handleMarkAsRead(item.id);
    setIsOpen(false);
    onNavigateToTab(item.targetTab);
  };

  // Conteúdo interno compartilhado do Popover (renderizado em Desktop dropdown ou Mobile Portal)
  const renderPopoverContent = () => {
    const displayedItems = activeListTab === 'pendentes' ? pendingNotifications : historyNotifications;

    return (
      <>
        {/* Cabeçalho do Popover */}
        <div className="bg-gradient-to-r from-slate-900 to-slate-850 dark:from-slate-950 dark:to-slate-900 p-3.5 text-white flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-cyan-500/20 text-cyan-400 flex items-center justify-center border border-cyan-500/30">
              <Bell size={15} />
            </div>
            <div>
              <h4 className="text-xs font-black text-white flex items-center gap-1.5">
                Notificações do Módulo
                {unreadCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded-md bg-amber-500 text-slate-950 text-[9px] font-black">
                    {unreadCount} pendente{unreadCount === 1 ? '' : 's'}
                  </span>
                )}
              </h4>
              <p className="text-[10px] text-slate-400">
                Pluviometria, Goteiras e Sugestões
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {unreadCount > 0 && activeListTab === 'pendentes' && (
              <button
                type="button"
                onClick={handleMarkAllAsRead}
                className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-bold text-slate-200 transition flex items-center gap-1 cursor-pointer"
                title="Marcar todas como lidas"
              >
                <CheckCheck size={12} />
                <span>Ler todas</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition cursor-pointer"
              title="Fechar"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Alternador de Abas Internas: Pendentes vs Histórico (Item 24: lidas saem dos pendentes e vão para histórico) */}
        <div className="flex items-center bg-slate-100 dark:bg-slate-800/80 p-1 border-b border-slate-200 dark:border-slate-800 text-xs shrink-0">
          <button
            type="button"
            onClick={() => setActiveListTab('pendentes')}
            className={`flex-1 py-1.5 px-2 rounded-lg font-bold text-center transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeListTab === 'pendentes'
                ? 'bg-white dark:bg-slate-900 text-cyan-600 dark:text-cyan-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <span>Pendentes</span>
            {pendingNotifications.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[9px] font-black bg-amber-500 text-slate-950">
                {pendingNotifications.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveListTab('historico')}
            className={`flex-1 py-1.5 px-2 rounded-lg font-bold text-center transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeListTab === 'historico'
                ? 'bg-white dark:bg-slate-900 text-cyan-600 dark:text-cyan-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <span>Histórico</span>
            {historyNotifications.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[9px] font-bold bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                {historyNotifications.length}
              </span>
            )}
          </button>
        </div>

        {/* Lista com Rolagem Interna */}
        <div className="overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 flex-1 custom-scrollbar">
          {displayedItems.length === 0 ? (
            <div className="p-8 text-center text-slate-400">
              <Inbox size={26} className="mx-auto mb-2 opacity-40 text-slate-400" />
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                {activeListTab === 'pendentes'
                  ? 'Nenhuma notificação pendente'
                  : 'Nenhum histórico de notificações'}
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">
                {activeListTab === 'pendentes'
                  ? 'Você está em dia com todas as atividades do módulo!'
                  : 'Notificações marcadas como lidas aparecerão aqui.'}
              </p>
            </div>
          ) : (
            displayedItems.map((item) => {
              const isRead = readIds.includes(item.id);

              return (
                <div
                  key={item.id}
                  onClick={() => handleNotificationClick(item)}
                  className={`p-3 transition-colors cursor-pointer text-left relative flex items-start gap-2.5 ${
                    !isRead
                      ? 'bg-amber-50/60 dark:bg-amber-950/20 hover:bg-amber-100/60 dark:hover:bg-amber-950/30'
                      : 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  {/* Ícone de Tipo */}
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                    item.tipo === 'SUGESTAO'
                      ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                      : item.tipo === 'CHUVA'
                      ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
                      : 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400'
                  }`}>
                    {item.tipo === 'SUGESTAO' && <Lightbulb size={15} />}
                    {item.tipo === 'CHUVA' && <Droplets size={15} />}
                    {item.tipo === 'GOTEIRA' && <CloudRain size={15} />}
                    {item.tipo === 'EVENTO' && <Layers size={15} />}
                  </div>

                  {/* Conteúdo Textual */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1 mb-0.5">
                      <span className={`text-xs font-black truncate ${
                        !isRead ? 'text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300'
                      }`}>
                        {item.titulo}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400 shrink-0">
                        {item.dataHora}
                      </span>
                    </div>

                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-snug line-clamp-2 break-words">
                      {item.detalhes}
                    </p>

                    {item.subdetalhes && (
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 truncate">
                        {item.subdetalhes}
                      </p>
                    )}

                    {/* Botão de Marcar como Lida (Item 24: remove imediatamente de pendentes) */}
                    <div className="mt-2 flex items-center justify-between gap-2">
                      {!isRead ? (
                        <button
                          type="button"
                          onClick={(e) => handleMarkAsRead(item.id, e)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 hover:bg-amber-500/30 text-amber-800 dark:text-amber-300 text-[10px] font-extrabold transition cursor-pointer"
                        >
                          <Check size={11} />
                          <span>Marcar como lida</span>
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] text-slate-400 font-medium">
                          <CheckCircle2 size={11} className="text-emerald-500" />
                          <span>Lida</span>
                        </span>
                      )}

                      <span className="text-[10px] text-cyan-600 dark:text-cyan-400 font-bold hover:underline flex items-center gap-0.5">
                        <span>Ver</span>
                        <ChevronRight size={11} />
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </>
    );
  };

  return (
    <div className="relative" ref={popoverRef}>
      {/* Botão de Sino de Notificação */}
      <button
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        className={`relative p-2 rounded-xl transition-all flex items-center justify-center cursor-pointer border ${
          isOpen
            ? 'bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 border-cyan-500/40 ring-2 ring-cyan-500/20'
            : unreadCount > 0
            ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/20'
            : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200/90 dark:border-slate-700/80 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/90'
        }`}
        title={`Notificações de Pluviometria e Goteiras (${unreadCount} não lida${unreadCount === 1 ? '' : 's'})`}
        aria-label="Notificações do módulo"
      >
        <Bell size={18} className={unreadCount > 0 ? 'text-amber-500 dark:text-amber-400 fill-amber-500/20' : ''} />
        
        {/* Indicador de Notificação Pendente */}
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 w-4">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-4 w-4 bg-amber-500 text-slate-950 font-black text-[9px] items-center justify-center shadow-xs">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          </span>
        )}
      </button>

      {/* Popover Desktop: Posicionado diretamente abaixo do sino */}
      {isOpen && (
        <div className="hidden sm:flex absolute right-0 top-full mt-2 w-96 max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl z-[99999] overflow-hidden flex-col max-h-[520px] animate-scale-in">
          {renderPopoverContent()}
        </div>
      )}

      {/* Popover Mobile (Item 5: montado no Portal do Body com z-index [999999], NUNCA fica atrás de cards, menus ou gráficos) */}
      {isOpen && typeof document !== 'undefined' && createPortal(
        <div className="sm:hidden fixed inset-0 z-[999999] flex flex-col justify-start p-3 pt-14 pointer-events-auto">
          {/* Backdrop semi-transparente que fecha ao tocar fora */}
          <div 
            className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs z-0" 
            onClick={() => setIsOpen(false)} 
            aria-hidden="true"
          />
          {/* Card do Popover suspenso no topo da tela com máxima elevação */}
          <div className="relative z-10 w-full max-w-md mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[82vh] animate-scale-in">
            {renderPopoverContent()}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
