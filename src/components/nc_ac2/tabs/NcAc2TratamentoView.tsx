// src/components/nc_ac2/tabs/NcAc2TratamentoView.tsx
// Página Única de Tratamento da Não Conformidade (5 Etapas Integradas e Conduzidas)

import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  NcAc2Record,
  NcAc2Status,
  NcAc2Nivel,
  NcAc2Severity,
  NcAc2Disposicao,
  NcAc2Plano5W2HItem,
  Plano5W2HPriority,
  Plano5W2HStatus,
  NcAc2EficaciaStatus,
  NcAc2FmeaItem,
  NCAC2_SETORES_HOMOLOGADOS,
  NcAc2CincoPorques,
  NcAc2IshikawaData,
  NcAc2RetificacaoItem,
  NcAc2EvidenciaItem,
  NcAc2Reuniao,
  NcAc2HistoricoAlteracaoItem,
  NcAc2CustomSlaConfig,
  NcAc2Setor,
  NcAc2Local,
  NcAc2OrigemItem,
  NcAc2DisposicaoItem,
  NcAc2TipoFalhaItem
} from '../../../types/ncAc2Types';
import { isWilianUser, useUI } from '../../../context/UIContext';
import { useAuth } from '../../../context/AuthContext';
import { canReopenOrEditAnyNc } from '../../../rbac';
import { logSystemEvent } from '../../../services/systemLogService';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Flame,
  ShieldCheck,
  ShieldAlert,
  Target,
  GitFork,
  HelpCircle,
  Plus,
  Trash2,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Save,
  Check,
  X,
  Sparkles,
  Layers,
  Wrench,
  Building2,
  User,
  Calendar,
  CalendarPlus,
  DollarSign,
  FileText,
  AlertCircle,
  Eye,
  FileSpreadsheet,
  Share2,
  Link2,
  UserCheck,
  History,
  Send,
  Info,
  Lock,
  FileSignature,
  Camera,
  Image as ImageIcon,
  ClipboardPaste,
  Loader2,
  ArrowRightLeft,
  Edit3,
  Pencil,
  Search,
  Upload,
  Download,
  Paperclip,
  Settings,
  MoreVertical,
  RotateCcw,
  Mail,
  Copy
} from 'lucide-react';
import {
  addNcAc2Log,
  getLocalDateStr,
  formatLocalDateBr,
  isValidEvidenceUrl,
  formatEvidenceUrl,
  recomendarNivelNc,
  encontrarOcorrenciasSemelhantes,
  validarEncerramentoNc,
  canApproveCriticalNc,
  getExigenciasCriticidade,
  calcularProximaEntrega,
  uploadNcAc2FotoEvidencia,
  uploadNcAc2ArquivoEvidencia,
  deleteNcAc2ArquivoEvidencia,
  syncNcAc2ToFirestore,
  isCausaRaizConfirmada,
  obterNcAc2ThumbSrc,
  carregarNcAc2FotoCompleta,
  carregarNcAc2FotoFullData,
  loadStoredNcAc2Reunioes,
  saveNcAc2Reuniao,
  loadStoredNcAc2Origens,
  loadStoredNcAc2Setores,
  loadStoredNcAc2Locais,
  formatNcAc2DisplayId,
  isRecordInEficaciaStage,
  getEficaciaDeadlineInfo,
  buildEficaciaNotificationEmail,
  extractSuggestedEficaciaEmails,
  applyEficaciaInitialDeadline,
  applyEficaciaProrrogacao
} from '../../../services/ncAc2Data';
import { getOrigemBadge } from './NcAc2AnalisesTab';
import { NcAc2ConfirmarCausaModal } from '../components/NcAc2ConfirmarCausaModal';
import { NcAc2RetificacaoModal } from '../components/NcAc2RetificacaoModal';
import { NcAc2EditarAutorModal } from '../components/NcAc2EditarAutorModal';
import { NcAc2EditarSlaModal } from '../components/NcAc2EditarSlaModal';
import {
  NcAc2Acao5W2HModal,
  NcAc2DeleteAcaoModal,
  NcAc2FotoZoomModal,
  NcAc2QuickMeetingModal,
  NcAc2MeetingMinuteModal
} from '../components/NcAc2TratamentoModals';
import { AppUser } from '../../../types';
import {
  calculateRecordSla,
  calculateBusinessDeadline,
  formatCustomSlaJornada,
  formatBusinessHoursAndMinutes,
  formatDateTimeBR,
  parseDateSafe,
  SlaCalculationResult
} from '../../../services/businessTimeService';

interface NcAc2TratamentoViewProps {
  record: NcAc2Record;
  records: NcAc2Record[];
  onBack: () => void;
  onSaveRecord: (record: NcAc2Record, isAuthorizedOverride?: boolean) => Promise<{ success: boolean; isRemoteConfirmed?: boolean; error?: string } | void> | void;
  onOpenDossieModal?: (record: NcAc2Record) => void;
  reunioes?: NcAc2Reuniao[];
  onNavigateToReunioes?: (recordId: string) => void;
  currentUser?: {
    name?: string;
    email?: string;
    role?: string;
  };
  setores?: NcAc2Setor[];
  locais?: NcAc2Local[];
  origens?: NcAc2OrigemItem[];
  disposicoes?: NcAc2DisposicaoItem[];
  tiposFalha?: NcAc2TipoFalhaItem[];
}

