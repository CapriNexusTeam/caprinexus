// src/components/nc_ac2/tabs/NcAc2ListaMestreTab.tsx
// Aba Unificada da Lista Mestre (Modo Lista 📋 | Modo Kanban 📌) da NCAC 2 Integrada

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  NcAc2Record,
  NcAc2Status,
  NcAc2Severity,
  NcAc2Department,
  NcAc2ListaView,
  NcAc2SubTab,
  NcAc2WorkflowStage,
  NcAc2FiltrosState,
  NCAC2_SETORES_HOMOLOGADOS
} from '../../../types/ncAc2Types';
import { calculateRecordSla } from '../../../services/businessTimeService';
import {
  Search,
  Filter,
  Download,
  Plus,
  GitFork,
  Target,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ShieldCheck,
  ChevronRight,
  ChevronLeft,
  List,
  Columns3,
  Building2,
  User,
  Layers,
  Check,
  X,
  Flame,
  ArrowRight,
  FileText,
  Wrench,
  Sparkles,
  ChevronDown,
  Lock,
  AlertCircle,
  Share2,
  Link2
} from 'lucide-react';
import {
  addNcAc2Log,
  isValidEvidenceUrl,
  formatEvidenceUrl,
  validarEncerramentoNc,
  getExigenciasCriticidade,
  NcAc2FiltroTipoDado,
  getEficaciaEAprovacaoStatus,
  isNcAc2TestRecord,
  isCausaRaizConfirmada,
  calcularProximaEntrega,
  loadStoredNcAc2Setores,
  formatNcAc2DisplayId,
  compareNcAc2Records,
  calcularPendenciasDetalhesNcAc2,
  calcularPendenciasNcAc2,
  NcAc2TableColWidths,
  DEFAULT_NCAC2_COL_WIDTHS,
  loadStoredNcAc2ColWidths,
  saveStoredNcAc2ColWidths,
  fetchNcAc2ColWidthsFromFirestore,
  subscribeNcAc2ColWidths,
  getLocalDateStr,
  isNcAc2RecordOverdue,
  isRecordInEficaciaStage,
  getEficaciaDeadlineInfo,
  normalizeDateToYmd
} from '../../../services/ncAc2Data';
import { isWilianUser } from '../../../context/UIContext';
import { getOrigemBadge } from './NcAc2AnalisesTab';
import { extractDimensionValue } from '../../../services/paretoService';
import { NcStatusGiroflex } from '../components/NcStatusGiroflex';

interface NcAc2ListaMestreTabProps {
  records: NcAc2Record[];
  activeRecordId: string | null;
  onSelectRecord: (id: string, targetTab?: NcAc2SubTab) => void;
  onSaveRecord: (record: NcAc2Record) => void;
  onDeleteRecord: (id: string) => void;
  onOpenNewModal: () => void;
  onNavigateTab: (tab: NcAc2SubTab) => void;
  onOpenDossieModal?: (record: NcAc2Record) => void;
  onOpenTratamento?: (record: NcAc2Record) => void;
  initialView?: NcAc2ListaView;
  initialFilterStatus?: string;
  initialFilterOrigem?: string;
  initialFilterDepto?: string;
  filtrosAtivos?: NcAc2FiltrosState;
  onFiltrosChange?: (novosFiltros: NcAc2FiltrosState) => void;
  kpiNavigationIntent?: Partial<NcAc2FiltrosState> | null;
  onConsumeKpiNavigationIntent?: () => void;
  currentUser?: {
    name?: string;
    email?: string;
    role?: string;
  };
  syncState?: 'idle' | 'syncing' | 'saved_cloud' | 'saved_local' | 'error_cloud' | 'error';
  syncErrorMessage?: string | null;
  onRetrySync?: () => void;
}

// 6 Colunas Oficiais do Kanban
export type KanbanColId = 'ABERTA' | 'INVESTIGACAO' | 'PLANO_ACAO' | 'EXECUCAO' | 'EFICACIA' | 'ENCERRADA';

interface KanbanColumnConfig {
  id: KanbanColId;
  status: NcAc2Status;
  title: string;
  badgeBg: string;
  badgeText: string;
  borderTop: string;
}

export const getKanbanColIdForRecord = (r: NcAc2Record): KanbanColId => {
  const st = (r.status || '').trim().toUpperCase();
  const stage = (r.workflowStage || '').trim().toLowerCase();

  // 6. Encerrada
  if (st === 'ENCERRADA' || stage === 'encerrada' || r.statusGeral === 'Concluído') return 'ENCERRADA';

  // Cancelada
  if (st === 'CANCELADA') return 'ENCERRADA';

  // 5. Aguardando Eficácia
  if (st === 'AGUARDANDO EFICÁCIA' || stage === 'validacao_eficacia' || stage === 'eficacia') return 'EFICACIA';

  // 4. Em Execução
  if (st === 'EM EXECUÇÃO' || stage === 'execucao') return 'EXECUCAO';

  // 3. Plano de Ação
  if (
    st === 'PLANO DE AÇÃO' ||
    st === 'EM PLANO DE AÇÃO' ||
    stage === 'plano_5w2h' ||
    stage === 'plano_acao'
  ) {
    return 'PLANO_ACAO';
  }

  // 2. Em Investigação
  if (
    st === 'EM INVESTIGAÇÃO' ||
    st === 'EM ANÁLISE' ||
    stage === 'analise_causa' ||
    stage === 'investigacao' ||
    (stage === 'tratamento_atribuicao' && r.atribuicaoConfirmada)
  ) {
    return 'INVESTIGACAO';
  }

  // 1. Aberta
  return 'ABERTA';
};

const KANBAN_COLUNAS: KanbanColumnConfig[] = [
  {
    id: 'ABERTA',
    status: 'ABERTA',
    title: '1. Aberta',
    badgeBg: 'bg-amber-100 dark:bg-amber-950/70',
    badgeText: 'text-amber-800 dark:text-amber-300',
    borderTop: 'border-t-amber-500'
  },
  {
    id: 'INVESTIGACAO',
    status: 'EM INVESTIGAÇÃO',
    title: '2. Em Investigação',
    badgeBg: 'bg-blue-100 dark:bg-blue-950/70',
    badgeText: 'text-blue-800 dark:text-blue-300',
    borderTop: 'border-t-blue-500'
  },
  {
    id: 'PLANO_ACAO',
    status: 'PLANO DE AÇÃO',
    title: '3. Plano de Ação',
    badgeBg: 'bg-purple-100 dark:bg-purple-950/70',
    badgeText: 'text-purple-800 dark:text-purple-300',
    borderTop: 'border-t-purple-500'
  },
  {
    id: 'EXECUCAO',
    status: 'EM EXECUÇÃO',
    title: '4. Em Execução',
    badgeBg: 'bg-indigo-100 dark:bg-indigo-950/70',
    badgeText: 'text-indigo-800 dark:text-indigo-300',
    borderTop: 'border-t-indigo-500'
  },
  {
    id: 'EFICACIA',
    status: 'AGUARDANDO EFICÁCIA',
    title: '5. Aguardando Eficácia',
    badgeBg: 'bg-teal-100 dark:bg-teal-950/70',
    badgeText: 'text-teal-800 dark:text-teal-300',
    borderTop: 'border-t-teal-500'
  },
  {
    id: 'ENCERRADA',
    status: 'ENCERRADA',
    title: '6. Encerrada',
    badgeBg: 'bg-emerald-100 dark:bg-emerald-950/70',
    badgeText: 'text-emerald-800 dark:text-emerald-300',
    borderTop: 'border-t-emerald-500'
  }
];

const STATUS_PIPELINE: NcAc2Status[] = [
  'ABERTA',
  'EM ANÁLISE',
  'PLANO DE AÇÃO',
  'EM EXECUÇÃO',
  'AGUARDANDO EFICÁCIA',
  'ENCERRADA'
];

const renderLotesEQuantidadeOrigem = (loteRaw?: string, qtdRaw?: string | number) => {
  if (!loteRaw && !qtdRaw) return null;

  const lotesArr = (loteRaw || '')
    .split(/[,;\n\r]+/)
    .map(s => s.trim())
    .filter(Boolean);

  const qtdTexto = qtdRaw !== undefined && qtdRaw !== null && String(qtdRaw).trim() !== ''
    ? String(qtdRaw).trim()
    : null;

  if (lotesArr.length === 0 && qtdTexto) {
    return (
      <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/40 font-mono text-[9px] font-semibold max-w-full truncate" title={`Quantidade: ${qtdTexto}`}>
        <span>Qtd: {qtdTexto}</span>
      </div>
    );
  }

  if (lotesArr.length === 1) {
    return (
      <div className="flex flex-col items-center gap-0.5 max-w-full">
        <span
          className="inline-block px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700/60 font-mono text-[9px] font-medium max-w-[150px] truncate"
          title={`Lote: ${lotesArr[0]}`}
        >
          Lote: {lotesArr[0]}
        </span>
        {qtdTexto && (
          <span
            className="text-[9px] font-mono font-semibold text-emerald-600 dark:text-emerald-400 truncate max-w-[150px]"
            title={`Quantidade: ${qtdTexto}`}
          >
            ({qtdTexto})
          </span>
        )}
      </div>
    );
  }

  const primeirosLotes = lotesArr.slice(0, 2);
  const restantes = lotesArr.length - 2;

  return (
    <div className="flex flex-col items-center gap-1 max-w-full">
      <div className="flex flex-wrap items-center justify-center gap-1 max-w-full">
        {primeirosLotes.map((loteItem, i) => (
          <span
            key={i}
            className="inline-block px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700/60 font-mono text-[9px] font-medium max-w-[120px] truncate"
            title={`Lote: ${loteItem}`}
          >
            {loteItem}
          </span>
        ))}
        {restantes > 0 && (
          <span
            className="inline-block px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-700 font-mono text-[9px] font-bold cursor-help"
            title={`Todos os lotes (${lotesArr.length}):\n${lotesArr.join('\n')}`}
          >
            +{restantes}
          </span>
        )}
      </div>
      {qtdTexto && (
        <span
          className="text-[9px] font-mono font-semibold text-emerald-600 dark:text-emerald-400 truncate max-w-[150px]"
          title={`Quantidade total: ${qtdTexto} | Lotes: ${lotesArr.join(', ')}`}
        >
          Total: {qtdTexto}
        </span>
      )}
    </div>
  );
};

