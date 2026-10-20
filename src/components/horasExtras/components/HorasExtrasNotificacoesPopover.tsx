import React, { useState, useRef, useEffect, useMemo } from 'react';
import { 
  Bell, 
  Check, 
  X, 
  Calendar, 
  User, 
  Clock, 
  AlertCircle,
  ExternalLink,
  SlidersHorizontal,
  CheckCheck,
  CheckCircle2
} from 'lucide-react';
import { OvertimeRecord } from '../types';
import { useAuth } from '../../../context/AuthContext';
import { useNotify } from '../../../context/NotificationContext';

export interface HorasExtrasNotificacoesPopoverProps {
  records?: OvertimeRecord[];
  onNavigateToTab: (tabId: string) => void;
}

export const HorasExtrasNotificacoesPopover: React.FC<HorasExtrasNotificacoesPopoverProps> = ({
  records = [],
  onNavigateToTab
}) => {
  const { user } = useAuth();
  const { notify } = useNotify();
  const currentUserId = user?.id || user?.email || user?.username || 'usuario_he';

  const [isOpen, setIsOpen] = useState(false);
  const [apenasNaoLidas, setApenasNaoLidas] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [popoverCoords, setPopoverCoords] = useState<{ top: number; right: number }>({ top: 80, right: 24 });

  // IDs lidos salvos no localStorage
  const readStorageKey = `horas_extras_notifs_read_${currentUserId}`;
  const [readIds, setReadIds] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem(readStorageKey);
      return raw ? new Set(JSON.parse(raw)) : new Set();
    } catch (_) {
      return new Set();
    }
  });

  const saveReadIds = (newSet: Set<string>) => {
    setReadIds(newSet);
    try {
      localStorage.setItem(readStorageKey, JSON.stringify(Array.from(newSet)));
      window.dispatchEvent(new Event('capri_nexus_notificacoes_updated'));
    } catch (_) {}
  };

  const updatePopoverCoords = () => {
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const distanceFromRight = window.innerWidth - rect.right;
      setPopoverCoords({
        top: rect.bottom + 8,
        right: Math.max(12, distanceFromRight)
      });
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    updatePopoverCoords();
    const handleScrollOrResize = () => updatePopoverCoords();
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    return () => {
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [isOpen]);

  // Fechar ao clicar fora
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(e.target as Node)
      ) {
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

  // Gerar notificações dinâmicas baseadas nos registros
  const notificacoes = useMemo(() => {
    const notifs: Array<{
      id: string;
      tipo: 'pendente' | 'validado';
      titulo: string;
      mensagem: string;
      data: string;
      colaborador: string;
      duracao: string;
      recordId: string;
      prioridade: 'alta' | 'normal';
    }> = [];

    // Apontamentos pendentes de validação
    const pendentes = records.filter(r => !r.validadoRh);
    pendentes.forEach(r => {
      notifs.push({
        id: `notif-he-pendente-${r.id}`,
        tipo: 'pendente',
        titulo: `Aguardando Validação: ${r.colaborador}`,
        mensagem: `Apontamento de ${r.totalHeFormatado} (${r.horaInicio} às ${r.horaFim}) em ${r.data} com motivo: "${r.justificativa}".`,
        data: r.data,
        colaborador: r.colaborador,
        duracao: r.totalHeFormatado,
        recordId: r.id,
        prioridade: 'alta'
      });
    });

    // Últimos validados recentes (até 5)
    const validados = records.filter(r => r.validadoRh).slice(0, 5);
    validados.forEach(r => {
      notifs.push({
        id: `notif-he-validado-${r.id}`,
        tipo: 'validado',
        titulo: `Hora Extra Validada: ${r.colaborador}`,
        mensagem: `Apontamento de ${r.totalHeFormatado} homologado pelo RH.`,
        data: r.data,
        colaborador: r.colaborador,
        duracao: r.totalHeFormatado,
        recordId: r.id,
        prioridade: 'normal'
      });
    });

    return notifs;
  }, [records]);

  // Contagem de não lidas
  const naoLidasCount = useMemo(() => {
    return notificacoes.filter(n => !readIds.has(n.id)).length;
  }, [notificacoes, readIds]);

  const notificacoesExibidas = useMemo(() => {
    if (apenasNaoLidas) {
      return notificacoes.filter(n => !readIds.has(n.id));
    }
    return notificacoes;
  }, [notificacoes, apenasNaoLidas, readIds]);

  const toggleLida = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = new Set(readIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    saveReadIds(next);
  };

  const marcarTodasComoLidas = () => {
    const next = new Set(readIds);
    notificacoes.forEach(n => next.add(n.id));
    saveReadIds(next);
    notify.info({
      title: 'Notificações',
      message: 'Todas as notificações foram marcadas como lidas.'
    });
  };

  const handleItemClick = (recordId: string) => {
    setIsOpen(false);
    onNavigateToTab('registro_he');
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => {
          setIsOpen(!isOpen);
        }}
        className={`relative p-2 rounded-xl transition-all duration-200 cursor-pointer flex items-center justify-center ${
          isOpen
            ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30 ring-2 ring-indigo-400'
            : naoLidasCount > 0
              ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
        }`}
        title="Central de Notificações de Horas Extras"
        aria-label="Central de Notificações de Horas Extras"
      >
        <Bell size={18} className={naoLidasCount > 0 ? 'animate-pulse' : ''} />
        {naoLidasCount > 0 && (
          <span className="absolute -top-1 -right-1 px-1.5 py-0.5 min-w-[18px] h-[18px] rounded-full text-[10px] font-black bg-amber-500 text-white flex items-center justify-center shadow-xs ring-2 ring-white dark:ring-slate-900 animate-in zoom-in duration-200">
            {naoLidasCount > 99 ? '99+' : naoLidasCount}
          </span>
        )}
      </button>

      {/* Popover em Portal / Fixed */}
      {isOpen && (
        <div
          ref={popoverRef}
          style={{
            position: 'fixed',
            top: `${popoverCoords.top}px`,
            right: `${popoverCoords.right}px`,
            zIndex: 9999
          }}
          className="w-[360px] sm:w-[420px] max-w-[calc(100vw-24px)] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        >
          {/* Header */}
          <div className="p-3.5 bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-indigo-100 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400">
                <Bell size={15} />
              </div>
              <div>
                <h4 className="text-xs font-black text-slate-900 dark:text-slate-100 tracking-wide flex items-center gap-2">
                  <span>Notificações de Horas Extras</span>
                  {naoLidasCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-amber-500 text-white">
                      {naoLidasCount} nova(s)
                    </span>
                  )}
                </h4>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {naoLidasCount > 0 && (
                <button
                  type="button"
                  onClick={marcarTodasComoLidas}
                  className="px-2 py-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                  title="Marcar todas como lidas"
                >
                  <CheckCheck size={13} />
                  <span className="hidden sm:inline">Marcar lidas</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                title="Fechar"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Filtro não lidas */}
          <div className="px-3.5 py-2 bg-slate-50/50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-[11px]">
            <span className="text-slate-500 dark:text-slate-400">
              Total de notificações: <strong>{notificacoes.length}</strong>
            </span>
            <button
              type="button"
              onClick={() => setApenasNaoLidas(!apenasNaoLidas)}
              className={`font-semibold cursor-pointer transition-colors ${
                apenasNaoLidas
                  ? 'text-indigo-600 dark:text-indigo-400 underline font-bold'
                  : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              {apenasNaoLidas ? 'Exibir todas' : 'Apenas não lidas'}
            </button>
          </div>

          {/* Lista de Notificações */}
          <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60">
            {notificacoesExibidas.length === 0 ? (
              <div className="p-8 text-center text-slate-400">
                <CheckCircle2 size={32} className="mx-auto mb-2 text-emerald-500/60" />
                <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Nenhuma notificação {apenasNaoLidas ? 'não lida' : 'no momento'}.
                </p>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                  Todos os apontamentos de horas extras estão em dia.
                </p>
              </div>
            ) : (
              notificacoesExibidas.map((item) => {
                const isLida = readIds.has(item.id);
                return (
                  <div
                    key={item.id}
                    onClick={() => handleItemClick(item.recordId)}
                    className={`p-3.5 transition-colors cursor-pointer flex items-start gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                      !isLida ? 'bg-indigo-50/30 dark:bg-indigo-950/20' : ''
                    }`}
                  >
                    <div className={`p-2 rounded-xl shrink-0 mt-0.5 ${
                      item.tipo === 'pendente'
                        ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400'
                        : 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400'
                    }`}>
                      {item.tipo === 'pendente' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <h5 className={`text-xs font-bold truncate ${
                          !isLida ? 'text-slate-900 dark:text-slate-100' : 'text-slate-600 dark:text-slate-400'
                        }`}>
                          {item.titulo}
                        </h5>
                        <button
                          type="button"
                          onClick={(e) => toggleLida(item.id, e)}
                          className={`p-1 rounded-md transition-colors cursor-pointer shrink-0 ${
                            isLida
                              ? 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                              : 'text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-900/50'
                          }`}
                          title={isLida ? 'Marcar como não lida' : 'Marcar como lida'}
                        >
                          <Check size={13} className={isLida ? 'opacity-40' : 'stroke-[3]'} />
                        </button>
                      </div>

                      <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 line-clamp-2">
                        {item.mensagem}
                      </p>

                      <div className="flex items-center gap-2 mt-2 text-[10px] text-slate-400 font-mono">
                        <span className="flex items-center gap-1">
                          <Calendar size={11} />
                          {item.data.includes('-') ? item.data.split('-').reverse().join('/') : item.data}
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1 font-bold text-indigo-600 dark:text-indigo-400">
                          <Clock size={11} />
                          {item.duracao}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="p-2.5 bg-slate-50 dark:bg-slate-950/70 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px]">
            <span className="text-slate-500 dark:text-slate-400">
              Módulo de Horas Extras
            </span>
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onNavigateToTab('registro_he');
              }}
              className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>Ir para Registros</span>
              <ExternalLink size={12} />
            </button>
          </div>
        </div>
      )}
    </>
  );
};