export const NcAc2TratamentoView: React.FC<NcAc2TratamentoViewProps> = ({
  record,
  records,
  onBack,
  onSaveRecord,
  onOpenDossieModal,
  reunioes: propReunioes,
  onNavigateToReunioes,
  currentUser,
  setores: propSetores,
  locais: propLocais,
  origens: propOrigens,
  disposicoes: propDisposicoes,
  tiposFalha: propTiposFalha
}) => {
  const currentUserName = (currentUser as any)?.displayName || currentUser?.name || (currentUser as any)?.username || currentUser?.email?.split('@')[0] || 'Gestor da Qualidade';
  const hojeStr = getLocalDateStr();
  const isOM = record.tipo === 'OM' || record.tipoRegistro === 'OM';
  const foiReclassificadaParaOM = isOM && record.tipoOriginal === 'NC';
  const { addNotification } = useUI();
  const { user: authUser } = useAuth();
  const resolvedUser = authUser || (currentUser as any);

  // Atualizador dinâmico do relógio de SLA (a cada 60s enquanto a tela estiver aberta)
  const [slaTick, setSlaTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setSlaTick(t => t + 1), 60000);
    return () => clearInterval(timer);
  }, []);

  // Cálculo Oficial do SLA de 48 Horas Úteis e Status de Prazo
  const slaCalc: SlaCalculationResult = useMemo(() => {
    return calculateRecordSla(record, new Date());
  }, [record, slaTick]);

  // Salvamento Automático (Autosave de rascunhos em background sem alertas intrusivos)
  const [isAutosaving, setIsAutosaving] = useState(false);
  const [lastAutosavedAt, setLastAutosavedAt] = useState<string | null>(null);
  const autosaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Permissões de edição e governança (Requisito Oficial)
  const isAdmin = Boolean(
    resolvedUser?.role === 'admin' ||
    (resolvedUser as any)?.role === 'administrador' ||
    (resolvedUser as any)?.role === 'master' ||
    (resolvedUser as any)?.isAdmin === true ||
    isWilianUser(resolvedUser?.email || currentUser?.email)
  );
  const canMasterNc = useMemo(() => canReopenOrEditAnyNc(resolvedUser), [resolvedUser]);
  const podeHomologarAprovacao = useMemo(() => canApproveCriticalNc(resolvedUser), [resolvedUser]);
  const isEmitente = Boolean(
    (record.opened_by_user_id && (currentUser as any)?.id && String(record.opened_by_user_id) === String((currentUser as any)?.id)) ||
    (record.opened_by_name && currentUserName && record.opened_by_name.trim().toLowerCase() === currentUserName.trim().toLowerCase()) ||
    (record.emitente && currentUserName && record.emitente.trim().toLowerCase() === currentUserName.trim().toLowerCase()) ||
    (record.criadoPor && currentUserName && record.criadoPor.trim().toLowerCase() === currentUserName.trim().toLowerCase()) ||
    (currentUser?.email && record.emitente && record.emitente.toLowerCase().includes(currentUser.email.toLowerCase()))
  );
  const isResponsavelTratamento = Boolean(
    (record.responsavelTratamento && currentUserName && record.responsavelTratamento.trim().toLowerCase() === currentUserName.trim().toLowerCase()) ||
    (record.assigned_user_name && currentUserName && record.assigned_user_name.trim().toLowerCase() === currentUserName.trim().toLowerCase()) ||
    (record.assigned_user_id && (currentUser as any)?.id && String(record.assigned_user_id) === String((currentUser as any)?.id)) ||
    (record.responsavelEtapaAtual && currentUserName && record.responsavelEtapaAtual.trim().toLowerCase() === currentUserName.trim().toLowerCase()) ||
    (record.responsavelInicial && currentUserName && record.responsavelInicial.trim().toLowerCase() === currentUserName.trim().toLowerCase())
  );

  // Status atual
  const statusAtual: NcAc2Status = record.status || 'ABERTA';
  const isEncerrada = statusAtual === 'ENCERRADA' || record.workflowStage === 'encerrada' || record.statusGeral === 'Concluído';
  const isBloqueadaPorEncerramento = isEncerrada && !canMasterNc;

  // 1. Dados iniciais (Abertura): Criador/emitente (enquanto aberta) ou Master NC / Admin (sempre).
  const podeEditarAbertura = canMasterNc || (!isEncerrada && (isAdmin || isEmitente));
  const podeAlterarParaOM = !isOM && (canMasterNc || (!isEncerrada && (isAdmin || isEmitente)));

  // Modal de Alteração de NC para OM (Oportunidade de Melhoria)
  const [isAlterarOmModalOpen, setIsAlterarOmModalOpen] = useState(false);
  const [motivoAlterarOm, setMotivoAlterarOm] = useState('');
  const [isSalvandoAlteracaoOm, setIsSalvandoAlteracaoOm] = useState(false);

  const handleConfirmarAlterarParaOM = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!podeAlterarParaOM || isSalvandoAlteracaoOm) return;
    const motivoLimpo = motivoAlterarOm.trim();
    if (motivoLimpo.length < 3) {
      showMsg('Informe o motivo da alteração para Oportunidade de Melhoria.', 'erro');
      return;
    }

    setIsSalvandoAlteracaoOm(true);
    try {
      const nowIso = new Date().toISOString();
      const codigoAnterior = formatNcAc2DisplayId(record.numRegistro, 'NC');
      const codigoNovo = formatNcAc2DisplayId(record.numRegistro, 'OM');

      const updated: NcAc2Record = {
        ...record,
        tipo: 'OM',
        tipoRegistro: 'OM',
        tipoOriginal: 'NC',
        reclassificadoEm: nowIso,
        reclassificadoPor: currentUserName,
        motivoReclassificacao: motivoLimpo,
        atualizadoEm: nowIso,
        atualizadoPor: currentUserName,
        updatedBy: currentUserName
      };

      const recordComHist = registrarHistoricoAlteracao(
        'Reclassificação de Tipo (NC para OM)',
        `Alterada de ${codigoAnterior} para ${codigoNovo} por ${currentUserName} preservando numeração e ordem. Motivo: ${motivoLimpo}`,
        updated
      );

      await Promise.resolve(onSaveRecord(recordComHist));
      addNcAc2Log(
        'Reclassificação NC para OM',
        `Registro ${codigoAnterior} alterado para ${codigoNovo} (ordem e numeração preservadas)`,
        `Responsável: ${currentUserName} | Motivo: ${motivoLimpo}`,
        currentUserName,
        record.id
      );
      setIsAlterarOmModalOpen(false);
      setMotivoAlterarOm('');
      showMsg(`Ocorrência alterada para ${codigoNovo} (Oportunidade de Melhoria) preservando número e ordem.`);
    } catch (err: any) {
      showMsg(err?.message || 'Erro ao alterar ocorrência para OM.', 'erro');
    } finally {
      setIsSalvandoAlteracaoOm(false);
    }
  };

  // 2. Dados de tratamento (Etapas subsequentes 2 a 6): Responsável pelo tratamento (enquanto aberta) ou Master NC / Admin (sempre).
  const semResponsavelAtribuido = !record.responsavelTratamento && !record.assigned_user_id && !record.assigned_user_name && !record.responsavelInicial;
  const podeEditarTratamento = canMasterNc || (!isEncerrada && (isAdmin || isResponsavelTratamento || semResponsavelAtribuido));

  // Compartilhamento direto via Deep Link (?ncId=...)
  const [linkCopiado, setLinkCopiado] = useState(false);
  const handleCopyShareLink = () => {
    try {
      const origin = window.location.origin;
      const pathname = window.location.pathname;
      const shareUrl = `${origin}${pathname}#/nc_ac2?ncId=${encodeURIComponent(record.id)}`;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(shareUrl);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = shareUrl;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setLinkCopiado(true);
      showMsg('Link copiado! Envie este link para o próximo responsável continuar a tratativa.');
      setTimeout(() => setLinkCopiado(false), 3000);
    } catch (_) { }
  };

  // Histórico auditado de alterações da ocorrência
  const [isHistoricoExpanded, setIsHistoricoExpanded] = useState(false);
  const [isModalEditarAutorOpen, setIsModalEditarAutorOpen] = useState(false);
  const [isModalEditarSlaOpen, setIsModalEditarSlaOpen] = useState(false);
  const [isActionsMenuOpen, setIsActionsMenuOpen] = useState(false);
  const [isMasterEditMode, setIsMasterEditMode] = useState(false);
  const actionsMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setIsMasterEditMode(false);
    setIsActionsMenuOpen(false);
  }, [record.id]);

  useEffect(() => {
    if (!isActionsMenuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (actionsMenuRef.current && !actionsMenuRef.current.contains(event.target as Node)) {
        setIsActionsMenuOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsActionsMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isActionsMenuOpen]);


  const handleConfirmarAlteracaoSla = (novoConfig: NcAc2CustomSlaConfig) => {
    const slaAnterior = slaCalc.formattedHorasUteis || '48 horas úteis';
    const novaJornada = formatCustomSlaJornada(novoConfig);
    const novoSlaStr = `${novoConfig.requiredBusinessHours} horas úteis (${novaJornada})`;

    const startDt = record.opened_at ? parseDateSafe(record.opened_at) : new Date(record.criadoEm || Date.now());
    const novaDataLimite = calculateBusinessDeadline(startDt, novoConfig.requiredBusinessHours, novoConfig);

    const updated: NcAc2Record = {
      ...record,
      slaCustomConfig: novoConfig,
      sla_deadline: novaDataLimite.toISOString(),
      // PRESERVAÇÃO ESTRITA: data e hora originais de abertura inalteradas
      opened_at: record.opened_at,
      criadoEm: record.criadoEm,
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUserName
    };

    const detalhes = `SLA alterado de "${slaAnterior}" para "${novoSlaStr}". Novo prazo limite calculado: ${formatDateTimeBR(novaDataLimite)}. Ação administrativa por ${currentUserName}. Data de abertura original preservada.`;
    const recordComHist = registrarHistoricoAlteracao('Configuração de SLA', detalhes, updated);

    addNcAc2Log(
      'Configuração de SLA',
      `SLA do registro ${record.numRegistro} alterado para ${novoSlaStr}`,
      detalhes,
      currentUserName,
      record.id
    );

    onSaveRecord(recordComHist, true);
    setIsModalEditarSlaOpen(false);
    showMsg(`SLA do registro ajustado com sucesso para ${novoConfig.requiredBusinessHours}h úteis.`, 'ok');
  };

  const handleConfirmarAlteracaoAutor = (novoUsuario: AppUser) => {
    const autorAnterior = record.opened_by_name || record.emitente || 'Não informado';
    const novoNome = novoUsuario.name || novoUsuario.displayName || novoUsuario.username || 'Colaborador';

    const updated: NcAc2Record = {
      ...record,
      opened_by_user_id: novoUsuario.id,
      opened_by_name: novoNome,
      emitente: novoNome,
      // PRESERVAÇÃO ESTRITA: data e hora originais inalteradas, SLA inalterado
      opened_at: record.opened_at,
      criadoEm: record.criadoEm,
      dataAbertura: record.dataAbertura,
      prazoEtapaAtual: record.prazoEtapaAtual,
      status: record.status,
      closed_at: record.closed_at,
      closed_by_name: record.closed_by_name,
      closed_by_user_id: record.closed_by_user_id
    };

    const detalhes = `Aberto por alterado de "${autorAnterior}" para "${novoNome}". Ação administrativa executada por ${currentUserName}. Data de abertura e SLA preservados.`;
    const recordComHist = registrarHistoricoAlteracao('Aberto por', detalhes, updated);

    onSaveRecord(recordComHist, true);
    showMsg(`Autor do registro alterado com sucesso para ${novoNome}.`, 'ok');
  };

  const registrarHistoricoAlteracao = (campoOuEtapa: string, detalhes: string, baseRecord: NcAc2Record): NcAc2Record => {
    const novoItem: NcAc2HistoricoAlteracaoItem = {
      id: `alt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      dataHora: new Date().toISOString(),
      usuario: currentUserName,
      campoOuEtapa,
      detalhes
    };
    return {
      ...baseRecord,
      historicoAlteracoes: [novoItem, ...(baseRecord.historicoAlteracoes || [])],
      atualizadoPor: currentUserName,
      atualizadoEm: new Date().toISOString()
    };
  };


  // Gestão Integrada de Reuniões da Ocorrência (Requisitos Itens 33-35 e Sugestão 5)
  const [localReunioes, setLocalReunioes] = useState<NcAc2Reuniao[]>(() =>
    propReunioes || loadStoredNcAc2Reunioes()
  );

  useEffect(() => {
    if (propReunioes) setLocalReunioes(propReunioes);
  }, [propReunioes]);

  const reunioesDaOcorrencia = useMemo(() => {
    return localReunioes.filter(
      r => r.registroId === record.id || r.registroNumero === record.numRegistro
    );
  }, [localReunioes, record.id, record.numRegistro]);

  const [showQuickMeetingModal, setShowQuickMeetingModal] = useState(false);
  const [quickTitulo, setQuickTitulo] = useState('');
  const [quickData, setQuickData] = useState(hojeStr);
  const [quickHorario, setQuickHorario] = useState('09:00');
  const [quickLocal, setQuickLocal] = useState('Sala de Reuniões SGQ');
  const [quickPauta, setQuickPauta] = useState('');
  const [selectedMeetingForMinute, setSelectedMeetingForMinute] = useState<NcAc2Reuniao | null>(null);

  const handleOpenQuickMeeting = (presetData?: string, presetLocal?: string) => {
    setQuickTitulo(`Alinhamento sobre ${record.numRegistro}`);
    setQuickData(presetData || hojeStr);
    setQuickHorario('09:00');
    setQuickLocal(presetLocal || 'Sala de Reuniões SGQ');
    setQuickPauta(`Pauta de alinhamento e plano para a ocorrência ${record.numRegistro}.`);
    setShowQuickMeetingModal(true);
  };

  const handleSaveQuickMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitulo.trim()) return;

    const nova: NcAc2Reuniao = {
      id: `reuniao_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      tipoRegistro: isOM ? 'OM' : 'NC',
      registroId: record.id,
      registroNumero: record.numRegistro,
      registroTitulo: record.titulo || record.descricaoDesvio?.slice(0, 50),
      titulo: quickTitulo.trim(),
      data: quickData,
      horario: quickHorario,
      local: quickLocal.trim() || 'Sala de Reuniões',
      pauta: quickPauta.trim(),
      participantes: [currentUserName],
      status: 'Agendada',
      criadoEm: new Date().toISOString(),
      criadoPor: currentUserName
    };

    const res = await saveNcAc2Reuniao(nova, currentUserName);
    if (res.success) {
      setLocalReunioes(prev => [nova, ...prev]);
      setShowQuickMeetingModal(false);
      showMsg('Reunião agendada com sucesso!');
    }
  };

  // Ocorrências semelhantes / propostas relacionadas
  const semelhantes = useMemo(() => {
    return encontrarOcorrenciasSemelhantes(
      record.titulo || record.descricaoDesvio,
      record.departamento,
      record.equipamentoId,
      record.id,
      records
    );
  }, [record, records]);

  // Nível da ocorrência (padrão calculado ou definido)
  const nivelAtual: NcAc2Nivel = record.nivel || recomendarNivelNc(record.gravidade, semelhantes.length > 0, record.envolveMaquina);
  const exigencias = useMemo(() => getExigenciasCriticidade(record.gravidade || 'Média'), [record.gravidade]);

  // Estados de controle das opções expansíveis da Etapa 3 (Investigação em Accordion Exclusivo) com persistência contínua
  const [activeInvestigacaoAccordion, setActiveInvestigacaoAccordion] = useState<'6m' | 'porques' | 'fmea' | null>(() => {
    try {
      const saved = sessionStorage.getItem(`capri_ncac2_accordion_${record.id}`) || localStorage.getItem(`capri_ncac2_accordion_${record.id}`);
      if (saved && ['6m', 'porques', 'fmea'].includes(saved)) {
        return saved as '6m' | 'porques' | 'fmea';
      }
    } catch (_) { }
    return null;
  });

  useEffect(() => {
    try {
      if (activeInvestigacaoAccordion) {
        sessionStorage.setItem(`capri_ncac2_accordion_${record.id}`, activeInvestigacaoAccordion);
        localStorage.setItem(`capri_ncac2_accordion_${record.id}`, activeInvestigacaoAccordion);
      } else {
        sessionStorage.removeItem(`capri_ncac2_accordion_${record.id}`);
        localStorage.removeItem(`capri_ncac2_accordion_${record.id}`);
      }
    } catch (_) { }
  }, [record.id, activeInvestigacaoAccordion]);
  const is6mOpen = activeInvestigacaoAccordion === '6m';
  const isPorquesOpen = activeInvestigacaoAccordion === 'porques';
  const desejaFmea = activeInvestigacaoAccordion === 'fmea';
  const toggleInvestigacaoAccordion = (which: '6m' | 'porques' | 'fmea') => {
    setActiveInvestigacaoAccordion(prev => prev === which ? null : which);
  };
  const setDesejaFmea = (val: boolean | ((prev: boolean) => boolean)) => {
    const nextVal = typeof val === 'function' ? val(activeInvestigacaoAccordion === 'fmea') : val;
    setActiveInvestigacaoAccordion(nextVal ? 'fmea' : null);
  };
  const [filtroHistorico, setFiltroHistorico] = useState<'TODOS' | 'EDICOES' | 'PASSAGENS'>('TODOS');

  const handleAlterarNivel = (novoNivel: NcAc2Nivel) => {
    const updated: NcAc2Record = {
      ...record,
      nivel: novoNivel,
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUserName
    };
    onSaveRecord(updated);
    limparRascunhoAberturaSeDestaNc();
    addNcAc2Log(
      'Nível de Tratamento',
      `Nível da ocorrência ${record.numRegistro} ajustado para ${novoNivel}`,
      `Alterado por ${currentUserName} na Etapa 3 (Investigação)`,
      currentUserName,
      record.id
    );
    showMsg(`Nível de tratamento definido como ${novoNivel}.`);
  };

  // Histórico unificado (Edições de campos e Passagens de condução)
  const timelineEntries = useMemo(() => {
    type TimelineItem = {
      tipo: 'EDICAO' | 'PASSAGEM';
      id: string;
      dataHora: string;
      titulo: string;
      subtitulo: string;
      badge: string;
    };

    const items: TimelineItem[] = [];

    (record.historicoAlteracoes || []).forEach((alt, idx) => {
      items.push({
        tipo: 'EDICAO',
        id: alt.id || `alt-${idx}`,
        dataHora: alt.dataHora,
        titulo: alt.usuario,
        subtitulo: alt.detalhes,
        badge: alt.campoOuEtapa
      });
    });

    (record.historicoPassagens || []).forEach((p, idx) => {
      items.push({
        tipo: 'PASSAGEM',
        id: `pass-${idx}`,
        dataHora: p.dataHora,
        titulo: `${p.de} → ${p.para}`,
        subtitulo: p.motivo ? `Área: ${p.area} • Motivo: ${p.motivo}` : `Área de condução: ${p.area}`,
        badge: 'Distribuição de Condução'
      });
    });

    return items.sort((a, b) => new Date(b.dataHora).getTime() - new Date(a.dataHora).getTime());
  }, [record.historicoAlteracoes, record.historicoPassagens]);

  const timelineFiltrada = useMemo(() => {
    if (filtroHistorico === 'EDICOES') {
      return timelineEntries.filter(i => i.tipo === 'EDICAO');
    }
    if (filtroHistorico === 'PASSAGENS') {
      return timelineEntries.filter(i => i.tipo === 'PASSAGEM');
    }
    return timelineEntries;
  }, [timelineEntries, filtroHistorico]);


  // Causas 6M cadastradas (estado local isolado para impedir perda durante digitação ou sync em segundo plano)
  const [ishikawaTemp, setIshikawaTemp] = useState<NcAc2IshikawaData>(() => ({
    metodo: record.ishikawa?.metodo || [],
    maquina: record.ishikawa?.maquina || [],
    maoDeObra: record.ishikawa?.maoDeObra || [],
    material: record.ishikawa?.material || [],
    medicao: record.ishikawa?.medicao || [],
    meioAmbiente: record.ishikawa?.meioAmbiente || [],
    causaRaizConclusiva: record.ishikawa?.causaRaizConclusiva || '',
    causasConfirmadas: record.ishikawa?.causasConfirmadas || [],
    causaRaizConfirmadaEm: record.ishikawa?.causaRaizConfirmadaEm,
    categoriaPrincipal: record.ishikawa?.categoriaPrincipal
  }));

  const [novasCausas6MTemp, setNovasCausas6MTemp] = useState<
    Record<'metodo' | 'maquina' | 'maoDeObra' | 'material' | 'medicao' | 'meioAmbiente', string>
  >({
    metodo: '',
    maquina: '',
    maoDeObra: '',
    material: '',
    medicao: '',
    meioAmbiente: ''
  });

  const isEditing6MRef = useRef(false);

  useEffect(() => {
    setIshikawaTemp({
      metodo: record.ishikawa?.metodo || [],
      maquina: record.ishikawa?.maquina || [],
      maoDeObra: record.ishikawa?.maoDeObra || [],
      material: record.ishikawa?.material || [],
      medicao: record.ishikawa?.medicao || [],
      meioAmbiente: record.ishikawa?.meioAmbiente || [],
      causaRaizConclusiva: record.ishikawa?.causaRaizConclusiva || '',
      causasConfirmadas: record.ishikawa?.causasConfirmadas || [],
      causaRaizConfirmadaEm: record.ishikawa?.causaRaizConfirmadaEm,
      categoriaPrincipal: record.ishikawa?.categoriaPrincipal
    });
    setNovasCausas6MTemp({
      metodo: '',
      maquina: '',
      maoDeObra: '',
      material: '',
      medicao: '',
      meioAmbiente: ''
    });
    isEditing6MRef.current = false;
  }, [record.id]);

  const ishikawa = ishikawaTemp;

  const cincoPorques = record.cincoPorques || {
    p1: '', r1: '',
    p2: '', r2: '',
    p3: '', r3: '',
    p4: '', r4: '',
    p5: '', r5: '',
    causaRaizFinal: ''
  };

  // Validação formal de causa raiz homologada (Item 1: Rascunhos NÃO constituem causa homologada)
  const isCausaConfirmada = Boolean(
    record.causaRaizConfirmada ||
    (cincoPorques.concluidoEm && cincoPorques.causaRaizFinal?.trim()) ||
    (ishikawa.causaRaizConfirmadaEm && ishikawa.causaRaizConclusiva?.trim()) ||
    (statusAtual === 'ENCERRADA' && (ishikawa.causaRaizConclusiva?.trim() || cincoPorques.causaRaizFinal?.trim())) ||
    record.dispensaInvestigacao
  );

  const causaRaizPrincipal = isCausaConfirmada
    ? (record.causaRaizFinal || ishikawa.causaRaizConclusiva || cincoPorques.causaRaizFinal || '')
    : '';

  // Determinar Etapa Ativa e Próximo Passo (6 Etapas Oficiais em Fluxo Sequencial Estrito — sem pular etapas anteriores)
  const determinacaoEtapa = useMemo(() => {
    if (statusAtual === 'ENCERRADA') {
      return {
        etapa: 6,
        passo: isOM ? 'Melhoria Concluída e Encerrada' : 'NC Concluída e Encerrada',
        labelEtapa: isOM ? 'Conclusão' : 'Encerramento'
      };
    }

    if (nivelAtual === 'SIMPLES') {
      if (!record.acaoImediataContencao) {
        return {
          etapa: 1,
          passo: isOM ? 'Registrar Ação Inicial da Proposta' : 'Registrar Ação Imediata / Contenção',
          labelEtapa: isOM ? 'Identificação' : 'Abertura e Contenção'
        };
      }
      return {
        etapa: 6,
        passo: isOM ? 'Concluir Melhoria Simples (Ação Executada)' : 'Encerrar NC Simples (Contenção Executada)',
        labelEtapa: isOM ? 'Conclusão' : 'Encerramento'
      };
    }

    // 1. ABERTURA (Etapa 1)
    if (!record.acaoImediataContencao && !record.dataAbertura) {
      return {
        etapa: 1,
        passo: isOM ? 'Registrar Ação Inicial da Proposta' : 'Registrar Ação Imediata / Contenção',
        labelEtapa: isOM ? 'Identificação' : 'Abertura e Contenção'
      };
    }

    // 2. TRATAMENTO E ATRIBUIÇÃO (Etapa 2) — Pré-requisito obrigatório para avançar no fluxo
    const temAtribuicaoDefinida = Boolean(
      record.atribuicaoConfirmada ||
      record.responsavelTratamento ||
      (record.workflowStage && record.workflowStage !== 'aberto' && record.workflowStage !== 'tratamento_atribuicao')
    );
    if (!temAtribuicaoDefinida) {
      return { etapa: 2, passo: 'Definir Área Responsável e Liderança da Condução', labelEtapa: 'Tratamento e Atribuição' };
    }

    // 3. INVESTIGAÇÃO (Etapa 3) — Pré-requisito obrigatório para o Plano de Ação
    if (!isCausaConfirmada && !record.dispensaInvestigacao) {
      return {
        etapa: 3,
        passo: isOM ? 'Analisar Oportunidade e Definir Melhoria Fundamental' : 'Investigar Possíveis Causas e Definir Causa Raiz',
        labelEtapa: isOM ? 'Análise da Oportunidade' : 'Investigação'
      };
    }

    // 4. PLANO DE AÇÃO 5W2H (Etapa 4)
    const totalAcoes = record.planos5W2H?.length || 0;
    const acoesConcluidas = record.planos5W2H?.filter(p => p.status === 'Concluído').length || 0;

    if (totalAcoes === 0) {
      return {
        etapa: 4,
        passo: isOM ? 'Criar Plano de Ação 5W2H para a Melhoria' : 'Criar Plano de Ação 5W2H para a Causa Raiz',
        labelEtapa: 'Plano de Ação'
      };
    }

    if (acoesConcluidas < totalAcoes) {
      const temAtrasada = record.planos5W2H?.some(p => p.status !== 'Concluído' && p.whenDeadline && p.whenDeadline < hojeStr);
      if (temAtrasada) {
        return { etapa: 4, passo: 'Executar / Atualizar Ação 5W2H Atrasada', labelEtapa: 'Plano de Ação' };
      }
      return { etapa: 4, passo: 'Executar e Concluir Ações do Plano 5W2H', labelEtapa: 'Plano de Ação' };
    }

    // 5. EFICÁCIA (Etapa 5)
    // F04: Ineficácia comprovada prevalece e conduz à revisão/re-investigação do tratamento
    if (record.eficacia?.status === 'Ineficaz') {
      return {
        etapa: 3,
        passo: isOM ? 'Revisar Análise e Definir Novas Ações (Melhoria Ineficaz)' : 'Revisar Investigação e Definir Novas Ações (Tratamento Ineficaz)',
        labelEtapa: isOM ? 'Revisão da Análise' : 'Revisão da Investigação'
      };
    }

    // F02: Se houver pendência de reavaliação por alteração posterior no tratamento
    if (record.eficacia?.reavaliacaoNecessaria) {
      return { etapa: 5, passo: 'Reavaliar Eficácia (Tratamento foi alterado)', labelEtapa: 'Reavaliação de Eficácia' };
    }

    if (record.eficacia?.status === 'Eficaz' || record.dispensaEficacia) {
      return {
        etapa: 6,
        passo: isOM ? 'Concluir e Homologar Melhoria' : 'Concluir e Homologar Encerramento',
        labelEtapa: isOM ? 'Conclusão' : 'Encerramento'
      };
    }

    return { etapa: 5, passo: 'Verificar Eficácia das Ações Concluídas', labelEtapa: 'Verificação de Eficácia' };
  }, [statusAtual, record, isCausaConfirmada, nivelAtual, hojeStr, isOM]);

  // Progresso calculado das etapas (Item 18 — rigor sequencial SGQ)
  const etapasCalculadas = useMemo(() => {
    const e1 = Boolean(record.acaoImediataContencao || record.dataAbertura);
    const e2 = Boolean(
      record.atribuicaoConfirmada ||
      record.responsavelTratamento ||
      (record.workflowStage && record.workflowStage !== 'aberto' && record.workflowStage !== 'tratamento_atribuicao')
    );
    // e3 só é concluída se a e2 anterior foi concluída E a causa foi confirmada (ou dispensada)
    const e3 = e2 && Boolean(record.dispensaInvestigacao || isCausaConfirmada);
    // e4 só é concluída se a e3 anterior foi concluída E há ações 5W2H e todas estão concluídas
    const e4 = e3 && Boolean((record.planos5W2H?.length || 0) > 0 && record.planos5W2H?.every(p => p.status === 'Concluído'));
    // e5 só é concluída se a e4 anterior foi concluída E a eficácia é Eficaz (ou dispensada) sem reavaliação pendente
    const e5 = e4 && Boolean(
      (record.eficacia?.status === 'Eficaz' || record.dispensaEficacia) &&
      !record.eficacia?.reavaliacaoNecessaria &&
      record.eficacia?.status !== 'Ineficaz'
    );
    const e6 = Boolean(statusAtual === 'ENCERRADA');

    const concluidasCount = e6 ? 6 : [e1, e2, e3, e4, e5, e6].filter(Boolean).length;
    const percentual = Math.round((concluidasCount / 6) * 100);

    return { concluidasCount, percentual, e1, e2, e3, e4, e5, e6 };
  }, [record, isCausaConfirmada, statusAtual]);

  // Aba / Etapa aberta para visualização/edição interna (posicionada na etapa operacional salva ou ativa do registro)
  const [etapaVisualizacao, setEtapaVisualizacao] = useState<number>(() => {
    try {
      const savedEtapa =
        sessionStorage.getItem(`capri_ncac2_etapa_${record.id}`) ||
        localStorage.getItem(`capri_ncac2_etapa_${record.id}`) ||
        sessionStorage.getItem('capri_ncac2_tratamento_etapa') ||
        localStorage.getItem('capri_ncac2_tratamento_etapa');
      if (savedEtapa) {
        const num = parseInt(savedEtapa, 10);
        if (num >= 1 && num <= 6) return num;
      }
    } catch (_) { }
    return determinacaoEtapa.etapa;
  });

  useEffect(() => {
    try {
      sessionStorage.setItem(`capri_ncac2_etapa_${record.id}`, String(etapaVisualizacao));
      localStorage.setItem(`capri_ncac2_etapa_${record.id}`, String(etapaVisualizacao));
      sessionStorage.setItem('capri_ncac2_tratamento_etapa', String(etapaVisualizacao));
      localStorage.setItem('capri_ncac2_tratamento_etapa', String(etapaVisualizacao));
    } catch (_) { }
  }, [record.id, etapaVisualizacao]);

  useEffect(() => {
    try {
      const savedEtapa =
        sessionStorage.getItem(`capri_ncac2_etapa_${record.id}`) ||
        localStorage.getItem(`capri_ncac2_etapa_${record.id}`);
      if (savedEtapa) {
        const num = parseInt(savedEtapa, 10);
        if (num >= 1 && num <= 6) {
          setEtapaVisualizacao(num);
          return;
        }
      }
    } catch (_) { }
    setEtapaVisualizacao(determinacaoEtapa.etapa);
  }, [record.id]);

  // Preservação e restauração da posição de rolagem nesta ocorrência ao alternar abas
  useEffect(() => {
    let scrollTimer: NodeJS.Timeout | null = null;
    const handleScroll = () => {
      if (scrollTimer) clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => {
        try {
          const mainEl = document.querySelector('main');
          const currentY = mainEl ? mainEl.scrollTop : (window.scrollY || document.documentElement.scrollTop || 0);
          if (currentY > 0) {
            sessionStorage.setItem(`capri_ncac2_scroll_${record.id}`, String(currentY));
            localStorage.setItem(`capri_ncac2_scroll_${record.id}`, String(currentY));
          }
        } catch (_) { }
      }, 100);
    };

    const restoreScroll = () => {
      try {
        const savedScroll =
          sessionStorage.getItem(`capri_ncac2_scroll_${record.id}`) ||
          localStorage.getItem(`capri_ncac2_scroll_${record.id}`);
        if (savedScroll) {
          const top = parseInt(savedScroll, 10);
          if (top > 0) {
            const mainEl = document.querySelector('main');
            if (mainEl) {
              mainEl.scrollTo({ top, behavior: 'instant' });
            }
            window.scrollTo({ top, behavior: 'instant' });
          }
        }
      } catch (_) { }
    };

    const animTimer = setTimeout(restoreScroll, 60);

    const mainEl = document.querySelector('main');
    window.addEventListener('scroll', handleScroll, { passive: true });
    if (mainEl) {
      mainEl.addEventListener('scroll', handleScroll, { passive: true });
    }

    return () => {
      clearTimeout(animTimer);
      if (scrollTimer) clearTimeout(scrollTimer);
      window.removeEventListener('scroll', handleScroll);
      if (mainEl) {
        mainEl.removeEventListener('scroll', handleScroll);
      }
    };
  }, [record.id]);

  // Navegação livre entre todas as etapas (1 a 6) para visualização e consulta por todos os usuários
  const isEtapaDesbloqueada = (_num: number): boolean => true;
  const isEtapaLiberadaParaPreenchimento = (_num: number): boolean => true;

  const [isRetificacaoModalOpen, setIsRetificacaoModalOpen] = useState(false);

  const handleSaveRetificacao = async (novoAditivo: NcAc2RetificacaoItem) => {
    const retificacoesAtuais = record.retificacoesPosEncerramento || [];
    const updatedRecord: NcAc2Record = {
      ...record,
      aditivoEmitido: true,
      retificacoesPosEncerramento: [...retificacoesAtuais, novoAditivo],
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUserName
    };
    const recordComHist = registrarHistoricoAlteracao('Encerramento e Retificação', 'Aditivo formal de retificação pós-encerramento homologado e anexado.', updatedRecord);
    onSaveRecord(recordComHist, false);
    showMsg('Aditivo formal de retificação homologado e anexado com sucesso.', 'ok');
  };

  const jaPossuiAditivo = Boolean(
    record.aditivoEmitido ||
    (record.retificacoesPosEncerramento && record.retificacoesPosEncerramento.length > 0)
  );

  // Estados locais para Etapa 1 (Ocorrência e Contenção) - Permite edição por Admin / Emitente em ocorrência aberta
  const [etapa1Titulo, setEtapa1Titulo] = useState(record.titulo || '');
  const [etapa1Descricao, setEtapa1Descricao] = useState(record.descricaoDesvio || '');
  const [etapa1Origem, setEtapa1Origem] = useState(record.origem || 'Interna');
  const [etapa1OrigemEmpresa, setEtapa1OrigemEmpresa] = useState(record.origemEmpresa || record.empresaOrigem || '');
  const [etapa1Local, setEtapa1Local] = useState(record.localEspecifico || '');
  const [etapa1Lote, setEtapa1Lote] = useState(record.lote || '');
  const [etapa1Quantidade, setEtapa1Quantidade] = useState(record.quantidade !== undefined && record.quantidade !== null ? String(record.quantidade) : '');
  const [etapa1Contencao, setEtapa1Contencao] = useState(record.acaoImediataContencao || '');
  const [etapa1ImpactoCusto, setEtapa1ImpactoCusto] = useState(record.impactoCusto || '');
  const [gravidadeTemp, setGravidadeTemp] = useState<NcAc2Severity>(record.gravidade || 'Média');

  // Sincronização ao vivo dos Cadastros (Origens, Locais, Setores)
  const [cadastrosVersion, setCadastrosVersion] = useState(0);
  useEffect(() => {
    const handleCadastrosUpdated = () => {
      setCadastrosVersion(v => v + 1);
    };
    window.addEventListener('capri_ncac2_cadastros_updated', handleCadastrosUpdated);
    return () => {
      window.removeEventListener('capri_ncac2_cadastros_updated', handleCadastrosUpdated);
    };
  }, []);

  const liveOrigens = useMemo(() => {
    try {
      const list = propOrigens && propOrigens.length > 0 ? propOrigens : loadStoredNcAc2Origens();
      return list.filter(o => o.ativo !== false).map(o => o.nome.trim()).filter(Boolean);
    } catch {
      return ['Interna', 'Empresa/Parceiro', 'Cliente', 'Auditoria Externa', 'Outros'];
    }
  }, [propOrigens, cadastrosVersion]);

  const liveLocais = useMemo(() => {
    try {
      const list = propLocais && propLocais.length > 0 ? propLocais : loadStoredNcAc2Locais();
      return list.filter(l => l.ativo !== false).map(l => l.nome.trim()).filter(Boolean);
    } catch {
      return [];
    }
  }, [propLocais, cadastrosVersion]);

  const liveSetores = useMemo(() => {
    try {
      const list = propSetores !== undefined ? propSetores : loadStoredNcAc2Setores();
      return list.filter(s => s.ativo !== false).map(s => s.nome.trim()).filter(Boolean);
    } catch {
      return [];
    }
  }, [propSetores, cadastrosVersion]);

  // Lista de origens homologadas disponíveis ao vivo
  const etapa1OrigensLista = useMemo(() => {
    const base = liveOrigens.length > 0 ? [...liveOrigens] : ['Interna', 'Empresa/Parceiro', 'Cliente', 'Auditoria Externa', 'Outros'];
    if (record.origem && !base.includes(record.origem)) {
      base.unshift(record.origem);
    }
    return Array.from(new Set(base));
  }, [liveOrigens, record.origem]);

  // Lista de locais específicos disponíveis ao vivo
  const etapa1LocaisLista = useMemo(() => {
    const base = liveLocais.length > 0 ? [...liveLocais] : [];
    if (etapa1Local && !base.includes(etapa1Local)) {
      base.unshift(etapa1Local);
    } else if (record.localEspecifico && !base.includes(record.localEspecifico)) {
      base.unshift(record.localEspecifico);
    }
    return Array.from(new Set(base));
  }, [liveLocais, etapa1Local, record.localEspecifico]);

  // Lista de setores homologados disponíveis ao vivo
  const setoresDisponiveisLista = useMemo(() => {
    const base = [...liveSetores];
    if (record.setorEmitente && !base.includes(record.setorEmitente)) {
      base.unshift(record.setorEmitente);
    }
    if (record.setorDestino && !base.includes(record.setorDestino)) {
      base.unshift(record.setorDestino);
    }
    return Array.from(new Set(base));
  }, [liveSetores, record.setorEmitente, record.setorDestino]);

  // Estados locais para Etapa 2: Tratamento e Atribuição
  const [setorEmitenteTemp, setSetorEmitenteTemp] = useState(record.setorEmitente || record.departamento || '');
  const [setorDestinoTemp, setSetorDestinoTemp] = useState(record.setorDestino || record.departamento || '');
  const [responsavelConducaoTemp, setResponsavelConducaoTemp] = useState(
    record.responsavelTratamento ||
    (record.responsavelEtapaAtual && record.responsavelEtapaAtual !== record.emitente ? record.responsavelEtapaAtual : '') ||
    (record.setorDestino ? `Liderança - ${record.setorDestino}` : 'Qualidade')
  );
  const [prazoEtapaTemp, setPrazoEtapaTemp] = useState(record.prazoEtapaAtual || record.prazoInicial || '');
  const [proximaEntregaTemp, setProximaEntregaTemp] = useState(record.proximaEntrega || '');
  const [motivoTransferenciaTemp, setMotivoTransferenciaTemp] = useState(record.motivoTransferenciaRascunho || '');

  // Sincronização ao trocar de ocorrência (somente quando muda o id do registro)
  useEffect(() => {
    setEtapa1Titulo(record.titulo || '');
    setEtapa1Descricao(record.descricaoDesvio || '');
    setEtapa1Origem(record.origem || 'Interna');
    setEtapa1OrigemEmpresa(record.origemEmpresa || record.empresaOrigem || '');
    setEtapa1Local(record.localEspecifico || '');
    setEtapa1Lote(record.lote || '');
    setEtapa1Quantidade(record.quantidade !== undefined && record.quantidade !== null ? String(record.quantidade) : '');
    setEtapa1Contencao(record.acaoImediataContencao || '');
    setEtapa1ImpactoCusto(record.impactoCusto || '');
    setGravidadeTemp(record.gravidade || 'Média');
    setSetorEmitenteTemp(record.setorEmitente || record.departamento || '');
    setSetorDestinoTemp(record.setorDestino || record.departamento || '');
    setResponsavelConducaoTemp(
      record.responsavelTratamento ||
      (record.responsavelEtapaAtual && record.responsavelEtapaAtual !== record.emitente ? record.responsavelEtapaAtual : '') ||
      (record.setorDestino ? `Liderança - ${record.setorDestino}` : 'Qualidade')
    );
    setPrazoEtapaTemp(record.prazoEtapaAtual || record.prazoInicial || '');
    setProximaEntregaTemp(record.proximaEntrega || '');
    setMotivoTransferenciaTemp(record.motivoTransferenciaRascunho || '');
  }, [record.id]);

  // Estados locais para Dispensa Formal de Eficácia (Etapa 5)
  const [dispensaEficaciaAtiva, setDispensaEficaciaAtiva] = useState(record.dispensaEficacia || false);
  const [justificativaDispensaEficaciaTemp, setJustificativaDispensaEficaciaTemp] = useState(record.justificativaDispensaEficacia || '');

  // Estados locais para Controle de Prazo da Verificação da Eficácia (1..15d + prorrogação até +15d)
  const eficaciaDeadlineInfo = useMemo(() => getEficaciaDeadlineInfo(record), [record, slaTick]);
  const [showEficaciaEmailModal, setShowEficaciaEmailModal] = useState(false);
  const [eficaciaEmailTo, setEficaciaEmailTo] = useState('');
  const [eficaciaEmailSubject, setEficaciaEmailSubject] = useState('');
  const [eficaciaEmailBody, setEficaciaEmailBody] = useState('');
  const [eficaciaEmailCopied, setEficaciaEmailCopied] = useState(false);
  const [eficaciaOutlookHost, setEficaciaOutlookHost] = useState<'office' | 'live'>('office');

  const handleOpenEficaciaEmailModal = () => {
    const suggestedTo = extractSuggestedEficaciaEmails(record);
    const originUrl = typeof window !== 'undefined' ? window.location.origin : '';
    const built = buildEficaciaNotificationEmail({
      record,
      deadlineInfo: eficaciaDeadlineInfo,
      recipients: suggestedTo,
      systemUrl: originUrl
    });
    setEficaciaEmailTo(built.recipients);
    setEficaciaEmailSubject(built.subject);
    setEficaciaEmailBody(built.body);
    setEficaciaEmailCopied(false);
    setShowEficaciaEmailModal(true);
  };

  const eficaciaEmailPreview = useMemo(
    () =>
      buildEficaciaNotificationEmail({
        record,
        deadlineInfo: eficaciaDeadlineInfo,
        recipients: eficaciaEmailTo,
        systemUrl: typeof window !== 'undefined' ? window.location.origin : '',
        customSubject: eficaciaEmailSubject,
        customBody: eficaciaEmailBody,
        outlookWebHost: eficaciaOutlookHost
      }),
    [record, eficaciaDeadlineInfo, eficaciaEmailTo, eficaciaEmailSubject, eficaciaEmailBody, eficaciaOutlookHost]
  );

  const handleCopyEficaciaEmailMessage = async () => {
    try {
      await navigator.clipboard.writeText(eficaciaEmailPreview.copyText);
      setEficaciaEmailCopied(true);
      setTimeout(() => setEficaciaEmailCopied(false), 2500);
    } catch {
      showMsg('Não foi possível copiar automaticamente. Selecione o texto manualmente.', 'erro');
    }
  };
  const [eficaciaDiasInput, setEficaciaDiasInput] = useState<string>(String(eficaciaDeadlineInfo.prazoDiasInicial));
  const [prorrogacaoDiasInput, setProrrogacaoDiasInput] = useState<string>('5');
  const [prorrogacaoJustificativa, setProrrogacaoJustificativa] = useState<string>('');
  const [erroPrazoEficacia, setErroPrazoEficacia] = useState<string | null>(null);
  const [salvandoPrazoEficacia, setSalvandoPrazoEficacia] = useState<boolean>(false);

  useEffect(() => {
    setEficaciaDiasInput(String(getEficaciaDeadlineInfo(record).prazoDiasInicial));
    setErroPrazoEficacia(null);
  }, [record.id, record.eficacia?.prazoDiasInicial]);

  const handleSalvarPrazoInicialEficacia = async () => {
    setErroPrazoEficacia(null);
    const diasNum = Number(eficaciaDiasInput);
    const res = applyEficaciaInitialDeadline(record, diasNum);
    if (res.ok === false) {
      setErroPrazoEficacia(res.error);
      showMsg(res.error, 'erro');
      return;
    }
    setSalvandoPrazoEficacia(true);
    try {
      const usuarioNome = currentUser?.name || currentUser?.email || 'Usuário';
      const updated: NcAc2Record = {
        ...record,
        eficacia: res.eficacia,
        atualizadoEm: new Date().toISOString()
      };
      await onSaveRecord(updated);
      addNcAc2Log(
        'Prazo da Verificação da Eficácia Definido',
        `Prazo inicial da eficácia definido para ${diasNum} dia(s) na NC ${record.numRegistro}`,
        `Prazo inicial: ${diasNum} dia(s) | Limite vigente: ${formatLocalDateBr(res.eficacia?.prazoLimiteAtual || '')}.`,
        usuarioNome,
        record.id
      );
      await syncNcAc2ToFirestore(updated);
      showMsg(`Prazo inicial da verificação da eficácia definido para ${diasNum} dia(s).`);
    } catch (_) {
      showMsg('Falha ao salvar prazo da verificação da eficácia.', 'erro');
    } finally {
      setSalvandoPrazoEficacia(false);
    }
  };

  const handleProrrogarPrazoEficacia = async () => {
    setErroPrazoEficacia(null);
    const diasNum = Number(prorrogacaoDiasInput);
    const usuarioNome = currentUser?.name || currentUser?.email || 'Usuário';
    const res = applyEficaciaProrrogacao(record, {
      diasProrrogados: diasNum,
      justificativa: prorrogacaoJustificativa,
      usuario: usuarioNome
    });
    if (res.ok === false) {
      setErroPrazoEficacia(res.error);
      showMsg(res.error, 'erro');
      return;
    }
    setSalvandoPrazoEficacia(true);
    try {
      const updated: NcAc2Record = {
        ...record,
        eficacia: res.eficacia,
        atualizadoEm: new Date().toISOString()
      };
      await onSaveRecord(updated);
      addNcAc2Log(
        'Prorrogação da Verificação da Eficácia',
        `Prazo da eficácia prorrogado por +${diasNum} dia(s) na NC ${record.numRegistro}`,
        `Novo limite: ${formatLocalDateBr(res.novoPrazoYmd)}. Justificativa: ${prorrogacaoJustificativa.trim()}`,
        usuarioNome,
        record.id
      );
      await syncNcAc2ToFirestore(updated);
      setProrrogacaoJustificativa('');
      showMsg(`Prazo prorrogado por +${diasNum} dia(s) com alerta de supervisão registrado.`);
    } catch (_) {
      showMsg('Falha ao prorrogar prazo da verificação da eficácia.', 'erro');
    } finally {
      setSalvandoPrazoEficacia(false);
    }
  };

  // Estados locais para edição rápida de Investigação (apenas 5 Porquês para novos preenchimentos e edições; preserva histórico encerrado em 3 Porquês)
  const [profundidadePorques, setProfundidadePorques] = useState<3 | 5>(() => {
    if (
      record.status === 'ENCERRADA' &&
      (cincoPorques.metodoEscolhido === 3 ||
        (cincoPorques as any).metodo === 3 ||
        (cincoPorques as any).profundidade === 3) &&
      !cincoPorques.r4?.trim() &&
      !cincoPorques.r5?.trim()
    ) {
      return 3;
    }
    return 5;
  });
  const [causaInvestigadaTemp, setCausaInvestigadaTemp] = useState(cincoPorques.causaInvestigada || '');
  const [categoriaInvestigadaTemp, setCategoriaInvestigadaTemp] = useState(cincoPorques.categoriaInvestigada || 'Método');
  const [p1, setP1] = useState(cincoPorques.p1 || 'Por que este desvio aconteceu?');
  const [r1, setR1] = useState(cincoPorques.r1 || '');
  const [p2, setP2] = useState(cincoPorques.p2 || 'Por que isso ocorreu?');
  const [r2, setR2] = useState(cincoPorques.r2 || '');
  const [p3, setP3] = useState(cincoPorques.p3 || 'Por que a condição anterior persistiu?');
  const [r3, setR3] = useState(cincoPorques.r3 || '');
  const [p4, setP4] = useState(cincoPorques.p4 || 'Por que isso não foi evitado?');
  const [r4, setR4] = useState(cincoPorques.r4 || '');
  const [p5, setP5] = useState(cincoPorques.p5 || 'Por que o processo permitiu a ocorrência?');
  const [r5, setR5] = useState(cincoPorques.r5 || '');
  const [hipoteseCausaTemp, setHipoteseCausaTemp] = useState(
    cincoPorques.hipoteseRascunho ||
    ishikawa.hipoteseRascunho ||
    (!isCausaConfirmada ? (record.causaRaizFinal || cincoPorques.causaRaizFinal || ishikawa.causaRaizConclusiva || '') : '')
  );
  const [causaRaizDefinida, setCausaRaizDefinida] = useState(causaRaizPrincipal);

  // FMEA Contextual (Campos controlados via accordion exclusivo)
  const [fmeaModoFalha, setFmeaModoFalha] = useState(() => record.titulo || record.descricaoDesvio || '');
  const [fmeaEfeito, setFmeaEfeito] = useState(() => record.descricaoDesvio || 'Prejuízo operacional no processo');
  const [fmeaCausa, setFmeaCausa] = useState(() => causaRaizPrincipal || '');
  const [fmeaSev, setFmeaSev] = useState(5);
  const [fmeaOcor, setFmeaOcor] = useState(4);
  const [fmeaDet, setFmeaDet] = useState(3);

  // 5W2H Modal/Drawer de Nova Ação / Edição de Ação
  const [isModalAcaoOpen, setIsModalAcaoOpen] = useState(false);
  const [acaoEditandoId, setAcaoEditandoId] = useState<string | null>(null);
  const [confirmandoCausaItem, setConfirmandoCausaItem] = useState<{ causa: string; categoria: string } | null>(null);
  const [acaoWhat, setAcaoWhat] = useState('');
  const [acaoWhy, setAcaoWhy] = useState(causaRaizPrincipal ? `Eliminar a causa raiz: ${causaRaizPrincipal}` : '');
  const [acaoWho, setAcaoWho] = useState(record.responsavelInicial || currentUserName);
  const [acaoWhere, setAcaoWhere] = useState(record.localEspecifico || (typeof record.departamento === 'string' ? record.departamento : 'Chão de fábrica'));
  const [acaoWhenDeadline, setAcaoWhenDeadline] = useState('');
  const [acaoHow, setAcaoHow] = useState('');
  const [acaoHowMuch, setAcaoHowMuch] = useState<number | ''>(0);
  const [acaoPriority, setAcaoPriority] = useState<Plano5W2HPriority>('Média');
  const [acaoStatusTemp, setAcaoStatusTemp] = useState<Plano5W2HStatus>('A Fazer');
  const [acaoEvidenciaTemp, setAcaoEvidenciaTemp] = useState('');

  // Conclusão de Ação com Evidência e Fotos (Item 16)
  const [acaoConcluindoId, setAcaoConcluindoId] = useState<string | null>(null);
  const [evidenciaConclusaoAcao, setEvidenciaConclusaoAcao] = useState('');
  const [obsConclusaoAcao, setObsConclusaoAcao] = useState('');
  const [fotosAcaoArquivos, setFotosAcaoArquivos] = useState<Array<{ file: File; previewUrl: string; descricao: string }>>([]);
  const [enviandoFotosAcao, setEnviandoFotosAcao] = useState(false);
  const [progressoFotoAcao, setProgressoFotoAcao] = useState('');

  // Eficácia State com Fotos (Item 16)
  const [eficaciaRespSimNao, setEficaciaRespSimNao] = useState<'Sim' | 'Parcialmente' | 'Não'>(
    record.eficacia?.status === 'Eficaz' ? 'Sim' : record.eficacia?.status === 'Parcialmente Eficaz' ? 'Parcialmente' : record.eficacia?.status === 'Ineficaz' ? 'Não' : 'Sim'
  );
  const [problemaVoltou, setProblemaVoltou] = useState<'Não' | 'Sim'>(
    record.eficacia?.problemaVoltouOcorrer ? 'Sim' : 'Não'
  );
  const [eficaciaParecer, setEficaciaParecer] = useState(record.eficacia?.parecer || '');
  const [eficaciaEvidencia, setEficaciaEvidencia] = useState(record.eficacia?.evidencias || '');
  const [fotosEficaciaArquivos, setFotosEficaciaArquivos] = useState<Array<{ file: File; previewUrl: string; descricao: string }>>([]);
  const [enviandoFotosEficacia, setEnviandoFotosEficacia] = useState(false);
  const [progressoFotoEficacia, setProgressoFotoEficacia] = useState('');

  // Evidências Fotográficas Adicionais na Abertura (Pós-abertura / Edição)
  const [fotosAberturaArquivos, setFotosAberturaArquivos] = useState<Array<{ file: File; previewUrl: string; descricao: string }>>([]);
  const [enviandoFotosAbertura, setEnviandoFotosAbertura] = useState(false);
  const [progressoFotoAbertura, setProgressoFotoAbertura] = useState('');
  const [pasteFeedbackAberturaMsg, setPasteFeedbackAberturaMsg] = useState<string | null>(null);
  const [isDraggingOverAbertura, setIsDraggingOverAbertura] = useState(false);
  const fileInputAberturaRef = useRef<HTMLInputElement>(null);
  const cameraInputAberturaRef = useRef<HTMLInputElement>(null);
  const dropZoneAberturaRef = useRef<HTMLDivElement>(null);

  // Modal para ampliação de fotos de evidência
  const [fotoZoom, setFotoZoom] = useState<NcAc2EvidenciaItem | null>(null);

  // Evidências da Investigação (Prova e Contraprova)
  const [uploadingEvidenciasInternas, setUploadingEvidenciasInternas] = useState(false);
  const [uploadingEvidenciasExternas, setUploadingEvidenciasExternas] = useState(false);
  const [progressoEvidencias, setProgressoEvidencias] = useState('');

  const listaEvidenciasInternas = useMemo(() => {
    if (Array.isArray(record.evidenciasInternas) && record.evidenciasInternas.length > 0) return record.evidenciasInternas;
    if (Array.isArray(record.evidencias_internas) && record.evidencias_internas.length > 0) return record.evidencias_internas;
    return (record.evidencias || []).filter(e => e.tipoEvidencia === 'interna');
  }, [record.evidenciasInternas, record.evidencias_internas, record.evidencias]);

  const listaEvidenciasExternas = useMemo(() => {
    if (Array.isArray(record.evidenciasExternas) && record.evidenciasExternas.length > 0) return record.evidenciasExternas;
    if (Array.isArray(record.evidencias_externas) && record.evidencias_externas.length > 0) return record.evidencias_externas;
    return (record.evidencias || []).filter(e => e.tipoEvidencia === 'externa');
  }, [record.evidenciasExternas, record.evidencias_externas, record.evidencias]);

  const handleUploadEvidencias = async (files: FileList | null, tipo: 'interna' | 'externa') => {
    if (!files || files.length === 0) return;
    if (!podeEditarTratamento || isBloqueadaPorEncerramento) {
      showMsg('Você não tem permissão para anexar evidências nesta etapa.', 'erro');
      return;
    }
    if (tipo === 'interna') setUploadingEvidenciasInternas(true);
    else setUploadingEvidenciasExternas(true);

    const novosAnexos: NcAc2EvidenciaItem[] = [];
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setProgressoEvidencias(`Enviando ${file.name} (${i + 1} de ${files.length})...`);
        const item = await uploadNcAc2ArquivoEvidencia(
          record.id,
          file,
          currentUserName,
          tipo,
          tipo === 'interna' ? 'Evidência interna de cumprimento e protocolos' : 'Evidência externa de contraprova/justificativa',
          undefined,
          'investigacao'
        );
        novosAnexos.push(item);
      }

      const atuaisInternas = record.evidenciasInternas || record.evidencias_internas || (record.evidencias || []).filter(e => e.tipoEvidencia === 'interna');
      const atuaisExternas = record.evidenciasExternas || record.evidencias_externas || (record.evidencias || []).filter(e => e.tipoEvidencia === 'externa');

      const novasInternas = tipo === 'interna' ? [...atuaisInternas, ...novosAnexos] : atuaisInternas;
      const novasExternas = tipo === 'externa' ? [...atuaisExternas, ...novosAnexos] : atuaisExternas;
      const todosEvidencias = [...(record.evidencias || []), ...novosAnexos];

      const updatedRecord: NcAc2Record = {
        ...record,
        evidenciasInternas: novasInternas,
        evidencias_internas: novasInternas,
        evidenciasExternas: novasExternas,
        evidencias_externas: novasExternas,
        evidencias: todosEvidencias,
        atualizadoEm: new Date().toISOString(),
        atualizadoPor: currentUserName
      };

      onSaveRecord(updatedRecord, false);
      await onSaveRecord(updatedRecord, false);
      try {
        await syncNcAc2ToFirestore(updatedRecord, undefined, true);
      } catch (syncErr) {
        console.warn('[NCAC 2] Aviso na sincronização de evidências:', syncErr);
      }
      addNotification?.('Evidência anexada com sucesso!', 'success', 'Investigação SGQ');
      showMsg(`${novosAnexos.length} evidência(s) anexada(s) com sucesso.`, 'ok');
    } catch (err: any) {
      console.error('[Evidências Upload]', err);
      showMsg(`Falha no envio de evidências: ${err?.message || 'Erro de rede'}.`, 'erro');
      const msgErro = err?.message || 'Falha ao processar arquivo';
      addNotification?.(`Erro ao anexar evidência: ${msgErro}`, 'error', 'Investigação SGQ');
      showMsg(`Falha no envio de evidências: ${msgErro}.`, 'erro');
    } finally {
      setUploadingEvidenciasInternas(false);
      setUploadingEvidenciasExternas(false);
      setProgressoEvidencias('');
    }
  };

  const handleRemoverEvidencia = async (item: NcAc2EvidenciaItem, tipo: 'interna' | 'externa') => {
    if (!podeEditarTratamento || isBloqueadaPorEncerramento) {
      showMsg('Você não tem permissão para remover evidências.', 'erro');
      return;
    }
    if (!window.confirm(`Deseja realmente remover o anexo "${item.nomeArquivo || 'Evidência'}"?`)) {
      return;
    }

    try {
      await deleteNcAc2ArquivoEvidencia(record.id, item);
      const atuaisInternas = (record.evidenciasInternas || record.evidencias_internas || []).filter(e => e.id !== item.id);
      const atuaisExternas = (record.evidenciasExternas || record.evidencias_externas || []).filter(e => e.id !== item.id);
      const todosEvidencias = (record.evidencias || []).filter(e => e.id !== item.id);

      const updatedRecord: NcAc2Record = {
        ...record,
        evidenciasInternas: atuaisInternas,
        evidencias_internas: atuaisInternas,
        evidenciasExternas: atuaisExternas,
        evidencias_externas: atuaisExternas,
        evidencias: todosEvidencias,
        atualizadoEm: new Date().toISOString(),
        atualizadoPor: currentUserName
      };

      onSaveRecord(updatedRecord, false);
      await onSaveRecord(updatedRecord, false);
      try {
        await syncNcAc2ToFirestore(updatedRecord, undefined, true);
      } catch (syncErr) {
        console.warn('[NCAC 2] Aviso na sincronização pós-exclusão:', syncErr);
      }
      addNotification?.('Anexo de evidência removido com sucesso.', 'info', 'Investigação SGQ');
      showMsg('Anexo de evidência removido com sucesso.', 'ok');
    } catch (err: any) {
      showMsg(`Falha ao remover evidência: ${err?.message || 'Erro de rede'}.`, 'erro');
      const msg = err?.message || 'Erro de rede';
      addNotification?.(`Falha ao remover evidência: ${msg}`, 'error', 'Investigação SGQ');
      showMsg(`Falha ao remover evidência: ${msg}.`, 'erro');
    }
  };

  const isPdfEvidencia = (item: NcAc2EvidenciaItem): boolean =>
    Boolean(
      item.formato === 'pdf' ||
      item.tipoArquivo?.toLowerCase().includes('pdf') ||
      item.nomeArquivo?.toLowerCase().endsWith('.pdf') ||
      item.url?.startsWith('data:application/pdf') ||
      item.dataUrl?.startsWith('data:application/pdf')
    );

  const resolveArquivoUrl = async (item: NcAc2EvidenciaItem): Promise<string> => {
    let targetUrl = item.url || item.urlOuDescricao || item.dataUrl || '';
    if (!targetUrl && item.storagePath) targetUrl = item.storagePath;

    if (targetUrl.startsWith('firestore:') || (!targetUrl.startsWith('http') && !targetUrl.startsWith('data:'))) {
      try {
        const full = await carregarNcAc2FotoCompleta(item, record.id || record.numRegistro);
        if (full?.dataUrl) targetUrl = full.dataUrl;
      } catch (_) { }
    }
    return targetUrl;
  };

  const handleOpenArquivo = async (item: NcAc2EvidenciaItem, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const targetUrl = await resolveArquivoUrl(item);

    if (targetUrl.startsWith('data:application/pdf')) {
      try {
        const byteCharacters = atob(targetUrl.split(',')[1]);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], { type: 'application/pdf' });
        const blobUrl = URL.createObjectURL(blob);
        window.open(blobUrl, '_blank');
        return;
      } catch (_) {
        window.open(targetUrl, '_blank');
        return;
      }
    }

    if (targetUrl) {
      window.open(targetUrl, '_blank');
    } else {
      showMsg('Não foi possível localizar o arquivo PDF.', 'erro');
    }
  };

  const handleDownloadArquivo = async (item: NcAc2EvidenciaItem, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const targetUrl = await resolveArquivoUrl(item);
    if (!targetUrl) {
      showMsg('Não foi possível baixar o arquivo PDF.', 'erro');
      return;
    }

    const fileName = item.nomeArquivo || `evidencia_${record.numRegistro || 'nc'}.pdf`;
    try {
      let hrefUrl = targetUrl;
      let revokeAfter = false;
      if (targetUrl.startsWith('data:application/pdf')) {
        const byteCharacters = atob(targetUrl.split(',')[1]);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const blob = new Blob([new Uint8Array(byteNumbers)], { type: 'application/pdf' });
        hrefUrl = URL.createObjectURL(blob);
        revokeAfter = true;
      }
      const a = document.createElement('a');
      a.href = hrefUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      if (revokeAfter) {
        setTimeout(() => URL.revokeObjectURL(hrefUrl), 4000);
      }
      showMsg(`Download iniciado: ${fileName}`, 'ok');
    } catch (_) {
      window.open(targetUrl, '_blank');
    }
  };

  const handleRemoverEvidenciaAbertura = async (item: NcAc2EvidenciaItem, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!podeEditarAbertura || isBloqueadaPorEncerramento) {
      showMsg('Você não tem permissão para remover evidências desta etapa.', 'erro');
      return;
    }
    if (!window.confirm(`Deseja realmente remover o anexo "${item.nomeArquivo || 'Evidência'}"?`)) {
      return;
    }
    try {
      await deleteNcAc2ArquivoEvidencia(record.id, item);
      const todosEvidencias = (record.evidencias || []).filter(ev => ev.id !== item.id);
      const updatedRecord: NcAc2Record = {
        ...record,
        evidencias: todosEvidencias,
        atualizadoEm: new Date().toISOString(),
        atualizadoPor: currentUserName
      };
      await onSaveRecord(updatedRecord, false);
      await syncNcAc2ToFirestore(updatedRecord, undefined, true).catch(() => { });
      showMsg('Anexo removido com sucesso.', 'ok');
    } catch (err: any) {
      showMsg(`Falha ao remover anexo: ${err?.message || 'Erro de rede'}.`, 'erro');
    }
  };

  // Manipulação de fotos e PDFs locais antes do envio
  const handleAdicionarFotosLocais = (
    e: React.ChangeEvent<HTMLInputElement>,
    destino: 'abertura' | 'acao' | 'eficacia'
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    handleAdicionarArquivosFotosLocais(Array.from(files), destino);
    e.target.value = '';
  };

  const handleAdicionarArquivosFotosLocais = (
    files: File[],
    destino: 'abertura' | 'acao' | 'eficacia'
  ) => {
    if (!files || files.length === 0) return;
    const validos: File[] = [];
    for (const f of files) {
      const isPdf = f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf');
      const isImg = f.type.startsWith('image/');
      if (!isPdf && !isImg) {
        showMsg(`Formato não suportado para "${f.name}". Use imagem (JPG, PNG, WEBP) ou PDF.`, 'erro');
        continue;
      }
      if (isPdf && f.size > 15 * 1024 * 1024) {
        showMsg(`O PDF "${f.name}" excede o limite de 15 MB.`, 'erro');
        continue;
      }
      if (isImg && f.size > 10 * 1024 * 1024) {
        showMsg(`A imagem "${f.name}" excede o limite de 10 MB.`, 'erro');
        continue;
      }
      validos.push(f);
    }
    if (validos.length === 0) return;
    const lista = validos.slice(0, 5);
    const novos = lista.map(file => {
      const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      return {
        file,
        previewUrl: isPdf ? '' : URL.createObjectURL(file),
        descricao: ''
      };
    });
    if (destino === 'abertura') {
      setFotosAberturaArquivos(prev => [...prev, ...novos].slice(0, 5));
    } else if (destino === 'acao') {
      setFotosAcaoArquivos(prev => [...prev, ...novos].slice(0, 5));
    } else {
      setFotosEficaciaArquivos(prev => [...prev, ...novos].slice(0, 5));
    }
  };

  const handleColarFotosTratamento = (
    e: React.ClipboardEvent<HTMLDivElement>,
    destino: 'abertura' | 'acao' | 'eficacia'
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget) e.currentTarget.innerHTML = '';
    const files = Array.from(e.clipboardData.files || []).filter(f => f.type.startsWith('image/'));
    if (files.length > 0) {
      handleAdicionarArquivosFotosLocais(files, destino);
      if (destino === 'abertura') {
        setPasteFeedbackAberturaMsg(files.length === 1 ? 'Foto colada com sucesso!' : `${files.length} fotos coladas com sucesso!`);
        setTimeout(() => setPasteFeedbackAberturaMsg(null), 3500);
      }
      return;
    }
    const items = Array.from(e.clipboardData.items || []);
    const imageFiles: File[] = [];
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.type.startsWith('image/')) {
        const f = it.getAsFile();
        if (f) {
          const ext = it.type.includes('png') ? 'png' : 'jpg';
          imageFiles.push(new File([f], `evidencia_${destino}_${Date.now()}_${i + 1}.${ext}`, { type: it.type }));
        }
      }
    }
    if (imageFiles.length > 0) {
      handleAdicionarArquivosFotosLocais(imageFiles, destino);
      if (destino === 'abertura') {
        setPasteFeedbackAberturaMsg(imageFiles.length === 1 ? 'Foto colada com sucesso!' : `${imageFiles.length} fotos coladas com sucesso!`);
        setTimeout(() => setPasteFeedbackAberturaMsg(null), 3500);
      }
    }
  };

  const handleColarFotosAberturaClick = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.read) {
        const items = await navigator.clipboard.read();
        const imageFiles: File[] = [];
        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          const imageType = item.types.find(t => t.startsWith('image/'));
          if (imageType) {
            const blob = await item.getType(imageType);
            const ext = imageType.includes('png') ? 'png' : imageType.includes('webp') ? 'webp' : 'jpg';
            const f = new File([blob], `evidencia_abertura_${Date.now()}_${i + 1}.${ext}`, { type: imageType });
            imageFiles.push(f);
          }
        }
        if (imageFiles.length > 0) {
          handleAdicionarArquivosFotosLocais(imageFiles, 'abertura');
          setPasteFeedbackAberturaMsg(imageFiles.length === 1 ? 'Foto colada com sucesso!' : `${imageFiles.length} fotos coladas com sucesso!`);
          setTimeout(() => setPasteFeedbackAberturaMsg(null), 3500);
          return;
        }
      }
      dropZoneAberturaRef.current?.focus();
      setPasteFeedbackAberturaMsg('Clique na área pontilhada e pressione Ctrl + V para colar a imagem copiada.');
      setTimeout(() => setPasteFeedbackAberturaMsg(null), 4000);
    } catch (_) {
      dropZoneAberturaRef.current?.focus();
      setPasteFeedbackAberturaMsg('Clique na área pontilhada e pressione Ctrl + V para colar a imagem copiada.');
      setTimeout(() => setPasteFeedbackAberturaMsg(null), 4000);
    }
  };

  const handleRemoverFotoLocal = (index: number, destino: 'abertura' | 'acao' | 'eficacia') => {
    if (destino === 'abertura') {
      const removida = fotosAberturaArquivos[index];
      if (removida) {
        try { URL.revokeObjectURL(removida.previewUrl); } catch (_) { }
      }
      setFotosAberturaArquivos(prev => prev.filter((_, i) => i !== index));
    } else if (destino === 'acao') {
      setFotosAcaoArquivos(prev => prev.filter((_, i) => i !== index));
    } else {
      setFotosEficaciaArquivos(prev => prev.filter((_, i) => i !== index));
    }
  };

  const handleAtualizarDescricaoFotoLocal = (index: number, desc: string, destino: 'abertura' | 'acao' | 'eficacia') => {
    if (destino === 'abertura') {
      setFotosAberturaArquivos(prev => prev.map((f, i) => i === index ? { ...f, descricao: desc } : f));
    } else if (destino === 'acao') {
      setFotosAcaoArquivos(prev => prev.map((f, i) => i === index ? { ...f, descricao: desc } : f));
    } else {
      setFotosEficaciaArquivos(prev => prev.map((f, i) => i === index ? { ...f, descricao: desc } : f));
    }
  };

  // Autosave de rascunhos em background com debounce suave de 2000ms
  const triggerAutosave = useCallback(() => {
    if (statusAtual === 'ENCERRADA') return;
    if (autosaveTimeoutRef.current) clearTimeout(autosaveTimeoutRef.current);

    autosaveTimeoutRef.current = setTimeout(() => {
      try {
        setIsAutosaving(true);
        const novaEmpresa = etapa1OrigemEmpresa.trim() || undefined;
        const draft: NcAc2Record = {
          ...record,
          titulo: etapa1Titulo.trim() !== '' ? etapa1Titulo.trim() : record.titulo,
          descricaoDesvio: etapa1Descricao.trim() !== '' ? etapa1Descricao.trim() : record.descricaoDesvio,
          origem: etapa1Origem || record.origem,
          origemEmpresa: novaEmpresa,
          empresaOrigem: novaEmpresa,
          localEspecifico: etapa1Local.trim() || undefined,
          localOcorrido: etapa1Local.trim() || undefined,
          onde: etapa1Local.trim() || record.onde,
          lote: etapa1Lote.trim() || undefined,
          quantidade: etapa1Quantidade ? etapa1Quantidade.trim() || undefined : record.quantidade,
          acaoImediataContencao: etapa1Contencao.trim() !== '' ? etapa1Contencao.trim() : record.acaoImediataContencao,
          impactoCusto: etapa1ImpactoCusto.trim() !== '' ? etapa1ImpactoCusto.trim() : record.impactoCusto,
          setorEmitente: setorEmitenteTemp.trim() || record.setorEmitente,
          departamento: setorEmitenteTemp.trim() || record.departamento,
          setorDestino: setorDestinoTemp.trim() || record.setorDestino,
          gravidade: gravidadeTemp || record.gravidade,
          responsavelTratamento: responsavelConducaoTemp.trim() || record.responsavelTratamento,
          responsavelEtapaAtual: responsavelConducaoTemp.trim() || record.responsavelEtapaAtual,
          prazoEtapaAtual: prazoEtapaTemp || record.prazoEtapaAtual,
          proximaEntrega: proximaEntregaTemp.trim() || record.proximaEntrega,
          ishikawa: ishikawaTemp,
          cincoPorques: {
            ...cincoPorques,
            causaInvestigada: causaInvestigadaTemp,
            categoriaInvestigada: categoriaInvestigadaTemp,
            p1, r1: r1.trim(),
            p2, r2: r2.trim(),
            p3, r3: r3.trim(),
            p4, r4: r4.trim(),
            p5, r5: r5.trim(),
            hipoteseRascunho: hipoteseCausaTemp.trim(),
            metodoEscolhido: profundidadePorques
          },
          eficacia: record.eficacia ? {
            ...record.eficacia,
            parecer: eficaciaParecer.trim(),
            evidencias: eficaciaEvidencia.trim(),
            problemaVoltouOcorrer: problemaVoltou === 'Sim'
          } : undefined,
          atualizadoEm: new Date().toISOString()
        };

        onSaveRecord(draft, false);
        setLastAutosavedAt(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
      } catch (_) {
      } finally {
        setIsAutosaving(false);
      }
    }, 2000);
  }, [
    statusAtual, record, etapa1Titulo, etapa1Descricao, etapa1Origem, etapa1OrigemEmpresa,
    etapa1Local, etapa1Lote, etapa1Quantidade, etapa1Contencao, etapa1ImpactoCusto, setorEmitenteTemp, setorDestinoTemp,
    gravidadeTemp, responsavelConducaoTemp, prazoEtapaTemp, proximaEntregaTemp, ishikawaTemp, cincoPorques,
    causaInvestigadaTemp, categoriaInvestigadaTemp, p1, r1, p2, r2, p3, r3, p4, r4, p5, r5,
    hipoteseCausaTemp, profundidadePorques, eficaciaParecer, eficaciaEvidencia, problemaVoltou, onSaveRecord
  ]);

  // Salva rascunho de texto imediatamente ao sair do foco do campo (onBlur), sem conflitar com digitação ativa
  const handleCommitDraft = useCallback(() => {
    if (statusAtual === 'ENCERRADA') return;
    if (autosaveTimeoutRef.current) clearTimeout(autosaveTimeoutRef.current);
    try {
      const novaEmpresa = etapa1OrigemEmpresa.trim() || undefined;
      const draft: NcAc2Record = {
        ...record,
        titulo: etapa1Titulo.trim() !== '' ? etapa1Titulo.trim() : record.titulo,
        descricaoDesvio: etapa1Descricao.trim() !== '' ? etapa1Descricao.trim() : record.descricaoDesvio,
        origem: etapa1Origem || record.origem,
        origemEmpresa: novaEmpresa,
        empresaOrigem: novaEmpresa,
        localEspecifico: etapa1Local.trim() || undefined,
        localOcorrido: etapa1Local.trim() || undefined,
        onde: etapa1Local.trim() || record.onde,
        lote: etapa1Lote.trim() || undefined,
        quantidade: etapa1Quantidade ? etapa1Quantidade.trim() || undefined : record.quantidade,
        acaoImediataContencao: etapa1Contencao.trim() !== '' ? etapa1Contencao.trim() : record.acaoImediataContencao,
        impactoCusto: etapa1ImpactoCusto.trim() !== '' ? etapa1ImpactoCusto.trim() : record.impactoCusto,
        setorEmitente: setorEmitenteTemp.trim() || record.setorEmitente,
        departamento: setorEmitenteTemp.trim() || record.departamento,
        setorDestino: setorDestinoTemp.trim() || record.setorDestino,
        gravidade: gravidadeTemp || record.gravidade,
        responsavelTratamento: responsavelConducaoTemp.trim() || record.responsavelTratamento,
        responsavelEtapaAtual: responsavelConducaoTemp.trim() || record.responsavelEtapaAtual,
        prazoEtapaAtual: prazoEtapaTemp || record.prazoEtapaAtual,
        proximaEntrega: proximaEntregaTemp.trim() || record.proximaEntrega,
        ishikawa: ishikawaTemp,
        cincoPorques: {
          ...cincoPorques,
          causaInvestigada: causaInvestigadaTemp,
          categoriaInvestigada: categoriaInvestigadaTemp,
          p1, r1: r1.trim(),
          p2, r2: r2.trim(),
          p3, r3: r3.trim(),
          p4, r4: r4.trim(),
          p5, r5: r5.trim(),
          hipoteseRascunho: hipoteseCausaTemp.trim(),
          metodoEscolhido: profundidadePorques
        },
        eficacia: record.eficacia ? {
          ...record.eficacia,
          parecer: eficaciaParecer.trim(),
          evidencias: eficaciaEvidencia.trim(),
          problemaVoltouOcorrer: problemaVoltou === 'Sim'
        } : undefined,
        atualizadoEm: new Date().toISOString()
      };
      onSaveRecord(draft, false);
      setLastAutosavedAt(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
    } catch (_) { }
  }, [
    statusAtual, record, etapa1Titulo, etapa1Descricao, etapa1Origem, etapa1OrigemEmpresa,
    etapa1Local, etapa1Lote, etapa1Quantidade, etapa1Contencao, etapa1ImpactoCusto, setorEmitenteTemp, setorDestinoTemp,
    gravidadeTemp, responsavelConducaoTemp, prazoEtapaTemp, proximaEntregaTemp, ishikawaTemp, cincoPorques,
    causaInvestigadaTemp, categoriaInvestigadaTemp, p1, r1, p2, r2, p3, r3, p4, r4, p5, r5,
    hipoteseCausaTemp, profundidadePorques, eficaciaParecer, eficaciaEvidencia, problemaVoltou, onSaveRecord
  ]);

  // Funções para Salvar Progresso (sem avançar de etapa nem exigir conclusão)
  const handleSalvarProgressoAtribuicao = () => {
    if (statusAtual === 'ENCERRADA') {
      showMsg('Bloqueio SGQ: Não é permitido alterar ocorrência encerrada.', 'erro');
      return;
    }
    const updated: NcAc2Record = {
      ...record,
      setorEmitente: setorEmitenteTemp.trim() || record.setorEmitente,
      departamento: setorEmitenteTemp.trim() || record.departamento,
      setorDestino: setorDestinoTemp.trim() || record.setorDestino,
      responsavelTratamento: responsavelConducaoTemp.trim() || record.responsavelTratamento,
      responsavelEtapaAtual: responsavelConducaoTemp.trim() || record.responsavelEtapaAtual,
      prazoEtapaAtual: prazoEtapaTemp || record.prazoEtapaAtual,
      proximaEntrega: proximaEntregaTemp.trim() || record.proximaEntrega,
      motivoTransferenciaRascunho: motivoTransferenciaTemp.trim(),
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUserName
    };
    onSaveRecord(updated);
    showMsg('Progresso da atribuição salvo com sucesso (Rascunho preservado).');
  };

  const handleSalvarProgressoInvestigacao = async () => {
      if (statusAtual === 'ENCERRADA') {
        showMsg('Bloqueio SGQ: Não é permitido alterar ocorrência encerrada.', 'erro');
        return;
      }
      const hipoteseDigitada = hipoteseCausaTemp.trim() || (document.getElementById('input_causa_raiz_confirmar') as HTMLInputElement)?.value?.trim() || '';

      // Se a causa raiz já foi formalmente homologada anteriormente, mantém o valor confirmado;
      // Rascunhos de porquês ou hipóteses NÃO confirmadas NUNCA são promovidos a causa conclusiva em salvamento de progresso!
      const causaJaConfirmada = isCausaConfirmada ? (record.causaRaizFinal || ishikawa.causaRaizConclusiva || cincoPorques.causaRaizFinal || '') : '';

      const updatedCincoPorques: NcAc2CincoPorques = {
        ...cincoPorques,
        causaInvestigada: causaInvestigadaTemp,
        categoriaInvestigada: categoriaInvestigadaTemp,
        p1: p1 || 'Por que este desvio aconteceu?',
        r1: r1.trim(),
        p2: p2 || 'Por que isso ocorreu?',
        r2: r2.trim(),
        p3: p3 || 'Por que a condição anterior persistiu?',
        r3: r3.trim(),
        p4: p4 || 'Por que isso não foi evitado?',
        r4: r4.trim(),
        p5: p5 || 'Por que o processo permitiu a ocorrência?',
        r5: r5.trim(),
        hipoteseRascunho: hipoteseDigitada,
        causaRaizFinal: causaJaConfirmada,
        metodoEscolhido: profundidadePorques
      };

      const updatedIshikawa = {
        ...ishikawa,
        hipoteseRascunho: hipoteseDigitada,
        causaRaizConclusiva: causaJaConfirmada,
        cincoPorques: updatedCincoPorques
      };

      const updated: NcAc2Record = {
        ...record,
        cincoPorques: updatedCincoPorques,
        ishikawa: updatedIshikawa,
        causaRaizFinal: causaJaConfirmada || undefined,
        fmea: record.fmea,
        evidenciasInternas: listaEvidenciasInternas,
        evidencias_internas: listaEvidenciasInternas,
        evidenciasExternas: listaEvidenciasExternas,
        evidencias_externas: listaEvidenciasExternas,
        atualizadoEm: new Date().toISOString(),
        atualizadoPor: currentUserName
      };

      onSaveRecord(updated);
      showMsg('Progresso da investigação salvo com sucesso (Rascunho preservado sem avançar etapas).');
      try {
        await onSaveRecord(updated, false);
        try {
          await syncNcAc2ToFirestore(updated, undefined, true);
        } catch (syncErr) {
          console.warn('[NCAC 2] Aviso na sincronização do progresso:', syncErr);
        }
        addNotification?.('Progresso da investigação salvo com sucesso!', 'success', 'Investigação SGQ');
        showMsg('Progresso da investigação salvo com sucesso!', 'ok');
      } catch (err: any) {
        const msg = err?.message || 'Falha de comunicação';
        addNotification?.(`Erro ao salvar progresso: ${msg}`, 'error', 'Investigação SGQ');
        showMsg(`Erro ao salvar progresso: ${msg}`, 'erro');
      }
    };

    const handleSalvarProgressoEficacia = () => {
      if (statusAtual === 'ENCERRADA') {
        showMsg('Bloqueio SGQ: Não é permitido alterar ocorrência encerrada.', 'erro');
        return;
      }
      const rascunhoEficacia = {
        ...(record.eficacia || {}),
        parecer: eficaciaParecer.trim(),
        evidencias: eficaciaEvidencia.trim(),
        problemaVoltouOcorrer: problemaVoltou === 'Sim',
        reavaliacaoNecessaria: false
      };

      const updated: NcAc2Record = {
        ...record,
        eficacia: rascunhoEficacia as any,
        atualizadoEm: new Date().toISOString(),
        atualizadoPor: currentUserName
      };

      onSaveRecord(updated);
      showMsg('Progresso da validação de eficácia salvo com sucesso.');
    };

    // Aprovação Formal State (obrigatória para NCs críticas)
    const [aprovacaoStatus, setAprovacaoStatus] = useState<'Aprovado' | 'Rejeitado' | 'Pendente'>(
      record.aprovacao?.status === 'Aprovado' || (record as any).aprovacaoFormalStatus === 'APROVADA'
        ? 'Aprovado'
        : record.aprovacao?.status === 'Rejeitado' || (record as any).aprovacaoFormalStatus === 'REJEITADA'
          ? 'Rejeitado'
          : 'Pendente'
    );
    const [aprovadorNome, setAprovadorNome] = useState(record.aprovacao?.aprovador || (record as any).aprovadoPor || currentUserName);
    const [aprovacaoParecer, setAprovacaoParecer] = useState(record.aprovacao?.parecer || (record as any).parecerFormal || '');
    const [salvandoAprovacao, setSalvandoAprovacao] = useState(false);

    useEffect(() => {
      const nextStatus =
        record.aprovacao?.status === 'Aprovado' || (record as any).aprovacaoFormalStatus === 'APROVADA'
          ? 'Aprovado'
          : record.aprovacao?.status === 'Rejeitado' || (record as any).aprovacaoFormalStatus === 'REJEITADA'
            ? 'Rejeitado'
            : 'Pendente';
      setAprovacaoStatus(nextStatus);
      setAprovadorNome(record.aprovacao?.aprovador || (record as any).aprovadoPor || currentUserName);
      setAprovacaoParecer(record.aprovacao?.parecer || (record as any).parecerFormal || '');
    }, [record.id, record.aprovacao?.status, record.aprovacao?.aprovador, record.aprovacao?.parecer, (record as any).aprovacaoFormalStatus, currentUserName]);

    // Mensagem de feedback
    const [feedbackMsg, setFeedbackMsg] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);

    const showMsg = (texto: string, tipo: 'ok' | 'erro' = 'ok') => {
      setFeedbackMsg({ tipo, texto });
      setTimeout(() => setFeedbackMsg(null), 4000);
      if (addNotification) {
        addNotification(texto, tipo === 'ok' ? 'success' : 'error', 'Investigação SGQ');
      }
      setTimeout(() => setFeedbackMsg(null), 4500);
    };

    // ---------------------------------------------------------------------------
    // DISPARO DO BOTÃO "CONTINUAR TRATAMENTO"
    // ---------------------------------------------------------------------------
    const handleContinuarTratamento = () => {
      const proxima = determinacaoEtapa.etapa;
      setEtapaVisualizacao(proxima);
      window.scrollTo({ top: 350, behavior: 'smooth' });
    };

    // Limpeza de vínculo de rascunho de abertura caso a ocorrência avance da Etapa 1
    const limparRascunhoAberturaSeDestaNc = useCallback(() => {
      try {
        ['capri_ncac2_draft_NC', 'capri_ncac2_draft_OM'].forEach(key => {
          const raw = localStorage.getItem(key);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed.draftRecordId === record.id || parsed.id === record.id) {
              localStorage.removeItem(key);
            }
          }
        });
      } catch (_) { }
    }, [record.id]);

    // ---------------------------------------------------------------------------
    // SALVAR ETAPA 1 (OCORRÊNCIA E CONTENÇÃO)
    // ---------------------------------------------------------------------------
    const handleSalvarContencao = async (acaoImediata?: string, novoNivel?: NcAc2Nivel) => {
      if (statusAtual === 'ENCERRADA') {
        showMsg('Bloqueio SGQ: Não é permitido alterar ocorrência encerrada.', 'erro');
        return;
      }

      let novasEvidencias: NcAc2EvidenciaItem[] = [];
      if (fotosAberturaArquivos.length > 0) {
        try {
          setEnviandoFotosAbertura(true);
          for (let i = 0; i < fotosAberturaArquivos.length; i++) {
            const item = fotosAberturaArquivos[i];
            const isPdf = item.file.type === 'application/pdf' || item.file.name.toLowerCase().endsWith('.pdf');
            setProgressoFotoAbertura(`Enviando ${isPdf ? 'PDF' : 'foto'} ${i + 1} de ${fotosAberturaArquivos.length}...`);
            const ev = isPdf
              ? await uploadNcAc2ArquivoEvidencia(
                  record.id,
                  item.file,
                  currentUserName,
                  'interna',
                  item.descricao || 'Documento PDF complementar da ocorrência',
                  undefined,
                  'abertura'
                )
              : await uploadNcAc2FotoEvidencia(
                  record.id,
                  item.file,
                  currentUserName,
                  item.descricao || 'Evidência fotográfica complementar da ocorrência',
                  undefined,
                  'abertura'
                );
            novasEvidencias.push(ev);
          }
        } catch (err: any) {
          setEnviandoFotosAbertura(false);
          setProgressoFotoAbertura('');
          showMsg(`Falha no upload das fotos: ${err?.message || 'Erro de rede'}. Tente novamente.`, 'erro');
          return;
        } finally {
          setEnviandoFotosAbertura(false);
          setProgressoFotoAbertura('');
        }
      }

      const contencaoFinal = acaoImediata !== undefined ? acaoImediata : etapa1Contencao;
      const novaEmpresa = etapa1OrigemEmpresa.trim() || undefined;
      const evidenciasAtualizadas = [...(record.evidencias || []), ...novasEvidencias];

      const updated: NcAc2Record = {
        ...record,
        titulo: etapa1Titulo.trim() || record.titulo,
        descricaoDesvio: etapa1Descricao.trim() || record.descricaoDesvio,
        origem: etapa1Origem || record.origem,
        origemEmpresa: novaEmpresa,
        empresaOrigem: novaEmpresa,
        localEspecifico: etapa1Local.trim() || undefined,
        localOcorrido: etapa1Local.trim() || undefined,
        onde: etapa1Local.trim() || record.onde,
        lote: etapa1Lote.trim() || undefined,
        quantidade: etapa1Quantidade ? etapa1Quantidade.trim() || undefined : record.quantidade,
        acaoImediataContencao: contencaoFinal,
        impactoCusto: etapa1ImpactoCusto.trim() || undefined,
        setorEmitente: setorEmitenteTemp.trim() || record.setorEmitente,
        departamento: setorEmitenteTemp.trim() || record.departamento,
        setorDestino: setorDestinoTemp.trim() || record.setorDestino,
        gravidade: gravidadeTemp || record.gravidade,
        nivel: novoNivel || record.nivel || nivelAtual,
        evidencias: evidenciasAtualizadas.length > 0 ? evidenciasAtualizadas : undefined,
        atualizadoEm: new Date().toISOString(),
        atualizadoPor: currentUserName
      };

      if (novasEvidencias.length > 0) {
        fotosAberturaArquivos.forEach(f => {
          try { URL.revokeObjectURL(f.previewUrl); } catch (_) { }
        });
        setFotosAberturaArquivos([]);
      }

      const camposAlterados: string[] = [];
      if (updated.titulo !== record.titulo) camposAlterados.push('Título');
      if (updated.descricaoDesvio !== record.descricaoDesvio) camposAlterados.push('Descrição');
      if (updated.origem !== record.origem) camposAlterados.push('Origem');
      if (novaEmpresa !== (record.empresaOrigem || record.origemEmpresa)) camposAlterados.push('Empresa/Fornecedor');
      if (updated.localEspecifico !== record.localEspecifico) camposAlterados.push('Local');
      if (updated.lote !== record.lote) camposAlterados.push('Lote');
      if (updated.quantidade !== record.quantidade) camposAlterados.push('Quantidade');
      if (updated.setorEmitente !== record.setorEmitente) camposAlterados.push('Setor Emitente');
      if (updated.setorDestino !== record.setorDestino) camposAlterados.push('Setor Destino');
      if (updated.gravidade !== record.gravidade) camposAlterados.push('Gravidade');
      if (updated.acaoImediataContencao !== record.acaoImediataContencao) camposAlterados.push('Contenção');
      if (updated.impactoCusto !== record.impactoCusto) camposAlterados.push(isOM ? 'Investimento/Payback' : 'Impacto/Custo');
      if (novasEvidencias.length > 0) camposAlterados.push(`${novasEvidencias.length} foto(s) de evidência anexada(s)`);

      const descrHist = camposAlterados.length > 0
        ? `Dados da Etapa 1 atualizados: ${camposAlterados.join(', ')}.`
        : 'Dados da Etapa 1 e contenção salvos.';

      const recordComHist = registrarHistoricoAlteracao(
        'Etapa 1 — Ocorrência e Contenção',
        descrHist,
        updated
      );
      onSaveRecord(recordComHist);
      addNcAc2Log(
        'Etapa 1 Atualizada',
        `Dados atualizados na NC ${record.numRegistro}`,
        descrHist,
        currentUserName,
        record.id
      );
      showMsg(novasEvidencias.length > 0 ? 'Dados da ocorrência e novas fotos anexadas com sucesso.' : 'Dados da ocorrência e contenção salvos com sucesso.');
    };

    // ---------------------------------------------------------------------------
    // ETAPA 2 — TRATAMENTO E ATRIBUIÇÃO (ATRIBUIR A MIM / LIDERANÇA)
    // ---------------------------------------------------------------------------
    const handleAtribuirAMim = () => {
      if (statusAtual === 'ENCERRADA') {
        showMsg('A ocorrência está encerrada. Modificações de atribuição estão bloqueadas pelo SGQ.', 'erro');
        return;
      }
      if (!window.confirm('Deseja se tornar o responsável pela condução deste tratamento?')) {
        return;
      }
      const deNome = record.assigned_user_name || record.responsavelTratamento || record.responsavelEtapaAtual || record.responsavelInicial || 'Não atribuído';
      const novaPassagem = {
        dataHora: new Date().toISOString(),
        de: deNome,
        para: currentUserName,
        area: setorDestinoTemp || record.assigned_sector_id || record.setorDestino || record.departamento,
        motivo: 'Usuário atribuiu a si mesmo a responsabilidade pela condução do tratamento.'
      };
      const historico = [...(record.historicoPassagens || []), novaPassagem];
      const updated: NcAc2Record = {
        ...record,
        responsavelInicial: record.responsavelInicial || currentUserName,
        responsavelEtapaAtual: currentUserName,
        responsavelTratamento: currentUserName,
        assigned_user_name: currentUserName,
        assigned_user_id: (currentUser as any)?.id || (currentUser as any)?.uid || record.assigned_user_id,
        atribuicaoConfirmada: true,
        setorDestino: setorDestinoTemp || record.setorDestino || record.departamento,
        historicoPassagens: historico,
        workflowStage: 'tratamento_atribuicao',
        atualizadoEm: new Date().toISOString(),
        atualizadoPor: currentUserName
      };
      onSaveRecord(updated);
      limparRascunhoAberturaSeDestaNc();
      setResponsavelConducaoTemp(currentUserName);
      addNcAc2Log(
        'Atribuição a Mim',
        `Usuário ${currentUserName} atribuiu a si mesmo a responsabilidade pelo tratamento da ocorrência ${record.numRegistro}.`,
        `Área de condução: ${updated.setorDestino}.`,
        currentUserName,
        record.id
      );
      showMsg(`Tratamento da ocorrência ${record.numRegistro} atribuído a você com sucesso!`);
    };

    const handleSalvarAtribuicao = () => {
      if (statusAtual === 'ENCERRADA') {
        showMsg('A ocorrência está encerrada. Modificações de atribuição estão bloqueadas pelo SGQ.', 'erro');
        return;
      }
      const lider = responsavelConducaoTemp.trim() || currentUserName;
      const transferiu = (record.responsavelEtapaAtual && record.responsavelEtapaAtual !== lider) ||
        (record.setorDestino && record.setorDestino !== setorDestinoTemp);

      let historico = record.historicoPassagens || [];
      if (transferiu) {
        historico = [...historico, {
          dataHora: new Date().toISOString(),
          de: record.responsavelEtapaAtual || record.responsavelInicial || 'Não atribuído',
          para: lider,
          area: setorDestinoTemp || record.departamento,
          motivo: motivoTransferenciaTemp.trim() || 'Atribuição ou distribuição formal da ocorrência.'
        }];
      }

      const updated: NcAc2Record = {
        ...record,
        setorEmitente: setorEmitenteTemp.trim() || record.setorEmitente,
        departamento: setorEmitenteTemp.trim() || record.departamento,
        setorDestino: setorDestinoTemp || record.departamento,
        responsavelInicial: record.responsavelInicial || lider,
        responsavelEtapaAtual: lider,
        responsavelTratamento: lider,
        atribuicaoConfirmada: true,
        prazoEtapaAtual: prazoEtapaTemp || record.prazoInicial,
        proximaEntrega: proximaEntregaTemp || 'Análise e investigação de causas',
        historicoPassagens: historico,
        workflowStage: 'investigacao',
        atualizadoEm: new Date().toISOString(),
        atualizadoPor: currentUserName
      };
      onSaveRecord(updated);
      limparRascunhoAberturaSeDestaNc();
      addNcAc2Log(
        'Atribuição Salva',
        `Atribuição da NC ${record.numRegistro} atualizada`,
        `Área: ${updated.setorDestino}. Responsável: ${lider}. Prazo: ${updated.prazoEtapaAtual || 'Padrão'}.`,
        currentUserName,
        record.id
      );
      showMsg('Tratamento e atribuição salvos com sucesso.');
      setEtapaVisualizacao(3);
    };

    // ---------------------------------------------------------------------------
    // DISPENSA FORMAL FUNDAMENTADA DE EFICÁCIA (ETAPA 5)
    // ---------------------------------------------------------------------------
    const handleHomologarDispensaEficacia = () => {
      if (record.gravidade === 'Crítica') {
        showMsg('Bloqueio estrito (SGQ): Ocorrências de Gravidade Crítica não admitem dispensa de eficácia.', 'erro');
        return;
      }
      if (!justificativaDispensaEficaciaTemp.trim() || justificativaDispensaEficaciaTemp.trim().length < 15) {
        showMsg('Informe uma justificativa técnica formal detalhada (mínimo de 15 caracteres) para a dispensa.', 'erro');
        return;
      }

      const updated: NcAc2Record = {
        ...record,
        dispensaEficacia: true,
        justificativaDispensaEficacia: justificativaDispensaEficaciaTemp.trim(),
        dispensadoPor: currentUserName,
        dispensadoEm: hojeStr,
        status: 'AGUARDANDO EFICÁCIA',
        atualizadoEm: new Date().toISOString(),
        atualizadoPor: currentUserName
      };
      onSaveRecord(updated);
      limparRascunhoAberturaSeDestaNc();
      addNcAc2Log(
        'Dispensa de Eficácia Homologada',
        `Dispensa formal de eficácia homologada para a NC ${record.numRegistro}`,
        `Dispensado por ${currentUserName}. Justificativa: "${updated.justificativaDispensaEficacia}".`,
        currentUserName,
        record.id
      );
      showMsg('Dispensa formal de eficácia homologada com sucesso.');
      setEtapaVisualizacao(6);
    };

    // ---------------------------------------------------------------------------
    // INVESTIGAR UMA CAUSA (DO 6M PARA OS PORQUÊS)
    // ---------------------------------------------------------------------------
    const handleInvestigarCausaDo6M = (causa: string, categoria: string) => {
      setCausaInvestigadaTemp(causa);
      setCategoriaInvestigadaTemp(categoria);
      setP1(`Por que "${causa}" aconteceu nesta ocorrência?`);
      setEtapaVisualizacao(3);
      showMsg(`Causa "${causa}" transferida diretamente para a análise de Porquês.`);
    };

    // Adicionar causa a uma categoria do 6M (isolado contra race de autosave/sync)
    const handleAddCausa6M = (categoriaKey: 'metodo' | 'maquina' | 'maoDeObra' | 'material' | 'medicao' | 'meioAmbiente', causaTexto: string) => {
      const clean = causaTexto.trim();
      if (!clean) return;
      if (autosaveTimeoutRef.current) clearTimeout(autosaveTimeoutRef.current);

      const listaAtual = ishikawaTemp[categoriaKey] || [];
      if (listaAtual.some(item => item.trim().toLowerCase() === clean.toLowerCase())) {
        setNovasCausas6MTemp(prev => ({ ...prev, [categoriaKey]: '' }));
        return;
      }

      const updatedIshikawa: NcAc2IshikawaData = {
        ...ishikawaTemp,
        [categoriaKey]: [...listaAtual, clean]
      };
      setIshikawaTemp(updatedIshikawa);
      setNovasCausas6MTemp(prev => ({ ...prev, [categoriaKey]: '' }));

      const updated: NcAc2Record = {
        ...record,
        ishikawa: updatedIshikawa,
        status: record.status === 'ABERTA' ? 'EM INVESTIGAÇÃO' : record.status,
        atualizadoEm: new Date().toISOString(),
        atualizadoPor: currentUserName,
        updatedBy: currentUserName
      };
      onSaveRecord(updated);
      limparRascunhoAberturaSeDestaNc();
      addNcAc2Log(
        'Causa Adicionada',
        `Nova causa registrada em ${categoriaKey} na NC ${record.numRegistro}`,
        `Causa: "${clean}"`,
        currentUserName,
        record.id
      );
      showMsg('Possível causa registrada com sucesso.');
    };

    // Remover causa do 6M
    const handleRemoveCausa6M = (categoriaKey: 'metodo' | 'maquina' | 'maoDeObra' | 'material' | 'medicao' | 'meioAmbiente', index: number) => {
      if (autosaveTimeoutRef.current) clearTimeout(autosaveTimeoutRef.current);
      const listaAtual = ishikawaTemp[categoriaKey] || [];
      const updatedLista = listaAtual.filter((_, i) => i !== index);
      const updatedIshikawa: NcAc2IshikawaData = {
        ...ishikawaTemp,
        [categoriaKey]: updatedLista
      };
      setIshikawaTemp(updatedIshikawa);
      const updated: NcAc2Record = {
        ...record,
        ishikawa: updatedIshikawa,
        atualizadoEm: new Date().toISOString(),
        atualizadoPor: currentUserName,
        updatedBy: currentUserName
      };
      onSaveRecord(updated);
    };

    // ---------------------------------------------------------------------------
    // CONFIRMAR CAUSA 6M COM EVIDÊNCIA COMPROBATÓRIA (HIPÓTESE VS CONFIRMADA)
    // ---------------------------------------------------------------------------
    const handleConfirmarCausa6M = (causaTexto: string, categoriaNome: string) => {
      if (statusAtual === 'ENCERRADA') {
        showMsg('A ocorrência está encerrada. Confirmação de causas bloqueada pelo SGQ.', 'erro');
        return;
      }
      setConfirmandoCausaItem({ causa: causaTexto, categoria: categoriaNome });
    };

    const handleSalvarCausaConfirmadaComEvidencia = (evidenciaTexto: string) => {
      if (!confirmandoCausaItem) return;
      if (statusAtual === 'ENCERRADA') {
        showMsg('A ocorrência está encerrada. Modificações bloqueadas pelo SGQ.', 'erro');
        return;
      }

      const novaConfirmada = {
        id: `cc-${Date.now()}`,
        categoria: confirmandoCausaItem.categoria,
        descricaoCausa: confirmandoCausaItem.causa,
        evidenciaComprobatoria: evidenciaTexto.trim(),
        confirmadaPor: currentUserName,
        confirmadaEm: hojeStr
      };

      const confirmadasAtuais = ishikawa.causasConfirmadas || [];
      const updatedIshikawa = {
        ...ishikawa,
        causasConfirmadas: [...confirmadasAtuais, novaConfirmada]
      };

      const updated: NcAc2Record = {
        ...record,
        ishikawa: updatedIshikawa,
        atualizadoEm: new Date().toISOString(),
        atualizadoPor: currentUserName
      };

      onSaveRecord(updated);
      limparRascunhoAberturaSeDestaNc();
      addNcAc2Log(
        'Causa Confirmada',
        `Causa confirmada com evidência na NC ${record.numRegistro}`,
        `Causa: "${confirmandoCausaItem.causa}". Categoria: ${confirmandoCausaItem.categoria}. Evidência: "${evidenciaTexto.trim()}".`,
        currentUserName,
        record.id
      );
      if (!causaInvestigadaTemp) {
        setCausaInvestigadaTemp(confirmandoCausaItem.causa);
        setCategoriaInvestigadaTemp(confirmandoCausaItem.categoria);
      }
      if (!r1) {
        setR1(confirmandoCausaItem.causa);
      }
      showMsg(`Causa "${confirmandoCausaItem.causa}" confirmada com sucesso! Ela foi direcionada para a investigação dos Porquês.`);
      setConfirmandoCausaItem(null);
    };

    // ---------------------------------------------------------------------------
    // CONFIRMAR CAUSA RAIZ NOS PORQUÊS
    // ---------------------------------------------------------------------------
    const handleConfirmarCausaRaiz = (causaConfirmada: string) => {
      if (statusAtual === 'ENCERRADA') {
        showMsg('A ocorrência está encerrada. Modificações bloqueadas pelo SGQ.', 'erro');
        return;
      }

      // Regra SGQ: Transição sequencial estrita — Tratamento e Atribuição deve estar concluída antes de confirmar a Causa Raiz
      const temAtribuicaoDefinida = Boolean(
        record.atribuicaoConfirmada ||
        record.responsavelTratamento ||
        (record.workflowStage && record.workflowStage !== 'aberto' && record.workflowStage !== 'tratamento_atribuicao')
      );
      if (!temAtribuicaoDefinida && nivelAtual !== 'SIMPLES') {
        showMsg('Bloqueio SGQ: É obrigatório concluir a etapa de Tratamento e Atribuição antes de confirmar a Causa Raiz.', 'erro');
        setEtapaVisualizacao(2);
        return;
      }

      if (!causaConfirmada.trim()) {
        showMsg('Informe a causa raiz identificada antes de confirmar.', 'erro');
        return;
      }

      const updatedCincoPorques: NcAc2CincoPorques = {
        ...cincoPorques,
        causaInvestigada: causaInvestigadaTemp,
        categoriaInvestigada: categoriaInvestigadaTemp,
        p1, r1,
        p2, r2,
        p3, r3,
        p4: p4 || cincoPorques.p4 || '',
        r4: r4 || cincoPorques.r4 || '',
        p5: p5 || cincoPorques.p5 || '',
        r5: r5 || cincoPorques.r5 || '',
        metodoEscolhido: profundidadePorques,
        causaRaizFinal: causaConfirmada.trim(),
        hipoteseRascunho: causaConfirmada.trim(),
        concluidoEm: hojeStr,
        responsavel: currentUserName,
        nivelEncerramento: profundidadePorques === 5 && (r5 || cincoPorques.r5) ? 5 : (r4 || cincoPorques.r4) ? 4 : r3 ? 3 : r2 ? 2 : 1
      };

      const updatedIshikawa = {
        ...ishikawa,
        causaRaizConclusiva: causaConfirmada.trim(),
        hipoteseRascunho: causaConfirmada.trim(),
        causaRaizConfirmadaEm: hojeStr,
        causaRaizConfirmadaPor: currentUserName,
        cincoPorques: updatedCincoPorques
      };

      const causaAnterior = causaRaizDefinida || record.cincoPorques?.causaRaizFinal || record.ishikawa?.causaRaizConclusiva;
      const causaMudou = Boolean(causaAnterior && causaAnterior.trim() !== causaConfirmada.trim());

      // F02 / F05: Se a causa raiz for alterada e já existia parecer conclusivo de eficácia,
      // preservar o parecer antigo no histórico e exigir nova avaliação formal
      let updatedEficacia = record.eficacia;
      if (causaMudou && record.eficacia && record.eficacia.status && record.eficacia.status !== 'Pendente') {
        const historicoAtual = record.eficacia.historicoPareceres || [];
        const entradaHistorico = {
          data: record.eficacia.dataValidacao || hojeStr,
          responsavel: record.eficacia.responsavel || currentUserName,
          status: record.eficacia.status,
          parecer: record.eficacia.parecer,
          evidencias: record.eficacia.evidencias,
          motivoInvalidacao: `Causa raiz alterada de "${causaAnterior}" para "${causaConfirmada.trim()}"`
        };

        updatedEficacia = {
          ...record.eficacia,
          status: 'Pendente',
          reavaliacaoNecessaria: true,
          motivoReavaliacao: `A causa raiz foi revisada de "${causaAnterior}" para "${causaConfirmada.trim()}". As contramedidas e a eficácia técnica devem ser reavaliadas.`,
          historicoPareceres: [entradaHistorico, ...historicoAtual]
        };
      }

      const novoStatus: NcAc2Status = record.status === 'ABERTA' || record.status === 'EM INVESTIGAÇÃO' ? 'EM PLANO DE AÇÃO' : (record.status || 'EM PLANO DE AÇÃO');

      const updated: NcAc2Record = {
        ...record,
        status: novoStatus,
        workflowStage: 'plano_5w2h',
        causaRaizConfirmada: true,
        causaRaizConfirmadaEm: hojeStr,
        causaRaizConfirmadaPor: currentUserName,
        causaRaizFinal: causaConfirmada.trim(),
        ishikawa: updatedIshikawa,
        cincoPorques: updatedCincoPorques,
        eficacia: updatedEficacia,
        atualizadoEm: new Date().toISOString(),
        atualizadoPor: currentUserName
      };

      setCausaRaizDefinida(causaConfirmada.trim());
      setHipoteseCausaTemp(causaConfirmada.trim());
      if (!fmeaCausa) setFmeaCausa(causaConfirmada.trim());
      if (!fmeaModoFalha) setFmeaModoFalha(record.titulo || record.descricaoDesvio || '');
      if (!acaoWhy) setAcaoWhy(`Eliminar a causa raiz: ${causaConfirmada.trim()}`);
      onSaveRecord(updated);
      limparRascunhoAberturaSeDestaNc();
      addNcAc2Log(
        'Causa Raiz Definida',
        `Causa raiz ${causaMudou ? 'revisada' : 'confirmada'} na NC ${record.numRegistro}`,
        `Causa Raiz: "${causaConfirmada.trim()}". Conduzida por ${currentUserName}.${causaMudou ? ' Eficácia anterior arquivada no histórico para nova avaliação.' : ''}`,
        currentUserName,
        record.id
      );
      showMsg(causaMudou
        ? 'Causa Raiz revisada! O parecer de eficácia anterior foi arquivado e uma nova avaliação é requerida.'
        : 'Causa Raiz confirmada com sucesso! Ela foi integrada ao Plano de Ação.');
      setEtapaVisualizacao(4);
    };

    // ---------------------------------------------------------------------------
    // FMEA - ADICIONAR ITEM GUIADO
    // ---------------------------------------------------------------------------
    const handleAddFmeaItem = () => {
      if (!fmeaModoFalha.trim() || !fmeaCausa.trim()) {
        showMsg('Preencha o que pode falhar e o que pode provocar a falha.', 'erro');
        return;
      }
      const rpnCalc = fmeaSev * fmeaOcor * fmeaDet;
      const novoFmea: NcAc2FmeaItem = {
        id: `fmea-${Date.now()}`,
        modoFalha: fmeaModoFalha.trim(),
        efeitoPotencial: fmeaEfeito.trim() || 'Prejuízo no processo operacional',
        causaPotencial: fmeaCausa.trim(),
        severidade: fmeaSev,
        ocorrencia: fmeaOcor,
        deteccao: fmeaDet,
        rpn: rpnCalc,
        status: 'Não Iniciado',
        responsavel: currentUserName
      };

      const listaFmea = [...(record.fmea || []), novoFmea];
      const updated: NcAc2Record = {
        ...record,
        fmea: listaFmea,
        atualizadoEm: new Date().toISOString(),
        atualizadoPor: currentUserName
      };
      onSaveRecord(updated);
      limparRascunhoAberturaSeDestaNc();
      addNcAc2Log(
        'FMEA Atualizado',
        `Modo de falha adicionado ao FMEA da NC ${record.numRegistro}`,
        `Modo de falha: "${novoFmea.modoFalha}". Causa: "${novoFmea.causaPotencial}". NPR: ${rpnCalc}.`,
        currentUserName,
        record.id
      );
      setFmeaModoFalha('');
      setFmeaEfeito('');
      setFmeaCausa('');
      showMsg(`Análise de risco FMEA adicionada. RPN/NPR calculado: ${rpnCalc}.`);
    };

    const handleRemoveFmeaItem = (fmeaId: string) => {
      const itemRemovido = (record.fmea || []).find(f => f.id === fmeaId);
      const listaFmea = (record.fmea || []).filter(f => f.id !== fmeaId);
      const updated: NcAc2Record = {
        ...record,
        fmea: listaFmea,
        atualizadoEm: new Date().toISOString(),
        atualizadoPor: currentUserName
      };
      onSaveRecord(updated);
      limparRascunhoAberturaSeDestaNc();
      addNcAc2Log(
        'FMEA Atualizado',
        `Item removido do FMEA da NC ${record.numRegistro}`,
        `Item excluído: "${itemRemovido?.modoFalha || fmeaId}".`,
        currentUserName,
        record.id
      );
      showMsg('Item removido da Matriz FMEA.');
    };

    // ---------------------------------------------------------------------------
    // 5W2H - ABERTURA DE NOVA AÇÃO INTEGRADA
    // ---------------------------------------------------------------------------
    const handleAbrirNovaAcao = () => {
      setAcaoEditandoId(null);
      setAcaoWhat('');
      const raiz = causaRaizDefinida || record.cincoPorques?.causaRaizFinal || record.ishikawa?.causaRaizConclusiva;
      setAcaoWhy(raiz ? `Eliminar a causa raiz: ${raiz}` : '');
      setAcaoWho(record.responsavelInicial || currentUserName);
      setAcaoWhere(record.localEspecifico || (typeof record.departamento === 'string' ? record.departamento : 'Chão de fábrica'));
      setAcaoWhenDeadline('');
      setAcaoHow('');
      setAcaoHowMuch(0);
      setAcaoPriority('Média');
      setAcaoStatusTemp('A Fazer');
      setAcaoEvidenciaTemp('');
      setIsModalAcaoOpen(true);
    };

    // 5W2H - EDIÇÃO DE AÇÃO EXISTENTE (Item marcado na Imagem 6)
    const handleAbrirEditarAcao = (acao: NcAc2Plano5W2HItem) => {
      setAcaoEditandoId(acao.id);
      setAcaoWhat(acao.what || '');
      setAcaoWhy(acao.why || '');
      setAcaoWho(acao.who || '');
      setAcaoWhere(acao.where || '');
      setAcaoWhenDeadline(acao.whenDeadline || '');
      setAcaoHow(acao.how || '');
      setAcaoHowMuch(typeof acao.howMuch === 'number' ? acao.howMuch : 0);
      setAcaoPriority(acao.priority || 'Média');
      setAcaoStatusTemp(acao.status || 'A Fazer');
      setAcaoEvidenciaTemp(acao.evidenciaConclusao || '');
      setIsModalAcaoOpen(true);
    };

    // ---------------------------------------------------------------------------
    // 5W2H - CRIAR OU ATUALIZAR AÇÃO INTEGRADA (F05: Vínculo explícito de causa / F02: Reavaliação se houver parecer prévio)
    // ---------------------------------------------------------------------------
    const handleCriarAcao5W2H = () => {
      if (!acaoWhat.trim()) {
        showMsg('Preencha a descrição da ação ("O quê?").', 'erro');
        return;
      }
      if (!acaoWhenDeadline) {
        showMsg('Informe o prazo limite da ação ("Quando?").', 'erro');
        return;
      }

      if (acaoEditandoId) {
        // ATUALIZAÇÃO DE AÇÃO EXISTENTE
        const acoesAtualizadas = (record.planos5W2H || []).map(item => {
          if (item.id !== acaoEditandoId) return item;
          const foiConcluida = acaoStatusTemp === 'Concluído';
          return {
            ...item,
            what: acaoWhat.trim(),
            why: acaoWhy.trim() || item.why,
            who: acaoWho.trim() || currentUserName,
            where: acaoWhere.trim() || item.where,
            whenDeadline: acaoWhenDeadline,
            how: acaoHow.trim() || item.how,
            howMuch: typeof acaoHowMuch === 'number' ? acaoHowMuch : 0,
            priority: acaoPriority,
            status: acaoStatusTemp,
            evidenciaConclusao: acaoEvidenciaTemp.trim() || item.evidenciaConclusao,
            concluidoEm: foiConcluida ? (item.concluidoEm || hojeStr) : (acaoStatusTemp === 'A Fazer' ? undefined : item.concluidoEm)
          };
        });

        const updated: NcAc2Record = {
          ...record,
          planos5W2H: acoesAtualizadas,
          atualizadoEm: new Date().toISOString(),
          atualizadoPor: currentUserName
        };

        onSaveRecord(updated);
        addNcAc2Log(
          'Ação 5W2H Editada',
          `Ação 5W2H da NC ${record.numRegistro} atualizada por ${currentUserName}`,
          `O quê: "${acaoWhat.trim()}". Responsável: ${acaoWho.trim()}. Prazo: ${formatLocalDateBr(acaoWhenDeadline)}. Status: ${acaoStatusTemp}.`,
          currentUserName,
          record.id
        );

        setIsModalAcaoOpen(false);
        setAcaoEditandoId(null);
        setAcaoWhat('');
        setAcaoHow('');
        setAcaoWhenDeadline('');
        showMsg('Ação 5W2H atualizada com sucesso!');
        return;
      }

      const novaAcao: NcAc2Plano5W2HItem = {
        id: `acao-${Date.now()}`,
        what: acaoWhat.trim(),
        why: acaoWhy.trim() || (causaRaizDefinida ? `Eliminar causa raiz: ${causaRaizDefinida}` : 'Mitigar risco'),
        who: acaoWho.trim() || currentUserName,
        where: acaoWhere.trim() || 'Chão de fábrica',
        whenStart: hojeStr,
        whenDeadline: acaoWhenDeadline,
        how: acaoHow.trim() || 'Executar conforme orientação técnica e procedimento operacional.',
        howMuch: typeof acaoHowMuch === 'number' ? acaoHowMuch : 0,
        priority: acaoPriority,
        status: 'A Fazer' as Plano5W2HStatus, // F07: Nasce como 'A Fazer'
        causaOrigemTexto: causaRaizDefinida || record.cincoPorques?.causaRaizFinal || record.ishikawa?.causaRaizConclusiva || 'Não especificada'
      };

      const listaAcoes = [...(record.planos5W2H || []), novaAcao];
      const novoStatus: NcAc2Status = 'EM EXECUÇÃO';

      // F02: Se já havia eficácia avaliada, uma nova ação adicionada exige nova avaliação formal
      let updatedEficacia = record.eficacia;
      if (record.eficacia && record.eficacia.status && record.eficacia.status !== 'Pendente') {
        const historicoAtual = record.eficacia.historicoPareceres || [];
        const entradaHistorico = {
          data: record.eficacia.dataValidacao || hojeStr,
          responsavel: record.eficacia.responsavel || currentUserName,
          status: record.eficacia.status,
          parecer: record.eficacia.parecer,
          evidencias: record.eficacia.evidencias,
          motivoInvalidacao: `Nova ação corretiva adicionada após parecer anterior: "${novaAcao.what}"`
        };
        updatedEficacia = {
          ...record.eficacia,
          status: 'Pendente',
          reavaliacaoNecessaria: true,
          motivoReavaliacao: `Uma nova ação ("${novaAcao.what}") foi inserida no plano. É necessária nova verificação de eficácia após sua conclusão.`,
          historicoPareceres: [entradaHistorico, ...historicoAtual]
        };
      }

      const updated: NcAc2Record = {
        ...record,
        planos5W2H: listaAcoes,
        status: novoStatus,
        eficacia: updatedEficacia,
        atualizadoEm: new Date().toISOString(),
        atualizadoPor: currentUserName
      };

      onSaveRecord(updated);
      limparRascunhoAberturaSeDestaNc();
      addNcAc2Log(
        'Ação Criada',
        `Nova ação 5W2H vinculada à NC ${record.numRegistro}`,
        `O quê: "${novaAcao.what}". Responsável: ${novaAcao.who}. Prazo: ${formatLocalDateBr(novaAcao.whenDeadline)}. Causa vinculada: "${novaAcao.causaOrigemTexto}".`,
        currentUserName,
        record.id
      );

      setIsModalAcaoOpen(false);
      setAcaoEditandoId(null);
      setAcaoWhat('');
      setAcaoHow('');
      setAcaoWhenDeadline('');
      showMsg('Ação 5W2H criada com sucesso e vinculada à causa raiz.');
    };

    // Concluir ação com evidência estrita e fotos opcionais (Item 16, F03)
    const handleConcluirAcao = async (acaoId: string, dispensaFormal?: boolean, justificativaDispensaTexto?: string) => {
      // F03: Validação estrita — proíbe campos vazios quando a evidência for exigida (fotos contam como evidência válida)
      if (!dispensaFormal && !evidenciaConclusaoAcao.trim() && fotosAcaoArquivos.length === 0) {
        showMsg('Bloqueio: A evidência de conclusão é obrigatória (informe texto, URL ou anexe foto).', 'erro');
        return;
      }
      if (dispensaFormal && !justificativaDispensaTexto?.trim()) {
        showMsg('Bloqueio: Para dispensa de evidência, informe a justificativa formal.', 'erro');
        return;
      }

      let novasEvidencias: NcAc2EvidenciaItem[] = [];
      if (fotosAcaoArquivos.length > 0) {
        setEnviandoFotosAcao(true);
        try {
          for (let i = 0; i < fotosAcaoArquivos.length; i++) {
            const item = fotosAcaoArquivos[i];
            const isPdf = item.file.type === 'application/pdf' || item.file.name.toLowerCase().endsWith('.pdf');
            setProgressoFotoAcao(`Enviando ${isPdf ? 'PDF' : 'foto'} ${i + 1} de ${fotosAcaoArquivos.length}...`);
            const ev = isPdf
              ? await uploadNcAc2ArquivoEvidencia(
                  record.id,
                  item.file,
                  currentUserName,
                  'interna',
                  item.descricao || `Documento PDF de conclusão da ação 5W2H`,
                  undefined,
                  'plano_5w2h'
                )
              : await uploadNcAc2FotoEvidencia(
                  record.id,
                  item.file,
                  currentUserName,
                  item.descricao || `Evidência de conclusão da ação 5W2H`,
                  undefined,
                  'plano_5w2h',
                  acaoId
                );
            novasEvidencias.push(ev);
          }
        } catch (err: any) {
          setEnviandoFotosAcao(false);
          setProgressoFotoAcao('');
          showMsg(`Falha no envio da foto: ${err?.message || 'Erro de rede'}. Tente novamente.`, 'erro');
          return;
        }
        setEnviandoFotosAcao(false);
        setProgressoFotoAcao('');
      }

      const evidenciasAtualizadas = [...(record.evidencias || []), ...novasEvidencias];
      const textoEvidenciaFinal = dispensaFormal
        ? undefined
        : `${evidenciaConclusaoAcao.trim()}${novasEvidencias.length > 0 ? ` [${novasEvidencias.length} foto(s) anexada(s)]` : ''}`;

      const listaAcoes = (record.planos5W2H || []).map(a => {
        if (a.id === acaoId) {
          return {
            ...a,
            status: 'Concluído' as Plano5W2HStatus,
            concluidoEm: hojeStr,
            evidenciaConclusao: textoEvidenciaFinal,
            justificativaConclusao: obsConclusaoAcao.trim() || (dispensaFormal ? justificativaDispensaTexto?.trim() : 'Ação executada com sucesso.'),
            dispensaEvidencia: dispensaFormal,
            justificativaDispensa: dispensaFormal ? justificativaDispensaTexto?.trim() : undefined
          };
        }
        return a;
      });

      const todasConcluidas = listaAcoes.every(a => a.status === 'Concluído');
      const novoStatus: NcAc2Status = todasConcluidas ? 'AGUARDANDO EFICÁCIA' : 'EM EXECUÇÃO';

      const updated: NcAc2Record = {
        ...record,
        planos5W2H: listaAcoes,
        evidencias: evidenciasAtualizadas,
        status: novoStatus,
        atualizadoEm: new Date().toISOString(),
        atualizadoPor: currentUserName
      };

      onSaveRecord(updated);
      limparRascunhoAberturaSeDestaNc();
      addNcAc2Log(
        'Ação Concluída',
        `Ação concluída na ocorrência ${record.numRegistro}`,
        `Evidência: "${dispensaFormal ? `Dispensada: ${justificativaDispensaTexto}` : textoEvidenciaFinal}". Fotos: ${novasEvidencias.length}. Todas concluídas: ${todasConcluidas ? 'Sim' : 'Não'}.`,
        currentUserName,
        record.id
      );

      setAcaoConcluindoId(null);
      setEvidenciaConclusaoAcao('');
      setObsConclusaoAcao('');
      setFotosAcaoArquivos([]);
      showMsg('Ação marcada como Concluída com evidência auditada.');
    };

    // Modal homologado de confirmação de exclusão de ação 5W2H
    const [modalDeleteAcaoConfirm, setModalDeleteAcaoConfirm] = useState<{
      isOpen: boolean;
      acaoId: string;
      acaoWhat: string;
    }>({
      isOpen: false,
      acaoId: '',
      acaoWhat: ''
    });

    // Exclusão de ação com confirmação acessível, bloqueio em NC encerrada e auditoria (F06)
    const handleExcluirAcao = (acaoId: string) => {
      if (statusAtual === 'ENCERRADA') {
        showMsg('Bloqueio SGQ: Não é permitido remover ações de uma Não Conformidade já encerrada.', 'erro');
        return;
      }

      const acaoParaExcluir = (record.planos5W2H || []).find(a => a.id === acaoId);
      if (!acaoParaExcluir) return;

      setModalDeleteAcaoConfirm({
        isOpen: true,
        acaoId,
        acaoWhat: acaoParaExcluir.what
      });
    };

    const handleConfirmExcluirAcaoEfetivo = () => {
      const { acaoId } = modalDeleteAcaoConfirm;
      const acaoParaExcluir = (record.planos5W2H || []).find(a => a.id === acaoId);
      if (!acaoParaExcluir) {
        setModalDeleteAcaoConfirm({ isOpen: false, acaoId: '', acaoWhat: '' });
        return;
      }

      const listaAcoes = (record.planos5W2H || []).filter(a => a.id !== acaoId);
      const updated: NcAc2Record = {
        ...record,
        planos5W2H: listaAcoes,
        atualizadoEm: new Date().toISOString(),
        atualizadoPor: currentUserName
      };

      onSaveRecord(updated);
      limparRascunhoAberturaSeDestaNc();
      addNcAc2Log(
        'Exclusão de Ação 5W2H',
        `Ação removida da NC ${record.numRegistro}`,
        `Ação excluída: "${acaoParaExcluir.what}". Responsável anterior: ${acaoParaExcluir.who}. Prazo: ${acaoParaExcluir.whenDeadline}. Autor da exclusão: ${currentUserName}.`,
        currentUserName,
        record.id
      );
      showMsg(`Ação "${acaoParaExcluir.what}" removida com registro de auditoria.`);
      setModalDeleteAcaoConfirm({ isOpen: false, acaoId: '', acaoWhat: '' });
    };

    // ---------------------------------------------------------------------------
    // ETAPA 5 - VERIFICAÇÃO DE EFICÁCIA
    // ---------------------------------------------------------------------------
    const handleSalvarEficacia = async () => {
      // F02: Bloqueio estrito de eficácia prematura
      const totalAcoes = record.planos5W2H?.length || 0;
      const acoesNaoConcluidas = (record.planos5W2H || []).filter(p => p.status !== 'Concluído');
      const acoesAtrasadas = (record.planos5W2H || []).filter(p => p.status !== 'Concluído' && p.whenDeadline && p.whenDeadline < hojeStr);

      if (totalAcoes === 0 && nivelAtual !== 'SIMPLES') {
        showMsg('Bloqueio (F02): É necessário cadastrar ao menos uma ação no plano 5W2H antes de avaliar a eficácia.', 'erro');
        return;
      }

      if (acoesNaoConcluidas.length > 0) {
        showMsg(`Bloqueio (F02): A eficácia só pode ser atestada após a conclusão integral de todas as ações (${acoesNaoConcluidas.length} ação(ões) pendente(s)).`, 'erro');
        return;
      }

      if (acoesAtrasadas.length > 0) {
        showMsg(`Bloqueio (F02): Existem ${acoesAtrasadas.length} ação(ões) com prazo vencido pendentes de tratamento.`, 'erro');
        return;
      }

      let novasEvidencias: NcAc2EvidenciaItem[] = [];
      if (fotosEficaciaArquivos.length > 0) {
        setEnviandoFotosEficacia(true);
        try {
          for (let i = 0; i < fotosEficaciaArquivos.length; i++) {
            const item = fotosEficaciaArquivos[i];
            const isPdf = item.file.type === 'application/pdf' || item.file.name.toLowerCase().endsWith('.pdf');
            setProgressoFotoEficacia(`Enviando ${isPdf ? 'PDF' : 'foto'} ${i + 1} de ${fotosEficaciaArquivos.length}...`);
            const ev = isPdf
              ? await uploadNcAc2ArquivoEvidencia(
                  record.id,
                  item.file,
                  currentUserName,
                  'interna',
                  item.descricao || `Documento PDF da validação de eficácia`,
                  undefined,
                  'validacao_eficacia'
                )
              : await uploadNcAc2FotoEvidencia(
                  record.id,
                  item.file,
                  currentUserName,
                  item.descricao || `Evidência da validação de eficácia`,
                  undefined,
                  'validacao_eficacia'
                );
            novasEvidencias.push(ev);
          }
        } catch (err: any) {
          setEnviandoFotosEficacia(false);
          setProgressoFotoEficacia('');
          showMsg(`Falha no envio da foto de eficácia: ${err?.message || 'Erro de rede'}. Tente novamente.`, 'erro');
          return;
        }
        setEnviandoFotosEficacia(false);
        setProgressoFotoEficacia('');
      }

      const statusEficacia: NcAc2EficaciaStatus =
        eficaciaRespSimNao === 'Sim' && problemaVoltou === 'Não'
          ? 'Eficaz'
          : eficaciaRespSimNao === 'Parcialmente'
            ? 'Parcialmente Eficaz'
            : 'Ineficaz';

      const evidenciasAtualizadas = [...(record.evidencias || []), ...novasEvidencias];
      const textoEvidenciaEficaciaFinal = `${eficaciaEvidencia.trim()}${novasEvidencias.length > 0 ? ` [${novasEvidencias.length} foto(s) anexada(s)]` : ''}`;

      const updatedEficacia = {
        status: statusEficacia,
        dataValidacao: hojeStr,
        responsavel: currentUserName,
        parecer: eficaciaParecer.trim() || `Avaliação de eficácia: Ação ${statusEficacia.toLowerCase()}.`,
        evidencias: textoEvidenciaEficaciaFinal,
        problemaVoltouOcorrer: problemaVoltou === 'Sim',
        reavaliacaoNecessaria: false
      };

      let novoStatusNc: NcAc2Status = record.status || 'AGUARDANDO EFICÁCIA';
      if (statusEficacia === 'Eficaz') {
        novoStatusNc = 'AGUARDANDO EFICÁCIA'; // Pronto para encerramento
      } else if (statusEficacia === 'Ineficaz') {
        novoStatusNc = 'EM INVESTIGAÇÃO'; // Retorna imediatamente ao tratamento/investigação
      }

      const updated: NcAc2Record = {
        ...record,
        eficacia: updatedEficacia,
        evidencias: evidenciasAtualizadas,
        status: novoStatusNc,
        atualizadoEm: new Date().toISOString(),
        atualizadoPor: currentUserName
      };

      onSaveRecord(updated);
      setFotosEficaciaArquivos([]);
      addNcAc2Log(
        'Eficácia Avaliada',
        `Verificação de eficácia na ocorrência ${record.numRegistro}: ${statusEficacia}`,
        `Resultado: ${statusEficacia}. Problema reincidiu: ${problemaVoltou}. Responsável: ${currentUserName}.`,
        currentUserName,
        record.id
      );

      if (statusEficacia === 'Eficaz') {
        showMsg('Ações avaliadas como EFICAZES! A ocorrência está liberada para encerramento.');
        setEtapaVisualizacao(6);
      } else if (statusEficacia === 'Parcialmente Eficaz') {
        showMsg('Eficácia Parcial registrada. Recomenda-se criar ação complementar.', 'ok');
      } else {
        showMsg('Ações avaliadas como INEFICAZES. Ocorrência retornada para re-investigação de causa.', 'erro');
        setEtapaVisualizacao(3);
      }
    };

    // ---------------------------------------------------------------------------
    // APROVAÇÃO FORMAL DA QUALIDADE / GESTÃO (OBRIGATÓRIA PARA CRÍTICAS)
    // ---------------------------------------------------------------------------
    const handleSalvarAprovacaoFormal = async (decisao: 'Aprovado' | 'Rejeitado') => {
      if (salvandoAprovacao) return;

      if (!podeHomologarAprovacao) {
        showMsg('Sem permissão: apenas Administradores ou Aprovadores de Qualidade/Liderança podem homologar a aprovação formal de NC Crítica.', 'erro');
        return;
      }

      if (decisao === 'Rejeitado' && !aprovacaoParecer.trim()) {
        showMsg('Informe a justificativa/parecer da não aprovação.', 'erro');
        return;
      }

      const aprovadorFinal = aprovadorNome.trim() || currentUserName;
      const parecerFinal =
        aprovacaoParecer.trim() ||
        (decisao === 'Aprovado'
          ? 'Aprovado formalmente para encerramento após análise e verificação de eficácia.'
          : 'Encerramento rejeitado.');
      const nowIso = new Date().toISOString();

      const updatedAprovacao = {
        status: decisao,
        aprovador: aprovadorFinal,
        dataAprovacao: hojeStr,
        parecer: parecerFinal
      };

      const updated: NcAc2Record = {
        ...record,
        aprovacao: updatedAprovacao,
        aprovacaoFormalStatus: decisao === 'Aprovado' ? 'APROVADA' : 'REJEITADA',
        aprovadoPor: aprovadorFinal,
        parecerFormal: parecerFinal,
        dataAprovacaoFormal: nowIso,
        atualizadoEm: nowIso,
        atualizadoPor: currentUserName
      } as NcAc2Record;

      setSalvandoAprovacao(true);
      try {
        const saveRes = await onSaveRecord(updated);
        if (saveRes && saveRes.success === false) {
          showMsg(`Erro ao gravar aprovação formal no servidor: ${saveRes.error || 'Falha de sincronização com o Turso.'}`, 'erro');
          return;
        }

        limparRascunhoAberturaSeDestaNc();
        addNcAc2Log(
          'Aprovação Formal Registrada',
          `Aprovação formal da NC ${record.numRegistro}: ${decisao}`,
          `Aprovador: ${updatedAprovacao.aprovador}. Status: ${decisao}. Parecer: "${updatedAprovacao.parecer}".`,
          currentUserName,
          record.id
        );

        setAprovacaoStatus(decisao);
        if (decisao === 'Aprovado') {
          showMsg('Aprovação formal homologada e gravada no servidor! NC liberada para encerramento.');
        } else {
          showMsg('Aprovação formal rejeitada.', 'erro');
        }
      } catch (err: any) {
        showMsg(`Falha ao homologar aprovação formal: ${err?.message || 'Erro inesperado'}`, 'erro');
      } finally {
        setSalvandoAprovacao(false);
      }
    };

    // ---------------------------------------------------------------------------
    // ETAPA 5 - ENCERRAMENTO DEFINITIVO DA NC
    // ---------------------------------------------------------------------------
    const handleEncerrarNc = async () => {
      // Validação estrita oficial do SGQ (Causa, FMEA para Críticas, 5W2H, Eficácia e Aprovação Formal)
      const validacao = validarEncerramentoNc(record);
      if (!validacao.podeEncerrar) {
        showMsg(`Encerramento bloqueado:\n${validacao.bloqueios.join(' | ')}`, 'erro');
        return;
      }

      if (nivelAtual === 'SIMPLES' && !record.acaoImediataContencao) {
        showMsg('Não é possível encerrar NC simples sem o registro da Ação Imediata / Contenção.', 'erro');
        return;
      }

      const nowIso = new Date().toISOString();
      const finalSla = calculateRecordSla({
        ...record,
        closed_at: nowIso,
        status: 'ENCERRADA',
        statusGeral: 'Concluído'
      });

      const updated: NcAc2Record = {
        ...record,
        status: 'ENCERRADA',
        workflowStage: 'encerrada',
        statusGeral: 'Concluído',
        dataEncerramento: hojeStr,
        encerradoPor: currentUserName,
        closed_at: nowIso,
        closed_by_user_id: (currentUser as any)?.id || currentUser?.email || currentUserName,
        closed_by_name: currentUserName,
        sla_status: finalSla.slaStatus,
        sla_tempo_util_minutos: finalSla.tempoUtilMinutos,
        sla_atraso_minutos: finalSla.atrasoMinutos,
        sla_situacao_final: finalSla.situacaoFinal,
        atualizadoEm: nowIso,
        atualizadoPor: currentUserName
      };

      const saveRes = await onSaveRecord(updated);
      if (saveRes && saveRes.success === false) {
        showMsg(`Erro ao gravar encerramento no servidor: ${saveRes.error || 'Falha de sincronização com o Turso.'}`, 'erro');
        return;
      }

      limparRascunhoAberturaSeDestaNc();
      addNcAc2Log(
        isOM ? 'Melhoria Concluída' : 'NC Encerrada',
        `Ocorrência ${record.numRegistro} encerrada definitivamente com sucesso`,
        `Encerramento homologado por ${currentUserName} em ${formatLocalDateBr(hojeStr)}. SLA: ${finalSla.situacaoFinal === 'CONCLUIDO_NO_PRAZO' ? 'Concluído no Prazo' : 'Concluído com Atraso'}.`,
        currentUserName,
        record.id
      );

      showMsg(isOM ? 'Oportunidade de Melhoria concluída com sucesso!' : 'Não Conformidade encerrada com sucesso!');

      // RETORNO AUTOMÁTICO PARA REGISTROS (Requisito Oficial Itens 39 e 40)
      setTimeout(() => {
        onBack();
      }, 450);
    };

    // Retorno manual seguro com salvamento prévio de alterações pendentes
    const handleVoltar = () => {
      if (statusAtual !== 'ENCERRADA') {
        try {
          const novaEmpresa = etapa1OrigemEmpresa.trim() || undefined;
          const contencaoFinal = etapa1Contencao.trim() || record.acaoImediataContencao;
          const temMudanca = (
            etapa1Titulo.trim() !== (record.titulo || '') ||
            etapa1Descricao.trim() !== (record.descricaoDesvio || '') ||
            etapa1Origem !== (record.origem || 'Interna') ||
            novaEmpresa !== (record.origemEmpresa || record.empresaOrigem) ||
            etapa1Local.trim() !== (record.localEspecifico || '') ||
            etapa1Lote.trim() !== (record.lote || '') ||
            etapa1Quantidade.trim() !== (record.quantidade !== undefined && record.quantidade !== null ? String(record.quantidade) : '') ||
            etapa1Contencao.trim() !== (record.acaoImediataContencao || '') ||
            setorEmitenteTemp.trim() !== (record.setorEmitente || '') ||
            setorDestinoTemp.trim() !== (record.setorDestino || '') ||
            gravidadeTemp !== (record.gravidade || 'Média')
          );

          if (temMudanca) {
            const updated: NcAc2Record = {
              ...record,
              titulo: etapa1Titulo.trim() || record.titulo,
              descricaoDesvio: etapa1Descricao.trim() || record.descricaoDesvio,
              origem: etapa1Origem || record.origem,
              origemEmpresa: novaEmpresa,
              empresaOrigem: novaEmpresa,
              localEspecifico: etapa1Local.trim() || undefined,
              localOcorrido: etapa1Local.trim() || undefined,
              onde: etapa1Local.trim() || record.onde,
              lote: etapa1Lote.trim() || undefined,
              quantidade: etapa1Quantidade ? etapa1Quantidade.trim() || undefined : record.quantidade,
              acaoImediataContencao: contencaoFinal,
        impactoCusto: etapa1ImpactoCusto.trim() || undefined,
              setorEmitente: setorEmitenteTemp.trim() || record.setorEmitente,
              departamento: setorEmitenteTemp.trim() || record.departamento,
              setorDestino: setorDestinoTemp.trim() || record.setorDestino,
              gravidade: gravidadeTemp || record.gravidade,
              atualizadoEm: new Date().toISOString(),
              atualizadoPor: currentUserName
            };
            onSaveRecord(updated, false);
          }
        } catch (_) { }
      }
      onBack();
    };

    // Reabertura formal (Master NC / Admin)
    const handleReabrirNc = () => {
      setIsActionsMenuOpen(false);
      if (!canMasterNc) {
        showMsg('Acesso negado: você não possui permissão para reabrir ocorrências encerradas.', 'erro');
        return;
      }
      const motivo = window.prompt('Informe o motivo formal da reabertura desta NC:');
      if (!motivo || !motivo.trim()) return;

      const nowIso = new Date().toISOString();
      const updatedBase: NcAc2Record = {
        ...record,
        status: 'EM INVESTIGAÇÃO',
        workflowStage: 'analise_causa',
        statusGeral: 'Em Andamento',
        atualizadoEm: nowIso,
        atualizadoPor: currentUserName,
        updatedBy: currentUserName
      };

      const updated = registrarHistoricoAlteracao(
        'Reabertura de NC',
        `Ocorrência ${record.numRegistro} reaberta por ${currentUserName} (Master NC). Motivo: ${motivo.trim()}`,
        updatedBase
      );

      void onSaveRecord(updated, true);
      addNcAc2Log(
        'Reabertura de NC',
        `Ocorrência ${record.numRegistro} foi reaberta formalmente`,
        `Motivo: "${motivo.trim()}". Autorizado por ${currentUserName} (Master NC).`,
        currentUserName,
        record.id
      );
      void logSystemEvent({
        action: 'nc_reaberta',
        category: 'TICKET',
        userId: resolvedUser?.id,
        username: resolvedUser?.email || resolvedUser?.username || currentUserName,
        userName: currentUserName,
        level: resolvedUser?.role,
        details: {
          recordId: record.id,
          numRegistro: record.numRegistro,
          motivo: motivo.trim(),
          acao: 'Reabertura de NC (Master NC)'
        },
        userSnapshot: resolvedUser
      });
      showMsg('Ocorrência reaberta com sucesso.');
    };

    const handleAtivarEdicaoMasterNc = () => {
      setIsActionsMenuOpen(false);
      if (!canMasterNc) {
        showMsg('Acesso negado: você não possui permissão Master NC para editar esta ocorrência.', 'erro');
        return;
      }
      const nextMode = !isMasterEditMode;
      setIsMasterEditMode(nextMode);
      if (nextMode) {
        addNcAc2Log(
          'Edição Master NC',
          `Modo Edição Master NC ativado na ocorrência ${record.numRegistro} (status: ${statusAtual})`,
          `Liberado por ${currentUserName}.`,
          currentUserName,
          record.id
        );
        void logSystemEvent({
          action: 'nc_edicao_master',
          category: 'TICKET',
          userId: resolvedUser?.id,
          username: resolvedUser?.email || resolvedUser?.username || currentUserName,
          userName: currentUserName,
          level: resolvedUser?.role,
          details: {
            recordId: record.id,
            numRegistro: record.numRegistro,
            statusAtual,
            acao: 'Edição Master NC'
          },
          userSnapshot: resolvedUser
        });
        showMsg(`Edição Master ${isOM ? 'da OM' : 'da NC'} liberada em todas as etapas (${statusAtual}).`);
      } else {
        showMsg('Modo Edição Master NC ocultado.');
      }
    };

    const handleEditarTituloMaster = () => {
      setIsActionsMenuOpen(false);
      if (!canMasterNc && !isAdmin) return;
      const novoTitulo = window.prompt('Editar Título da Ocorrência:', record.titulo || '');
      if (novoTitulo !== null && novoTitulo.trim() && novoTitulo.trim() !== record.titulo) {
        const updated: NcAc2Record = {
          ...record,
          titulo: novoTitulo.trim(),
          atualizadoEm: new Date().toISOString(),
          atualizadoPor: currentUserName
        };
        const comHist = registrarHistoricoAlteracao('Título', `Título alterado para "${novoTitulo.trim()}" (${canMasterNc ? 'Master NC' : 'Administrador'})`, updated);
        onSaveRecord(comHist, true);
        addNcAc2Log(
          'Edição de Título (Master NC)',
          `Título da ocorrência ${record.numRegistro} atualizado`,
          `Novo título: "${novoTitulo.trim()}" por ${currentUserName}.`,
          currentUserName,
          record.id
        );
        setEtapa1Titulo(novoTitulo.trim());
        showMsg('Título atualizado com sucesso.');
      }
    };

    return (
      <div className="space-y-6 pb-12 animate-fade-in">
        {/* MENSAGEM FLUTUANTE DE FEEDBACK (FIXED TOAST VISÍVEL EM TODAS AS ETAPAS) */}
        {feedbackMsg && (
          <div
            className={`fixed bottom-6 right-6 z-50 max-w-md p-4 rounded-xl shadow-2xl border flex items-center justify-between gap-3 transition-all animate-bounce-short ${feedbackMsg.tipo === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950 border-emerald-400 dark:border-emerald-700 text-emerald-900 dark:text-emerald-100'
              : 'bg-rose-50 dark:bg-rose-950 border-rose-400 dark:border-rose-700 text-rose-900 dark:text-rose-100'
            }`}
          >
            <div className="flex items-center space-x-3">
              {feedbackMsg.tipo === 'ok' ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
              )}
              <span className="text-sm font-semibold">{feedbackMsg.texto}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedbackMsg(null)}
              className="p-1 hover:opacity-75 cursor-pointer shrink-0"
              aria-label="Fechar mensagem"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* HEADER PRINCIPAL REESTRUTURADO — TÍTULO DESTACADO, BADGES ORGANIZADOS E AÇÕES COMPACTAS */}
        <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm space-y-3">
          {/* Linha Superior: Voltar + Título Proeminente com Respiro + Ações à Direita */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Voltar + Título */}
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <button
                type="button"
                onClick={handleVoltar}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors shrink-0 cursor-pointer"
                title="Voltar para a lista de Registros"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-2 min-w-0">
                <h2
                  className={`text-lg sm:text-xl lg:text-2xl font-black tracking-tight truncate ${isOM
                    ? 'text-emerald-500 dark:text-emerald-400'
                    : 'text-amber-500 dark:text-amber-400'
                    }`}
                  title={record.titulo || record.descricaoDesvio}
                >
                  {record.titulo || record.descricaoDesvio?.slice(0, 80)}
                </h2>
              </div>
            </div>

            {/* Ações no Canto Direito + Indicador Discreto de Autosave */}
            <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
              {/* Indicador sutil de Autosave */}
              {isAutosaving ? (
                <span className="text-[11px] text-amber-500 font-medium flex items-center gap-1">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>Salvando rascunho...</span>
                </span>
              ) : lastAutosavedAt ? (
                <span className="text-[11px] text-slate-400 font-medium flex items-center gap-1" title="Alterações salvas automaticamente">
                  <Check className="w-3 h-3 text-emerald-500" />
                  <span>Salvo às {lastAutosavedAt}</span>
                </span>
              ) : null}

              {/* Botão Agendar Reunião promovido para o cabeçalho */}
              <button
                type="button"
                onClick={() => handleOpenQuickMeeting()}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 transition-colors flex items-center space-x-1.5 cursor-pointer shadow-2xs"
                title="Agendar reunião de alinhamento operacional"
              >
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                <CalendarPlus className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Agendar Reunião</span>
              </button>

              {/* Compartilhar Link */}
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-sky-400/40 bg-sky-500/10 hover:bg-sky-500/20 text-sky-600 dark:text-sky-300 transition-colors flex items-center space-x-1 cursor-pointer shadow-2xs"
                title="Copiar link direto para esta ocorrência"
              >
                {linkCopiado ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Link2 className="w-3.5 h-3.5 text-sky-500" />}
                <span>{linkCopiado ? 'Copiado!' : 'Compartilhar Link'}</span>
              </button>

              {/* Relatório de NC / Relatório de OM */}
              {onOpenDossieModal && (
                <button
                  type="button"
                  onClick={() => onOpenDossieModal(record)}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors flex items-center space-x-1 cursor-pointer"
                  title={isOM ? 'Visualizar Relatório de OM' : 'Visualizar Relatório de NC'}
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{isOM ? 'Relatório de OM' : 'Relatório de NC'}</span>
                </button>
              )}

              {/* Acesso rápido Master NC: Editar / Editando e Reabrir */}
              {canMasterNc && (
                <>
                  <button
                    type="button"
                    onClick={handleAtivarEdicaoMasterNc}
                    title={isMasterEditMode ? 'Modo de edição Master NC ativo' : 'Liberar edição completa desta ocorrência'}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs ${
                      isMasterEditMode
                        ? 'bg-amber-600 hover:bg-amber-700 text-white border-amber-500'
                        : 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-500'
                    }`}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{isMasterEditMode ? 'Editando' : 'Editar'}</span>
                  </button>

                  {statusAtual === 'ENCERRADA' && (
                    <button
                      type="button"
                      onClick={handleReabrirNc}
                      title={`Reabrir ${isOM ? 'Melhoria' : 'NC'} encerrada`}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-amber-800 dark:text-amber-200 transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                      <span>Reabrir {isOM ? 'Melhoria' : 'NC'}</span>
                    </button>
                  )}
                </>
              )}

              {/* Menu de Ações (Editar NC, Editar Título e Reabrir NC para Master NC / Admin) */}
              {(canMasterNc || isAdmin) && (
                <div className="relative" ref={actionsMenuRef}>
                  <button
                    type="button"
                    onClick={() => setIsActionsMenuOpen(prev => !prev)}
                    aria-expanded={isActionsMenuOpen}
                    aria-haspopup="menu"
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs ${
                      isMasterEditMode
                        ? 'bg-amber-600 hover:bg-amber-700 text-white border-amber-500'
                        : 'bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white border-slate-700'
                    }`}
                  >
                    <MoreVertical className="w-3.5 h-3.5" />
                    <span>Ações</span>
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isActionsMenuOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {isActionsMenuOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 mt-1.5 w-60 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl py-1.5 z-50"
                    >
                      {canMasterNc && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={handleAtivarEdicaoMasterNc}
                          className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <span className="flex items-center gap-2">
                            <Edit3 className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            <span>{isMasterEditMode ? `Ocultar Edição ${isOM ? 'OM' : 'NC'}` : `Editar ${isOM ? 'Melhoria' : 'NC'}`}</span>
                          </span>
                          {isMasterEditMode && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300">
                              Ativo
                            </span>
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleEditarTituloMaster}
                        className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                        <span>Editar Título</span>
                      </button>

                      {statusAtual === 'ENCERRADA' && canMasterNc && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={handleReabrirNc}
                          className="w-full px-3.5 py-2 text-left text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/50 border-t border-slate-100 dark:border-slate-800 mt-1 pt-2 flex items-center gap-2 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                          <span>Reabrir {isOM ? 'Melhoria' : 'NC'}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {isMasterEditMode && canMasterNc && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
              <div className="flex items-center gap-2 font-semibold">
                <Edit3 className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>
                  Edição Master {isOM ? 'OM' : 'NC'} ativa ({statusAtual}): todos os campos e etapas estão liberados para edição.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsMasterEditMode(false)}
                className="px-2.5 py-1 rounded-lg bg-amber-600/15 hover:bg-amber-600/25 text-amber-800 dark:text-amber-200 font-bold text-[11px] self-start sm:self-auto cursor-pointer"
              >
                Concluir visualização
              </button>
            </div>
          )}

          {/* Linha Inferior do Cabeçalho: Badges Organizados com Respiro */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
            <span className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded border shrink-0 ${foiReclassificadaParaOM
              ? 'bg-indigo-100 dark:bg-indigo-950/80 text-indigo-800 dark:text-indigo-300 border-indigo-300 dark:border-indigo-700'
              : 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
              }`}>
              {formatNcAc2DisplayId(record.numRegistro, isOM ? 'OM' : record.tipo)}
            </span>

            <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider shrink-0 ${foiReclassificadaParaOM
              ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-300/60 dark:border-indigo-700/60'
              : isOM
                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300/50'
                : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-300/50'
              }`}>
              {isOM ? 'Oportunidade de Melhoria' : 'Não Conformidade'}
            </span>

            {foiReclassificadaParaOM && (
              <span
                className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-400/50 flex items-center gap-1 shrink-0"
                title={`Aberto originalmente como ${formatNcAc2DisplayId(record.numRegistro, 'NC')}`}
              >
                <AlertTriangle className="w-3 h-3" />
                <span>Alterada de {formatNcAc2DisplayId(record.numRegistro, 'NC')}</span>
              </span>
            )}

            <span className={`text-[10px] font-bold px-2 py-0.5 rounded shrink-0 ${statusAtual === 'ENCERRADA' ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-300' :
              statusAtual === 'AGUARDANDO EFICÁCIA' ? 'bg-teal-100 dark:bg-teal-950/80 text-teal-700 dark:text-teal-300 border border-teal-300' :
                statusAtual === 'EM EXECUÇÃO' ? 'bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 border border-indigo-300' :
                  statusAtual === 'EM PLANO DE AÇÃO' || statusAtual === 'PLANO DE AÇÃO' ? 'bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 border border-purple-300' :
                    statusAtual === 'EM INVESTIGAÇÃO' || statusAtual === 'EM ANÁLISE' ? 'bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border border-blue-300' :
                      'bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 border border-amber-300'
              }`}>
              {statusAtual}
            </span>

            <span className={`text-[10px] font-bold px-2 py-0.5 rounded shrink-0 ${nivelAtual === 'CRÍTICA' ? 'bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border border-rose-300' :
              nivelAtual === 'INTERMEDIÁRIA' ? 'bg-sky-100 dark:bg-sky-950/80 text-sky-700 dark:text-sky-300 border border-sky-300' :
                'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300'
              }`}>
              Nível: {nivelAtual}
            </span>

            {(podeEditarAbertura || isAdmin || canMasterNc) && (!isEncerrada || canMasterNc) ? (
              <select
                value={gravidadeTemp}
                onChange={(e) => {
                  const ng = e.target.value as NcAc2Severity;
                  setGravidadeTemp(ng);
                  triggerAutosave();
                }}
                className={`text-[10px] font-bold px-2 py-0.5 rounded shrink-0 border outline-none cursor-pointer ${gravidadeTemp === 'Crítica' ? 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/80 dark:text-rose-300' :
                  gravidadeTemp === 'Alta' ? 'bg-orange-100 text-orange-800 border-orange-300 dark:bg-orange-950/80 dark:text-orange-300' :
                    gravidadeTemp === 'Média' ? 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/80 dark:text-amber-300' :
                      'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/80 dark:text-emerald-300'
                  }`}
                title="Clique para alterar a gravidade"
              >
                <option value="Baixa">Gravidade: Baixa</option>
                <option value="Média">Gravidade: Média</option>
                <option value="Alta">Gravidade: Alta</option>
                <option value="Crítica">Gravidade: Crítica</option>
              </select>
            ) : (
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded shrink-0 ${record.gravidade === 'Crítica' ? 'bg-rose-100 text-rose-800 border border-rose-300 dark:bg-rose-950/80 dark:text-rose-300' :
                record.gravidade === 'Alta' ? 'bg-orange-100 text-orange-800 border border-orange-300 dark:bg-orange-950/80 dark:text-orange-300' :
                  record.gravidade === 'Média' ? 'bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-950/80 dark:text-amber-300' :
                    'bg-emerald-100 text-emerald-800 border border-emerald-300 dark:bg-emerald-950/80 dark:text-emerald-300'
                }`}>
                Gravidade: {record.gravidade}
              </span>
            )}

            {semelhantes.length > 0 && (
              <span
                className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 flex items-center gap-1 shrink-0"
                title={`Critério: similaridade textual, mesmo setor (${record.departamento}) ou equipamento`}
              >
                <AlertTriangle className="w-3 h-3" />
                {isOM ? `Proposta relacionada (${semelhantes.length})` : `Ocorrência semelhante (${semelhantes.length})`}
              </span>
            )}

            {podeAlterarParaOM && (
              <button
                type="button"
                onClick={() => {
                  setMotivoAlterarOm('');
                  setIsAlterarOmModalOpen(true);
                }}
                className="ml-auto h-7 px-3 rounded-lg text-xs font-semibold border border-indigo-500/40 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                title="Alterar ocorrência de Não Conformidade para Oportunidade de Melhoria preservando número e ordem"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                <span>Alterar para OM</span>
              </button>
            )}
          </div>
        </div>

        {foiReclassificadaParaOM && (
          <div className="rounded-xl border border-indigo-500/40 bg-indigo-950/30 dark:bg-indigo-950/50 px-4 py-3 text-xs text-indigo-900 dark:text-indigo-100 flex items-start gap-3 shadow-xs">
            <Info className="w-4 h-4 text-indigo-500 dark:text-indigo-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>Aviso de Alteração:</strong> Este registro foi aberto originalmente como{' '}
              <strong>Não Conformidade ({formatNcAc2DisplayId(record.numRegistro, 'NC')})</strong> e alterado para{' '}
              <strong>Oportunidade de Melhoria ({formatNcAc2DisplayId(record.numRegistro, 'OM')})</strong> por{' '}
              <strong>{record.reclassificadoPor || 'Usuário'}</strong>
              {record.reclassificadoEm ? (
                <> em <strong>{new Date(record.reclassificadoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</strong></>
              ) : null}
              . Motivo: <span className="italic">{record.motivoReclassificacao || 'Não informado'}</span>. A numeração e a ordem sequencial original foram preservadas.
            </p>
          </div>
        )}

        {/* BLOCO OFICIAL DE GOVERNANÇA DO PROCESSO (POSICIONADO NO TOPO, OPACO COM DESTAQUE ÂMBAR/LARANJA) */}
        <div className="rounded-2xl border-2 border-amber-500/70 bg-slate-900 shadow-xl p-4 sm:p-5 text-slate-200 space-y-4">
          {/* Cabeçalho do Bloco de Governança */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold ${isEncerrada
                ? 'bg-emerald-500/20 text-emerald-400'
                : 'bg-amber-500/20 text-amber-400'
                }`}>
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-xs sm:text-sm font-bold text-white uppercase tracking-wider">
                  {isEncerrada ? 'Processo Concluído — Governança e Rastreabilidade SGQ' : 'Governança do Processo — Rastreabilidade e SLA'}
                </h4>
                <p className="text-[11px] text-slate-400">
                  {isRecordInEficaciaStage(record)
                    ? `Verificação da Eficácia (prazo inicial de ${eficaciaDeadlineInfo.prazoDiasInicial} dia(s), desatrelado das 48h úteis)`
                    : `${slaCalc.formattedHorasUteis || '48 horas úteis'} • Expediente: ${slaCalc.formattedJornada || 'Segunda a Sexta, 07:30 às 17:30'}`}
                </p>
              </div>
            </div>

            {/* SLA Badge no topo */}
            <div>
              {isEncerrada ? (
                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${slaCalc.slaStatus === 'CONCLUIDO_NO_PRAZO'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-red-500/20 text-red-300 border border-red-500/40'
                  }`}>
                  <CheckCircle2 className="w-4 h-4" />
                  {slaCalc.slaStatus === 'CONCLUIDO_NO_PRAZO' ? 'CONCLUÍDO NO PRAZO' : 'CONCLUÍDO COM ATRASO'}
                </span>
              ) : isRecordInEficaciaStage(record) ? (
                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${eficaciaDeadlineInfo.isVencido
                  ? 'bg-red-500/20 text-red-300 border border-red-500/40 animate-pulse'
                  : eficaciaDeadlineInfo.isProximo
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse'
                    : 'bg-teal-500/20 text-teal-300 border border-teal-500/40'
                  }`}>
                  <Clock className="w-4 h-4" />
                  {eficaciaDeadlineInfo.isVencido
                    ? `EFICÁCIA VENCIDA HÁ ${Math.abs(eficaciaDeadlineInfo.diasRestantes)} DIA(S)`
                    : `EFICÁCIA: ${eficaciaDeadlineInfo.diasRestantes} DIA(S) RESTANTE(S)`}
                </span>
              ) : (
                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${slaCalc.slaStatus === 'DENTRO_DO_PRAZO'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : slaCalc.slaStatus === 'PROXIMO_DO_VENCIMENTO'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse'
                    : 'bg-red-500/20 text-red-300 border border-red-500/40 animate-pulse'
                  }`}>
                  <Clock className="w-4 h-4" />
                  {slaCalc.slaStatus === 'ATRASADO'
                    ? `EM ATRASO: ${slaCalc.formattedDelay}`
                    : `PRAZO RESTANTE: ${slaCalc.formattedRemaining}`}
                </span>
              )}
            </div>
          </div>

          {/* 5 CARDS COMPACTOS DE GOVERNANÇA */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
            {/* Card 1: Aberto por */}
            <div className="p-3 bg-slate-800/80 rounded-xl border border-slate-700/60 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                  <User className="w-3.5 h-3.5 text-emerald-400" />
                  Aberto por
                </span>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setIsModalEditarAutorOpen(true)}
                    className="p-0.5 text-slate-400 hover:text-emerald-400 transition cursor-pointer"
                    title="Editar autor da ocorrência (Administrador)"
                  >
                    <Edit3 className="w-3 h-3" />
                  </button>
                )}
              </div>
              <div className="font-bold text-white truncate text-xs sm:text-sm">
                {record.opened_by_name || record.emitente || 'Não informado'}
              </div>
              <div className="text-[11px] text-slate-400">
                {formatDateTimeBR(record.opened_at || record.criadoEm)}
              </div>
            </div>

            {/* Card 2: Encaminhado para */}
            <div className="p-3 bg-slate-800/80 rounded-xl border border-slate-700/60 space-y-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Share2 className="w-3.5 h-3.5 text-blue-400" />
                Encaminhado para
              </span>
              <div className="font-bold text-white truncate text-xs sm:text-sm">
                {record.assigned_sector_id || record.setorDestino || record.departamento || 'Não atribuído'}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {record.assigned_user_name || record.responsavelEtapaAtual || 'Aguardando responsável'}
              </div>
            </div>

            {/* Card 3: Prazo de Tratamento e Prazo Limite */}
            <div className="p-3 bg-slate-800/80 rounded-xl border border-slate-700/60 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-purple-400" />
                  Prazo de Tratamento
                </span>
                {(isAdmin || canMasterNc) && !isBloqueadaPorEncerramento && (
                  <button
                    type="button"
                    onClick={() => setIsModalEditarSlaOpen(true)}
                    className="p-0.5 text-slate-400 hover:text-purple-400 transition cursor-pointer"
                    title="Configurar SLA deste registro (Administrador)"
                  >
                    <Settings className="w-3 h-3" />
                  </button>
                )}
              </div>
              <div className="font-bold text-white truncate text-xs sm:text-sm">
                {slaCalc.formattedHorasUteis || '48 horas úteis'}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                Limite: <span className="text-slate-200 font-medium">{slaCalc.deadline ? formatDateTimeBR(slaCalc.deadline).replace(' ', ' às ') : '48h úteis'}</span>
              </div>
            </div>

            {/* Card 4: Relógio de SLA */}
            <div className="p-3 bg-slate-800/80 rounded-xl border border-slate-700/60 space-y-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Clock className={`w-3.5 h-3.5 ${slaCalc.slaColor === 'verde'
                  ? 'text-emerald-400'
                  : slaCalc.slaColor === 'laranja'
                    ? 'text-amber-400'
                    : 'text-rose-400'
                  }`} />
                Relógio de SLA (Úteis)
              </span>
              <div className={`font-bold truncate text-xs sm:text-sm ${slaCalc.slaColor === 'verde'
                ? 'text-emerald-400'
                : slaCalc.slaColor === 'laranja'
                  ? 'text-amber-400'
                  : 'text-rose-400'
                }`}>
                {isEncerrada
                  ? (slaCalc.slaStatus === 'CONCLUIDO_NO_PRAZO' ? 'CONCLUÍDO NO PRAZO' : 'CONCLUÍDO COM ATRASO')
                  : (slaCalc.isAtrasado ? `ATRASADO: ${slaCalc.formattedDelay}` : `${slaCalc.formattedRemaining}`)}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {isEncerrada
                  ? `Total utilizado: ${slaCalc.formattedTotalBusinessTime}`
                  : (slaCalc.isAtrasado ? `Esgotado há ${slaCalc.formattedDelay}` : `Decorrido: ${slaCalc.formattedBusinessTimeElapsed}`)}
              </div>
            </div>

            {/* Card 5: Status do Processo */}
            <div className="p-3 bg-slate-800/80 rounded-xl border border-slate-700/60 space-y-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                {isEncerrada ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <Layers className="w-3.5 h-3.5 text-amber-400" />}
                Status do Processo
              </span>
              {isEncerrada ? (
                <>
                  <div className="font-bold text-emerald-400 flex items-center gap-1 text-xs sm:text-sm">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>CONCLUÍDO</span>
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {formatDateTimeBR(record.closed_at || record.dataEncerramento)} • {record.closed_by_name || record.atualizadoPor || 'SGQ'}
                  </div>
                </>
              ) : (
                <>
                  <div className="font-bold text-amber-400 truncate text-xs sm:text-sm">
                    {determinacaoEtapa.etapa}. {determinacaoEtapa.labelEtapa}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {determinacaoEtapa.passo}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* BLOCO DE REUNIÕES VINCULADAS (EXIBIÇÃO COMPACTA QUANDO HOUVER) */}
        {reunioesDaOcorrencia.length > 0 && (
          <div className="p-4 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  Reuniões Vinculadas ({reunioesDaOcorrencia.length})
                </h3>
              </div>
              {onNavigateToReunioes && (
                <button
                  type="button"
                  onClick={() => onNavigateToReunioes(record.id)}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
                >
                  <span>Ver todas</span>
                  <ExternalLink size={11} />
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-1">
              {reunioesDaOcorrencia.map(m => (
                <div
                  key={m.id}
                  className="p-2.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700/60 space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 dark:text-white truncate">{m.titulo}</span>
                    <span className={`px-1.5 py-0.2 rounded-full text-[9px] font-black uppercase ${m.status === 'Realizada' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                      {m.status}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {m.data.split('-').reverse().join('/')} às {m.horario} • {m.local}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* NOTA EXPLICATIVA DE CLASSIFICAÇÃO E SEMELHANÇA */}
        {semelhantes.length > 0 && record.gravidade === 'Baixa' && nivelAtual !== 'SIMPLES' && (
          <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 rounded-xl text-xs flex items-start gap-2.5 text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold block">{isOM ? 'Identificação de Proposta Semelhante:' : 'Critério de Identificação de Semelhança (SGQ):'}</span>
              <span>
                {isOM
                  ? `Esta proposta foi registrada com prioridade Baixa, porém o sistema identificou ${semelhantes.length} proposta(s) anterior(es) semelhante(s) no mesmo setor ou equipamento. Para assegurar acompanhamento adequado, o fluxo foi estruturado no nível Intermediário.`
                  : `Esta ocorrência foi registrada com Gravidade Baixa, porém o sistema identificou ${semelhantes.length} ocorrência(s) anterior(es) semelhante(s) no mesmo setor ou equipamento (critério: similaridade textual e setor/equipamento). De acordo com as diretrizes do SGQ, a repetição eleva o tratamento para o nível Intermediário, exigindo plano corretivo e validação de eficácia.`}
              </span>
            </div>
          </div>
        )}

        {/* BANNER DE BLOQUEIO E ADITIVO FORMAL EM OCORRÊNCIA ENCERRADA */}
        {statusAtual === 'ENCERRADA' && (
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div className="flex-1 text-xs">
                <div className="flex items-center gap-2">
                  <strong className="font-bold text-sm block">Ocorrência Encerrada — Modo de Consulta Protegido</strong>
                  <span className="text-[10px] bg-emerald-600 text-white px-2 py-0.5 rounded font-bold uppercase">SGQ Homologado</span>
                </div>
                <p className="mt-0.5 text-slate-600 dark:text-slate-300">
                  Esta ocorrência foi concluída e homologada pelo SGQ. Todos os dados estão protegidos contra edições diretas.
                  Para anexar novas observações ou retificações formais sem comprometer a rastreabilidade original, utilize a emissão de Aditivo Formal de Retificação.
                </p>
              </div>
            </div>
            {jaPossuiAditivo ? (
              <button
                type="button"
                disabled
                className="px-4 py-2.5 rounded-xl text-xs font-bold bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 border border-slate-300 dark:border-slate-700 shadow-none shrink-0 flex items-center gap-1.5 cursor-not-allowed self-end sm:self-auto"
                title="Aditivo formal já emitido e homologado para esta ocorrência"
              >
                <Check size={15} className="text-emerald-500" />
                <span>✓ Aditivo Já Emitido</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setIsRetificacaoModalOpen(true)}
                className="px-4 py-2.5 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-sm transition-all shrink-0 flex items-center gap-1.5 cursor-pointer self-end sm:self-auto"
                title="Emitir Aditivo Formal de Retificação com rastreabilidade e auditoria SGQ"
              >
                <FileSignature size={15} />
                <span>Emitir Aditivo</span>
              </button>
            )}
          </div>
        )}

        {/* RÉGUA VISUAL DAS 6 ETAPAS OFICIAIS (ITEM 18: PROGRESSO REAL E SEM ANIMAÇÕES INSTÁVEIS) */}
        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs text-slate-500 gap-2">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Progresso do Fluxo:</span>
              <span className="font-bold text-emerald-700 dark:text-emerald-400">
                {etapasCalculadas.concluidasCount} de 6 etapas concluídas ({etapasCalculadas.percentual}%)
              </span>
            </div>
            <span className="text-[11px] bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-md font-medium text-slate-600 dark:text-slate-400">
              Etapa Operacional Ativa: <strong className="text-emerald-700 dark:text-emerald-400">{determinacaoEtapa.etapa}. {determinacaoEtapa.labelEtapa}</strong>
            </span>
          </div>

          {/* Barra estática de progresso (Item 18) */}
        <div className="w-full bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
          <div
            className="bg-emerald-600 h-full rounded-full transition-all duration-300"
            style={{ width: `${etapasCalculadas.percentual}%` }}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 w-full">
          {[
            {
              num: 1,
              label: isOM ? '1. Identificação' : '1. Abertura',
              tooltip: isOM ? 'Etapa 1: Identificação da Oportunidade de Melhoria' : 'Etapa 1: Abertura e Contenção Imediata da Ocorrência',
              Icon: FileText,
              statusEtapa: etapasCalculadas.e1 ? 'concluida' : 'pendente'
            },
            {
              num: 2,
              label: '2. Tratamento',
              tooltip: 'Etapa 2: Tratamento, Atribuição e Prazos Operacionais',
              Icon: ArrowRightLeft,
              statusEtapa: etapasCalculadas.e2 ? 'concluida' : (determinacaoEtapa.etapa === 2 ? 'em_andamento' : 'pendente')
            },
            {
              num: 3,
              label: isOM ? '3. Análise' : '3. Investigação',
              tooltip: isOM ? 'Etapa 3: Análise de Causas e Oportunidades' : 'Etapa 3: Investigação de Causa Raiz (Ishikawa e 5 Porquês)',
              Icon: Search,
              statusEtapa: etapasCalculadas.e3 ? 'concluida' : (determinacaoEtapa.etapa === 3 ? 'em_andamento' : 'pendente')
            },
            {
              num: 4,
              label: '4. Plano e Execução',
              tooltip: 'Etapa 4: Plano de Ação 5W2H e Acompanhamento da Execução',
              Icon: Target,
              statusEtapa: etapasCalculadas.e4 ? 'concluida' : (determinacaoEtapa.etapa === 4 ? 'em_andamento' : 'pendente')
            },
            {
              num: 5,
              label: '5. Eficácia',
              tooltip: 'Etapa 5: Verificação de Eficácia e Ausência de Reincidência',
              Icon: ShieldCheck,
              statusEtapa: etapasCalculadas.e5 ? 'concluida' : (determinacaoEtapa.etapa === 5 ? 'em_andamento' : 'pendente')
            },
            {
              num: 6,
              label: isOM ? '6. Conclusão' : '6. Encerramento',
              tooltip: isOM ? 'Etapa 6: Conclusão da Oportunidade de Melhoria' : 'Etapa 6: Encerramento Oficial e Parecer Final da Qualidade',
              Icon: CheckCircle2,
              statusEtapa: etapasCalculadas.e6 ? 'concluida' : (determinacaoEtapa.etapa === 6 ? 'em_andamento' : 'pendente')
            }
          ].map((et) => {
            const isEmVisualizacao = etapaVisualizacao === et.num;
            const isOperacionalAtual = determinacaoEtapa.etapa === et.num;

            // Determinação de estilo visual coerente (Etapa Concluída = Verde; Etapa Atual = Âmbar; Etapa Pendente/Disponível = Neutro/Slate)
            let cardClass = '';
            if (et.statusEtapa === 'concluida') {
              cardClass = isEmVisualizacao
                ? 'bg-emerald-600 text-white border-emerald-500 shadow-sm ring-2 ring-emerald-400/60'
                : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60';
            } else if (isOperacionalAtual || et.statusEtapa === 'em_andamento') {
              cardClass = isEmVisualizacao
                ? 'bg-amber-600 text-white border-amber-500 shadow-sm ring-2 ring-amber-400/60'
                : 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/60';
            } else {
              cardClass = isEmVisualizacao
                ? 'bg-slate-700 text-white border-slate-600 shadow-sm ring-2 ring-slate-400/60'
                : 'bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700';
            }

            return (
              <button
                key={et.num}
                type="button"
                onClick={() => setEtapaVisualizacao(et.num)}
                title={et.tooltip}
                className={`h-[58px] p-2 rounded-xl text-left flex flex-col justify-between border select-none overflow-hidden transition-all cursor-pointer ${cardClass}`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <et.Icon className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-bold truncate">{et.label}</span>
                </div>
                <div className="flex items-center justify-between text-[10px] min-w-0 font-medium">
                  <span className="truncate flex items-center gap-1">
                    {et.statusEtapa === 'concluida' ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400 dark:text-emerald-300 shrink-0" />
                        <span>Concluída</span>
                      </>
                    ) : (isOperacionalAtual || et.statusEtapa === 'em_andamento') ? (
                      <>
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                        <span>Atual</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>Disponível</span>
                      </>
                    )}
                  </span>
                  {isEmVisualizacao && (
                    <span className="text-[9px] px-1 py-0.2 rounded font-black uppercase shrink-0 bg-white/20 text-white">
                      Em tela
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* =========================================================================
          ETAPA 1 — OCORRÊNCIA E CONTENÇÃO
         ========================================================================= */}
        {etapaVisualizacao === 1 && (
          <div className="bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4 gap-2">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <FileText className="w-5 h-5 text-emerald-600" />
                  {isOM ? 'ETAPA 1 — IDENTIFICAÇÃO E PROPOSTA' : 'ETAPA 1 — OCORRÊNCIA E CONTENÇÃO'}
                </h3>
                <p className="text-xs sm:text-sm text-slate-500">
                  {isOM
                    ? 'Qual é a oportunidade identificada? Registre ou atualize os fatos essenciais e a proposta inicial.'
                    : 'O que aconteceu? Registre ou atualize os fatos essenciais e a contenção imediata.'}
                </p>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold shrink-0">
                <Clock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Prazo de Tratamento: <strong className="text-emerald-700 dark:text-emerald-400">48 horas úteis</strong></span>
              </div>
            </div>

            {/* Feedback Visual de Edição / Bloqueio na Abertura */}
            {isBloqueadaPorEncerramento ? (
              <div className="p-3.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 font-medium">
                <Lock className="w-4 h-4 text-slate-500 shrink-0" />
                <span>NC encerrada: alterações bloqueadas. Todos os registros estão em modo somente leitura.</span>
              </div>
            ) : !podeEditarAbertura ? (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-center gap-2.5 text-xs text-amber-800 dark:text-amber-200 font-medium">
                <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>Modo visualização: apenas o criador/responsável pela abertura pode editar os dados iniciais.</span>
              </div>
            ) : null}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              {/* Título da Ocorrência */}
              <div className="space-y-1.5">
                <label className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                  Título da Ocorrência {podeEditarAbertura && <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-normal lowercase">(editável)</span>}
                </label>
                {podeEditarAbertura ? (
                  <input
                    type="text"
                    value={etapa1Titulo}
                    onChange={(e) => setEtapa1Titulo(e.target.value)}
                    onBlur={handleCommitDraft}
                    placeholder="Título descritivo da ocorrência..."
                    className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                ) : (
                  <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold text-slate-800 dark:text-slate-200">
                    {record.titulo || '-'}
                  </div>
                )}
              </div>

              {/* Origem */}
              <div className="space-y-1.5">
                <label className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                  Origem {podeEditarAbertura && <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-normal lowercase">(editável)</span>}
                </label>
                {podeEditarAbertura ? (
                  <div className="space-y-2">
                    <select
                      value={etapa1Origem}
                      onChange={(e) => {
                        setEtapa1Origem(e.target.value);
                        triggerAutosave();
                      }}
                      className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold focus:ring-2 focus:ring-emerald-500 outline-none"
                    >
                      {etapa1OrigensLista.map(o => (
                        <option key={o} value={o}>{o}</option>
                      ))}
                    </select>
                    {(etapa1Origem.includes('Empresa') || etapa1Origem.includes('Parceiro') || etapa1Origem.includes('Fornecedor') || etapa1Origem.includes('Cliente')) && (
                      <input
                        type="text"
                        value={etapa1OrigemEmpresa}
                        onChange={(e) => setEtapa1OrigemEmpresa(e.target.value)}
                        onBlur={handleCommitDraft}
                        placeholder="Nome da Empresa / Parceiro / Cliente..."
                        className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-emerald-500 outline-none"
                      />
                    )}
                  </div>
                ) : (
                  <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold text-slate-800 dark:text-slate-200">
                    {record.origem} {record.origemEmpresa || record.empresaOrigem ? `(${record.origemEmpresa || record.empresaOrigem})` : ''}
                  </div>
                )}
              </div>

              {/* Descrição Detalhada do Desvio */}
              <div className="space-y-1.5 md:col-span-2">
                <label className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                  Descrição Detalhada do Desvio {podeEditarAbertura && <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-normal lowercase">(editável pelo Administrador e Emitente)</span>}
                </label>
                {podeEditarAbertura ? (
                  <textarea
                    rows={4}
                    value={etapa1Descricao}
                    onChange={(e) => setEtapa1Descricao(e.target.value)}
                    onBlur={handleCommitDraft}
                    placeholder="Descreva detalhadamente o desvio observado..."
                    className="w-full p-3.5 bg-white dark:bg-slate-800 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-medium leading-relaxed focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                ) : (
                  <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-medium leading-relaxed whitespace-pre-wrap">
                    {record.descricaoDesvio}
                  </div>
                )}
              </div>

              {/* Local Específico */}
              <div className="space-y-1.5">
                <label className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                  Local Específico {podeEditarAbertura && <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-normal lowercase">(editável)</span>}
                </label>
                {podeEditarAbertura ? (
                  <select
                    value={etapa1Local}
                    onChange={(e) => {
                      setEtapa1Local(e.target.value);
                      triggerAutosave();
                    }}
                    className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold focus:ring-2 focus:ring-emerald-500 outline-none"
                  >
                    <option value="">Selecione o local específico...</option>
                    {etapa1LocaisLista.map(loc => (
                      <option key={loc} value={loc}>{loc}</option>
                    ))}
                  </select>
                ) : (
                  <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold text-slate-800 dark:text-slate-200">
                    {record.localEspecifico || '-'}
                  </div>
                )}
              </div>

              {/* Lote e Quantidade Afetada */}
              <div className="space-y-1.5">
                <label className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                  Lote e Quantidade Afetada {podeEditarAbertura && <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-normal lowercase">(editável)</span>}
                </label>
                {podeEditarAbertura ? (
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={etapa1Lote}
                      onChange={(e) => setEtapa1Lote(e.target.value)}
                      onBlur={handleCommitDraft}
                      placeholder="Lote (Ex: 4328930143)"
                      className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold focus:ring-2 focus:ring-emerald-500 outline-none"
                    />
                    <input
                      type="text"
                      value={etapa1Quantidade}
                      onChange={(e) => setEtapa1Quantidade(e.target.value)}
                      onBlur={handleCommitDraft}
                      placeholder="Qtd (Ex: 50 sacas)"
                      className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold focus:ring-2 focus:ring-emerald-500 outline-none"
                    />
                  </div>
                ) : (
                  <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold text-slate-800 dark:text-slate-200">
                    {record.lote ? `Lote: ${record.lote}` : 'Sem lote'} | {record.quantidade ? `Qtd: ${record.quantidade}` : 'Sem quantidade'}
                  </div>
                )}
              </div>

              {record.envolveMaquina && (
                <div className="space-y-1.5 md:col-span-2 p-3.5 bg-sky-50 dark:bg-sky-950/40 rounded-xl border border-sky-200 dark:border-sky-800 text-sky-900 dark:text-sky-300">
                  <span className="text-xs font-black uppercase tracking-wider flex items-center gap-1.5">
                    <Wrench className="w-4 h-4 text-sky-600 dark:text-sky-400" /> Equipamento Vinculado:
                  </span>
                  <div className="font-semibold">{record.equipamentoNome || record.equipamentoTag || 'Equipamento em manutenção'}</div>
                </div>
              )}
            </div>

            {/* CONTENÇÃO IMEDIATA */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-500" />
                Ação Imediata / Disposição de Contenção *
              </h4>
              <textarea
                value={etapa1Contencao}
                onChange={(e) => setEtapa1Contencao(e.target.value)}
                onBlur={handleCommitDraft}
                id="contencao_input"
                rows={3}
                placeholder="O que foi feito imediatamente para conter o problema e proteger o cliente / lote / processo?"
                className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-emerald-500 outline-none resize-y"
              />

              {/* Impacto / Custo Potencial (NC) ou Investimento e Payback (OM) */}
              <div className="space-y-1.5 pt-1">
                <label className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                    {isOM ? 'Investimento Estimado / Retorno e Payback Previsto' : 'Impacto Financeiro / Custo Potencial'}
                    {podeEditarAbertura && <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-normal lowercase">(editável)</span>}
                  </span>
                  <span className="text-[10px] text-slate-400 font-normal lowercase">(opcional)</span>
                </label>
                {podeEditarAbertura ? (
                  <textarea
                    value={etapa1ImpactoCusto}
                    onChange={(e) => setEtapa1ImpactoCusto(e.target.value)}
                    onBlur={handleCommitDraft}
                    rows={2}
                    placeholder={isOM
                      ? 'Ex: Investimento de R$ 5.000 em melhoria de sensores; Payback estimado em 2 meses (economia de R$ 2.500/mês).'
                      : 'Ex: R$ 2.500 (perda de insumos, retrabalho na linha, frete extra ou custo operacional).'}
                    className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-emerald-500 outline-none resize-y"
                  />
                ) : (
                  <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold text-slate-800 dark:text-slate-200 text-sm">
                    {record.impactoCusto || (isOM ? 'Investimento / Payback não informado' : 'Impacto financeiro / custo não informado')}
                  </div>
                )}
              </div>

              {/* Evidências Fotográficas da Ocorrência (Etapa de Abertura) */}
              {(() => {
                const fotosAbertura = (record.evidencias || []).filter(
                  e => !e.etapa || e.etapa === 'abertura' || (!e.acaoId && e.etapa !== 'validacao_eficacia' && e.etapa !== 'analise_causa')
                );
                return (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h5 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-2">
                        <Camera className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        Evidências Fotográficas da Abertura ({fotosAbertura.length})
                      </h5>
                      {fotosAbertura.length > 0 && (
                        <span className="text-[10px] text-slate-400 italic">Clique na miniatura para ampliar</span>
                      )}
                    </div>

                    {fotosAbertura.length > 0 ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                        {fotosAbertura.map((foto, idx) => {
                          const isPdf = isPdfEvidencia(foto);
                          const thumb = isPdf ? undefined : obterNcAc2ThumbSrc(foto);
                          return (
                            <div
                              key={foto.id || idx}
                              onClick={(e) => (isPdf ? handleOpenArquivo(foto, e) : setFotoZoom(foto))}
                              className="group relative cursor-pointer rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:border-emerald-500 transition-all shadow-xs hover:shadow-md flex flex-col"
                              title={foto.descricao || foto.nomeArquivo || (isPdf ? 'Documento PDF' : 'Foto da evidência')}
                            >
                              <div className={`aspect-[4/3] w-full overflow-hidden flex items-center justify-center relative ${isPdf ? 'bg-red-50 dark:bg-red-950/30' : 'bg-slate-950'}`}>
                                {isPdf ? (
                                  <div className="flex flex-col items-center justify-center text-red-600 dark:text-red-400 p-2 text-center">
                                    <FileText className="w-8 h-8 mb-1" />
                                    <span className="text-[10px] font-black uppercase tracking-wider">PDF</span>
                                  </div>
                                ) : thumb ? (
                                  <img
                                    src={thumb}
                                    alt={foto.descricao || foto.nomeArquivo || 'Evidência'}
                                    className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-200"
                                    loading="lazy"
                                  />
                                ) : (
                                  <div className="flex flex-col items-center justify-center text-slate-500 text-[10px] p-2 text-center">
                                    <Camera className="w-6 h-6 mb-1 opacity-60" />
                                    <span>Imagem na nuvem</span>
                                  </div>
                                )}
                                <div className="absolute inset-0 bg-slate-950/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                                  {isPdf ? <ExternalLink className="w-4 h-4 drop-shadow" /> : <Eye className="w-4 h-4 drop-shadow" />}
                                </div>
                              </div>
                              <div className="p-2 space-y-1 text-xs">
                                <p className="font-semibold text-slate-800 dark:text-slate-200 text-[11px] truncate" title={foto.nomeArquivo}>
                                  {foto.nomeArquivo || (isPdf ? `Documento ${idx + 1}.pdf` : `Evidência ${idx + 1}`)}
                                </p>
                                {foto.descricao && (
                                  <p className="text-slate-500 dark:text-slate-400 text-[10px] line-clamp-1" title={foto.descricao}>
                                    {foto.descricao}
                                  </p>
                                )}
                                <div className="flex items-center justify-between text-[9px] text-slate-400 font-mono pt-1 border-t border-slate-100 dark:border-slate-800 gap-1">
                                  <span className="truncate max-w-[70px]">{foto.autor || record.emitente || 'Colaborador'}</span>
                                  <div className="flex items-center gap-1 shrink-0">
                                    {isPdf && (
                                      <button
                                        type="button"
                                        onClick={(e) => handleDownloadArquivo(foto, e)}
                                        className="p-1 rounded text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40 cursor-pointer"
                                        title="Baixar PDF"
                                      >
                                        <Download className="w-3 h-3" />
                                      </button>
                                    )}
                                    {podeEditarAbertura && !isBloqueadaPorEncerramento && (
                                      <button
                                        type="button"
                                        onClick={(e) => handleRemoverEvidenciaAbertura(foto, e)}
                                        className="p-1 rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                                        title="Remover anexo"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 flex items-center gap-2">
                        <Camera className="w-4 h-4 text-slate-400" />
                        <span>Nenhuma foto anexada durante a abertura desta ocorrência.</span>
                      </div>
                    )}

                    {record.evidenciasAnexo && (
                      <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex items-center gap-2 text-xs">
                        <Link2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        <span className="font-semibold text-slate-700 dark:text-slate-300">Link complementar:</span>
                        {isValidEvidenceUrl(record.evidenciasAnexo) ? (
                          <a
                            href={formatEvidenceUrl(record.evidenciasAnexo)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-emerald-600 dark:text-emerald-400 hover:underline truncate"
                          >
                            {record.evidenciasAnexo}
                          </a>
                        ) : (
                          <span className="text-slate-500 truncate">{record.evidenciasAnexo}</span>
                        )}
                      </div>
                    )}

                    {/* Seção de Adição de Novas Fotos / Evidências na Abertura (Pós-abertura) */}
                    {!isBloqueadaPorEncerramento && (
                      <div className="pt-3.5 border-t border-slate-200 dark:border-slate-800 space-y-3">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                            <Camera className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                            <span>Adicionar Novas Fotos e Evidências (Imagens ou PDF)</span>
                            {fotosAberturaArquivos.length > 0 && (
                              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                                ({fotosAberturaArquivos.length}/5 selecionadas)
                              </span>
                            )}
                          </label>
                        </div>

                        {/* Inputs de arquivo ocultos */}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/jpg,application/pdf,.pdf"
                          multiple
                          ref={fileInputAberturaRef}
                          onChange={(e) => handleAdicionarFotosLocais(e, 'abertura')}
                          className="hidden"
                        />
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          ref={cameraInputAberturaRef}
                          onChange={(e) => handleAdicionarFotosLocais(e, 'abertura')}
                          className="hidden"
                        />

                        {/* Três botões principais em grid responsivo */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={() => cameraInputAberturaRef.current?.click()}
                            disabled={fotosAberturaArquivos.length >= 5 || enviandoFotosAbertura}
                            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm transition cursor-pointer disabled:opacity-50 active:scale-98"
                          >
                            <Camera size={15} />
                            <span>TIRAR FOTO (CÂMERA)</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => fileInputAberturaRef.current?.click()}
                            disabled={fotosAberturaArquivos.length >= 5 || enviandoFotosAbertura}
                            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-500 hover:text-emerald-600 dark:hover:text-emerald-400 transition cursor-pointer disabled:opacity-50 active:scale-98"
                          >
                            <ImageIcon size={15} className="text-emerald-600" />
                            <span>ADICIONAR DA GALERIA</span>
                          </button>

                          <button
                            type="button"
                            onClick={handleColarFotosAberturaClick}
                            disabled={fotosAberturaArquivos.length >= 5 || enviandoFotosAbertura}
                            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition cursor-pointer disabled:opacity-50 active:scale-98 shadow-sm"
                            title="Colar imagem copiada da área de transferência (Ctrl+V)"
                          >
                            <ClipboardPaste size={15} className="text-emerald-600 dark:text-emerald-400" />
                            <span>COLAR IMAGEM (CTRL+V)</span>
                          </button>
                        </div>

                        {/* Área Interativa para Colar (Ctrl+V ou Botão Direito) e Arrastar */}
                        <div
                          ref={dropZoneAberturaRef}
                          contentEditable={fotosAberturaArquivos.length < 5 && !enviandoFotosAbertura}
                          suppressContentEditableWarning
                          onPaste={(e) => handleColarFotosTratamento(e, 'abertura')}
                          onDrop={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setIsDraggingOverAbertura(false);
                            if (e.dataTransfer?.files) {
                              handleAdicionarArquivosFotosLocais(Array.from(e.dataTransfer.files), 'abertura');
                            }
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            if (fotosAberturaArquivos.length < 5) {
                              setIsDraggingOverAbertura(true);
                            }
                          }}
                          onDragLeave={() => setIsDraggingOverAbertura(false)}
                          onClick={() => dropZoneAberturaRef.current?.focus()}
                          tabIndex={0}
                          className={`relative p-3 rounded-xl border-2 border-dashed transition-all cursor-pointer outline-none select-none ${isDraggingOverAbertura
                            ? 'border-emerald-500 bg-emerald-500/10 scale-[1.01]'
                            : 'border-slate-300 dark:border-slate-700 hover:border-emerald-500/70 bg-white/70 dark:bg-slate-900/60'
                            } ${fotosAberturaArquivos.length >= 5 ? 'opacity-50 cursor-not-allowed' : ''}`}
                          title="Clique aqui e pressione Ctrl + V ou clique com botão direito e escolha Colar para adicionar imagem copiada"
                        >
                          <div className="flex flex-col sm:flex-row items-center justify-center gap-2 text-center sm:text-left pointer-events-none">
                            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                              <ClipboardPaste size={18} />
                            </div>
                            <div>
                              <div className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center sm:justify-start gap-1.5 flex-wrap">
                                <span>Cole qualquer imagem copiada aqui</span>
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-mono">
                                  Ctrl + V
                                </span>
                                <span className="text-slate-400 dark:text-slate-500 font-normal">ou</span>
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                  Botão direito → Colar
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                                Copie capturas de tela (Print Screen), WhatsApp ou navegadores e cole diretamente nesta área.
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Feedback temporário de colagem */}
                        {pasteFeedbackAberturaMsg && (
                          <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2 animate-fadeIn">
                            <Sparkles size={14} className="shrink-0 text-emerald-600" />
                            <span>{pasteFeedbackAberturaMsg}</span>
                          </div>
                        )}

                        {/* Prévia das Novas Fotos Selecionadas */}
                        {fotosAberturaArquivos.length > 0 && (
                          <div className="space-y-2 pt-1">
                            <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                              <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                              <span>Novas fotos prontas para anexar ({fotosAberturaArquivos.length}):</span>
                            </div>
                            {fotosAberturaArquivos.map((foto, idx) => {
                              const isPdf = foto.file.type === 'application/pdf' || foto.file.name.toLowerCase().endsWith('.pdf');
                              return (
                              <div
                                key={idx}
                                className="flex items-center gap-3 p-2 rounded-xl bg-emerald-50/40 dark:bg-slate-800/80 border border-emerald-200 dark:border-emerald-800/50"
                              >
                                {isPdf ? (
                                  <div className="w-14 h-14 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/60 flex flex-col items-center justify-center text-red-600 dark:text-red-400 shrink-0">
                                    <FileText size={20} />
                                    <span className="text-[8px] font-black uppercase tracking-wider">PDF</span>
                                  </div>
                                ) : (
                                  <img
                                    src={foto.previewUrl}
                                    alt={`Prévia nova ${idx + 1}`}
                                    className="w-14 h-14 object-cover rounded-lg border border-emerald-200 dark:border-slate-700 shrink-0"
                                  />
                                )}
                                <div className="flex-1 min-w-0 space-y-1">
                                  <div className="flex items-center justify-between text-[11px]">
                                    <span className="font-bold text-slate-700 dark:text-slate-200 truncate" title={foto.file.name}>
                                      {foto.file.name}
                                    </span>
                                    <span className="text-[10px] text-slate-400 font-mono shrink-0 ml-2">
                                      {(foto.file.size / 1024).toFixed(0)} KB
                                    </span>
                                  </div>
                                  <input
                                    type="text"
                                    placeholder="Descrição opcional desta foto..."
                                    value={foto.descricao}
                                    onChange={(e) => handleAtualizarDescricaoFotoLocal(idx, e.target.value, 'abertura')}
                                    disabled={enviandoFotosAbertura}
                                    className="w-full px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-1 focus:ring-emerald-500 outline-none text-slate-900 dark:text-white"
                                  />
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleRemoverFotoLocal(idx, 'abertura')}
                                  disabled={enviandoFotosAbertura}
                                  title="Remover este anexo antes de salvar"
                                  className="p-2 text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition cursor-pointer"
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>
                              );
                            })}
                          </div>
                        )}

                        {/* Banner de Envio */}
                        {enviandoFotosAbertura && (
                          <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-700 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                            <Loader2 className="w-4 h-4 text-emerald-600 animate-spin shrink-0" />
                            <span className="font-semibold">{progressoFotoAbertura || 'Enviando fotos complementares...'}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <UserCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>Aberto por:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{record.emitente || 'Colaborador'}</span>
                  {record.dataAbertura && (
                    <span className="text-[11px] font-mono text-slate-400 font-medium">
                      em {formatLocalDateBr(record.dataAbertura)}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={statusAtual === 'ENCERRADA' || (!podeEditarAbertura && fotosAberturaArquivos.length === 0) || enviandoFotosAbertura}
                    onClick={() => {
                      if (!podeEditarAbertura && fotosAberturaArquivos.length === 0) {
                        showMsg('Edição permitida somente ao emitente ou administrador.', 'erro');
                        return;
                      }
                      handleSalvarContencao();
                    }}
                    className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {enviandoFotosAbertura ? (
                      <Loader2 className="w-4 h-4 text-emerald-600 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4 text-emerald-600" />
                    )}
                    <span>{enviandoFotosAbertura ? 'Enviando fotos...' : 'Salvar progresso'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={statusAtual === 'ENCERRADA' || enviandoFotosAbertura}
                    onClick={async () => {
                      await handleSalvarContencao();
                      limparRascunhoAberturaSeDestaNc();
                      setEtapaVisualizacao(2);
                    }}
                    className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white shadow-sm flex items-center space-x-1.5 cursor-pointer"
                  >
                    {enviandoFotosAbertura ? (
                      <Loader2 className="w-4 h-4 text-white animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    <span>{enviandoFotosAbertura ? 'Enviando fotos...' : 'Salvar Contenção e Avançar'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* =========================================================================
          ETAPA 2 — TRATAMENTO E ATRIBUIÇÃO (DIRECIONAMENTO DIRETO SEM BUROCRACIA)
         ========================================================================= */}
        {etapaVisualizacao === 2 && (
          <div className="bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <ArrowRightLeft className="w-5 h-5 text-emerald-600" />
                  ETAPA 2 — TRATAMENTO E ATRIBUIÇÃO
                </h3>
                <p className="text-xs sm:text-sm text-slate-500">
                  Direcione o tratamento para a área correta. A liderança do setor pode assumir ou distribuir a condução.
                </p>
              </div>
              <button
                type="button"
                disabled={statusAtual === 'ENCERRADA'}
                onClick={handleAtribuirAMim}
                title="Atribui você como responsável pela condução deste tratamento."
                className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white shadow-sm flex items-center space-x-1.5 self-start sm:self-auto cursor-pointer shrink-0 transition"
              >
                <UserCheck className="w-4 h-4" />
                <span>Atribuir a Mim</span>
              </button>
            </div>
            {/* Feedback Visual de Edição / Bloqueio no Tratamento */}
            {isBloqueadaPorEncerramento ? (
              <div className="p-3.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 font-medium">
                <Lock className="w-4 h-4 text-slate-500 shrink-0" />
                <span>NC encerrada: alterações bloqueadas. Todos os registros estão em modo somente leitura.</span>
              </div>
            ) : !podeEditarTratamento ? (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-center gap-2.5 text-xs text-amber-800 dark:text-amber-200 font-medium">
                <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>Modo visualização: apenas o responsável pelo tratamento pode editar esta etapa.</span>
              </div>
            ) : null}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              {/* Distinção Clara: SLA do Processo vs Prazo da Etapa */}
              <div className="md:col-span-2 p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">SLA do Processo: </span>
                    <strong className="text-slate-900 dark:text-white">48 horas úteis</strong>
                    <span className="text-slate-400 text-[11px] ml-1">(Expediente: Seg a Sex, 07:30 às 17:30)</span>
                  </div>
                </div>
                <div className="text-slate-600 dark:text-slate-300 text-[11px]">
                  Prazo Limite Geral: <strong className="text-emerald-600 dark:text-emerald-400">{slaCalc.deadline ? formatDateTimeBR(slaCalc.deadline).replace(' ', ' às ') : '48h úteis'}</strong>
                </div>
              </div>
              {/* Setor Emitente */}
              <div className="space-y-1.5">
                <label className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                    Setor Emitente
                  </div>
                  {isAdmin && statusAtual !== 'ENCERRADA' && (
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold uppercase">(Editável pelo Administrador)</span>
                  )}
                </label>
                {isAdmin && statusAtual !== 'ENCERRADA' ? (
                  <select
                    value={setorEmitenteTemp}
                    onChange={(e) => {
                      setSetorEmitenteTemp(e.target.value);
                      triggerAutosave();
                    }}
                    className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold focus:ring-2 focus:ring-emerald-500 outline-none"
                  >
                    <option value="">Selecione o setor emitente...</option>
                    {setorEmitenteTemp && !setoresDisponiveisLista.includes(setorEmitenteTemp) && (
                      <option value={setorEmitenteTemp}>{setorEmitenteTemp} (Atual)</option>
                    )}
                    {setoresDisponiveisLista.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                ) : (
                  <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold text-slate-900 dark:text-slate-100 flex items-center justify-between">
                    <span>{setorEmitenteTemp || record.setorEmitente || record.departamento || '-'}</span>
                    <span className="text-[10px] bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded font-bold uppercase">Origem</span>
                  </div>
                )}
              </div>

              {/* Setor Destinatário / Área Responsável */}
              <div className="space-y-1.5">
                <label className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                  Setor Destinatário / Área Responsável *
                </label>
                {statusAtual !== 'ENCERRADA' ? (
                  <select
                    value={setorDestinoTemp}
                    onChange={(e) => {
                      setSetorDestinoTemp(e.target.value);
                      triggerAutosave();
                    }}
                    className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold focus:ring-2 focus:ring-emerald-500 outline-none"
                  >
                    <option value="">Selecione o setor de destino...</option>
                    {setorDestinoTemp && !setoresDisponiveisLista.includes(setorDestinoTemp) && (
                      <option value={setorDestinoTemp}>{setorDestinoTemp} (Registrado)</option>
                    )}
                    {setoresDisponiveisLista.map(setor => (
                      <option key={setor} value={setor}>{setor}</option>
                    ))}
                  </select>
                ) : (
                  <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold text-slate-900 dark:text-slate-100">
                    {setorDestinoTemp || record.setorDestino || record.departamento || '-'}
                  </div>
                )}
              </div>

              {/* Responsável pela Condução */}
              <div className="space-y-1.5">
                <label className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                  Responsável pela Condução do Tratamento *
                </label>
                {statusAtual !== 'ENCERRADA' ? (
                  <input
                    type="text"
                    value={responsavelConducaoTemp}
                    onChange={(e) => setResponsavelConducaoTemp(e.target.value)}
                    placeholder="Nome do condutor da ocorrência..."
                    className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-medium focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                ) : (
                  <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold text-slate-900 dark:text-slate-100">
                    {responsavelConducaoTemp || record.responsavelTratamento || record.responsavelEtapaAtual || '-'}
                  </div>
                )}
              </div>

              {/* Prazo da Etapa Atual */}
              <div className="space-y-1.5">
                <label className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                  Prazo desta Etapa
                </label>
                <input
                  type="date"
                  value={prazoEtapaTemp}
                  disabled={statusAtual === 'ENCERRADA'}
                  onChange={(e) => setPrazoEtapaTemp(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-medium focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>

              {/* Próxima Entrega Esperada */}
              <div className="space-y-1.5 md:col-span-2">
                <label className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                  Próxima Entrega Esperada
                </label>
                <input
                  type="text"
                  value={proximaEntregaTemp}
                  disabled={statusAtual === 'ENCERRADA'}
                  onChange={(e) => setProximaEntregaTemp(e.target.value)}
                  placeholder="Ex: Análise de causas com operadores do turno e definição do 5W2H..."
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-medium focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>

              {/* Justificativa caso haja transferência */}
              <div className="space-y-1.5 md:col-span-2">
                <label className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                  Motivo / Justificativa da Atribuição ou Transferência (quando aplicável)
                </label>
                <input
                  type="text"
                  value={motivoTransferenciaTemp}
                  disabled={statusAtual === 'ENCERRADA'}
                  onChange={(e) => setMotivoTransferenciaTemp(e.target.value)}
                  placeholder="Ex: Ocorrência direcionada para investigação de causas no chão de fábrica..."
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-medium focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                disabled={statusAtual === 'ENCERRADA'}
                onClick={handleSalvarProgressoAtribuicao}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl font-semibold border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center space-x-1.5 cursor-pointer text-xs sm:text-sm"
              >
                <Save className="w-4 h-4 text-emerald-600" />
                <span>Salvar progresso</span>
              </button>
              <button
                type="button"
                disabled={statusAtual === 'ENCERRADA'}
                onClick={handleSalvarAtribuicao}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white shadow-md flex items-center justify-center space-x-2 cursor-pointer text-xs sm:text-sm"
              >
                <Save className="w-4 h-4" />
                <span>Salvar Atribuição e Avançar para Investigação</span>
              </button>
            </div>
          </div>
        )}

        {/* =========================================================================
          ETAPA 3 — INVESTIGAÇÃO (6M + PORQUÊS + CAUSA RAIZ UNIFICADOS)
         ========================================================================= */}
        {etapaVisualizacao === 3 && (
          <div className="bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Search className="w-5 h-5 text-emerald-600" />
                  {isOM ? 'ETAPA 3 — ANÁLISE DE CAUSAS' : 'ETAPA 3 — INVESTIGAÇÃO DA CAUSA'}
                </h3>
                <p className="text-xs sm:text-sm text-slate-500">
                  Por que aconteceu? Registre possíveis causas no 6M, aprofunde nos Porquês e avalie riscos via FMEA.
                </p>
              </div>
            </div>
            {/* Feedback Visual de Edição / Bloqueio na Investigação */}
            {isBloqueadaPorEncerramento ? (
              <div className="p-3.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 font-medium">
                <Lock className="w-4 h-4 text-slate-500 shrink-0" />
                <span>NC encerrada: alterações bloqueadas. Todos os registros estão em modo somente leitura.</span>
              </div>
            ) : !podeEditarTratamento ? (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-center gap-2.5 text-xs text-amber-800 dark:text-amber-200 font-medium">
                <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>Modo visualização: apenas o responsável pelo tratamento pode editar esta etapa.</span>
              </div>
            ) : null}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                Selecione um bloco abaixo para expandir e investigar. Apenas um bloco permanece aberto por vez.
              </span>
              {podeEditarTratamento && !isBloqueadaPorEncerramento && (
                <button
                  type="button"
                  onClick={handleSalvarProgressoInvestigacao}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors flex items-center space-x-1.5 cursor-pointer shrink-0 self-start sm:self-auto"
                  title="Salvar rascunho da investigação sem avançar etapas"
                >
                  <Save className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Salvar Progresso</span>
                </button>
              )}
            </div>

            {/* CAUSA RAIZ CENTRALIZADA ATUAL */}
            {causaRaizDefinida ? (
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    Causa Raiz Central da NC
                  </span>
                  <p className="text-base font-bold text-slate-900 dark:text-white">
                    {causaRaizDefinida}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {statusAtual !== 'ENCERRADA' && isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        const novaCausa = window.prompt('Editar Causa Raiz Central:', causaRaizDefinida);
                        if (novaCausa && novaCausa.trim()) {
                          handleConfirmarCausaRaiz(novaCausa.trim());
                        }
                      }}
                      className="px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold border border-emerald-600/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 flex items-center space-x-1.5 cursor-pointer"
                      title="Administrador: Editar Causa Raiz diretamente"
                    >
                      <Edit3 className="w-4 h-4" />
                      <span>Editar Causa</span>
                    </button>
                  )}
                  <button
                    onClick={() => setEtapaVisualizacao(4)}
                    className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm flex items-center space-x-1.5 cursor-pointer"
                  >
                    <span>Ir para o Plano de Ação</span>
                    <ArrowLeft className="w-4 h-4 rotate-180" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
                <HelpCircle className="w-4 h-4 shrink-0" />
                <span>Nenhuma causa raiz confirmada ainda. Utilize o 6M e os Porquês abaixo para determiná-la.</span>
              </div>
            )}

            {/* =========================================================================
              OPÇÃO 1: 6M ISHIKAWA (OBRIGATÓRIO) - CARD EXPANSÍVEL
             ========================================================================= */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900/60 shadow-xs">
              <button
                type="button"
                onClick={() => toggleInvestigacaoAccordion('6m')}
                className="w-full p-4 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors select-none cursor-pointer"
              >
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-black text-sm shrink-0">
                    1
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        1. O que pode ter provocado esta ocorrência? (6M Ishikawa)
                      </h4>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
                        OBRIGATÓRIO
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Preencha apenas os fatores relevantes (Método, Máquina, Mão de Obra, Material, Medição, Meio Ambiente).
                    </p>
                  </div>
                </div>

                <div className="flex items-center space-x-3 shrink-0">
                  <span className="text-xs font-mono px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                    {(
                      (ishikawa.metodo?.length || 0) +
                      (ishikawa.maquina?.length || 0) +
                      (ishikawa.maoDeObra?.length || 0) +
                      (ishikawa.material?.length || 0) +
                      (ishikawa.medicao?.length || 0) +
                      (ishikawa.meioAmbiente?.length || 0)
                    )} hipótese(s)
                  </span>
                  <ChevronDown className={`w-5 h-5 text-slate-400 transform transition-transform ${is6mOpen ? 'rotate-180' : ''}`} />
                </div>
              </button>

              {is6mOpen && (
                <div className="p-4 pt-2 border-t border-slate-200 dark:border-slate-800 space-y-4 animate-fade-in">

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {[
                      { key: 'metodo', label: 'Método', desc: 'Processos e rotinas' },
                      { key: 'maquina', label: 'Máquina', desc: 'Equipamentos e sensores' },
                      { key: 'maoDeObra', label: 'Mão de Obra', desc: 'Capacitação e atenção' },
                      { key: 'material', label: 'Material', desc: 'Insumos e embalagens' },
                      { key: 'medicao', label: 'Medição', desc: 'Instrumentos e leituras' },
                      { key: 'meioAmbiente', label: 'Meio Ambiente', desc: 'Temperatura, umidade, poeira' }
                    ].map(cat => {
                      const k = cat.key as 'metodo' | 'maquina' | 'maoDeObra' | 'material' | 'medicao' | 'meioAmbiente';
                      const causas = ishikawa[k] || [];
                      return (
                        <div key={k} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{cat.label}</span>
                            <span className="text-[10px] text-slate-400">{cat.desc}</span>
                          </div>

                          {/* Lista de causas desta categoria */}
                          {causas.map((c, idx) => {
                            const confirmada = (ishikawa.causasConfirmadas || []).find(
                              cc => cc.descricaoCausa.toLowerCase() === c.toLowerCase() && cc.categoria === cat.label
                            );

                            return (
                              <div key={idx} className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs flex flex-col gap-1.5">
                                <div className="flex items-center justify-between">
                                  <span className="text-slate-800 dark:text-slate-200 font-medium">{c}</span>
                                  {statusAtual !== 'ENCERRADA' && (
                                    <button
                                      onClick={() => handleRemoveCausa6M(k, idx)}
                                      className="text-slate-400 hover:text-rose-500 p-0.5"
                                      title="Remover hipótese"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5">
                                  {confirmada ? (
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-bold border border-emerald-300">
                                      ✓ Causa Confirmada
                                    </span>
                                  ) : (
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300 font-medium">
                                      Hipótese
                                    </span>
                                  )}

                                  {!confirmada && statusAtual !== 'ENCERRADA' && (
                                    <button
                                      type="button"
                                      onClick={() => handleConfirmarCausa6M(c, cat.label)}
                                      className="text-[11px] text-teal-600 dark:text-teal-400 hover:underline font-bold"
                                    >
                                      + Confirmar Causa
                                    </button>
                                  )}
                                </div>

                                {confirmada && confirmada.evidenciaComprobatoria && (
                                  <p className="text-[10px] text-slate-600 dark:text-slate-300 italic bg-slate-50 dark:bg-slate-900/60 p-1.5 rounded border border-slate-200 dark:border-slate-800">
                                    Evidência: "{confirmada.evidenciaComprobatoria}"
                                  </p>
                                )}

                                {statusAtual !== 'ENCERRADA' && (
                                  <button
                                    onClick={() => handleInvestigarCausaDo6M(c, cat.label)}
                                    className="self-start text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
                                  >
                                    <Target className="w-3 h-3" />
                                    Investigar nos Porquês
                                  </button>
                                )}
                              </div>
                            );
                          })}

                          {/* Adicionar nova causa rápida (controlado + commit automático onBlur) */}
                          {statusAtual !== 'ENCERRADA' ? (
                            <div className="flex items-center space-x-1.5 pt-1">
                              <input
                                id={`input_${k}`}
                                type="text"
                                value={novasCausas6MTemp[k] || ''}
                                onFocus={() => {
                                  isEditing6MRef.current = true;
                                }}
                                onChange={(e) => {
                                  isEditing6MRef.current = true;
                                  const val = e.target.value;
                                  setNovasCausas6MTemp(prev => ({ ...prev, [k]: val }));
                                }}
                                onBlur={() => {
                                  isEditing6MRef.current = false;
                                  const val = novasCausas6MTemp[k] || '';
                                  if (val.trim()) {
                                    handleAddCausa6M(k, val);
                                  }
                                }}
                                placeholder={`+ Causa em ${cat.label}`}
                                className="w-full p-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200"
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    const val = novasCausas6MTemp[k] || '';
                                    if (val.trim()) {
                                      handleAddCausa6M(k, val);
                                    }
                                  }
                                }}
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const val = novasCausas6MTemp[k] || '';
                                  if (val.trim()) {
                                    handleAddCausa6M(k, val);
                                  }
                                }}
                                className="p-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-emerald-600 hover:text-white transition-colors"
                                title="Adicionar hipótese"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="pt-1 text-[11px] text-slate-400 italic">
                              Edição bloqueada (Ocorrência encerrada)
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* =========================================================================
              OPÇÃO 2: OS PORQUÊS (OBRIGATÓRIO COM 2 OPÇÕES CLARAS) - CARD EXPANSÍVEL
             ========================================================================= */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900/60 shadow-xs">
              <button
                type="button"
                onClick={() => toggleInvestigacaoAccordion('porques')}
                className="w-full p-4 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors select-none cursor-pointer"
              >
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-black text-sm shrink-0">
                    2
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <Target className="w-4 h-4 text-emerald-600" />
                        2. Encontrar a Causa Raiz através dos Porquês
                      </h4>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
                        OBRIGATÓRIO
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Pergunte sucessivamente "Por quê?" até atingir a origem fundamental do desvio.
                    </p>
                  </div>
                </div>

                <div className="flex items-center space-x-3 shrink-0">
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    {profundidadePorques === 3 ? 'Registro Histórico (3 Porquês)' : 'Método 5 Porquês'}
                  </span>
                  <ChevronDown className={`w-5 h-5 text-slate-400 transform transition-transform ${isPorquesOpen ? 'rotate-180' : ''}`} />
                </div>
              </button>

              {isPorquesOpen && (
                <div className="p-4 pt-2 border-t border-slate-200 dark:border-slate-800 space-y-4 animate-fade-in">
                  {/* Metodologia oficial: apenas 5 Porquês */}
                  <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs sm:text-sm text-slate-800 dark:text-slate-100">
                        {profundidadePorques === 3 ? 'Metodologia Registrada: 3 Porquês (Histórico)' : 'Metodologia: 5 Porquês'}
                      </span>
                      <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                        {profundidadePorques === 3 ? 'Legado' : 'Padrão Oficial'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Investigação aprofundada em 5 níveis para identificar causas sistêmicas e prevenção global.
                    </p>
                  </div>

                  {causaInvestigadaTemp && (
                    <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
                      <span>Causa sob investigação: <strong>{causaInvestigadaTemp}</strong> ({categoriaInvestigadaTemp})</span>
                      <button onClick={() => setCausaInvestigadaTemp('')} className="text-xs text-slate-400 hover:underline">Limpar vínculo</button>
                    </div>
                  )}

                  <div className="space-y-3">
                    {/* Por quê 1 */}
                    <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1.5">
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300">1º Por quê? (Causa direta)</label>
                      <input
                        type="text"
                        value={r1}
                        onChange={(e) => setR1(e.target.value)}
                        placeholder="Ex: A esteira parou repentinamente durante o ensaque..."
                        className="w-full p-2 text-xs sm:text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>

                    {/* Por quê 2 */}
                    <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1.5">
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300">2º Por quê? (Condição causadora)</label>
                      <input
                        type="text"
                        value={r2}
                        onChange={(e) => setR2(e.target.value)}
                        placeholder="Ex: O sensor óptico de leitura acumulou pó e travou o relé..."
                        className="w-full p-2 text-xs sm:text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>

                    {/* Por quê 3 */}
                    <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1.5">
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300">3º Por quê? (Origem do processo / padrão)</label>
                      <input
                        type="text"
                        value={r3}
                        onChange={(e) => setR3(e.target.value)}
                        placeholder="Ex: Não constava frequência de limpeza do sensor no plano preventivo..."
                        className="w-full p-2 text-xs sm:text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>

                    {/* Expansão para 4 e 5 */}
                    {profundidadePorques === 5 && (
                      <>
                        <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1.5 animate-fade-in">
                          <label className="text-xs font-bold text-slate-700 dark:text-slate-300">4º Por quê? (Falha sistêmica)</label>
                          <input
                            type="text"
                            value={r4}
                            onChange={(e) => setR4(e.target.value)}
                            placeholder="Ex: O checklist de preventiva foi elaborado sem a revisão do fabricante..."
                            className="w-full p-2 text-xs sm:text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                          />
                        </div>

                        <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1.5 animate-fade-in">
                          <label className="text-xs font-bold text-slate-700 dark:text-slate-300">5º Por quê? (Causa raiz de gestão/sistema)</label>
                          <input
                            type="text"
                            value={r5}
                            onChange={(e) => setR5(e.target.value)}
                            placeholder="Ex: Ausência de procedimento de validação técnica após instalação de novos sensores..."
                            className="w-full p-2 text-xs sm:text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                          />
                        </div>
                      </>
                    )}

                    {profundidadePorques === 3 && (
                      <button
                        type="button"
                        onClick={() => setProfundidadePorques(5)}
                        className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        + Continuar até 5 Porquês (sem apagar o que já foi preenchido)
                      </button>
                    )}
                  </div>

                  {/* CONFIRMAÇÃO DA CAUSA RAIZ */}
                  <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 rounded-xl space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold uppercase tracking-wider text-emerald-900 dark:text-emerald-200">
                        {isOM ? 'Hipótese ou Causa Fundamental da Melhoria' : 'Esta é a Causa Raiz identificada?'}
                      </label>
                      {isCausaConfirmada ? (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 flex items-center gap-1">
                          <Check className="w-3 h-3" /> Causa Raiz Homologada
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
                          Em Investigação (Rascunho não homologado)
                        </span>
                      )}
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        disabled={statusAtual === 'ENCERRADA'}
                        value={causaRaizDefinida ? causaRaizDefinida : hipoteseCausaTemp}
                        onChange={(e) => {
                          if (causaRaizDefinida) {
                            setCausaRaizDefinida(e.target.value);
                          }
                          setHipoteseCausaTemp(e.target.value);
                        }}
                        id="input_causa_raiz_confirmar"
                        placeholder="Digite a hipótese ou confirme a Causa Raiz definitiva desta ocorrência..."
                        className="w-full p-2.5 text-xs sm:text-sm rounded-lg border border-emerald-400 dark:border-emerald-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold disabled:opacity-60 disabled:cursor-not-allowed"
                      />
                      <button
                        type="button"
                        disabled={statusAtual === 'ENCERRADA'}
                        onClick={handleSalvarProgressoInvestigacao}
                        className="px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 shrink-0 shadow-sm flex items-center justify-center space-x-1.5 cursor-pointer"
                      >
                        <Save className="w-4 h-4 text-emerald-600" />
                        <span>Salvar progresso</span>
                      </button>
                      <button
                        type="button"
                        disabled={statusAtual === 'ENCERRADA'}
                        onClick={() => {
                          const el = document.getElementById('input_causa_raiz_confirmar') as HTMLInputElement;
                          const valorAConfirmar = el?.value?.trim() || causaRaizDefinida || hipoteseCausaTemp || '';
                          handleConfirmarCausaRaiz(valorAConfirmar);
                        }}
                        className="px-5 py-2.5 rounded-lg text-xs sm:text-sm font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white shrink-0 shadow-sm flex items-center justify-center space-x-1.5 cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                        <span>Confirmar Causa Raiz</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* =========================================================================
              OPÇÃO 3: MATRIZ DE RISCO FMEA (OPCIONAL / CRÍTICA) - CARD EXPANSÍVEL
             ========================================================================= */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900/60 shadow-xs">
              <button
                type="button"
                onClick={() => setDesejaFmea(prev => !prev)}
                className="w-full p-4 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors select-none cursor-pointer"
              >
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center font-black text-sm shrink-0">
                    3
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <ShieldAlert className="w-4 h-4 text-purple-600" />
                        3. Matriz de Risco FMEA
                      </h4>
                      {exigencias.requerFmea ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-300 dark:border-rose-700">
                          OBRIGATÓRIO (NC Crítica)
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                          OPCIONAL
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {exigencias.requerFmea
                        ? 'Obrigatório para NC de gravidade Crítica: requer ao menos um modo de falha documentado com cálculo de NPR antes do encerramento.'
                        : 'Mapeie modos de falha potenciais, severidade, ocorrência e detecção para calcular o RPN/NPR.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center space-x-3 shrink-0">
                  <span className="text-xs font-mono px-2 py-0.5 rounded-lg bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                    {record.fmea?.length || 0} modo(s) de falha
                  </span>
                  <ChevronDown className={`w-5 h-5 text-slate-400 transform transition-transform ${desejaFmea ? 'rotate-180' : ''}`} />
                </div>
              </button>

              {desejaFmea && (
                <div className="p-4 pt-2 border-t border-slate-200 dark:border-slate-800 space-y-4 animate-fade-in">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <label className="font-semibold text-slate-700 dark:text-slate-300">O que pode falhar? (Modo de falha)</label>
                      <input
                        type="text"
                        value={fmeaModoFalha}
                        onChange={(e) => setFmeaModoFalha(e.target.value)}
                        placeholder="Ex: Travamento da esteira"
                        className="w-full p-2 mt-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-slate-700 dark:text-slate-300">O que acontece se falhar? (Efeito)</label>
                      <input
                        type="text"
                        value={fmeaEfeito}
                        onChange={(e) => setFmeaEfeito(e.target.value)}
                        placeholder="Ex: Parada de linha por 40 min"
                        className="w-full p-2 mt-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-slate-700 dark:text-slate-300">O que pode provocar? (Causa)</label>
                      <input
                        type="text"
                        value={fmeaCausa}
                        onChange={(e) => setFmeaCausa(e.target.value)}
                        placeholder="Ex: Sobrecarga elétrica"
                        className="w-full p-2 mt-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs items-center">
                    <div>
                      <label className="font-semibold text-slate-700 dark:text-slate-300">Qual a gravidade? (1 a 10)</label>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={fmeaSev}
                        onChange={(e) => setFmeaSev(Number(e.target.value))}
                        className="w-full p-2 mt-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-slate-700 dark:text-slate-300">Com que frequência? (1 a 10)</label>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={fmeaOcor}
                        onChange={(e) => setFmeaOcor(Number(e.target.value))}
                        className="w-full p-2 mt-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-slate-700 dark:text-slate-300">Chance de detectar antes? (1 a 10)</label>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={fmeaDet}
                        onChange={(e) => setFmeaDet(Number(e.target.value))}
                        className="w-full p-2 mt-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>
                    <div className="pt-4">
                      <button
                        onClick={handleAddFmeaItem}
                        className="w-full py-2 rounded-lg font-bold bg-purple-600 hover:bg-purple-700 text-white shadow-sm"
                      >
                        Calcular RPN e Salvar
                      </button>
                    </div>
                  </div>

                  {/* Itens FMEA cadastrados */}
                  {record.fmea && record.fmea.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {record.fmea.map(f => (
                        <div key={f.id} className="p-3 bg-white dark:bg-slate-800 rounded-xl border border-purple-200 dark:border-purple-700 text-xs flex items-center justify-between">
                          <div>
                            <strong className="text-slate-900 dark:text-white">{f.modoFalha}</strong>: {f.efeitoPotencial} (Causa: {f.causaPotencial})
                            <div className="text-[11px] text-purple-700 dark:text-purple-300 font-bold mt-0.5">
                              RPN/NPR: {f.rpn} (S: {f.severidade} × O: {f.ocorrencia} × D: {f.deteccao})
                            </div>
                          </div>
                          <button onClick={() => handleRemoveFmeaItem(f.id)} className="text-slate-400 hover:text-rose-500 p-1">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* =========================================================================
              SEÇÃO DEDICADA: EVIDÊNCIAS (PROVA E CONTRAPROVA)
             ========================================================================= */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-5 shadow-xs space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                      Evidências (Prova e Contraprova)
                    </h4>
                    <p className="text-xs text-slate-500">
                      Anexe documentos e registros comprobatórios da ocorrência e contraprovas enviadas por terceiros (Imagens JPG, PNG, WEBP e Documentos PDF).
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* CAMPO 1: EVIDÊNCIAS INTERNAS */}
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h5 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                        1. Evidências Internas
                      </h5>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Anexos que comprovam a ocorrência ou o cumprimento interno dos protocolos
                      </p>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 shrink-0">
                      {listaEvidenciasInternas.length} anexo{listaEvidenciasInternas.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  {/* Botão de Upload Interno */}
                  {podeEditarTratamento && !isBloqueadaPorEncerramento && (
                    <label className={`w-full p-3 rounded-xl border-2 border-dashed border-emerald-300 dark:border-emerald-800/80 hover:border-emerald-500 bg-emerald-50/30 dark:bg-emerald-950/20 hover:bg-emerald-50/60 dark:hover:bg-emerald-950/40 transition flex items-center justify-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300 cursor-pointer ${uploadingEvidenciasInternas ? 'opacity-50 pointer-events-none' : ''}`}>
                      <input
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp,application/pdf,.pdf,.jpg,.jpeg,.png,.webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files;
                          if (f && f.length > 0) handleUploadEvidencias(f, 'interna');
                          e.target.value = '';
                        }}
                        disabled={uploadingEvidenciasInternas}
                      />
                      {uploadingEvidenciasInternas ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                          <span>Enviando evidências internas...</span>
                        </>
                      ) : (
                        <>
                          <Upload className="w-4 h-4 text-emerald-600" />
                          <span>+ Anexar Evidências Internas (Imagens ou PDF)</span>
                        </>
                      )}
                    </label>
                  )}

                  {/* Lista de Evidências Internas */}
                  {listaEvidenciasInternas.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-400 italic bg-white dark:bg-slate-900/40 rounded-xl border border-slate-200/60 dark:border-slate-800/60">
                      Nenhuma evidência interna anexada até o momento.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                      {listaEvidenciasInternas.map((item, idx) => {
                        const isPdf = item.formato === 'pdf' || item.tipoArquivo?.includes('pdf') || item.nomeArquivo?.toLowerCase().endsWith('.pdf');

                        return (
                          <div
                            key={item.id || idx}
                            className="flex items-center gap-3 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition"
                          >
                            {isPdf ? (
                              <div
                                onClick={(e) => handleOpenArquivo(item, e)}
                                className="w-12 h-12 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/60 flex flex-col items-center justify-center text-red-600 dark:text-red-400 shrink-0 cursor-pointer hover:scale-105 transition-transform"
                                title="Clique para visualizar o documento PDF"
                              >
                                <FileText size={20} />
                                <span className="text-[8px] font-black uppercase tracking-wider">PDF</span>
                              </div>
                            ) : (
                              <div
                                onClick={() => setFotoZoom(item)}
                                className="w-12 h-12 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0 cursor-pointer hover:scale-105 transition-transform bg-slate-100 dark:bg-slate-800"
                                title="Clique para ampliar a foto"
                              >
                                <img
                                  src={obterNcAc2ThumbSrc(item)}
                                  alt={item.nomeArquivo || 'Evidência'}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                            )}

                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span
                                  onClick={isPdf ? ((e) => handleOpenArquivo(item, e)) : () => setFotoZoom(item)}
                                  className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
                                  title={item.nomeArquivo}
                                >
                                  {item.nomeArquivo || (isPdf ? 'Documento.pdf' : 'Imagem de evidência')}
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-400 flex items-center gap-2 mt-0.5">
                                <span>{item.autor || record.emitente || 'Usuário'}</span>
                                {item.dataHora && (
                                  <span>• {formatLocalDateBr(item.dataHora)}</span>
                                )}
                                {item.tamanhoBytes && (
                                  <span>• {(item.tamanhoBytes / 1024).toFixed(0)} KB</span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {isPdf ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={(e) => handleOpenArquivo(item, e)}
                                    className="p-1.5 rounded-lg text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40 transition cursor-pointer"
                                    title="Visualizar PDF"
                                  >
                                    <ExternalLink size={15} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => handleDownloadArquivo(item, e)}
                                    className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition cursor-pointer"
                                    title="Baixar PDF"
                                  >
                                    <Download size={15} />
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setFotoZoom(item)}
                                  className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition cursor-pointer"
                                  title="Visualizar em tamanho real"
                                >
                                  <Eye size={15} />
                                </button>
                              )}

                              {podeEditarTratamento && !isBloqueadaPorEncerramento && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoverEvidencia(item, 'interna')}
                                  className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                                  title="Remover anexo"
                                >
                                  <Trash2 size={15} />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* CAMPO 2: EVIDÊNCIAS EXTERNAS */}
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h5 className="text-xs font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-sky-500"></span>
                        2. Evidências Externas
                      </h5>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Anexos de justificativa, prova ou contraprova enviados por terceiros/externos
                      </p>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-100 dark:bg-sky-950/80 text-sky-800 dark:text-sky-300 shrink-0">
                      {listaEvidenciasExternas.length} anexo{listaEvidenciasExternas.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  {/* Botão de Upload Externo */}
                  {podeEditarTratamento && !isBloqueadaPorEncerramento && (
                    <label className={`w-full p-3 rounded-xl border-2 border-dashed border-sky-300 dark:border-sky-800/80 hover:border-sky-500 bg-sky-50/30 dark:bg-sky-950/20 hover:bg-sky-50/60 dark:hover:bg-sky-950/40 transition flex items-center justify-center gap-2 text-xs font-bold text-sky-700 dark:text-sky-300 cursor-pointer ${uploadingEvidenciasExternas ? 'opacity-50 pointer-events-none' : ''}`}>
                      <input
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp,application/pdf,.pdf,.jpg,.jpeg,.png,.webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files;
                          if (f && f.length > 0) handleUploadEvidencias(f, 'externa');
                          e.target.value = '';
                        }}
                        disabled={uploadingEvidenciasExternas}
                      />
                      {uploadingEvidenciasExternas ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin text-sky-600" />
                          <span>Enviando evidências externas...</span>
                        </>
                      ) : (
                        <>
                          <Upload className="w-4 h-4 text-sky-600" />
                          <span>+ Anexar Evidências Externas (Imagens ou PDF)</span>
                        </>
                      )}
                    </label>
                  )}

                  {/* Lista de Evidências Externas */}
                  {listaEvidenciasExternas.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-400 italic bg-white dark:bg-slate-900/40 rounded-xl border border-slate-200/60 dark:border-slate-800/60">
                      Nenhuma evidência externa anexada até o momento.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                      {listaEvidenciasExternas.map((item, idx) => {
                        const isPdf = item.formato === 'pdf' || item.tipoArquivo?.includes('pdf') || item.nomeArquivo?.toLowerCase().endsWith('.pdf');

                        return (
                          <div
                            key={item.id || idx}
                            className="flex items-center gap-3 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition"
                          >
                            {isPdf ? (
                              <div
                                onClick={(e) => handleOpenArquivo(item, e)}
                                className="w-12 h-12 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/60 flex flex-col items-center justify-center text-red-600 dark:text-red-400 shrink-0 cursor-pointer hover:scale-105 transition-transform"
                                title="Clique para visualizar o documento PDF"
                              >
                                <FileText size={20} />
                                <span className="text-[8px] font-black uppercase tracking-wider">PDF</span>
                              </div>
                            ) : (
                              <div
                                onClick={() => setFotoZoom(item)}
                                className="w-12 h-12 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0 cursor-pointer hover:scale-105 transition-transform bg-slate-100 dark:bg-slate-800"
                                title="Clique para ampliar a foto"
                              >
                                <img
                                  src={obterNcAc2ThumbSrc(item)}
                                  alt={item.nomeArquivo || 'Evidência'}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                            )}

                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span
                                  onClick={isPdf ? ((e) => handleOpenArquivo(item, e)) : () => setFotoZoom(item)}
                                  className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate hover:text-sky-600 dark:hover:text-sky-400 cursor-pointer"
                                  title={item.nomeArquivo}
                                >
                                  {item.nomeArquivo || (isPdf ? 'Documento.pdf' : 'Imagem de evidência')}
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-400 flex items-center gap-2 mt-0.5">
                                <span>{item.autor || record.emitente || 'Usuário'}</span>
                                {item.dataHora && (
                                  <span>• {formatLocalDateBr(item.dataHora)}</span>
                                )}
                                {item.tamanhoBytes && (
                                  <span>• {(item.tamanhoBytes / 1024).toFixed(0)} KB</span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {isPdf ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={(e) => handleOpenArquivo(item, e)}
                                    className="p-1.5 rounded-lg text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40 transition cursor-pointer"
                                    title="Visualizar PDF"
                                  >
                                    <ExternalLink size={15} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => handleDownloadArquivo(item, e)}
                                    className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition cursor-pointer"
                                    title="Baixar PDF"
                                  >
                                    <Download size={15} />
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setFotoZoom(item)}
                                  className="p-1.5 rounded-lg text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40 transition cursor-pointer"
                                  title="Visualizar em tamanho real"
                                >
                                  <Eye size={15} />
                                </button>
                              )}

                              {podeEditarTratamento && !isBloqueadaPorEncerramento && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoverEvidencia(item, 'externa')}
                                  className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                                  title="Remover anexo"
                                >
                                  <Trash2 size={15} />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* =========================================================================
          ETAPA 4 — PLANO DE AÇÃO E EXECUÇÃO (5W2H INTEGRADO)
         ========================================================================= */}
        {etapaVisualizacao === 4 && (
          <div className="bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Target className="w-5 h-5 text-emerald-600" />
                  ETAPA 4 — PLANO DE AÇÃO E EXECUÇÃO (5W2H)
                </h3>
                <p className="text-xs sm:text-sm text-slate-500">
                  O que será feito para que o problema nunca mais volte a ocorrer?
                </p>
              </div>
              {podeEditarTratamento && !isBloqueadaPorEncerramento && (
                <button
                  type="button"
                  onClick={handleAbrirNovaAcao}
                  className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm flex items-center space-x-1.5 self-start sm:self-auto cursor-pointer"
                >
                  <Target className="w-4 h-4" />
                  <span>CRIAR AÇÃO</span>
                </button>
              )}
            </div>
            {/* Feedback Visual de Edição / Bloqueio no Plano de Ação */}
            {isBloqueadaPorEncerramento ? (
              <div className="p-3.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 font-medium">
                <Lock className="w-4 h-4 text-slate-500 shrink-0" />
                <span>NC encerrada: alterações bloqueadas. Todos os registros estão em modo somente leitura.</span>
              </div>
            ) : !podeEditarTratamento ? (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-center gap-2.5 text-xs text-amber-800 dark:text-amber-200 font-medium">
                <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>Modo visualização: apenas o responsável pelo tratamento pode editar esta etapa.</span>
              </div>
            ) : null}

            {/* Causa raiz em foco */}
            {causaRaizDefinida ? (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-400 flex items-center gap-2">
                <span className="font-bold text-slate-800 dark:text-slate-200">Causa Raiz Atrelada:</span>
                <span>{causaRaizDefinida}</span>
              </div>
            ) : nivelAtual !== 'SIMPLES' && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Atenção: A Causa Raiz definitiva ainda não foi homologada na Etapa 3 (Investigação). Hipóteses em rascunho não são vinculadas ao plano.</span>
                </div>
                <button
                  type="button"
                  onClick={() => setEtapaVisualizacao(3)}
                  className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold text-[11px] shrink-0 cursor-pointer"
                >
                  Ir para Investigação
                </button>
              </div>
            )}

            {/* LISTA DE AÇÕES */}
            {(!record.planos5W2H || record.planos5W2H.length === 0) ? (
              <div className="text-center py-10 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl space-y-3">
                <Target className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="text-sm text-slate-500 font-medium">Nenhuma ação corretiva registrada ainda nesta Não Conformidade.</p>
                <button
                  type="button"
                  disabled={statusAtual === 'ENCERRADA'}
                  onClick={handleAbrirNovaAcao}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white cursor-pointer"
                >
                  Criar ação 5W2H
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {record.planos5W2H.map((acao, index) => {
                  const isConcluida = acao.status === 'Concluído';
                  const isAtrasada = !isConcluida && acao.whenDeadline && acao.whenDeadline < hojeStr;

                  return (
                    <div
                      key={acao.id}
                      className={`p-4 rounded-xl border transition-all ${isConcluida
                        ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800'
                        : isAtrasada
                          ? 'bg-rose-50/40 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800'
                          : 'bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
                        }`}
                    >
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center space-x-2">
                            <span className="text-xs font-bold text-slate-500">#{index + 1}</span>
                            <span className={`text-xs font-bold px-2 py-0.5 rounded-md ${isConcluida ? 'bg-emerald-100 text-emerald-800' :
                              isAtrasada ? 'bg-rose-100 text-rose-800' :
                                'bg-indigo-100 text-indigo-800'
                              }`}>
                              {isAtrasada ? 'ATRASADA' : acao.status}
                            </span>
                            <span className="text-xs text-slate-400">Prioridade: {acao.priority}</span>
                          </div>
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                            {acao.what}
                          </h4>
                          <div className="text-xs text-slate-500">
                            <strong>Por quê:</strong> {acao.why}
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400 pt-1">
                            <span><strong>Quem:</strong> {acao.who}</span>
                            <span><strong>Onde:</strong> {acao.where}</span>
                            <span><strong>Prazo:</strong> {formatLocalDateBr(acao.whenDeadline)}</span>
                            {acao.howMuch > 0 && <span><strong>Custo:</strong> R$ {acao.howMuch}</span>}
                          </div>
                          {acao.evidenciaConclusao && (
                            <div className="text-xs text-emerald-700 dark:text-emerald-300 font-semibold pt-1">
                              Evidência: {acao.evidenciaConclusao}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center space-x-2 shrink-0">
                          {statusAtual !== 'ENCERRADA' && (
                            <button
                              type="button"
                              onClick={() => handleAbrirEditarAcao(acao)}
                              aria-label={`Editar ação ${acao.what}`}
                              title={`Editar ação 5W2H "${acao.what}"`}
                              className="p-1.5 text-slate-500 hover:text-emerald-600 dark:hover:text-emerald-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                          )}
                          {!isConcluida ? (
                            statusAtual !== 'ENCERRADA' ? (
                              <button
                                type="button"
                                onClick={() => setAcaoConcluindoId(acao.id)}
                                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center space-x-1 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Concluir Ação</span>
                              </button>
                            ) : (
                              <span className="text-xs text-slate-400 italic">Pendente (Registro Encerrado)</span>
                            )
                          ) : (
                            <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                              <CheckCircle2 className="w-4 h-4" /> Concluída em {formatLocalDateBr(acao.concluidoEm)}
                            </span>
                          )}
                          {statusAtual !== 'ENCERRADA' && (
                            <button
                              type="button"
                              onClick={() => handleExcluirAcao(acao.id)}
                              aria-label={`Excluir ação ${acao.what}`}
                              title={`Excluir ação "${acao.what}" (auditoria obrigatória)`}
                              className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Fotos já vinculadas a esta ação (Item 16) */}
                      {(() => {
                        const fotosDaAcao = (record.evidencias || []).filter(e => e.acaoId === acao.id);
                        if (fotosDaAcao.length === 0) return null;
                        return (
                          <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                            <span className="text-[11px] font-bold text-slate-500 block mb-1">Fotos / Evidências Homologadas ({fotosDaAcao.length}):</span>
                            <div className="flex flex-wrap gap-2">
                              {fotosDaAcao.map((ev, evIdx) => (
                                <button
                                  key={evIdx}
                                  type="button"
                                  onClick={() => setFotoZoom(ev)}
                                  className="relative group rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 hover:ring-2 hover:ring-emerald-500 transition-all cursor-pointer"
                                  title={ev.descricao || ev.nomeArquivo}
                                >
                                  <img
                                    src={obterNcAc2ThumbSrc(ev)}
                                    alt={ev.nomeArquivo}
                                    className="w-12 h-12 object-cover"
                                  />
                                  <div className="absolute inset-0 bg-slate-950/30 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                                    <Eye className="w-4 h-4 text-white" />
                                  </div>
                                </button>
                              ))}
                            </div>
                          </div>
                        );
                      })()}

                      {/* Formulário inline para conclusão com evidência estrita ou dispensa com justificativa (F03) */}
                      {acaoConcluindoId === acao.id && (
                        <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-700 space-y-3 bg-slate-50 dark:bg-slate-900/50 p-3 rounded-lg animate-fade-in">
                          <div>
                            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                              Evidência de Conclusão da Ação (Link ou descrição textual válida) *
                            </label>
                            <input
                              type="text"
                              value={evidenciaConclusaoAcao}
                              onChange={(e) => setEvidenciaConclusaoAcao(e.target.value)}
                              placeholder="Ex: Checklist assinado ou URL: https://drive..."
                              className="w-full p-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                            />
                          </div>

                          <div>
                            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-1">
                              Observações / Detalhes Adicionais da Execução
                            </label>
                            <input
                              type="text"
                              value={obsConclusaoAcao}
                              onChange={(e) => setObsConclusaoAcao(e.target.value)}
                              placeholder="Ex: Ação executada pela equipe técnica de turno"
                              className="w-full p-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                            />
                          </div>

                          {/* Anexo de Fotos para a Conclusão da Ação (Item 16) */}
                          <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                            <div className="flex items-center justify-between">
                              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                                <Camera className="w-4 h-4 text-emerald-600" />
                                <span>Fotos e Evidências da Ação (Opcional - até 5 fotos)</span>
                              </label>
                              <label className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 cursor-pointer flex items-center gap-1">
                                <Plus className="w-3.5 h-3.5" />
                                <span>Adicionar Foto</span>
                                <input
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp,application/pdf,.pdf"
                                  multiple
                                  className="hidden"
                                  onChange={(e) => handleAdicionarFotosLocais(e, 'acao')}
                                />
                              </label>
                            </div>

                            {/* Área de Colar / Arrastar Imagens (Ctrl+V ou Botão Direito) */}
                            <div
                              contentEditable={fotosAcaoArquivos.length < 5}
                              suppressContentEditableWarning
                              onPaste={(e) => handleColarFotosTratamento(e, 'acao')}
                              onDrop={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                if (e.dataTransfer?.files) {
                                  handleAdicionarArquivosFotosLocais(Array.from(e.dataTransfer.files), 'acao');
                                }
                              }}
                              onDragOver={(e) => e.preventDefault()}
                              tabIndex={0}
                              className="p-2.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 bg-slate-50/50 dark:bg-slate-900/40 text-center cursor-pointer outline-none select-none text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-center gap-2"
                              title="Cole fotos com Ctrl+V ou Botão direito -> Colar"
                            >
                              <ClipboardPaste size={14} className="text-emerald-600 shrink-0" />
                              <span>Cole aqui imagens copiadas (<kbd className="px-1 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono text-[9px]">Ctrl + V</kbd> ou botão direito) ou arraste</span>
                            </div>

                            {fotosAcaoArquivos.length > 0 && (
                              <div className="space-y-2">
                                {fotosAcaoArquivos.map((foto, fIdx) => (
                                  <div key={fIdx} className="flex items-center gap-2 p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                                    <img
                                      src={foto.previewUrl}
                                      alt="Prévia"
                                      className="w-12 h-12 object-cover rounded-md border border-slate-300 dark:border-slate-600 shrink-0"
                                    />
                                    <div className="flex-1 space-y-1">
                                      <div className="font-semibold text-slate-700 dark:text-slate-300 truncate">
                                        {foto.file.name}
                                      </div>
                                      <input
                                        type="text"
                                        placeholder="Descrição opcional desta foto..."
                                        value={foto.descricao}
                                        onChange={(e) => handleAtualizarDescricaoFotoLocal(fIdx, e.target.value, 'acao')}
                                        className="w-full p-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200"
                                      />
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => handleRemoverFotoLocal(fIdx, 'acao')}
                                      className="p-1 text-slate-400 hover:text-rose-500 rounded cursor-pointer"
                                      title="Remover foto antes de salvar"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}

                            {enviandoFotosAcao && (
                              <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300 font-semibold p-2 bg-emerald-50 dark:bg-emerald-950/60 rounded-lg">
                                <Loader2 className="w-4 h-4 animate-spin" />
                                <span>{progressoFotoAcao}</span>
                              </div>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200 dark:border-slate-800">
                            <button
                              type="button"
                              onClick={() => {
                                const just = window.prompt('Informe a justificativa formal para a dispensa da evidência da ação:');
                                if (just && just.trim()) {
                                  handleConcluirAcao(acao.id, true, just.trim());
                                }
                              }}
                              className="text-xs text-amber-600 dark:text-amber-400 hover:underline font-semibold"
                            >
                              Solicitar dispensa formal da evidência com justificativa
                            </button>

                            <div className="flex space-x-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setAcaoConcluindoId(null);
                                  setEvidenciaConclusaoAcao('');
                                  setObsConclusaoAcao('');
                                  setFotosAcaoArquivos([]);
                                }}
                                className="px-3 py-1 text-xs text-slate-500 hover:text-slate-700 cursor-pointer"
                              >
                                Cancelar
                              </button>
                              <button
                                type="button"
                                disabled={enviandoFotosAcao}
                                onClick={() => handleConcluirAcao(acao.id)}
                                className="px-3 py-1 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white cursor-pointer flex items-center gap-1.5"
                              >
                                {enviandoFotosAcao ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                                <span>Confirmar Conclusão</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* AVANÇAR PARA EFICÁCIA */}
            {record.planos5W2H && record.planos5W2H.length > 0 && record.planos5W2H.every(a => a.status === 'Concluído') && (
              <div className="p-4 bg-teal-50 dark:bg-teal-950/40 border border-teal-300 dark:border-teal-700 rounded-xl flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300">Pronto para Validação</span>
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                    Todas as ações foram concluídas. Você já pode avaliar a eficácia.
                  </p>
                </div>
                <button
                  onClick={() => setEtapaVisualizacao(5)}
                  className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-teal-600 hover:bg-teal-700 text-white"
                >
                  Verificar Eficácia Agora
                </button>
              </div>
            )}
          </div>
        )}

        {/* =========================================================================
          ETAPA 5 — VERIFICAÇÃO DE EFICÁCIA
         ========================================================================= */}
        {etapaVisualizacao === 5 && (
          <div className="bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-6">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                ETAPA 5 — VERIFICAÇÃO DE EFICÁCIA
              </h3>
              <p className="text-xs sm:text-sm text-slate-500">
                Funcionou? As ações tomadas realmente eliminaram a causa e impediram o reaparecimento do problema?
              </p>
            </div>
            {/* Feedback Visual de Edição / Bloqueio na Eficácia */}
            {isBloqueadaPorEncerramento ? (
              <div className="p-3.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 font-medium">
                <Lock className="w-4 h-4 text-slate-500 shrink-0" />
                <span>NC encerrada: alterações bloqueadas. Todos os registros estão em modo somente leitura.</span>
              </div>
            ) : !podeEditarTratamento ? (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-center gap-2.5 text-xs text-amber-800 dark:text-amber-200 font-medium">
                <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>Modo visualização: apenas o responsável pelo tratamento pode editar esta etapa.</span>
              </div>
            ) : null}

            {/* Controle de Prazo da Verificação da Eficácia (1 a 15 dias + prorrogação de até +15 dias) */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-teal-300/60 dark:border-teal-800/70 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Clock className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                    Prazo da Verificação da Eficácia (Desatrelado das 48h Úteis)
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Prazo inicial de 1 a 15 dias corridos a partir de {formatLocalDateBr(eficaciaDeadlineInfo.prazoInicioYmd)}. Limite vigente:{' '}
                    <strong className="text-slate-800 dark:text-slate-200">{formatLocalDateBr(eficaciaDeadlineInfo.prazoLimiteAtualYmd)}</strong>
                    {' '}({eficaciaDeadlineInfo.isVencido ? `vencido há ${Math.abs(eficaciaDeadlineInfo.diasRestantes)} dia(s)` : `${eficaciaDeadlineInfo.diasRestantes} dia(s) restante(s)`}).
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleOpenEficaciaEmailModal}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                    title="Abrir lembrete por e-mail ou copiar mensagem da verificação da eficácia"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Notificar por e-mail</span>
                  </button>
                  {eficaciaDeadlineInfo.alertaSupervisao && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-800 dark:text-amber-200 border border-amber-500/50 animate-pulse">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Alerta de Supervisão {eficaciaDeadlineInfo.isProrrogado ? `(+${eficaciaDeadlineInfo.diasProrrogadosTotal}d prorrogados)` : '(15d iniciais ultrapassados)'}
                    </span>
                  )}
                </div>

                {showEficaciaEmailModal && (
                  <div
                    className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs"
                    onClick={() => setShowEficaciaEmailModal(false)}
                  >
                    <div
                      className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl p-5 space-y-4"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                        <div className="flex items-center gap-2">
                          <Mail className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                            Notificar Verificação da Eficácia ({record.numRegistro})
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowEficaciaEmailModal(false)}
                          aria-label="Fechar popup de e-mail"
                          className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="space-y-3 text-xs">
                        <div>
                          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                            Destinatário(s) (separados por vírgula)
                          </label>
                          <input
                            type="text"
                            value={eficaciaEmailTo}
                            onChange={(e) => setEficaciaEmailTo(e.target.value)}
                            placeholder="ex.: qualidade@capricorniocoffees.com.br, gestor@capricorniocoffees.com.br"
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                          />
                        </div>

                        <div>
                          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                            Assunto
                          </label>
                          <input
                            type="text"
                            value={eficaciaEmailSubject}
                            onChange={(e) => setEficaciaEmailSubject(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                          />
                        </div>

                        <div>
                          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                            Mensagem
                          </label>
                          <textarea
                            rows={7}
                            value={eficaciaEmailBody}
                            onChange={(e) => setEficaciaEmailBody(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-mono text-[11px]"
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            Ambiente webmail:
                          </span>
                          <select
                            value={eficaciaOutlookHost}
                            onChange={(e) => setEficaciaOutlookHost(e.target.value as 'office' | 'live')}
                            aria-label="Selecionar provedor Outlook Web"
                            className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                          >
                            <option value="office">Outlook Corporativo (outlook.office.com)</option>
                            <option value="live">Outlook Pessoal (outlook.live.com)</option>
                          </select>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                        <a
                          href={eficaciaEmailPreview.mailtoHref}
                          className="text-[11px] font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 underline underline-offset-2"
                        >
                          App padrão (mailto:)
                        </a>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={handleCopyEficaciaEmailMessage}
                            className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            {eficaciaEmailCopied ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{eficaciaEmailCopied ? 'Mensagem copiada!' : 'Copiar mensagem'}</span>
                          </button>

                          <a
                            href={eficaciaEmailPreview.outlookWebUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Abrir no Outlook Web</span>
                          </a>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {erroPrazoEficacia && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-semibold">
                  {erroPrazoEficacia}
                </div>
              )}

              {!isBloqueadaPorEncerramento && podeEditarTratamento && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Definição de Prazo Inicial (1 a 15 dias) */}
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 space-y-2">
                    <label className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                      Prazo Inicial (máximo 15 dias)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        max={15}
                        value={eficaciaDiasInput}
                        onChange={(e) => setEficaciaDiasInput(e.target.value)}
                        className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-900 dark:text-white"
                      />
                      <span className="text-xs text-slate-500">dias</span>
                      <button
                        type="button"
                        disabled={salvandoPrazoEficacia}
                        onClick={handleSalvarPrazoInicialEficacia}
                        className="ml-auto px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                      >
                        Definir Prazo
                      </button>
                    </div>
                  </div>

                  {/* Prorrogação (+1 a +15 dias com justificativa obrigatória — liberada apenas após vencimento do prazo inicial) */}
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        Prorrogar Prazo (até +15 dias pós-vencimento)
                      </label>
                    </div>
                    {!eficaciaDeadlineInfo.prazoInicialVencido ? (
                      <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5">
                        A prorrogação de até +15 dias com justificativa será liberada somente após o vencimento do prazo inicial.
                      </p>
                    ) : eficaciaDeadlineInfo.isProrrogado ? (
                      <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold">
                        Prorrogação pós-vencimento já utilizada (+{eficaciaDeadlineInfo.diasProrrogadosTotal} dia(s)). Não são permitidas novas prorrogações.
                      </p>
                    ) : eficaciaDeadlineInfo.podeProrrogar ? (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={1}
                            max={15}
                            value={prorrogacaoDiasInput}
                            onChange={(e) => setProrrogacaoDiasInput(e.target.value)}
                            className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-900 dark:text-white"
                          />
                          <span className="text-xs text-slate-500">dias extras</span>
                          <button
                            type="button"
                            disabled={salvandoPrazoEficacia}
                            onClick={handleProrrogarPrazoEficacia}
                            className="ml-auto px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                          >
                            Prorrogar Prazo
                          </button>
                        </div>
                        <textarea
                          rows={2}
                          value={prorrogacaoJustificativa}
                          onChange={(e) => setProrrogacaoJustificativa(e.target.value)}
                          placeholder="Justificativa obrigatória para prorrogação (mínimo 5 caracteres)..."
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                        />
                      </div>
                    ) : null}
                  </div>
                </div>
              )}

              {(record.eficacia?.prorrogacoes?.length || 0) > 0 && (
                <div className="pt-2 border-t border-slate-200 dark:border-slate-700 space-y-1.5">
                  <span className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">
                    Histórico de Prorrogações ({record.eficacia?.prorrogacoes?.length})
                  </span>
                  <div className="space-y-1">
                    {record.eficacia?.prorrogacoes?.map((pr, idx) => (
                      <div key={idx} className="text-xs p-2 rounded-lg bg-white/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          +{pr.diasProrrogados} dia(s) por {pr.usuario} • Novo limite: {formatLocalDateBr(pr.novoPrazo || '')}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400 italic">"{pr.justificativa}"</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-6 w-full">
              {/* Bloco 1 e 2: Grid Responsivo (2 colunas no Desktop / 1 no Mobile) */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Card Visual 1: A ação resolveu o problema? */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-bold text-slate-900 dark:text-white">
                      1. A ação resolveu o problema observado?
                    </label>
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${eficaciaRespSimNao === 'Sim' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' :
                      eficaciaRespSimNao === 'Parcialmente' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' :
                        'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                      }`}>
                      {eficaciaRespSimNao}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(['Sim', 'Parcialmente', 'Não'] as const).map(opcao => (
                      <button
                        key={opcao}
                        type="button"
                        disabled={statusAtual === 'ENCERRADA'}
                        onClick={() => {
                          setEficaciaRespSimNao(opcao);
                          triggerAutosave();
                        }}
                        className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${eficaciaRespSimNao === opcao
                          ? opcao === 'Sim'
                            ? 'bg-emerald-600 text-white shadow-md ring-2 ring-emerald-500/50'
                            : opcao === 'Parcialmente'
                              ? 'bg-amber-600 text-white shadow-md ring-2 ring-amber-500/50'
                              : 'bg-rose-600 text-white shadow-md ring-2 ring-rose-500/50'
                          : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                          }`}
                      >
                        {opcao === 'Sim' && <Check className="w-4 h-4" />}
                        {opcao === 'Não' && <X className="w-4 h-4" />}
                        {opcao === 'Parcialmente' && <AlertTriangle className="w-4 h-4" />}
                        <span>{opcao}</span>
                      </button>
                    ))}
                  </div>
                  {eficaciaRespSimNao !== 'Sim' && (
                    <div className="pt-1">
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-1">
                        Justificativa / Motivo de não ter resolvido plenamente:
                      </label>
                      <input
                        type="text"
                        disabled={statusAtual === 'ENCERRADA'}
                        value={eficaciaParecer}
                        onChange={(e) => {
                          setEficaciaParecer(e.target.value);
                          triggerAutosave();
                        }}
                        placeholder="Descreva por que a ação não foi 100% eficaz ou o que faltou..."
                        className="w-full p-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                  )}
                </div>

                {/* Card Visual 2: O problema voltou a ocorrer? */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-bold text-slate-900 dark:text-white">
                      2. O problema voltou a ocorrer após a execução das ações?
                    </label>
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${problemaVoltou === 'Não' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                      }`}>
                      {problemaVoltou}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {(['Não', 'Sim'] as const).map(opcao => (
                      <button
                        key={opcao}
                        type="button"
                        disabled={statusAtual === 'ENCERRADA'}
                        onClick={() => {
                          setProblemaVoltou(opcao);
                          triggerAutosave();
                        }}
                        className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${problemaVoltou === opcao
                          ? opcao === 'Não'
                            ? 'bg-emerald-600 text-white shadow-md ring-2 ring-emerald-500/50'
                            : 'bg-rose-600 text-white shadow-md ring-2 ring-rose-500/50'
                          : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                          }`}
                      >
                        {opcao === 'Não' ? <Check className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                        <span>{opcao === 'Não' ? 'Não (Sem reincidência)' : 'Sim (Houve reincidência)'}</span>
                      </button>
                    ))}
                  </div>
                  {problemaVoltou === 'Sim' && (
                    <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 space-y-1">
                      <div className="font-bold flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4 text-rose-600" />
                        <span>Atenção: A reincidência do problema classifica o tratamento como Ineficaz pelo SGQ.</span>
                      </div>
                      <p>Recomenda-se revisar a investigação de causa raiz e planejar novas ações corretivas.</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Seção 3: Evidências da Eficácia (Fotos e Links) — Largura Total */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 space-y-4 w-full">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <Camera className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>3. Evidências de Eficácia (Fotos e Links Comprobatórios)</span>
                </div>

                {/* Link de Evidência */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Link de Evidência / Relatório de Verificação (quando aplicável)
                  </label>
                  <input
                    type="text"
                    value={eficaciaEvidencia}
                    onChange={(e) => setEficaciaEvidencia(e.target.value)}
                    placeholder="https://drive... ou descrição da evidência"
                    className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
                  />
                </div>

                {/* Fotos de Evidência da Eficácia */}
                <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                      <ImageIcon className="w-4 h-4 text-emerald-600" />
                      <span>Fotos Comprobatórias (Opcional - até 5 fotos)</span>
                    </label>
                    <label className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 cursor-pointer flex items-center gap-1">
                      <Plus className="w-3.5 h-3.5" />
                      <span>Adicionar Foto</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf,.pdf"
                        multiple
                        className="hidden"
                        onChange={(e) => handleAdicionarFotosLocais(e, 'eficacia')}
                      />
                    </label>
                  </div>

                  {/* Área de Colar / Arrastar Imagens (Ctrl+V ou Botão Direito) */}
                  <div
                    contentEditable={fotosEficaciaArquivos.length < 5}
                    suppressContentEditableWarning
                    onPaste={(e) => handleColarFotosTratamento(e, 'eficacia')}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (e.dataTransfer?.files) {
                        handleAdicionarArquivosFotosLocais(Array.from(e.dataTransfer.files), 'eficacia');
                      }
                    }}
                    onDragOver={(e) => e.preventDefault()}
                    tabIndex={0}
                    className="p-2.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 bg-slate-50/50 dark:bg-slate-900/40 text-center cursor-pointer outline-none select-none text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-center gap-2"
                    title="Cole fotos com Ctrl+V ou Botão direito -> Colar"
                  >
                    <ClipboardPaste size={14} className="text-emerald-600 shrink-0" />
                    <span>Cole aqui fotos comprobatórias (<kbd className="px-1 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono text-[9px]">Ctrl + V</kbd> ou botão direito) ou arraste</span>
                  </div>

                  {fotosEficaciaArquivos.length > 0 && (
                    <div className="space-y-2 pt-2">
                      {fotosEficaciaArquivos.map((foto, fIdx) => (
                        <div key={fIdx} className="flex items-center gap-2 p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                          <img
                            src={foto.previewUrl}
                            alt="Prévia"
                            className="w-12 h-12 object-cover rounded-md border border-slate-300 dark:border-slate-600 shrink-0"
                          />
                          <div className="flex-1 space-y-1">
                            <div className="font-semibold text-slate-700 dark:text-slate-300 truncate">
                              {foto.file.name}
                            </div>
                            <input
                              type="text"
                              placeholder="Descrição opcional desta foto de eficácia..."
                              value={foto.descricao}
                              onChange={(e) => handleAtualizarDescricaoFotoLocal(fIdx, e.target.value, 'eficacia')}
                              className="w-full p-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoverFotoLocal(fIdx, 'eficacia')}
                            className="p-1 text-slate-400 hover:text-rose-500 rounded cursor-pointer"
                            title="Remover foto antes de salvar"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {enviandoFotosEficacia && (
                    <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300 font-semibold p-2 bg-emerald-50 dark:bg-emerald-950/60 rounded-lg">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{progressoFotoEficacia}</span>
                    </div>
                  )}

                  {/* Fotos já vinculadas à eficácia */}
                  {(() => {
                    const fotosEficacia = (record.evidencias || []).filter(e => e.etapa === 'validacao_eficacia');
                    if (fotosEficacia.length === 0) return null;
                    return (
                      <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
                        <span className="text-[11px] font-bold text-slate-500 block mb-1">Fotos Homologadas de Eficácia ({fotosEficacia.length}):</span>
                        <div className="flex flex-wrap gap-2">
                          {fotosEficacia.map((ev, evIdx) => (
                            <button
                              key={evIdx}
                              type="button"
                              onClick={() => setFotoZoom(ev)}
                              className="relative group rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 hover:ring-2 hover:ring-emerald-500 transition-all cursor-pointer"
                              title={ev.descricao || ev.nomeArquivo}
                            >
                              <img
                                src={obterNcAc2ThumbSrc(ev)}
                                alt={ev.nomeArquivo}
                                className="w-14 h-14 object-cover"
                              />
                              <div className="absolute inset-0 bg-slate-950/30 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                                <Eye className="w-4 h-4 text-white" />
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Seção 4: Fundamentação Técnica e Parecer de Eficácia — Largura Total */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 space-y-2 w-full">
                <label className="text-sm font-bold text-slate-900 dark:text-white block">
                  4. Fundamentação Técnica e Parecer de Eficácia
                </label>
                <p className="text-xs text-slate-500">
                  Descreva detalhadamente a avaliação dos resultados observados na prática após a implementação das ações.
                </p>
                <textarea
                  value={eficaciaParecer}
                  onChange={(e) => setEficaciaParecer(e.target.value)}
                  onBlur={handleCommitDraft}
                  rows={4}
                  placeholder="Descreva as constatações técnicas, medições ou evidências que fundamentam a eficácia das ações..."
                  className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={statusAtual === 'ENCERRADA'}
                  onClick={handleSalvarProgressoEficacia}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl font-semibold border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center space-x-1.5 cursor-pointer text-xs sm:text-sm"
                >
                  <Save className="w-4 h-4 text-emerald-600" />
                  <span>Salvar progresso</span>
                </button>
                <button
                  type="button"
                  disabled={statusAtual === 'ENCERRADA' || enviandoFotosEficacia}
                  onClick={handleSalvarEficacia}
                  className="w-full sm:w-auto px-6 py-2.5 rounded-xl font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white shadow-md flex items-center justify-center space-x-2 cursor-pointer text-xs sm:text-sm"
                >
                  {enviandoFotosEficacia ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>Gravar Avaliação de Eficácia</span>
                </button>
              </div>

              {/* DISPENSA FORMAL FUNDAMENTADA DE EFICÁCIA */}
              <div className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-amber-600" />
                    <span>Dispensa Formal Fundamentada de Eficácia</span>
                  </h4>
                  {record.dispensaEficacia && (
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300">
                      Dispensada Formalmente
                    </span>
                  )}
                </div>

                {record.gravidade === 'Crítica' ? (
                  <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-700/60 rounded-xl text-xs text-rose-800 dark:text-rose-300 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                    <div>
                      <span className="font-bold block">Bloqueio Estrito de Dispensa (SGQ):</span>
                      <span>Esta ocorrência possui Gravidade Crítica. Por diretriz institucional do SGQ, ocorrências críticas não admitem dispensa de eficácia e exigem validação comprobatória completa antes do encerramento.</span>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Caso a verificação prática seja tecnicamente dispensável (ex.: desvios simples ou contenções definitivas já comprovadas), informe a justificativa formal detalhada (mínimo de 15 caracteres) para homologar a dispensa.
                    </p>
                    <textarea
                      value={justificativaDispensaEficaciaTemp}
                      disabled={statusAtual === 'ENCERRADA'}
                      onChange={(e) => setJustificativaDispensaEficaciaTemp(e.target.value)}
                      rows={2}
                      placeholder="Justificativa formal fundamentada para a dispensa da verificação de eficácia (mínimo de 15 caracteres)..."
                      className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs disabled:opacity-60 disabled:cursor-not-allowed"
                    />
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={statusAtual === 'ENCERRADA'}
                        onClick={handleHomologarDispensaEficacia}
                        className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed text-white shadow-sm flex items-center space-x-1.5 cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                        <span>Homologar Dispensa Formal de Eficácia</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* =========================================================================
          ETAPA 6 — ENCERRAMENTO
         ========================================================================= */}
        {etapaVisualizacao === 6 && (
          <div className="bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-6">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                {isOM ? 'ETAPA 6 — CONCLUSÃO DA OPORTUNIDADE DE MELHORIA' : 'ETAPA 6 — ENCERRAMENTO DA NÃO CONFORMIDADE'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-500">
                {isOM
                  ? 'Podemos concluir a melhoria? Revise o resumo de todo o fluxo realizado e oficialize a conclusão.'
                  : 'Podemos concluir a NC? Revise o resumo de todo o tratamento realizado e oficialize o encerramento.'}
              </p>
            </div>
            {/* Feedback Visual de Edição / Bloqueio no Encerramento */}
            {isBloqueadaPorEncerramento ? (
              <div className="p-3.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 font-medium">
                <Lock className="w-4 h-4 text-slate-500 shrink-0" />
                <span>NC encerrada: alterações bloqueadas. Todos os registros estão em modo somente leitura.</span>
              </div>
            ) : !podeEditarTratamento ? (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-center gap-2.5 text-xs text-amber-800 dark:text-amber-200 font-medium">
                <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>Modo visualização: apenas o responsável pelo tratamento pode editar esta etapa.</span>
              </div>
            ) : null}

            {/* RESUMO CONSOLIDADO (6 ÁREAS OFICIAIS DE GOVERNANÇA) */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs sm:text-sm">
              {/* 1. Problema e Ocorrência */}
              <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1">
                <span className="font-bold text-slate-500 uppercase text-[10px]">1. Problema e Ocorrência</span>
                <p className="font-semibold text-slate-900 dark:text-white truncate">
                  {record.titulo || record.descricaoDesvio || 'Pendente / Não informado'}
                </p>
                <div className="text-xs text-slate-500 pt-1 truncate">
                  Setor: {record.departamento || record.setorEmitente || 'Não informado'} | Origem: {record.origem || 'Não informada'}
                </div>
              </div>

              {/* 2. Contenção */}
              <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1">
                <span className="font-bold text-slate-500 uppercase text-[10px]">2. Ação Imediata / Contenção</span>
                <p className={`font-semibold ${record.acaoImediataContencao ? 'text-slate-900 dark:text-white' : 'text-amber-600 dark:text-amber-400'}`}>
                  {record.acaoImediataContencao || 'Não concluído / Pendente de registro'}
                </p>
              </div>

              {/* 3. Causa Raiz */}
              <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1">
                <span className="font-bold text-slate-500 uppercase text-[10px]">3. Causa Raiz Identificada</span>
                <p className={`font-semibold ${causaRaizPrincipal || record.dispensaEficacia || nivelAtual === 'SIMPLES' ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-600 dark:text-amber-400'}`}>
                  {causaRaizPrincipal || (record.dispensaEficacia ? 'Dispensada formalmente (SGQ)' : (nivelAtual === 'SIMPLES' ? 'Investigação Simplificada' : 'Não concluído / Pendente de homologação'))}
                </p>
              </div>

              {/* 4. Ações 5W2H */}
              <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1">
                <span className="font-bold text-slate-500 uppercase text-[10px]">4. Ações 5W2H Realizadas</span>
                <p className={`font-semibold ${(record.planos5W2H && record.planos5W2H.length > 0) ? 'text-slate-900 dark:text-white' : 'text-amber-600 dark:text-amber-400'}`}>
                  {(record.planos5W2H && record.planos5W2H.length > 0)
                    ? `${record.planos5W2H.length} ação(ões) (${record.planos5W2H.filter(p => p.status === 'Concluído').length} concluída(s))`
                    : 'Pendente / Nenhuma ação registrada'}
                </p>
              </div>

              {/* 5. Eficácia */}
              <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1">
                <span className="font-bold text-slate-500 uppercase text-[10px]">5. Resultado da Eficácia</span>
                <p className="font-semibold text-slate-900 dark:text-white">
                  Status: <strong className={record.dispensaEficacia ? 'text-amber-600' : record.eficacia?.status === 'Eficaz' ? 'text-emerald-600' : record.eficacia?.status === 'Ineficaz' ? 'text-rose-600' : 'text-amber-600'}>
                    {record.dispensaEficacia ? 'Dispensado formalmente (SGQ)' : (record.eficacia?.status || 'Pendente / Não avaliada')}
                  </strong>
                </p>
                {record.dispensaEficacia ? (
                  <p className="text-xs text-amber-700 dark:text-amber-400 italic truncate">Justificativa: "{record.justificativaDispensaEficacia}"</p>
                ) : record.eficacia?.parecer ? (
                  <p className="text-xs text-slate-500 truncate">{record.eficacia.parecer}</p>
                ) : (
                  <p className="text-xs text-slate-400 italic">Parecer pendente</p>
                )}
              </div>

              {/* 6. Governança e SLA */}
              <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1">
                <span className="font-bold text-slate-500 uppercase text-[10px]">6. Governança e SLA</span>
                <p className="font-semibold text-slate-900 dark:text-white truncate">
                  Condutor: {record.assigned_user_name || record.responsavelTratamento || record.responsavelEtapaAtual || 'Pendente de atribuição'}
                </p>
                <div className="text-xs text-slate-500 pt-0.5 truncate">
                  Aberto por: {record.opened_by_name || record.emitente || 'Não informado'}
                </div>
                <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 truncate">
                  SLA 48h: {slaCalc.isClosed ? (slaCalc.isAtrasado ? 'Concluído com Atraso' : 'Concluído no Prazo') : (slaCalc.isAtrasado ? `Atrasado: ${slaCalc.formattedDelay}` : `${slaCalc.formattedRemaining}`)}
                </div>
              </div>
            </div>

            {/* PAINEL DE APROVAÇÃO FORMAL DA GESTÃO DA QUALIDADE (OBRIGATÓRIO PARA NC CRÍTICA) */}
            {(exigencias.requerAprovacaoFormal || record.aprovacao) && (
              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700 pb-3">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-teal-600" />
                      <span>Aprovação Formal da Gestão da Qualidade</span>
                      {exigencias.requerAprovacaoFormal ? (
                        <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-300 dark:border-rose-700">
                          Obrigatório para NC Crítica
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                          Opcional
                        </span>
                      )}
                    </h4>
                    <p className="text-xs text-slate-500">
                      O encerramento definitivo desta ocorrência crítica exige parecer formal homologado pela liderança técnica.
                    </p>
                  </div>
                  <div>
                    <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${record.aprovacao?.status === 'Aprovado'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-300'
                      : record.aprovacao?.status === 'Rejeitado'
                        ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300'
                      }`}>
                      {record.aprovacao?.status === 'Aprovado' ? '✓ Aprovado Formalmente' : record.aprovacao?.status === 'Rejeitado' ? '✕ Rejeitado' : '⏳ Aprovação Pendente'}
                    </span>
                  </div>
                </div>

                {statusAtual === 'ENCERRADA' ? (
                  <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                    <p>Aprovador: <strong>{record.aprovacao?.aprovador || 'Não informado'}</strong> | Data: <strong>{formatLocalDateBr(record.aprovacao?.dataAprovacao)}</strong></p>
                    {record.aprovacao?.parecer && <p className="italic bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">"{record.aprovacao.parecer}"</p>}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="font-semibold text-slate-700 dark:text-slate-300">Responsável pela Aprovação</label>
                        <input
                          type="text"
                          value={aprovadorNome}
                          onChange={(e) => setAprovadorNome(e.target.value)}
                          placeholder="Nome do aprovador / gestor"
                          className="w-full p-2.5 mt-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="font-semibold text-slate-700 dark:text-slate-300">Parecer Formal / Justificativa</label>
                        <input
                          type="text"
                          value={aprovacaoParecer}
                          onChange={(e) => setAprovacaoParecer(e.target.value)}
                          placeholder="Ex: Aprovado encerramento após eficácia comprovada"
                          className="w-full p-2.5 mt-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={salvandoAprovacao || !podeHomologarAprovacao}
                        onClick={() => handleSalvarAprovacaoFormal('Aprovado')}
                        className="px-4 py-2 rounded-xl text-xs font-bold bg-teal-600 hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed text-white shadow-sm flex items-center gap-1.5"
                      >
                        {salvandoAprovacao ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                        <span>{salvandoAprovacao ? 'Homologando...' : 'Homologar Aprovação Formal'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={salvandoAprovacao || !podeHomologarAprovacao}
                        onClick={() => handleSalvarAprovacaoFormal('Rejeitado')}
                        className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-100 hover:bg-rose-200 disabled:opacity-50 disabled:cursor-not-allowed text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-300 flex items-center gap-1.5"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Rejeitar Aprovação</span>
                      </button>
                    </div>
                    {!podeHomologarAprovacao && (
                      <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                        Apenas Administradores ou utilizadores com permissão de Qualidade/Liderança podem homologar a aprovação formal de NC Crítica.
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* BOTÃO DE ENCERRAMENTO */}
            {statusAtual === 'ENCERRADA' ? (
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 text-center space-y-2">
                <div className="inline-flex items-center gap-2 text-emerald-800 dark:text-emerald-200 font-bold text-base">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  {isOM ? 'Esta Oportunidade de Melhoria foi CONCLUÍDA oficialmente.' : 'Esta Não Conformidade foi ENCERRADA oficialmente.'}
                </div>
                <p className="text-xs text-slate-500">
                  Data da conclusão: {formatLocalDateBr(record.dataEncerramento)} por {record.atualizadoPor || record.emitente}.
                </p>
              </div>
            ) : (
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="text-xs text-slate-500">
                  {isOM
                    ? `A conclusão registrará automaticamente o usuário (${currentUserName}), data e hora no histórico de auditoria.`
                    : `O encerramento registrará automaticamente o usuário (${currentUserName}), data e hora no histórico de auditoria.`}
                </div>
                <button
                  onClick={handleEncerrarNc}
                  className="w-full sm:w-auto px-8 py-3.5 rounded-xl font-bold text-base bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg hover:shadow-xl transition-all flex items-center justify-center space-x-2 cursor-pointer"
                >
                  <Check className="w-5 h-5" />
                  <span>{isOM ? 'CONCLUIR MELHORIA' : 'ENCERRAR NC'}</span>
                </button>
              </div>
            )}
          </div>
        )}


        {/* HISTÓRICO DE ALTERAÇÕES E RASTREABILIDADE (REQUISITO OFICIAL) */}
        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm space-y-3">
          <div
            onClick={() => setIsHistoricoExpanded(prev => !prev)}
            className="flex items-center justify-between cursor-pointer select-none"
          >
            <div className="flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <History size={16} />
              </div>
              <div>
                <div className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                  <span>Histórico de Alterações e Responsabilidade</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 font-mono text-slate-600 dark:text-slate-400">
                    {timelineEntries.length} registro(s)
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  Rastreabilidade de quem editou cada parte do processo, transferências de condução e quando foi realizado.
                </p>
              </div>
            </div>
            <button
              type="button"
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              <ChevronDown size={18} className={`transform transition-transform ${isHistoricoExpanded ? 'rotate-180' : ''}`} />
            </button>
          </div>

          {isHistoricoExpanded && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 animate-fadeIn space-y-3">
              {/* Filtros do histórico */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setFiltroHistorico('TODOS')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${filtroHistorico === 'TODOS'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                >
                  Todos ({timelineEntries.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFiltroHistorico('EDICOES')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${filtroHistorico === 'EDICOES'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                >
                  Edições de Campos ({record.historicoAlteracoes?.length || 0})
                </button>
                <button
                  type="button"
                  onClick={() => setFiltroHistorico('PASSAGENS')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${filtroHistorico === 'PASSAGENS'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                >
                  Passagens de Condução ({record.historicoPassagens?.length || 0})
                </button>
              </div>

              {timelineFiltrada.length > 0 ? (
                <div className="space-y-2 max-h-72 overflow-y-auto overscroll-contain pr-1">
                  {timelineFiltrada.map((item) => (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
                    >
                      <div className="flex items-start gap-2">
                        {item.tipo === 'PASSAGEM' ? (
                          <ArrowRightLeft size={14} className="text-blue-500 mt-0.5 shrink-0" />
                        ) : (
                          <User size={14} className="text-emerald-600 mt-0.5 shrink-0" />
                        )}
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-slate-800 dark:text-slate-200">{item.titulo}</span>
                            <span className={`text-[10px] px-1.5 py-0.2 rounded font-semibold ${item.tipo === 'PASSAGEM'
                              ? 'bg-blue-100 dark:bg-blue-950/70 text-blue-800 dark:text-blue-300 border border-blue-300 dark:border-blue-700'
                              : 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300'
                              }`}>
                              {item.badge}
                            </span>
                          </div>
                          <p className="text-slate-600 dark:text-slate-400 text-[11px] mt-0.5">
                            {item.subtitulo}
                          </p>
                        </div>
                      </div>
                      <div className="text-[10px] font-mono text-slate-400 dark:text-slate-500 shrink-0 self-end sm:self-auto flex items-center gap-1">
                        <Clock size={11} />
                        <span>{new Date(item.dataHora).toLocaleString('pt-BR')}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 text-center text-xs text-slate-500 dark:text-slate-400 space-y-1">
                  <p>Nenhum registro encontrado para o filtro selecionado.</p>
                  <p className="text-[11px] text-slate-400">
                    Emitente original: <strong>{record.emitente}</strong> em {formatLocalDateBr(record.dataAbertura)}.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* MODAL / DRAWER INTEGRADO: CRIAR / EDITAR AÇÃO 5W2H */}
        <NcAc2Acao5W2HModal
          isOpen={isModalAcaoOpen}
          numRegistro={record.numRegistro}
          acaoEditandoId={acaoEditandoId}
          acaoWhat={acaoWhat}
          setAcaoWhat={setAcaoWhat}
          acaoWhy={acaoWhy}
          setAcaoWhy={setAcaoWhy}
          acaoWho={acaoWho}
          setAcaoWho={setAcaoWho}
          acaoWhenDeadline={acaoWhenDeadline}
          setAcaoWhenDeadline={setAcaoWhenDeadline}
          acaoWhere={acaoWhere}
          setAcaoWhere={setAcaoWhere}
          acaoHowMuch={acaoHowMuch}
          setAcaoHowMuch={setAcaoHowMuch}
          acaoPriority={acaoPriority}
          setAcaoPriority={setAcaoPriority}
          acaoStatusTemp={acaoStatusTemp}
          setAcaoStatusTemp={setAcaoStatusTemp}
          acaoEvidenciaTemp={acaoEvidenciaTemp}
          setAcaoEvidenciaTemp={setAcaoEvidenciaTemp}
          acaoHow={acaoHow}
          setAcaoHow={setAcaoHow}
          onClose={() => { setIsModalAcaoOpen(false); setAcaoEditandoId(null); }}
          onSave={handleCriarAcao5W2H}
        />

        {/* MODAL HOMOLOGADO: EXCLUSÃO DE AÇÃO 5W2H */}
        <NcAc2DeleteAcaoModal
          isOpen={modalDeleteAcaoConfirm.isOpen}
          numRegistro={record.numRegistro}
          acaoWhat={modalDeleteAcaoConfirm.acaoWhat}
          onClose={() => setModalDeleteAcaoConfirm({ isOpen: false, acaoId: '', acaoWhat: '' })}
          onConfirm={handleConfirmExcluirAcaoEfetivo}
        />
        {/* Modal React Homologado de Confirmação de Causa 6M (Substitui window.prompt) */}
        <NcAc2ConfirmarCausaModal
          isOpen={Boolean(confirmandoCausaItem)}
          onClose={() => setConfirmandoCausaItem(null)}
          causaTexto={confirmandoCausaItem?.causa || ''}
          categoria={confirmandoCausaItem?.categoria || ''}
          numRegistro={record.numRegistro}
          onConfirm={handleSalvarCausaConfirmadaComEvidencia}
        />

        {/* Modal de Emissão de Aditivo Formal de Retificação */}
        <NcAc2RetificacaoModal
          isOpen={isRetificacaoModalOpen}
          onClose={() => setIsRetificacaoModalOpen(false)}
          record={record}
          currentUserName={currentUserName}
          onSaveRetificacao={handleSaveRetificacao}
        />

        {/* Modal de Edição Administrativa do Autor ("Aberto por") */}
        <NcAc2EditarAutorModal
          isOpen={isModalEditarAutorOpen}
          onClose={() => setIsModalEditarAutorOpen(false)}
          record={record}
          isAdmin={isAdmin}
          onConfirm={handleConfirmarAlteracaoAutor}
        />

        {/* Modal de Edição Administrativa de SLA */}
        <NcAc2EditarSlaModal
          isOpen={isModalEditarSlaOpen}
          onClose={() => setIsModalEditarSlaOpen(false)}
          record={record}
          isAdmin={isAdmin}
          onConfirm={handleConfirmarAlteracaoSla}
        />


        {/* Modal de Ampliação de Foto de Evidência (Item 16) */}
        <NcAc2FotoZoomModal
          fotoZoom={fotoZoom}
          recordId={record.id}
          emitente={record.emitente}
          onClose={() => setFotoZoom(null)}
        />

        {/* MODAL RÁPIDO DE AGENDAMENTO DE REUNIÃO VINCULADA */}
        <NcAc2QuickMeetingModal
          isOpen={showQuickMeetingModal}
          numRegistro={record.numRegistro}
          quickTitulo={quickTitulo}
          setQuickTitulo={setQuickTitulo}
          quickData={quickData}
          setQuickData={setQuickData}
          quickHorario={quickHorario}
          setQuickHorario={setQuickHorario}
          quickLocal={quickLocal}
          setQuickLocal={setQuickLocal}
          quickPauta={quickPauta}
          setQuickPauta={setQuickPauta}
          reunioesDaOcorrencia={reunioesDaOcorrencia}
          onClose={() => setShowQuickMeetingModal(false)}
          onSubmit={handleSaveQuickMeeting}
        />

        {/* MODAL DE CONFIRMAÇÃO: ALTERAR NC PARA OM */}
        {isAlterarOmModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
            <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-indigo-500/20 text-indigo-400 flex items-center justify-center">
                    <ArrowRightLeft className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Alterar para Oportunidade de Melhoria (OM)</h3>
                    <p className="text-[11px] text-slate-400">
                      {formatNcAc2DisplayId(record.numRegistro, 'NC')} → {formatNcAc2DisplayId(record.numRegistro, 'OM')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => !isSalvandoAlteracaoOm && setIsAlterarOmModalOpen(false)}
                  aria-label="Fechar modal"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleConfirmarAlterarParaOM} className="p-5 space-y-4">
                <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3 text-xs text-indigo-200 flex items-start gap-2.5">
                  <Info className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                  <span>
                    O número <strong>#{String(record.numRegistro || '').replace(/\D+/g, '') || record.numRegistro}</strong> e a ordem na fila serão mantidos intactos; será exibido um aviso de que esta NC foi alterada para OM.
                  </span>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="motivo-alterar-om" className="block text-xs font-semibold text-slate-200">
                    Motivo da Alteração para Oportunidade de Melhoria <span className="text-rose-400">*</span>
                  </label>
                  <textarea
                    id="motivo-alterar-om"
                    rows={3}
                    required
                    value={motivoAlterarOm}
                    onChange={(e) => setMotivoAlterarOm(e.target.value)}
                    placeholder="Descreva a justificativa para reclassificar esta Não Conformidade como Oportunidade de Melhoria..."
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                  <button
                    type="button"
                    disabled={isSalvandoAlteracaoOm}
                    onClick={() => setIsAlterarOmModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-700 text-slate-300 hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSalvandoAlteracaoOm || motivoAlterarOm.trim().length < 3}
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isSalvandoAlteracaoOm ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                    <span>{isSalvandoAlteracaoOm ? 'Salvando...' : 'Confirmar Alteração para OM'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL DE VISUALIZAÇÃO DE ATA */}
        <NcAc2MeetingMinuteModal
          meeting={selectedMeetingForMinute}
          onClose={() => setSelectedMeetingForMinute(null)}
        />

      </div>
    );
  };