export const NcAc2ListaMestreTab: React.FC<NcAc2ListaMestreTabProps> = ({
  records,
  activeRecordId,
  onSelectRecord,
  onSaveRecord,
  onDeleteRecord,
  onOpenNewModal,
  onNavigateTab,
  onOpenDossieModal,
  onOpenTratamento,
  initialView = 'LISTA',
  initialFilterStatus = 'TODOS',
  initialFilterOrigem = 'TODAS',
  initialFilterDepto = 'TODOS',
  filtrosAtivos,
  onFiltrosChange,
  kpiNavigationIntent,
  onConsumeKpiNavigationIntent,
  currentUser,
  syncState = 'idle',
  syncErrorMessage,
  onRetrySync
}) => {

  const currentUserName = currentUser?.name || currentUser?.email?.split('@')[0] || 'Gestor da Qualidade';

  // Permissão de Administrador para redimensionamento de colunas e customizações estruturais
  const isAdmin = Boolean(
    currentUser?.role === 'admin' ||
    (currentUser as any)?.role === 'administrador' ||
    (currentUser as any)?.role === 'master' ||
    (currentUser as any)?.isAdmin === true ||
    isWilianUser(currentUser) ||
    isWilianUser(currentUser?.email) ||
    isWilianUser(currentUser?.name)
  );

  // Larguras das colunas estilo Excel com persistência global no Firestore para todos os usuários
  const [colWidths, setColWidths] = useState<NcAc2TableColWidths>(() => loadStoredNcAc2ColWidths());
  const [resizingCol, setResizingCol] = useState<keyof NcAc2TableColWidths | null>(null);
  const colWidthsRef = useRef<NcAc2TableColWidths>(colWidths);

  useEffect(() => {
    colWidthsRef.current = colWidths;
  }, [colWidths]);

  // Sincronização em tempo real das larguras de colunas (Firestore + eventos locais entre abas)
  useEffect(() => {
    fetchNcAc2ColWidthsFromFirestore().then((remoteWidths) => {
      if (remoteWidths) {
        setColWidths(remoteWidths);
      }
    });

    const unsub = subscribeNcAc2ColWidths((newWidths) => {
      setColWidths(newWidths);
    });

    const handleLocalUpdate = (e: any) => {
      if (e?.detail) {
        setColWidths(e.detail);
      }
    };
    window.addEventListener('capri_ncac2_col_widths_updated', handleLocalUpdate);

    return () => {
      unsub();
      window.removeEventListener('capri_ncac2_col_widths_updated', handleLocalUpdate);
    };
  }, []);

  const isCustomWidths = useMemo(() => {
    return Object.keys(DEFAULT_NCAC2_COL_WIDTHS).some(
      (k) => colWidths[k as keyof NcAc2TableColWidths] !== DEFAULT_NCAC2_COL_WIDTHS[k as keyof NcAc2TableColWidths]
    );
  }, [colWidths]);

  const handleStartResize = (colKey: keyof NcAc2TableColWidths, e: React.MouseEvent) => {
    if (!isAdmin) return;
    e.preventDefault();
    e.stopPropagation();

    const startX = e.clientX;
    const startWidth = colWidthsRef.current[colKey];
    setResizingCol(colKey);

    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const minLimits: Record<keyof NcAc2TableColWidths, number> = {
      data: 70,
      idTitulo: 160,
      emitente: 80,
      destino: 80,
      origem: 90,
      gravidade: 70,
      status: 100,
      plano: 70,
      eficacia: 100,
      acoes: 50,
    };

    const maxLimits: Record<keyof NcAc2TableColWidths, number> = {
      data: 240,
      idTitulo: 850,
      emitente: 350,
      destino: 350,
      origem: 380,
      gravidade: 200,
      status: 300,
      plano: 200,
      eficacia: 300,
      acoes: 160,
    };

    let latestWidths = { ...colWidthsRef.current };

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const minW = minLimits[colKey];
      const maxW = maxLimits[colKey];
      const newWidth = Math.max(minW, Math.min(maxW, Math.round(startWidth + deltaX)));

      latestWidths = {
        ...colWidthsRef.current,
        [colKey]: newWidth,
      };
      setColWidths(latestWidths);
    };

    const handleMouseUp = () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      setResizingCol(null);

      // Salva e sincroniza com Firestore para propagar a TODOS os usuários
      saveStoredNcAc2ColWidths(latestWidths, true);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  const handleResetColWidth = (colKey: keyof NcAc2TableColWidths, e: React.MouseEvent) => {
    if (!isAdmin) return;
    e.preventDefault();
    e.stopPropagation();
    const updated = {
      ...colWidths,
      [colKey]: DEFAULT_NCAC2_COL_WIDTHS[colKey],
    };
    setColWidths(updated);
    saveStoredNcAc2ColWidths(updated, true);
  };

  const handleResetAllColWidths = (e?: React.MouseEvent) => {
    if (!isAdmin) return;
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setColWidths(DEFAULT_NCAC2_COL_WIDTHS);
    saveStoredNcAc2ColWidths(DEFAULT_NCAC2_COL_WIDTHS, true);
  };

  const renderResizer = (colKey: keyof NcAc2TableColWidths) => {
    if (!isAdmin) return null;
    const isResizingThis = resizingCol === colKey;

    return (
      <div
        onMouseDown={(e) => handleStartResize(colKey, e)}
        onDoubleClick={(e) => handleResetColWidth(colKey, e)}
        className={`absolute right-0 top-0 bottom-0 w-3 -mr-1.5 cursor-col-resize z-20 flex items-center justify-center hover:bg-emerald-500/30 active:bg-emerald-600 transition-colors group/resizer select-none ${isResizingThis ? 'bg-emerald-500/50' : ''
          }`}
        title="Arrastar para esquerda ou direita para ajustar a largura da coluna (Duplo clique para restaurar padrão)"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`w-[2px] transition-all ${isResizingThis
              ? 'h-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]'
              : 'h-4 rounded bg-slate-600/70 group-hover/resizer:bg-emerald-400 group-hover/resizer:h-6'
            }`}
        />
      </div>
    );
  };

  // Alternador de Visualização: 'LISTA' | 'CARDS' | 'KANBAN' (com persistência em sessionStorage)
  const [viewMode, setViewMode] = useState<NcAc2ListaView>(() => {
    try {
      const saved = sessionStorage.getItem('capri_ncac2_view_mode');
      if (saved && ['LISTA', 'CARDS', 'KANBAN'].includes(saved)) {
        return saved as NcAc2ListaView;
      }
    } catch (_) { }
    return initialView;
  });

  useEffect(() => {
    try {
      sessionStorage.setItem('capri_ncac2_view_mode', viewMode);
    } catch (_) { }
  }, [viewMode]);

  // Menu Popover de Ações únicas desacoplado e protegido contra corte via createPortal
  const [activeAcoesMenu, setActiveAcoesMenu] = useState<{
    record: NcAc2Record;
    rect: DOMRect;
  } | null>(null);

  // Fechamento automático do menu de ações ao rolar a página, redimensionar a janela ou teclar Escape
  useEffect(() => {
    if (!activeAcoesMenu) return;

    const handleClose = () => {
      setActiveAcoesMenu(null);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };

    window.addEventListener('scroll', handleClose, true);
    window.addEventListener('resize', handleClose);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('scroll', handleClose, true);
      window.removeEventListener('resize', handleClose);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeAcoesMenu]);

  // Estados de Filtros com suporte a persistência e consumo de atalhos
  const [searchTerm, setSearchTerm] = useState<string>(() => filtrosAtivos?.searchTerm || '');
  const [statusFilter, setStatusFilter] = useState<string>(() => filtrosAtivos?.statusFilter || initialFilterStatus || 'TODOS');
  const [tipoFilter, setTipoFilter] = useState<'TODOS' | 'NC' | 'OM'>(() => filtrosAtivos?.tipoFilter || 'TODOS');
  const [origemFilter, setOrigemFilter] = useState<string>(() => filtrosAtivos?.origemFilter || initialFilterOrigem || 'TODAS');
  const [deptoFilter, setDeptoFilter] = useState<string>(() => filtrosAtivos?.deptoFilter || initialFilterDepto || 'TODOS');
  const [setorEmitenteFilter, setSetorEmitenteFilter] = useState<string>(() => filtrosAtivos?.setorEmitenteFilter || 'TODOS');
  const [setorDestinoFilter, setSetorDestinoFilter] = useState<string>(() => filtrosAtivos?.setorDestinoFilter || 'TODOS');
  const [gravidadeFilter, setGravidadeFilter] = useState<string>(() => filtrosAtivos?.gravidadeFilter || 'TODAS');
  const [periodoFilter, setPeriodoFilter] = useState<string>(() => filtrosAtivos?.periodoFilter || 'TODOS');
  const [periodoDataInicio, setPeriodoDataInicio] = useState<string>(() => filtrosAtivos?.periodoDataInicio || '');
  const [periodoDataFim, setPeriodoDataFim] = useState<string>(() => filtrosAtivos?.periodoDataFim || '');
  const [slaFilter, setSlaFilter] = useState<string>(() => filtrosAtivos?.slaFilter || 'TODOS');
  const [causaFilter, setCausaFilter] = useState<string | null>(() => filtrosAtivos?.causaFilter || null);

  const [planoFilter, setPlanoFilter] = useState<'todos' | 'em_andamento' | 'atrasadas' | 'proximos' | null>(() => filtrosAtivos?.planoFilter || null);
  const [sortBy, setSortBy] = useState<'data' | 'id'>('data');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');

  // Consumir atalho disparado por KPI da Visão Geral (execução one-shot)
  React.useEffect(() => {
    if (kpiNavigationIntent) {
      if (kpiNavigationIntent.statusFilter !== undefined) setStatusFilter(kpiNavigationIntent.statusFilter);
      if (kpiNavigationIntent.tipoFilter !== undefined) setTipoFilter(kpiNavigationIntent.tipoFilter);
      if (kpiNavigationIntent.origemFilter !== undefined) setOrigemFilter(kpiNavigationIntent.origemFilter);
      if (kpiNavigationIntent.deptoFilter !== undefined) setDeptoFilter(kpiNavigationIntent.deptoFilter);
      if (kpiNavigationIntent.setorEmitenteFilter !== undefined) setSetorEmitenteFilter(kpiNavigationIntent.setorEmitenteFilter);
      if (kpiNavigationIntent.setorDestinoFilter !== undefined) setSetorDestinoFilter(kpiNavigationIntent.setorDestinoFilter);
      if (kpiNavigationIntent.gravidadeFilter !== undefined) setGravidadeFilter(kpiNavigationIntent.gravidadeFilter);
      if (kpiNavigationIntent.periodoFilter !== undefined) setPeriodoFilter(kpiNavigationIntent.periodoFilter);
      if (kpiNavigationIntent.periodoDataInicio !== undefined) setPeriodoDataInicio(kpiNavigationIntent.periodoDataInicio);
      if (kpiNavigationIntent.periodoDataFim !== undefined) setPeriodoDataFim(kpiNavigationIntent.periodoDataFim);
      if (kpiNavigationIntent.searchTerm !== undefined) setSearchTerm(kpiNavigationIntent.searchTerm);
      if (kpiNavigationIntent.causaFilter !== undefined) setCausaFilter(kpiNavigationIntent.causaFilter);

      if (kpiNavigationIntent.planoFilter !== undefined) setPlanoFilter(kpiNavigationIntent.planoFilter);

      if (onConsumeKpiNavigationIntent) {
        onConsumeKpiNavigationIntent();
      }
    }
  }, [kpiNavigationIntent, onConsumeKpiNavigationIntent]);

  // Atualização atômica de filtros com sincronização
  const handleFilterUpdate = (patch: Partial<NcAc2FiltrosState>) => {
    const nextSearch = patch.searchTerm !== undefined ? patch.searchTerm : searchTerm;
    const nextStatus = patch.statusFilter !== undefined ? patch.statusFilter : statusFilter;
    const nextTipo = patch.tipoFilter !== undefined ? patch.tipoFilter : tipoFilter;
    const nextOrigem = patch.origemFilter !== undefined ? patch.origemFilter : origemFilter;
    const nextDepto = patch.deptoFilter !== undefined ? patch.deptoFilter : deptoFilter;
    const nextSetorEmitente = patch.setorEmitenteFilter !== undefined ? patch.setorEmitenteFilter : setorEmitenteFilter;
    const nextSetorDestino = patch.setorDestinoFilter !== undefined ? patch.setorDestinoFilter : setorDestinoFilter;
    const nextGravidade = patch.gravidadeFilter !== undefined ? patch.gravidadeFilter : gravidadeFilter;
    const nextPeriodo = patch.periodoFilter !== undefined ? patch.periodoFilter : periodoFilter;
    const nextPeriodoInicio = patch.periodoDataInicio !== undefined ? patch.periodoDataInicio : periodoDataInicio;
    const nextPeriodoFim = patch.periodoDataFim !== undefined ? patch.periodoDataFim : periodoDataFim;
    const nextSla = patch.slaFilter !== undefined ? patch.slaFilter : slaFilter;
    const nextPlano = patch.planoFilter !== undefined ? patch.planoFilter : planoFilter;
    const nextCausa = patch.causaFilter !== undefined ? patch.causaFilter : causaFilter;

    if (patch.searchTerm !== undefined) setSearchTerm(patch.searchTerm);
    if (patch.statusFilter !== undefined) setStatusFilter(patch.statusFilter);
    if (patch.tipoFilter !== undefined) setTipoFilter(patch.tipoFilter);
    if (patch.origemFilter !== undefined) setOrigemFilter(patch.origemFilter);
    if (patch.deptoFilter !== undefined) setDeptoFilter(patch.deptoFilter);
    if (patch.setorEmitenteFilter !== undefined) setSetorEmitenteFilter(patch.setorEmitenteFilter);
    if (patch.setorDestinoFilter !== undefined) setSetorDestinoFilter(patch.setorDestinoFilter);
    if (patch.gravidadeFilter !== undefined) setGravidadeFilter(patch.gravidadeFilter);
    if (patch.periodoFilter !== undefined) setPeriodoFilter(patch.periodoFilter);
    if (patch.periodoDataInicio !== undefined) setPeriodoDataInicio(patch.periodoDataInicio);
    if (patch.periodoDataFim !== undefined) setPeriodoDataFim(patch.periodoDataFim);
    if (patch.slaFilter !== undefined) setSlaFilter(patch.slaFilter);
    if (patch.planoFilter !== undefined) setPlanoFilter(patch.planoFilter);
    if (patch.causaFilter !== undefined) setCausaFilter(patch.causaFilter);

    if (onFiltrosChange) {
      onFiltrosChange({
        searchTerm: nextSearch,
        statusFilter: nextStatus,
        tipoFilter: nextTipo,
        origemFilter: nextOrigem,
        deptoFilter: nextDepto,
        setorEmitenteFilter: nextSetorEmitente,
        setorDestinoFilter: nextSetorDestino,
        gravidadeFilter: nextGravidade,
        periodoFilter: nextPeriodo,
        periodoDataInicio: nextPeriodoInicio,
        periodoDataFim: nextPeriodoFim,
        slaFilter: nextSla,
        planoFilter: nextPlano,
        causaFilter: nextCausa
      });
    }
  };

  // Limpeza de todos os filtros restaurando a visualização geral
  const handleLimparFiltros = () => {
    const limpos: NcAc2FiltrosState = {
      searchTerm: '',
      statusFilter: 'TODOS',
      tipoFilter: 'TODOS',
      origemFilter: 'TODAS',
      deptoFilter: 'TODOS',
      setorEmitenteFilter: 'TODOS',
      setorDestinoFilter: 'TODOS',
      gravidadeFilter: 'TODAS',
      periodoFilter: 'TODOS',
      periodoDataInicio: '',
      periodoDataFim: '',
      planoFilter: null,
      causaFilter: null
    };
    setSearchTerm('');
    setStatusFilter('TODOS');
    setTipoFilter('TODOS');
    setOrigemFilter('TODAS');
    setDeptoFilter('TODOS');
    setSetorEmitenteFilter('TODOS');
    setSetorDestinoFilter('TODOS');
    setGravidadeFilter('TODAS');
    setPeriodoFilter('TODOS');
    setPeriodoDataInicio('');
    setPeriodoDataFim('');
    setSlaFilter('TODOS');
    setPlanoFilter(null);
    setCausaFilter(null);
    if (onFiltrosChange) onFiltrosChange(limpos);
  };

  // Setores oficiais e disponíveis (cadastro unificado + registros históricos)
  const setoresDisponiveis = useMemo(() => {
    const nomesCadastrados = loadStoredNcAc2Setores().map(s => s.nome.trim()).filter(Boolean);
    const set = new Set<string>(nomesCadastrados);
    records.forEach(r => {
      if (r.setorEmitente) set.add(r.setorEmitente.trim());
      if (r.setorDestino) set.add(r.setorDestino.trim());
      if (r.departamento) set.add(r.departamento.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [records]);

  // Departamentos disponíveis
  const departamentosDisponiveis = useMemo(() => {
    const set = new Set<string>();
    records.forEach(r => {
      if (r.departamento) set.add(r.departamento);
    });
    return Array.from(set).sort();
  }, [records]);

  // Função utilitária central para apuração do status contextual real da NC (Ajuste de Experiência)
  const getStatusReal = (r: NcAc2Record): string => {
    if (r.status === 'ENCERRADA' || r.workflowStage === 'encerrada') return 'ENCERRADA';
    if (r.status === 'CANCELADA') return 'CANCELADA';

    const temCausaRaiz = isCausaRaizConfirmada(r);
    const totalPlanos = r.planos5W2H?.length || 0;

    // Quando a causa raiz estiver homologada e ainda não existir plano 5W2H
    if (temCausaRaiz && totalPlanos === 0) {
      return 'Aguardando Plano de Ação';
    }

    if (r.status) return r.status;

    if (r.workflowStage === 'aberto') return 'ABERTA';
    if (r.workflowStage === 'analise_causa') return 'EM ANÁLISE';
    if (r.workflowStage === 'plano_5w2h') return 'PLANO DE AÇÃO';
    if (r.workflowStage === 'execucao') return 'EM EXECUÇÃO';
    if (r.workflowStage === 'validacao_eficacia') return 'AGUARDANDO EFICÁCIA';
    return 'ENCERRADA';
  };

  const renderEmptyStateContent = () => {
    if (syncState === 'syncing') {
      return (
        <div className="max-w-md mx-auto py-8 text-center space-y-3">
          <div className="w-8 h-8 mx-auto border-3 border-emerald-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            Carregando ocorrências de NC e Melhorias...
          </p>
        </div>
      );
    }



    if (records.length === 0) {
      return (
        <div className="max-w-md mx-auto space-y-2">
          <p className="font-bold text-slate-700 dark:text-slate-200 text-sm">
            Nenhuma ocorrência registrada no momento.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Utilize o botão flutuante <strong className="text-emerald-600 dark:text-emerald-400">+</strong> no canto inferior direito para iniciar uma ocorrência.
          </p>
        </div>
      );
    }

    return (
      <div className="space-y-3">
        <p className="font-semibold text-slate-600 dark:text-slate-300 text-sm">
          Nenhuma ocorrência encontrada para os filtros aplicados.
        </p>
        <div>
          <button
            type="button"
            onClick={handleLimparFiltros}
            className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold transition cursor-pointer"
          >
            Limpar Filtros
          </button>
        </div>
      </div>
    );
  };

  // Determinação de encerramento do registro
  const isRecordClosed = (rec: NcAc2Record): boolean => {
    return rec.status === 'ENCERRADA' || rec.statusGeral === 'Concluído';
  };

  // Roteamento inteligente unificado: Registro ativo abre Tratamento, registro concluído abre Dossiê
  const handleOpenRecordByStatus = (rec: NcAc2Record) => {
    if (isRecordClosed(rec)) {
      if (onOpenDossieModal) {
        onOpenDossieModal(rec);
      } else if (onOpenTratamento) {
        onOpenTratamento(rec);
      } else {
        onSelectRecord(rec.id);
      }
    } else {
      if (onOpenTratamento) {
        onOpenTratamento(rec);
      } else if (onOpenDossieModal) {
        onOpenDossieModal(rec);
      } else {
        onSelectRecord(rec.id);
      }
    }
  };

  // Navegação direta para o Fluxo Operacional de Tratamento (Item 7 da solicitação oficial)
  const handleOpenTratamentoFlow = (rec: NcAc2Record, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (onOpenTratamento) {
      onOpenTratamento(rec);
    } else {
      onSelectRecord(rec.id);
    }
  };

  // Navegação direta para o Dossiê da Ocorrência para visualização, conferência e impressão em PDF (Item 7)
  const handleOpenDossie = (rec: NcAc2Record, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (onOpenDossieModal) {
      onOpenDossieModal(rec);
    } else {
      handleOpenRecordByStatus(rec);
    }
  };

  // Base unificada oficial de registros
  const recordsDaVisao = records;

  // Registros Filtrados
  const filteredRecords = useMemo(() => {
    const hoje = new Date();

    return recordsDaVisao.filter(r => {
      // Busca por texto (Ampla: Registro, Título, Desvio, Emitente, Origem, Parceiro, Lote, Causa Raiz 5 Porquês)
      const term = searchTerm.toLowerCase();
      const matchSearch = !term ||
        r.numRegistro.toLowerCase().includes(term) ||
        (r.titulo || '').toLowerCase().includes(term) ||
        r.descricaoDesvio.toLowerCase().includes(term) ||
        r.emitente.toLowerCase().includes(term) ||
        (r.origem || '').toLowerCase().includes(term) ||
        (r.empresaOrigem || '').toLowerCase().includes(term) ||
        (r.origemEmpresa || '').toLowerCase().includes(term) ||
        (r.lote || '').toLowerCase().includes(term) ||
        (r.cincoPorques?.causaRaizFinal || '').toLowerCase().includes(term) ||
        (r.ishikawa?.cincoPorques?.causaRaizFinal || '').toLowerCase().includes(term) ||
        (r.ishikawa?.causaRaizConclusiva || '').toLowerCase().includes(term);

      // Tipo (NC vs OM - Oportunidade de Melhoria)
      const isOM = r.tipo === 'OM' || (r as any).tipoRegistro === 'OM' || (r.numRegistro && r.numRegistro.trim().toUpperCase().startsWith('OM'));
      const matchTipo = !tipoFilter || tipoFilter === 'TODOS' || (tipoFilter === 'OM' ? isOM : !isOM);

      // Status
      const currentStatus = getStatusReal(r);

      const matchStatus = statusFilter === 'TODOS' ||
        currentStatus === statusFilter ||
        ((statusFilter === 'EM INVESTIGAÇÃO' || statusFilter === 'EM ANÁLISE') && (currentStatus === 'EM INVESTIGAÇÃO' || currentStatus === 'EM ANÁLISE' || currentStatus === 'Aguardando Plano de Ação')) ||
        ((statusFilter === 'PLANO DE AÇÃO' || statusFilter === 'EM PLANO DE AÇÃO') && (currentStatus === 'PLANO DE AÇÃO' || currentStatus === 'EM PLANO DE AÇÃO' || currentStatus === 'Aguardando Plano de Ação'));
      const matchOrigem = !origemFilter || origemFilter === 'TODAS' ||
        (Boolean(r.origem) && r.origem.trim().toLowerCase() === origemFilter.trim().toLowerCase()) ||
        (origemFilter === 'Empresa/Parceiro' && (Boolean(r.empresaOrigem) || Boolean(r.origemEmpresa)));
      const matchDepto = !deptoFilter || deptoFilter === 'TODOS' ||
        r.departamento === deptoFilter ||
        r.setorDestino === deptoFilter ||
        r.setorEmitente === deptoFilter ||
        (Boolean(r.departamento) && r.departamento.trim().toLowerCase() === deptoFilter.trim().toLowerCase()) ||
        (Boolean(r.setorDestino) && r.setorDestino.trim().toLowerCase() === deptoFilter.trim().toLowerCase()) ||
        (Boolean(r.setorEmitente) && r.setorEmitente.trim().toLowerCase() === deptoFilter.trim().toLowerCase());
      const matchGravidade = gravidadeFilter === 'TODAS' || r.gravidade === gravidadeFilter;

      // Período
      let matchPeriodo = true;
      if (periodoFilter === 'PERSONALIZADO') {
        const recYmd =
          normalizeDateToYmd(r.dataAbertura) ||
          normalizeDateToYmd(r.dataOcorrido) ||
          normalizeDateToYmd(r.opened_at) ||
          normalizeDateToYmd(r.criadoEm);
        if (periodoDataInicio || periodoDataFim) {
          if (!recYmd) {
            matchPeriodo = false;
          } else {
            if (periodoDataInicio && recYmd < periodoDataInicio) matchPeriodo = false;
            if (periodoDataFim && recYmd > periodoDataFim) matchPeriodo = false;
          }
        }
      } else if (periodoFilter !== 'TODOS') {
        const recYmd =
          normalizeDateToYmd(r.dataAbertura) ||
          normalizeDateToYmd(r.dataOcorrido) ||
          normalizeDateToYmd(r.opened_at) ||
          normalizeDateToYmd(r.criadoEm);
        if (recYmd) {
          const dataAberturaDate = new Date(`${recYmd}T00:00:00`);
          const diffDias = (hoje.getTime() - dataAberturaDate.getTime()) / (1000 * 60 * 60 * 24);

          if (periodoFilter === '30DIAS') matchPeriodo = diffDias <= 30;
          else if (periodoFilter === '90DIAS') matchPeriodo = diffDias <= 90;
          else if (periodoFilter === 'ANO') matchPeriodo = dataAberturaDate.getFullYear() === hoje.getFullYear();
        } else {
          matchPeriodo = false;
        }
      }

      // Filtro contextual de planos 5W2H
      let matchPlano = true;
      if (planoFilter === 'em_andamento') {
        matchPlano = (r.planos5W2H || []).some(p => p.status === 'Em Andamento');
      } else if (planoFilter === 'atrasadas') {
        const hojeStr = getLocalDateStr();
        matchPlano = isNcAc2RecordOverdue(r, hojeStr);
      } else if (planoFilter === 'proximos') {
        const hojeTime = new Date().getTime();
        matchPlano = (r.planos5W2H || []).some(p => {
          if (p.status !== 'Concluído' && p.whenDeadline) {
            const dTime = new Date(`${p.whenDeadline}T00:00:00`).getTime();
            const diff = Math.round((dTime - hojeTime) / (1000 * 60 * 60 * 24));
            return diff >= 0 && diff <= 5;
          }
          return false;
        });
      }

      // Filtro de SLA (48h Úteis, ou Prazo da Verificação de Eficácia quando em AGUARDANDO EFICÁCIA)
      let matchSla = true;
      if (slaFilter !== 'TODOS') {
        if (isRecordInEficaciaStage(r)) {
          const efInfo = getEficaciaDeadlineInfo(r);
          const efSlaStatus = efInfo.isVencido
            ? 'ATRASADO'
            : efInfo.isProximo
              ? 'PROXIMO_DO_VENCIMENTO'
              : 'DENTRO_DO_PRAZO';
          matchSla = efSlaStatus === slaFilter;
        } else {
          const sla = calculateRecordSla(r);
          matchSla = sla.slaStatus === slaFilter;
        }
      }

      // Filtro por Setor Emitente
      const matchSetorEmitente = !setorEmitenteFilter || setorEmitenteFilter === 'TODOS' ||
        r.setorEmitente === setorEmitenteFilter ||
        (r as any).setor_emitente_id === setorEmitenteFilter ||
        (r as any).setorEmitenteId === setorEmitenteFilter ||
        (Boolean(r.setorEmitente) && r.setorEmitente.trim().toLowerCase() === setorEmitenteFilter.trim().toLowerCase());

      // Filtro por Setor de Destino / Tratamento
      const matchSetorDestino = !setorDestinoFilter || setorDestinoFilter === 'TODOS' ||
        r.setorDestino === setorDestinoFilter ||
        r.departamento === setorDestinoFilter ||
        (r as any).assigned_sector_id === setorDestinoFilter ||
        (r as any).setorDestinoId === setorDestinoFilter ||
        (Boolean(r.setorDestino) && r.setorDestino.trim().toLowerCase() === setorDestinoFilter.trim().toLowerCase()) ||
        (Boolean(r.departamento) && r.departamento.trim().toLowerCase() === setorDestinoFilter.trim().toLowerCase());

      // Filtro por Causa do Pareto
      let matchCausa = true;
      if (causaFilter) {
        const valCausa = extractDimensionValue(r, 'causa_raiz');
        if (causaFilter === 'Causa raiz não definida') {
          matchCausa = valCausa === 'Causa raiz não definida';
        } else {
          matchCausa = valCausa.toLowerCase() === causaFilter.toLowerCase() || valCausa.toLowerCase().includes(causaFilter.toLowerCase());
        }
      }

      return matchSearch && matchTipo && matchStatus && matchOrigem && matchDepto && matchGravidade && matchPeriodo && matchPlano && matchSla && matchSetorEmitente && matchSetorDestino && matchCausa;
    }).sort((a, b) => compareNcAc2Records(a, b, sortBy, sortOrder));
  }, [recordsDaVisao, searchTerm, statusFilter, tipoFilter, origemFilter, deptoFilter, setorEmitenteFilter, setorDestinoFilter, gravidadeFilter, periodoFilter, periodoDataInicio, periodoDataFim, planoFilter, slaFilter, causaFilter, sortBy, sortOrder]);

  // Mover Estágio no Kanban
  const handleMudarStatusKanban = (record: NcAc2Record, targetStatus: NcAc2Status) => {
    const statusAnterior = record.status || 'ABERTA';
    if (statusAnterior === targetStatus) return;

    const currentColId = getKanbanColIdForRecord(record);

    // Bloqueio de Segurança SGQ: Uma NC Encerrada NÃO pode voltar de fase pelo Kanban
    if (currentColId === 'ENCERRADA') {
      alert(`⛔ Bloqueio SGQ:\nA ocorrência ${record.numRegistro} está ENCERRADA e protegida.\nPara retornar uma NC encerrada à execução ou investigação, utilize o procedimento formal de Reabertura com justificativa na tela de tratamento ou detalhamento.`);
      return;
    }

    // Bloqueio inteligente: se tentar mover para AGUARDANDO EFICÁCIA sem ações concluídas
    if (targetStatus === 'AGUARDANDO EFICÁCIA') {
      const totalPlanos = record.planos5W2H?.length || 0;
      const concluidosPlanos = record.planos5W2H?.filter(p => p.status === 'Concluído').length || 0;
      if (totalPlanos === 0) {
        alert(`⛔ Não é possível mover para "Aguardando Eficácia" sem antes cadastrar e concluir as ações do Plano 5W2H.`);
        return;
      }
      if (concluidosPlanos < totalPlanos) {
        alert(`⛔ Não é possível mover para "Aguardando Eficácia": existem ações pendentes (${concluidosPlanos}/${totalPlanos} concluídas).`);
        return;
      }
    }

    // Bloqueio inteligente: se tentar encerrar pelo Kanban, validar critérios de criticidade e integridade
    if (targetStatus === 'ENCERRADA') {
      const validacao = validarEncerramentoNc(record);
      if (!validacao.podeEncerrar) {
        alert(
          `⛔ Encerramento Bloqueado para a ocorrência ${record.numRegistro}:\n\n` +
          validacao.bloqueios.map(b => `• ${b}`).join('\n') +
          `\n\nPróxima Ação recomendada: ${validacao.proximaAcao}`
        );
        return;
      }
    }

    let targetStage: NcAc2WorkflowStage = record.workflowStage || 'aberto';
    if (targetStatus === 'ABERTA') targetStage = 'aberto';
    else if (targetStatus === 'EM INVESTIGAÇÃO' || targetStatus === 'EM ANÁLISE') targetStage = 'investigacao';
    else if (targetStatus === 'PLANO DE AÇÃO' || targetStatus === 'EM PLANO DE AÇÃO') targetStage = 'plano_5w2h';
    else if (targetStatus === 'EM EXECUÇÃO') targetStage = 'execucao';
    else if (targetStatus === 'AGUARDANDO EFICÁCIA') targetStage = 'validacao_eficacia';
    else if (targetStatus === 'ENCERRADA') targetStage = 'encerrada';

    const updatedRecord: NcAc2Record = {
      ...record,
      status: targetStatus,
      workflowStage: targetStage,
      statusGeral: targetStatus === 'ENCERRADA' ? 'Concluído' : 'Em Andamento',
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUserName
    };

    onSaveRecord(updatedRecord);
    addNcAc2Log(
      'Alteração de Status (Kanban)',
      `Status da ${record.numRegistro} alterado de "${statusAnterior}" para "${targetStatus}"`,
      `Movimentação de coluna via painel Kanban da Lista Mestre.`,
      currentUserName,
      record.id
    );
  };

  const handleMoverProximoKanban = (record: NcAc2Record) => {
    const currentColId = getKanbanColIdForRecord(record);
    const currentIndex = KANBAN_COLUNAS.findIndex(c => c.id === currentColId);
    if (currentIndex >= 0 && currentIndex < KANBAN_COLUNAS.length - 1) {
      handleMudarStatusKanban(record, KANBAN_COLUNAS[currentIndex + 1].status);
    }
  };

  const handleMoverAnteriorKanban = (record: NcAc2Record) => {
    const currentColId = getKanbanColIdForRecord(record);
    if (currentColId === 'ENCERRADA') {
      alert(`⛔ Bloqueio SGQ:\nA ocorrência ${record.numRegistro} está ENCERRADA e protegida.\nPara reabrir, utilize a tela de tratamento da ocorrência com a justificativa formal.`);
      return;
    }
    const currentIndex = KANBAN_COLUNAS.findIndex(c => c.id === currentColId);
    if (currentIndex > 0) {
      handleMudarStatusKanban(record, KANBAN_COLUNAS[currentIndex - 1].status);
    }
  };

  // Rótulo da Etapa Atual conforme as 5 Etapas Oficiais Integradas
  const getEtapaLabel = (rec: NcAc2Record): string => {
    const st = rec.status || 'ABERTA';
    if (st === 'ABERTA') return 'Etapa 1 — Ocorrência e Contenção';
    if (st === 'EM ANÁLISE' || st === 'EM INVESTIGAÇÃO') return 'Etapa 2 — Investigação e Causas';
    if (st === 'PLANO DE AÇÃO' || st === 'EM PLANO DE AÇÃO' || st === 'EM EXECUÇÃO') return 'Etapa 3 — Plano de Ação 5W2H';
    if (st === 'AGUARDANDO EFICÁCIA') return 'Etapa 4 — Verificação de Eficácia';
    if (st === 'ENCERRADA') return 'Etapa 5 — Encerramento';
    return 'Etapa 1 — Ocorrência e Contenção';
  };

  const [isMobileFilterSheetOpen, setIsMobileFilterSheetOpen] = useState(false);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (statusFilter !== 'TODOS') count++;
    if (tipoFilter !== 'TODOS') count++;
    if (origemFilter !== 'TODAS') count++;
    if (deptoFilter !== 'TODOS') count++;
    if (setorEmitenteFilter !== 'TODOS') count++;
    if (setorDestinoFilter !== 'TODOS') count++;
    if (gravidadeFilter !== 'TODAS') count++;
    if (periodoFilter !== 'TODOS') count++;
    if (slaFilter !== 'TODOS') count++;
    if (planoFilter !== null) count++;
    return count;
  }, [statusFilter, tipoFilter, origemFilter, deptoFilter, setorEmitenteFilter, setorDestinoFilter, gravidadeFilter, periodoFilter, slaFilter, planoFilter]);

  // Modais Homologados de Confirmação (Eliminação de confirm() e prompt() nativos)
  const [modalDeleteConfirm, setModalDeleteConfirm] = useState<{ isOpen: boolean; record: NcAc2Record | null }>({
    isOpen: false,
    record: null
  });
  const [toastMsg, setToastMsg] = useState<{ text: string; type?: 'ok' | 'erro' } | null>(null);

  const [modalRevisaoConfirm, setModalRevisaoConfirm] = useState<{
    isOpen: boolean;
    record: NcAc2Record | null;
    isRemover: boolean;
    responsavel: string;
    motivo: string;
  }>({
    isOpen: false,
    record: null,
    isRemover: false,
    responsavel: '',
    motivo: ''
  });

  // Copiar link de compartilhamento direto da ocorrência
  const handleCopyShareLink = (record: NcAc2Record) => {
    try {
      const url = `${window.location.origin}${window.location.pathname}#/nc_ac2?ncId=${encodeURIComponent(record.id)}`;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = url;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      alert(`Link de compartilhamento copiado com sucesso!\n\n${url}`);
    } catch {
      alert('Não foi possível copiar o link automaticamente.');
    }
  };

  // Alternar Condição de "Em Revisão" (Item 15)
  const handleToggleRevisao = (record: NcAc2Record) => {
    if (record.emRevisao) {
      setModalRevisaoConfirm({
        isOpen: true,
        record,
        isRemover: true,
        responsavel: '',
        motivo: ''
      });
    } else {
      setModalRevisaoConfirm({
        isOpen: true,
        record,
        isRemover: false,
        responsavel: currentUserName,
        motivo: ''
      });
    }
  };

  const handleConfirmRevisaoAction = () => {
    const { record, isRemover, responsavel, motivo } = modalRevisaoConfirm;
    if (!record) return;

    if (isRemover) {
      const updatedRecord: NcAc2Record = {
        ...record,
        emRevisao: false,
        revisaoData: undefined,
        revisaoMotivo: undefined,
        atualizadoEm: new Date().toISOString(),
        atualizadoPor: currentUserName
      };
      onSaveRecord(updatedRecord);
      addNcAc2Log(
        'Revisão Concluída',
        `Condição de revisão removida da ${record.numRegistro}`,
        `Revisão finalizada pelo usuário ${currentUserName}. Ocorrência permanece em seu status real.`,
        currentUserName,
        record.id
      );
    } else {
      const respFinal = responsavel.trim() || currentUserName;
      const updatedRecord: NcAc2Record = {
        ...record,
        emRevisao: true,
        revisaoResponsavel: respFinal,
        revisaoMotivo: motivo.trim() || undefined,
        revisaoData: new Date().toISOString(),
        atualizadoEm: new Date().toISOString(),
        atualizadoPor: currentUserName
      };
      onSaveRecord(updatedRecord);
      addNcAc2Log(
        'Envio para Revisão',
        `Ocorrência ${record.numRegistro} marcada como Em Revisão`,
        `Responsável: ${respFinal}. Motivo: ${motivo.trim() || 'Nenhum'}. Preservado status original (${record.status || 'ABERTA'}).`,
        currentUserName,
        record.id
      );
    }

    setModalRevisaoConfirm({ isOpen: false, record: null, isRemover: false, responsavel: '', motivo: '' });
  };

  const handleDeleteWithConfirmation = (rec: NcAc2Record) => {
    setModalDeleteConfirm({ isOpen: true, record: rec });
  };

  const handleConfirmDeleteEfetivo = () => {
    const rec = modalDeleteConfirm.record;
    if (!rec) return;

    onDeleteRecord(rec.id);
    addNcAc2Log(
      'Exclusão de NC',
      `Ocorrência ${rec.numRegistro} excluída definitivamente do sistema`,
      `Título: "${rec.titulo}". Setor: ${rec.departamento}. Exclusão confirmada.`,
      currentUserName,
      rec.id
    );

    setModalDeleteConfirm({ isOpen: false, record: null });
    setToastMsg({ text: 'Ocorrência excluída com sucesso!', type: 'ok' });
    setTimeout(() => setToastMsg(null), 3500);
  };

  const contagemEmAberto = useMemo(() => {
    const abertas = records.filter(r => r.status !== 'ENCERRADA' && r.status !== 'CANCELADA' && r.workflowStage !== 'encerrada');
    const ncs = abertas.filter(r => r.tipo !== 'OM').length;
    const oms = abertas.filter(r => r.tipo === 'OM').length;
    return { total: abertas.length, ncs, oms };
  }, [records]);

  return (
    <div className="space-y-6">

      {/* BARRA UNIFICADA DE FILTROS E CONTROLE DE VISUALIZAÇÃO */}
      <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3 text-xs">

        {/* Linha 1: Pesquisa Principal + Filtro de Tipo (NC/OM) + Alternador de Visualização (LISTA / CARDS / KANBAN) */}
        <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">

          {/* Campo de Busca Amplo e Flexível */}
          <div className="relative flex-1 min-w-[220px] max-w-xl">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              name="nc_ac_search_filter"
              id="nc_ac_search_filter"
              autoComplete="off"
              data-lpignore="true"
              data-1p-ignore="true"
              placeholder="Pesquisar registro, desvio, título..."
              value={searchTerm}
              onChange={(e) => handleFilterUpdate({ searchTerm: e.target.value })}
              className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 text-xs text-slate-900 dark:text-white transition-all placeholder:text-slate-400"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => handleFilterUpdate({ searchTerm: '' })}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                title="Limpar pesquisa"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0 ml-auto">
            {/* Indicador de Ocorrências em Aberto */}
            <div
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-300 font-bold text-xs shadow-xs"
              title={`${contagemEmAberto.total} ocorrência(s) em aberto no total: ${contagemEmAberto.ncs} Não Conformidade(s) e ${contagemEmAberto.oms} Oportunidade(s) de Melhoria`}
            >
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse shrink-0"></span>
              <span>{contagemEmAberto.total} em aberto</span>
              <span className="text-[10px] text-amber-700/80 dark:text-amber-300/80 font-normal">
                ({contagemEmAberto.ncs} NC • {contagemEmAberto.oms} OM)
              </span>
            </div>

            {/* Dropdown de Tipo (NC vs OM) com destaque na linha superior */}
            <select
              value={tipoFilter}
              onChange={(e) => handleFilterUpdate({ tipoFilter: e.target.value as any })}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold outline-none cursor-pointer text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all"
            >
              <option value="TODOS">Todos os Tipos (NC e OM)</option>
              <option value="NC">Não Conformidade (NC)</option>
              <option value="OM">Oportunidade de Melhoria (OM)</option>
            </select>

            {/* Alternador de Visualização: LISTA | CARDS | KANBAN */}
            <div className="flex items-center space-x-1 p-1 bg-slate-100 dark:bg-slate-800/90 rounded-xl border border-slate-200 dark:border-slate-700 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode('LISTA')}
                className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${viewMode === 'LISTA'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>LISTA</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode('CARDS')}
                className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${viewMode === 'CARDS'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>CARDS</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode('KANBAN')}
                className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${viewMode === 'KANBAN'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
              >
                <Columns3 className="w-3.5 h-3.5" />
                <span>KANBAN</span>
              </button>
            </div>
          </div>
        </div>

        {/* Linha 2 Mobile: Chips Rápidos + Botão de Filtros */}
        <div className="flex md:hidden items-center gap-1.5 overflow-x-auto py-1 overscroll-contain no-scrollbar border-t border-slate-100 dark:border-slate-800/80">
          <button
            type="button"
            onClick={() => handleFilterUpdate({ statusFilter: 'TODOS', slaFilter: 'TODOS' })}
            className={`px-3 py-1.5 rounded-full text-xs font-bold shrink-0 transition cursor-pointer ${statusFilter === 'TODOS' && slaFilter === 'TODOS'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
          >
            Todos ({records.length})
          </button>
          <button
            type="button"
            onClick={() => handleFilterUpdate({ statusFilter: 'ABERTA', slaFilter: 'TODOS' })}
            className={`px-3 py-1.5 rounded-full text-xs font-bold shrink-0 transition cursor-pointer ${statusFilter === 'ABERTA'
                ? 'bg-amber-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
          >
            Abertos
          </button>
          <button
            type="button"
            onClick={() => handleFilterUpdate({ slaFilter: 'ATRASADO', statusFilter: 'TODOS' })}
            className={`px-3 py-1.5 rounded-full text-xs font-bold shrink-0 transition cursor-pointer ${slaFilter === 'ATRASADO'
                ? 'bg-rose-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
          >
            Atrasados
          </button>
          <button
            type="button"
            onClick={() => handleFilterUpdate({ statusFilter: 'ENCERRADA', slaFilter: 'TODOS' })}
            className={`px-3 py-1.5 rounded-full text-xs font-bold shrink-0 transition cursor-pointer ${statusFilter === 'ENCERRADA'
                ? 'bg-teal-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
          >
            Concluídos
          </button>
          <button
            type="button"
            onClick={() => setIsMobileFilterSheetOpen(true)}
            className="ml-auto px-3 py-1.5 rounded-full text-xs font-bold shrink-0 bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <Filter size={12} />
            <span>Filtros{activeFiltersCount > 0 ? ` (${activeFiltersCount})` : ''}</span>
          </button>
        </div>

        {/* Linha 2 Desktop: Filtros Analíticos Secundários (Status, Setor, Origem, Gravidade, Período) + Pills e Limpar */}
        <div className="hidden md:flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
          <div className="inline-flex items-center gap-1.5 text-slate-400 font-semibold text-[11px] mr-1 shrink-0">
            <Filter className="w-3.5 h-3.5" />
            <span>Filtros:</span>
          </div>

          {/* Status */}
          <select
            value={statusFilter}
            onChange={(e) => handleFilterUpdate({ statusFilter: e.target.value })}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium outline-none cursor-pointer text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
          >
            <option value="TODOS">Todos os Status</option>
            <option value="ABERTA">Aberta</option>
            <option value="EM INVESTIGAÇÃO">Em Investigação</option>
            <option value="Aguardando Plano de Ação">Aguardando Plano de Ação</option>
            <option value="PLANO DE AÇÃO">Plano de Ação</option>
            <option value="EM EXECUÇÃO">Em Execução</option>
            <option value="AGUARDANDO EFICÁCIA">Aguardando Eficácia</option>
            <option value="ENCERRADA">Encerrada</option>
          </select>

          {/* Setor Emitente */}
          <select
            value={setorEmitenteFilter}
            onChange={(e) => handleFilterUpdate({ setorEmitenteFilter: e.target.value })}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium outline-none cursor-pointer text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
            title="Filtrar por Setor Emitente"
          >
            <option value="TODOS">TODOS OS SETORES EMITENTES</option>
            {setoresDisponiveis.map(setor => (
              <option key={`emitente-${setor}`} value={setor}>{setor}</option>
            ))}
          </select>

          {/* Setor de Destino */}
          <select
            value={setorDestinoFilter}
            onChange={(e) => handleFilterUpdate({ setorDestinoFilter: e.target.value })}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium outline-none cursor-pointer text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
            title="Filtrar por Setor de Destino"
          >
            <option value="TODOS">TODOS OS SETORES DE DESTINO</option>
            {setoresDisponiveis.map(setor => (
              <option key={`destino-${setor}`} value={setor}>{setor}</option>
            ))}
          </select>

          {/* Origem */}
          <select
            value={origemFilter}
            onChange={(e) => handleFilterUpdate({ origemFilter: e.target.value })}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium outline-none cursor-pointer text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
          >
            <option value="TODAS">Todas as Origens (10)</option>
            <option value="Interno">Interno</option>
            <option value="Cliente">Cliente</option>
            <option value="Fornecedor">Fornecedor</option>
            <option value="Auditoria">Auditoria</option>
            <option value="Processo de produção">Processo de produção</option>
            <option value="Reclamação">Reclamação</option>
            <option value="Devolução">Devolução</option>
            <option value="Matéria-prima">Matéria-prima</option>
            <option value="Insumo">Insumo</option>
            <option value="Empresa/Parceiro">Empresa/Parceiro</option>
          </select>

          {/* Gravidade */}
          <select
            value={gravidadeFilter}
            onChange={(e) => handleFilterUpdate({ gravidadeFilter: e.target.value })}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium outline-none cursor-pointer text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
          >
            <option value="TODAS">Todas as Gravidades</option>
            <option value="Baixa">Baixa</option>
            <option value="Média">Média</option>
            <option value="Alta">Alta</option>
            <option value="Crítica">Crítica</option>
          </select>

          {/* Período */}
          <select
            value={periodoFilter}
            onChange={(e) => handleFilterUpdate({ periodoFilter: e.target.value })}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium outline-none cursor-pointer text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
          >
            <option value="TODOS">Todo o Período</option>
            <option value="30DIAS">Últimos 30 dias</option>
            <option value="90DIAS">Últimos 90 dias</option>
            <option value="ANO">Este ano</option>
            <option value="PERSONALIZADO">Período personalizado</option>
          </select>

          {periodoFilter === 'PERSONALIZADO' && (
            <div className="inline-flex items-center gap-1.5 flex-wrap px-2 py-1 rounded-xl border border-emerald-500/40 bg-emerald-50/40 dark:bg-emerald-950/20 text-xs">
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">De</label>
              <input
                type="date"
                aria-label="Data inicial do período"
                value={periodoDataInicio}
                onChange={(e) => handleFilterUpdate({ periodoDataInicio: e.target.value })}
                className="px-1.5 py-0.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 outline-none"
              />
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Até</label>
              <input
                type="date"
                aria-label="Data final do período"
                value={periodoDataFim}
                onChange={(e) => handleFilterUpdate({ periodoDataFim: e.target.value })}
                className="px-1.5 py-0.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 outline-none"
              />
              <button
                type="button"
                onClick={() => handleFilterUpdate({ periodoFilter: 'TODOS', periodoDataInicio: '', periodoDataFim: '' })}
                className="px-1.5 py-0.5 rounded-lg text-[11px] font-bold text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                title="Limpar datas e voltar para Todo o Período"
              >
                Limpar
              </button>
            </div>
          )}

          {/* Status do SLA (48h Úteis) */}
          <select
            value={slaFilter}
            onChange={(e) => handleFilterUpdate({ slaFilter: e.target.value })}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium outline-none cursor-pointer text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
          >
            <option value="TODOS">Todos os Prazos (SLA)</option>
            <option value="DENTRO_DO_PRAZO">Dentro do Prazo</option>
            <option value="PROXIMO_DO_VENCIMENTO">Próximo do Vencimento</option>
            <option value="ATRASADO">Atrasado</option>
            <option value="CONCLUIDO_NO_PRAZO">Concluído no Prazo</option>
            <option value="CONCLUIDO_COM_ATRASO">Concluído com Atraso</option>
          </select>

          {/* Pill de filtro de planos se ativo */}
          {planoFilter && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold bg-indigo-100 text-indigo-800 dark:bg-indigo-950/80 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
              <span>
                {planoFilter === 'atrasadas' && 'Ações 5W2H Atrasadas'}
                {planoFilter === 'em_andamento' && 'Planos 5W2H Ativos'}
                {planoFilter === 'proximos' && 'Prazos Próximos (<= 5 dias)'}
              </span>
              <button
                type="button"
                onClick={() => handleFilterUpdate({ planoFilter: null })}
                className="hover:text-indigo-950 dark:hover:text-white cursor-pointer"
                title="Remover filtro de planos"
              >
                <X size={12} />
              </button>
            </div>
          )}

          {/* Tag de Causa Raiz / Pareto */}
          {causaFilter && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-300/80">
              <span className="text-[10px] uppercase font-bold text-emerald-600 dark:text-emerald-400">Causa:</span>
              <span className="truncate max-w-[200px]" title={causaFilter}>{causaFilter}</span>
              <button
                type="button"
                onClick={() => handleFilterUpdate({ causaFilter: null })}
                className="hover:text-emerald-950 dark:hover:text-white cursor-pointer"
                title="Remover filtro de causa"
              >
                <X size={12} />
              </button>
            </div>
          )}

          {/* Botão Limpar Filtros quando houver qualquer filtro diferente do padrão */}
          {(searchTerm || statusFilter !== 'TODOS' || tipoFilter !== 'TODOS' || origemFilter !== 'TODAS' || deptoFilter !== 'TODOS' || setorEmitenteFilter !== 'TODOS' || setorDestinoFilter !== 'TODOS' || gravidadeFilter !== 'TODAS' || periodoFilter !== 'TODOS' || slaFilter !== 'TODOS' || planoFilter !== null || Boolean(causaFilter)) && (
            <button
              type="button"
              onClick={handleLimparFiltros}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition cursor-pointer ml-auto"
              title="Limpar todos os filtros"
            >
              <X className="w-3.5 h-3.5" />
              <span>Limpar Filtros</span>
            </button>
          )}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* 1. MODO: LISTA MESTRE                                                 */}
      {/* ===================================================================== */}
      {viewMode === 'LISTA' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden animate-fadeIn">

          {/* Tabela Desktop com dimensionamento robusto, altura mínima e rolagem contida */}
          <div className="hidden md:block overflow-x-auto max-h-[680px] overflow-y-auto overscroll-contain">
            <table className="w-full text-left text-xs border-collapse" style={{ minWidth: '100%', width: 'max-content' }}>
              <thead className="sticky top-0 z-10 bg-slate-950 text-white shadow-xs">
                <tr className="border-b border-slate-800 text-slate-200 font-bold uppercase text-[10px] tracking-wider divide-x divide-slate-800">
                  <th
                    className="relative py-3 px-2 text-center cursor-pointer select-none hover:bg-slate-900 transition-colors group"
                    style={{ width: `${colWidths.data}px`, minWidth: `${colWidths.data}px`, maxWidth: `${colWidths.data}px` }}
                    onClick={() => {
                      if (sortBy === 'data') {
                        setSortOrder(prev => prev === 'desc' ? 'asc' : 'desc');
                      } else {
                        setSortBy('data');
                        setSortOrder('desc');
                      }
                    }}
                    title={
                      sortBy === 'data'
                        ? `Clique para ordenar por data: atualmente ${sortOrder === 'desc' ? 'mais recente primeiro' : 'mais antiga primeiro'}`
                        : 'Clique para ordenar por data (mais recente primeiro)'
                    }
                  >
                    <div className="inline-flex items-center gap-1.5 justify-center">
                      <span>Data</span>
                      {sortBy === 'data' ? (
                        <span className="text-amber-400 group-hover:text-amber-300 font-mono font-black text-xs" aria-hidden="true">
                          {sortOrder === 'desc' ? '▼' : '▲'}
                        </span>
                      ) : (
                        <span className="text-slate-500 group-hover:text-slate-300 font-mono text-[10px]" aria-hidden="true">
                          ↕
                        </span>
                      )}
                    </div>
                    {renderResizer('data')}
                  </th>
                  <th
                    className="relative py-3 px-3 text-center cursor-pointer select-none hover:bg-slate-900 transition-colors group"
                    style={{ width: `${colWidths.idTitulo}px`, minWidth: `${colWidths.idTitulo}px`, maxWidth: `${colWidths.idTitulo}px` }}
                    onClick={() => {
                      if (sortBy === 'id') {
                        setSortOrder(prev => prev === 'desc' ? 'asc' : 'desc');
                      } else {
                        setSortBy('id');
                        setSortOrder('desc');
                      }
                    }}
                    title={
                      sortBy === 'id'
                        ? `Clique para ordenar numericamente por ID: atualmente ${sortOrder === 'desc' ? 'maior para menor' : 'menor para maior'}`
                        : 'Clique para ordenar numericamente por ID (maior para menor)'
                    }
                  >
                    <div className="inline-flex items-center justify-center gap-1.5">
                      <span>ID / Título</span>
                      {sortBy === 'id' ? (
                        <span className="text-amber-400 group-hover:text-amber-300 font-mono font-black text-xs" aria-hidden="true">
                          {sortOrder === 'desc' ? '▼' : '▲'}
                        </span>
                      ) : (
                        <span className="text-slate-500 group-hover:text-slate-300 font-mono text-[10px]" aria-hidden="true">
                          ↕
                        </span>
                      )}
                    </div>
                    {renderResizer('idTitulo')}
                  </th>
                  <th
                    className="relative py-3 px-2 text-center"
                    style={{ width: `${colWidths.emitente}px`, minWidth: `${colWidths.emitente}px`, maxWidth: `${colWidths.emitente}px` }}
                  >
                    Emitente
                    {renderResizer('emitente')}
                  </th>
                  <th
                    className="relative py-3 px-2.5 text-center"
                    style={{ width: `${colWidths.destino}px`, minWidth: `${colWidths.destino}px`, maxWidth: `${colWidths.destino}px` }}
                  >
                    Destino
                    {renderResizer('destino')}
                  </th>
                  <th
                    className="relative py-3 px-2.5 text-center"
                    style={{ width: `${colWidths.origem}px`, minWidth: `${colWidths.origem}px`, maxWidth: `${colWidths.origem}px` }}
                  >
                    Origem
                    {renderResizer('origem')}
                  </th>
                  <th
                    className="relative py-3 px-2 text-center"
                    style={{ width: `${colWidths.gravidade}px`, minWidth: `${colWidths.gravidade}px`, maxWidth: `${colWidths.gravidade}px` }}
                  >
                    Gravidade
                    {renderResizer('gravidade')}
                  </th>
                  <th
                    className="relative py-3 px-2 text-center"
                    style={{ width: `${colWidths.status}px`, minWidth: `${colWidths.status}px`, maxWidth: `${colWidths.status}px` }}
                  >
                    Status
                    {renderResizer('status')}
                  </th>
                  <th
                    className="relative py-3 px-2 text-center"
                    style={{ width: `${colWidths.plano}px`, minWidth: `${colWidths.plano}px`, maxWidth: `${colWidths.plano}px` }}
                  >
                    Plano
                    {renderResizer('plano')}
                  </th>
                  <th
                    className="relative py-3 px-2 text-center"
                    style={{ width: `${colWidths.eficacia}px`, minWidth: `${colWidths.eficacia}px`, maxWidth: `${colWidths.eficacia}px` }}
                  >
                    Eficácia
                    {renderResizer('eficacia')}
                  </th>
                  <th
                    className="relative py-3 px-2 text-center"
                    style={{ width: `${colWidths.acoes}px`, minWidth: `${colWidths.acoes}px`, maxWidth: `${colWidths.acoes}px` }}
                  >
                    <div className="inline-flex items-center justify-center gap-1">
                      <span>Ações</span>
                      {isAdmin && isCustomWidths && (
                        <button
                          type="button"
                          onClick={handleResetAllColWidths}
                          className="text-[9px] text-amber-400 hover:text-amber-200 underline font-normal transition-colors"
                          title="Restaurar larguras padrão de todas as colunas para todos os usuários"
                        >
                          ↺
                        </button>
                      )}
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-12 px-4 text-center">
                      {renderEmptyStateContent()}
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map(rec => {
                    const totalPlanos = rec.planos5W2H?.length || 0;
                    const concluidosPlanos = rec.planos5W2H?.filter(p => p.status === 'Concluído').length || 0;
                    const isSelected = activeRecordId === rec.id;
                    const isConcluido = rec.status === 'ENCERRADA' || rec.statusGeral === 'Concluído';
                    const slaRec = calculateRecordSla(rec);

                    return (
                      <tr
                        key={rec.id}
                        className={`transition-colors divide-x divide-slate-200 dark:divide-slate-800 ${isConcluido
                            ? 'bg-emerald-950/20 dark:bg-emerald-950/30 border-l-4 border-l-emerald-500 hover:bg-emerald-950/30 dark:hover:bg-emerald-950/40'
                            : isSelected
                              ? 'bg-emerald-50/30 dark:bg-emerald-950/20 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                          }`}
                      >
                        <td
                          className="py-3 px-2 text-center text-slate-700 dark:text-slate-300 whitespace-nowrap font-mono text-[11px]"
                          style={{ width: `${colWidths.data}px`, minWidth: `${colWidths.data}px`, maxWidth: `${colWidths.data}px` }}
                        >
                          {(() => {
                            const ymd = normalizeDateToYmd(rec.dataAbertura) || normalizeDateToYmd(rec.dataOcorrido) || normalizeDateToYmd(rec.criadoEm);
                            return ymd ? ymd.split('-').reverse().join('/') : '-';
                          })()}
                        </td>

                        {/* 2. ID / TÍTULO (Linha 1 = ID + Pendências; Linha 2 = Título -> Dossiê) */}
                        <td
                          className="py-3 px-3 text-left"
                          style={{ width: `${colWidths.idTitulo}px`, minWidth: `${colWidths.idTitulo}px`, maxWidth: `${colWidths.idTitulo}px` }}
                        >
                          {(() => {
                            const pendencias = calcularPendenciasDetalhesNcAc2(rec);
                            const totalPendencias = pendencias.total;
                            const isOmRec = rec.tipo === 'OM' || rec.tipoRegistro === 'OM';
                            const foiAlteradaDeNc = isOmRec && rec.tipoOriginal === 'NC';
                            const displayId = formatNcAc2DisplayId(rec.numRegistro, isOmRec ? 'OM' : rec.tipo);

                            return (
                              <div className="flex flex-col space-y-1.5">
                                {/* LINHA 1: ID clicável (Fluxo Operacional) + Badge de Pendências */}
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  {/* Botão de ID -> Abre FLUXO OPERACIONAL DE TRATAMENTO */}
                                  <button
                                    type="button"
                                    onClick={(e) => handleOpenTratamentoFlow(rec, e)}
                                    className={`font-mono font-bold hover:underline cursor-pointer text-center px-1.5 py-0.5 rounded border text-[11px] whitespace-nowrap transition-transform active:scale-95 ${foiAlteradaDeNc
                                        ? 'text-indigo-700 dark:text-indigo-300 bg-indigo-500/15 border-indigo-500/40 hover:bg-indigo-500/25'
                                        : isOmRec
                                          ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 border-emerald-500/40 hover:bg-emerald-500/25'
                                          : 'text-amber-700 dark:text-amber-300 bg-amber-500/15 border-amber-500/40 hover:bg-amber-500/25'
                                      }`}
                                    title="Abrir Fluxo Operacional de Tratamento"
                                  >
                                    {displayId}
                                  </button>

                                  {foiAlteradaDeNc && (
                                    <span
                                      className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30 whitespace-nowrap"
                                      title={`Originalmente ${formatNcAc2DisplayId(rec.numRegistro, 'NC')}`}
                                    >
                                      Alterada de NC
                                    </span>
                                  )}

                                  {/* Badge / Indicador de Pendências Reais */}
                                  <span
                                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold border ${totalPendencias === 0
                                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-300/40'
                                        : totalPendencias <= 2
                                          ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-300/40'
                                          : 'bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border-rose-300/40 font-bold'
                                      }`}
                                    title={totalPendencias > 0 ? `Pendências ativas: ${pendencias.detalhes.join('; ')}` : 'Nenhuma pendência ativa no fluxo'}
                                  >
                                    {totalPendencias === 1 ? '1 pendência' : `${totalPendencias} pendências`}
                                  </span>
                                </div>

                                {/* LINHA 2: Título clicável -> Abre DOSSIÊ DA OCORRÊNCIA */}
                                <button
                                  type="button"
                                  onClick={(e) => handleOpenDossie(rec, e)}
                                  className="text-left font-semibold text-slate-900 dark:text-white line-clamp-2 leading-snug hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer group"
                                  title="Clique no Título para abrir o Dossiê (Visualização, Revisão e Impressão em PDF)"
                                >
                                  <span className="group-hover:underline">
                                    {rec.titulo || rec.descricaoDesvio}
                                  </span>
                                </button>
                              </div>
                            );
                          })()}
                        </td>

                        {/* 3. Emitente */}
                        <td
                          className="py-3 px-2 text-center text-slate-700 dark:text-slate-300"
                          style={{ width: `${colWidths.emitente}px`, minWidth: `${colWidths.emitente}px`, maxWidth: `${colWidths.emitente}px` }}
                        >
                          <div className="font-semibold text-xs text-slate-800 dark:text-slate-200 truncate" title={rec.setorEmitente || 'Não informado'}>
                            {rec.setorEmitente || '-'}
                          </div>
                          {rec.emitente && (
                            <div className="text-[10px] text-slate-400 font-normal truncate" title={`Aberto por: ${rec.emitente}`}>
                              {rec.emitente}
                            </div>
                          )}
                        </td>

                        {/* 4. Destino */}
                        <td
                          className="py-3 px-2.5 text-center text-slate-700 dark:text-slate-300 font-medium"
                          style={{ width: `${colWidths.destino}px`, minWidth: `${colWidths.destino}px`, maxWidth: `${colWidths.destino}px` }}
                        >
                          <div className="font-semibold text-xs text-slate-800 dark:text-slate-200 truncate" title={rec.setorDestino || rec.departamento || 'Não informado'}>
                            {rec.setorDestino || rec.departamento || '-'}
                          </div>
                        </td>

                        {/* 5. Origem */}
                        <td
                          className="py-3 px-2.5 text-center overflow-hidden"
                          style={{ width: `${colWidths.origem}px`, minWidth: `${colWidths.origem}px`, maxWidth: `${colWidths.origem}px` }}
                        >
                          {(() => {
                            const ob = getOrigemBadge(rec.origem);
                            const emp = rec.empresaOrigem || rec.origemEmpresa;
                            return (
                              <div className="flex flex-col items-center justify-center gap-1 max-w-full">
                                <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold border whitespace-nowrap ${ob.bgColor} ${ob.textColor} ${ob.borderColor}`} title={ob.desc}>
                                  {ob.label}
                                </span>
                                {emp && (
                                  <div className="text-[10px] text-slate-700 dark:text-slate-200 font-semibold truncate max-w-[140px] mx-auto" title={emp}>
                                    {emp}
                                  </div>
                                )}
                                {renderLotesEQuantidadeOrigem(rec.lote, rec.quantidade)}
                              </div>
                            );
                          })()}
                        </td>

                        {/* 6. Gravidade */}
                        <td
                          className="py-3 px-2 text-center whitespace-nowrap"
                          style={{ width: `${colWidths.gravidade}px`, minWidth: `${colWidths.gravidade}px`, maxWidth: `${colWidths.gravidade}px` }}
                        >
                          <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${rec.gravidade === 'Crítica' ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300' :
                              rec.gravidade === 'Alta' ? 'bg-orange-100 text-orange-800 dark:bg-orange-950/70 dark:text-orange-300' :
                                rec.gravidade === 'Média' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300' :
                                  'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                            }`}>
                            {rec.gravidade}
                          </span>
                        </td>

                        {/* 7. Status */}
                        <td
                          className="py-3 px-2 text-center whitespace-nowrap"
                          style={{ width: `${colWidths.status}px`, minWidth: `${colWidths.status}px`, maxWidth: `${colWidths.status}px` }}
                        >
                          {(() => {
                            const stReal = getStatusReal(rec);
                            return (
                              <div>
                                <div className="inline-flex flex-col items-center gap-1">
                                  <NcStatusGiroflex record={rec} beaconOnly />
                                  <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${stReal === 'Aguardando Plano de Ação' ? 'bg-purple-100 text-purple-900 dark:bg-purple-950/80 dark:text-purple-200 border border-purple-300 dark:border-purple-700 font-extrabold animate-pulse' :
                                      stReal === 'ABERTA' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300' :
                                        stReal === 'EM INVESTIGAÇÃO' || stReal === 'EM ANÁLISE' ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300' :
                                          stReal === 'PLANO DE AÇÃO' || stReal === 'EM PLANO DE AÇÃO' ? 'bg-purple-100 text-purple-800 dark:bg-purple-950/70 dark:text-purple-300' :
                                            stReal === 'EM EXECUÇÃO' ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300' :
                                              stReal === 'AGUARDANDO EFICÁCIA' ? 'bg-teal-100 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300' :
                                                'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                                    }`}>
                                    {stReal}
                                  </span>
                                </div>
                                <div className="mt-1 flex items-center justify-center">
                                  {isConcluido ? (
                                    <span className={`inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded ${slaRec.slaStatus === 'CONCLUIDO_NO_PRAZO'
                                        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                                        : 'bg-red-500/10 text-red-700 dark:text-red-300 border border-red-500/30'
                                      }`}>
                                      <Clock className="w-2.5 h-2.5" />
                                      {slaRec.slaStatus === 'CONCLUIDO_NO_PRAZO' ? 'SLA: No Prazo' : `SLA: ${slaRec.formattedDelay}`}
                                    </span>
                                  ) : isRecordInEficaciaStage(rec) ? (() => {
                                    const efInfo = getEficaciaDeadlineInfo(rec);
                                    return (
                                      <div className="flex flex-col items-center gap-0.5">
                                        <span className={`inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded ${efInfo.isVencido
                                            ? 'bg-red-500/10 text-red-700 dark:text-red-300 border border-red-500/30 animate-pulse'
                                            : efInfo.isProximo
                                              ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30 animate-pulse'
                                              : 'bg-teal-500/10 text-teal-700 dark:text-teal-300 border border-teal-500/30'
                                          }`}>
                                          <Clock className="w-2.5 h-2.5" />
                                          {efInfo.isVencido
                                            ? `Eficácia vencida (${Math.abs(efInfo.diasRestantes)}d)`
                                            : `Eficácia: ${efInfo.diasRestantes}d restante(s)`}
                                        </span>
                                        {efInfo.alertaSupervisao && (
                                          <span className="inline-flex items-center gap-0.5 text-[8px] font-bold px-1 py-0.2 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/40">
                                            Prorrogada • Supervisão
                                          </span>
                                        )}
                                      </div>
                                    );
                                  })() : (
                                    <span className={`inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded ${slaRec.slaStatus === 'DENTRO_DO_PRAZO'
                                        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                                        : slaRec.slaStatus === 'PROXIMO_DO_VENCIMENTO'
                                          ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30 animate-pulse'
                                          : 'bg-red-500/10 text-red-700 dark:text-red-300 border border-red-500/30 animate-pulse'
                                      }`}>
                                      <Clock className="w-2.5 h-2.5" />
                                      {slaRec.slaStatus === 'ATRASADO' ? `SLA: ${slaRec.formattedDelay}` : `SLA: ${slaRec.formattedRemaining}`}
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })()}
                        </td>

                        {/* 8. Plano */}
                        <td
                          className="py-3 px-2 text-center whitespace-nowrap"
                          style={{ width: `${colWidths.plano}px`, minWidth: `${colWidths.plano}px`, maxWidth: `${colWidths.plano}px` }}
                        >
                          <span className="font-semibold text-slate-700 dark:text-slate-300">
                            {concluidosPlanos}/{totalPlanos}
                          </span>
                          <span className="text-[10px] text-slate-400 block">ações</span>
                        </td>

                        {/* 9. Eficácia */}
                        <td
                          className="py-3 px-2 text-center whitespace-nowrap"
                          style={{ width: `${colWidths.eficacia}px`, minWidth: `${colWidths.eficacia}px`, maxWidth: `${colWidths.eficacia}px` }}
                        >
                          {(() => {
                            const efSt = getEficaciaEAprovacaoStatus(rec);

                            if (efSt.statusEficacia === 'Dispensada') {
                              return (
                                <span className="inline-block whitespace-nowrap px-2.5 py-1 rounded text-[10px] font-bold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-300 dark:border-slate-700" title="Eficácia formal dispensada pelo SGQ para esta criticidade">
                                  Dispensada
                                </span>
                              );
                            }

                            if (efSt.isPendenteAprovacaoLideranca) {
                              return (
                                <span className="inline-block whitespace-nowrap px-2.5 py-1 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300 animate-pulse" title="Parecer de eficácia aprovado como eficaz • Pendente de homologação e aprovação formal da liderança">
                                  Eficaz (Aprovação Pendente)
                                </span>
                              );
                            }

                            return (
                              <span className={`inline-block whitespace-nowrap px-2.5 py-1 rounded text-[10px] font-bold ${efSt.badgeVariant === 'success' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300' :
                                  efSt.badgeVariant === 'danger' ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300' :
                                    efSt.badgeVariant === 'warning' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300/50' :
                                      efSt.badgeVariant === 'info' ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300' :
                                        'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                                }`} title={efSt.labelEficacia}>
                                {efSt.badgeLabel}
                              </span>
                            );
                          })()}
                        </td>

                        {/* 10. Ações */}
                        <td
                          className="py-3 px-2 text-center whitespace-nowrap"
                          style={{ width: `${colWidths.acoes}px`, minWidth: `${colWidths.acoes}px`, maxWidth: `${colWidths.acoes}px` }}
                        >
                          {/* Botão Oficial Exclamação (!) com Popover de Ações */}
                          <div className="flex items-center justify-center">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (activeAcoesMenu?.record.id === rec.id) {
                                  setActiveAcoesMenu(null);
                                } else {
                                  const rect = e.currentTarget.getBoundingClientRect();
                                  setActiveAcoesMenu({ record: rec, rect });
                                }
                              }}
                              className={`p-2 rounded-xl transition-all cursor-pointer inline-flex items-center justify-center shadow-xs active:scale-95 ${activeAcoesMenu?.record.id === rec.id
                                  ? 'bg-amber-500 text-slate-950 shadow-md ring-2 ring-amber-500/50'
                                  : 'text-amber-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/50'
                                }`}
                              title="Ver opções e ações desta ocorrência"
                              aria-label={`Ações da ocorrência ${rec.numRegistro}`}
                            >
                              <AlertCircle size={17} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Rodapé informativo oficial da Tabela */}
          <div className="hidden md:flex p-3 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              Exibindo <strong>{filteredRecords.length}</strong> de <strong>{records.length}</strong> {records.length === 1 ? 'ocorrência registrada' : 'ocorrências registradas'}
            </span>
            <span className="text-[11px] text-slate-400 dark:text-slate-500">
              Caprinexus • SGQ Gestão de Ocorrências
            </span>
          </div>

          {/* Cards Mobile na visualização LISTA */}
          <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
            {filteredRecords.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                {renderEmptyStateContent()}
              </div>
            ) : (
              filteredRecords.map(rec => {
                const isConcluido = rec.status === 'ENCERRADA' || rec.statusGeral === 'Concluído';
                const slaRec = calculateRecordSla(rec);
                const isAtrasadoCard = isRecordInEficaciaStage(rec)
                  ? getEficaciaDeadlineInfo(rec).isVencido
                  : slaRec.isAtrasado;
                return (
                  <div
                    key={rec.id}
                    className={`p-4 space-y-2.5 text-xs border-l-4 transition-all hover:bg-slate-50 dark:hover:bg-slate-800/50 ${isConcluido
                        ? 'border-l-emerald-500 bg-emerald-950/20 dark:bg-emerald-950/30'
                        : isAtrasadoCard
                          ? 'border-l-rose-500 bg-rose-50/25 dark:bg-rose-950/20'
                          : 'border-l-amber-500 bg-white dark:bg-slate-900'
                      }`}
                  >
                    {/* Linha Superior: Botão ID (Fluxo) + Badge de Pendências + Data + SLA + Status */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {/* Botão de ID -> Abre FLUXO OPERACIONAL */}
                        <button
                          type="button"
                          onClick={(e) => handleOpenTratamentoFlow(rec, e)}
                          className={`px-2 py-0.5 rounded font-mono font-bold text-xs border transition-transform active:scale-95 cursor-pointer ${rec.tipo === 'OM'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25'
                              : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 hover:bg-amber-500/25'
                            }`}
                          title="Abrir Fluxo Operacional de Tratamento"
                        >
                          {formatNcAc2DisplayId(rec.numRegistro, rec.tipo)}
                        </button>

                        {/* Badge de Pendências Reais */}
                        {(() => {
                          const p = calcularPendenciasNcAc2(rec);
                          return (
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${p === 0
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-300/40'
                                : 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-300/40'
                              }`}>
                              {p === 1 ? '1 pendência' : `${p} pendências`}
                            </span>
                          );
                        })()}

                        <span className="text-[10px] text-slate-400 font-mono">
                          {(() => {
                            const ymd = normalizeDateToYmd(rec.dataAbertura) || normalizeDateToYmd(rec.dataOcorrido) || normalizeDateToYmd(rec.criadoEm);
                            return ymd ? ymd.split('-').reverse().join('/') : '-';
                          })()}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {/* SLA Clock Badge */}
                        {isRecordInEficaciaStage(rec) && !isConcluido ? (() => {
                          const efInfo = getEficaciaDeadlineInfo(rec);
                          return (
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${efInfo.isVencido
                                ? 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300 animate-pulse'
                                : 'bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300'
                              }`}>
                              <Clock size={10} />
                              <span>{efInfo.isVencido ? `Eficácia vencida (${Math.abs(efInfo.diasRestantes)}d)` : `Eficácia: ${efInfo.diasRestantes}d`}</span>
                            </span>
                          );
                        })() : (
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${isConcluido
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                              : slaRec.isAtrasado
                                ? 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300 animate-pulse'
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                            }`}>
                            <Clock size={10} />
                            <span>{isConcluido ? 'Concluído' : slaRec.isAtrasado ? `Atrasado (${slaRec.formattedDelay})` : `SLA: ${slaRec.formattedRemaining}`}</span>
                          </span>
                        )}

                        <div className="inline-flex flex-col items-center gap-1">
                          <NcStatusGiroflex record={rec} beaconOnly />
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${rec.status === 'ABERTA' ? 'bg-amber-100 text-amber-800' :
                              rec.status === 'ENCERRADA' ? 'bg-emerald-100 text-emerald-800' :
                                'bg-blue-100 text-blue-800'
                            }`}>
                            {rec.status || 'ABERTA'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Título Principal -> Abre DOSSIÊ */}
                    <button
                      type="button"
                      onClick={(e) => handleOpenDossie(rec, e)}
                      className="text-left font-bold text-xs text-slate-900 dark:text-white line-clamp-2 leading-relaxed hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer w-full group"
                      title="Clique no Título para abrir o Dossiê (Visualização, Revisão e Impressão em PDF)"
                    >
                      <span className="group-hover:underline">
                        {rec.titulo || rec.descricaoDesvio}
                      </span>
                    </button>

                    {/* Tags secundárias */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {rec.osVinculadaNumero && (
                        <span className="text-[9px] font-mono font-bold text-sky-700 bg-sky-100 dark:bg-sky-950/60 dark:text-sky-300 px-1.5 py-0.5 rounded">
                          🛠 {rec.osVinculadaNumero}
                        </span>
                      )}
                      {rec.equipamentoTag && (
                        <span className="text-[9px] font-mono font-bold text-slate-700 bg-slate-100 dark:bg-slate-800 dark:text-slate-300 px-1.5 py-0.5 rounded">
                          ⚙️ {rec.equipamentoTag}
                        </span>
                      )}
                      {rec.emRevisao && (
                        <span className="text-[9px] font-bold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">
                          Em Revisão
                        </span>
                      )}
                    </div>

                    {/* Grid com dados operacionais */}
                    <div className="grid grid-cols-2 gap-2 text-slate-500 text-[11px] pt-1">
                      <span>Emitente: <strong className="text-slate-700 dark:text-slate-300">{rec.setorEmitente || '-'}</strong></span>
                      <span>Destino: <strong className="text-slate-700 dark:text-slate-300">{rec.setorDestino || rec.departamento || '-'}{rec.localEspecifico ? ` (${rec.localEspecifico})` : ''}</strong></span>
                      <span>Origem: <strong className="text-slate-700 dark:text-slate-300">{rec.origem || 'Interno'}{rec.empresaOrigem || rec.origemEmpresa ? ` (${rec.empresaOrigem || rec.origemEmpresa})` : ''}</strong></span>
                      <span>Gravidade: <strong className="text-slate-700 dark:text-slate-300">{rec.gravidade}</strong></span>
                    </div>

                    {(rec.lote || rec.quantidade) && (
                      <div className="pt-1.5 flex items-center gap-1.5 flex-wrap">
                        {renderLotesEQuantidadeOrigem(rec.lote, rec.quantidade)}
                      </div>
                    )}

                    {/* Barra inferior: Links diretos de Ação Rápida + Ações */}
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={(e) => handleOpenTratamentoFlow(rec, e)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                          title="Abrir Fluxo Operacional de Tratamento"
                        >
                          <span>Tratar Fluxo</span>
                          <ChevronRight size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleOpenDossie(rec, e)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                          title={rec.tipo === 'OM' || String(rec.id || '').toUpperCase().startsWith('OM') ? 'Abrir Relatório de OM' : 'Abrir Relatório de NC'}
                        >
                          <span>{rec.tipo === 'OM' || String(rec.id || '').toUpperCase().startsWith('OM') ? 'Relatório de OM' : 'Relatório de NC'}</span>
                          <FileText size={12} />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (activeAcoesMenu?.record.id === rec.id) {
                            setActiveAcoesMenu(null);
                          } else {
                            const rect = e.currentTarget.getBoundingClientRect();
                            setActiveAcoesMenu({ record: rec, rect });
                          }
                        }}
                        className={`p-2 rounded-xl transition-all cursor-pointer inline-flex items-center justify-center min-w-[36px] min-h-[36px] ${activeAcoesMenu?.record.id === rec.id
                            ? 'bg-amber-500 text-slate-950 shadow-md ring-2 ring-amber-500/50'
                            : 'text-amber-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/50'
                          }`}
                        title="Ver opções e ações desta ocorrência"
                        aria-label={`Ações da ocorrência ${rec.numRegistro}`}
                      >
                        <AlertCircle size={16} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

        </div>
      )}

      {/* ===================================================================== */}
      {/* 2. MODO: CARDS (Item 11 da Solicitação Oficial)                       */}
      {/* ===================================================================== */}
      {viewMode === 'CARDS' && (
        <div className="animate-fadeIn">
          {filteredRecords.length === 0 ? (
            <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
              {renderEmptyStateContent()}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredRecords.map(rec => {
                const totalPlanos = rec.planos5W2H?.length || 0;
                const concluidosPlanos = rec.planos5W2H?.filter(p => p.status === 'Concluído').length || 0;
                const pendentesPlanos = totalPlanos - concluidosPlanos;
                const hojeStr = new Date().toISOString().split('T')[0];
                const atrasadosPlanos = rec.planos5W2H?.filter(p => p.status !== 'Concluído' && p.whenDeadline && p.whenDeadline < hojeStr).length || 0;

                // Categorias 6M confirmadas
                const categorias6MConfirmadas: string[] = [];
                if (rec.ishikawa) {
                  if (rec.ishikawa.metodo && rec.ishikawa.metodo.length > 0) categorias6MConfirmadas.push('Método');
                  if (rec.ishikawa.maquina && rec.ishikawa.maquina.length > 0) categorias6MConfirmadas.push('Máquina');
                  if (rec.ishikawa.maoDeObra && rec.ishikawa.maoDeObra.length > 0) categorias6MConfirmadas.push('Mão de Obra');
                  if (rec.ishikawa.material && rec.ishikawa.material.length > 0) categorias6MConfirmadas.push('Material');
                  if (rec.ishikawa.medicao && rec.ishikawa.medicao.length > 0) categorias6MConfirmadas.push('Medição');
                  if (rec.ishikawa.meioAmbiente && rec.ishikawa.meioAmbiente.length > 0) categorias6MConfirmadas.push('Meio Ambiente');
                }
                if (rec.cincoPorques?.categoriaInvestigada && !categorias6MConfirmadas.includes(rec.cincoPorques.categoriaInvestigada)) {
                  categorias6MConfirmadas.push(rec.cincoPorques.categoriaInvestigada);
                }

                // Próxima etapa válida
                const proximaEtapaValida = (() => {
                  if (rec.status === 'ENCERRADA') return 'Processo Concluído';
                  const temAtribuicao = Boolean(
                    rec.atribuicaoConfirmada ||
                    rec.responsavelTratamento ||
                    (rec.workflowStage && rec.workflowStage !== 'aberto' && rec.workflowStage !== 'tratamento_atribuicao')
                  );
                  if (!temAtribuicao && rec.nivel !== 'SIMPLES') {
                    return 'Definir Tratamento e Atribuição';
                  }
                  const temCausa = isCausaRaizConfirmada(rec);
                  if (!temCausa && !rec.dispensaInvestigacao) {
                    return 'Investigar Causa Raiz';
                  }
                  if (temCausa && totalPlanos === 0) {
                    return 'Criar plano 5W2H';
                  }
                  if (totalPlanos === 0) {
                    return 'Definir Plano 5W2H';
                  }
                  if (pendentesPlanos > 0) {
                    return 'Aguardando conclusão das ações';
                  }
                  return 'Validar Eficácia e Encerrar';
                })();

                const responsavel = rec.responsavelInicial || rec.emitente || '-';

                // Prazo oficial da NC (sem fallback para data de abertura)
                const prazo = (() => {
                  if (rec.prazoInicial) {
                    return rec.prazoInicial.split('-').reverse().join('/');
                  }
                  // Se não tem prazo da NC mas tem prazo em ações 5W2H
                  const prazoAcao = rec.planos5W2H?.find(p => p.whenDeadline)?.whenDeadline;
                  if (prazoAcao) {
                    return `Ação: ${prazoAcao.split('-').reverse().join('/')}`;
                  }
                  return 'Não definido';
                })();
                const etapaAtual = getEtapaLabel(rec);
                const stReal = getStatusReal(rec);
                const isConcluido = rec.status === 'ENCERRADA' || rec.statusGeral === 'Concluído';
                const slaRec = calculateRecordSla(rec);

                return (
                  <div
                    key={rec.id}
                    onClick={() => handleOpenRecordByStatus(rec)}
                    className={`group p-4 rounded-2xl border transition-all duration-200 flex flex-col justify-between cursor-pointer space-y-3 relative overflow-hidden text-xs ${isConcluido
                        ? 'bg-emerald-950/20 dark:bg-emerald-950/30 border-emerald-500/40 ring-1 ring-emerald-500/30 shadow-xs hover:shadow-lg'
                        : 'bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-800 hover:border-emerald-500/60 shadow-xs hover:shadow-lg'
                      }`}
                    title={isConcluido ? "Clique para abrir o Dossiê desta Ocorrência" : "Clique para abrir a página de tratamento"}
                  >
                    {/* Topo do Card: Número da NC + Badges */}
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={(e) => handleOpenTratamentoFlow(rec, e)}
                            className="font-mono font-black text-xs text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                            title="Abrir Fluxo Operacional de Tratamento"
                          >
                            {formatNcAc2DisplayId(rec.numRegistro, rec.tipo)}
                          </button>
                          {(() => {
                            const p = calcularPendenciasNcAc2(rec);
                            return (
                              <span className={`px-1.5 py-0.2 rounded text-[9px] font-semibold border ${p === 0
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-300/40'
                                  : 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-300/40'
                                }`}>
                                {p === 1 ? '1 pendência' : `${p} pendências`}
                              </span>
                            );
                          })()}
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap justify-end">
                          {rec.osVinculadaNumero && (
                            <span className="text-[9px] font-mono font-bold text-sky-700 dark:text-sky-300 bg-sky-100 dark:bg-sky-950/80 px-1.5 py-0.5 rounded border border-sky-300/30">
                              🛠 {rec.osVinculadaNumero}
                            </span>
                          )}
                          {rec.equipamentoTag && (
                            <span className="text-[9px] font-mono font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded border border-slate-300/30" title={`Equipamento: ${rec.equipamentoTag} ${rec.equipamentoNome || ''}`}>
                              ⚙️ {rec.equipamentoTag}
                            </span>
                          )}
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${rec.gravidade === 'Crítica' ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300' :
                              rec.gravidade === 'Alta' ? 'bg-orange-100 text-orange-800 dark:bg-orange-950/70 dark:text-orange-300' :
                                rec.gravidade === 'Média' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300' :
                                  'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                            }`}>
                            {rec.gravidade}
                          </span>
                        </div>
                      </div>

                      {/* Badge de Em Revisão (Item 15) e Indicadores de Atraso / Aprovação */}
                      <div className="flex flex-col gap-1 mb-2">
                        {rec.emRevisao && (
                          <div className="p-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700/60 flex items-center gap-1.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                            <span className="truncate">Em Revisão • {rec.revisaoResponsavel || 'Revisor'}</span>
                          </div>
                        )}
                        {atrasadosPlanos > 0 && (
                          <div className="p-1 rounded bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-700/60 flex items-center gap-1 text-[10px] font-bold text-rose-800 dark:text-rose-300 animate-pulse">
                            <Clock className="w-3 h-3 text-rose-600 shrink-0" />
                            <span>{atrasadosPlanos} ação(ões) 5W2H em atraso</span>
                          </div>
                        )}
                        {rec.aprovacao?.status === 'Aprovado' && (
                          <div className="p-0.5 px-2 rounded bg-teal-50 dark:bg-teal-950/60 border border-teal-300/40 flex items-center gap-1 text-[10px] font-bold text-teal-800 dark:text-teal-300">
                            <span>✓ Aprovado formalmente</span>
                          </div>
                        )}
                      </div>

                      {/* Título da NC */}
                      <button
                        type="button"
                        onClick={(e) => handleOpenDossie(rec, e)}
                        className="text-left font-bold text-xs text-slate-900 dark:text-white line-clamp-2 leading-snug hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors w-full cursor-pointer group"
                        title="Clique no Título para abrir o Dossiê (Visualização, Revisão e Impressão em PDF)"
                      >
                        <span className="group-hover:underline">
                          {rec.titulo || rec.descricaoDesvio}
                        </span>
                      </button>

                      {/* Setor e Link de Evidências */}
                      <div className="mt-2 text-[11px] text-slate-600 dark:text-slate-300 flex items-center justify-between gap-1.5 font-medium">
                        <div className="flex items-center gap-1.5 truncate">
                          <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{rec.departamento || 'Geral'}{rec.localEspecifico ? ` (${rec.localEspecifico})` : ''}</span>
                        </div>
                        {rec.evidenciasAnexo && isValidEvidenceUrl(rec.evidenciasAnexo) && (
                          <a
                            href={formatEvidenceUrl(rec.evidenciasAnexo)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-bold text-emerald-600 dark:text-emerald-400 hover:underline text-[10px] shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            Evidências 🔗
                          </a>
                        )}
                      </div>
                    </div>

                    {/* Resumo de Categorias 6M Confirmadas */}
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80">
                      <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1 flex items-center justify-between">
                        <span>Causas 6M Confirmadas:</span>
                        <span className="font-mono text-emerald-600 dark:text-emerald-400 font-extrabold">{categorias6MConfirmadas.length}</span>
                      </div>
                      {categorias6MConfirmadas.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {categorias6MConfirmadas.map(c => (
                            <span key={c} className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                              {c}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[10px] text-slate-400 italic">Nenhuma causa 6M confirmada</span>
                      )}
                    </div>

                    {/* Balanço de Ações 5W2H: Total, Concluídas, Pendentes e Atrasadas */}
                    <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 space-y-1">
                      <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 flex items-center justify-between">
                        <span>Ações 5W2H:</span>
                        <span className="font-mono text-slate-700 dark:text-slate-300">Total: {totalPlanos}</span>
                      </div>
                      <div className="grid grid-cols-3 gap-1 text-[10px] font-bold text-center">
                        <div className="p-1 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
                          <div>{concluidosPlanos}</div>
                          <div className="text-[8px] font-normal uppercase">Concluídas</div>
                        </div>
                        <div className="p-1 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                          <div>{pendentesPlanos}</div>
                          <div className="text-[8px] font-normal uppercase">Pendentes</div>
                        </div>
                        <div className={`p-1 rounded ${atrasadosPlanos > 0 ? 'bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300 font-black' : 'bg-slate-200/70 dark:bg-slate-800 text-slate-500'}`}>
                          <div>{atrasadosPlanos}</div>
                          <div className="text-[8px] font-normal uppercase">Atrasadas</div>
                        </div>
                      </div>
                    </div>

                    {/* Metadados Resumidos */}
                    <div className="space-y-1 text-[11px]">
                      {(rec.lote || rec.quantidade) && (
                        <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                          <span>Lote / Qtd:</span>
                          <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                            {rec.lote ? `Lote ${rec.lote}` : ''} {rec.quantidade ? `(Qtd: ${rec.quantidade})` : ''}
                          </span>
                        </div>
                      )}
                      <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                        <span className="flex items-center gap-1">
                          <User className="w-3 h-3 text-slate-400" />
                          Responsável:
                        </span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[120px]">
                          {responsavel}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3 text-slate-400" />
                          Prazo:
                        </span>
                        <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                          {prazo}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                        <span>Status:</span>
                        <div className="inline-flex flex-col items-center gap-1">
                          <NcStatusGiroflex record={rec} beaconOnly />
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${stReal === 'Aguardando Plano de Ação' ? 'bg-purple-100 text-purple-900 dark:bg-purple-950/80 dark:text-purple-200 border border-purple-300 dark:border-purple-700 font-extrabold animate-pulse' :
                              stReal === 'ABERTA' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300' :
                                stReal === 'EM INVESTIGAÇÃO' || stReal === 'EM ANÁLISE' ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300' :
                                  stReal === 'PLANO DE AÇÃO' || stReal === 'EM PLANO DE AÇÃO' ? 'bg-purple-100 text-purple-800 dark:bg-purple-950/70 dark:text-purple-300' :
                                    stReal === 'EM EXECUÇÃO' ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300' :
                                      stReal === 'AGUARDANDO EFICÁCIA' ? 'bg-teal-100 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300' :
                                        'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                            }`}>
                            {stReal}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Próxima Etapa Válida do Fluxo */}
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="text-slate-500 dark:text-slate-400 font-medium">Próxima Etapa:</span>
                        <span className={`px-2 py-0.5 rounded-md font-extrabold ${proximaEtapaValida.includes('Aguardando') ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' :
                            proximaEtapaValida.includes('Concluído') ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' :
                              'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300'
                          }`}>
                          {proximaEtapaValida}
                        </span>
                      </div>
                    </div>

                    {/* Rodapé: Etapa Atual + Link */}
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 truncate">
                        {etapaAtual}
                      </span>
                      <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 group-hover:translate-x-0.5 transition-transform flex items-center gap-0.5 shrink-0">
                        Ver detalhes →
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* 3. MODO: KANBAN COM AS 6 COLUNAS OFICIAIS (Itens 12 e 13)               */}
      {/* ===================================================================== */}
      {viewMode === 'KANBAN' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 animate-fadeIn">
          {KANBAN_COLUNAS.map(col => {
            const recordsInColumn = filteredRecords.filter(r => getKanbanColIdForRecord(r) === col.id);

            return (
              <div
                key={col.id}
                className={`p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex flex-col justify-between min-h-[500px] border-t-4 ${col.borderTop}`}
              >
                <div>
                  {/* Cabeçalho da Coluna */}
                  <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200 dark:border-slate-800">
                    <h5 className="font-bold text-xs text-slate-800 dark:text-slate-200">
                      {col.title}
                    </h5>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${col.badgeBg} ${col.badgeText}`}>
                      {recordsInColumn.length}
                    </span>
                  </div>

                  {/* Cards da Coluna com Consulta Direta de Detalhes (Item 12) */}
                  <div className="space-y-3">
                    {recordsInColumn.length === 0 ? (
                      <div className="py-8 text-center text-slate-400 text-[11px] italic">
                        Nenhuma ocorrência nesta fase.
                      </div>
                    ) : (
                      recordsInColumn.map(rec => {
                        const totalPlanos = rec.planos5W2H?.length || 0;
                        const concluidosPlanos = rec.planos5W2H?.filter(p => p.status === 'Concluído').length || 0;
                        const isConcluido = rec.status === 'ENCERRADA' || rec.statusGeral === 'Concluído';
                        const slaRec = calculateRecordSla(rec);

                        return (
                          <div
                            key={rec.id}
                            onClick={() => handleOpenRecordByStatus(rec)}
                            className={`p-3 rounded-xl border shadow-sm space-y-2.5 text-xs transition-all cursor-pointer group ${isConcluido
                                ? 'bg-emerald-950/25 dark:bg-emerald-950/35 border-emerald-500/40 text-emerald-950 dark:text-emerald-100 hover:border-emerald-500'
                                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-emerald-500/50 hover:shadow-md'
                              }`}
                            title={isConcluido ? "Clique para abrir o Dossiê desta Ocorrência" : "Clique para abrir o tratamento desta Ocorrência"}
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <button
                                  type="button"
                                  onClick={(e) => handleOpenTratamentoFlow(rec, e)}
                                  className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-[11px] hover:underline cursor-pointer"
                                  title="Abrir Fluxo Operacional de Tratamento"
                                >
                                  {formatNcAc2DisplayId(rec.numRegistro, rec.tipo)}
                                </button>
                                {(() => {
                                  const p = calcularPendenciasNcAc2(rec);
                                  return (
                                    <span className={`px-1 py-0.2 rounded text-[9px] font-semibold border ${p === 0
                                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-300/40'
                                        : 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-300/40'
                                      }`}>
                                      {p} pend.
                                    </span>
                                  );
                                })()}
                              </div>
                              <div className="flex items-center gap-1">
                                {rec.osVinculadaNumero && (
                                  <span className="text-[9px] font-mono font-bold text-sky-700 dark:text-sky-300 bg-sky-100 dark:bg-sky-950/70 px-1 py-0.2 rounded border border-sky-300/30" title="Ordem de Serviço vinculada">
                                    🛠 {rec.osVinculadaNumero}
                                  </span>
                                )}
                                {rec.equipamentoTag && (
                                  <span className="text-[9px] font-mono font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-700 px-1 py-0.2 rounded border border-slate-300/30" title={`Equipamento: ${rec.equipamentoTag}`}>
                                    ⚙️ {rec.equipamentoTag}
                                  </span>
                                )}
                                <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold ${rec.gravidade === 'Crítica' ? 'bg-rose-100 text-rose-800' :
                                    rec.gravidade === 'Alta' ? 'bg-orange-100 text-orange-800' :
                                      'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                                  }`}>
                                  {rec.gravidade}
                                </span>
                              </div>
                            </div>

                            {/* Badge de Em Revisão (Item 15) e Indicadores de Atraso / Aprovação */}
                            <div className="flex flex-col gap-1">
                              {rec.emRevisao && (
                                <div className="p-1 rounded bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700/60 flex items-center gap-1 text-[9px] font-bold text-amber-800 dark:text-amber-300">
                                  <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0" />
                                  <span className="truncate">Em Revisão • {rec.revisaoResponsavel || 'Revisor'}</span>
                                </div>
                              )}
                              {(() => {
                                const temAtrasos = rec.planos5W2H?.some(p => p.status !== 'Concluído' && p.whenDeadline && p.whenDeadline < new Date().toISOString().split('T')[0]);
                                if (temAtrasos) {
                                  return (
                                    <div className="p-1 rounded bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-700/60 flex items-center gap-1 text-[9px] font-bold text-rose-800 dark:text-rose-300 animate-pulse">
                                      <Clock className="w-3 h-3 text-rose-600 shrink-0" />
                                      <span>Ação 5W2H em atraso</span>
                                    </div>
                                  );
                                }
                                return null;
                              })()}
                              {rec.aprovacao?.status === 'Aprovado' && (
                                <div className="p-0.5 px-1.5 rounded bg-teal-50 dark:bg-teal-950/60 border border-teal-300/40 flex items-center gap-1 text-[9px] font-bold text-teal-800 dark:text-teal-300">
                                  <span>✓ Aprovado pela Qualidade</span>
                                </div>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={(e) => handleOpenDossie(rec, e)}
                              className="text-left font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors w-full cursor-pointer group"
                              title="Clique no Título para abrir o Dossiê (Visualização, Revisão e Impressão em PDF)"
                            >
                              <span className="group-hover:underline">
                                {rec.titulo || rec.descricaoDesvio}
                              </span>
                            </button>

                            {/* Origem e Causa Raiz */}
                            {(() => {
                              const ob = getOrigemBadge(rec.origem);
                              const emp = rec.empresaOrigem || rec.origemEmpresa;
                              const causa = isCausaRaizConfirmada(rec) ? (rec.causaRaizFinal || rec.cincoPorques?.causaRaizFinal || rec.ishikawa?.causaRaizConclusiva) : '';
                              return (
                                <div className="space-y-1.5">
                                  <div className="flex items-center gap-1 flex-wrap">
                                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${ob.bgColor} ${ob.textColor} ${ob.borderColor}`}>
                                      {ob.label}
                                    </span>
                                    {emp && (
                                      <span className="text-[9px] text-slate-600 dark:text-slate-300 font-semibold truncate max-w-[120px]" title={emp}>
                                        {emp}
                                      </span>
                                    )}
                                  </div>
                                  {(rec.lote || rec.quantidade) && (
                                    <div className="flex items-center gap-1 flex-wrap">
                                      {renderLotesEQuantidadeOrigem(rec.lote, rec.quantidade)}
                                    </div>
                                  )}
                                  {causa && (
                                    <div className="text-[9px] text-purple-700 dark:text-purple-300 font-semibold flex items-center gap-1 truncate" title={causa}>
                                      <Sparkles className="w-2.5 h-2.5 text-purple-500 shrink-0" />
                                      <span className="truncate">Causa: {causa}</span>
                                    </div>
                                  )}
                                </div>
                              );
                            })()}

                            <p className="text-[11px] text-slate-500 line-clamp-2">
                              {rec.descricaoDesvio}
                            </p>

                            {/* Status Contextual e Próxima Ação */}
                            {(() => {
                              const stReal = getStatusReal(rec);
                              const temCausa = isCausaRaizConfirmada(rec);
                              const proximaAcao = temCausa && totalPlanos === 0 ? 'Criar plano 5W2H' : null;

                              return (
                                <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800 space-y-1">
                                  <div className="flex items-center justify-between text-[10px]">
                                    <span className="text-slate-500 dark:text-slate-400">Status:</span>
                                    <div className="inline-flex flex-col items-center gap-1">
                                      <NcStatusGiroflex record={rec} beaconOnly />
                                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${stReal === 'Aguardando Plano de Ação' ? 'bg-purple-100 text-purple-900 dark:bg-purple-950/80 dark:text-purple-200 border border-purple-300 font-extrabold animate-pulse' :
                                          stReal === 'ABERTA' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300' :
                                            stReal === 'EM INVESTIGAÇÃO' || stReal === 'EM ANÁLISE' ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300' :
                                              stReal === 'PLANO DE AÇÃO' || stReal === 'EM PLANO DE AÇÃO' ? 'bg-purple-100 text-purple-800 dark:bg-purple-950/70 dark:text-purple-300' :
                                                stReal === 'EM EXECUÇÃO' ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300' :
                                                  stReal === 'AGUARDANDO EFICÁCIA' ? 'bg-teal-100 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300' :
                                                    'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                                        }`}>
                                        {stReal}
                                      </span>
                                    </div>
                                  </div>
                                  {proximaAcao && (
                                    <div className="flex items-center justify-between text-[10px] pt-1 border-t border-slate-200/50 dark:border-slate-800">
                                      <span className="text-purple-700 dark:text-purple-300 font-bold">Próxima ação:</span>
                                      <span className="font-extrabold text-purple-700 dark:text-purple-300 underline cursor-pointer" onClick={(e) => { e.stopPropagation(); onSelectRecord(rec.id, 'plano_5w2h'); }}>
                                        {proximaAcao} →
                                      </span>
                                    </div>
                                  )}
                                </div>
                              );
                            })()}

                            <div className="pt-2 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between text-[10px] text-slate-400">
                              <span className="truncate max-w-[120px]" title={rec.departamento}>Setor: <strong>{rec.departamento}</strong></span>
                              {rec.evidenciasAnexo && isValidEvidenceUrl(rec.evidenciasAnexo) ? (
                                <a
                                  href={formatEvidenceUrl(rec.evidenciasAnexo)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  Evidências 🔗
                                </a>
                              ) : (
                                <span>5W2H: <strong>{concluidosPlanos}/{totalPlanos}</strong></span>
                              )}
                            </div>

                            {/* Controles de Movimentação do Kanban (< e >) e Ações com stopPropagation */}
                            <div
                              className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-700"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleMoverAnteriorKanban(rec);
                                }}
                                disabled={col.id === 'ABERTA' || col.id === 'ENCERRADA'}
                                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-700 disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed"
                                title={col.id === 'ENCERRADA' ? 'NC encerrada: utilize a reabertura formal na tela de tratamento' : 'Mover para fase anterior'}
                              >
                                <ChevronLeft className="w-3.5 h-3.5" />
                              </button>

                              <div className="flex items-center space-x-1">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleToggleRevisao(rec);
                                  }}
                                  className={`p-1 rounded text-[10px] transition cursor-pointer ${rec.emRevisao ? 'text-amber-600 font-bold' : 'text-slate-400 hover:text-amber-600'
                                    }`}
                                  title={rec.emRevisao ? `Concluir Revisão (${rec.revisaoResponsavel})` : 'Marcar Em Revisão'}
                                >
                                  <AlertTriangle className="w-3 h-3" />
                                </button>
                                <span className="text-slate-300">•</span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onSelectRecord(rec.id, 'analises');
                                  }}
                                  className="text-[10px] text-indigo-600 hover:underline font-semibold cursor-pointer"
                                  title="Ver 6M / FMEA"
                                >
                                  6M
                                </button>
                                <span className="text-slate-300">•</span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onSelectRecord(rec.id, 'plano_5w2h');
                                  }}
                                  className="text-[10px] text-emerald-600 hover:underline font-semibold cursor-pointer"
                                  title="Ver 5W2H"
                                >
                                  5W2H
                                </button>
                                {onOpenDossieModal && (
                                  <>
                                    <span className="text-slate-300">•</span>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onOpenDossieModal(rec);
                                      }}
                                      className="text-[10px] text-slate-500 hover:underline font-semibold cursor-pointer"
                                      title="Relatório Técnico"
                                    >
                                      Relatório
                                    </button>
                                  </>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleMoverProximoKanban(rec);
                                }}
                                disabled={col.id === 'ENCERRADA'}
                                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-700 disabled:opacity-20 cursor-pointer"
                                title="Mover para próxima fase"
                              >
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="pt-2 text-center text-[10px] text-slate-400">
                  Total: {recordsInColumn.length}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL HOMOLOGADO: CONFIRMAÇÃO DE EXCLUSÃO DEFINITIVA (SEM SENHA) */}
      {modalDeleteConfirm.isOpen && modalDeleteConfirm.record && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in"
          onClick={() => setModalDeleteConfirm({ isOpen: false, record: null })}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 max-w-md w-full shadow-2xl space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-rose-100 dark:bg-rose-950/50 text-rose-600">
                <Trash2 size={22} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Excluir Ocorrência Permanentemente
                </h3>
                <p className="text-xs text-slate-500 font-mono">
                  {modalDeleteConfirm.record.numRegistro}
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              Tem certeza que deseja excluir permanentemente a ocorrência <strong>{modalDeleteConfirm.record.numRegistro} — {modalDeleteConfirm.record.titulo || 'Sem título'}</strong>?
            </p>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Título:</span>
                <span className="font-bold text-slate-900 dark:text-white truncate max-w-[240px]">
                  {modalDeleteConfirm.record.titulo || 'Sem título'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Setor:</span>
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {modalDeleteConfirm.record.departamento}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Status Atual:</span>
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {modalDeleteConfirm.record.status || 'ABERTA'}
                </span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 flex items-start gap-2 text-xs text-amber-800 dark:text-amber-300">
              <AlertTriangle size={15} className="shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <span>Atenção: A remoção é permanente e definitiva em todos os registros locais e remotos.</span>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setModalDeleteConfirm({ isOpen: false, record: null })}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteEfetivo}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 rounded-xl flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Trash2 size={14} /> Confirmar Exclusão
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL HOMOLOGADO: GESTÃO DA CONDIÇÃO DE REVISÃO */}
      {modalRevisaoConfirm.isOpen && modalRevisaoConfirm.record && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in"
          onClick={() => setModalRevisaoConfirm({ isOpen: false, record: null, isRemover: false, responsavel: '', motivo: '' })}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 max-w-md w-full shadow-2xl space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className={`p-3 rounded-xl ${modalRevisaoConfirm.isRemover ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600' : 'bg-amber-100 dark:bg-amber-950/50 text-amber-600'}`}>
                {modalRevisaoConfirm.isRemover ? <CheckCircle2 size={22} /> : <AlertTriangle size={22} />}
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {modalRevisaoConfirm.isRemover ? 'Concluir Condição de Revisão' : 'Marcar Ocorrência "Em Revisão"'}
                </h3>
                <p className="text-xs text-slate-500 font-mono">
                  {modalRevisaoConfirm.record.numRegistro}
                </p>
              </div>
            </div>

            {modalRevisaoConfirm.isRemover ? (
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Deseja concluir e remover a condição de revisão da ocorrência? A ocorrência permanecerá em seu fluxo operacional com o status atual mantido.
              </p>
            ) : (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Responsável pela Revisão
                  </label>
                  <input
                    type="text"
                    autoComplete="off"
                    value={modalRevisaoConfirm.responsavel}
                    onChange={e => setModalRevisaoConfirm(prev => ({ ...prev, responsavel: e.target.value }))}
                    placeholder="Nome do responsável..."
                    className="w-full text-xs px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Motivo e Observações da Revisão (opcional)
                  </label>
                  <textarea
                    rows={3}
                    value={modalRevisaoConfirm.motivo}
                    onChange={e => setModalRevisaoConfirm(prev => ({ ...prev, motivo: e.target.value }))}
                    placeholder="Descreva as razões da revisão técnica..."
                    className="w-full text-xs px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setModalRevisaoConfirm({ isOpen: false, record: null, isRemover: false, responsavel: '', motivo: '' })}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmRevisaoAction}
                className={`px-4 py-2 text-xs font-bold text-white rounded-xl flex items-center gap-1.5 shadow-sm cursor-pointer ${modalRevisaoConfirm.isRemover
                    ? 'bg-emerald-600 hover:bg-emerald-500'
                    : 'bg-amber-600 hover:bg-amber-500'
                  }`}
              >
                {modalRevisaoConfirm.isRemover ? <Check size={14} /> : <AlertTriangle size={14} />}
                {modalRevisaoConfirm.isRemover ? 'Concluir Revisão' : 'Confirmar Envio'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Menu Popover Flutuante de Ações — Renderizado via createPortal diretamente no document.body para eliminar qualquer risco de corte por overflow */}
      {activeAcoesMenu && typeof document !== 'undefined' && createPortal(
        (() => {
          const rec = activeAcoesMenu.record;
          const rect = activeAcoesMenu.rect;

          const menuWidth = 272; // w-68
          const menuEstimatedHeight = 310;

          // Distância da direita do viewport com margem segura de no mínimo 12px
          const distanceFromRight = window.innerWidth - rect.right;
          const right = Math.max(12, Math.min(window.innerWidth - menuWidth - 12, distanceFromRight));

          const spaceBelow = window.innerHeight - rect.bottom;
          const spaceAbove = rect.top;

          // Abre para cima (drop-up) se estiver próximo ao rodapé da tela
          const isDropUp = spaceBelow < menuEstimatedHeight && spaceAbove > spaceBelow;

          const positionStyle: React.CSSProperties = isDropUp
            ? {
              position: 'fixed',
              right: `${right}px`,
              bottom: `${Math.max(12, window.innerHeight - rect.top + 6)}px`,
              maxHeight: `${Math.min(menuEstimatedHeight, spaceAbove - 16)}px`
            }
            : {
              position: 'fixed',
              right: `${right}px`,
              top: `${rect.bottom + 6}px`,
              maxHeight: `${Math.min(menuEstimatedHeight, spaceBelow - 16)}px`
            };

          return (
            <>
              {/* Backdrop invisível para capturar clique fora */}
              <div
                className="fixed inset-0 z-50 bg-black/20 backdrop-blur-[0.5px]"
                onClick={() => setActiveAcoesMenu(null)}
              />

              {/* Menu Popover em Portal */}
              <div
                style={positionStyle}
                className="fixed z-50 w-68 p-2.5 bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl text-left text-xs divide-y divide-slate-800 animate-fadeIn overflow-y-auto"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Resumo da Ocorrência */}
                <div className="pb-2">
                  <div className="flex items-center justify-between font-mono font-bold text-slate-200">
                    <span className={rec.tipo === 'OM' ? 'text-emerald-400' : 'text-amber-400'}>
                      {formatNcAc2DisplayId(rec.numRegistro, rec.tipo)}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 font-normal">
                      {rec.tipo === 'OM' ? 'Melhoria' : 'Não Conf.'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5" title={rec.titulo || rec.descricaoDesvio}>
                    {rec.titulo || rec.descricaoDesvio}
                  </p>
                  {rec.status === 'ENCERRADA' && (
                    <div className="mt-1 text-[10px] text-emerald-400 font-semibold flex items-center gap-1">
                      <Lock className="w-3 h-3 text-emerald-400" />
                      <span>Ocorrência Encerrada (Leitura)</span>
                    </div>
                  )}
                </div>

                {/* Opções Autorizadas */}
                <div className="py-1 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveAcoesMenu(null);
                      if (onOpenTratamento) onOpenTratamento(rec);
                      else if (onOpenDossieModal) onOpenDossieModal(rec);
                      else onSelectRecord(rec.id);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg text-slate-200 hover:bg-slate-800 flex items-center gap-2 font-medium transition cursor-pointer"
                  >
                    <Wrench className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{rec.status === 'ENCERRADA' ? 'Consultar Tratamento' : 'Abrir Tratamento / Condução'}</span>
                  </button>

                  {onOpenDossieModal && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveAcoesMenu(null);
                        onOpenDossieModal(rec);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg text-slate-200 hover:bg-slate-800 flex items-center gap-2 font-medium transition cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5 text-sky-400" />
                      <span>{rec.tipo === 'OM' || String(rec.id || '').toUpperCase().startsWith('OM') ? 'Relatório de OM / PDF' : 'Relatório de NC / PDF'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setActiveAcoesMenu(null);
                      handleCopyShareLink(rec);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg text-slate-200 hover:bg-slate-800 flex items-center gap-2 font-medium transition cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5 text-sky-400" />
                    <span>Copiar Link de Compartilhamento</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveAcoesMenu(null);
                      handleToggleRevisao(rec);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg text-slate-200 hover:bg-slate-800 flex items-center gap-2 font-medium transition cursor-pointer"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                    <span>{rec.emRevisao ? 'Concluir Revisão' : 'Marcar em Revisão'}</span>
                  </button>
                </div>

                {/* Excluir */}
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveAcoesMenu(null);
                      handleDeleteWithConfirmation(rec);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg text-rose-400 hover:bg-rose-950/50 flex items-center gap-2 font-medium transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Excluir Ocorrência</span>
                  </button>
                </div>
              </div>
            </>
          );
        })(),
        document.body
      )}

      {/* Toast Feedback de Exclusão Rápida */}
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-[9999] px-4 py-3 rounded-xl bg-emerald-600 text-white font-semibold text-xs shadow-2xl flex items-center gap-2 animate-fadeIn border border-emerald-400">
          <CheckCircle2 size={16} />
          <span>{toastMsg.text}</span>
        </div>
      )}

      {/* Bottom Sheet Mobile de Filtros Avançados */}
      {isMobileFilterSheetOpen && typeof document !== 'undefined' && createPortal(
        <>
          <div
            className="fixed inset-0 z-[60] bg-slate-950/70 backdrop-blur-xs animate-fadeIn md:hidden"
            onClick={() => setIsMobileFilterSheetOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Filtros da Lista"
            className="fixed inset-x-0 bottom-0 z-[70] bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 rounded-t-3xl shadow-2xl p-5 space-y-4 animate-slideUp max-h-[85vh] overflow-y-auto md:hidden text-xs"
          >
            <div className="w-12 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto" />
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  Filtros da Lista {activeFiltersCount > 0 ? `(${activeFiltersCount})` : ''}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsMobileFilterSheetOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Fechar filtros"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Status</label>
                <select
                  value={statusFilter}
                  onChange={(e) => handleFilterUpdate({ statusFilter: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  <option value="TODOS">Todos os Status</option>
                  <option value="ABERTA">Aberta</option>
                  <option value="EM INVESTIGAÇÃO">Em Investigação</option>
                  <option value="Aguardando Plano de Ação">Aguardando Plano de Ação</option>
                  <option value="PLANO DE AÇÃO">Plano de Ação</option>
                  <option value="EM EXECUÇÃO">Em Execução</option>
                  <option value="AGUARDANDO EFICÁCIA">Aguardando Eficácia</option>
                  <option value="ENCERRADA">Encerrada</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Setor Emitente</label>
                <select
                  value={setorEmitenteFilter}
                  onChange={(e) => handleFilterUpdate({ setorEmitenteFilter: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  <option value="TODOS">TODOS OS SETORES EMITENTES</option>
                  {setoresDisponiveis.map(setor => (
                    <option key={`mob-emitente-${setor}`} value={setor}>{setor}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Setor de Destino</label>
                <select
                  value={setorDestinoFilter}
                  onChange={(e) => handleFilterUpdate({ setorDestinoFilter: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  <option value="TODOS">TODOS OS SETORES DE DESTINO</option>
                  {setoresDisponiveis.map(setor => (
                    <option key={`mob-destino-${setor}`} value={setor}>{setor}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Origem</label>
                <select
                  value={origemFilter}
                  onChange={(e) => handleFilterUpdate({ origemFilter: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  <option value="TODAS">Todas as Origens</option>
                  <option value="Interno">Interno</option>
                  <option value="Cliente">Cliente</option>
                  <option value="Fornecedor">Fornecedor</option>
                  <option value="Auditoria">Auditoria</option>
                  <option value="Processo de produção">Processo de produção</option>
                  <option value="Reclamação">Reclamação</option>
                  <option value="Devolução">Devolução</option>
                  <option value="Matéria-prima">Matéria-prima</option>
                  <option value="Insumo">Insumo</option>
                  <option value="Empresa/Parceiro">Empresa/Parceiro</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Gravidade</label>
                <select
                  value={gravidadeFilter}
                  onChange={(e) => handleFilterUpdate({ gravidadeFilter: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  <option value="TODAS">Todas as Gravidades</option>
                  <option value="Baixa">Baixa</option>
                  <option value="Média">Média</option>
                  <option value="Alta">Alta</option>
                  <option value="Crítica">Crítica</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Status do SLA (48h Úteis)</label>
                <select
                  value={slaFilter}
                  onChange={(e) => handleFilterUpdate({ slaFilter: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  <option value="TODOS">Todos os Prazos (SLA)</option>
                  <option value="DENTRO_DO_PRAZO">Dentro do Prazo</option>
                  <option value="PROXIMO_DO_VENCIMENTO">Próximo do Vencimento</option>
                  <option value="ATRASADO">Atrasado</option>
                  <option value="CONCLUIDO_NO_PRAZO">Concluído no Prazo</option>
                  <option value="CONCLUIDO_COM_ATRASO">Concluído com Atraso</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  handleLimparFiltros();
                  setIsMobileFilterSheetOpen(false);
                }}
                className="flex-1 py-3 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs cursor-pointer active:scale-98"
              >
                Limpar Filtros
              </button>
              <button
                type="button"
                onClick={() => setIsMobileFilterSheetOpen(false)}
                className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer active:scale-98 shadow-md shadow-emerald-600/20"
              >
                Aplicar
              </button>
            </div>
          </div>
        </>,
        document.body
      )}

    </div>
  );
};
