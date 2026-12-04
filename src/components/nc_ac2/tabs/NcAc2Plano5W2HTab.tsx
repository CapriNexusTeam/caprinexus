// src/components/nc_ac2/tabs/NcAc2Plano5W2HTab.tsx
// Aba Oficial de Plano de Ação 5W2H e Verificação de Eficácia da NCAC 2 Integrada

import React, { useState, useMemo, useEffect } from 'react';
import { 
  NcAc2Record, 
  NcAc2Plano5W2HItem, 
  Plano5W2HPriority, 
  Plano5W2HStatus,
  NcAc2EficaciaStatus,
  NcAc2Status
} from '../../../types/ncAc2Types';
import { calculateRecordSla } from '../../../services/businessTimeService';
import { 
  Target, 
  Plus, 
  Trash2, 
  Edit2, 
  Calendar, 
  DollarSign, 
  MapPin, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  Search, 
  LayoutGrid, 
  List, 
  ShieldAlert, 
  UserCheck, 
  ArrowRight,
  FileCheck2,
  ShieldCheck,
  AlertCircle,
  RotateCcw,
  Layers,
  X,
  Building2,
  Check,
  FileText,
  Sparkles,
  Box,
  Cpu,
  Lock,
  Award,
  Link as LinkIcon,
  Loader2
} from 'lucide-react';
import { 
  addNcAc2Log, 
  getExigenciasCriticidade, 
  validarEncerramentoNc,
  isValidEvidenceUrl,
  formatEvidenceUrl,
  getLocalDateStr,
  formatLocalDateBr,
  isCausaRaizConfirmada,
  canApproveCriticalNc
} from '../../../services/ncAc2Data';
import { getOrigemBadge } from './NcAc2AnalisesTab';

interface NcAc2Plano5W2HTabProps {
  records: NcAc2Record[];
  activeRecordId: string | null;
  onSelectRecord: (id: string) => void;
  onSaveRecord: (record: NcAc2Record) => Promise<{ success: boolean; isRemoteConfirmed?: boolean; error?: string } | void> | void;
  onNavigateTab: (tab: 'visao_geral' | 'analises' | 'plano_5w2h' | 'lista_mestre' | 'sugestoes' | 'log') => void;
  onOpenDossieModal?: (record: NcAc2Record) => void;
  currentUser?: {
    name?: string;
    email?: string;
    role?: string;
  };
}

