// src/components/nc_ac2/tabs/NcAc2ListaMestreTab.tsx
// Aba Unificada da Lista Mestre (Modo Lista 📋 | Modo Kanban 📌) da NCAC 2 Integrada

import React, { useState, useMemo } from 'react';
import { 
  NcAc2Record, 
  NcAc2Status, 
  NcAc2Severity, 
  NcAc2Department,
  NcAc2ListaView,
  NcAc2SubTab,
  NcAc2FiltrosState
} from '../../../types/ncAc2Types';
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
  Eye, 
  ChevronRight, 
  ChevronLeft, 
  FileSpreadsheet, 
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
  Sparkles
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { 
  addNcAc2Log, 
  isValidEvidenceUrl, 
  formatEvidenceUrl, 
  validarEncerramentoNc, 
  getExigenciasCriticidade,
  NcAc2FiltroTipoDado,
  isNcAc2TestRecord,
  filterNcAc2ByTipoDado,
  getEficaciaEAprovacaoStatus,
  STORAGE_KEY_NCAC2_FILTRO_TIPO
} from '../../../services/ncAc2Data';
import { getOrigemBadge } from './NcAc2AnalisesTab';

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
  filtroTipoDado?: NcAc2FiltroTipoDado;
  onSetFiltroTipoDado?: (tipo: NcAc2FiltroTipoDado) => void;
  filtrosAtivos?: NcAc2FiltrosState;
  onFiltrosChange?: (novosFiltros: NcAc2FiltrosState) => void;
  kpiNavigationIntent?: Partial<NcAc2FiltrosState> | null;
  onConsumeKpiNavigationIntent?: () => void;
  currentUser?: {
    name?: string;
    email?: string;
    role?: string;
  };
}

// 6 Colunas Oficiais do Kanban
interface KanbanColumnConfig {
  status: NcAc2Status;
  title: string;
  badgeBg: string;
  badgeText: string;
  borderTop: string;
}

