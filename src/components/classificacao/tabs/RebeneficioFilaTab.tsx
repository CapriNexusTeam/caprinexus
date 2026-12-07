import React, { useState, useMemo, useRef, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { GuiaRebeneficio, GuiaStatus, ReorderDetalhe, ProducaoApontamento, FilaLog } from '../types';
import { GuiaModal } from '../components/GuiaModal';
import { GuiaDetalhesTempoModal } from '../components/GuiaDetalhesTempoModal';
import { formatarDataBr, formatarDataHoraBR, formatarTerminoGuia, obterTimeConclusaoGuia, somarDias, getHojeStr, parseExcelDate, calcularMediaProducao30DiasOficial, normalizarDataParaIso, calcularMapaPrevisoesFila, obterAspectoBadgeStyle, OPCOES_ASPECTO_PADRAO, normalizarNomeCliente } from '../calculations';
import { 
  Plus, 
  Search, 
  FileSpreadsheet, 
  Download, 
  Upload, 
  Edit3, 
  Trash2, 
  PlayCircle, 
  CheckCircle2, 
  Clock, 
  Layers,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  GripVertical,
  AlertTriangle,
  ArrowUpDown,
  Lock,
  Unlock,
  KeyRound,
  Eye,
  EyeOff,
  Check,
  X,
  Filter,
  AlertCircle,
  Copy,
  History,
  RotateCcw,
  Calendar,
  RefreshCw
} from 'lucide-react';

import { ItemCadastroFila, loadStoredDepositantes, loadStoredAspectos } from '../cadastrosData';
import { useNotify } from '../../../context/NotificationContext';
import { useAuth, syncFirebaseAuthSession } from '../../../context/AuthContext';
import { db } from '../../../services/firebaseConfig';
import { fetchCollectionFromTurso, batchSaveCollectionDocsToTurso } from '../../../services/tursoService';
import { FilaLogAcao } from '../types';

// Senha oficial única para operações restritas na Fila
const FILA_SECURITY_PASSWORD = '3Amcfrenadacg';

interface RebeneficioFilaTabProps {
  guias: GuiaRebeneficio[];
  apontamentos?: ProducaoApontamento[];
  logs?: FilaLog[];
  themeColor?: 'amber' | 'cyan' | 'emerald';
  depositantesCadastrados?: ItemCadastroFila[];
  aspectosCadastrados?: ItemCadastroFila[];
  onAddGuia: (guia: Omit<GuiaRebeneficio, 'id'>) => void;
  onBatchAddGuias: (guias: Omit<GuiaRebeneficio, 'id'>[]) => Promise<void> | void;
  onUpdateGuia: (guia: GuiaRebeneficio) => void;
  onDeleteGuia: (id: string) => void;
  onStatusChange: (id: string, status: GuiaStatus) => void;
  onReorderGuias?: (guias: GuiaRebeneficio[], detalheMovimento?: ReorderDetalhe) => void;
  onRegistrarLog?: (acao: FilaLogAcao, titulo: string, detalhes?: string) => void;
  operacaoNome?: string;
  operacaoTipo?: 'RECEBIMENTO' | 'EXPEDICAO' | 'REBENEFICIO';
  subTipo?: 'MERCADO_INTERNO' | 'EXPORTACAO';
}

export const RebeneficioFilaTab: React.FC<RebeneficioFilaTabProps> = ({
  guias,
  apontamentos = [],
  logs = [],
  themeColor = 'amber',
  depositantesCadastrados,
  aspectosCadastrados,
  onAddGuia,
  onBatchAddGuias,
  onUpdateGuia,
  onDeleteGuia,
  onStatusChange,
  onReorderGuias,
  onRegistrarLog,
  operacaoNome = 'Rebenefício',
  operacaoTipo,
  subTipo
}) => {
  const isExpedicao = operacaoNome === 'Expedição' || operacaoNome === 'Mercado Interno' || operacaoNome === 'Exportação' || operacaoTipo === 'EXPEDICAO';
  const isRecebimento = operacaoNome === 'Recebimento' || operacaoTipo === 'RECEBIMENTO';

  const nomeFila = isExpedicao 
    ? (operacaoNome === 'Mercado Interno' ? 'Fila de Expedição — Mercado Interno' : operacaoNome === 'Exportação' ? 'Fila de Expedição — Exportação' : 'Fila de Expedição')
    : isRecebimento 
      ? 'Fila de Recebimento' 
      : 'Fila de Maquinação';

  const labelStatusEmExecucao = isExpedicao ? 'Em Expedição' : isRecebimento ? 'Em Descarga' : 'Em Maquinação';
  const labelGuiaTipo = isExpedicao ? 'expedição' : isRecebimento ? 'recebimento' : 'rebenefício';
  // Média Oficial Calculada dos últimos 30 dias corridos a partir EXCLUSIVAMENTE dos apontamentos da aba "Produtividade do Dia"
  const producaoMediaOficial = useMemo(() => {
    return calcularMediaProducao30DiasOficial(apontamentos).mediaDiaria;
  }, [apontamentos]);
  // Listas ativas de Depositantes e Aspectos
  const depositantesAtivos = useMemo(() => {
    if (depositantesCadastrados && depositantesCadastrados.length > 0) {
      return depositantesCadastrados.filter(d => d.ativo).map(d => d.nome);
    }
    return loadStoredDepositantes().filter(d => d.ativo).map(d => d.nome);
  }, [depositantesCadastrados]);

  const aspectosAtivos = useMemo(() => {
    if (aspectosCadastrados && aspectosCadastrados.length > 0) {
      return aspectosCadastrados.filter(a => a.ativo).map(a => a.nome);
    }
    return loadStoredAspectos().filter(a => a.ativo).map(a => a.nome);
  }, [aspectosCadastrados]);

  const [viewMode, setViewMode] = useState<'ativa' | 'historico'>('ativa');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Fila' | 'Todos' | GuiaStatus>('Fila');
  const [histDepositanteFilter, setHistDepositanteFilter] = useState<string>('Todos');
  const [histAspectoFilter, setHistAspectoFilter] = useState<string>('Todos');
  const [histDataInicial, setHistDataInicial] = useState<string>('');
  const [histDataFinal, setHistDataFinal] = useState<string>('');
  const [histTipoServicoFilter, setHistTipoServicoFilter] = useState<string>('Todas');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingGuia, setEditingGuia] = useState<GuiaRebeneficio | null>(null);
  const [isExcelMenuOpen, setIsExcelMenuOpen] = useState(false);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [guiaDetalhesTempo, setGuiaDetalhesTempo] = useState<GuiaRebeneficio | null>(null);

  const { notify } = useNotify();
  const { user } = useAuth();
  const [isSyncingFirestoreLegacy, setIsSyncingFirestoreLegacy] = useState(false);
  const [legacySyncReport, setLegacySyncReport] = useState<string | null>(null);

  // 1. Confirmação obrigatória de alteração de Aspecto
  const [pendingAspectoChange, setPendingAspectoChange] = useState<{
    guia: GuiaRebeneficio;
    aspectoAnterior: string;
    novoAspecto: string;
  } | null>(null);
  const [isSavingAspecto, setIsSavingAspecto] = useState(false);

  // 2. Seleção exclusiva na coluna Quantidade de Sacas para soma automática por passagem de mouse / arraste e Ctrl
  const [selectedSacasGuiaIds, setSelectedSacasGuiaIds] = useState<string[]>([]);
  const [isSelectingSacasDrag, setIsSelectingSacasDrag] = useState(false);
  const [sacasDragStartIndex, setSacasDragStartIndex] = useState<number | null>(null);
  const [sacasDragInitialSelection, setSacasDragInitialSelection] = useState<string[]>([]);
  const [isCtrlActive, setIsCtrlActive] = useState(false);
  const sacasHasDraggedRef = useRef(false);

  const handleAspectoSelectChange = (guia: GuiaRebeneficio, novoAspectoValue: string) => {
    const aspectoAtual = guia.aspecto || '';
    const novoAspectoNormalizado = novoAspectoValue || '';

    // Se o valor for idêntico ao atual, não abre confirmação
    if (novoAspectoNormalizado === aspectoAtual) {
      return;
    }

    // Abre modal de confirmação ANTES de persistir
    setPendingAspectoChange({
      guia,
      aspectoAnterior: aspectoAtual,
      novoAspecto: novoAspectoNormalizado
    });
  };

  const handleCancelAspectoChange = () => {
    setPendingAspectoChange(null);
  };

  const handleConfirmAspectoChange = async () => {
    if (!pendingAspectoChange) return;
    const { guia, aspectoAnterior, novoAspecto } = pendingAspectoChange;

    setIsSavingAspecto(true);
    try {
      const updatedGuia: GuiaRebeneficio = {
        ...guia,
        aspecto: novoAspecto || undefined,
        atualizadoEm: new Date().toISOString()
      };

      await Promise.resolve(onUpdateGuia(updatedGuia));

      if (onRegistrarLog) {
        onRegistrarLog(
          'EDICAO',
          `Alteração de Aspecto: Guia ${guia.numeroGuia}`,
          `Aspecto alterado de "${aspectoAnterior || 'Sem aspecto'}" para "${novoAspecto || 'Sem aspecto'}" | Depositante: ${guia.depositante}`
        );
      }

      notify.success({
        title: 'Aspecto Atualizado',
        message: 'Aspecto atualizado com sucesso.'
      });

      setPendingAspectoChange(null);
    } catch (error) {
      console.error('Erro ao atualizar aspecto:', error);
      notify.error({
        title: 'Falha na Alteração',
        message: 'Não foi possível alterar o Aspecto. Tente novamente.'
      });
      setPendingAspectoChange(null);
    } finally {
      setIsSavingAspecto(false);
    }
  };

  const toggleSacasSelection = (guiaId: string) => {
    setSelectedSacasGuiaIds(prev =>
      prev.includes(guiaId) ? prev.filter(id => id !== guiaId) : [...prev, guiaId]
    );
  };

  const clearSacasSelection = () => {
    setSelectedSacasGuiaIds([]);
    setIsSelectingSacasDrag(false);
    setSacasDragStartIndex(null);
    setSacasDragInitialSelection([]);
    sacasHasDraggedRef.current = false;
  };

  // Clique simples / com Ctrl para somar linhas avulsas
  const handleSacasClick = (guiaId: string, rowIndex: number, e: React.MouseEvent) => {
    e.stopPropagation();
    // Se o usuário realizou um gesto de arraste, não inverte a seleção no mouseup
    if (sacasHasDraggedRef.current) {
      sacasHasDraggedRef.current = false;
      return;
    }

    const isCtrlOrCmd = e.ctrlKey || e.metaKey || isCtrlActive;
    if (isCtrlOrCmd) {
      // Segurando Ctrl: adiciona ou remove esta guia da soma
      setSelectedSacasGuiaIds(prev =>
        prev.includes(guiaId) ? prev.filter(id => id !== guiaId) : [...prev, guiaId]
      );
    } else {
      // Sem Ctrl: seleciona somente este número (ou desmarca se já for o único)
      setSelectedSacasGuiaIds(prev =>
        (prev.length === 1 && prev[0] === guiaId) ? [] : [guiaId]
      );
    }
  };

  // Início do gesto de seleção/arraste na coluna de sacas
  const handleSacasMouseDown = (guiaId: string, rowIndex: number, e: React.MouseEvent) => {
    if (e.button !== 0) return; // apenas botão esquerdo principal

    const isCtrlOrCmd = e.ctrlKey || e.metaKey || isCtrlActive;
    setIsSelectingSacasDrag(true);
    setSacasDragStartIndex(rowIndex);
    sacasHasDraggedRef.current = false;

    // Guarda a seleção prévia para acumular em caso de arraste com Ctrl
    setSacasDragInitialSelection(isCtrlOrCmd ? [...selectedSacasGuiaIds] : []);
  };

  // Arraste contínuo do mouse passando sobre outras linhas na coluna de sacas
  const handleSacasMouseEnter = (guiaId: string, rowIndex: number, e: React.MouseEvent) => {
    if (!isSelectingSacasDrag || sacasDragStartIndex === null) return;
    if (e.buttons !== 1) {
      setIsSelectingSacasDrag(false);
      setSacasDragStartIndex(null);
      return;
    }

    if (rowIndex !== sacasDragStartIndex) {
      sacasHasDraggedRef.current = true;
    }

    const minIdx = Math.min(sacasDragStartIndex, rowIndex);
    const maxIdx = Math.max(sacasDragStartIndex, rowIndex);

    const sweptIds = filteredGuias
      .slice(minIdx, maxIdx + 1)
      .map(g => g.id);

    const isCtrlOrCmd = e.ctrlKey || e.metaKey || isCtrlActive;
    if (isCtrlOrCmd) {
      const combined = Array.from(new Set([...sacasDragInitialSelection, ...sweptIds]));
      setSelectedSacasGuiaIds(combined);
    } else {
      setSelectedSacasGuiaIds(sweptIds);
    }
  };

  // Finalização do arraste global em window mouseup
  useEffect(() => {
    const handleWindowMouseUp = () => {
      if (isSelectingSacasDrag) {
        setIsSelectingSacasDrag(false);
        setSacasDragStartIndex(null);
      }
    };
    window.addEventListener('mouseup', handleWindowMouseUp);
    return () => window.removeEventListener('mouseup', handleWindowMouseUp);
  }, [isSelectingSacasDrag]);

  // Rastreamento contínuo da tecla Ctrl/Meta e atalho Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Control' || e.key === 'Meta') {
        setIsCtrlActive(true);
      }
      if (e.key === 'Escape') {
        clearSacasSelection();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Control' || e.key === 'Meta') {
        setIsCtrlActive(false);
      }
    };

    const handleBlur = () => {
      setIsCtrlActive(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, []);

  // Proteção por senha no botão Planilha Excel (.xlsx)
  const [isExcelUnlocked, setIsExcelUnlocked] = useState(false);
  const [isExcelPasswordModalOpen, setIsExcelPasswordModalOpen] = useState(false);
  const [excelPasswordInput, setExcelPasswordInput] = useState('');
  const [excelPasswordError, setExcelPasswordError] = useState(false);
  const [showExcelPassword, setShowExcelPassword] = useState(false);

  const isHistoricoView = viewMode === 'historico' || statusFilter === 'Concluído';

  // Paginação da tabela (50 registros no Histórico Geral; 12 na Fila Ativa)
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = isHistoricoView ? 50 : 12;

  // Estado para Confirmação de Alteração da Ordem na Fila (Dupla Confirmação: Passo 1 e Passo 2)
  const [pendingReorder, setPendingReorder] = useState<{
    fromIdx: number;
    toIdx: number;
    guiaNumero: string;
    depositante: string;
    fromPos: number;
    toPos: number;
    step: 1 | 2;
  } | null>(null);

  // Estado para Definição Direta de Posição ao Clicar na Mãozinha / Posição
  const [guiaToReposition, setGuiaToReposition] = useState<{
    guia: GuiaRebeneficio;
    currentPos: number;
    targetPos: number;
    globalIdx: number;
  } | null>(null);

  // Estado para Confirmação de Exclusão Segura (Dupla Confirmação: Passo 1 palavra-chave, Passo 2 confirmação explícita)
  const [guiaToDelete, setGuiaToDelete] = useState<GuiaRebeneficio | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteStep, setDeleteStep] = useState<1 | 2>(1);

  // Estado para Confirmação de Edição Segura (Passo 1 digitando "EDITAR")
  const [guiaToEditPrompt, setGuiaToEditPrompt] = useState<GuiaRebeneficio | null>(null);
  const [editConfirmText, setEditConfirmText] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const excelMenuRef = useRef<HTMLDivElement>(null);

  // Fecha o menu de Excel ao clicar fora
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (excelMenuRef.current && !excelMenuRef.current.contains(e.target as Node)) {
        setIsExcelMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const [sortDataEnvio, setSortDataEnvio] = useState<'none' | 'asc' | 'desc'>('none');

  // Normalização de status para garantir consistência total nos filtros
  const normalizarStatus = (st?: string): GuiaStatus => {
    if (!st) return 'Pendente';
    const s = st.trim().toLowerCase();
    if (s.includes('exec') || s.includes('andamento')) return 'Em execução';
    if (s.includes('paus')) return 'Pausado';
    if (s.includes('conclu') || s.includes('final')) return 'Concluído';
    if (s.includes('cancel')) return 'Cancelado';
    return 'Pendente';
  };

  const obterDataTerminoIsoLocal = (g: GuiaRebeneficio): string => {
    if (g.dataTermino) {
      const iso = normalizarDataParaIso(g.dataTermino, g.numeroGuia);
      if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
    }
    if (g.concluidaEm) {
      const raw = String(g.concluidaEm).trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
      const d = new Date(raw);
      if (!isNaN(d.getTime())) {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
      }
    }
    if (g.previsaoTermino) {
      const iso = normalizarDataParaIso(g.previsaoTermino, g.numeroGuia);
      if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
    }
    return '';
  };

  const hasActiveHistFilters = Boolean(
    searchTerm.trim() ||
    histDepositanteFilter !== 'Todos' ||
    histAspectoFilter !== 'Todos' ||
    histDataInicial ||
    histDataFinal ||
    histTipoServicoFilter !== 'Todas'
  );

  const handleClearHistFilters = () => {
    setSearchTerm('');
    setHistDepositanteFilter('Todos');
    setHistAspectoFilter('Todos');
    setHistDataInicial('');
    setHistDataFinal('');
    setHistTipoServicoFilter('Todas');
    setCurrentPage(1);
  };

  const handleSwitchViewMode = (mode: 'ativa' | 'historico') => {
    setViewMode(mode);
    setStatusFilter(mode === 'historico' ? 'Concluído' : 'Fila');
    setCurrentPage(1);
  };

  const handleImportLegacyFromFirestore = async () => {
    if (isSyncingFirestoreLegacy) return;
    setIsSyncingFirestoreLegacy(true);
    setLegacySyncReport(null);
    try {
      if (user) {
        try {
          await syncFirebaseAuthSession(user);
        } catch (authErr) {
          console.warn('[Rebeneficio Legacy Import] Aviso ao sincronizar sessão Firebase Auth:', authErr);
        }
      }

      const candidateCollections = [
        'rebeneficio_guias',
        'fila_rebeneficio',
        'guias_rebeneficio',
        'classificacao_fila',
        'rebeneficio_historico'
      ];

      const foundRaw: Array<{ collection: string; id: string; data: any }> = [];
      const errors: string[] = [];

      for (const colName of candidateCollections) {
        try {
          const snap = await db.collection(colName).get();
          if (!snap.empty) {
            snap.docs.forEach(docSnap => {
              const d = docSnap.data() || {};
              foundRaw.push({ collection: colName, id: docSnap.id, data: d });
            });
          }
        } catch (colErr: any) {
          errors.push(`${colName}: ${colErr?.code || colErr?.message || 'erro'}`);
        }
      }

      // Ler base atual do Turso para garantir idempotência absoluta (sem sobrescrever/duplicar)
      const tursoExisting = await fetchCollectionFromTurso<GuiaRebeneficio>('rebeneficio_guias', 5000);
      const existingIds = new Set<string>(tursoExisting.map(g => String(g.id || '').trim()).filter(Boolean));
      const existingNumeros = new Set<string>([
        'RC078526',
        'CEV078226',
        'TRC528926',
        'VEP078626',
        'RC078426',
        ...tursoExisting.map(g => String(g.numeroGuia || '').trim().toUpperCase()).filter(Boolean)
      ]);

      const toImport: Array<{ docId: string; payload: any }> = [];
      let skippedCount = 0;

      for (const item of foundRaw) {
        const d = item.data || {};
        const docId = String(d.id || item.id || '').trim();
        const numeroGuia = String(d.numeroGuia || d.numero_guia || '').trim();
        const numeroNorm = numeroGuia.toUpperCase();

        if (!docId || (!numeroGuia && !d.depositante)) {
          continue;
        }
        if (existingIds.has(docId) || (numeroNorm && existingNumeros.has(numeroNorm))) {
          skippedCount++;
          continue;
        }

        existingIds.add(docId);
        if (numeroNorm) existingNumeros.add(numeroNorm);

        const payload: GuiaRebeneficio = {
          ...d,
          id: docId,
          numeroGuia: numeroGuia || docId,
          depositante: String(d.depositante || '').trim() || 'SEM DEPOSITANTE',
          quantidadeSacas: Number(d.quantidadeSacas ?? d.qtd_sacas ?? d.sacas ?? 0) || 0,
          status: normalizarStatus(d.status),
          dataEnvio: String(d.dataEnvio || d.data_envio || d.criadoEm || '').slice(0, 10) || getHojeStr(),
          previsaoTermino: d.previsaoTermino || d.data_prev_termino || undefined,
          dataTermino: d.dataTermino || d.data_termino || undefined,
          observacoes: d.observacoes || undefined,
          aspecto: d.aspecto || undefined,
          certificado: d.certificado || undefined,
          criadoEm: d.criadoEm || new Date().toISOString()
        };

        toImport.push({ docId, payload });
      }

      if (toImport.length > 0) {
        const ok = await batchSaveCollectionDocsToTurso('rebeneficio_guias', toImport);
        if (!ok) {
          throw new Error('Falha ao gravar guias inéditas no Turso.');
        }
        const msg = `Firestore: ${foundRaw.length} encontrada(s) | ${toImport.length} guia(s) inédita(s) importada(s) para o Turso | ${skippedCount} já existente(s) preservada(s).`;
        setLegacySyncReport(msg);
        notify.success({ title: 'Importação Concluída', message: msg });
        window.dispatchEvent(new CustomEvent('capri:turso-sync-refresh'));
      } else {
        const errSuffix = errors.length > 0 && foundRaw.length === 0 ? ` (Erros: ${errors.join('; ')})` : '';
        const msg = `Firestore: ${foundRaw.length} encontrada(s) | 0 guia(s) inédita(s) para importar | ${skippedCount} já existente(s) no Turso.${errSuffix}`;
        setLegacySyncReport(msg);
        notify.info({ title: 'Auditoria Firestore Concluída', message: msg });
      }
    } catch (err: any) {
      const msg = `Erro na leitura/importação do Firestore: ${err?.message || 'Falha inesperada'}`;
      setLegacySyncReport(msg);
      notify.error({ title: 'Falha na Importação', message: msg });
    } finally {
      setIsSyncingFirestoreLegacy(false);
    }
  };

  const depositantesHistorico = useMemo(() => {
    const set = new Set<string>();
    guias.forEach(g => {
      if (normalizarStatus(g.status) === 'Concluído' && g.depositante?.trim()) {
        set.add(g.depositante.trim());
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [guias]);

  const aspectosHistorico = useMemo(() => {
    const set = new Set<string>(['Bica', 'Peliculado']);
    guias.forEach(g => {
      if (normalizarStatus(g.status) === 'Concluído' && g.aspecto?.trim()) {
        set.add(g.aspecto.trim());
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [guias]);

  // Filtragem e Ordenação das guias
  const filteredGuias = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const list = guias.filter(g => {
      const matchSearch =
        !term ||
        g.depositante.toLowerCase().includes(term) ||
        g.numeroGuia.toLowerCase().includes(term) ||
        (g.certificado && g.certificado.toLowerCase().includes(term)) ||
        (g.observacoes && g.observacoes.toLowerCase().includes(term));

      const normStatus = normalizarStatus(g.status);
      let matchStatus = true;
      if (isHistoricoView) {
        matchStatus = normStatus === 'Concluído';
      } else if (statusFilter === 'Fila') {
        matchStatus = normStatus === 'Em execução' || normStatus === 'Pendente' || normStatus === 'Pausado';
      } else if (statusFilter === 'Todos') {
        matchStatus = true;
      } else {
        matchStatus = normStatus === statusFilter;
      }

      if (!matchSearch || !matchStatus) return false;

      if (isHistoricoView) {
        if (histDepositanteFilter !== 'Todos' && (g.depositante || '').trim().toLowerCase() !== histDepositanteFilter.trim().toLowerCase()) {
          return false;
        }

        if (histAspectoFilter !== 'Todos') {
          const asp = (g.aspecto || '').trim().toLowerCase();
          if (asp !== histAspectoFilter.trim().toLowerCase()) return false;
        }

        if (histDataInicial || histDataFinal) {
          const dataTerminoIso = obterDataTerminoIsoLocal(g);
          if (!dataTerminoIso) return false;
          if (histDataInicial && dataTerminoIso < histDataInicial) return false;
          if (histDataFinal && dataTerminoIso > histDataFinal) return false;
        }

        if (histTipoServicoFilter !== 'Todas') {
          const obsNorm = (g.observacoes || '').toLowerCase();
          if (histTipoServicoFilter === 'Limpeza Padrão') {
            const isPadrao =
              g.tipoLimpezaQualidade === 'padrao' ||
              (g.necessarioLimparLinha && g.tipoLimpezaQualidade !== 'completa') ||
              (obsNorm.includes('limpeza') && !obsNorm.includes('completa'));
            if (!isPadrao) return false;
          } else if (histTipoServicoFilter === 'Limpeza Completa') {
            const isCompleta =
              g.tipoLimpezaQualidade === 'completa' ||
              (obsNorm.includes('limpeza') && obsNorm.includes('completa'));
            if (!isCompleta) return false;
          } else if (histTipoServicoFilter === 'Aproveitamento') {
            if (!obsNorm.includes('aproveitamento')) return false;
          }
        }
      }

      return true;
    });

    // Caso 1: Se o usuário clicou para ordenar pela coluna "Data Envio", aplica a ordenação em toda a lista filtrada
    if (sortDataEnvio !== 'none') {
      return [...list].sort((a, b) => {
        const isoA = normalizarDataParaIso(a.dataEnvio, a.numeroGuia) || '9999-12-31';
        const isoB = normalizarDataParaIso(b.dataEnvio, b.numeroGuia) || '9999-12-31';
        const cmp = isoA.localeCompare(isoB);
        if (cmp !== 0) {
          return sortDataEnvio === 'asc' ? cmp : -cmp;
        }
        const ordA = typeof a.ordem === 'number' ? a.ordem : 999999;
        const ordB = typeof b.ordem === 'number' ? b.ordem : 999999;
        return ordA - ordB;
      });
    }

    // Caso 2: Na aba específica "Concluído" / Histórico Geral, os mais novos/recentemente finalizados aparecem no topo (página 1)
    if (isHistoricoView) {
      return [...list].sort((a, b) => {
        const timeA = obterTimeConclusaoGuia(a);
        const timeB = obterTimeConclusaoGuia(b);
        if (timeA !== timeB) {
          return timeB.localeCompare(timeA); // Mais recente no topo
        }
        return (b.ordem ?? 0) - (a.ordem ?? 0);
      });
    }

    // Caso 3: Na aba específica "Fila", exibe apenas as guias ativas ordenadas por prioridade (#ordem)
    if (statusFilter === 'Fila') {
      return [...list].sort((a, b) => {
        const ordA = typeof a.ordem === 'number' ? a.ordem : 999999;
        const ordB = typeof b.ordem === 'number' ? b.ordem : 999999;
        if (ordA !== ordB) return ordA - ordB;
        return (a.criadoEm || '').localeCompare(b.criadoEm || '');
      });
    }

    // Caso 4: Regra da Aba "Todos" e demais filtros:
    // 1. Guias Ativas (Em execução, Pendente e Pausada) têm prioridade 1 (ficam no topo pela #ordem da esteira)
    // 2. Guias Concluídas têm prioridade 2 (logo após a última guia ativa).
    //    E entre as guias Concluídas: o último a ser fechado é o primeiro que aparece logo após a fila ativa,
    //    descendo até a data de conclusão mais antiga no final da lista.
    // 3. Guias Canceladas têm prioridade 3 (no final de tudo)
    return [...list].sort((a, b) => {
      const getPrio = (st: GuiaStatus) => {
        const norm = normalizarStatus(st);
        if (norm === 'Concluído') return 2;
        if (norm === 'Cancelado') return 3;
        return 1;
      };

      const prioA = getPrio(a.status);
      const prioB = getPrio(b.status);
      if (prioA !== prioB) return prioA - prioB;

      // Se ambos forem Concluídos na aba Todos:
      // O último a ser fechado é o primeiro logo após as ativas (decrescente: mais recente -> mais antigo)
      const normA = normalizarStatus(a.status);
      const normB = normalizarStatus(b.status);
      if (normA === 'Concluído' && normB === 'Concluído') {
        const timeA = obterTimeConclusaoGuia(a);
        const timeB = obterTimeConclusaoGuia(b);
        if (timeA && timeB && timeA !== timeB) {
          return timeB.localeCompare(timeA); // Mais recente no topo do bloco de concluídos
        }
        return (b.ordem ?? 0) - (a.ordem ?? 0);
      }

      // Ordenação padrão da esteira ativa por prioridade #ordem
      const ordA = typeof a.ordem === 'number' ? a.ordem : 999999;
      const ordB = typeof b.ordem === 'number' ? b.ordem : 999999;
      if (ordA !== ordB) return ordA - ordB;

      return (a.criadoEm || '').localeCompare(b.criadoEm || '');
    });
  }, [
    guias,
    searchTerm,
    statusFilter,
    sortDataEnvio,
    isHistoricoView,
    histDepositanteFilter,
    histAspectoFilter,
    histDataInicial,
    histDataFinal,
    histTipoServicoFilter
  ]);

  // Reseta para a página 1 ao alterar busca ou qualquer filtro
  useEffect(() => {
    setCurrentPage(1);
  }, [
    searchTerm,
    statusFilter,
    viewMode,
    histDepositanteFilter,
    histAspectoFilter,
    histDataInicial,
    histDataFinal,
    histTipoServicoFilter
  ]);

  // Soma total de sacas do conjunto atualmente filtrado
  const totalSacasFiltradas = useMemo(() => {
    return filteredGuias.reduce((acc, g) => acc + (Number(g.quantidadeSacas) || 0), 0);
  }, [filteredGuias]);

  // Se uma guia for concluída e estivermos na aba Concluído, assegura exibição no topo da página 1
  const lastTopConcluidaIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (statusFilter === 'Concluído' && filteredGuias.length > 0) {
      const topId = filteredGuias[0]?.id;
      if (lastTopConcluidaIdRef.current && lastTopConcluidaIdRef.current !== topId) {
        setCurrentPage(1);
      }
      lastTopConcluidaIdRef.current = topId;
    }
  }, [statusFilter, filteredGuias]);

  // Paginação calculada
  const totalPages = Math.ceil(filteredGuias.length / pageSize) || 1;
  const paginatedGuias = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredGuias.slice(start, start + pageSize);
  }, [filteredGuias, currentPage, pageSize]);

  // Guias selecionadas para soma de sacas que estão visíveis no conjunto atualmente filtrado
  const guiasSelecionadasVisiveis = useMemo(() => {
    if (selectedSacasGuiaIds.length === 0) return [];
    const idSet = new Set(selectedSacasGuiaIds);
    return filteredGuias.filter(g => idSet.has(g.id));
  }, [selectedSacasGuiaIds, filteredGuias]);

  // Soma automática das quantidades de sacas selecionadas visíveis
  const totalSacasSelecionadas = useMemo(() => {
    return guiasSelecionadasVisiveis.reduce((acc, g) => acc + (Number(g.quantidadeSacas) || 0), 0);
  }, [guiasSelecionadasVisiveis]);

  // Limpeza automática de seleções que deixarem de pertencer ao dataset filtrado exibido
  useEffect(() => {
    if (selectedSacasGuiaIds.length === 0) return;
    const currentVisibleIds = new Set(filteredGuias.map(g => g.id));
    setSelectedSacasGuiaIds(prev => {
      const remaining = prev.filter(id => currentVisibleIds.has(id));
      if (remaining.length === prev.length) return prev;
      return remaining;
    });
  }, [filteredGuias]);

  // Estatísticas da Fila com status rigorosamente normalizado
  const stats = useMemo(() => {
    const pendentes = guias.filter(g => normalizarStatus(g.status) === 'Pendente');
    const emExecucao = guias.filter(g => normalizarStatus(g.status) === 'Em execução');
    const pausadas = guias.filter(g => normalizarStatus(g.status) === 'Pausado');
    const concluidas = guias.filter(g => normalizarStatus(g.status) === 'Concluído');
    const canceladas = guias.filter(g => normalizarStatus(g.status) === 'Cancelado');

    const sacasPendentes = pendentes.reduce((acc, g) => acc + (Number(g.quantidadeSacas) || 0), 0);
    const sacasEmExecucao = emExecucao.reduce((acc, g) => acc + (Number(g.quantidadeSacas) || 0), 0);
    const sacasPausadas = pausadas.reduce((acc, g) => acc + (Number(g.quantidadeSacas) || 0), 0);
    const sacasFilaAtiva = sacasPendentes + sacasEmExecucao + sacasPausadas;
    const sacasConcluidas = concluidas.reduce((acc, g) => acc + (Number(g.quantidadeSacas) || 0), 0);
    const filaCount = pendentes.length + emExecucao.length + pausadas.length;

    return {
      total: guias.length,
      filaCount,
      pendentesCount: pendentes.length,
      emExecucaoCount: emExecucao.length,
      pausadasCount: pausadas.length,
      concluidasCount: concluidas.length,
      canceladasCount: canceladas.length,
      sacasFilaAtiva,
      sacasConcluidas
    };
  }, [guias]);

  // Lista de guias ativas ordenadas para referência de posição consistente da fila (Em execução, Pausada, Pendente)
  const guiasAtivas = useMemo(() => {
    return guias
      .filter(g => {
        const norm = normalizarStatus(g.status);
        return norm === 'Em execução' || norm === 'Pendente' || norm === 'Pausado';
      })
      .sort((a, b) => {
        const ordA = typeof a.ordem === 'number' ? a.ordem : 999999;
        const ordB = typeof b.ordem === 'number' ? b.ordem : 999999;
        if (ordA !== ordB) return ordA - ordB;
        return (a.criadoEm || '').localeCompare(b.criadoEm || '');
      });
  }, [guias]);

  // Mapa dinâmico de previsão de término calculado automaticamente para cada guia ativa na fila
  // Espelha com rigor matemático a lógica do simulador de consulta de guia
  const mapaPrevisoesFila = useMemo(() => {
    return calcularMapaPrevisoesFila(guias, producaoMediaOficial);
  }, [guias, producaoMediaOficial]);

  // Solicitação de reordenação com dupla confirmação prévia
  const requestMoveGuia = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= filteredGuias.length || toIdx >= filteredGuias.length) return;
    const fromItem = filteredGuias[fromIdx];
    const toItem = filteredGuias[toIdx];
    if (!fromItem || !toItem) return;

    // Bloqueia movimentação se for guia concluída ou cancelada
    if (fromItem.status === 'Concluído' || fromItem.status === 'Cancelado' || toItem.status === 'Concluído' || toItem.status === 'Cancelado') {
      return;
    }

    setPendingReorder({
      fromIdx,
      toIdx,
      guiaNumero: fromItem.numeroGuia,
      depositante: fromItem.depositante,
      fromPos: fromIdx + 1,
      toPos: toIdx + 1,
      step: 1
    });
  };

  // Reordenação efetiva na fila após dupla confirmação do operador
  const handleMoveGuia = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx) return;
    const fromItem = filteredGuias[fromIdx];
    const toItem = filteredGuias[toIdx];
    if (!fromItem || !toItem) return;

    // Bloqueia movimentação se for guia concluída ou cancelada
    if (fromItem.status === 'Concluído' || fromItem.status === 'Cancelado' || toItem.status === 'Concluído' || toItem.status === 'Cancelado') {
      return;
    }

    const realFromIdx = guias.findIndex(g => g.id === fromItem.id);
    const realToIdx = guias.findIndex(g => g.id === toItem.id);
    if (realFromIdx === -1 || realToIdx === -1) return;

    const nextGuias = [...guias];
    const [moved] = nextGuias.splice(realFromIdx, 1);
    nextGuias.splice(realToIdx, 0, moved);

    if (onReorderGuias) {
      onReorderGuias(nextGuias, {
        guiaNumero: moved.numeroGuia,
        depositante: moved.depositante,
        fromPos: realFromIdx + 1,
        toPos: realToIdx + 1
      });
    }
  };

  const confirmPendingReorderStep1 = () => {
    if (!pendingReorder) return;
    setPendingReorder(prev => prev ? { ...prev, step: 2 } : null);
  };

  const confirmPendingReorderStep2 = () => {
    if (!pendingReorder) return;
    handleMoveGuia(pendingReorder.fromIdx, pendingReorder.toIdx);
    setPendingReorder(null);
  };

  // Abrir modal de reposicionamento numérico ao clicar na mãozinha ou na posição
  const openRepositionModal = (guia: GuiaRebeneficio, globalIdx: number) => {
    if (guia.status === 'Concluído' || guia.status === 'Cancelado' || sortDataEnvio !== 'none') return;
    setGuiaToReposition({
      guia,
      currentPos: globalIdx + 1,
      targetPos: globalIdx + 1,
      globalIdx
    });
  };

  const confirmReposition = () => {
    if (!guiaToReposition) return;
    const targetIdx = guiaToReposition.targetPos - 1;
    const fromIdx = guiaToReposition.globalIdx;
    setGuiaToReposition(null);
    requestMoveGuia(fromIdx, targetIdx);
  };

  // Confirmação segura de exclusão em duas etapas
  const confirmDeleteGuiaStep1 = () => {
    if (!guiaToDelete) return;
    if (deleteConfirmText.trim().toUpperCase() !== 'EXCLUIR') return;
    setDeleteStep(2);
  };

  const confirmDeleteGuiaFinal = () => {
    if (!guiaToDelete) return;
    onDeleteGuia(guiaToDelete.id);
    setGuiaToDelete(null);
    setDeleteConfirmText('');
    setDeleteStep(1);
  };

  // Abertura com autenticação por senha para Planilha Excel (.xlsx)
  const handleExcelButtonClick = () => {
    if (!isExcelUnlocked) {
      setExcelPasswordInput('');
      setExcelPasswordError(false);
      setIsExcelPasswordModalOpen(true);
    } else {
      setIsExcelMenuOpen(prev => !prev);
    }
  };

  const handleUnlockExcel = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (excelPasswordInput.trim() === FILA_SECURITY_PASSWORD) {
      setIsExcelUnlocked(true);
      setIsExcelPasswordModalOpen(false);
      setExcelPasswordError(false);
      setIsExcelMenuOpen(true);
    } else {
      setExcelPasswordError(true);
    }
  };

  // Exportar para Excel (.xlsx)
  const handleExportExcel = () => {
    try {
      const exportData = filteredGuias.map(g => ({
        'Depositante': g.depositante,
        'Número da Guia': g.numeroGuia,
        'Certificado': g.certificado || '',
        'Aspecto': g.aspecto || '',
        'Quantidade de Sacas': g.quantidadeSacas,
        'Data de Envio': g.dataEnvio,
        'Data Início Processamento': g.dataInicioProcessamento || '',
        'Previsão de Término': (g.status === 'Concluído' ? (g.previsaoTermino || g.dataTermino || '') : (mapaPrevisoesFila.get(g.id) || g.previsaoTermino || '')),
        'Data de Término': formatarTerminoGuia(g) !== '-' ? formatarTerminoGuia(g) : (g.dataTermino || ''),
        'Status': g.status,
        'Limpar Linha': g.necessarioLimparLinha
          ? (g.tipoLimpezaQualidade === 'completa' ? 'SIM (Limpeza Completa)' : 'SIM (Limpeza Padrão)')
          : 'NÃO',
        'Observações': g.observacoes || ''
      }));

      const ws = XLSX.utils.json_to_sheet(exportData);
      ws['!cols'] = [
        { wch: 32 }, // Depositante
        { wch: 18 }, // Número da Guia
        { wch: 22 }, // Certificado
        { wch: 18 }, // Aspecto
        { wch: 18 }, // Quantidade de Sacas
        { wch: 16 }, // Data de Envio
        { wch: 22 }, // Data Início
        { wch: 18 }, // Previsão Término
        { wch: 18 }, // Data Término
        { wch: 16 }, // Status
        { wch: 16 }, // Limpar Linha
        { wch: 30 }  // Observações
      ];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, isHistoricoView ? 'Histórico Geral' : 'Fila de Maquinação');
      XLSX.writeFile(wb, `${isHistoricoView ? 'historico_rebeneficio' : 'fila_maquinacao'}_${getHojeStr()}.xlsx`);
    } catch (err) {
      console.error('Erro ao exportar XLSX:', err);
      alert('Erro ao exportar planilha Excel.');
    }
  };

  // Baixar Modelo XLSX
  const handleDownloadTemplate = () => {
    try {
      const hoje = getHojeStr();
      const templateData = [
        {
          'Depositante': 'Fazenda Santa Maria - José Carlos',
          'Número da Guia': 'G-10492',
          'Certificado': 'Rainforest Alliance',
          'Quantidade de Sacas': 850,
          'Data de Envio': hoje,
          'Data Início processamento': hoje,
          'Previsão de Término': somarDias(hoje, 2),
          'Status': 'Em execução',
          'Produção do dia': 850,
          'Data': hoje,
          'Observações': 'Lote cereja descascado padrão 84+'
        },
        {
          'Depositante': 'Cooperativa dos Cafeicultores',
          'Número da Guia': 'G-10495',
          'Certificado': '',
          'Quantidade de Sacas': 1200,
          'Data de Envio': hoje,
          'Data Início processamento': '',
          'Previsão de Término': '',
          'Status': 'Pendente',
          'Produção do dia': '',
          'Data': '',
          'Observações': 'Aguardando liberação de laudo'
        }
      ];

      const ws = XLSX.utils.json_to_sheet(templateData);
      ws['!cols'] = [
        { wch: 32 }, { wch: 18 }, { wch: 22 }, { wch: 18 }, { wch: 16 }, 
        { wch: 22 }, { wch: 18 }, { wch: 16 }, { wch: 18 }, { wch: 16 }, { wch: 30 }
      ];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Fila de Maquinação');
      XLSX.writeFile(wb, 'modelo_importacao_fila_maquinacao.xlsx');
    } catch (err) {
      console.error('Erro ao baixar modelo:', err);
      alert('Erro ao gerar modelo de importação.');
    }
  };

  // Importar Planilha (.xlsx, .xls, .csv)
  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const rows: any[] = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

      if (rows.length === 0) {
        alert('A planilha selecionada está vazia.');
        return;
      }

      const parsedGuias: Omit<GuiaRebeneficio, 'id'>[] = [];

      for (const row of rows) {
        const depositante = row['Depositante'] || row['DEPOSITANTE'] || row['depositante'] || row['Cliente'] || '';
        const numeroGuia = row['Número da Guia'] || row['Numero da Guia'] || row['Nº Guia'] || row['Guia'] || row['GUIA'] || '';
        const rawCertificado = row['Certificado'] || row['CERTIFICADO'] || row['Certificação'] || row['Certificacao'] || '';
        const rawAspecto = row['Aspecto'] || row['ASPECTO'] || row['Aspecto do Café'] || row['Padrão'] || row['Padrao'] || '';
        const rawSacas = row['Quantidade de Sacas'] || row['Quantidade'] || row['Sacas'] || row['Qtd Sacas'] || row['SACAS'] || 0;
        const rawDataEnvio = row['Data de Envio'] || row['Data Envio'] || row['Envio'] || '';
        const rawDataInicio = row['Data Início processamento'] || row['Data Início'] || row['Data Inicio'] || row['Data Início Processamento'] || '';
        const rawPrevisao = row['Previsão de Término'] || row['Previsão Término'] || row['Previsao'] || row['Previsão'] || '';
        const rawDataTermino = row['Data de Término'] || row['Data Término'] || row['Data Termino'] || row['Término'] || row['Termino'] || '';
        const rawStatus = row['Status'] || row['STATUS'] || 'Pendente';
        const rawProducao = row['Produção do dia'] || row['Producao do dia'] || row['Produção'] || 0;
        const rawDataProd = row['Data'] || row['DATA'] || '';
        const rawLimparLinha = row['Limpar Linha'] || row['Limpar linha'] || row['Necessário Limpar Linha'] || row['LimparLinha'] || '';
        const rawObs = row['Observações'] || row['Observacoes'] || row['Obs'] || '';

        if (!numeroGuia || !String(numeroGuia).trim()) continue;

        let statusFinal: GuiaStatus = 'Pendente';
        const statusUpper = String(rawStatus).trim().toUpperCase();
        if (statusUpper.includes('EXEC') || statusUpper.includes('ANDAMENTO')) {
          statusFinal = 'Em execução';
        } else if (statusUpper.includes('PAUS')) {
          statusFinal = 'Pausado';
        } else if (statusUpper.includes('CONCLU') || statusUpper.includes('FINAL')) {
          statusFinal = 'Concluído';
        } else if (statusUpper.includes('CANCEL')) {
          statusFinal = 'Cancelado';
        }

        // Certificado: estritamente o informado na planilha; se vazio ou convencional, não inventa dados
        let certTratado: string | undefined = undefined;
        if (rawCertificado && String(rawCertificado).trim() !== '') {
          const cTrim = String(rawCertificado).trim();
          if (cTrim.toLowerCase() !== 'convencional' && cTrim !== '-') {
            certTratado = cTrim;
          }
        }

        // Converte datas (incluindo números seriais do Excel como 45027) para formato padrão
        const parsedDataEnvio = parseExcelDate(rawDataEnvio) || getHojeStr();
        const parsedDataInicio = rawDataInicio ? parseExcelDate(rawDataInicio) : undefined;
        const parsedPrevisao = rawPrevisao ? parseExcelDate(rawPrevisao) : undefined;
        let parsedDataTermino = rawDataTermino ? parseExcelDate(rawDataTermino) : undefined;
        if (statusFinal === 'Concluído' && !parsedDataTermino) {
          parsedDataTermino = parsedPrevisao || getHojeStr();
        }
        const parsedDataProd = rawDataProd ? parseExcelDate(rawDataProd) : undefined;
        const limparLinhaBool = String(rawLimparLinha).trim().toUpperCase() === 'SIM' || 
          String(rawLimparLinha).trim().toUpperCase() === 'S' || 
          String(rawLimparLinha).trim().toUpperCase() === 'TRUE' || 
          rawLimparLinha === true;

        parsedGuias.push({
          depositante: String(depositante).trim() || 'Depositante não informado',
          numeroGuia: String(numeroGuia).trim(),
          certificado: certTratado,
          aspecto: rawAspecto ? String(rawAspecto).trim() : undefined,
          quantidadeSacas: Number(rawSacas) || 0,
          dataEnvio: parsedDataEnvio,
          dataInicioProcessamento: parsedDataInicio,
          previsaoTermino: parsedPrevisao,
          dataTermino: parsedDataTermino,
          status: statusFinal,
          producaoDia: rawProducao ? Number(rawProducao) : undefined,
          dataProducao: parsedDataProd,
          necessarioLimparLinha: limparLinhaBool || undefined,
          tipoLimpezaQualidade: limparLinhaBool
            ? (String(rawLimparLinha || '').toLowerCase().includes('completa') ? 'completa' : 'padrao')
            : null,
          observacoes: rawObs ? String(rawObs).trim() : undefined,
          criadoEm: new Date().toISOString()
        });
      }

      if (parsedGuias.length > 0) {
        await onBatchAddGuias(parsedGuias);
        alert(`${parsedGuias.length} guias importadas/sincronizadas com sucesso!`);
      }
    } catch (err) {
      console.error('Erro na importação:', err);
      alert('Não foi possível ler o arquivo. Verifique o formato (.xlsx ou .csv).');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Badge Visual de Certificação (Não inventa certificado se vazio ou convencional)
  const renderCertificadoBadge = (cert?: string) => {
    if (!cert || cert.trim() === '' || cert.trim().toLowerCase() === 'convencional' || cert.trim() === '-') {
      return (
        <span className="text-slate-400 dark:text-slate-600 font-medium select-none">
          -
        </span>
      );
    }

    const cLower = cert.toLowerCase();
    if (cLower.includes('rainforest')) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></span>
          Rainforest
        </span>
      );
    }
    if (cLower.includes('utz')) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 dark:bg-sky-950/70 text-sky-800 dark:text-sky-300 border border-sky-300 dark:border-sky-700">
          <span className="w-1.5 h-1.5 rounded-full bg-sky-500 shrink-0"></span>
          UTZ
        </span>
      );
    }
    if (cLower.includes('fairtrade')) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"></span>
          Fairtrade
        </span>
      );
    }
    if (cLower.includes('orgânic') || cLower.includes('organic')) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-100 dark:bg-teal-950/70 text-teal-800 dark:text-teal-300 border border-teal-300 dark:border-teal-700">
          <span className="w-1.5 h-1.5 rounded-full bg-teal-500 shrink-0"></span>
          Orgânico
        </span>
      );
    }

    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
        {cert}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards Rápidos */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        {/* Fila Ativa */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Fila Ativa</span>
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
          </div>
          <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-100 font-mono">
            {stats.sacasFilaAtiva.toLocaleString('pt-BR')} <span className="text-xs font-normal text-slate-500">sacas</span>
          </div>
          <div className="text-[11px] text-amber-600 dark:text-amber-400 font-medium mt-1">
            {stats.pendentesCount + stats.emExecucaoCount} guias em processamento
          </div>
        </div>

        {/* Em Execução */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">{labelStatusEmExecucao}</span>
            <PlayCircle size={14} className="text-indigo-500" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-indigo-600 dark:text-indigo-400 font-mono">
            {stats.emExecucaoCount} <span className="text-xs font-normal text-slate-500">guias</span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-1">
            {isExpedicao ? 'Embarque em andamento' : isRecebimento ? 'Descarga em andamento' : 'Produção em andamento'}
          </div>
        </div>

        {/* Pendentes */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Aguardando</span>
            <Clock size={14} className="text-amber-500" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-amber-600 dark:text-amber-400 font-mono">
            {stats.pendentesCount} <span className="text-xs font-normal text-slate-500">guias</span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-1">
            Na fila de espera
          </div>
        </div>

        {/* Concluídas */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Concluídas</span>
            <CheckCircle2 size={14} className="text-emerald-500" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
            {stats.concluidasCount} <span className="text-xs font-normal text-slate-500">guias</span>
          </div>
          <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium mt-1">
            {stats.sacasConcluidas.toLocaleString('pt-BR')} sacas finalizadas
          </div>
        </div>
      </div>

      {/* Alternador Principal: Fila Ativa vs Histórico Geral (Concluídas) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1.5 p-1.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <button
            type="button"
            onClick={() => handleSwitchViewMode('ativa')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              !isHistoricoView
                ? 'bg-amber-600 text-white shadow-sm shadow-amber-600/30'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Layers size={15} />
            <span>Fila Ativa</span>
            <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold ${
              !isHistoricoView ? 'bg-white/25 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
            }`}>
              {stats.filaCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleSwitchViewMode('historico')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              isHistoricoView
                ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/30'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <History size={15} />
            <span>Histórico Geral (Concluídas)</span>
            <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold ${
              isHistoricoView ? 'bg-white/25 text-white' : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
            }`}>
              {stats.concluidasCount}
            </span>
          </button>
        </div>

        {isHistoricoView && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
              <CheckCircle2 size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                Resultado Filtrado: <strong className="font-mono">{filteredGuias.length}</strong> {filteredGuias.length === 1 ? 'guia' : 'guias'} •{' '}
                <strong className="font-mono">{totalSacasFiltradas.toLocaleString('pt-BR')} sacas</strong>
              </span>
            </div>

            <button
              type="button"
              disabled={isSyncingFirestoreLegacy}
              onClick={handleImportLegacyFromFirestore}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
              title="Ler guias antigas do Firestore legado (somente leitura) e importar apenas as inéditas para o Turso"
            >
              <RefreshCw size={13} className={isSyncingFirestoreLegacy ? 'animate-spin' : ''} />
              <span>{isSyncingFirestoreLegacy ? 'Verificando Firestore...' : 'Importar Histórico Firestore'}</span>
            </button>
          </div>
        )}
      </div>

      {isHistoricoView && legacySyncReport && (
        <div className="px-4 py-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-xs font-medium text-indigo-900 dark:text-indigo-200">
          {legacySyncReport}
        </div>
      )}

      {/* Barra de Filtros e Ações */}
      <div className="bg-white dark:bg-slate-900 p-3.5 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col gap-3">
        <div className={isHistoricoView ? 'flex flex-wrap md:flex-nowrap items-center justify-between gap-3' : 'flex flex-col 2xl:flex-row 2xl:flex-wrap items-stretch 2xl:items-center justify-between gap-3'}>
        {/* Busca e Abas Táteis de Status */}
        <div className={isHistoricoView ? 'w-full md:flex-1 md:max-w-md lg:max-w-lg min-w-0' : 'flex flex-col md:flex-row md:flex-wrap items-stretch md:items-center gap-2.5 sm:gap-3 flex-1 min-w-0'}>
          {/* Campo de Busca */}
          <div className={isHistoricoView ? 'relative w-full' : 'relative w-full md:w-72 lg:w-80 shrink-0'}>
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder={isHistoricoView ? "Buscar por guia, depositante, certificado ou observação..." : "Buscar por guia, depositante..."}
              className={isHistoricoView
                ? 'w-full h-9 pl-9 pr-3 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:ring-2 focus:ring-amber-500 outline-none'
                : 'w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:ring-2 focus:ring-amber-500 outline-none'
              }
            />
          </div>

          {!isHistoricoView && (
            <>
              {/* Mobile: Seletor Suspenso de Status (Dropdown/Select) */}
              <div className="relative w-full md:hidden shrink-0">
                <div className="relative flex items-center">
                  <Filter size={15} className="absolute left-3 text-slate-400 pointer-events-none" />
                  <select
                    value={statusFilter}
                    onChange={e => {
                      const val = e.target.value as any;
                      if (val === 'Concluído') {
                        handleSwitchViewMode('historico');
                      } else {
                        setViewMode('ativa');
                        setStatusFilter(val);
                        setCurrentPage(1);
                      }
                    }}
                    className="w-full pl-9 pr-8 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-amber-500 outline-none cursor-pointer appearance-none transition-all shadow-xs"
                    title="Filtrar por Status"
                  >
                    <option value="Fila">Status: Fila ({stats.filaCount})</option>
                    <option value="Todos">Status: Todos ({stats.total})</option>
                    <option value="Pendente">Status: Pendentes ({stats.pendentesCount})</option>
                    <option value="Em execução">Status: Em execução ({stats.emExecucaoCount})</option>
                    <option value="Pausado">Status: Pausadas ({stats.pausadasCount})</option>
                    <option value="Concluído">Status: Concluídos ({stats.concluidasCount})</option>
                    <option value="Cancelado">Status: Cancelados ({stats.canceladasCount})</option>
                  </select>
                  <ChevronDown size={14} className="absolute right-3 text-slate-400 pointer-events-none" />
                </div>
              </div>

              {/* Desktop: Filtros Visíveis Lado a Lado como Abas/Botões Horizontais */}
              <div className="hidden md:flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/90 rounded-xl border border-slate-200 dark:border-slate-700/80 min-w-0 max-w-full">
                {[
                  { id: 'Fila', label: 'Fila', count: stats.filaCount },
                  { id: 'Todos', label: 'Todos', count: stats.total },
                  { id: 'Pendente', label: 'Pendente', count: stats.pendentesCount },
                  { id: 'Em execução', label: 'Em execução', count: stats.emExecucaoCount },
                  { id: 'Pausado', label: 'Pausada', count: stats.pausadasCount },
                  { id: 'Concluído', label: 'Concluído', count: stats.concluidasCount },
                  { id: 'Cancelado', label: 'Cancelado', count: stats.canceladasCount },
                ].map(f => {
                  const isSelected = statusFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        if (f.id === 'Concluído') {
                          handleSwitchViewMode('historico');
                        } else {
                          setViewMode('ativa');
                          setStatusFilter(f.id as any);
                          setCurrentPage(1);
                        }
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer select-none whitespace-nowrap ${
                        isSelected
                          ? 'bg-amber-600 text-white shadow-sm shadow-amber-600/30 font-black'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/80 dark:hover:bg-slate-700/80'
                      }`}
                    >
                      <span>{f.label}</span>
                      <span
                        className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
                          isSelected
                            ? 'bg-white/25 text-white'
                            : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {f.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Botões de Ações: Menu Excel Unificado (.xlsx) + Nova Guia */}
        <div className={isHistoricoView
          ? 'flex items-center gap-2.5 flex-wrap md:flex-nowrap justify-end shrink-0'
          : 'flex items-center gap-2 flex-wrap justify-end shrink-0 pt-2 2xl:pt-0 border-t 2xl:border-t-0 border-slate-100 dark:border-slate-800/80'
        }>
          {/* Input oculto para importação */}
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleImportFile}
            accept=".xlsx, .xls, .csv"
            className="hidden"
          />

          {/* Menu Dropdown Integrado: Planilha Excel (.xlsx) Protegido por Senha */}
          <div className="relative" ref={excelMenuRef}>
            <button
              type="button"
              onClick={handleExcelButtonClick}
              className={isHistoricoView
                ? 'h-9 px-3.5 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 border border-emerald-300/80 dark:border-emerald-700/80 text-xs sm:text-sm font-semibold rounded-xl flex items-center gap-2 transition-all cursor-pointer shadow-2xs whitespace-nowrap shrink-0'
                : 'px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 border border-emerald-300/80 dark:border-emerald-700/80 text-xs font-semibold rounded-xl flex items-center gap-2 transition-all cursor-pointer shadow-2xs whitespace-nowrap shrink-0'
              }
              title={isExcelUnlocked ? "Opções de Planilha Excel (.xlsx) - Acesso Liberado" : "Opções de Planilha Excel (.xlsx) - Requer Senha"}
            >
              <FileSpreadsheet size={15} className="text-emerald-600 dark:text-emerald-400" />
              <span>Planilha Excel (.xlsx)</span>
              {isExcelUnlocked ? (
                <Unlock size={12} className="text-emerald-600 dark:text-emerald-400 opacity-70" />
              ) : (
                <Lock size={12} className="text-emerald-700/60 dark:text-emerald-400/60" />
              )}
              <ChevronDown size={14} className={`transition-transform duration-200 ${isExcelMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            {isExcelMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-60 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-1.5 z-30 animate-in fade-in zoom-in-95 duration-150">
                <button
                  type="button"
                  onClick={() => { setIsExcelMenuOpen(false); handleDownloadTemplate(); }}
                  className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                >
                  <Download size={15} className="text-slate-500" />
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-slate-100">Baixar Modelo (.xlsx)</p>
                    <p className="text-[10px] text-slate-400">Planilha formatada para preenchimento</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => { setIsExcelMenuOpen(false); fileInputRef.current?.click(); }}
                  className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                >
                  <Upload size={15} className="text-emerald-600 dark:text-emerald-400" />
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-slate-100">Importar Planilha (.xlsx)</p>
                    <p className="text-[10px] text-slate-400">Subir guias em lote para a fila</p>
                  </div>
                </button>

                <div className="h-px bg-slate-100 dark:bg-slate-800 my-1" />

                <button
                  type="button"
                  onClick={() => { setIsExcelMenuOpen(false); handleExportExcel(); }}
                  className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                >
                  <FileSpreadsheet size={15} className="text-indigo-600 dark:text-indigo-400" />
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-slate-100">Exportar Fila (.xlsx)</p>
                    <p className="text-[10px] text-slate-400">Baixar relatório das guias filtradas</p>
                  </div>
                </button>
              </div>
            )}
          </div>

          {/* Botão Nova Guia */}
          <button
            type="button"
            onClick={() => { setEditingGuia(null); setIsModalOpen(true); }}
            className={isHistoricoView
              ? 'h-9 px-3.5 bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white text-xs sm:text-sm font-bold rounded-xl shadow-xs flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0'
              : 'px-4 py-2 bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0'
            }
          >
            <Plus size={15} />
            <span>Nova Guia</span>
          </button>
        </div>
        </div>

        {/* Painel de Filtros Específicos Combináveis no Histórico Geral */}
        {isHistoricoView && (
          <div className={`pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 ${hasActiveHistFilters ? 'xl:grid-cols-6' : 'xl:grid-cols-5'} gap-3 items-end`}>
            {/* Depositante */}
            <div className="flex flex-col gap-1.5 min-w-0">
              <label htmlFor="hist-depositante" className="h-4 flex items-center text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 leading-none">
                Depositante
              </label>
              <div className="relative flex items-center">
                <select
                  id="hist-depositante"
                  value={histDepositanteFilter}
                  onChange={e => setHistDepositanteFilter(e.target.value)}
                  className="w-full h-[38px] box-border px-3 pr-8 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 outline-none cursor-pointer appearance-none leading-none"
                >
                  <option value="Todos">Todos os Depositantes</option>
                  {depositantesHistorico.map(dep => (
                    <option key={dep} value={dep}>{dep}</option>
                  ))}
                </select>
                <ChevronDown size={14} className="absolute right-3 text-slate-400 pointer-events-none" />
              </div>
            </div>

            {/* Aspecto */}
            <div className="flex flex-col gap-1.5 min-w-0">
              <label htmlFor="hist-aspecto" className="h-4 flex items-center text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 leading-none">
                Aspecto
              </label>
              <div className="relative flex items-center">
                <select
                  id="hist-aspecto"
                  value={histAspectoFilter}
                  onChange={e => setHistAspectoFilter(e.target.value)}
                  className="w-full h-[38px] box-border px-3 pr-8 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 outline-none cursor-pointer appearance-none leading-none"
                >
                  <option value="Todos">Todos</option>
                  {aspectosHistorico.map(asp => (
                    <option key={asp} value={asp}>{asp}</option>
                  ))}
                </select>
                <ChevronDown size={14} className="absolute right-3 text-slate-400 pointer-events-none" />
              </div>
            </div>

            {/* Data Inicial */}
            <div className="flex flex-col gap-1.5 min-w-0">
              <label htmlFor="hist-data-inicial" className="h-4 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 leading-none">
                <Calendar size={11} className="shrink-0" />
                <span>Término De</span>
              </label>
              <input
                id="hist-data-inicial"
                type="date"
                value={histDataInicial}
                onChange={e => setHistDataInicial(e.target.value)}
                className="w-full h-[38px] box-border px-3 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 outline-none leading-none"
              />
            </div>

            {/* Data Final */}
            <div className="flex flex-col gap-1.5 min-w-0">
              <label htmlFor="hist-data-final" className="h-4 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 leading-none">
                <Calendar size={11} className="shrink-0" />
                <span>Término Até</span>
              </label>
              <input
                id="hist-data-final"
                type="date"
                value={histDataFinal}
                onChange={e => setHistDataFinal(e.target.value)}
                className="w-full h-[38px] box-border px-3 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 outline-none leading-none"
              />
            </div>

            {/* Tipo de Serviço / Observação */}
            <div className="flex flex-col gap-1.5 min-w-0">
              <label htmlFor="hist-tipo-servico" className="h-4 flex items-center text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 leading-none">
                Serviço / Observação
              </label>
              <div className="relative flex items-center">
                <select
                  id="hist-tipo-servico"
                  value={histTipoServicoFilter}
                  onChange={e => setHistTipoServicoFilter(e.target.value)}
                  className="w-full h-[38px] box-border px-3 pr-8 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 outline-none cursor-pointer appearance-none leading-none"
                >
                  <option value="Todas">Todas</option>
                  <option value="Limpeza Padrão">Limpeza Padrão</option>
                  <option value="Limpeza Completa">Limpeza Completa</option>
                  <option value="Aproveitamento">Aproveitamento</option>
                </select>
                <ChevronDown size={14} className="absolute right-3 text-slate-400 pointer-events-none" />
              </div>
            </div>

            {/* Limpar Filtros */}
            {hasActiveHistFilters && (
              <div className="flex flex-col gap-1.5 min-w-0">
                <span className="h-4 hidden xl:block" aria-hidden="true" />
                <button
                  type="button"
                  onClick={handleClearHistFilters}
                  className="w-full h-[38px] box-border px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer leading-none"
                >
                  <RotateCcw size={13} />
                  <span>Limpar Filtros</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Barra de Resumo de Soma Seletiva da Coluna Quantidade de Sacas */}
      {guiasSelecionadasVisiveis.length > 0 && (
        <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-amber-500/15 via-amber-500/10 to-transparent dark:from-amber-950/50 dark:via-amber-950/30 border border-amber-500/30 rounded-2xl px-4 py-2.5 shadow-sm animate-fade-in text-xs font-bold text-slate-800 dark:text-slate-200">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-amber-500 text-slate-950 font-black text-[11px]">
              {guiasSelecionadasVisiveis.length}
            </span>
            <span>
              {guiasSelecionadasVisiveis.length === 1 ? 'Quantidade selecionada' : 'Quantidades selecionadas'}:
            </span>
            <span className="font-mono font-black text-sm text-amber-700 dark:text-amber-300 bg-amber-500/20 px-2.5 py-0.5 rounded-lg border border-amber-500/40">
              TOTAL: {totalSacasSelecionadas.toLocaleString('pt-BR')} sacas
            </span>
            {isCtrlActive && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/30 text-amber-900 dark:text-amber-200 border border-amber-500/50 text-[11px] font-bold animate-pulse">
                CTRL ATIVO: Clique para somar mais linhas
              </span>
            )}
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-normal hidden lg:inline ml-2">
              (Segure Ctrl e clique para selecionar linhas avulsas • Arraste para somar em sequência • Esc para limpar)
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(totalSacasSelecionadas.toString()).then(() => {
                  notify.success({
                    title: 'Total Copiado',
                    message: `${totalSacasSelecionadas.toLocaleString('pt-BR')} sacas copiado para a área de transferência.`
                  });
                }).catch(() => {});
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-800 dark:text-amber-200 border border-amber-500/40 transition-all text-xs font-bold cursor-pointer"
              title="Copiar total numérico de sacas para a área de transferência"
            >
              <Copy size={13} />
              <span>Copiar total</span>
            </button>
            <button
              type="button"
              onClick={clearSacasSelection}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-all text-xs font-bold cursor-pointer"
              title="Limpar seleção de quantidades (Esc)"
            >
              <X size={14} />
              <span>Limpar soma</span>
            </button>
          </div>
        </div>
      )}

      {/* Tabela Principal da Fila de Maquinação */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse min-w-[1100px] table-fixed">
            <colgroup>
              <col className="w-[90px]" />   {/* Fila */}
              <col className="w-[220px]" />  {/* Depositante */}
              <col className="w-[115px]" />  {/* Nº Guia */}
              <col className="w-[110px]" />  {/* Certificado */}
              <col className="w-[130px]" />  {/* Aspecto */}
              <col className="w-[120px]" />  {/* Qtd Sacas */}
              <col className="w-[120px]" />  {/* Prev. Término */}
              <col className="w-[145px]" />  {/* Status */}
              <col className="w-[220px]" />  {/* Observações */}
              <col className="w-[80px]" />   {/* Ações */}
            </colgroup>
            <thead>
              <tr className="bg-slate-900 dark:bg-slate-950 border-b border-slate-800 text-white font-bold uppercase text-[10px] tracking-wider select-none whitespace-nowrap">
                <th className="py-3 px-2 text-center border-r border-slate-800">Fila</th>
                <th className="py-3 px-3.5 border-r border-slate-800 truncate">Depositante</th>
                <th className="py-3 px-2 text-center border-r border-slate-800">Nº Guia</th>
                <th className="py-3 px-2 text-center border-r border-slate-800">Certificado</th>
                <th className="py-3 px-2 text-center border-r border-slate-800">Aspecto</th>
                <th className="py-3 px-3 text-right border-r border-slate-800">Qtd Sacas</th>
                <th className="py-3 px-2 text-center border-r border-slate-800">Prev. Término</th>
                <th className="py-3 px-2 text-center border-r border-slate-800">Status</th>
                <th className="py-3 px-3.5 border-r border-slate-800 truncate">Observações</th>
                <th className="py-3 px-2 text-center">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredGuias.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    {isHistoricoView ? (
                      <div className="space-y-2">
                        <History size={36} className="mx-auto text-slate-400 dark:text-slate-600" />
                        <p className="font-semibold text-xs text-slate-600 dark:text-slate-400">
                          {hasActiveHistFilters
                            ? 'Nenhuma guia concluída encontrada para a combinação de filtros aplicada.'
                            : `Nenhuma guia concluída de ${labelGuiaTipo} encontrada no histórico.`}
                        </p>
                        {hasActiveHistFilters && (
                          <button
                            type="button"
                            onClick={handleClearHistFilters}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all cursor-pointer mt-1"
                          >
                            <RotateCcw size={13} />
                            <span>Limpar Filtros</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <>
                        <Layers size={36} className="mx-auto mb-2 text-slate-400 dark:text-slate-600" />
                        <p className="font-semibold text-xs text-slate-600 dark:text-slate-400">
                          Nenhuma guia de {labelGuiaTipo} encontrada.
                        </p>
                        <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                          Cadastre uma nova guia manualmente ou importe sua planilha do Excel.
                        </p>
                      </>
                    )}
                  </td>
                </tr>
              ) : (
                paginatedGuias.map((guia, pageIdx) => {
                  const globalIdx = (currentPage - 1) * pageSize + pageIdx;
                  const filteredIdx = filteredGuias.findIndex(g => g.id === guia.id);
                  const isEmExecucao = guia.status === 'Em execução';
                  const isPausado = guia.status === 'Pausado';
                  const isConcluido = guia.status === 'Concluído';
                  const isCancelado = guia.status === 'Cancelado';
                  const isDragged = draggedIndex === globalIdx;
                  const isDragOver = dragOverIndex === globalIdx;
                  const isMovingDown = draggedIndex !== null && draggedIndex < globalIdx;
                  const isMovingUp = draggedIndex !== null && draggedIndex > globalIdx;

                  const dragBorderClass = isDragOver
                    ? isMovingDown
                      ? '!border-b-[4px] !border-b-amber-500 dark:!border-b-amber-400'
                      : isMovingUp
                      ? '!border-t-[4px] !border-t-amber-500 dark:!border-t-amber-400'
                      : '!border-y-2 !border-amber-500'
                    : '';

                  return (
                    <tr
                      key={guia.id}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (isConcluido || isCancelado || sortDataEnvio !== 'none') return;
                        e.dataTransfer.dropEffect = 'move';
                        if (dragOverIndex !== globalIdx) {
                          setDragOverIndex(globalIdx);
                        }
                      }}
                      onDragLeave={(e) => {
                        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                          if (dragOverIndex === globalIdx) setDragOverIndex(null);
                        }
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (isConcluido || isCancelado || sortDataEnvio !== 'none') return;
                        if (draggedIndex !== null && draggedIndex !== globalIdx) {
                          requestMoveGuia(draggedIndex, globalIdx);
                        }
                        setDraggedIndex(null);
                        setDragOverIndex(null);
                      }}
                      className={`transition-all relative ${
                        isDragged ? 'opacity-35 bg-amber-100/50 dark:bg-amber-950/40 border-2 border-dashed border-amber-500/80 scale-[0.99]' : ''
                      } ${
                        isDragOver
                          ? isMovingDown
                            ? '!border-b-[4px] !border-b-amber-500 dark:!border-b-amber-400 bg-amber-100/70 dark:bg-amber-950/40 shadow-[0_6px_16px_rgba(245,158,11,0.4)]'
                            : isMovingUp
                            ? '!border-t-[4px] !border-t-amber-500 dark:!border-t-amber-400 bg-amber-100/70 dark:bg-amber-950/40 shadow-[0_-6px_16px_rgba(245,158,11,0.4)]'
                            : '!border-y-2 !border-amber-500 bg-amber-50/70 dark:bg-amber-950/30'
                          : ''
                      } ${
                        isConcluido
                          ? 'opacity-70 text-slate-500 hover:bg-slate-50/60 dark:hover:bg-slate-800/40'
                          : isCancelado
                          ? 'opacity-60 text-slate-400 hover:bg-slate-50/60 dark:hover:bg-slate-800/40'
                          : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {/* 1. Fila / Ordem (Drag Handle + Posição + Duas Setas para Alterar Ordem - Arraste restrito à coluna da fila) */}
                      <td
                        draggable={!isConcluido && !isCancelado && sortDataEnvio === 'none'}
                        onDragStart={(e) => {
                          if (isConcluido || isCancelado || sortDataEnvio !== 'none') {
                            e.preventDefault();
                            return;
                          }
                          setDraggedIndex(globalIdx);
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('text/plain', String(globalIdx));
                          const tr = e.currentTarget.closest('tr');
                          if (tr && e.dataTransfer.setDragImage) {
                            const rect = tr.getBoundingClientRect();
                            const offsetX = Math.max(12, Math.min(e.clientX - rect.left, 45));
                            const offsetY = Math.max(10, Math.min(e.clientY - rect.top, rect.height / 2));
                            e.dataTransfer.setDragImage(tr, offsetX, offsetY);
                          }
                        }}
                        onDragEnd={() => {
                          setDraggedIndex(null);
                          setDragOverIndex(null);
                        }}
                        className={`py-2 px-2 text-center whitespace-nowrap border-r border-slate-100 dark:border-slate-800/60 select-none ${
                          !isConcluido && !isCancelado && sortDataEnvio === 'none'
                            ? 'cursor-grab active:cursor-grabbing hover:bg-amber-500/10 dark:hover:bg-amber-400/10 transition-colors'
                            : ''
                        }`}
                        title={
                          !isConcluido && !isCancelado && sortDataEnvio === 'none'
                            ? 'Coluna da Fila: arraste para mover a guia na fila ou clique nas opções'
                            : undefined
                        }
                      >
                        <div className="flex items-center justify-center min-h-[30px]">
                          {isConcluido || isCancelado ? (
                            <span className="inline-flex items-center justify-center h-[26px] px-2 font-mono text-xs text-slate-400 dark:text-slate-600 select-none font-medium">
                              -
                            </span>
                          ) : (
                            <div className="flex items-center justify-center gap-1 text-slate-400">
                              {sortDataEnvio === 'none' && (
                                <div
                                  role="button"
                                  tabIndex={0}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openRepositionModal(guia, globalIdx);
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      openRepositionModal(guia, globalIdx);
                                    }
                                  }}
                                  className="cursor-grab active:cursor-grabbing p-1 rounded hover:bg-amber-100 dark:hover:bg-amber-950/60 text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 transition-colors"
                                  title="Arraste para mover na fila ou clique para digitar a posição"
                                  aria-label={`Mover guia ${guia.numeroGuia} na fila`}
                                >
                                  <GripVertical size={14} />
                                </div>
                              )}

                              <div className="inline-flex items-center gap-0.5 bg-slate-100 dark:bg-slate-800/90 h-[26px] px-1 rounded-md border border-slate-200 dark:border-slate-700 shadow-2xs">
                                {sortDataEnvio === 'none' && (
                                  <button
                                    type="button"
                                    disabled={globalIdx === 0}
                                    onMouseDown={(e) => e.stopPropagation()}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      requestMoveGuia(globalIdx, globalIdx - 1);
                                    }}
                                    title="Subir na fila (mover para posição anterior)"
                                    className="p-0.5 rounded hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 hover:text-amber-600 dark:hover:text-amber-400 disabled:opacity-20 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-colors cursor-pointer"
                                  >
                                    <ChevronUp size={12} className="stroke-[2.5]" />
                                  </button>
                                )}

                                {(() => {
                                  const posAtiva = guiasAtivas.findIndex(g => g.id === guia.id);
                                  const posNum = posAtiva !== -1 ? posAtiva + 1 : globalIdx + 1;
                                  return (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        openRepositionModal(guia, globalIdx);
                                      }}
                                      title="Clique para alterar a posição desta guia"
                                      className="font-mono font-bold text-[11px] text-slate-700 dark:text-slate-200 min-w-[26px] text-center hover:text-amber-600 dark:hover:text-amber-400 transition-colors cursor-pointer"
                                    >
                                      #{posNum}
                                    </button>
                                  );
                                })()}

                                {sortDataEnvio === 'none' && (
                                  <button
                                    type="button"
                                    disabled={globalIdx === filteredGuias.length - 1}
                                    onMouseDown={(e) => e.stopPropagation()}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      requestMoveGuia(globalIdx, globalIdx + 1);
                                    }}
                                    title="Descer na fila (mover para próxima posição)"
                                    className="p-0.5 rounded hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 hover:text-amber-600 dark:hover:text-amber-400 disabled:opacity-20 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-colors cursor-pointer"
                                  >
                                    <ChevronDown size={12} className="stroke-[2.5]" />
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </td>

                      {/* 2. Depositante (Edição Rápida na Tabela com Lista Suspensa Dinâmica) */}
                      <td className="py-2.5 px-3 font-semibold border-r border-slate-100 dark:border-slate-800/60">
                        {isCancelado || isConcluido ? (
                          <span className={isCancelado ? 'line-through text-slate-400' : 'text-slate-600 dark:text-slate-400 font-semibold'}>
                            {guia.depositante}
                          </span>
                        ) : (
                          <select
                            value={guia.depositante || ''}
                            onChange={(e) => {
                              const novoDep = e.target.value;
                              if (novoDep && novoDep !== guia.depositante) {
                                onUpdateGuia({
                                  ...guia,
                                  depositante: normalizarNomeCliente(novoDep)
                                });
                              }
                            }}
                            className="w-full max-w-[200px] bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100 font-bold text-xs py-1 px-1.5 rounded-lg border border-transparent hover:border-slate-300 dark:hover:border-slate-700 outline-none cursor-pointer transition-colors"
                            title="Clique para alterar rapidamente o Depositante (lista alimentada pelo Cadastro)"
                          >
                            {/* Garante que o valor atual sempre apareça mesmo se não estiver na lista ativa */}
                            {guia.depositante && !depositantesAtivos.includes(guia.depositante) && (
                              <option value={guia.depositante} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
                                {guia.depositante}
                              </option>
                            )}
                            {depositantesAtivos.map(depNome => (
                              <option key={depNome} value={depNome} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
                                {depNome}
                              </option>
                            ))}
                          </select>
                        )}
                      </td>

                      {/* 3. Nº Guia */}
                      <td className="py-3 px-3 text-center font-mono font-bold text-amber-600 dark:text-amber-400 whitespace-nowrap border-r border-slate-100 dark:border-slate-800/60">
                        {guia.numeroGuia}
                      </td>

                      {/* 4. Certificado */}
                      <td className="py-3 px-3 text-center whitespace-nowrap border-r border-slate-100 dark:border-slate-800/60">
                        {renderCertificadoBadge(guia.certificado)}
                      </td>

                      {/* 5. Aspecto do Café (Qualidade e Chão de Fábrica - Lista Suspensa Dinâmica) */}
                      <td className="py-2.5 px-2 text-center whitespace-nowrap border-r border-slate-100 dark:border-slate-800/60">
                        {(() => {
                          const estilo = obterAspectoBadgeStyle(guia.aspecto);
                          return (
                            <div className="inline-block relative">
                              <select
                                value={guia.aspecto || ''}
                                onChange={(e) => handleAspectoSelectChange(guia, e.target.value)}
                                className={`px-2 py-0.5 rounded-md text-[11px] font-bold border cursor-pointer outline-none transition-all shadow-2xs ${
                                  estilo
                                    ? `${estilo.bg} ${estilo.text} ${estilo.border}`
                                    : 'bg-slate-50 dark:bg-slate-800/80 text-slate-400 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                                }`}
                                title="Identificação rápida do padrão de aspecto e qualidade do café (alimentado pelo Cadastro)"
                              >
                                <option value="" className="bg-white dark:bg-slate-900 text-slate-400 font-normal">
                                  - Aspecto -
                                </option>
                                {/* Garante que o aspecto atual apareça se não estiver na lista ativa */}
                                {guia.aspecto && !aspectosAtivos.includes(guia.aspecto) && (
                                  <option value={guia.aspecto} className="bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-bold">
                                    {guia.aspecto}
                                  </option>
                                )}
                                {aspectosAtivos.map(aspNome => (
                                  <option key={aspNome} value={aspNome} className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 font-bold">
                                    {aspNome}
                                  </option>
                                ))}
                              </select>
                            </div>
                          );
                        })()}
                      </td>

                      {/* 6. Quantidade de Sacas (Soma automática por passagem de mouse / arraste e seleção com Ctrl) */}
                      <td 
                        className="py-2.5 px-3 text-right font-mono font-bold whitespace-nowrap border-r border-slate-100 dark:border-slate-800/60 select-text cursor-pointer"
                        data-sacas-cell="true"
                        data-sacas-id={guia.id}
                        onMouseDown={(e) => handleSacasMouseDown(guia.id, filteredIdx, e)}
                        onMouseEnter={(e) => handleSacasMouseEnter(guia.id, filteredIdx, e)}
                        onClick={(e) => handleSacasClick(guia.id, filteredIdx, e)}
                      >
                        <div className="flex items-center justify-end">
                          <span
                            className={`inline-flex items-center gap-1.5 font-mono font-bold px-2.5 py-1 rounded-lg transition-all cursor-pointer select-text border ${
                              selectedSacasGuiaIds.includes(guia.id)
                                ? 'bg-amber-500/25 dark:bg-amber-400/25 text-amber-950 dark:text-amber-100 font-black border-amber-500/60 dark:border-amber-400/60 shadow-xs ring-1 ring-amber-500/30'
                                : 'text-slate-900 dark:text-slate-100 border-transparent hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:border-slate-200 dark:hover:border-slate-700'
                            }`}
                            title="Segure Ctrl e clique para somar linhas avulsas • Passe o mouse para somar em sequência"
                          >
                            {selectedSacasGuiaIds.includes(guia.id) && (
                              <Check size={12} className="text-amber-700 dark:text-amber-400 stroke-[3]" />
                            )}
                            <span>{Number(guia.quantidadeSacas).toLocaleString('pt-BR')}</span>
                          </span>
                        </div>
                      </td>

                      {/* 7. Previsão Término (Automática e Espelhada na Fila Real) */}
                      <td className="py-3 px-3 text-center whitespace-nowrap font-mono text-slate-600 dark:text-slate-400 border-r border-slate-100 dark:border-slate-800/60">
                        {(() => {
                          if (isConcluido) {
                            return formatarDataBr(guia.previsaoTermino || guia.dataTermino, guia.numeroGuia);
                          }
                          if (isCancelado) {
                            return <span className="text-slate-400 dark:text-slate-600 select-none font-medium">-</span>;
                          }
                          const prevCalculada = mapaPrevisoesFila.get(guia.id) || guia.previsaoTermino;
                          return (
                            <span className="font-bold text-slate-800 dark:text-slate-200">
                              {formatarDataBr(prevCalculada, guia.numeroGuia)}
                            </span>
                          );
                        })()}
                      </td>

                      {/* 8. Status com Dropdown Rápido (ou Badge Fixo se Concluído) */}
                      <td className="py-2.5 px-2 text-center whitespace-nowrap border-r border-slate-100 dark:border-slate-800/60">
                        {isConcluido ? (
                          <span 
                            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-black bg-blue-500/15 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-400/80 dark:border-blue-600 shadow-xs select-none"
                            title="Guia Concluída (Status Finalizado — Não é permitido alterar)"
                          >
                            <CheckCircle2 size={12} className="text-blue-500 shrink-0" />
                            <span>Concluído</span>
                          </span>
                        ) : (
                          <div className="inline-block relative">
                            <select
                              value={guia.status}
                              onChange={e => onStatusChange(guia.id, e.target.value as GuiaStatus)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer outline-none transition-all shadow-xs ${
                                guia.status === 'Em execução'
                                  ? 'bg-emerald-500/15 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border-emerald-400/80 dark:border-emerald-600 font-black shadow-[0_0_8px_rgba(16,185,129,0.2)]'
                                  : guia.status === 'Pausado'
                                  ? 'bg-amber-500/15 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border-amber-400/80 dark:border-amber-600 font-black shadow-[0_0_8px_rgba(245,158,11,0.2)]'
                                  : guia.status === 'Cancelado'
                                  ? 'bg-rose-500/15 dark:bg-rose-950/70 text-rose-700 dark:text-rose-400 border-rose-400/80 dark:border-rose-600 font-black shadow-[0_0_8px_rgba(244,63,94,0.2)]'
                                  : 'bg-slate-100 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700 font-bold'
                              }`}
                            >
                              <option value="Pendente" className="bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200">Pendente</option>
                              <option value="Em execução" className="bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 font-bold">Em execução</option>
                              <option value="Pausado" className="bg-white dark:bg-slate-900 text-amber-600 dark:text-amber-400 font-bold">Pausada</option>
                              <option value="Concluído" className="bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 font-bold">Concluído</option>
                              <option value="Cancelado" className="bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 font-bold">Cancelado</option>
                            </select>
                          </div>
                        )}
                      </td>

                      {/* 9. Observações com Alerta Visual em Vermelho Pulsante para Limpeza de Linha */}
                      <td className="py-3 px-4 max-w-[280px] border-r border-slate-100 dark:border-slate-800/60">
                        <div className="flex items-center gap-2 min-w-0">
                          {guia.necessarioLimparLinha && (
                            <span
                              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[10px] font-black uppercase tracking-wider shrink-0 select-none ${
                                guia.tipoLimpezaQualidade === 'completa'
                                  ? 'bg-rose-500/15 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border-rose-500/50 animate-pulse shadow-[0_0_8px_rgba(244,63,94,0.3)]'
                                  : 'bg-amber-500/15 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-500/50'
                              }`}
                              title={
                                guia.tipoLimpezaQualidade === 'completa'
                                  ? 'Atenção Operacional: Limpeza Completa exigida pela Qualidade!'
                                  : 'Atenção Operacional: Limpeza Padrão exigida pela Qualidade!'
                              }
                            >
                              <span className="relative flex h-2 w-2 shrink-0">
                                {guia.tipoLimpezaQualidade === 'completa' && (
                                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                                )}
                                <span className={`relative inline-flex rounded-full h-2 w-2 ${guia.tipoLimpezaQualidade === 'completa' ? 'bg-rose-500' : 'bg-amber-500'}`}></span>
                              </span>
                              <span>{guia.tipoLimpezaQualidade === 'completa' ? 'Limpeza Completa' : 'Limpeza Padrão'}</span>
                            </span>
                          )}
                          {guia.observacoes ? (
                            <span className="text-[11px] text-slate-600 dark:text-slate-300 truncate block flex-1 font-medium" title={guia.observacoes}>
                              {guia.observacoes}
                            </span>
                          ) : (
                            !guia.necessarioLimparLinha && (
                              <span className="text-slate-400 dark:text-slate-600 select-none">-</span>
                            )
                          )}
                        </div>
                      </td>

                      {/* 10. Ações: Somente o botão de exclamação (central de detalhes e ações) */}
                      <td className="py-2.5 px-2 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center">
                          <button
                            type="button"
                            onClick={() => setGuiaDetalhesTempo(guia)}
                            className="p-2 text-amber-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/50 rounded-xl transition-all cursor-pointer flex items-center justify-center shadow-xs active:scale-95"
                            title="Ver detalhes da guia, datas do processo, editar ou excluir"
                            aria-label={`Ver detalhes da guia ${guia.numeroGuia}`}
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

        {/* Rodapé da Tabela com Paginação Oficial de até 12 itens */}
        <div className="bg-slate-50 dark:bg-slate-800/60 px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between text-xs text-slate-500 dark:text-slate-400 gap-3">
          <div className="flex items-center gap-2">
            <span>
              Mostrando <strong>{paginatedGuias.length > 0 ? (currentPage - 1) * pageSize + 1 : 0}–{Math.min(currentPage * pageSize, filteredGuias.length)}</strong> de <strong>{filteredGuias.length}</strong> registros {filteredGuias.length !== guias.length && `(Total: ${guias.length})`}
            </span>
          </div>

          {/* Controles de Paginação */}
          {totalPages > 1 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-30 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:cursor-not-allowed flex items-center gap-1 font-medium"
                aria-label="Página anterior"
              >
                <ChevronLeft size={13} />
                <span>Anterior</span>
              </button>

              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Página {currentPage} de {totalPages}
              </span>

              <button
                type="button"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-30 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:cursor-not-allowed flex items-center gap-1 font-medium"
                aria-label="Próxima página"
              >
                <span>Próxima</span>
                <ChevronRight size={13} />
              </button>
            </div>
          )}

          <div className="flex items-center gap-4 flex-wrap">
            {isHistoricoView ? (
              <span>
                TOTAL: <strong className="text-emerald-600 dark:text-emerald-400 font-mono text-xs">{totalSacasFiltradas.toLocaleString('pt-BR')} sacas</strong>
              </span>
            ) : (
              <span>
                Fila Ativa: <strong className="text-amber-600 dark:text-amber-400 font-mono text-xs">{stats.sacasFilaAtiva.toLocaleString('pt-BR')} sacas</strong>
              </span>
            )}
            <span>
              Em Execução: <strong className="text-indigo-600 dark:text-indigo-400">{stats.emExecucaoCount}</strong>
            </span>
            <span>
              Concluídas: <strong className="text-emerald-600 dark:text-emerald-400">{stats.concluidasCount}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Modal de Confirmação para Alteração de Ordem na Fila (Dupla Confirmação) */}
      {pendingReorder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl p-6 space-y-4">
            {pendingReorder.step === 1 ? (
              <>
                <div className="flex items-center gap-3 text-amber-600 dark:text-amber-400">
                  <div className="p-2.5 rounded-xl bg-amber-100 dark:bg-amber-950/60">
                    <ArrowUpDown size={22} />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      Mover Posição na Sequência
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Etapa 1 de 2: Confirmação de Movimento
                    </p>
                  </div>
                </div>

                <div className="p-4 bg-slate-50 dark:bg-slate-800/70 rounded-xl border border-slate-200 dark:border-slate-700 text-xs space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 font-semibold">Guia:</span>
                    <span className="font-mono font-black text-amber-600 dark:text-amber-400 text-sm">
                      {pendingReorder.guiaNumero}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-200 dark:border-slate-700">
                    <span className="text-slate-500 font-semibold">Depositante:</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200 truncate max-w-[220px]">
                      {pendingReorder.depositante}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-around font-mono font-bold text-xs">
                    <div className="text-center">
                      <span className="text-[10px] uppercase font-sans text-slate-400 block font-bold">Posição Atual</span>
                      <span className="text-slate-700 dark:text-slate-300 text-base font-black">#{pendingReorder.fromPos}</span>
                    </div>
                    <div className="text-amber-500 font-black text-xl">➔</div>
                    <div className="text-center">
                      <span className="text-[10px] uppercase font-sans text-amber-500 block font-bold">Nova Posição</span>
                      <span className="text-amber-500 text-base font-black">#{pendingReorder.toPos}</span>
                    </div>
                  </div>
                  <p className="text-xs text-slate-800 dark:text-slate-200 text-center font-bold">
                    Você deseja mover esta guia de #{pendingReorder.fromPos} para #{pendingReorder.toPos}?
                  </p>
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setPendingReorder(null)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={confirmPendingReorderStep1}
                    className="px-5 py-2 bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer flex items-center gap-1.5"
                  >
                    <Check size={14} />
                    <span>Confirmar Movimentação</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-3 text-amber-600 dark:text-amber-400">
                  <div className="p-2.5 rounded-xl bg-amber-100 dark:bg-amber-950/60">
                    <AlertTriangle size={22} />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      Confirmação de Segurança da Sequência
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Etapa 2 de 2: Confirmação Definitiva
                    </p>
                  </div>
                </div>

                <div className="p-4 bg-amber-50/60 dark:bg-amber-950/20 rounded-xl border border-amber-200 dark:border-amber-900/40 text-xs space-y-2.5">
                  <p className="text-sm font-black text-slate-900 dark:text-slate-100 text-center leading-snug">
                    Tem certeza que deseja realizar esta alteração na sequência?
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 text-center font-medium">
                    A guia <strong>{pendingReorder.guiaNumero}</strong> ({pendingReorder.depositante}) passará da posição <strong>#{pendingReorder.fromPos}</strong> para <strong>#{pendingReorder.toPos}</strong> na {nomeFila.toLowerCase()}.
                  </p>
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setPendingReorder(prev => prev ? { ...prev, step: 1 } : null)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    Voltar
                  </button>
                  <button
                    type="button"
                    onClick={confirmPendingReorderStep2}
                    className="px-5 py-2 bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer flex items-center gap-1.5"
                  >
                    <Check size={14} />
                    <span>Sim, Realizar Alteração</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Modal de Confirmação Segura de Exclusão (Dupla Confirmação: Passo 1 digitar EXCLUIR, Passo 2 confirmação explícita) */}
      {guiaToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl p-6 space-y-4">
            {deleteStep === 1 ? (
              <>
                <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
                  <div className="p-2 rounded-xl bg-rose-100 dark:bg-rose-950/60">
                    <AlertTriangle size={22} />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      Excluir Guia da Sequência
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Etapa 1 de 2: Confirmação por palavra-chave
                    </p>
                  </div>
                </div>

                <div className="p-3 bg-rose-50/50 dark:bg-rose-950/20 rounded-xl border border-rose-200 dark:border-rose-900/40 text-xs space-y-1.5 text-slate-700 dark:text-slate-300">
                  <p>
                    Guia: <strong className="font-mono text-rose-600 dark:text-rose-400">{guiaToDelete.numeroGuia}</strong>
                  </p>
                  <p>
                    Depositante: <strong>{guiaToDelete.depositante}</strong>
                  </p>
                  <p>
                    Volume: <strong>{Number(guiaToDelete.quantidadeSacas).toLocaleString('pt-BR')} sacas</strong>
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Para prosseguir, digite a palavra <span className="text-rose-600 dark:text-rose-400 font-mono font-bold">EXCLUIR</span> abaixo:
                  </label>
                  <input
                    type="text"
                    autoFocus
                    value={deleteConfirmText}
                    onChange={e => setDeleteConfirmText(e.target.value)}
                    placeholder="Digite EXCLUIR para continuar"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-rose-500 outline-none uppercase font-mono"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => { setGuiaToDelete(null); setDeleteConfirmText(''); setDeleteStep(1); }}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={deleteConfirmText.trim().toUpperCase() !== 'EXCLUIR'}
                    onClick={confirmDeleteGuiaStep1}
                    className="px-5 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-40 disabled:hover:bg-rose-600 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer disabled:cursor-not-allowed flex items-center gap-1.5"
                  >
                    <span>Prosseguir</span>
                    <ChevronRight size={14} />
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
                  <div className="p-2 rounded-xl bg-rose-100 dark:bg-rose-950/60">
                    <Trash2 size={22} />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      Confirmação Definitiva de Exclusão
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Etapa 2 de 2: Confirmação explícita de segurança
                    </p>
                  </div>
                </div>

                <div className="p-4 bg-rose-50/70 dark:bg-rose-950/30 rounded-xl border border-rose-200 dark:border-rose-900/50 text-xs space-y-2">
                  <p className="text-sm font-black text-rose-700 dark:text-rose-300 text-center leading-snug">
                    Tem certeza que deseja excluir este registro?
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 text-center">
                    Esta ação é irreversível e removerá permanentemente a guia <strong>{guiaToDelete.numeroGuia}</strong> ({guiaToDelete.depositante}) da {nomeFila.toLowerCase()}.
                  </p>
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setDeleteStep(1)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    Voltar
                  </button>
                  <button
                    type="button"
                    onClick={confirmDeleteGuiaFinal}
                    className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer flex items-center gap-1.5"
                  >
                    <Trash2 size={14} />
                    <span>Sim, Confirmar e Excluir</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Modal de Confirmação Segura para Edição (Passo 1: Digitar EDITAR) */}
      {guiaToEditPrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/60 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl p-6 space-y-4">
            <div className="flex items-center gap-3 text-amber-600 dark:text-amber-400">
              <div className="p-2 rounded-xl bg-amber-100 dark:bg-amber-950/60">
                <Edit3 size={22} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Confirmação de Segurança — Editar Guia
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Camada de proteção para alteração de registros na fila
                </p>
              </div>
            </div>

            <div className="p-3 bg-amber-50/50 dark:bg-amber-950/20 rounded-xl border border-amber-200 dark:border-amber-900/40 text-xs space-y-1.5 text-slate-700 dark:text-slate-300">
              <div className="flex items-center justify-between">
                <span>Guia: <strong className="font-mono text-amber-600 dark:text-amber-400">{guiaToEditPrompt.numeroGuia}</strong></span>
                {guiaToEditPrompt.status === 'Concluído' && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                    Status: Concluído
                  </span>
                )}
              </div>
              <p>
                Depositante: <strong>{guiaToEditPrompt.depositante}</strong>
              </p>
              <p>
                Volume: <strong>{Number(guiaToEditPrompt.quantidadeSacas).toLocaleString('pt-BR')} sacas</strong>
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Para prosseguir com a edição desta guia, digite a palavra <span className="text-amber-600 dark:text-amber-400 font-mono font-bold">EDITAR</span> abaixo:
              </label>
              <input
                type="text"
                autoFocus
                value={editConfirmText}
                onChange={e => setEditConfirmText(e.target.value)}
                placeholder="Digite EDITAR para continuar"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-amber-500 outline-none uppercase font-mono"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => { setGuiaToEditPrompt(null); setEditConfirmText(''); }}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={editConfirmText.trim().toUpperCase() !== 'EDITAR'}
                onClick={() => {
                  const target = guiaToEditPrompt;
                  setGuiaToEditPrompt(null);
                  setEditConfirmText('');
                  setEditingGuia(target);
                  setIsModalOpen(true);
                }}
                className="px-5 py-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-40 disabled:hover:bg-amber-600 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer disabled:cursor-not-allowed flex items-center gap-1.5"
              >
                <Edit3 size={14} />
                <span>Prosseguir para Edição</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal para Definir Posição na Fila (ao clicar na mãozinha ou na posição) */}
      {guiaToReposition && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl p-6 space-y-4">
            <div className="flex items-center gap-3 text-amber-600 dark:text-amber-400">
              <div className="p-2.5 rounded-xl bg-amber-100 dark:bg-amber-950/60">
                <ArrowUpDown size={22} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Alterar Ordem na Fila
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Defina a nova posição de processamento da guia
                </p>
              </div>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 text-xs space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Nº Guia:</span>
                <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                  {guiaToReposition.guia.numeroGuia}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Depositante:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200 text-right truncate max-w-[240px]">
                  {guiaToReposition.guia.depositante}
                </span>
              </div>
              <div className="flex justify-between items-center pt-1 border-t border-slate-200 dark:border-slate-700 font-mono">
                <span className="text-slate-500">Posição Atual:</span>
                <span className="font-bold text-slate-700 dark:text-slate-300">
                  #{guiaToReposition.currentPos} de {filteredGuias.length}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Nova Posição Desejada (1 a {filteredGuias.length}):
              </label>
              <input
                type="number"
                min={1}
                max={filteredGuias.length}
                value={guiaToReposition.targetPos}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  if (!isNaN(val)) {
                    const clamped = Math.max(1, Math.min(filteredGuias.length, val));
                    setGuiaToReposition(prev => prev ? { ...prev, targetPos: clamped } : null);
                  }
                }}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-center text-sm font-mono font-bold text-amber-600 dark:text-amber-400 focus:ring-2 focus:ring-amber-500 outline-none"
              />

              {/* Atalhos Rápidos */}
              <div className="grid grid-cols-4 gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => setGuiaToReposition(prev => prev ? { ...prev, targetPos: 1 } : null)}
                  className="py-1.5 px-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-300 rounded-lg transition-colors cursor-pointer text-center"
                >
                  1º (Topo)
                </button>
                <button
                  type="button"
                  disabled={guiaToReposition.targetPos <= 1}
                  onClick={() => setGuiaToReposition(prev => prev ? { ...prev, targetPos: Math.max(1, prev.targetPos - 1) } : null)}
                  className="py-1.5 px-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-40 text-[11px] font-semibold text-slate-700 dark:text-slate-300 rounded-lg transition-colors cursor-pointer text-center"
                >
                  ▲ Subir 1
                </button>
                <button
                  type="button"
                  disabled={guiaToReposition.targetPos >= filteredGuias.length}
                  onClick={() => setGuiaToReposition(prev => prev ? { ...prev, targetPos: Math.min(filteredGuias.length, prev.targetPos + 1) } : null)}
                  className="py-1.5 px-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-40 text-[11px] font-semibold text-slate-700 dark:text-slate-300 rounded-lg transition-colors cursor-pointer text-center"
                >
                  ▼ Descer 1
                </button>
                <button
                  type="button"
                  onClick={() => setGuiaToReposition(prev => prev ? { ...prev, targetPos: filteredGuias.length } : null)}
                  className="py-1.5 px-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-300 rounded-lg transition-colors cursor-pointer text-center"
                >
                  Último
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setGuiaToReposition(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmReposition}
                className="px-5 py-2 bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Check size={14} />
                <span>Salvar Nova Posição</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Senha para Planilha Excel (.xlsx) */}
      {isExcelPasswordModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl p-6 space-y-4">
            <div className="flex items-center gap-3 text-emerald-600 dark:text-emerald-400">
              <div className="p-2.5 rounded-xl bg-emerald-100 dark:bg-emerald-950/60">
                <KeyRound size={22} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Acesso Protegido - Planilha Excel
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Autenticação necessária para importar, exportar ou baixar modelos
                </p>
              </div>
            </div>

            <form onSubmit={handleUnlockExcel} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Digite a senha de liberação:
                </label>
                <div className="relative">
                  <input
                    type={showExcelPassword ? 'text' : 'password'}
                    autoFocus
                    value={excelPasswordInput}
                    onChange={(e) => {
                      setExcelPasswordInput(e.target.value);
                      if (excelPasswordError) setExcelPasswordError(false);
                    }}
                    placeholder="Digite a senha autorizada"
                    className={`w-full pl-3 pr-10 py-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl text-xs font-medium text-slate-900 dark:text-slate-100 outline-none transition-all ${
                      excelPasswordError 
                        ? 'border-rose-500 focus:ring-2 focus:ring-rose-500/30' 
                        : 'border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-emerald-500/40'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowExcelPassword(prev => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showExcelPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {excelPasswordError && (
                  <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold flex items-center gap-1 mt-1">
                    <AlertTriangle size={13} />
                    <span>Senha incorreta. Acesso restrito.</span>
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsExcelPasswordModalOpen(false);
                    setExcelPasswordInput('');
                    setExcelPasswordError(false);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!excelPasswordInput.trim()}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-40 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <KeyRound size={14} />
                  <span>Desbloquear Acesso</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Criação / Edição */}
      <GuiaModal
        isOpen={isModalOpen}
        onClose={() => { setIsModalOpen(false); setEditingGuia(null); }}
        onSave={guiaData => {
          if ('id' in guiaData) {
            onUpdateGuia(guiaData as GuiaRebeneficio);
          } else {
            onAddGuia(guiaData);
          }
        }}
        editingGuia={editingGuia}
        producaoMedia={producaoMediaOficial}
        depositantesCadastrados={depositantesCadastrados}
        aspectosCadastrados={aspectosCadastrados}
      />

      {/* Modal de Confirmação Obrigatória de Alteração de Aspecto */}
      {pendingAspectoChange && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-alterar-aspecto-titulo"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 max-w-md w-full shadow-2xl space-y-5 animate-scale-in">
            <div className="flex items-center gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center border border-amber-500/30 shrink-0">
                <AlertCircle size={22} />
              </div>
              <div>
                <h3 id="modal-alterar-aspecto-titulo" className="text-base font-black text-slate-900 dark:text-white uppercase tracking-wider">
                  ALTERAR ASPECTO?
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Guia {pendingAspectoChange.guia.numeroGuia} • {pendingAspectoChange.guia.depositante}
                </p>
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-slate-950/60 rounded-xl p-3.5 border border-slate-200/80 dark:border-slate-800 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400 font-medium">Aspecto atual:</span>
                <span className="font-bold text-slate-800 dark:text-slate-200 px-2.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800">
                  {pendingAspectoChange.aspectoAnterior || 'Sem aspecto'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400 font-medium">Novo aspecto:</span>
                <span className="font-black text-amber-700 dark:text-amber-300 px-2.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40">
                  {pendingAspectoChange.novoAspecto || 'Sem aspecto'}
                </span>
              </div>
              <p className="pt-2 text-slate-700 dark:text-slate-300 text-center font-medium border-t border-slate-200/60 dark:border-slate-800/80">
                Confirma a alteração do Aspecto desta guia?
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                disabled={isSavingAspecto}
                onClick={handleCancelAspectoChange}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isSavingAspecto}
                onClick={handleConfirmAspectoChange}
                className="px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider bg-amber-600 hover:bg-amber-500 text-white shadow-md shadow-amber-600/30 transition-all cursor-pointer disabled:opacity-50 flex items-center gap-1.5 active:scale-95"
              >
                {isSavingAspecto ? (
                  <span>Salvando...</span>
                ) : (
                  <>
                    <Check size={14} />
                    <span>Confirmar Alteração</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Detalhes de Tempo, Histórico e Observações */}
      <GuiaDetalhesTempoModal
        isOpen={Boolean(guiaDetalhesTempo)}
        onClose={() => setGuiaDetalhesTempo(null)}
        guia={guiaDetalhesTempo}
        logs={logs}
        posicaoFila={guiaDetalhesTempo ? (guiasAtivas.findIndex(g => g.id === guiaDetalhesTempo.id) + 1 || undefined) : undefined}
        previsaoTerminoCalculada={guiaDetalhesTempo ? (mapaPrevisoesFila.get(guiaDetalhesTempo.id) || guiaDetalhesTempo.previsaoTermino) : undefined}
        themeColor={themeColor}
        onEdit={(g) => {
          setGuiaDetalhesTempo(null);
          setGuiaToEditPrompt(g);
          setEditConfirmText('');
        }}
        onDelete={(g) => {
          setGuiaDetalhesTempo(null);
          setGuiaToDelete(g);
          setDeleteConfirmText('');
          setDeleteStep(1);
        }}
      />
    </div>
  );
};