export const NcAc2Plano5W2HTab: React.FC<NcAc2Plano5W2HTabProps> = ({
  records,
  activeRecordId,
  onSelectRecord,
  onSaveRecord,
  onNavigateTab,
  onOpenDossieModal,
  currentUser
}) => {
  const currentUserName = currentUser?.name || currentUser?.email?.split('@')[0] || 'Gestor da Qualidade';
  const hojeStr = getLocalDateStr();

  // NC Selecionada
  const activeRecord = useMemo(() => {
    if (activeRecordId) {
      const found = records.find(r => r.id === activeRecordId);
      if (found) return found;
    }
    return records[0] || null;
  }, [records, activeRecordId]);

  // Filtros de visualização
  const [scopeFilter, setScopeFilter] = useState<'nc_ativa' | 'todas'>('nc_ativa');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [statusFilter, setStatusFilter] = useState<'TODOS' | Plano5W2HStatus>('TODOS');
  const [priorityFilter, setPriorityFilter] = useState<'TODAS' | Plano5W2HPriority>('TODAS');
  const [searchTerm, setSearchTerm] = useState('');

  // Modal 5W2H State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingActionId, setEditingActionId] = useState<string | null>(null);

  const [formWhat, setFormWhat] = useState('');
  const [formWhy, setFormWhy] = useState('');
  const [formWhere, setFormWhere] = useState('');
  const [formWhenStart, setFormWhenStart] = useState(hojeStr);
  const [formWhenDeadline, setFormWhenDeadline] = useState('');
  const [formWho, setFormWho] = useState('');
  const [formHow, setFormHow] = useState('');
  const [formHowMuch, setFormHowMuch] = useState<number | ''>(0);
  const [formPriority, setFormPriority] = useState<Plano5W2HPriority>('Média');
  const [formStatus, setFormStatus] = useState<Plano5W2HStatus>('Não Iniciado');
  const [formNotes, setFormNotes] = useState('');
  const [formEvidenciaConclusao, setFormEvidenciaConclusao] = useState('');
  const [formJustificativaConclusao, setFormJustificativaConclusao] = useState('');

  // Bloco de Eficácia State
  const [eficaciaStatus, setEficaciaStatus] = useState<NcAc2EficaciaStatus>(
    activeRecord?.eficacia?.status || 'Pendente'
  );
  const [eficaciaParecer, setEficaciaParecer] = useState(activeRecord?.eficacia?.parecer || '');
  const [eficaciaEvidencias, setEficaciaEvidencias] = useState(activeRecord?.eficacia?.evidencias || '');
  const [eficaciaSalvaMsg, setEficaciaSalvaMsg] = useState<string | null>(null);

  // Bloco de Aprovação Formal da Qualidade (para Críticas e Liderança)
  const [aprovacaoStatus, setAprovacaoStatus] = useState<'Pendente' | 'Aprovado' | 'Rejeitado' | 'NaoExigida'>(
    activeRecord?.aprovacao?.status || 'Pendente'
  );
  const [aprovacaoParecer, setAprovacaoParecer] = useState(activeRecord?.aprovacao?.parecer || '');
  const [aprovacaoSalvaMsg, setAprovacaoSalvaMsg] = useState<string | null>(null);

  // Estado de carregamento e proteção contra duplo clique
  const [isSavingEficacia, setIsSavingEficacia] = useState(false);

  // Modal de confirmação visual não-bloqueante para encerramento
  const [isConfirmarEncerramentoModalOpen, setIsConfirmarEncerramentoModalOpen] = useState(false);
  const [erroEncerramentoMsg, setErroEncerramentoMsg] = useState<string | null>(null);

  // Sincroniza Eficácia e Aprovação ao mudar a NC selecionada
  useEffect(() => {
    if (activeRecord) {
      setEficaciaStatus(activeRecord.eficacia?.status || 'Pendente');
      setEficaciaParecer(activeRecord.eficacia?.parecer || '');
      setEficaciaEvidencias(activeRecord.eficacia?.evidencias || '');
      setAprovacaoStatus(activeRecord.aprovacao?.status || 'Pendente');
      setAprovacaoParecer(activeRecord.aprovacao?.parecer || '');
      setEficaciaSalvaMsg(null);
      setAprovacaoSalvaMsg(null);
      setIsConfirmarEncerramentoModalOpen(false);
      setErroEncerramentoMsg(null);
    }
  }, [activeRecord?.id]);

  if (!activeRecord) {
    return (
      <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center">
          <Target size={28} />
        </div>
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Nenhuma ocorrência disponível para Plano de Ação 5W2H
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1">
            Os Planos de Ação 5W2H e as verificações de eficácia são criados diretamente vinculados às Não Conformidades reais cadastradas no sistema.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigateTab('visao_geral')}
          className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/20 transition cursor-pointer"
        >
          Ir para Visão Geral e Abrir NC
        </button>
      </div>
    );
  }

  // Lista de ações a exibir com cálculo dinâmico de atraso
  const displayedActions = useMemo(() => {
    let list: Array<NcAc2Plano5W2HItem & { parentRecord: NcAc2Record; isAtrasada: boolean; diasAtraso: number }> = [];

    const formatActionItem = (item: NcAc2Plano5W2HItem, parent: NcAc2Record) => {
      const isAtrasada = item.status !== 'Concluído' && !!item.whenDeadline && item.whenDeadline < hojeStr;
      let diasAtraso = 0;
      if (isAtrasada) {
        const diffMs = new Date(hojeStr).getTime() - new Date(item.whenDeadline).getTime();
        diasAtraso = Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24)));
      }
      return {
        ...item,
        parentRecord: parent,
        isAtrasada,
        diasAtraso
      };
    };

    if (scopeFilter === 'nc_ativa') {
      list = (activeRecord.planos5W2H || []).map(a => formatActionItem(a, activeRecord));
    } else {
      list = records.flatMap(r => (r.planos5W2H || []).map(a => formatActionItem(a, r)));
    }

    return list.filter(item => {
      if (statusFilter !== 'TODOS') {
        if (statusFilter === 'Atrasado' && !item.isAtrasada) return false;
        if (statusFilter !== 'Atrasado' && item.status !== statusFilter) return false;
      }
      if (priorityFilter !== 'TODAS' && item.priority !== priorityFilter) return false;
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const matchesWhat = item.what.toLowerCase().includes(term);
        const matchesWho = item.who.toLowerCase().includes(term);
        const matchesWhy = item.why.toLowerCase().includes(term);
        const matchesWhere = item.where.toLowerCase().includes(term);
        const matchesNC = item.parentRecord.numRegistro.toLowerCase().includes(term);
        if (!matchesWhat && !matchesWho && !matchesWhy && !matchesWhere && !matchesNC) return false;
      }
      return true;
    });
  }, [records, activeRecord, scopeFilter, statusFilter, priorityFilter, searchTerm, hojeStr]);

  // Contadores analíticos da NC ativa
  const contadoresNC = useMemo(() => {
    const planos = activeRecord.planos5W2H || [];
    let concluidas = 0;
    let atrasadas = 0;
    let emAndamento = 0;
    let custoTotal = 0;

    planos.forEach(p => {
      custoTotal += p.howMuch || 0;
      if (p.status === 'Concluído') concluidas++;
      else if (p.whenDeadline && p.whenDeadline < hojeStr) atrasadas++;
      else if (p.status === 'Em Andamento') emAndamento++;
    });

    return {
      total: planos.length,
      concluidas,
      atrasadas,
      emAndamento,
      custoTotal
    };
  }, [activeRecord, hojeStr]);

  // Abertura do Modal de Ação
  const handleOpenNewActionModal = () => {
    setEditingActionId(null);
    setFormWhat('');
    const causaRaizApurada = isCausaRaizConfirmada(activeRecord)
      ? (activeRecord.causaRaizFinal || 
         activeRecord.cincoPorques?.causaRaizFinal || 
         activeRecord.ishikawa?.cincoPorques?.causaRaizFinal || 
         activeRecord.ishikawa?.causaRaizConclusiva)
      : '';
    setFormWhy(causaRaizApurada ? `Eliminar causa raiz apurada: ${causaRaizApurada}` : '');
    setFormWhere(activeRecord.onde || 'Setor / Área Operacional');
    setFormWhenStart(hojeStr);
    const prazoFuturo = new Date();
    prazoFuturo.setDate(prazoFuturo.getDate() + 10);
    setFormWhenDeadline(prazoFuturo.toISOString().split('T')[0]);
    setFormWho(activeRecord.responsavelInicial || currentUserName);
    setFormHow('');
    setFormHowMuch(0);
    setFormPriority(activeRecord.gravidade === 'Crítica' ? 'Crítica' : 'Alta');
    setFormStatus('Não Iniciado');
    setFormNotes('');
    setFormEvidenciaConclusao('');
    setFormJustificativaConclusao('');
    setIsModalOpen(true);
  };

  const handleOpenEditActionModal = (action: NcAc2Plano5W2HItem) => {
    setEditingActionId(action.id);
    setFormWhat(action.what);
    setFormWhy(action.why);
    setFormWhere(action.where);
    setFormWhenStart(action.whenStart);
    setFormWhenDeadline(action.whenDeadline);
    setFormWho(action.who);
    setFormHow(action.how);
    setFormHowMuch(action.howMuch);
    setFormPriority(action.priority);
    setFormStatus(action.status);
    setFormNotes(action.observacoes || '');
    setFormEvidenciaConclusao(action.evidenciaConclusao || '');
    setFormJustificativaConclusao(action.justificativaConclusao || '');
    setIsModalOpen(true);
  };

  const handleSaveActionModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formWhat.trim() || !formWho.trim() || !formWhenDeadline) {
      alert('Preencha os campos obrigatórios (O quê, Quem e Prazo).');
      return;
    }

    if (formStatus === 'Concluído') {
      if (!formEvidenciaConclusao.trim() && !formJustificativaConclusao.trim()) {
        alert('Ações com status CONCLUÍDO devem obrigatoriamente possuir uma evidência de execução (link/laudo) ou uma justificativa técnica detalhada.');
        return;
      }
    }

    const planosAtuais = activeRecord.planos5W2H || [];
    let atualizados: NcAc2Plano5W2HItem[];

    if (editingActionId) {
      atualizados = planosAtuais.map(a => a.id === editingActionId ? {
        ...a,
        what: formWhat.trim(),
        why: formWhy.trim(),
        where: formWhere.trim(),
        whenStart: formWhenStart,
        whenDeadline: formWhenDeadline,
        who: formWho.trim(),
        how: formHow.trim(),
        howMuch: typeof formHowMuch === 'number' ? formHowMuch : 0,
        priority: formPriority,
        status: formStatus,
        concluidoEm: formStatus === 'Concluído' ? (a.concluidoEm || hojeStr) : undefined,
        observacoes: formNotes.trim() || undefined,
        evidenciaConclusao: formEvidenciaConclusao.trim() || undefined,
        justificativaConclusao: formJustificativaConclusao.trim() || undefined
      } : a);
    } else {
      const novaAcao: NcAc2Plano5W2HItem = {
        id: `5w2h-${Date.now()}`,
        what: formWhat.trim(),
        why: formWhy.trim(),
        where: formWhere.trim(),
        whenStart: formWhenStart,
        whenDeadline: formWhenDeadline,
        who: formWho.trim(),
        how: formHow.trim(),
        howMuch: typeof formHowMuch === 'number' ? formHowMuch : 0,
        priority: formPriority,
        status: formStatus,
        concluidoEm: formStatus === 'Concluído' ? hojeStr : undefined,
        observacoes: formNotes.trim() || undefined,
        evidenciaConclusao: formEvidenciaConclusao.trim() || undefined,
        justificativaConclusao: formJustificativaConclusao.trim() || undefined
      };
      atualizados = [...planosAtuais, novaAcao];
    }

    // Atualiza status da NC conforme o ciclo real das ações:
    // - Plano de Ação: após existir ao menos uma ação
    // - Em Execução: quando houver ação em andamento
    // - Aguardando Eficácia: quando 100% das ações estiverem concluídas
    let novoStatus: NcAc2Status = activeRecord.status || 'ABERTA';
    let novoStage = activeRecord.workflowStage;

    const temEmAndamento = atualizados.some(p => p.status === 'Em Andamento');
    const todosConcluidos = atualizados.length > 0 && atualizados.every(p => p.status === 'Concluído');

    if (activeRecord.status !== 'ENCERRADA') {
      if (todosConcluidos) {
        novoStatus = 'AGUARDANDO EFICÁCIA';
        novoStage = 'validacao_eficacia';
      } else if (temEmAndamento) {
        novoStatus = 'EM EXECUÇÃO';
        novoStage = 'execucao';
      } else if (atualizados.length > 0) {
        novoStatus = 'PLANO DE AÇÃO';
        novoStage = 'plano_5w2h';
      }
    }

    // F03: Se a ação está sendo marcada como concluída, exige evidência válida (não vazia) ou dispensa formal
    if (formStatus === 'Concluído' && !formEvidenciaConclusao.trim() && !formJustificativaConclusao.trim()) {
      alert('Bloqueio (F03): A conclusão de uma ação exige o preenchimento de evidência válida ou justificativa formal.');
      return;
    }

    // F02: Se uma nova ação está sendo inserida e já havia eficácia avaliada, invalidar para reavaliação
    let updatedEficacia = activeRecord.eficacia;
    if (!editingActionId && activeRecord.eficacia && activeRecord.eficacia.status && activeRecord.eficacia.status !== 'Pendente') {
      const historicoAtual = activeRecord.eficacia.historicoPareceres || [];
      const entradaHistorico = {
        data: activeRecord.eficacia.dataValidacao || hojeStr,
        responsavel: activeRecord.eficacia.responsavel || currentUserName,
        status: activeRecord.eficacia.status,
        parecer: activeRecord.eficacia.parecer,
        evidencias: activeRecord.eficacia.evidencias,
        motivoInvalidacao: `Nova ação inserida no 5W2H após parecer: "${formWhat}"`
      };
      updatedEficacia = {
        ...activeRecord.eficacia,
        status: 'Pendente',
        reavaliacaoNecessaria: true,
        motivoReavaliacao: `Nova ação corretiva ("${formWhat}") incluída. Eficácia técnica deve ser reavaliada após conclusão.`,
        historicoPareceres: [entradaHistorico, ...historicoAtual]
      };
    }

    // Registra evidência por etapa
    const evidenciasAtuais = activeRecord.evidencias || [];
    const novasEvidencias = [...evidenciasAtuais];
    if (formEvidenciaConclusao.trim()) {
      novasEvidencias.push({
        id: `evid-acao-${Date.now()}`,
        etapa: 'execucao',
        autor: currentUserName,
        dataHora: new Date().toISOString(),
        finalidade: `Evidência de conclusão da ação 5W2H: "${formWhat.slice(0, 45)}"`,
        urlOuDescricao: formEvidenciaConclusao.trim()
      });
    }

    const updatedRecord: NcAc2Record = {
      ...activeRecord,
      planos5W2H: atualizados,
      status: novoStatus,
      workflowStage: novoStage,
      eficacia: updatedEficacia,
      evidencias: novasEvidencias,
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUserName
    };

    onSaveRecord(updatedRecord);
    addNcAc2Log(
      editingActionId ? 'Alteração de Ação 5W2H' : 'Criação de Plano de Ação',
      `Ação 5W2H ${editingActionId ? 'atualizada' : 'registrada'} em ${activeRecord.numRegistro}`,
      `Ação: "${formWhat}". Status: ${formStatus}. Responsável: ${formWho}. Prazo: ${formWhenDeadline}.${formEvidenciaConclusao ? ` Evidência anexada.` : ''}`,
      currentUserName,
      activeRecord.id
    );

    setIsModalOpen(false);
  };

  // Modal homologado de confirmação de exclusão de ação 5W2H
  const [modalDeleteAcaoConfirm, setModalDeleteAcaoConfirm] = useState<{
    isOpen: boolean;
    actionId: string;
    parentRecord: NcAc2Record | null;
    actionDesc: string;
  }>({
    isOpen: false,
    actionId: '',
    parentRecord: null,
    actionDesc: ''
  });

  // Modal homologado de reabertura por ineficácia
  const [isConfirmReabrirIneficazOpen, setIsConfirmReabrirIneficazOpen] = useState(false);

  const handleDeleteAction = (actionId: string, parentRecord: NcAc2Record) => {
    // F06 / F01: Bloqueio estrito de exclusão em NC encerrada
    if (parentRecord.status === 'ENCERRADA' || parentRecord.workflowStage === 'encerrada') {
      alert('Bloqueio SGQ (F01 / F06): Não é permitido excluir ações de uma Não Conformidade já encerrada.');
      return;
    }

    const acaoRemovida = (parentRecord.planos5W2H || []).find(a => a.id === actionId);
    setModalDeleteAcaoConfirm({
      isOpen: true,
      actionId,
      parentRecord,
      actionDesc: acaoRemovida?.what || actionId
    });
  };

  const handleConfirmDeleteAcaoEfetivo = () => {
    const { actionId, parentRecord } = modalDeleteAcaoConfirm;
    if (!parentRecord) return;

    const acaoRemovida = (parentRecord.planos5W2H || []).find(a => a.id === actionId);
    const atualizados = (parentRecord.planos5W2H || []).filter(a => a.id !== actionId);
    let novoStatus = parentRecord.status;
    let novoStage = parentRecord.workflowStage;

    if ((parentRecord.status as string) !== 'ENCERRADA') {
      if (atualizados.length === 0) {
        novoStatus = 'EM ANÁLISE';
        novoStage = 'analise_causa';
      } else {
        const temEmAndamento = atualizados.some(p => p.status === 'Em Andamento');
        const todosConcluidos = atualizados.every(p => p.status === 'Concluído');
        if (todosConcluidos) {
          novoStatus = 'AGUARDANDO EFICÁCIA';
          novoStage = 'validacao_eficacia';
        } else if (temEmAndamento) {
          novoStatus = 'EM EXECUÇÃO';
          novoStage = 'execucao';
        } else {
          novoStatus = 'PLANO DE AÇÃO';
          novoStage = 'plano_5w2h';
        }
      }
    }

    const updatedRecord: NcAc2Record = {
      ...parentRecord,
      planos5W2H: atualizados,
      status: novoStatus,
      workflowStage: novoStage,
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUserName
    };

    onSaveRecord(updatedRecord);
    addNcAc2Log(
      'Exclusão de Ação 5W2H',
      `Ação removida da ${parentRecord.numRegistro}`,
      `Ação: "${acaoRemovida?.what || actionId}". Responsável: ${acaoRemovida?.who || 'N/A'}. Ação excluída por ${currentUserName}.`,
      currentUserName,
      parentRecord.id
    );

    setModalDeleteAcaoConfirm({ isOpen: false, actionId: '', parentRecord: null, actionDesc: '' });
  };

  // ---------------------------------------------------------------------------
  // VERIFICAÇÃO DE EFICÁCIA (FLUXO CONFORME ITEM 11 DO PROMPT)
  // ---------------------------------------------------------------------------
  const handleSalvarApenasEficacia = async () => {
    if (isSavingEficacia) return;

    const totalPlanos = activeRecord.planos5W2H?.length || 0;
    const concluidosPlanos = activeRecord.planos5W2H?.filter(p => p.status === 'Concluído').length || 0;
    const atrasadosPlanos = activeRecord.planos5W2H?.filter(p => p.status !== 'Concluído' && p.whenDeadline && p.whenDeadline < hojeStr).length || 0;

    if (totalPlanos === 0) {
      alert('Bloqueio: É necessário cadastrar ao menos uma ação no Plano 5W2H antes de validar a eficácia.');
      return;
    }
    if (concluidosPlanos < totalPlanos || atrasadosPlanos > 0) {
      alert(`Bloqueio: A verificação de eficácia exige que 100% das ações obrigatórias estejam concluídas sem atrasos.\n\nAções concluídas: ${concluidosPlanos}/${totalPlanos}.${atrasadosPlanos > 0 ? `\nAções vencidas: ${atrasadosPlanos}.` : ''}`);
      return;
    }

    try {
      setIsSavingEficacia(true);

      const evidenciasAtuais = activeRecord.evidencias || [];
      const novasEvidencias = [...evidenciasAtuais];
      if (eficaciaEvidencias.trim()) {
        novasEvidencias.push({
          id: `evid-ef-${Date.now()}`,
          etapa: 'validacao_eficacia',
          autor: currentUserName,
          dataHora: new Date().toISOString(),
          finalidade: 'Evidência da verificação de eficácia técnica',
          urlOuDescricao: eficaciaEvidencias.trim()
        });
      }

      const updatedRecord: NcAc2Record = {
        ...activeRecord,
        eficacia: {
          status: eficaciaStatus,
          dataValidacao: hojeStr,
          responsavel: currentUserName,
          parecer: eficaciaParecer.trim() || undefined,
          evidencias: eficaciaEvidencias.trim() || undefined
        },
        aprovacao: aprovacaoStatus !== 'Pendente' || aprovacaoParecer.trim() ? {
          status: aprovacaoStatus,
          aprovador: activeRecord.aprovacao?.aprovador || currentUserName,
          dataAprovacao: activeRecord.aprovacao?.dataAprovacao || hojeStr,
          parecer: aprovacaoParecer.trim() || activeRecord.aprovacao?.parecer || undefined
        } : activeRecord.aprovacao,
        status: 'AGUARDANDO EFICÁCIA',
        workflowStage: 'validacao_eficacia',
        evidencias: novasEvidencias,
        atualizadoEm: new Date().toISOString(),
        atualizadoPor: currentUserName
      };

      onSaveRecord(updatedRecord);
      addNcAc2Log(
        'Verificação de Eficácia',
        `Parecer de eficácia atualizado para ${activeRecord.numRegistro}`,
        `Status: ${eficaciaStatus}. Parecer: "${eficaciaParecer || 'Sem parecer'}".`,
        currentUserName,
        activeRecord.id
      );

      setEficaciaSalvaMsg('Parecer de eficácia e dados salvos com sucesso!');
      setTimeout(() => setEficaciaSalvaMsg(null), 4000);
    } catch (err: any) {
      console.error('Erro ao salvar eficácia:', err);
      alert('Ocorreu um erro ao salvar o parecer de eficácia. Os dados preenchidos foram preservados na tela.');
    } finally {
      setIsSavingEficacia(false);
    }
  };

  // ABRIR CONFIRMAÇÃO DE ENCERRAMENTO COM VERIFICAÇÃO PRELIMINAR DE BLOQUEIOS
  const handleEncerrarPorEficacia = () => {
    if (isSavingEficacia) return;
    setErroEncerramentoMsg(null);

    if (!eficaciaParecer.trim()) {
      alert('Por favor, informe o parecer técnico conclusivo antes de encerrar a Não Conformidade.');
      return;
    }

    // 1. Simula o registro proposto com eficácia e aprovação combinadas para validação contra regras de criticidade
    const registroParaValidar: NcAc2Record = {
      ...activeRecord,
      eficacia: {
        status: 'Eficaz',
        dataValidacao: hojeStr,
        responsavel: currentUserName,
        parecer: eficaciaParecer.trim(),
        evidencias: eficaciaEvidencias.trim() || undefined
      },
      aprovacao: activeRecord.aprovacao || (aprovacaoStatus === 'Aprovado' ? {
        status: 'Aprovado',
        aprovador: currentUserName,
        dataAprovacao: hojeStr,
        parecer: aprovacaoParecer.trim() || undefined
      } : undefined)
    };

    // 2. Executa a validação de bloqueios
    const validacao = validarEncerramentoNc(registroParaValidar);

    if (!validacao.podeEncerrar) {
      alert(
        `BLOQUEIO DE ENCERRAMENTO (SGQ CAPRI NEXUS):\n\n` +
        `Esta Não Conformidade (${activeRecord.numRegistro} - Gravidade: ${activeRecord.gravidade}) possui critérios obrigatórios não atendidos:\n\n` +
        validacao.bloqueios.map((b, i) => `${i + 1}. ${b}`).join('\n') +
        `\n\nPróxima Ação: ${validacao.proximaAcao}`
      );
      return;
    }

    // Abre o modal visual dedicado de confirmação segura
    setIsConfirmarEncerramentoModalOpen(true);
  };

  // EXECUÇÃO DEFINITIVA DO ENCERRAMENTO APÓS CONFIRMAÇÃO DO USUÁRIO
  const handleConfirmarEncerramentoDefinitivo = async () => {
    if (isSavingEficacia) return;

    try {
      setIsSavingEficacia(true);
      setErroEncerramentoMsg(null);

      const evidenciasAtuais = activeRecord.evidencias || [];
      const novasEvidencias = [...evidenciasAtuais];
      if (eficaciaEvidencias.trim()) {
        novasEvidencias.push({
          id: `evid-ef-${Date.now()}`,
          etapa: 'validacao_eficacia',
          autor: currentUserName,
          dataHora: new Date().toISOString(),
          finalidade: 'Evidência conclusiva de encerramento de Não Conformidade',
          urlOuDescricao: eficaciaEvidencias.trim()
        });
      }

      // Tratamento estrito de Aprovação Formal segundo regras do SGQ por criticidade
      const exigencias = getExigenciasCriticidade(activeRecord.gravidade || 'Média');
      let finalAprovacao: NcAc2Record['aprovacao'] = undefined;

      if (activeRecord.aprovacao && activeRecord.aprovacao.status === 'Aprovado') {
        // Preserva a aprovação real legitimamente realizada e gravada
        finalAprovacao = activeRecord.aprovacao;
      } else if (aprovacaoStatus === 'Aprovado' && aprovacaoParecer.trim()) {
        // Usuário preencheu explicitamente uma decisão de aprovação nesta sessão
        finalAprovacao = {
          status: 'Aprovado',
          aprovador: currentUserName,
          dataAprovacao: hojeStr,
          parecer: aprovacaoParecer.trim()
        };
      } else if (!exigencias.requerAprovacaoFormal) {
        // Para Baixa / Média onde a aprovação formal não é exigida, sinaliza explicitamente como Não Exigida
        finalAprovacao = {
          status: 'NaoExigida',
          parecer: `Aprovação formal de liderança não exigida pelo SGQ para criticidade ${activeRecord.gravidade || 'Média'}.`
        };
      } else {
        // Crítica/Alta onde aprovação era obrigatória: mantém o que houver sem inventar aprovação
        finalAprovacao = activeRecord.aprovacao;
      }

      const nowIso = new Date().toISOString();
      const finalSla = calculateRecordSla({
        ...activeRecord,
        closed_at: nowIso,
        dataEncerramento: hojeStr,
        status: 'ENCERRADA',
        statusGeral: 'Concluído'
      }, new Date(nowIso));

      const updatedRecord: NcAc2Record = {
        ...activeRecord,
        status: 'ENCERRADA',
        workflowStage: 'encerrada',
        statusGeral: 'Concluído',
        dataEncerramento: hojeStr,
        encerradoPor: currentUserName,
        closed_at: nowIso,
        closed_by_name: currentUserName,
        sla_status: finalSla.slaStatus,
        sla_tempo_util_minutos: finalSla.tempoUtilMinutos,
        sla_atraso_minutos: finalSla.atrasoMinutos,
        sla_situacao_final: finalSla.situacaoFinal,
        evidencias: novasEvidencias,
        eficacia: {
          status: 'Eficaz',
          dataValidacao: hojeStr,
          responsavel: currentUserName,
          parecer: eficaciaParecer.trim(),
          evidencias: eficaciaEvidencias.trim() || undefined
        },
        aprovacao: finalAprovacao,
        atualizadoEm: nowIso,
        atualizadoPor: currentUserName
      };

      onSaveRecord(updatedRecord);
      const aprovInfoMsg = finalAprovacao?.status === 'Aprovado' 
        ? `Aprovador: ${finalAprovacao.aprovador}. Parecer: "${finalAprovacao.parecer}"`
        : finalAprovacao?.status === 'NaoExigida'
        ? `Aprovação formal da liderança não exigida (Criticidade ${activeRecord.gravidade}).`
        : `Aprovação formal: ${finalAprovacao?.status || 'Pendente'}`;

      addNcAc2Log(
        'Encerramento de NC',
        `Não Conformidade ${activeRecord.numRegistro} ENCERRADA com sucesso`,
        `Gravidade: ${activeRecord.gravidade}. Eficácia conclusiva atestada por ${currentUserName}. ${aprovInfoMsg}`,
        currentUserName,
        activeRecord.id
      );

      if (finalAprovacao?.status === 'Aprovado') {
        setAprovacaoStatus('Aprovado');
        setAprovacaoSalvaMsg('Aprovação da liderança registrada com sucesso.');
      } else if (finalAprovacao?.status === 'NaoExigida') {
        setAprovacaoStatus('Pendente');
        setAprovacaoSalvaMsg('Aprovação formal não exigida pelo SGQ para esta criticidade.');
      }
      setEficaciaStatus('Eficaz');
      setEficaciaSalvaMsg('Não Conformidade encerrada com sucesso!');
      setIsConfirmarEncerramentoModalOpen(false);

      // Transição suave para a Visão Geral com delay imperceptível para fechar o modal
      setTimeout(() => {
        onNavigateTab('visao_geral');
      }, 350);
    } catch (err: any) {
      console.error('Erro ao encerrar NC:', err);
      setErroEncerramentoMsg('Falha ao registrar o encerramento da Não Conformidade. Verifique a conexão e tente novamente.');
    } finally {
      setIsSavingEficacia(false);
    }
  };

  // Salvar Aprovação Formal da Qualidade (Liderança / SGQ)
  const handleSalvarAprovacao = async (decisao: 'Aprovado' | 'Rejeitado') => {
    if (isSavingEficacia) return;
    if (!canApproveCriticalNc(currentUser)) {
      alert('Sem permissão: apenas Administradores ou Aprovadores de Qualidade/Liderança podem homologar a aprovação formal de NC Crítica.');
      return;
    }

    try {
      setIsSavingEficacia(true);
      setAprovacaoStatus(decisao);

      const nowIso = new Date().toISOString();
      const parecerFinal = aprovacaoParecer.trim() || undefined;

      const evidenciasAtuais = activeRecord.evidencias || [];
      const novasEvidencias = [...evidenciasAtuais];
      if (eficaciaEvidencias.trim()) {
        novasEvidencias.push({
          id: `evid-aprov-${Date.now()}`,
          etapa: 'validacao_eficacia',
          autor: currentUserName,
          dataHora: nowIso,
          finalidade: 'Evidência anexada durante a aprovação formal de eficácia',
          urlOuDescricao: eficaciaEvidencias.trim()
        });
      }

      // Preservar e persistir atomicamente eficácia + aprovação
      const updatedRecord: NcAc2Record = {
        ...activeRecord,
        evidencias: novasEvidencias,
        aprovacao: {
          status: decisao,
          aprovador: currentUserName,
          dataAprovacao: hojeStr,
          parecer: parecerFinal
        },
        aprovacaoFormalStatus: decisao === 'Aprovado' ? 'APROVADA' : 'REJEITADA',
        aprovadoPor: currentUserName,
        parecerFormal: parecerFinal || (decisao === 'Aprovado' ? 'Aprovado formalmente para encerramento.' : 'Encerramento rejeitado.'),
        dataAprovacaoFormal: nowIso,
        eficacia: {
          status: eficaciaStatus,
          dataValidacao: hojeStr,
          responsavel: currentUserName,
          parecer: eficaciaParecer.trim() || activeRecord.eficacia?.parecer || undefined,
          evidencias: eficaciaEvidencias.trim() || activeRecord.eficacia?.evidencias || undefined
        },
        atualizadoEm: nowIso,
        atualizadoPor: currentUserName
      } as NcAc2Record;

      const saveRes = await onSaveRecord(updatedRecord);
      if (saveRes && saveRes.success === false) {
        alert(`Erro ao gravar aprovação formal no servidor: ${saveRes.error || 'Falha de sincronização com o Turso.'}`);
        return;
      }
      addNcAc2Log(
        'Aprovação da Qualidade',
        `Ocorrência ${activeRecord.numRegistro}: Parecer da liderança definido como "${decisao}"`,
        `Aprovador: ${currentUserName}. Decisão: ${decisao}. Eficácia vinculada: ${eficaciaStatus}. Parecer: "${aprovacaoParecer || 'Sem parecer adicional'}".`,
        currentUserName,
        activeRecord.id
      );

      const msg = decisao === 'Aprovado' 
        ? 'Aprovação formal salva com sucesso! Parecer e eficácia persistidos.'
        : 'Registro de reprovação salvo com sucesso.';
      setAprovacaoSalvaMsg(msg);
      setTimeout(() => setAprovacaoSalvaMsg(null), 4000);
    } catch (err: any) {
      console.error('Erro ao salvar aprovação:', err);
      alert('Ocorreu um erro ao salvar a aprovação. Os campos digitados foram preservados.');
    } finally {
      setIsSavingEficacia(false);
    }
  };

  // FLUXO: Ineficaz → Reabrir / Gerar Nova Ação
  const handleReabrirPorIneficacia = () => {
    if (isSavingEficacia) return;
    setIsConfirmReabrirIneficazOpen(true);
  };

  const executarReaberturaPorIneficaciaEfetiva = async () => {
    setIsConfirmReabrirIneficazOpen(false);
    try {
      setIsSavingEficacia(true);

      const updatedRecord: NcAc2Record = {
        ...activeRecord,
        status: 'EM EXECUÇÃO',
        workflowStage: 'plano_5w2h',
        statusGeral: 'Em Andamento',
        eficacia: {
          status: 'Ineficaz',
          dataValidacao: hojeStr,
          responsavel: currentUserName,
          parecer: eficaciaParecer.trim() || 'Ação anterior ineficaz. Reabertura para novas contramedidas.',
          evidencias: eficaciaEvidencias.trim() || undefined
        },
        atualizadoEm: new Date().toISOString(),
        atualizadoPor: currentUserName
      };

      onSaveRecord(updatedRecord);
      addNcAc2Log(
        'Reabertura por Ineficácia',
        `Ocorrência ${activeRecord.numRegistro} REABERTA após teste de eficácia negativo`,
        `Parecer: "${eficaciaParecer || 'Reabertura de ciclo'}". Retornada para elaboração de novas ações corretivas.`,
        currentUserName,
        activeRecord.id
      );

      handleOpenNewActionModal();
    } catch (err: any) {
      console.error('Erro ao reabrir por ineficácia:', err);
      alert('Falha ao reabrir a ocorrência. Tente novamente.');
    } finally {
      setIsSavingEficacia(false);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* BARRA SUPERIOR: SELETOR DE ESCOPO + CONTROLES */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        
        {/* Alternador de Escopo */}
        <div className="flex items-center space-x-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700">
          <button
            type="button"
            onClick={() => setScopeFilter('nc_ativa')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              scopeFilter === 'nc_ativa'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Target className="w-4 h-4" />
            <span>Ações da NC Selecionada</span>
          </button>

          <button
            type="button"
            onClick={() => setScopeFilter('todas')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              scopeFilter === 'todas'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Todas as Ações (Macro)</span>
          </button>
        </div>

        {/* Seletor de NC Selecionada e Botão de Nova Ação */}
        <div className="flex items-center space-x-3">
          {scopeFilter === 'nc_ativa' && (
            <select
              value={activeRecord.id}
              onChange={(e) => onSelectRecord(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 text-xs font-bold focus:ring-2 focus:ring-emerald-500 outline-none max-w-[260px] sm:max-w-xs truncate"
            >
              {records.map(rec => (
                <option key={rec.id} value={rec.id}>
                  {rec.numRegistro} - {rec.titulo || rec.descricaoDesvio.slice(0, 30)}
                </option>
              ))}
            </select>
          )}

          {/* O botão de criar nova ação fica desabilitado para NCs já encerradas */}
          {activeRecord.status !== 'ENCERRADA' ? (
            <button
              type="button"
              onClick={handleOpenNewActionModal}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-bold flex items-center space-x-2 shadow-lg shadow-emerald-600/20 transition-all whitespace-nowrap cursor-pointer"
              title="Criar nova ação 5W2H vinculada à ocorrência"
            >
              <Plus className="w-4 h-4" />
              <span>Criar ação 5W2H</span>
            </button>
          ) : (
            <span className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 text-xs font-bold flex items-center gap-1.5 border border-slate-200 dark:border-slate-700">
              <Lock className="w-3.5 h-3.5 text-slate-400" />
              <span>NC Encerrada (Modo Consulta)</span>
            </span>
          )}
        </div>
      </div>

      {/* PAINEL INFORMATIVO DA NC ATIVA */}
      {scopeFilter === 'nc_ativa' && (() => {
        const origemInfo = getOrigemBadge(activeRecord.origem);
        const causaConfirmada = isCausaRaizConfirmada(activeRecord);
        const causaRaizApurada = causaConfirmada
          ? (activeRecord.causaRaizFinal || 
             activeRecord.cincoPorques?.causaRaizFinal || 
             activeRecord.ishikawa?.cincoPorques?.causaRaizFinal || 
             activeRecord.ishikawa?.causaRaizConclusiva)
          : '';
        const metodoOrigem = activeRecord.cincoPorques?.causaRaizFinal ? '5 Porquês' : (activeRecord.ishikawa?.categoriaPrincipal || '6M Ishikawa');

        return (
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400">
                    {activeRecord.numRegistro}
                  </span>
                  <span className="text-slate-400">•</span>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    {activeRecord.titulo}
                  </h4>

                  {/* Badge da Origem da Ocorrência */}
                  <span 
                    className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold border flex items-center gap-1.5 ${origemInfo.bgColor} ${origemInfo.textColor} ${origemInfo.borderColor}`}
                    title={origemInfo.desc}
                  >
                    <span>Origem:</span>
                    <strong>{origemInfo.label}</strong>
                  </span>

                  {(() => {
                    const temCausa = causaConfirmada;
                    const totalPlanos = activeRecord.planos5W2H?.length || 0;
                    const st = (temCausa && totalPlanos === 0 && activeRecord.status !== 'ENCERRADA')
                      ? 'Aguardando Plano de Ação'
                      : (activeRecord.status || 'ABERTA');

                    return (
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        st === 'Aguardando Plano de Ação' ? 'bg-purple-100 text-purple-900 dark:bg-purple-950/80 dark:text-purple-200 border border-purple-300 font-extrabold animate-pulse' :
                        st === 'ABERTA' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' :
                        st === 'EM ANÁLISE' || st === 'EM INVESTIGAÇÃO' ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300' :
                        st === 'PLANO DE AÇÃO' ? 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300' :
                        st === 'EM EXECUÇÃO' ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300' :
                        st === 'AGUARDANDO EFICÁCIA' ? 'bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300' :
                        'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      }`}>
                        {st}
                      </span>
                    );
                  })()}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-2">
                  <strong>Desvio:</strong> {activeRecord.descricaoDesvio}
                </p>
              </div>

              {/* Badges de Contagem */}
              <div className="flex flex-wrap items-center gap-2 text-xs shrink-0">
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold text-slate-700 dark:text-slate-300">
                  Total: {contadoresNC.total}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950/50 font-bold text-emerald-700 dark:text-emerald-300">
                  Concluídas: {contadoresNC.concluidas}
                </span>
                <span className={`px-2.5 py-1 rounded-lg font-bold ${
                  contadoresNC.atrasadas > 0 ? 'bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 animate-pulse' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                }`}>
                  Atrasadas: {contadoresNC.atrasadas}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-blue-100 dark:bg-blue-950/50 font-bold text-blue-700 dark:text-blue-300">
                  Em Andamento: {contadoresNC.emAndamento}
                </span>
              </div>
            </div>

            {/* Linha de Rastreabilidade Operacional */}
            <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-slate-500">
              {activeRecord.empresaOrigem && (
                <span className="flex items-center gap-1 bg-slate-50 dark:bg-slate-800/60 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                  <Building2 className="w-3 h-3 text-indigo-500" />
                  <span>Empresa: <strong>{activeRecord.empresaOrigem}</strong></span>
                </span>
              )}
              {activeRecord.onde && (
                <span className="flex items-center gap-1 bg-slate-50 dark:bg-slate-800/60 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                  <Target className="w-3 h-3 text-emerald-500" />
                  <span>Local: <strong>{activeRecord.onde}</strong></span>
                </span>
              )}
              {activeRecord.lote && (
                <span className="flex items-center gap-1 bg-slate-50 dark:bg-slate-800/60 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                  <Box className="w-3 h-3 text-amber-500" />
                  <span>Lote: <strong>{activeRecord.lote}</strong></span>
                </span>
              )}
              {activeRecord.acaoImediataContencao && (
                <span className="flex items-center gap-1 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 rounded text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  <span>Contenção Imediata: <strong>{activeRecord.acaoImediataContencao}</strong></span>
                </span>
              )}
            </div>

            {/* CARD DO STATUS DA ANÁLISE DE CAUSA RAIZ */}
            {causaRaizApurada ? (
              <div className="p-3.5 rounded-xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="space-y-0.5">
                  <span className="text-[10px] uppercase font-black text-purple-700 dark:text-purple-300 flex items-center gap-1">
                    <Sparkles size={12} className="text-purple-600" /> Causa Raiz Homologada ({metodoOrigem})
                  </span>
                  <p className="font-extrabold text-slate-900 dark:text-slate-100 text-xs sm:text-sm">
                    "{causaRaizApurada}"
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    O Plano 5W2H abaixo deve atacar diretamente a eliminação desta causa para impedir a reincidência.
                  </p>
                </div>
                <div className="flex items-center space-x-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleOpenNewActionModal}
                    className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-purple-600/20 transition cursor-pointer"
                  >
                    <Plus size={13} />
                    <span>Criar Ação para esta Causa</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('analises')}
                    className="px-3 py-2 rounded-xl border border-purple-300 dark:border-purple-700 hover:bg-purple-100 dark:hover:bg-purple-900/40 text-purple-700 dark:text-purple-300 font-semibold text-xs flex items-center gap-1 transition cursor-pointer"
                  >
                    <span>Revisar Causa Raiz</span>
                    <ArrowRight size={12} />
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="space-y-0.5">
                  <span className="text-[10px] uppercase font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1">
                    <Clock size={12} /> Investigação de Causa (Ishikawa / 5 Porquês) Pendente
                  </span>
                  <p className="text-slate-600 dark:text-slate-300">
                    A causa raiz ainda não foi homologada. Recomendamos aplicar os 5 Porquês na aba de Análises para garantir uma ação corretiva eficaz.
                  </p>
                </div>
                <div className="flex items-center space-x-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onNavigateTab('analises')}
                    className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs flex items-center gap-1 shadow-sm transition cursor-pointer"
                  >
                    <span>Ir para Investigação (6M / 5 Porquês)</span>
                    <ArrowRight size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenNewActionModal}
                    className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold text-xs flex items-center gap-1 transition cursor-pointer"
                  >
                    <Plus size={13} />
                    <span>Ação Imediata</span>
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between text-xs text-slate-500 gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
              <span>Setor Responsável: <strong>{activeRecord.departamento}</strong></span>
              <span>Gravidade: <strong>{activeRecord.gravidade}</strong></span>
              <span>Orçamento Total Previsto: <strong>R$ {contadoresNC.custoTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong></span>
              <button
                type="button"
                onClick={() => onNavigateTab('analises')}
                className="text-emerald-600 dark:text-emerald-400 font-bold hover:underline flex items-center space-x-1"
              >
                <span>Ver Matriz FMEA / Pareto</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        );
      })()}

      {/* FILTROS E PESQUISA DAS AÇÕES */}
      <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row items-center justify-between gap-3 text-xs">
        <div className="relative flex-1 w-full md:w-auto">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Buscar por ação, responsável, local ou NC..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:ring-1 focus:ring-emerald-500 text-xs"
          />
        </div>

        <div className="flex items-center space-x-2 w-full md:w-auto justify-end">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold outline-none"
          >
            <option value="TODOS">Todos os Status</option>
            <option value="Não Iniciado">Não Iniciado</option>
            <option value="Em Andamento">Em Andamento</option>
            <option value="Concluído">Concluído</option>
            <option value="Atrasado">Atrasadas</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as any)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold outline-none"
          >
            <option value="TODAS">Todas as Prioridades</option>
            <option value="Baixa">Baixa</option>
            <option value="Média">Média</option>
            <option value="Alta">Alta</option>
            <option value="Crítica">Crítica</option>
          </select>

          <div className="flex items-center space-x-1 p-0.5 bg-slate-200 dark:bg-slate-700 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded ${viewMode === 'table' ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'}`}
              title="Visualização Tabela"
            >
              <List className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`p-1.5 rounded ${viewMode === 'cards' ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'}`}
              title="Visualização Cards"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* TABELA DE AÇÕES 5W2H */}
      {viewMode === 'table' ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-semibold uppercase text-[10px] tracking-wider">
                  <th className="py-3 px-3">Ocorrência</th>
                  <th className="py-3 px-3">WHAT (O quê)</th>
                  <th className="py-3 px-3">WHY (Por quê)</th>
                  <th className="py-3 px-3">WHERE (Onde)</th>
                  <th className="py-3 px-3">WHO (Quem)</th>
                  <th className="py-3 px-3">WHEN (Prazo)</th>
                  <th className="py-3 px-3">HOW MUCH</th>
                  <th className="py-3 px-3 text-center">Prioridade</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {displayedActions.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-8 text-center text-slate-400 italic">
                      Nenhuma ação 5W2H encontrada para os critérios selecionados.
                    </td>
                  </tr>
                ) : (
                  displayedActions.map(action => (
                    <tr 
                      key={action.id} 
                      className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors ${
                        action.isAtrasada ? 'bg-rose-50/20 dark:bg-rose-950/10' : ''
                      }`}
                    >
                      <td className="py-3 px-3 whitespace-nowrap font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {action.parentRecord.numRegistro}
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white max-w-[200px]">
                        {action.what}
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-400 max-w-[180px]">
                        {action.why}
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-400">
                        {action.where}
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {action.who}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className={`font-semibold ${action.isAtrasada ? 'text-rose-600 font-bold' : 'text-slate-700 dark:text-slate-300'}`}>
                            {action.whenDeadline.split('-').reverse().join('/')}
                          </span>
                          {action.isAtrasada && (
                            <span className="text-[10px] text-rose-600 font-extrabold">
                              Atrasada há {action.diasAtraso}d
                            </span>
                          )}
                          {action.status === 'Concluído' && action.concluidoEm && (
                            <span className="text-[10px] text-emerald-600">
                              Feito: {action.concluidoEm.split('-').reverse().join('/')}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {action.howMuch > 0 ? `R$ ${action.howMuch.toLocaleString('pt-BR')}` : 'Sem custo'}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          action.priority === 'Crítica' ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300' :
                          action.priority === 'Alta' ? 'bg-orange-100 text-orange-800 dark:bg-orange-950/70 dark:text-orange-300' :
                          action.priority === 'Média' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300' :
                          'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                        }`}>
                          {action.priority}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            action.status === 'Concluído' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' :
                            action.isAtrasada ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300' :
                            action.status === 'Em Andamento' ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300' :
                            'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}>
                            {action.isAtrasada ? 'Atrasado' : action.status}
                          </span>
                          {action.evidenciaConclusao && (
                            <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-1 py-0.2 rounded border border-emerald-300/40" title={`Evidência: ${action.evidenciaConclusao}`}>
                              <LinkIcon className="w-2.5 h-2.5" />
                              <span>Evidência</span>
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap space-x-1">
                        {action.parentRecord.status !== 'ENCERRADA' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenEditActionModal(action)}
                              className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                              title="Editar Ação"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteAction(action.id, action.parentRecord)}
                              className="p-1 rounded text-slate-400 hover:text-rose-500 transition-colors"
                              title="Excluir Ação"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <span className="text-[10px] text-slate-400 font-semibold italic pr-1">Auditado</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* VISUALIZAÇÃO EM CARDS */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayedActions.map(action => (
            <div 
              key={action.id}
              className={`p-4 rounded-2xl bg-white dark:bg-slate-900 border shadow-sm flex flex-col justify-between space-y-3 transition-all ${
                action.isAtrasada ? 'border-rose-300 dark:border-rose-900/60 bg-rose-50/10' : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    {action.parentRecord.numRegistro}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      action.priority === 'Crítica' ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-700'
                    }`}>
                      {action.priority}
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      action.status === 'Concluído' ? 'bg-emerald-100 text-emerald-800' :
                      action.isAtrasada ? 'bg-rose-100 text-rose-800' : 'bg-blue-100 text-blue-800'
                    }`}>
                      {action.isAtrasada ? 'Atrasado' : action.status}
                    </span>
                  </div>
                </div>

                <h5 className="text-xs font-bold text-slate-900 dark:text-white mb-1 leading-snug">
                  {action.what}
                </h5>

                <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2 line-clamp-2">
                  <strong className="text-slate-700 dark:text-slate-300">Por quê:</strong> {action.why}
                </p>

                <div className="space-y-1 text-[11px] text-slate-600 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3 h-3 text-slate-400" />
                    <span>{action.where}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <UserCheck className="w-3 h-3 text-slate-400" />
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{action.who}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-3 h-3 text-slate-400" />
                    <span>Prazo: {action.whenDeadline.split('-').reverse().join('/')}</span>
                    {action.isAtrasada && (
                      <span className="text-[10px] font-bold text-rose-600">({action.diasAtraso}d atraso)</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                <span className="font-mono font-bold text-slate-700 dark:text-slate-300">
                  {action.howMuch > 0 ? `R$ ${action.howMuch.toLocaleString('pt-BR')}` : 'Sem custo'}
                </span>

                <div className="flex items-center gap-1">
                  {action.parentRecord.status !== 'ENCERRADA' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleOpenEditActionModal(action)}
                        className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                        title="Editar Ação"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteAction(action.id, action.parentRecord)}
                        className="p-1 rounded text-slate-400 hover:text-rose-500"
                        title="Excluir Ação"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <span className="text-[10px] text-slate-400 font-semibold italic">Auditado</span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Botão de Conexão Rápida para a Etapa 4 (apenas para NCs ativas / em andamento) */}
      {scopeFilter === 'nc_ativa' && (() => {
        if (activeRecord.status === 'ENCERRADA') {
          return (
            <div className="flex flex-col sm:flex-row items-center justify-between p-4 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-xs gap-3">
              <div className="flex items-center gap-2 text-emerald-900 dark:text-emerald-200">
                <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>
                  Esta Não Conformidade está <strong>ENCERRADA</strong> e auditada. Todas as ações 5W2H e validações de eficácia foram concluídas com sucesso.
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  const el = document.getElementById('secao-encerramento');
                  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition cursor-pointer shrink-0"
              >
                <span>Ver Resumo de Encerramento & Auditoria ↓</span>
              </button>
            </div>
          );
        }

        const total = activeRecord.planos5W2H?.length || 0;
        const concluidos = activeRecord.planos5W2H?.filter(p => p.status === 'Concluído').length || 0;
        const acoesPendentes = total === 0 || concluidos < total;

        return (
          <div className="flex flex-col sm:flex-row items-center justify-between p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-xs gap-3">
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              {acoesPendentes ? (
                <Clock className="w-4 h-4 text-amber-500 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              )}
              <span>
                {acoesPendentes ? (
                  <>Ações 5W2H em andamento ({concluidos}/{total} concluídas). A etapa de eficácia estará liberada após a conclusão de todas as ações.</>
                ) : (
                  <>Todas as ações 5W2H foram concluídas com sucesso. O próximo passo do SGQ é a <strong>Verificação de Eficácia e Encerramento</strong>.</>
                )}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                const el = document.getElementById('secao-encerramento');
                if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className={`px-4 py-2 rounded-xl text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition cursor-pointer shrink-0 ${
                acoesPendentes
                  ? 'bg-gradient-to-r from-amber-600 to-slate-600 hover:from-amber-500 hover:to-slate-500'
                  : 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500'
              }`}
            >
              <span>{acoesPendentes ? 'Ver Etapa 4: Aguardando conclusão das ações ↓' : 'Ir para Etapa 4: Avaliar Eficácia ↓'}</span>
            </button>
          </div>
        );
      })()}

      {/* ===================================================================== */}
      {/* BLOCO MANDATÓRIO: VERIFICAÇÃO DE EFICÁCIA (ITEM 11 DO PROMPT)         */}
      {/* ===================================================================== */}
      {scopeFilter === 'nc_ativa' && (() => {
        // CASO 1: A OCORRÊNCIA JÁ ESTÁ ENCERRADA (SOMENTE LEITURA / AUDITORIA DEFINITIVA)
        if (activeRecord.status === 'ENCERRADA') {
          const dataEncerramentoFormatada = formatLocalDateBr(activeRecord.dataEncerramento || activeRecord.eficacia?.dataValidacao || activeRecord.atualizadoEm || hojeStr);
          const isAprovacaoNaoExigida = activeRecord.aprovacao?.status === 'NaoExigida' || (!activeRecord.aprovacao && (activeRecord.gravidade === 'Baixa' || activeRecord.gravidade === 'Média'));
          const aprovadorFinal = isAprovacaoNaoExigida 
            ? 'Não Exigida pelo SGQ' 
            : (activeRecord.aprovacao?.aprovador || (activeRecord.aprovacao?.status === 'Aprovado' ? currentUserName : 'Pendente'));
          const parecerFinal = activeRecord.eficacia?.parecer || 'Não Conformidade analisada, contramedidas 5W2H implementadas e eficácia técnica comprovada com êxito.';
          const parecerAprovacaoFinal = isAprovacaoNaoExigida
            ? `Aprovação formal de liderança dispensada conforme diretriz do SGQ para criticidade ${activeRecord.gravidade || 'Média'}.`
            : activeRecord.aprovacao?.parecer;
          const evidenciasFinais = activeRecord.eficacia?.evidencias;

          return (
            <div id="secao-encerramento" className="p-6 rounded-2xl border border-emerald-500/40 bg-gradient-to-br from-emerald-500/10 via-teal-500/5 to-slate-100 dark:from-emerald-950/30 dark:via-slate-900 dark:to-slate-900 shadow-lg space-y-5 animate-fadeIn">
              
              {/* Cabeçalho do Resumo de Encerramento */}
              <div className="border-b border-emerald-500/20 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center space-x-3">
                  <div className="p-2.5 rounded-xl text-white font-bold bg-emerald-600 shadow-md shadow-emerald-600/30">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center space-x-2">
                      <span>Não Conformidade Encerrada Definitivamente ({activeRecord.numRegistro})</span>
                      <span className="text-[10px] px-2.5 py-0.5 rounded-full text-white font-extrabold uppercase bg-emerald-600 tracking-wider">
                        Ciclo Concluído
                      </span>
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Esta ocorrência cumpriu todos os requisitos normativos do SGQ CAPRI NEXUS. Os dados abaixo são imutáveis e auditados.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="px-3 py-1.5 rounded-xl bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Status: ENCERRADA</span>
                  </span>
                </div>
              </div>

              {/* Grid com Dados Oficiais de Auditoria */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                <div className="p-3.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 space-y-1">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-medium">Resultado de Eficácia</span>
                  <div className="flex items-center gap-1.5 font-bold text-emerald-600 dark:text-emerald-400 text-sm">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Eficaz (Causa Raiz Bloqueada)</span>
                  </div>
                  <span className="text-[10px] text-slate-400 block">Validação técnica homologada</span>
                </div>

                <div className="p-3.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 space-y-1">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-medium">Data do Encerramento</span>
                  <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200 text-sm">
                    <Calendar className="w-4 h-4 text-emerald-600" />
                    <span>{dataEncerramentoFormatada}</span>
                  </div>
                  <span className="text-[10px] text-slate-400 block">Registrado na base de auditoria</span>
                </div>

                <div className="p-3.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 space-y-1">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-medium">Responsável / Aprovador</span>
                  <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200 text-sm">
                    <UserCheck className="w-4 h-4 text-emerald-600" />
                    <span>{aprovadorFinal}</span>
                  </div>
                  <span className="text-[10px] text-slate-400 block">Liderança / Gestão da Qualidade</span>
                </div>

                <div className="p-3.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 space-y-1">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-medium">Criticidade & Ações</span>
                  <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200 text-sm">
                    <ShieldAlert className="w-4 h-4 text-emerald-600" />
                    <span>{activeRecord.gravidade} • {activeRecord.planos5W2H?.length || 0} ações 100% concluídas</span>
                  </div>
                  <span className="text-[10px] text-slate-400 block">Plano 5W2H finalizado</span>
                </div>
              </div>

              {/* Detalhes do Parecer Técnico e Evidências em Somente Leitura */}
              <div className="space-y-3 pt-2 text-xs">
                <div className="p-4 rounded-xl bg-white/70 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-1.5">
                  <span className="font-bold text-slate-800 dark:text-slate-200 block text-xs">
                    Parecer Técnico Conclusivo de Eficácia
                  </span>
                  <p className="text-slate-700 dark:text-slate-300 italic leading-relaxed">
                    "{parecerFinal}"
                  </p>
                </div>

                {parecerAprovacaoFinal && (
                  <div className="p-4 rounded-xl bg-white/70 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-1.5">
                    <span className="font-bold text-slate-800 dark:text-slate-200 block text-xs">
                      Decisão Formal da Liderança / SGQ
                    </span>
                    <p className="text-slate-700 dark:text-slate-300 italic leading-relaxed">
                      "{parecerAprovacaoFinal}"
                    </p>
                  </div>
                )}

                {evidenciasFinais && (
                  <div className="p-4 rounded-xl bg-white/70 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-1.5">
                    <span className="font-bold text-slate-800 dark:text-slate-200 block text-xs">
                      Evidências Objetivas Comprovatórias
                    </span>
                    <p className="text-slate-700 dark:text-slate-300 leading-relaxed font-mono text-[11px]">
                      {evidenciasFinais}
                    </p>
                  </div>
                )}
              </div>

              {/* Barra de Ações de Consulta (Dossiê 8D e Navegação) */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-emerald-500/20 text-xs">
                <div className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>Registro finalizado. Não são permitidas novas alterações nesta ocorrência.</span>
                </div>

                <div className="flex items-center gap-2">
                  {onOpenDossieModal && (
                    <button
                      type="button"
                      onClick={() => onOpenDossieModal(activeRecord)}
                      className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-xs flex items-center space-x-1.5 shadow-md shadow-emerald-600/20 transition cursor-pointer"
                      title="Visualizar Relatório Técnico da Não Conformidade"
                    >
                      <FileText className="w-4 h-4" />
                      <span>Ver Relatório Completo</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onNavigateTab('visao_geral')}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs transition cursor-pointer"
                  >
                    Voltar para Visão Geral
                  </button>
                </div>
              </div>

            </div>
          );
        }

        // CASO 2: A OCORRÊNCIA ESTÁ ATIVA / EM ANDAMENTO (FORMULÁRIO INTERATIVO NORMAL)
        const total = activeRecord.planos5W2H?.length || 0;
        const concluidos = activeRecord.planos5W2H?.filter(p => p.status === 'Concluído').length || 0;
        const atrasados = activeRecord.planos5W2H?.filter(p => p.status !== 'Concluído' && p.whenDeadline && p.whenDeadline < hojeStr).length || 0;
        const acoesBloqueando = activeRecord.planos5W2H?.filter(p => p.status !== 'Concluído') || [];
        const bloqueado = total === 0 || concluidos < total || atrasados > 0;

        return (
          <div id="secao-encerramento" className={`p-6 rounded-2xl border shadow-lg space-y-5 animate-fadeIn ${
            bloqueado 
              ? 'bg-slate-50/70 dark:bg-slate-900/80 border-slate-300 dark:border-slate-800' 
              : 'bg-gradient-to-br from-emerald-500/10 via-teal-500/5 to-slate-100 dark:from-emerald-950/30 dark:via-slate-900 dark:to-slate-900 border-emerald-500/40'
          }`}>
            
            <div className={`border-b pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              bloqueado ? 'border-slate-200 dark:border-slate-800' : 'border-emerald-500/20'
            }`}>
              <div className="flex items-center space-x-3">
                <div className={`p-2.5 rounded-xl text-white font-bold ${bloqueado ? 'bg-amber-600' : 'bg-emerald-600'}`}>
                  {bloqueado ? <Lock className="w-5 h-5" /> : <FileCheck2 className="w-5 h-5" />}
                </div>
                <div>
                  <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center space-x-2">
                    <span>{bloqueado ? 'Etapa 4: Aguardando conclusão das ações' : 'Etapa 4: Verificação de Eficácia da Não Conformidade'} ({activeRecord.numRegistro})</span>
                    <span className={`text-[10px] px-2 py-0.5 rounded text-white font-extrabold uppercase ${
                      bloqueado ? 'bg-amber-600' : 'bg-emerald-600'
                    }`}>
                      {bloqueado ? 'Bloqueada por Ações' : 'Etapa Decisória'}
                    </span>
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {bloqueado 
                      ? 'A verificação de eficácia permanece visível, porém desabilitada até que todas as ações do plano 5W2H sejam concluídas.'
                      : 'Uma ação não é encerrada só por ser executada. A eficácia comprova que o problema raiz foi definitivamente resolvido.'}
                  </p>
                </div>
              </div>

              {eficaciaSalvaMsg && (
                <span className="inline-flex items-center space-x-1 text-xs text-emerald-600 dark:text-emerald-400 font-bold bg-emerald-100 dark:bg-emerald-950/60 px-3 py-1.5 rounded-lg border border-emerald-300">
                  <Check className="w-4 h-4" />
                  <span>{eficaciaSalvaMsg}</span>
                </span>
              )}
            </div>

            {/* Bloqueio pedagógico: a etapa de eficácia só é liberada para avaliação quando todas as ações obrigatórias estiverem concluídas */}
            {bloqueado && (
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/60 space-y-2.5 text-xs">
                <div className="flex items-start gap-2.5">
                  <Lock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <h5 className="font-bold text-amber-900 dark:text-amber-200">
                      {total === 0 
                        ? 'Plano de ação ainda não criado' 
                        : 'Aguardando conclusão das ações para liberar a avaliação de eficácia'}
                    </h5>
                    <p className="text-amber-800 dark:text-amber-300 mt-0.5">
                      {total === 0 
                        ? 'Plano de ação ainda não criado. Cadastre as ações no Plano 5W2H para iniciar a execução e liberar a avaliação de eficácia.' 
                        : atrasados > 0 
                        ? `Existem ${atrasados} ação(ões) com prazo vencido no plano de ação. Regularize os prazos ou conclua as ações para liberar a eficácia.` 
                        : `Ainda existem ${total - concluidos} de ${total} ação(ões) pendente(s) de conclusão no Plano 5W2H.`}
                    </p>
                  </div>
                </div>

                {/* Lista explícita das ações que bloqueiam a evolução */}
                {acoesBloqueando.length > 0 && (
                  <div className="pt-2 border-t border-amber-200 dark:border-amber-800/60">
                    <span className="font-bold text-amber-900 dark:text-amber-200 block mb-1">
                      Ações que bloqueiam a evolução da eficácia ({acoesBloqueando.length}):
                    </span>
                    <div className="space-y-1.5">
                      {acoesBloqueando.map((acao) => (
                        <div key={acao.id} className="p-2 rounded-lg bg-white/70 dark:bg-slate-900/60 border border-amber-200 dark:border-amber-800 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <span className="font-bold text-slate-800 dark:text-slate-200 block truncate">
                              • {acao.what}
                            </span>
                            <span className="text-[10px] text-slate-500">
                              Responsável: <strong>{acao.who}</strong> | Prazo: <strong>{acao.whenDeadline?.split('-').reverse().join('/') || 'Sem prazo'}</strong>
                            </span>
                          </div>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                            acao.whenDeadline && acao.whenDeadline < hojeStr
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 font-extrabold'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          }`}>
                            {acao.whenDeadline && acao.whenDeadline < hojeStr ? 'Atrasada' : acao.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

          <div className={`grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs ${bloqueado ? 'opacity-60' : ''}`}>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Resultado da Verificação de Eficácia *
              </label>
              <select
                disabled={bloqueado}
                value={eficaciaStatus}
                onChange={(e) => setEficaciaStatus(e.target.value as NcAc2EficaciaStatus)}
                className={`w-full px-3 py-2.5 rounded-xl font-bold border outline-none text-xs transition-colors ${
                  eficaciaStatus === 'Eficaz'
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 text-emerald-800 dark:text-emerald-200'
                    : eficaciaStatus === 'Ineficaz'
                    ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-500 text-rose-800 dark:text-rose-200'
                    : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                } ${bloqueado ? 'cursor-not-allowed bg-slate-100 dark:bg-slate-800' : ''}`}
              >
                <option value="Pendente">Pendente (Aguardando período de teste/batelada)</option>
                <option value="Em Análise">Em Análise (Acompanhamento estatístico)</option>
                <option value="Eficaz">Eficaz (Causa Raiz Bloqueada - Apta a Encerrar)</option>
                <option value="Ineficaz">Ineficaz (Reincidência Identificada - Reabrir)</option>
              </select>
            </div>

            <div className="lg:col-span-2">
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Parecer Técnico Conclusivo do Avaliador *
              </label>
              <input
                type="text"
                disabled={bloqueado}
                placeholder={bloqueado ? "Aguardando conclusão das ações do plano 5W2H..." : "Ex: Após 15 lotes subsequentes processados, nenhuma contaminação por pó residual foi detectada..."}
                value={eficaciaParecer}
                onChange={(e) => setEficaciaParecer(e.target.value)}
                className={`w-full px-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-emerald-500 ${bloqueado ? 'cursor-not-allowed bg-slate-100 dark:bg-slate-800' : ''}`}
              />
            </div>

            <div className="lg:col-span-3">
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Evidências Objetivas Comprovatórias (Laudos de laboratório, cuptest, checklist assinado, fotos)
              </label>
              <input
                type="text"
                disabled={bloqueado}
                placeholder={bloqueado ? "Evidências poderão ser anexadas assim que as ações forem concluídas..." : "Ex: Laudos laboratoriais nº 5580 a 5620 sem desvios; inspeção de manutenção validada..."}
                value={eficaciaEvidencias}
                onChange={(e) => setEficaciaEvidencias(e.target.value)}
                className={`w-full px-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-emerald-500 ${bloqueado ? 'cursor-not-allowed bg-slate-100 dark:bg-slate-800' : ''}`}
              />
            </div>
          </div>

          {/* PAINEL DE APROVAÇÃO FORMAL DA QUALIDADE / GESTÃO (OBRIGATÓRIO PARA NC CRÍTICA) */}
          <div className={`p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 space-y-3 ${bloqueado ? 'opacity-60' : ''}`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                <Award className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span className="font-bold text-slate-800 dark:text-slate-200 text-xs">
                  Aprovação Formal da Liderança / Gestão da Qualidade
                </span>
                {activeRecord.gravidade === 'Crítica' ? (
                  <span className="text-[10px] bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 font-extrabold px-1.5 py-0.5 rounded uppercase">
                    Obrigatório (NC Crítica)
                  </span>
                ) : (
                  <span className="text-[10px] bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 font-semibold px-1.5 py-0.5 rounded">
                    Opcional / Não exigida (NC {activeRecord.gravidade || 'Média'})
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-500">
                {(() => {
                  const reqAprov = getExigenciasCriticidade(activeRecord.gravidade || 'Média').requerAprovacaoFormal;
                  return (
                    <>
                      Aprovador: <strong>{activeRecord.aprovacao?.aprovador || (reqAprov ? currentUserName : 'Dispensada')}</strong> • Status: 
                      <span className={`ml-1 font-bold ${
                        (activeRecord.aprovacao?.status || aprovacaoStatus) === 'Aprovado' 
                          ? 'text-emerald-600' 
                          : (activeRecord.aprovacao?.status || aprovacaoStatus) === 'Rejeitado'
                          ? 'text-rose-600'
                          : !reqAprov && !activeRecord.aprovacao
                          ? 'text-slate-500'
                          : 'text-amber-600'
                      }`}>
                        {!reqAprov && !activeRecord.aprovacao ? 'Não exigida (SGQ)' : (activeRecord.aprovacao?.status || aprovacaoStatus)}
                      </span>
                    </>
                  );
                })()}
              </div>
            </div>

            {aprovacaoSalvaMsg && (
              <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs flex items-center space-x-2 animate-fadeIn font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{aprovacaoSalvaMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
              <div className="sm:col-span-3">
                <input
                  type="text"
                  disabled={bloqueado || isSavingEficacia}
                  placeholder="Parecer ou decisão da liderança/gestão da qualidade sobre o encerramento do desvio..."
                  value={aprovacaoParecer}
                  onChange={(e) => setAprovacaoParecer(e.target.value)}
                  className={`w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs outline-none focus:ring-1 focus:ring-emerald-500 ${bloqueado ? 'cursor-not-allowed bg-slate-100 dark:bg-slate-800' : ''}`}
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={bloqueado || isSavingEficacia}
                  onClick={() => handleSalvarAprovacao('Aprovado')}
                  className="flex-1 py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-xs transition cursor-pointer flex items-center justify-center space-x-1.5 shadow-sm"
                  title="Salvar aprovação formal e associar à eficácia da ocorrência"
                >
                  {isSavingEficacia ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Salvando...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>{(activeRecord.aprovacao?.status || aprovacaoStatus) === 'Aprovado' ? 'Aprovado ✓' : 'Aprovar NC'}</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={bloqueado || isSavingEficacia}
                  onClick={() => handleSalvarAprovacao('Rejeitado')}
                  className="py-2 px-3 rounded-lg border border-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50 disabled:cursor-not-allowed text-rose-700 dark:text-rose-300 font-bold text-xs transition cursor-pointer flex items-center justify-center"
                >
                  Rejeitar
                </button>
              </div>
            </div>
          </div>

          {/* CHECKLIST EM TEMPO REAL: MOTOR DE REGRAS E BLOQUEIOS DE ENCERRAMENTO */}
          {(() => {
            const validacao = validarEncerramentoNc({
              ...activeRecord,
              eficacia: { status: eficaciaStatus, parecer: eficaciaParecer, dataValidacao: hojeStr },
              aprovacao: activeRecord.aprovacao || (aprovacaoStatus === 'Aprovado' ? { status: 'Aprovado', aprovador: currentUserName } : undefined)
            });

            return (
              <div className={`p-4 rounded-xl border text-xs space-y-2 ${
                validacao.podeEncerrar 
                  ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-300/60 text-emerald-900 dark:text-emerald-200'
                  : 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-300/60 text-amber-900 dark:text-amber-200'
              }`}>
                <div className="flex items-center justify-between font-bold">
                  <span className="flex items-center gap-1.5">
                    {validacao.podeEncerrar ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : (
                      <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                    )}
                    <span>
                      {validacao.podeEncerrar ? 'Todos os critérios atendidos para encerramento:' : 'Bloqueios Ativos para Encerramento:'}
                    </span>
                  </span>
                  <span className="font-mono text-[11px]">
                    Nível: <strong>{activeRecord.gravidade}</strong>
                  </span>
                </div>

                {!validacao.podeEncerrar && (
                  <ul className="list-disc pl-5 space-y-1 text-[11px] text-amber-800 dark:text-amber-300">
                    {validacao.bloqueios.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                )}

                {validacao.podeEncerrar && (
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                    Causa raiz homologada, ações 5W2H concluídas sem atrasos, eficácia atestada{getExigenciasCriticidade(activeRecord.gravidade || 'Média').requerAprovacaoFormal || activeRecord.aprovacao?.status === 'Aprovado' ? ' e aprovações formalizadas' : ' e aprovação de liderança não exigida pelo SGQ'}. O botão de encerramento está liberado.
                  </p>
                )}
              </div>
            );
          })()}

          {/* BOTÕES DE AÇÃO DO FLUXO OFICIAL */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-emerald-500/20">
            <div className="text-xs text-slate-500">
              Avaliador: <strong>{currentUserName}</strong> • Data: <strong>{hojeStr}</strong>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={bloqueado || isSavingEficacia}
                onClick={handleSalvarApenasEficacia}
                className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-1.5"
              >
                {isSavingEficacia ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Salvando...</span>
                  </>
                ) : (
                  <span>Salvar Parecer</span>
                )}
              </button>

              {eficaciaStatus === 'Ineficaz' && (
                <button
                  type="button"
                  disabled={bloqueado || isSavingEficacia}
                  onClick={handleReabrirPorIneficacia}
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center space-x-2 shadow-lg shadow-rose-600/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Ineficaz: Reabrir & Gerar Nova Ação</span>
                </button>
              )}

              {eficaciaStatus === 'Eficaz' && (
                <button
                  type="button"
                  disabled={bloqueado || isSavingEficacia}
                  onClick={handleEncerrarPorEficacia}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-xs flex items-center space-x-2 shadow-lg shadow-emerald-600/30 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSavingEficacia ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Encerrando NC...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      <span>Eficaz: Encerrar NC Definitivamente</span>
                    </>
                  )}
                </button>
              )}

              {onOpenDossieModal && eficaciaStatus === 'Eficaz' && (
                <button
                  type="button"
                  onClick={() => onOpenDossieModal(activeRecord)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center space-x-1.5 transition cursor-pointer"
                  title="Visualizar Relatório Técnico da Não Conformidade"
                >
                  <FileText className="w-4 h-4 text-emerald-600" />
                  <span>Ver Relatório</span>
                </button>
              )}
            </div>
          </div>

        </div>
        );
      })()}

      {/* MODAL PARA ADICIONAR / EDITAR AÇÃO 5W2H */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-gradient-to-r from-emerald-600 to-teal-600 text-white flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Target className="w-5 h-5" />
                <h4 className="font-bold text-base">
                  {editingActionId ? 'Editar Ação 5W2H' : 'Nova Ação 5W2H'}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveActionModal} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  WHAT (O quê / Ação Corretiva Objetiva) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Instalação de vedação mecânica com silicone grau alimentício na Moega 03"
                  value={formWhat}
                  onChange={(e) => setFormWhat(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  WHY (Por quê / Justificativa / Causa raiz a combater)
                </label>
                <input
                  type="text"
                  placeholder="Ex: Bloquear a passagem de pó de café e eliminar contaminação cruzada"
                  value={formWhy}
                  onChange={(e) => setFormWhy(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    WHERE (Onde / Local de Execução)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Moega 03 / Linha 2 de Rebenefício"
                    value={formWhere}
                    onChange={(e) => setFormWhere(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    WHO (Quem / Responsável pela Execução) *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Marcos Manutenção Mecânica"
                    value={formWho}
                    onChange={(e) => setFormWho(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:ring-2 focus:ring-emerald-500 font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    WHEN (Data de Início)
                  </label>
                  <input
                    type="date"
                    value={formWhenStart}
                    onChange={(e) => setFormWhenStart(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    WHEN (Prazo Limite / Término) *
                  </label>
                  <input
                    type="date"
                    required
                    value={formWhenDeadline}
                    onChange={(e) => setFormWhenDeadline(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none font-bold text-emerald-600 dark:text-emerald-400"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  HOW (Como / Descrição do Método e Procedimento)
                </label>
                <textarea
                  rows={2}
                  placeholder="Detalhamento operacional das etapas de execução da ação..."
                  value={formHow}
                  onChange={(e) => setFormHow(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:ring-2 focus:ring-emerald-500 resize-y"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    HOW MUCH (Custo Estimado R$)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    value={formHowMuch}
                    onChange={(e) => setFormHowMuch(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Prioridade
                  </label>
                  <select
                    value={formPriority}
                    onChange={(e) => setFormPriority(e.target.value as Plano5W2HPriority)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none font-bold"
                  >
                    <option value="Baixa">Baixa</option>
                    <option value="Média">Média</option>
                    <option value="Alta">Alta</option>
                    <option value="Crítica">Crítica</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Status da Ação
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as Plano5W2HStatus)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none font-bold"
                  >
                    <option value="Não Iniciado">Não Iniciado</option>
                    <option value="Em Andamento">Em Andamento</option>
                    <option value="Concluído">Concluído</option>
                    <option value="Atrasado">Atrasado</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Observações / Andamento
                </label>
                <input
                  type="text"
                  placeholder="Informações adicionais de acompanhamento..."
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none"
                />
              </div>

              {/* Campos Obrigatórios para Ações Concluídas */}
              <div className={`p-3.5 rounded-xl border transition-all ${
                formStatus === 'Concluído' 
                  ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800' 
                  : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700'
              }`}>
                <div className="font-bold text-slate-800 dark:text-slate-200 mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Evidência / Justificativa da Conclusão</span>
                  </span>
                  {formStatus === 'Concluído' && (
                    <span className="text-[10px] text-emerald-700 dark:text-emerald-300 font-extrabold uppercase bg-emerald-100 dark:bg-emerald-950/80 px-2 py-0.5 rounded">
                      Obrigatório para Conclusão
                    </span>
                  )}
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Evidência de Execução (Link para laudo, foto, ordem de serviço, relatório)
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: https://capri.qualidade/laudos/revisao-valvula-03.pdf ou Laudo nº 4812"
                      value={formEvidenciaConclusao}
                      onChange={(e) => setFormEvidenciaConclusao(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:ring-1 focus:ring-emerald-500 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Justificativa Técnica da Conclusão (O que foi realizado e comprovado)
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Ex: Vedação mecânica instalada e testada com 10 bateladas sem vazamento..."
                      value={formJustificativaConclusao}
                      onChange={(e) => setFormJustificativaConclusao(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md shadow-emerald-600/20"
                >
                  Salvar Ação 5W2H
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DE CONFIRMAÇÃO SEGURO DE ENCERRAMENTO DEFINITIVO */}
      {isConfirmarEncerramentoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <ShieldCheck className="w-6 h-6 text-emerald-200" />
                <div>
                  <h4 className="font-bold text-base leading-tight">
                    Confirmar Encerramento Definitivo
                  </h4>
                  <span className="text-[11px] text-emerald-100 font-medium">
                    {activeRecord.numRegistro} • Gravidade: {activeRecord.gravidade}
                  </span>
                </div>
              </div>
              <button
                type="button"
                disabled={isSavingEficacia}
                onClick={() => {
                  if (!isSavingEficacia) {
                    setIsConfirmarEncerramentoModalOpen(false);
                    setErroEncerramentoMsg(null);
                  }
                }}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 space-y-1.5">
                <div className="font-bold flex items-center gap-1.5 text-xs">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Todos os critérios do SGQ atendidos:</span>
                </div>
                <ul className="list-disc pl-5 space-y-0.5 text-[11px] text-emerald-800 dark:text-emerald-300">
                  <li>Causa raiz apurada e homologada.</li>
                  <li>100% das ações 5W2H concluídas com evidências.</li>
                  <li>Eficácia técnica atestada como "Eficaz".</li>
                  {getExigenciasCriticidade(activeRecord.gravidade || 'Média').requerAprovacaoFormal || activeRecord.aprovacao?.status === 'Aprovado' ? (
                    <li>Aprovação da liderança e parecer registrados ({activeRecord.aprovacao?.aprovador || currentUserName}).</li>
                  ) : (
                    <li>Aprovação formal: Não exigida para criticidade {activeRecord.gravidade || 'Média'} (SGQ).</li>
                  )}
                </ul>
              </div>

              <div className="space-y-1 text-slate-600 dark:text-slate-300">
                <p>
                  <strong>Título:</strong> {activeRecord.titulo}
                </p>
                <p>
                  <strong>Parecer Conclusivo:</strong> "{eficaciaParecer}"
                </p>
                <p className="text-[11px] text-slate-500 pt-1">
                  Ao confirmar, o status será alterado para <strong>ENCERRADA</strong>, a ocorrência deixará de constar como ativa e o ciclo de auditoria será concluído.
                </p>
              </div>

              {erroEncerramentoMsg && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{erroEncerramentoMsg}</span>
                </div>
              )}

              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  disabled={isSavingEficacia}
                  onClick={() => {
                    setIsConfirmarEncerramentoModalOpen(false);
                    setErroEncerramentoMsg(null);
                  }}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs transition cursor-pointer disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isSavingEficacia}
                  onClick={handleConfirmarEncerramentoDefinitivo}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-xs shadow-lg shadow-emerald-600/25 transition cursor-pointer disabled:opacity-50 flex items-center space-x-1.5"
                >
                  {isSavingEficacia ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Encerrando ocorrência...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      <span>Confirmar Encerramento</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL HOMOLOGADO: EXCLUSÃO DE AÇÃO 5W2H */}
      {modalDeleteAcaoConfirm.isOpen && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in"
          onClick={() => setModalDeleteAcaoConfirm({ isOpen: false, actionId: '', parentRecord: null, actionDesc: '' })}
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
                  Remover Ação do Plano 5W2H
                </h3>
                <p className="text-xs text-slate-500 font-mono">
                  {modalDeleteAcaoConfirm.parentRecord?.numRegistro}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-1.5 text-xs">
              <span className="text-slate-500 dark:text-slate-400 block font-medium">Ação a ser excluída:</span>
              <p className="font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                "{modalDeleteAcaoConfirm.actionDesc}"
              </p>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Deseja realmente remover esta ação do plano 5W2H? Esta exclusão será formalmente registrada no histórico de auditoria do sistema.
            </p>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setModalDeleteAcaoConfirm({ isOpen: false, actionId: '', parentRecord: null, actionDesc: '' })}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteAcaoEfetivo}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 rounded-xl flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Trash2 size={14} /> Confirmar Exclusão
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL HOMOLOGADO: REABERTURA POR INEFICÁCIA */}
      {isConfirmReabrirIneficazOpen && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in"
          onClick={() => setIsConfirmReabrirIneficazOpen(false)}
        >
          <div 
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 max-w-md w-full shadow-2xl space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-amber-100 dark:bg-amber-950/50 text-amber-600">
                <AlertTriangle size={22} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Reabertura por Ineficácia
                </h3>
                <p className="text-xs text-slate-500 font-mono">
                  {activeRecord?.numRegistro}
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              A validação indicou <strong>INEFICÁCIA</strong> das ações anteriores. A ocorrência retornará ao status <strong>EM EXECUÇÃO</strong> para elaboração e cadastro de novas ações corretivas complementares.
            </p>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsConfirmReabrirIneficazOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={executarReaberturaPorIneficaciaEfetiva}
                disabled={isSavingEficacia}
                className="px-4 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-500 rounded-xl flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
              >
                <AlertTriangle size={14} /> Confirmar Reabertura
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