const KANBAN_COLUNAS: KanbanColumnConfig[] = [
  {
    status: 'ABERTA',
    title: '1. Aberta',
    badgeBg: 'bg-amber-100 dark:bg-amber-950/70',
    badgeText: 'text-amber-800 dark:text-amber-300',
    borderTop: 'border-t-amber-500'
  },
  {
    status: 'EM ANÁLISE',
    title: '2. Em Investigação',
    badgeBg: 'bg-blue-100 dark:bg-blue-950/70',
    badgeText: 'text-blue-800 dark:text-blue-300',
    borderTop: 'border-t-blue-500'
  },
  {
    status: 'PLANO DE AÇÃO',
    title: '3. Plano de Ação',
    badgeBg: 'bg-purple-100 dark:bg-purple-950/70',
    badgeText: 'text-purple-800 dark:text-purple-300',
    borderTop: 'border-t-purple-500'
  },
  {
    status: 'EM EXECUÇÃO',
    title: '4. Em Execução',
    badgeBg: 'bg-indigo-100 dark:bg-indigo-950/70',
    badgeText: 'text-indigo-800 dark:text-indigo-300',
    borderTop: 'border-t-indigo-500'
  },
  {
    status: 'AGUARDANDO EFICÁCIA',
    title: '5. Aguardando Eficácia',
    badgeBg: 'bg-teal-100 dark:bg-teal-950/70',
    badgeText: 'text-teal-800 dark:text-teal-300',
    borderTop: 'border-t-teal-500'
  },
  {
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
  filtroTipoDado: propsFiltroTipoDado,
  onSetFiltroTipoDado,
  filtrosAtivos,
  onFiltrosChange,
  kpiNavigationIntent,
  onConsumeKpiNavigationIntent,
  currentUser
}) => {
  // Controle de segregação unificado: TODOS (inicial homologação) | OPERACIONAIS | TESTES
  const [filtroTipoDadoLocal, setFiltroTipoDadoLocal] = useState<NcAc2FiltroTipoDado>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_NCAC2_FILTRO_TIPO);
      if (saved && ['TODOS', 'OPERACIONAIS', 'TESTES'].includes(saved)) {
        return saved as NcAc2FiltroTipoDado;
      }
    } catch (_) {}
    return 'TODOS';
  });

  const filtroTipoDado = propsFiltroTipoDado || filtroTipoDadoLocal;
  const handleSelectTipoDado = (novo: NcAc2FiltroTipoDado) => {
    if (onSetFiltroTipoDado) onSetFiltroTipoDado(novo);
    setFiltroTipoDadoLocal(novo);
    try {
      localStorage.setItem(STORAGE_KEY_NCAC2_FILTRO_TIPO, novo);
    } catch (_) {}
  };
  const currentUserName = currentUser?.name || currentUser?.email?.split('@')[0] || 'Gestor da Qualidade';

  // Alternador de Visualização: 'LISTA' | 'KANBAN'
  const [viewMode, setViewMode] = useState<NcAc2ListaView>(initialView);

  // Estados de Filtros com suporte a persistência e consumo de atalhos
  const [searchTerm, setSearchTerm] = useState<string>(() => filtrosAtivos?.searchTerm || '');
  const [statusFilter, setStatusFilter] = useState<string>(() => filtrosAtivos?.statusFilter || initialFilterStatus || 'TODOS');
  const [origemFilter, setOrigemFilter] = useState<string>(() => filtrosAtivos?.origemFilter || initialFilterOrigem || 'TODAS');
  const [deptoFilter, setDeptoFilter] = useState<string>(() => filtrosAtivos?.deptoFilter || initialFilterDepto || 'TODOS');
  const [gravidadeFilter, setGravidadeFilter] = useState<string>(() => filtrosAtivos?.gravidadeFilter || 'TODAS');
  const [periodoFilter, setPeriodoFilter] = useState<string>(() => filtrosAtivos?.periodoFilter || 'TODOS');
  const [tipoDadoFilter, setTipoDadoFilter] = useState<NcAc2FiltroTipoDado>(() => filtrosAtivos?.tipoDadoFilter || filtroTipoDado || 'TODOS');
  const [planoFilter, setPlanoFilter] = useState<'todos' | 'em_andamento' | 'atrasadas' | 'proximos' | null>(() => filtrosAtivos?.planoFilter || null);

  // Consumir atalho disparado por KPI da Visão Geral (execução one-shot)
  React.useEffect(() => {
    if (kpiNavigationIntent) {
      if (kpiNavigationIntent.statusFilter !== undefined) setStatusFilter(kpiNavigationIntent.statusFilter);
      if (kpiNavigationIntent.origemFilter !== undefined) setOrigemFilter(kpiNavigationIntent.origemFilter);
      if (kpiNavigationIntent.deptoFilter !== undefined) setDeptoFilter(kpiNavigationIntent.deptoFilter);
      if (kpiNavigationIntent.gravidadeFilter !== undefined) setGravidadeFilter(kpiNavigationIntent.gravidadeFilter);
      if (kpiNavigationIntent.periodoFilter !== undefined) setPeriodoFilter(kpiNavigationIntent.periodoFilter);
      if (kpiNavigationIntent.searchTerm !== undefined) setSearchTerm(kpiNavigationIntent.searchTerm);
      if (kpiNavigationIntent.tipoDadoFilter !== undefined) setTipoDadoFilter(kpiNavigationIntent.tipoDadoFilter);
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
    const nextOrigem = patch.origemFilter !== undefined ? patch.origemFilter : origemFilter;
    const nextDepto = patch.deptoFilter !== undefined ? patch.deptoFilter : deptoFilter;
    const nextGravidade = patch.gravidadeFilter !== undefined ? patch.gravidadeFilter : gravidadeFilter;
    const nextPeriodo = patch.periodoFilter !== undefined ? patch.periodoFilter : periodoFilter;
    const nextTipo = patch.tipoDadoFilter !== undefined ? patch.tipoDadoFilter : tipoDadoFilter;
    const nextPlano = patch.planoFilter !== undefined ? patch.planoFilter : planoFilter;

    if (patch.searchTerm !== undefined) setSearchTerm(patch.searchTerm);
    if (patch.statusFilter !== undefined) setStatusFilter(patch.statusFilter);
    if (patch.origemFilter !== undefined) setOrigemFilter(patch.origemFilter);
    if (patch.deptoFilter !== undefined) setDeptoFilter(patch.deptoFilter);
    if (patch.gravidadeFilter !== undefined) setGravidadeFilter(patch.gravidadeFilter);
    if (patch.periodoFilter !== undefined) setPeriodoFilter(patch.periodoFilter);
    if (patch.tipoDadoFilter !== undefined) {
      setTipoDadoFilter(patch.tipoDadoFilter);
      if (onSetFiltroTipoDado) onSetFiltroTipoDado(patch.tipoDadoFilter);
    }
    if (patch.planoFilter !== undefined) setPlanoFilter(patch.planoFilter);

    if (onFiltrosChange) {
      onFiltrosChange({
        searchTerm: nextSearch,
        statusFilter: nextStatus,
        origemFilter: nextOrigem,
        deptoFilter: nextDepto,
        gravidadeFilter: nextGravidade,
        periodoFilter: nextPeriodo,
        tipoDadoFilter: nextTipo,
        planoFilter: nextPlano
      });
    }
  };

  // Limpeza de todos os filtros restaurando a visualização geral
  const handleLimparFiltros = () => {
    const limpos: NcAc2FiltrosState = {
      searchTerm: '',
      statusFilter: 'TODOS',
      origemFilter: 'TODAS',
      deptoFilter: 'TODOS',
      gravidadeFilter: 'TODAS',
      periodoFilter: 'TODOS',
      tipoDadoFilter: 'TODOS',
      planoFilter: null
    };
    setSearchTerm('');
    setStatusFilter('TODOS');
    setOrigemFilter('TODAS');
    setDeptoFilter('TODOS');
    setGravidadeFilter('TODAS');
    setPeriodoFilter('TODOS');
    setTipoDadoFilter('TODOS');
    setPlanoFilter(null);
    if (onSetFiltroTipoDado) onSetFiltroTipoDado('TODOS');
    if (onFiltrosChange) onFiltrosChange(limpos);
  };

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

    const temCausaRaiz = Boolean(
      r.cincoPorques?.causaRaizFinal?.trim() ||
      r.ishikawa?.cincoPorques?.causaRaizFinal?.trim() ||
      r.ishikawa?.causaRaizConclusiva?.trim()
    );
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

  // Base de registros conforme segregação ativa (com filtro por tipo de dado)
  const recordsDaVisao = useMemo(() => {
    return filterNcAc2ByTipoDado(records, tipoDadoFilter);
  }, [records, tipoDadoFilter]);

  // Contagens para o seletor de base
  const contagemTestes = useMemo(() => records.filter(isNcAc2TestRecord).length, [records]);
  const contagemOperacionais = useMemo(() => records.filter(r => !isNcAc2TestRecord(r)).length, [records]);

  // Registros de teste excluídos apenas pelo critério operacional com o status atual
  const registrosComStatusEmTestes = useMemo(() => {
    if (tipoDadoFilter !== 'OPERACIONAIS') return [];
    return records.filter(r => {
      if (!isNcAc2TestRecord(r)) return false;
      const st = getStatusReal(r);
      return statusFilter === 'TODOS' || st === statusFilter;
    });
  }, [records, tipoDadoFilter, statusFilter]);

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

      // Status
      const currentStatus = getStatusReal(r);

      const matchStatus = statusFilter === 'TODOS' || 
        currentStatus === statusFilter || 
        (statusFilter === 'EM ANÁLISE' && (currentStatus === 'EM ANÁLISE' || currentStatus === 'Aguardando Plano de Ação'));
      const matchOrigem = origemFilter === 'TODAS' || r.origem === origemFilter;
      const matchDepto = deptoFilter === 'TODOS' || r.departamento === deptoFilter;
      const matchGravidade = gravidadeFilter === 'TODAS' || r.gravidade === gravidadeFilter;

      // Período
      let matchPeriodo = true;
      if (periodoFilter !== 'TODOS' && r.dataAbertura) {
        const dataAberturaDate = new Date(r.dataAbertura);
        const diffDias = (hoje.getTime() - dataAberturaDate.getTime()) / (1000 * 60 * 60 * 24);

        if (periodoFilter === '30DIAS') matchPeriodo = diffDias <= 30;
        else if (periodoFilter === '90DIAS') matchPeriodo = diffDias <= 90;
        else if (periodoFilter === 'ANO') matchPeriodo = dataAberturaDate.getFullYear() === hoje.getFullYear();
      }

      // Filtro contextual de planos 5W2H
      let matchPlano = true;
      if (planoFilter === 'em_andamento') {
        matchPlano = (r.planos5W2H || []).some(p => p.status === 'Em Andamento');
      } else if (planoFilter === 'atrasadas') {
        const hojeStr = new Date().toISOString().split('T')[0];
        matchPlano = (r.planos5W2H || []).some(p => p.status !== 'Concluído' && p.whenDeadline && p.whenDeadline < hojeStr);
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

      return matchSearch && matchStatus && matchOrigem && matchDepto && matchGravidade && matchPeriodo && matchPlano;
    });
  }, [recordsDaVisao, searchTerm, statusFilter, origemFilter, deptoFilter, gravidadeFilter, periodoFilter, planoFilter]);

  // Exportar para Excel
  const handleExportExcel = () => {
    const exportData = filteredRecords.map(r => {
      const total5W2H = r.planos5W2H?.length || 0;
      const concluidos5W2H = r.planos5W2H?.filter(p => p.status === 'Concluído').length || 0;
      const maxRpn = r.fmea?.length ? Math.max(...r.fmea.map(f => f.rpn)) : 0;
      const causaRaizFinal = r.cincoPorques?.causaRaizFinal || r.ishikawa?.cincoPorques?.causaRaizFinal || r.ishikawa?.causaRaizConclusiva || 'Não concluída';
      const efSt = getEficaciaEAprovacaoStatus(r);

      return {
        'Número': r.numRegistro,
        'Tipo Dado': isNcAc2TestRecord(r) ? 'TESTE AUDITORIA' : 'OPERACIONAL',
        'Título': r.titulo || '-',
        'Tipo': r.tipo,
        'Data Abertura': r.dataAbertura,
        'Emitente': r.emitente,
        'Departamento': r.departamento,
        'Origem': r.origem,
        'Empresa / Parceiro': r.empresaOrigem || r.origemEmpresa || '-',
        'Lote Afetado': r.lote || r.quantidadeLoteAfetado || '-',
        'Quantidade': r.quantidade || '-',
        'Gravidade': r.gravidade,
        'Status Atual': r.status || r.workflowStage,
        'Descrição do Desvio': r.descricaoDesvio,
        'Ação Imediata (Contenção)': r.acaoImediataContencao,
        'Causa Raiz Homologada (5 Porquês / 6M)': causaRaizFinal,
        'FMEA (Qtd Itens)': r.fmea?.length || 0,
        'Maior NPR': maxRpn,
        'Ações 5W2H (Total)': total5W2H,
        'Ações Concluídas': concluidos5W2H,
        'Status Eficácia': efSt.labelEficacia,
        'Parecer Eficácia': r.eficacia?.parecer || '-',
        'Aprovação Liderança': r.aprovacao?.status || 'Não requerida'
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Lista Mestre NCAC');
    XLSX.writeFile(workbook, `NCAC2_Lista_Mestre_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  // Mover Estágio no Kanban
  const handleMudarStatusKanban = (record: NcAc2Record, targetStatus: NcAc2Status) => {
    const statusAnterior = record.status || 'ABERTA';
    if (statusAnterior === targetStatus) return;

    // Bloqueio de Segurança SGQ: Uma NC Encerrada NÃO pode voltar de fase pelo Kanban
    if (statusAnterior === 'ENCERRADA') {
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

    let targetStage = record.workflowStage;
    if (targetStatus === 'ABERTA') targetStage = 'aberto';
    else if (targetStatus === 'EM ANÁLISE') targetStage = 'analise_causa';
    else if (targetStatus === 'PLANO DE AÇÃO') targetStage = 'plano_5w2h';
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
    const currentStatus = record.status || 'ABERTA';
    const currentIndex = STATUS_PIPELINE.indexOf(currentStatus);
    if (currentIndex >= 0 && currentIndex < STATUS_PIPELINE.length - 1) {
      handleMudarStatusKanban(record, STATUS_PIPELINE[currentIndex + 1]);
    }
  };

  const handleMoverAnteriorKanban = (record: NcAc2Record) => {
    const currentStatus = record.status || 'ABERTA';
    if (currentStatus === 'ENCERRADA') {
      alert(`⛔ Bloqueio SGQ:\nA ocorrência ${record.numRegistro} está ENCERRADA e protegida.\nPara reabrir, utilize a tela de tratamento da ocorrência com a justificativa formal.`);
      return;
    }
    const currentIndex = STATUS_PIPELINE.indexOf(currentStatus);
    if (currentIndex > 0) {
      handleMudarStatusKanban(record, STATUS_PIPELINE[currentIndex - 1]);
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

  // Modais Homologados de Confirmação (Eliminação de confirm() e prompt() nativos)
  const [modalDeleteConfirm, setModalDeleteConfirm] = useState<{ isOpen: boolean; record: NcAc2Record | null }>({
    isOpen: false,
    record: null
  });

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
      `Título: "${rec.titulo}". Setor: ${rec.departamento}. Exclusão confirmada pelo operador.`,
      currentUserName,
      rec.id
    );

    setModalDeleteConfirm({ isOpen: false, record: null });
  };

  return (
    <div className="space-y-6">
      
      {/* BARRA SUPERIOR: ALTERNÂNCIA [LISTA | CARDS | KANBAN] + CONTROLES */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        
        {/* Seletor Oficial com 3 Formas de Visualizar a Mesma Base (Item 9) */}
        <div className="flex items-center space-x-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700">
          <button
            type="button"
            onClick={() => setViewMode('LISTA')}
            className={`flex items-center space-x-2 px-3 sm:px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              viewMode === 'LISTA'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <List className="w-4 h-4" />
            <span>LISTA</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('CARDS')}
            className={`flex items-center space-x-2 px-3 sm:px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              viewMode === 'CARDS'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>CARDS</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('KANBAN')}
            className={`flex items-center space-x-2 px-3 sm:px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              viewMode === 'KANBAN'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Columns3 className="w-4 h-4" />
            <span>KANBAN</span>
          </button>
        </div>

        {/* Botões de Ação Global: Exportar Excel e + NOVA OCORRÊNCIA (Item 5) */}
        <div className="flex items-center space-x-3">
          <button
            type="button"
            onClick={handleExportExcel}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center space-x-2 transition-colors cursor-pointer"
            title="Exportar dados filtrados para planilha Excel"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>Exportar Excel</span>
          </button>

          <button
            type="button"
            onClick={onOpenNewModal}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-bold flex items-center space-x-2 shadow-lg shadow-emerald-600/20 transition-all whitespace-nowrap cursor-pointer"
            title="Abertura rápida de uma nova ocorrência (mesmo fluxo da Visão Geral)"
          >
            <Plus className="w-4 h-4" />
            <span>+ NOVA OCORRÊNCIA</span>
          </button>
        </div>
      </div>

      {/* BARRA DE FILTROS COMPLETOS */}
      <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row items-center justify-between gap-3 text-xs">
        
        {/* Barra de Pesquisa */}
        <div className="relative flex-1 w-full md:w-auto">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Pesquisar por registro, título, emitente, desvio ou causa raiz..."
            value={searchTerm}
            onChange={(e) => handleFilterUpdate({ searchTerm: e.target.value })}
            className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:ring-1 focus:ring-emerald-500 text-xs"
          />
        </div>

        {/* Dropdowns de Filtro */}
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-end">

          {/* Filtro de Base / Tipo de Dado */}
          <select
            value={tipoDadoFilter}
            onChange={(e) => handleFilterUpdate({ tipoDadoFilter: e.target.value as NcAc2FiltroTipoDado })}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold outline-none"
            title="Filtrar por base de registros (Todas as ocorrências, Apenas operacionais ou Apenas testes)"
          >
            <option value="TODOS">Todas as Ocorrências ({records.length})</option>
            <option value="OPERACIONAIS">Apenas Operacionais ({contagemOperacionais})</option>
            <option value="TESTES">Apenas Testes Auditoria ({contagemTestes})</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => handleFilterUpdate({ statusFilter: e.target.value })}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold outline-none"
          >
            <option value="TODOS">Todos os Status</option>
            <option value="ABERTA">Aberta</option>
            <option value="EM ANÁLISE">Em Análise</option>
            <option value="Aguardando Plano de Ação">Aguardando Plano de Ação</option>
            <option value="PLANO DE AÇÃO">Plano de Ação</option>
            <option value="EM EXECUÇÃO">Em Execução</option>
            <option value="AGUARDANDO EFICÁCIA">Aguardando Eficácia</option>
            <option value="ENCERRADA">Encerrada</option>
          </select>

          <select
            value={origemFilter}
            onChange={(e) => handleFilterUpdate({ origemFilter: e.target.value })}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold outline-none"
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

          <select
            value={deptoFilter}
            onChange={(e) => handleFilterUpdate({ deptoFilter: e.target.value })}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold outline-none"
          >
            <option value="TODOS">Todos os Setores</option>
            {departamentosDisponiveis.map(dept => (
              <option key={dept} value={dept}>{dept}</option>
            ))}
          </select>

          <select
            value={gravidadeFilter}
            onChange={(e) => handleFilterUpdate({ gravidadeFilter: e.target.value })}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold outline-none"
          >
            <option value="TODAS">Todas Gravidades</option>
            <option value="Baixa">Baixa</option>
            <option value="Média">Média</option>
            <option value="Alta">Alta</option>
            <option value="Crítica">Crítica</option>
          </select>

          <select
            value={periodoFilter}
            onChange={(e) => handleFilterUpdate({ periodoFilter: e.target.value })}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold outline-none"
          >
            <option value="TODOS">Todo o Período</option>
            <option value="30DIAS">Últimos 30 dias</option>
            <option value="90DIAS">Últimos 90 dias</option>
            <option value="ANO">Este ano</option>
          </select>

          {/* Pill de filtro de planos se ativo */}
          {planoFilter && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-indigo-100 text-indigo-800 dark:bg-indigo-950/80 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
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

          {(searchTerm || statusFilter !== 'TODOS' || origemFilter !== 'TODAS' || deptoFilter !== 'TODOS' || gravidadeFilter !== 'TODAS' || periodoFilter !== 'TODOS' || tipoDadoFilter !== 'TODOS' || planoFilter !== null) && (
            <button
              type="button"
              onClick={handleLimparFiltros}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition cursor-pointer"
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
          
          {/* Tabela Desktop */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-semibold uppercase text-[10px] tracking-wider">
                  <th className="py-3 px-4">Registro / Título</th>
                  <th className="py-3 px-4">Data</th>
                  <th className="py-3 px-4">Setor</th>
                  <th className="py-3 px-4">Origem</th>
                  <th className="py-3 px-4 text-center">Gravidade</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-center">Plano 5W2H</th>
                  <th className="py-3 px-4 text-center">Eficácia</th>
                  <th className="py-3 px-4 text-right">Ações Rápidas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 px-4 text-center">
                      <p className="font-semibold text-slate-600 dark:text-slate-300">
                        {tipoDadoFilter === 'OPERACIONAIS'
                          ? 'Nenhuma Não Conformidade operacional encontrada para os filtros aplicados.'
                          : 'Nenhuma Não Conformidade encontrada para os filtros aplicados.'}
                      </p>
                      {tipoDadoFilter === 'OPERACIONAIS' && registrosComStatusEmTestes.length > 0 && (
                        <div className="mt-3 p-3 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 text-xs text-purple-900 dark:text-purple-200 max-w-md mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 shadow-xs">
                          <span className="text-left">
                            Existem <strong>{registrosComStatusEmTestes.length}</strong> registro(s) como <strong>TESTE AUDITORIA</strong> neste status.
                          </span>
                          <button
                            type="button"
                            onClick={() => handleFilterUpdate({ tipoDadoFilter: 'TODOS' })}
                            className="px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs transition cursor-pointer shrink-0"
                          >
                            Exibir Todos
                          </button>
                        </div>
                      )}
                      <div className="mt-3">
                        <button
                          type="button"
                          onClick={handleLimparFiltros}
                          className="px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold transition cursor-pointer"
                        >
                          Limpar Filtros
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map(rec => {
                    const totalPlanos = rec.planos5W2H?.length || 0;
                    const concluidosPlanos = rec.planos5W2H?.filter(p => p.status === 'Concluído').length || 0;
                    const isSelected = activeRecordId === rec.id;

                    return (
                      <tr 
                        key={rec.id}
                        className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors ${
                          isSelected ? 'bg-emerald-50/30 dark:bg-emerald-950/20' : ''
                        }`}
                      >
                        <td className="py-3 px-4 max-w-[260px]">
                          <div className="flex flex-col">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <button
                                type="button"
                                onClick={() => onOpenTratamento ? onOpenTratamento(rec) : (onOpenDossieModal ? onOpenDossieModal(rec) : onSelectRecord(rec.id))}
                                className="font-mono font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer text-left"
                                title="Abrir página de tratamento da Não Conformidade"
                              >
                                {rec.numRegistro}
                              </button>
                              {rec.osVinculadaNumero && (
                                <span className="inline-flex items-center gap-0.5 text-[9px] font-mono font-bold text-sky-700 dark:text-sky-300 bg-sky-100 dark:bg-sky-950/80 px-1 py-0.2 rounded border border-sky-300/40" title="Ordem de Serviço vinculada">
                                  🛠 {rec.osVinculadaNumero}
                                </span>
                              )}
                              {rec.equipamentoTag && (
                                <span className="inline-flex items-center gap-0.5 text-[9px] font-mono font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-1 py-0.2 rounded border border-slate-300/40" title={`Equipamento: ${rec.equipamentoTag} ${rec.equipamentoNome || ''}`}>
                                  ⚙️ {rec.equipamentoTag}
                                </span>
                              )}
                              {rec.emRevisao && (
                                <span className="inline-flex items-center gap-1 text-[9px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 px-1.5 py-0.2 rounded border border-amber-300/40" title={`Em Revisão por ${rec.revisaoResponsavel || 'Revisor'}`}>
                                  <AlertTriangle className="w-2.5 h-2.5 text-amber-600" />
                                  Em Revisão
                                </span>
                              )}
                              {isNcAc2TestRecord(rec) && (
                                <span className="inline-flex items-center gap-0.5 text-[9px] font-black uppercase tracking-wider bg-purple-100 text-purple-900 dark:bg-purple-950/80 dark:text-purple-300 px-1.5 py-0.2 rounded border border-purple-300 dark:border-purple-700" title="Registro de simulação identificado como TESTE AUDITORIA">
                                  TESTE AUDITORIA
                                </span>
                              )}
                              {(() => {
                                const validacao = validarEncerramentoNc(rec);
                                const temAtrasos = rec.planos5W2H?.some(p => p.status !== 'Concluído' && p.whenDeadline && p.whenDeadline < new Date().toISOString().split('T')[0]);
                                return (
                                  <>
                                    {temAtrasos && (
                                      <span className="inline-flex items-center gap-0.5 text-[9px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300 px-1.5 py-0.2 rounded border border-rose-300/40 animate-pulse" title="Existe ação 5W2H com prazo vencido">
                                        <Clock className="w-2.5 h-2.5 text-rose-600" />
                                        Atraso
                                      </span>
                                    )}
                                    {rec.aprovacao?.status === 'Aprovado' && (
                                      <span className="inline-flex items-center gap-0.5 text-[9px] font-bold bg-teal-100 text-teal-800 dark:bg-teal-950/80 dark:text-teal-300 px-1.5 py-0.2 rounded border border-teal-300/40" title={`Aprovado formalmente por ${rec.aprovacao.aprovador}`}>
                                        ✓ Aprovado
                                      </span>
                                    )}
                                    {rec.status !== 'ENCERRADA' && !validacao.podeEncerrar && validacao.bloqueios.length > 0 && (
                                      <span className="inline-flex items-center gap-0.5 text-[9px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-1 py-0.2 rounded border border-slate-300/40" title={`Pendências para encerramento: ${validacao.bloqueios.join('; ')}`}>
                                        {validacao.bloqueios.length} pendência{validacao.bloqueios.length > 1 ? 's' : ''}
                                      </span>
                                    )}
                                  </>
                                );
                              })()}
                            </div>
                            <span 
                              onClick={() => onOpenDossieModal ? onOpenDossieModal(rec) : onSelectRecord(rec.id)}
                              className="font-semibold text-slate-900 dark:text-white line-clamp-1 hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer transition-colors"
                              title="Clique para abrir detalhes completos"
                            >
                              {rec.titulo || rec.descricaoDesvio}
                            </span>
                            <div className="flex items-center gap-2 text-[10px] text-slate-400 flex-wrap">
                              <span>Emitente: {rec.emitente}</span>
                              {(rec.cincoPorques?.causaRaizFinal || rec.ishikawa?.cincoPorques?.causaRaizFinal || rec.ishikawa?.causaRaizConclusiva) && (
                                <>
                                  <span>•</span>
                                  <span className="font-semibold text-purple-700 dark:text-purple-300 flex items-center gap-1">
                                    <Sparkles className="w-2.5 h-2.5 text-purple-500" />
                                    <span className="truncate max-w-[200px]" title={rec.cincoPorques?.causaRaizFinal || rec.ishikawa?.cincoPorques?.causaRaizFinal || rec.ishikawa?.causaRaizConclusiva}>
                                      Causa: {rec.cincoPorques?.causaRaizFinal || rec.ishikawa?.cincoPorques?.causaRaizFinal || rec.ishikawa?.causaRaizConclusiva}
                                    </span>
                                  </span>
                                </>
                              )}
                              {rec.evidenciasAnexo && isValidEvidenceUrl(rec.evidenciasAnexo) && (
                                <>
                                  <span>•</span>
                                  <a 
                                    href={formatEvidenceUrl(rec.evidenciasAnexo)} 
                                    target="_blank" 
                                    rel="noopener noreferrer" 
                                    className="font-bold text-emerald-600 dark:text-emerald-400 hover:underline inline-flex items-center gap-0.5"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    Ver evidências 🔗
                                  </a>
                                </>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {rec.dataAbertura ? rec.dataAbertura.split('-').reverse().join('/') : '-'}
                        </td>

                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap font-medium">
                          <div>{rec.departamento}</div>
                          {rec.localEspecifico && (
                            <div className="text-[10px] text-slate-400 font-normal">📍 {rec.localEspecifico}</div>
                          )}
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap">
                          {(() => {
                            const ob = getOrigemBadge(rec.origem);
                            const emp = rec.empresaOrigem || rec.origemEmpresa;
                            return (
                              <div className="space-y-0.5">
                                <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold border ${ob.bgColor} ${ob.textColor} ${ob.borderColor}`} title={ob.desc}>
                                  {ob.label}
                                </span>
                                {emp && (
                                  <div className="text-[10px] text-slate-600 dark:text-slate-300 font-semibold truncate max-w-[130px]" title={emp}>
                                    {emp}
                                  </div>
                                )}
                                {(rec.lote || rec.quantidade) && (
                                  <div className="text-[9px] text-slate-400 font-mono">
                                    {rec.lote ? `Lote: ${rec.lote}` : ''} {rec.quantidade ? `(${rec.quantidade})` : ''}
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                        </td>

                        <td className="py-3 px-4 text-center">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            rec.gravidade === 'Crítica' ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300' :
                            rec.gravidade === 'Alta' ? 'bg-orange-100 text-orange-800 dark:bg-orange-950/70 dark:text-orange-300' :
                            rec.gravidade === 'Média' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300' :
                            'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                          }`}>
                            {rec.gravidade}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-center">
                          {(() => {
                            const stReal = getStatusReal(rec);
                            return (
                              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                stReal === 'Aguardando Plano de Ação' ? 'bg-purple-100 text-purple-900 dark:bg-purple-950/80 dark:text-purple-200 border border-purple-300 dark:border-purple-700 font-extrabold animate-pulse' :
                                stReal === 'ABERTA' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300' :
                                stReal === 'EM ANÁLISE' ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300' :
                                stReal === 'PLANO DE AÇÃO' ? 'bg-purple-100 text-purple-800 dark:bg-purple-950/70 dark:text-purple-300' :
                                stReal === 'EM EXECUÇÃO' ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300' :
                                stReal === 'AGUARDANDO EFICÁCIA' ? 'bg-teal-100 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300' :
                                'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                              }`}>
                                {stReal}
                              </span>
                            );
                          })()}
                        </td>

                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          <span className="font-semibold text-slate-700 dark:text-slate-300">
                            {concluidosPlanos}/{totalPlanos}
                          </span>
                          <span className="text-[10px] text-slate-400 block">ações</span>
                        </td>

                        <td className="py-3 px-4 text-center">
                          {(() => {
                            const efSt = getEficaciaEAprovacaoStatus(rec);

                            if (efSt.statusEficacia === 'Dispensada') {
                              return (
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-300 dark:border-slate-700" title="Eficácia formal dispensada pelo SGQ para esta criticidade">
                                  Dispensada
                                </span>
                              );
                            }

                            if (efSt.isPendenteAprovacaoLideranca) {
                              return (
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300 animate-pulse" title="Parecer de eficácia aprovado como eficaz • Pendente de homologação e aprovação formal da liderança">
                                  Eficaz (Aprovação Pendente)
                                </span>
                              );
                            }

                            return (
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                efSt.badgeVariant === 'success' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300' :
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

                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-1">
                          {/* Alternar Revisão (Item 15) */}
                          <button
                            type="button"
                            onClick={() => handleToggleRevisao(rec)}
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                              rec.emRevisao 
                                ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-300/50' 
                                : 'bg-slate-100 dark:bg-slate-800 hover:bg-amber-50 dark:hover:bg-amber-950/30 text-slate-500 hover:text-amber-600'
                            }`}
                            title={rec.emRevisao ? `Concluir Revisão (Responsável: ${rec.revisaoResponsavel || 'Revisor'})` : 'Colocar ocorrência em Revisão'}
                          >
                            <AlertTriangle className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => onSelectRecord(rec.id, 'analises')}
                            className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 text-indigo-600 dark:text-indigo-400 transition-colors cursor-pointer"
                            title="Abrir Análises (6M / FMEA)"
                          >
                            <GitFork className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => onSelectRecord(rec.id, 'plano_5w2h')}
                            className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 text-emerald-600 dark:text-emerald-400 transition-colors cursor-pointer"
                            title="Abrir Plano 5W2H"
                          >
                            <Target className="w-3.5 h-3.5" />
                          </button>

                          {onOpenDossieModal && (
                            <button
                              type="button"
                              onClick={() => onOpenDossieModal(rec)}
                              className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                              title="Visualizar Dossiê 8D / Detalhes Completos"
                            >
                              <FileText className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleDeleteWithConfirmation(rec)}
                            className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/50 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                            title="Excluir Definitivamente"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Cards Mobile na visualização LISTA */}
          <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
            {filteredRecords.length === 0 ? (
              <div className="p-8 text-center text-slate-400 italic text-xs">
                Nenhuma ocorrência encontrada.
              </div>
            ) : (
              filteredRecords.map(rec => (
              <div key={rec.id} className="p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span 
                      onClick={() => onOpenDossieModal ? onOpenDossieModal(rec) : onSelectRecord(rec.id)}
                      className="font-mono font-bold text-emerald-600 cursor-pointer hover:underline"
                    >
                      {rec.numRegistro}
                    </span>
                    {rec.osVinculadaNumero && (
                      <span className="text-[9px] font-mono font-bold text-sky-700 bg-sky-100 px-1 py-0.2 rounded">
                        🛠 {rec.osVinculadaNumero}
                      </span>
                    )}
                    {rec.equipamentoTag && (
                      <span className="text-[9px] font-mono font-bold text-slate-700 bg-slate-100 px-1 py-0.2 rounded">
                        ⚙️ {rec.equipamentoTag}
                      </span>
                    )}
                    {rec.emRevisao && (
                      <span className="text-[9px] font-bold bg-amber-100 text-amber-800 px-1 py-0.2 rounded">
                        Em Revisão
                      </span>
                    )}
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    rec.status === 'ABERTA' ? 'bg-amber-100 text-amber-800' :
                    rec.status === 'ENCERRADA' ? 'bg-emerald-100 text-emerald-800' :
                    'bg-blue-100 text-blue-800'
                  }`}>
                    {rec.status || 'ABERTA'}
                  </span>
                </div>

                <p 
                  onClick={() => onOpenDossieModal ? onOpenDossieModal(rec) : onSelectRecord(rec.id)}
                  className="font-semibold text-slate-900 dark:text-white cursor-pointer"
                >
                  {rec.titulo || rec.descricaoDesvio}
                </p>

                <div className="grid grid-cols-2 gap-2 text-slate-500 text-[11px]">
                  <span>Setor: <strong>{rec.departamento}{rec.localEspecifico ? ` (${rec.localEspecifico})` : ''}</strong></span>
                  <span>Gravidade: <strong>{rec.gravidade}</strong></span>
                  <span>Data: <strong>{rec.dataAbertura ? rec.dataAbertura.split('-').reverse().join('/') : '-'}</strong></span>
                  <span>Eficácia: <strong>{rec.eficacia?.status || 'Pendente'}</strong></span>
                </div>

                {rec.evidenciasAnexo && isValidEvidenceUrl(rec.evidenciasAnexo) && (
                  <div className="pt-1">
                    <a
                      href={formatEvidenceUrl(rec.evidenciasAnexo)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold text-emerald-600 dark:text-emerald-400 hover:underline text-[11px] inline-flex items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      Ver evidências 🔗
                    </a>
                  </div>
                )}

                <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => handleToggleRevisao(rec)}
                    className="p-1.5 rounded-lg bg-amber-50 text-amber-700"
                    title="Alternar Revisão"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectRecord(rec.id, 'analises')}
                    className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-600 font-semibold text-xs"
                  >
                    Análises
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectRecord(rec.id, 'plano_5w2h')}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold text-xs"
                  >
                    5W2H
                  </button>
                  {onOpenDossieModal && (
                    <button
                      type="button"
                      onClick={() => onOpenDossieModal(rec)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs"
                    >
                      Dossiê
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteWithConfirmation(rec)}
                    className="p-1.5 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )))}
          </div>

        </div>
      )}

      {/* ===================================================================== */}
      {/* 2. MODO: CARDS (Item 11 da Solicitação Oficial)                       */}
      {/* ===================================================================== */}
      {viewMode === 'CARDS' && (
        <div className="animate-fadeIn">
          {filteredRecords.length === 0 ? (
            <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-slate-400 italic text-xs">
              Nenhuma Não Conformidade encontrada com os filtros aplicados.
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
                  const temCausa = Boolean(
                    rec.cincoPorques?.causaRaizFinal?.trim() ||
                    rec.ishikawa?.cincoPorques?.causaRaizFinal?.trim() ||
                    rec.ishikawa?.causaRaizConclusiva?.trim()
                  );
                  if (!temCausa && (!rec.ishikawa?.categoriaPrincipal && categorias6MConfirmadas.length === 0)) {
                    return 'Investigar 6M / Ishikawa';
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

                return (
                  <div
                    key={rec.id}
                    onClick={() => onOpenTratamento ? onOpenTratamento(rec) : (onOpenDossieModal ? onOpenDossieModal(rec) : onSelectRecord(rec.id))}
                    className="group p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-emerald-500/60 shadow-xs hover:shadow-lg transition-all duration-200 flex flex-col justify-between cursor-pointer space-y-3 relative overflow-hidden text-xs"
                    title="Clique para abrir a página de tratamento desta Não Conformidade"
                  >
                    {/* Topo do Card: Número da NC + Badges */}
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="font-mono font-black text-xs text-emerald-600 dark:text-emerald-400 group-hover:underline">
                          {rec.numRegistro}
                        </span>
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
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            rec.gravidade === 'Crítica' ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300' :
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
                      <h4 className="font-bold text-xs text-slate-900 dark:text-white line-clamp-2 leading-snug group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                        {rec.titulo || rec.descricaoDesvio}
                      </h4>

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
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          stReal === 'Aguardando Plano de Ação' ? 'bg-purple-100 text-purple-900 dark:bg-purple-950/80 dark:text-purple-200 border border-purple-300 dark:border-purple-700 font-extrabold animate-pulse' :
                          stReal === 'ABERTA' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300' :
                          stReal === 'EM ANÁLISE' ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300' :
                          stReal === 'PLANO DE AÇÃO' ? 'bg-purple-100 text-purple-800 dark:bg-purple-950/70 dark:text-purple-300' :
                          stReal === 'EM EXECUÇÃO' ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300' :
                          stReal === 'AGUARDANDO EFICÁCIA' ? 'bg-teal-100 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300' :
                          'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                        }`}>
                          {stReal}
                        </span>
                      </div>
                    </div>

                    {/* Próxima Etapa Válida do Fluxo */}
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="text-slate-500 dark:text-slate-400 font-medium">Próxima Etapa:</span>
                        <span className={`px-2 py-0.5 rounded-md font-extrabold ${
                          proximaEtapaValida.includes('Aguardando') ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' :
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
            const recordsInColumn = filteredRecords.filter(r => {
              const currentStatus = r.status || (
                r.workflowStage === 'aberto' ? 'ABERTA' :
                r.workflowStage === 'analise_causa' ? 'EM ANÁLISE' :
                r.workflowStage === 'plano_5w2h' ? 'PLANO DE AÇÃO' :
                r.workflowStage === 'execucao' ? 'EM EXECUÇÃO' :
                r.workflowStage === 'validacao_eficacia' ? 'AGUARDANDO EFICÁCIA' :
                'ENCERRADA'
              );
              return currentStatus === col.status;
            });

            return (
              <div 
                key={col.status}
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

                        return (
                          <div 
                            key={rec.id}
                            onClick={() => onOpenTratamento ? onOpenTratamento(rec) : (onOpenDossieModal ? onOpenDossieModal(rec) : onSelectRecord(rec.id))}
                            className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm space-y-2.5 text-xs hover:border-emerald-500/50 hover:shadow-md transition-all cursor-pointer group"
                            title="Clique para abrir o tratamento desta Não Conformidade"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-[11px] group-hover:underline">
                                {rec.numRegistro}
                              </span>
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
                                <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold ${
                                  rec.gravidade === 'Crítica' ? 'bg-rose-100 text-rose-800' :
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

                            <h6 className="font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                              {rec.titulo || rec.descricaoDesvio}
                            </h6>

                            {/* Origem e Causa Raiz */}
                            {(() => {
                              const ob = getOrigemBadge(rec.origem);
                              const emp = rec.empresaOrigem || rec.origemEmpresa;
                              const causa = rec.cincoPorques?.causaRaizFinal || rec.ishikawa?.cincoPorques?.causaRaizFinal || rec.ishikawa?.causaRaizConclusiva;
                              return (
                                <div className="space-y-1">
                                  <div className="flex items-center gap-1 flex-wrap">
                                    <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold border ${ob.bgColor} ${ob.textColor} ${ob.borderColor}`}>
                                      {ob.label}
                                    </span>
                                    {emp && (
                                      <span className="text-[9px] text-slate-500 dark:text-slate-400 font-semibold truncate max-w-[110px]" title={emp}>
                                        {emp}
                                      </span>
                                    )}
                                    {rec.lote && (
                                      <span className="text-[9px] text-slate-400 font-mono">
                                        Lote: {rec.lote}
                                      </span>
                                    )}
                                  </div>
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
                              const temCausa = Boolean(
                                rec.cincoPorques?.causaRaizFinal?.trim() ||
                                rec.ishikawa?.cincoPorques?.causaRaizFinal?.trim() ||
                                rec.ishikawa?.causaRaizConclusiva?.trim()
                              );
                              const proximaAcao = temCausa && totalPlanos === 0 ? 'Criar plano 5W2H' : null;

                              return (
                                <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800 space-y-1">
                                  <div className="flex items-center justify-between text-[10px]">
                                    <span className="text-slate-500 dark:text-slate-400">Status:</span>
                                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                                      stReal === 'Aguardando Plano de Ação' ? 'bg-purple-100 text-purple-900 dark:bg-purple-950/80 dark:text-purple-200 border border-purple-300 font-extrabold animate-pulse' :
                                      stReal === 'ABERTA' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300' :
                                      stReal === 'EM ANÁLISE' ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300' :
                                      stReal === 'PLANO DE AÇÃO' ? 'bg-purple-100 text-purple-800 dark:bg-purple-950/70 dark:text-purple-300' :
                                      stReal === 'EM EXECUÇÃO' ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300' :
                                      stReal === 'AGUARDANDO EFICÁCIA' ? 'bg-teal-100 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300' :
                                      'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                                    }`}>
                                      {stReal}
                                    </span>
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
                                disabled={col.status === 'ABERTA' || col.status === 'ENCERRADA'}
                                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-700 disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed"
                                title={col.status === 'ENCERRADA' ? 'NC encerrada: utilize a reabertura formal na tela de tratamento' : 'Mover para fase anterior'}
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
                                  className={`p-1 rounded text-[10px] transition cursor-pointer ${
                                    rec.emRevisao ? 'text-amber-600 font-bold' : 'text-slate-400 hover:text-amber-600'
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
                                      title="Dossiê 8D"
                                    >
                                      8D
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
                                disabled={col.status === 'ENCERRADA'}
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

      {/* MODAL HOMOLOGADO: EXCLUSÃO DEFINITIVA DE OCORRÊNCIA NC/AC */}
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

            <p className="text-xs text-rose-600 dark:text-rose-400 leading-relaxed font-medium">
              Atenção: Esta ação é definitiva e removerá a ocorrência, seus planos de ação vinculados e análises do banco de dados. Um registro de exclusão será lançado na auditoria.
            </p>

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
                className={`px-4 py-2 text-xs font-bold text-white rounded-xl flex items-center gap-1.5 shadow-sm cursor-pointer ${
                  modalRevisaoConfirm.isRemover 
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

    </div>
  );
};
