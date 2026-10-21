// src/components/nc_ac2/tabs/NcAc2AnalisesTab.tsx
// Aba Unificada de Análises da NCAC 2 Integrada (6M Ishikawa | Pareto 80/20 | Matriz FMEA)

import React, { useState, useEffect, useMemo } from 'react';
import { 
  NcAc2Record, 
  NcAc2IshikawaData, 
  NcAc2FmeaItem, 
  NcAc2AnaliseView,
  NcAc2Plano5W2HItem,
  NcAc2Department,
  NcAc2CincoPorques
} from '../../../types/ncAc2Types';
import { 
  GitFork, 
  TrendingUp, 
  Flame, 
  Plus, 
  Trash2, 
  Save, 
  ArrowRight, 
  CheckCircle2, 
  ShieldAlert, 
  Settings, 
  Cpu, 
  Users, 
  Box, 
  Ruler, 
  Leaf, 
  Target, 
  Edit2, 
  Layers, 
  AlertTriangle, 
  Filter, 
  ExternalLink, 
  Calendar, 
  User, 
  Building2, 
  X,
  Zap,
  Wrench,
  Sparkles,
  HelpCircle,
  ArrowDown,
  Play,
  Lightbulb,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { 
  ResponsiveContainer, 
  ComposedChart, 
  Bar, 
  Line, 
  XAxis, 
  YAxis, 
  Tooltip, 
  CartesianGrid, 
  Legend, 
  ReferenceLine 
} from 'recharts';
import { addNcAc2Log, criarOsVinculadaNc, getExigenciasCriticidade, getLocalDateStr } from '../../../services/ncAc2Data';

interface NcAc2AnalisesTabProps {
  records: NcAc2Record[];
  activeRecordId: string | null;
  onSelectRecord: (id: string) => void;
  onSaveRecord: (record: NcAc2Record) => void;
  onNavigateTab: (tab: 'visao_geral' | 'analises' | 'plano_5w2h' | 'lista_mestre' | 'sugestoes' | 'log') => void;
  initialView?: NcAc2AnaliseView;
  currentUser?: {
    name?: string;
    email?: string;
    role?: string;
  };
}

type MType = 'metodo' | 'maquina' | 'maoDeObra' | 'material' | 'medicao' | 'meioAmbiente';

const CATEGORIAS_6M: Array<{ 
  key: MType; 
  label: string; 
  icon: React.ReactNode; 
  color: string; 
  badgeColor: string;
  desc: string 
}> = [
  { 
    key: 'metodo', 
    label: 'Método', 
    icon: <Settings size={18} />, 
    color: 'border-indigo-500/30 bg-indigo-500/5', 
    badgeColor: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/80 dark:text-indigo-300',
    desc: 'Procedimentos operacionais, instruções de trabalho e rotinas' 
  },
  { 
    key: 'maquina', 
    label: 'Máquina', 
    icon: <Cpu size={18} />, 
    color: 'border-sky-500/30 bg-sky-500/5', 
    badgeColor: 'bg-sky-100 text-sky-800 dark:bg-sky-950/80 dark:text-sky-300',
    desc: 'Equipamentos, ferramentas mecânicas, válvulas e sensores' 
  },
  { 
    key: 'maoDeObra', 
    label: 'Mão de Obra', 
    icon: <Users size={18} />, 
    color: 'border-amber-500/30 bg-amber-500/5', 
    badgeColor: 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300',
    desc: 'Capacitação, treinamento, atenção, fadiga e comunicação' 
  },
  { 
    key: 'material', 
    label: 'Material', 
    icon: <Box size={18} />, 
    color: 'border-orange-500/30 bg-orange-500/5', 
    badgeColor: 'bg-orange-100 text-orange-800 dark:bg-orange-950/80 dark:text-orange-300',
    desc: 'Matéria-prima, café em grão, embalagens, ribbons e insumos' 
  },
  { 
    key: 'medicao', 
    label: 'Medição', 
    icon: <Ruler size={18} />, 
    color: 'border-emerald-500/30 bg-emerald-500/5', 
    badgeColor: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300',
    desc: 'Instrumentos, calibrações, gabaritos de leitura e métricas' 
  },
  { 
    key: 'meioAmbiente', 
    label: 'Meio Ambiente', 
    icon: <Leaf size={18} />, 
    color: 'border-teal-500/30 bg-teal-500/5', 
    badgeColor: 'bg-teal-100 text-teal-800 dark:bg-teal-950/80 dark:text-teal-300',
    desc: 'Temperatura do armazém, umidade, poeira em suspensão e iluminação' 
  }
];

// Helper visual para exibir com destaque as 10 origens cadastradas na abertura da NC
export const getOrigemBadge = (origem?: string) => {
  const norm = (origem || '').toLowerCase();
  if (norm.includes('cliente') || norm.includes('reclamação') || norm.includes('reclamacao') || norm.includes('devolução') || norm.includes('devolucao')) {
    return {
      label: origem || 'Cliente / Externo',
      bgColor: 'bg-purple-100 dark:bg-purple-950/80',
      textColor: 'text-purple-800 dark:text-purple-300',
      borderColor: 'border-purple-300 dark:border-purple-800',
      desc: 'Desvio reportado pelo cliente ou em devolução/reclamação externa'
    };
  }
  if (norm.includes('fornecedor') || norm.includes('matéria') || norm.includes('materia') || norm.includes('insumo')) {
    return {
      label: origem || 'Fornecedor / Insumo',
      bgColor: 'bg-amber-100 dark:bg-amber-950/80',
      textColor: 'text-amber-800 dark:text-amber-300',
      borderColor: 'border-amber-300 dark:border-amber-800',
      desc: 'Desvio originado em matéria-prima, grãos recebidos ou embalagens de fornecedor'
    };
  }
  if (norm.includes('auditoria')) {
    return {
      label: 'Auditoria de Qualidade',
      bgColor: 'bg-teal-100 dark:bg-teal-950/80',
      textColor: 'text-teal-800 dark:text-teal-300',
      borderColor: 'border-teal-300 dark:border-teal-800',
      desc: 'Não conformidade procedimental detectada em inspeção ou auditoria SGQ'
    };
  }
  if (norm.includes('processo')) {
    return {
      label: 'Processo de Produção',
      bgColor: 'bg-emerald-100 dark:bg-emerald-950/80',
      textColor: 'text-emerald-800 dark:text-emerald-300',
      borderColor: 'border-emerald-300 dark:border-emerald-800',
      desc: 'Desvio de parâmetros operacionais ou falha na linha produtiva'
    };
  }
  if (norm.includes('empresa') || norm.includes('parceiro')) {
    return {
      label: origem || 'Empresa / Parceiro',
      bgColor: 'bg-indigo-100 dark:bg-indigo-950/80',
      textColor: 'text-indigo-800 dark:text-indigo-300',
      borderColor: 'border-indigo-300 dark:border-indigo-800',
      desc: 'Desvio em serviços terceirizados, logística parceira ou cooperados'
    };
  }
  return {
    label: origem || 'Interno (Operacional)',
    bgColor: 'bg-slate-100 dark:bg-slate-800',
    textColor: 'text-slate-800 dark:text-slate-300',
    borderColor: 'border-slate-300 dark:border-slate-700',
    desc: 'Desvio detectado internamente pelas equipes de chão de fábrica e armazém'
  };
};

export const NcAc2AnalisesTab: React.FC<NcAc2AnalisesTabProps> = ({
  records,
  activeRecordId,
  onSelectRecord,
  onSaveRecord,
  onNavigateTab,
  initialView = '6M',
  currentUser
}) => {
  const currentUserName = currentUser?.name || currentUser?.email?.split('@')[0] || 'Gestor da Qualidade';

  // Sub-aba de análise ativa: '6M' | '5PORQUES' | 'PARETO' | 'FMEA'
  const [currentView, setCurrentView] = useState<NcAc2AnaliseView>(initialView);

  // Registro ativo para 6M, 5 Porquês e FMEA
  const activeRecord = useMemo(() => {
    if (activeRecordId) {
      const found = records.find(r => r.id === activeRecordId);
      if (found) return found;
    }
    return records[0] || null;
  }, [records, activeRecordId]);

  // ---------------------------------------------------------------------------
  // ESTADOS DO 6M (ISHIKAWA)
  // ---------------------------------------------------------------------------
  const [ishikawaState, setIshikawaState] = useState<NcAc2IshikawaData>({
    metodo: [],
    maquina: [],
    maoDeObra: [],
    material: [],
    medicao: [],
    meioAmbiente: [],
    causaRaizConclusiva: '',
    categoriaPrincipal: undefined
  });

  const [newCauseInputs, setNewCauseInputs] = useState<Record<MType, string>>({
    metodo: '',
    maquina: '',
    maoDeObra: '',
    material: '',
    medicao: '',
    meioAmbiente: ''
  });

  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [isContextoAberturaExpanded, setIsContextoAberturaExpanded] = useState<boolean>(false);
  const [showAdvancedTools, setShowAdvancedTools] = useState<boolean>(false);

  useEffect(() => {
    if (activeRecord?.ishikawa) {
      setIshikawaState({
        metodo: activeRecord.ishikawa.metodo || [],
        maquina: activeRecord.ishikawa.maquina || [],
        maoDeObra: activeRecord.ishikawa.maoDeObra || [],
        material: activeRecord.ishikawa.material || [],
        medicao: activeRecord.ishikawa.medicao || [],
        meioAmbiente: activeRecord.ishikawa.meioAmbiente || [],
        causaRaizConclusiva: activeRecord.ishikawa.causaRaizConclusiva || '',
        categoriaPrincipal: activeRecord.ishikawa.categoriaPrincipal
      });
    }
  }, [activeRecord?.id]);

  // ---------------------------------------------------------------------------
  // ESTADOS DOS 5 PORQUÊS (INVESTIGAÇÃO DE CAUSA RAIZ SISTÊMICA / SGQ)
  // ---------------------------------------------------------------------------
  const [cincoPorquesState, setCincoPorquesState] = useState<NcAc2CincoPorques>({
    causaInvestigada: '',
    categoriaInvestigada: undefined,
    p1: 'Por que o desvio/defeito ocorreu imediatamente?',
    r1: '',
    p2: 'Por que ocorreu a causa identificada no 1º por quê?',
    r2: '',
    p3: 'Por que ocorreu a causa identificada no 2º por quê?',
    r3: '',
    p4: 'Por que os controles e inspeções não impediram isso?',
    r4: '',
    p5: 'Por que o processo ou sistema de gestão permitiu essa falha?',
    r5: '',
    causaRaizFinal: '',
    concluidoEm: '',
    responsavel: ''
  });

  useEffect(() => {
    if (activeRecord?.cincoPorques || activeRecord?.ishikawa?.cincoPorques) {
      const cp = activeRecord.cincoPorques || activeRecord.ishikawa?.cincoPorques;
      if (cp) {
        setCincoPorquesState({
          causaInvestigada: cp.causaInvestigada || '',
          categoriaInvestigada: cp.categoriaInvestigada || undefined,
          p1: cp.p1 || 'Por que o desvio/defeito ocorreu imediatamente?',
          r1: cp.r1 || '',
          p2: cp.p2 || 'Por que ocorreu a causa identificada no 1º por quê?',
          r2: cp.r2 || '',
          p3: cp.p3 || 'Por que ocorreu a causa identificada no 2º por quê?',
          r3: cp.r3 || '',
          p4: cp.p4 || 'Por que os controles e inspeções não impediram isso?',
          r4: cp.r4 || '',
          p5: cp.p5 || 'Por que o processo ou sistema de gestão permitiu essa falha?',
          r5: cp.r5 || '',
          causaRaizFinal: cp.causaRaizFinal || '',
          concluidoEm: cp.concluidoEm || '',
          responsavel: cp.responsavel || activeRecord.responsavelInicial || currentUserName
        });
      }
    } else if (activeRecord) {
      setCincoPorquesState({
        causaInvestigada: activeRecord.ishikawa?.causaRaizConclusiva || activeRecord.titulo || activeRecord.descricaoDesvio,
        categoriaInvestigada: activeRecord.ishikawa?.categoriaPrincipal || undefined,
        p1: 'Por que o desvio/defeito ocorreu imediatamente?',
        r1: '',
        p2: 'Por que ocorreu a causa identificada no 1º por quê?',
        r2: '',
        p3: 'Por que ocorreu a causa identificada no 2º por quê?',
        r3: '',
        p4: 'Por que os controles e inspeções não impediram isso?',
        r4: '',
        p5: 'Por que o processo ou sistema de gestão permitiu essa falha?',
        r5: '',
        causaRaizFinal: activeRecord.ishikawa?.causaRaizConclusiva || '',
        concluidoEm: '',
        responsavel: activeRecord.responsavelInicial || currentUserName
      });
    }
  }, [activeRecord?.id]);

  const handleAddCause = (category: MType, textToAdd?: string, sourceInfo?: string) => {
    if (!activeRecord) return;
    if (activeRecord.status === 'ENCERRADA') {
      alert('Bloqueio SGQ: Não é permitido adicionar novas causas a uma ocorrência já ENCERRADA. Utilize o fluxo formal de Reabertura ou adicione um Aditivo de Retificação.');
      return;
    }
    const text = (textToAdd !== undefined ? textToAdd : newCauseInputs[category]).trim();
    if (!text) return;
    const updatedIshikawa: NcAc2IshikawaData = {
      ...ishikawaState,
      [category]: [...(ishikawaState[category] || []), text]
    };
    setIshikawaState(updatedIshikawa);
    if (textToAdd === undefined) {
      setNewCauseInputs(prev => ({ ...prev, [category]: '' }));
    }

    // Persistência imediata vinculada à NC ativa
    const updatedRecord: NcAc2Record = {
      ...activeRecord,
      ishikawa: updatedIshikawa,
      status: activeRecord.status === 'ABERTA' ? 'EM ANÁLISE' : activeRecord.status,
      workflowStage: activeRecord.workflowStage === 'aberto' ? 'analise_causa' : activeRecord.workflowStage,
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUserName
    };
    onSaveRecord(updatedRecord);
    setSaveSuccessMsg(`Causa confirmada e adicionada em ${category.toUpperCase()} por ${currentUserName}.`);
    setTimeout(() => setSaveSuccessMsg(null), 3000);
  };

  const handleReclassifyCause = (fromCat: MType, toCat: MType, index: number) => {
    if (!activeRecord || fromCat === toCat) return;
    const causeText = ishikawaState[fromCat]?.[index];
    if (!causeText) return;

    const fromList = (ishikawaState[fromCat] || []).filter((_, idx) => idx !== index);
    const toList = [...(ishikawaState[toCat] || []), causeText];

    const updatedIshikawa: NcAc2IshikawaData = {
      ...ishikawaState,
      [fromCat]: fromList,
      [toCat]: toList
    };
    setIshikawaState(updatedIshikawa);

    const updatedRecord: NcAc2Record = {
      ...activeRecord,
      ishikawa: updatedIshikawa,
      status: activeRecord.status === 'ABERTA' ? 'EM ANÁLISE' : activeRecord.status,
      workflowStage: activeRecord.workflowStage === 'aberto' ? 'analise_causa' : activeRecord.workflowStage,
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUserName
    };
    onSaveRecord(updatedRecord);
    setSaveSuccessMsg(`Causa reclassificada de "${fromCat}" para "${toCat}" com sucesso!`);
    setTimeout(() => setSaveSuccessMsg(null), 3000);
  };

  const handleRemoveCause = (category: MType, index: number) => {
    if (!activeRecord) return;
    if (activeRecord.status === 'ENCERRADA') {
      alert('Bloqueio SGQ: Não é permitido remover causas de uma ocorrência já ENCERRADA.');
      return;
    }
    const updatedIshikawa: NcAc2IshikawaData = {
      ...ishikawaState,
      [category]: (ishikawaState[category] || []).filter((_, idx) => idx !== index)
    };
    setIshikawaState(updatedIshikawa);

    const updatedRecord: NcAc2Record = {
      ...activeRecord,
      ishikawa: updatedIshikawa,
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUserName
    };
    onSaveRecord(updatedRecord);
  };

  const handleSetCausaRaiz = (categoryLabel: any, causeText: string) => {
    if (!activeRecord) return;
    if (activeRecord.status === 'ENCERRADA') {
      alert('Bloqueio SGQ: Não é permitido alterar a Causa Raiz de uma ocorrência já ENCERRADA.');
      return;
    }
    const updatedIshikawa: NcAc2IshikawaData = {
      ...ishikawaState,
      categoriaPrincipal: categoryLabel,
      causaRaizConclusiva: causeText
    };
    setIshikawaState(updatedIshikawa);

    const updatedRecord: NcAc2Record = {
      ...activeRecord,
      ishikawa: updatedIshikawa,
      status: activeRecord.status === 'ABERTA' ? 'EM ANÁLISE' : activeRecord.status,
      workflowStage: activeRecord.workflowStage === 'aberto' ? 'analise_causa' : activeRecord.workflowStage,
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUserName
    };
    onSaveRecord(updatedRecord);
    setSaveSuccessMsg(`Causa Raiz eleita: "${causeText}" (${categoryLabel})`);
    setTimeout(() => setSaveSuccessMsg(null), 3000);
  };

  // Aprofundar e investigar uma causa específica do 6M na metodologia dos 5 Porquês
  const handleInvestigarCausaNos5Porques = (causaTexto: string, categoria: string) => {
    setCincoPorquesState(prev => ({
      ...prev,
      causaInvestigada: causaTexto,
      categoriaInvestigada: categoria as any,
      p1: `1º Por quê: Por que ocorreu "${causaTexto}"?`,
      r1: '',
      p2: '2º Por quê: O que provocou a condição identificada no 1º por quê?',
      r2: '',
      p3: '3º Por quê: Por que essa condição não foi neutralizada na operação?',
      r3: '',
      p4: '4º Por quê: Por que os controles/inspeções padrão não detectaram a tempo?',
      r4: '',
      p5: '5º Por quê: Por que a instrução de trabalho, método ou sistema permitiu essa vulnerabilidade?',
      r5: '',
      causaRaizFinal: '',
      responsavel: currentUserName,
      concluidoEm: ''
    }));
    setCurrentView('5PORQUES');
    setSaveSuccessMsg(`Causa do 6M carregada com sucesso! Aprofunde a cadeia causal com os 5 Porquês.`);
    setTimeout(() => setSaveSuccessMsg(null), 3500);
  };

  const handleSaveIshikawa = () => {
    if (!activeRecord) return;
    if (activeRecord.status === 'ENCERRADA') {
      alert('Bloqueio SGQ: Esta ocorrência está ENCERRADA. Suas análises não podem ser alteradas sem processo formal de reabertura ou aditivo.');
      return;
    }
    const updatedRecord: NcAc2Record = {
      ...activeRecord,
      ishikawa: ishikawaState,
      status: activeRecord.status === 'ABERTA' ? 'EM ANÁLISE' : activeRecord.status,
      workflowStage: activeRecord.workflowStage === 'aberto' ? 'analise_causa' : activeRecord.workflowStage,
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUserName
    };

    onSaveRecord(updatedRecord);
    addNcAc2Log(
      'Análise de Causa (6M)',
      `Ishikawa salvo para ${activeRecord.numRegistro}`,
      `Causa raiz conclusiva: "${ishikawaState.causaRaizConclusiva || 'Não especificada'}" (Categoria: ${ishikawaState.categoriaPrincipal || 'Geral'}).`,
      currentUserName,
      activeRecord.id
    );

    setSaveSuccessMsg('Análise 6M (Ishikawa) salva com sucesso!');
    setTimeout(() => setSaveSuccessMsg(null), 3000);
  };

  // Salvar e Homologar a Causa Raiz apurada via 5 Porquês
  const handleSaveCincoPorques = () => {
    if (!activeRecord) return;
    if (activeRecord.status === 'ENCERRADA') {
      alert('Bloqueio SGQ: Esta ocorrência está ENCERRADA. O 5 Porquês é imutável sem reabertura formal.');
      return;
    }
    const causaFinal = cincoPorquesState.causaRaizFinal.trim() || cincoPorquesState.r5.trim() || cincoPorquesState.r4.trim() || cincoPorquesState.r3.trim() || cincoPorquesState.r2.trim() || cincoPorquesState.r1.trim();
    if (!causaFinal) {
      alert('Por favor, informe a Causa Raiz Sistêmica Homologada.');
      return;
    }

    // Se concluiu antes do 5º Porquê, verificar justificativa
    const respostasPreenchidas = [
      cincoPorquesState.r1.trim(),
      cincoPorquesState.r2.trim(),
      cincoPorquesState.r3.trim(),
      cincoPorquesState.r4.trim(),
      cincoPorquesState.r5.trim()
    ].filter(Boolean).length;

    if (respostasPreenchidas < 5 && !cincoPorquesState.justificativaEncerramentoPrecoce?.trim()) {
      const justificativaPrompt = prompt(
        'A causa raiz foi identificada antes do 5º Porquê.\n\nInforme a justificativa técnica para encerramento neste nível (SGQ ISO 9001):',
        'Causa raiz sistêmica e fator causal comprovados objetivamente neste nível de investigação.'
      );
      if (!justificativaPrompt || !justificativaPrompt.trim()) {
        alert('É obrigatório registrar uma justificativa técnica ao concluir os 5 Porquês antes do 5º nível.');
        return;
      }
      cincoPorquesState.justificativaEncerramentoPrecoce = justificativaPrompt.trim();
      cincoPorquesState.nivelEncerramento = respostasPreenchidas;
    }

    const cpAtualizado: NcAc2CincoPorques = {
      ...cincoPorquesState,
      causaRaizFinal: causaFinal,
      concluidoEm: new Date().toISOString().split('T')[0],
      responsavel: cincoPorquesState.responsavel || currentUserName
    };

    const ishiAtualizado: NcAc2IshikawaData = {
      ...ishikawaState,
      causaRaizConclusiva: causaFinal,
      categoriaPrincipal: (cincoPorquesState.categoriaInvestigada as any) || ishikawaState.categoriaPrincipal,
      cincoPorques: cpAtualizado
    };

    setCincoPorquesState(cpAtualizado);
    setIshikawaState(ishiAtualizado);

    const updatedRecord: NcAc2Record = {
      ...activeRecord,
      cincoPorques: cpAtualizado,
      ishikawa: ishiAtualizado,
      status: activeRecord.status === 'ABERTA' ? 'EM ANÁLISE' : activeRecord.status,
      workflowStage: activeRecord.workflowStage === 'aberto' ? 'analise_causa' : activeRecord.workflowStage,
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUserName
    };

    onSaveRecord(updatedRecord);
    addNcAc2Log(
      'Análise de Causa (5 Porquês)',
      `Causa Raiz Sistêmica homologada via 5 Porquês em ${activeRecord.numRegistro}`,
      `Causa Raiz Final: "${causaFinal}". Investigador: ${cpAtualizado.responsavel}.`,
      currentUserName,
      activeRecord.id
    );

    setSaveSuccessMsg('Causa Raiz Sistêmica homologada com sucesso via 5 Porquês!');
    setTimeout(() => setSaveSuccessMsg(null), 3500);
  };

  // Gerar Ação 5W2H Diretamente da Causa Raiz dos 5 Porquês (1 Clique)
  const handleCriarAcao5W2HPara5Porques = () => {
    if (!activeRecord) return;
    const causaFinal = cincoPorquesState.causaRaizFinal.trim() || cincoPorquesState.r5.trim();
    if (!causaFinal) {
      alert('Por favor, homologue e defina a Causa Raiz Final nos 5 Porquês antes de gerar o Plano 5W2H.');
      return;
    }

    const prazo = new Date();
    prazo.setDate(prazo.getDate() + 15);
    const prazoStr = prazo.toISOString().split('T')[0];

    const novaAcao: NcAc2Plano5W2HItem = {
      id: `5w2h-${Date.now()}`,
      what: `Eliminar e mitigar a causa raiz sistêmica: ${causaFinal}`,
      why: `Causa raiz apurada via 5 Porquês (${cincoPorquesState.categoriaInvestigada || 'Geral'}): ${activeRecord.titulo || activeRecord.descricaoDesvio}`,
      where: activeRecord.onde || 'Chão de Fábrica / SGQ',
      whenStart: new Date().toISOString().split('T')[0],
      whenDeadline: prazoStr,
      who: cincoPorquesState.responsavel || activeRecord.responsavelInicial || currentUserName,
      how: `Revisar instruções de trabalho, implementar barreiras Poka-Yoke e treinar a equipe para neutralizar a causa "${causaFinal}"`,
      howMuch: 0,
      priority: activeRecord.gravidade === 'Crítica' ? 'Crítica' : 'Alta',
      status: 'Não Iniciado',
      observacoes: `Ação corretiva estrutural gerada a partir da investigação vertical dos 5 Porquês.`
    };

    const planosAtuais = activeRecord.planos5W2H || [];
    const updatedRecord: NcAc2Record = {
      ...activeRecord,
      cincoPorques: cincoPorquesState,
      planos5W2H: [...planosAtuais, novaAcao],
      status: 'PLANO DE AÇÃO',
      workflowStage: 'plano_5w2h',
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUserName
    };

    onSaveRecord(updatedRecord);
    addNcAc2Log(
      'Ação 5W2H da Causa Raiz (5 Porquês)',
      `Nova ação 5W2H gerada a partir dos 5 Porquês para ${activeRecord.numRegistro}`,
      `Ação: "${novaAcao.what}". Responsável: ${novaAcao.who}. Prazo: ${novaAcao.whenDeadline}.`,
      currentUserName,
      activeRecord.id
    );

    setSaveSuccessMsg('Ação 5W2H gerada com sucesso! Redirecionando para o Plano de Ação...');
    setTimeout(() => {
      onNavigateTab('plano_5w2h');
    }, 1200);
  };

  // Carregar Simulações Práticas Guiadas dos 5 Porquês (Casos Reais do Agronegócio / Armazenagem de Café)
  const handleCarregarSimulacao5Porques = (tipo: 'qualidade_grao' | 'maquina_vazamento' | 'cliente_peso') => {
    if (tipo === 'qualidade_grao') {
      setCincoPorquesState({
        causaInvestigada: 'Lote de café recebido com umidade acima de 12,5% e impurezas fora do padrão contratual',
        categoriaInvestigada: 'Material',
        p1: '1º Por quê: Por que o lote de café foi recebido com umidade e impureza elevadas?',
        r1: 'Porque a colheita do parceiro foi feita em período de chuvas e a secagem em terreiro foi insuficiente.',
        p2: '2º Por quê: Por que esse lote inadequado entrou no armazém/moega?',
        r2: 'Porque a análise no tombador não barrou o caminhão na entrada da portaria.',
        p3: '3º Por quê: Por que a análise de recebimento não detectou o desvio a tempo?',
        r3: 'Porque a sonda pneumática de amostragem estava com bico entupido, retirando amostra apenas da superfície da carga.',
        p4: '4º Por quê: Por que a sonda de amostragem estava com bico entupido?',
        r4: 'Porque não havia checklist diário de aferição e limpeza do amostrador antes do início da jornada de descarga.',
        p5: '5º Por quê: Por que não havia rotina de checklist diário no procedimento operacional?',
        r5: 'Porque a Instrução de Trabalho (IT-REC-02) não previa verificação preventiva do equipamento de amostragem antes de cada turno.',
        causaRaizFinal: 'Instrução de Trabalho de Recebimento (IT-REC-02) sem procedimento de aferição/limpeza periódica obrigatória do amostrador pneumático.',
        responsavel: currentUserName,
        concluidoEm: new Date().toISOString().split('T')[0]
      });
      setSaveSuccessMsg('Simulação 1 (Material / Recepção de Grãos) carregada com sucesso!');
    } else if (tipo === 'maquina_vazamento') {
      setCincoPorquesState({
        causaInvestigada: 'Vazamento contínuo de café e perda de grãos na válvula da moega 03 durante carregamento',
        categoriaInvestigada: 'Máquina',
        p1: '1º Por quê: Por que houve vazamento de grãos na moega 03?',
        r1: 'Porque a comporta guilhotina não fechou completamente durante a dosagem.',
        p2: '2º Por quê: Por que a comporta não fechou completamente?',
        r2: 'Porque o atuador pneumático não exerceu a pressão necessária para o curso total.',
        p3: '3º Por quê: Por que o atuador não teve pressão suficiente?',
        r3: 'Porque havia vazamento de ar comprimido na mangueira de alimentação da linha.',
        p4: '4º Por quê: Por que a mangueira apresentou vazamento de ar?',
        r4: 'Porque a mangueira ressecou devido à temperatura ambiente e atrito constante com a estrutura metálica.',
        p5: '5º Por quê: Por que a mangueira não foi substituída preventivamente antes de romper?',
        r5: 'Porque o Plano de Manutenção Preventiva não continha o item de inspeção de integridade de mangueiras pneumáticas nas moegas.',
        causaRaizFinal: 'Ausência de rotina de inspeção preditiva/preventiva de mangueiras pneumáticas no Plano Geral de Manutenção.',
        responsavel: currentUserName,
        concluidoEm: new Date().toISOString().split('T')[0]
      });
      setSaveSuccessMsg('Simulação 2 (Máquina / Válvula de Moega) carregada com sucesso!');
    } else {
      setCincoPorquesState({
        causaInvestigada: 'Cliente abriu reclamação formal de lote com sacaria contendo peso líquido divergente (-1,2 kg)',
        categoriaInvestigada: 'Medição',
        p1: '1º Por quê: Por que o cliente recebeu sacas com peso inferior ao contratado?',
        r1: 'Porque o ensaque no setor de expedição dosou peso menor do que 60 kg padrão.',
        p2: '2º Por quê: Por que o ensaque dosou peso menor?',
        r2: 'Porque a célula de carga da ensacadeira automática estava com descalibração de offset.',
        p3: '3º Por quê: Por que a célula de carga estava descalibrada?',
        r3: 'Porque sofreu impacto mecânico durante a troca de turno ao ser batida por uma paleteira manual.',
        p4: '4º Por quê: Por que o operador não percebeu a descalibração após a batida?',
        r4: 'Porque não foi realizada a pesagem de conferência com peso-padrão de 50 kg.',
        p5: '5º Por quê: Por que a conferência com peso-padrão não foi realizada?',
        r5: 'Porque o procedimento atual só exigia calibração mensal terceirizada, sem aferição diária interna antes do início do lote.',
        causaRaizFinal: 'Falta de teste diário de verificação com peso-padrão no início de cada ordem de ensaque antes de liberar o carregamento.',
        responsavel: currentUserName,
        concluidoEm: new Date().toISOString().split('T')[0]
      });
      setSaveSuccessMsg('Simulação 3 (Cliente / Peso de Sacaria) carregada com sucesso!');
    }
    setTimeout(() => setSaveSuccessMsg(null), 3500);
  };

  // Gerar Ação 5W2H Diretamente da Causa Raiz Eleita no 6M (1 Clique)
  const handleCriarAcao5W2HParaCausaRaiz = () => {
    if (!activeRecord) return;
    const causaTexto = ishikawaState.causaRaizConclusiva.trim();
    if (!causaTexto) {
      alert('Por favor, defina a Causa Raiz Conclusiva antes de gerar a ação 5W2H.');
      return;
    }

    const prazo = new Date();
    prazo.setDate(prazo.getDate() + 15);
    const prazoStr = prazo.toISOString().split('T')[0];

    const novaAcao: NcAc2Plano5W2HItem = {
      id: `5w2h-${Date.now()}`,
      what: `Eliminar e mitigar a causa: ${causaTexto}`,
      why: `Causa raiz no método 6M (${ishikawaState.categoriaPrincipal || 'Geral'}): ${activeRecord.titulo || activeRecord.descricaoDesvio}`,
      where: activeRecord.onde || 'Setor Operacional / Chão de Fábrica',
      whenStart: new Date().toISOString().split('T')[0],
      whenDeadline: prazoStr,
      who: activeRecord.responsavelInicial || currentUserName,
      how: `Implementar barreiras de controle, manutenção ou instrução técnica para neutralizar a causa "${causaTexto}"`,
      howMuch: 0,
      priority: activeRecord.gravidade === 'Crítica' ? 'Crítica' : 'Alta',
      status: 'Não Iniciado',
      observacoes: `Gerada automaticamente da análise 6M Ishikawa.`
    };

    const planosAtuais = activeRecord.planos5W2H || [];
    const updatedRecord: NcAc2Record = {
      ...activeRecord,
      ishikawa: ishikawaState,
      planos5W2H: [...planosAtuais, novaAcao],
      status: 'PLANO DE AÇÃO',
      workflowStage: 'plano_5w2h',
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUserName
    };

    onSaveRecord(updatedRecord);
    addNcAc2Log(
      'Ação 5W2H da Causa Raiz',
      `Nova ação 5W2H gerada a partir da Causa Raiz 6M para ${activeRecord.numRegistro}`,
      `Ação: "${novaAcao.what}". Responsável: ${novaAcao.who}. Prazo: ${novaAcao.whenDeadline}.`,
      currentUserName,
      activeRecord.id
    );

    setSaveSuccessMsg('Ação 5W2H gerada com sucesso! Redirecionando para o Plano de Ação...');
    setTimeout(() => {
      onNavigateTab('plano_5w2h');
    }, 1200);
  };

  // Sincronizar contexto da Abertura para auxiliar os analistas (SEM CLASSIFICAÇÃO AUTOMÁTICA DE CAUSAS)
  const handleSincronizarAberturaCom6M = () => {
    if (!activeRecord) return;
    const origemNome = activeRecord.origem || 'Interno';

    // Sincroniza apenas ponto de partida dos 5 Porquês se ainda não preenchido
    if (!cincoPorquesState.causaInvestigada || cincoPorquesState.causaInvestigada === activeRecord.titulo) {
      const novaCausaInvestigada = ishikawaState.causaRaizConclusiva || activeRecord.titulo || activeRecord.descricaoDesvio;
      setCincoPorquesState(prev => ({
        ...prev,
        causaInvestigada: novaCausaInvestigada,
        categoriaInvestigada: ishikawaState.categoriaPrincipal || prev.categoriaInvestigada,
        p1: `1º Por quê: Por que ocorreu "${novaCausaInvestigada}"?`
      }));
    }

    setSaveSuccessMsg(`Contexto da Abertura (Origem: ${origemNome}) disponibilizado para análise! Utilize os botões nos braços do 6M para confirmar causas.`);
    setTimeout(() => setSaveSuccessMsg(null), 3500);
  };

  // Gerar Ordem de Serviço da Causa de Máquina no 6M
  const handleGerarOsDeMaquina = async () => {
    if (!activeRecord) return;
    try {
      const res = await criarOsVinculadaNc(
        activeRecord,
        currentUserName,
        ishikawaState.causaRaizConclusiva || activeRecord.onde || 'Causa de Máquina apontada no 6M'
      );
      const updatedRecord: NcAc2Record = {
        ...activeRecord,
        osVinculadaId: res.id,
        osVinculadaNumero: res.numeroOSFormatado,
        atualizadoEm: new Date().toISOString(),
        atualizadoPor: currentUserName
      };
      onSaveRecord(updatedRecord);
      setSaveSuccessMsg(`Ordem de Serviço ${res.numeroOSFormatado} aberta na Manutenção com sucesso!`);
      setTimeout(() => setSaveSuccessMsg(null), 4000);
    } catch (err: any) {
      alert(err?.message || 'Erro ao gerar ordem de serviço de manutenção.');
    }
  };

  // ---------------------------------------------------------------------------
  // ESTADOS DO PARETO 80/20
  // ---------------------------------------------------------------------------
  const [paretoSetorFilter, setParetoSetorFilter] = useState<string>('TODOS');
  const [paretoStatusFilter, setParetoStatusFilter] = useState<string>('TODOS');
  const [paretoNcFilter, setParetoNcFilter] = useState<string>('TODAS');
  const [incluirSimulacoesPareto, setIncluirSimulacoesPareto] = useState(false);
  const [selectedParetoCategory, setSelectedParetoCategory] = useState<string | null>(null);

  const paretoCalculo = useMemo(() => {
    const counts: Record<string, { total: number; ncs: NcAc2Record[] }> = {
      'Método': { total: 0, ncs: [] },
      'Máquina': { total: 0, ncs: [] },
      'Mão de Obra': { total: 0, ncs: [] },
      'Material': { total: 0, ncs: [] },
      'Medição': { total: 0, ncs: [] },
      'Meio Ambiente': { total: 0, ncs: [] }
    };
    const semClassificacaoNcs: NcAc2Record[] = [];

    const filteredRecords = records.filter(r => {
      if (!incluirSimulacoesPareto && (r.isTestRecord || r.isSimulacao)) return false;
      if (paretoNcFilter !== 'TODAS' && r.id !== paretoNcFilter) return false;
      if (paretoSetorFilter !== 'TODOS' && r.departamento !== paretoSetorFilter) return false;
      if (paretoStatusFilter !== 'TODOS' && r.status !== paretoStatusFilter) return false;
      return true;
    });

    filteredRecords.forEach(r => {
      const ishi = r.ishikawa;
      let teveClassificacao = false;

      // 1. Prioridade Absoluta: Causa Raiz Homologada (5 Porquês ou Conclusão 6M)
      const causaRaizHomologada = r.cincoPorques?.causaRaizFinal?.trim() || ishi?.cincoPorques?.causaRaizFinal?.trim() || ishi?.causaRaizConclusiva?.trim();
      const categoriaHomologada = (r.cincoPorques?.categoriaInvestigada as any) || ishi?.categoriaPrincipal;

      if (causaRaizHomologada && categoriaHomologada && counts[categoriaHomologada]) {
        counts[categoriaHomologada].total += 1;
        teveClassificacao = true;
        if (!counts[categoriaHomologada].ncs.some(x => x.id === r.id)) {
          counts[categoriaHomologada].ncs.push(r);
        }
      } else if (ishi) {
        // 2. Se ainda não há causa raiz homologada mas analistas registraram causas no 6M (sem duplicar contenções ou hipóteses)
        const categorias: Array<{ nome: string; itens?: string[] }> = [
          { nome: 'Método', itens: ishi.metodo },
          { nome: 'Máquina', itens: ishi.maquina },
          { nome: 'Mão de Obra', itens: ishi.maoDeObra },
          { nome: 'Material', itens: ishi.material },
          { nome: 'Medição', itens: ishi.medicao },
          { nome: 'Meio Ambiente', itens: ishi.meioAmbiente }
        ];

        // Se houver uma categoria principal definida
        if (ishi.categoriaPrincipal && counts[ishi.categoriaPrincipal]) {
          counts[ishi.categoriaPrincipal].total += 1;
          teveClassificacao = true;
          if (!counts[ishi.categoriaPrincipal].ncs.some(x => x.id === r.id)) {
            counts[ishi.categoriaPrincipal].ncs.push(r);
          }
        } else {
          // Contabiliza cada categoria que contenha causas reais adicionadas (apenas 1 incidência por categoria por NC para não inflar)
          categorias.forEach(cat => {
            if (cat.itens && cat.itens.length > 0) {
              counts[cat.nome].total += 1;
              teveClassificacao = true;
              if (!counts[cat.nome].ncs.some(x => x.id === r.id)) {
                counts[cat.nome].ncs.push(r);
              }
            }
          });
        }
      }

      // Se a ocorrência ainda não possui análise ou causas validadas, isola em lista própria
      if (!teveClassificacao) {
        if (!semClassificacaoNcs.some(x => x.id === r.id)) {
          semClassificacaoNcs.push(r);
        }
      }
    });

    // Exibe exclusivamente as categorias reais 6M no Pareto (sem poluir com "Sem classificação")
    const comOcorrencias = Object.entries(counts).filter(([_, info]) => info.total > 0);
    const entradas = comOcorrencias.length > 0 ? comOcorrencias : Object.entries(counts);

    const sorted = entradas
      .map(([categoria, info]) => ({
        categoria,
        ocorrencias: info.total,
        records: info.ncs
      }))
      .sort((a, b) => b.ocorrencias - a.ocorrencias);

    // Denominador: soma das ocorrências das causas classificadas
    const grandTotalCausas = sorted.reduce((sum, item) => sum + item.ocorrencias, 0);

    let acumuladoSoma = 0;
    const paretoItems = sorted.map(item => {
      acumuladoSoma += item.ocorrencias;
      const pct = grandTotalCausas > 0 ? Math.round((item.ocorrencias / grandTotalCausas) * 100) : 0;
      const pctAcumulado = grandTotalCausas > 0 ? Math.min(100, Math.round((acumuladoSoma / grandTotalCausas) * 100)) : 0;
      return {
        ...item,
        percentual: pct,
        acumulado: pctAcumulado,
        vital: grandTotalCausas > 0 && (pctAcumulado <= 80 || (pctAcumulado - pct < 80))
      };
    });

    return {
      paretoData: paretoItems,
      totalOcorrenciasFiltradas: filteredRecords.length,
      totalCausasClassificadas: grandTotalCausas,
      semClassificacaoCount: semClassificacaoNcs.length,
      semClassificacaoRecords: semClassificacaoNcs
    };
  }, [records, paretoSetorFilter, paretoStatusFilter, paretoNcFilter, incluirSimulacoesPareto]);

  const { 
    paretoData, 
    totalOcorrenciasFiltradas, 
    totalCausasClassificadas, 
    semClassificacaoCount, 
    semClassificacaoRecords 
  } = paretoCalculo;

  // NCs da categoria clicada no Pareto
  const registrosDaCategoriaPareto = useMemo(() => {
    if (!selectedParetoCategory) return [];
    const item = paretoData.find(p => p.categoria === selectedParetoCategory);
    return item ? item.records : [];
  }, [paretoData, selectedParetoCategory]);

  // ---------------------------------------------------------------------------
  // ESTADOS DA MATRIZ FMEA
  // ---------------------------------------------------------------------------
  const [fmeaList, setFmeaList] = useState<NcAc2FmeaItem[]>([]);
  const [isFmeaModalOpen, setIsFmeaModalOpen] = useState(false);
  const [editingFmeaId, setEditingFmeaId] = useState<string | null>(null);

  // Form de FMEA com todos os campos solicitados (Item 7)
  const [fmeaProcesso, setFmeaProcesso] = useState('');
  const [fmeaModoFalha, setFmeaModoFalha] = useState('');
  const [fmeaEfeito, setFmeaEfeito] = useState('');
  const [fmeaCausa, setFmeaCausa] = useState('');
  const [fmeaControles, setFmeaControles] = useState('');
  const [fmeaSeveridade, setFmeaSeveridade] = useState<number>(7);
  const [fmeaOcorrencia, setFmeaOcorrencia] = useState<number>(5);
  const [fmeaDeteccao, setFmeaDeteccao] = useState<number>(4);
  const [fmeaAcaoRecomendada, setFmeaAcaoRecomendada] = useState('');
  const [fmeaResponsavel, setFmeaResponsavel] = useState('');
  const [fmeaPrazo, setFmeaPrazo] = useState('');
  const [fmeaStatus, setFmeaStatus] = useState<'Não Iniciado' | 'Em Andamento' | 'Concluído'>('Não Iniciado');
  const [fmeaValidadoTecnico, setFmeaValidadoTecnico] = useState(false);
  const [fmeaSugestaoOriginal, setFmeaSugestaoOriginal] = useState(false);

  useEffect(() => {
    if (activeRecord) {
      setFmeaList(activeRecord.fmea || []);
    }
  }, [activeRecord?.id]);

  const fmeaCalculatedRpn = useMemo(() => {
    return fmeaSeveridade * fmeaOcorrencia * fmeaDeteccao;
  }, [fmeaSeveridade, fmeaOcorrencia, fmeaDeteccao]);

  const handleOpenNewFmeaModal = () => {
    setEditingFmeaId(null);
    setFmeaProcesso(activeRecord?.departamento || '');
    setFmeaModoFalha('');
    setFmeaEfeito('');
    setFmeaCausa(activeRecord?.ishikawa?.causaRaizConclusiva || '');
    setFmeaControles('');
    setFmeaSeveridade(7);
    setFmeaOcorrencia(5);
    setFmeaDeteccao(4);
    setFmeaAcaoRecomendada('');
    setFmeaResponsavel(activeRecord?.responsavelInicial || currentUserName);
    const prazoFuturo = new Date();
    prazoFuturo.setDate(prazoFuturo.getDate() + 15);
    setFmeaPrazo(prazoFuturo.toISOString().split('T')[0]);
    setFmeaStatus('Não Iniciado');
    setFmeaValidadoTecnico(true); // Se o usuário cria manualmente, ele é o próprio avaliador
    setFmeaSugestaoOriginal(false);
    setIsFmeaModalOpen(true);
  };

  const handleOpenEditFmeaModal = (item: NcAc2FmeaItem) => {
    setEditingFmeaId(item.id);
    setFmeaProcesso(item.processo || activeRecord?.departamento || '');
    setFmeaModoFalha(item.modoFalha);
    setFmeaEfeito(item.efeitoPotencial);
    setFmeaCausa(item.causaPotencial);
    setFmeaControles(item.controlesExistentes || '');
    setFmeaSeveridade(item.severidade);
    setFmeaOcorrencia(item.ocorrencia);
    setFmeaDeteccao(item.deteccao);
    setFmeaAcaoRecomendada(item.acaoRecomendada || '');
    setFmeaResponsavel(item.responsavel || '');
    setFmeaPrazo(item.prazo || '');
    setFmeaStatus(item.status || 'Não Iniciado');
    setFmeaValidadoTecnico(item.validadoTecnico ?? false);
    setFmeaSugestaoOriginal(item.sugestaoOriginal ?? false);
    setIsFmeaModalOpen(true);
  };

  const handleSaveFmeaItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRecord) return;
    if (activeRecord.status === 'ENCERRADA') {
      alert('Bloqueio SGQ: Esta ocorrência está ENCERRADA. A Matriz FMEA não pode ser alterada sem reabertura formal.');
      return;
    }
    if (!fmeaModoFalha.trim() || !fmeaEfeito.trim()) {
      alert('Informe o Modo de Falha e o Efeito Potencial.');
      return;
    }

    const calculatedRpn = fmeaSeveridade * fmeaOcorrencia * fmeaDeteccao;

    let updatedList: NcAc2FmeaItem[];
    const agoraStr = getLocalDateStr();
    if (editingFmeaId) {
      updatedList = fmeaList.map(item => item.id === editingFmeaId ? {
        ...item,
        processo: fmeaProcesso.trim() || undefined,
        modoFalha: fmeaModoFalha.trim(),
        efeitoPotencial: fmeaEfeito.trim(),
        causaPotencial: fmeaCausa.trim(),
        controlesExistentes: fmeaControles.trim() || undefined,
        severidade: fmeaSeveridade,
        ocorrencia: fmeaOcorrencia,
        deteccao: fmeaDeteccao,
        rpn: calculatedRpn,
        acaoRecomendada: fmeaAcaoRecomendada.trim() || undefined,
        responsavel: fmeaResponsavel.trim() || undefined,
        prazo: fmeaPrazo || undefined,
        status: fmeaStatus,
        validadoTecnico: fmeaValidadoTecnico,
        validadoPor: fmeaValidadoTecnico ? currentUserName : undefined,
        dataValidacao: fmeaValidadoTecnico ? agoraStr : undefined,
        sugestaoOriginal: fmeaSugestaoOriginal
      } : item);
    } else {
      const newItem: NcAc2FmeaItem = {
        id: `fmea-${Date.now()}`,
        processo: fmeaProcesso.trim() || undefined,
        modoFalha: fmeaModoFalha.trim(),
        efeitoPotencial: fmeaEfeito.trim(),
        causaPotencial: fmeaCausa.trim(),
        controlesExistentes: fmeaControles.trim() || undefined,
        severidade: fmeaSeveridade,
        ocorrencia: fmeaOcorrencia,
        deteccao: fmeaDeteccao,
        rpn: calculatedRpn,
        acaoRecomendada: fmeaAcaoRecomendada.trim() || undefined,
        responsavel: fmeaResponsavel.trim() || undefined,
        prazo: fmeaPrazo || undefined,
        status: fmeaStatus,
        validadoTecnico: fmeaValidadoTecnico,
        validadoPor: fmeaValidadoTecnico ? currentUserName : undefined,
        dataValidacao: fmeaValidadoTecnico ? agoraStr : undefined,
        sugestaoOriginal: fmeaSugestaoOriginal
      };
      updatedList = [...fmeaList, newItem];
    }

    setFmeaList(updatedList);
    setIsFmeaModalOpen(false);

    const updatedRecord: NcAc2Record = {
      ...activeRecord,
      fmea: updatedList,
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUserName
    };

    onSaveRecord(updatedRecord);
    addNcAc2Log(
      editingFmeaId ? 'Alteração de FMEA' : 'Criação de FMEA',
      `Matriz FMEA atualizada para ${activeRecord.numRegistro}`,
      `Modo de falha: "${fmeaModoFalha}". NPR calculado: ${calculatedRpn} (S:${fmeaSeveridade} × O:${fmeaOcorrencia} × D:${fmeaDeteccao}).`,
      currentUserName,
      activeRecord.id
    );
  };

  // Modal homologado de confirmação de exclusão de FMEA
  const [modalDeleteFmeaConfirm, setModalDeleteFmeaConfirm] = useState<{
    isOpen: boolean;
    itemId: string;
    itemDesc: string;
  }>({
    isOpen: false,
    itemId: '',
    itemDesc: ''
  });

  const handleDeleteFmeaItem = (itemId: string) => {
    if (!activeRecord) return;
    if (activeRecord.status === 'ENCERRADA') {
      alert('Bloqueio SGQ: Não é permitido excluir itens de FMEA de uma ocorrência ENCERRADA.');
      return;
    }
    const item = fmeaList.find(i => i.id === itemId);
    setModalDeleteFmeaConfirm({
      isOpen: true,
      itemId,
      itemDesc: item?.modoFalha || 'Item de FMEA'
    });
  };

  const handleConfirmDeleteFmeaEfetivo = () => {
    if (!activeRecord) return;
    const { itemId } = modalDeleteFmeaConfirm;

    const updatedList = fmeaList.filter(item => item.id !== itemId);
    setFmeaList(updatedList);

    const updatedRecord: NcAc2Record = {
      ...activeRecord,
      fmea: updatedList,
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUserName
    };

    onSaveRecord(updatedRecord);
    addNcAc2Log(
      'Exclusão de FMEA',
      `Item removido do FMEA em ${activeRecord.numRegistro}`,
      `Linha de ID ${itemId} removida.`,
      currentUserName,
      activeRecord.id
    );

    setModalDeleteFmeaConfirm({ isOpen: false, itemId: '', itemDesc: '' });
  };

  // Converter item de FMEA em Ação 5W2H
  const handleConverterFmeaEm5W2H = (fmeaItem: NcAc2FmeaItem) => {
    if (!activeRecord) return;
    const acaoTexto = fmeaItem.acaoRecomendada || `Contenção e mitigação do modo de falha: ${fmeaItem.modoFalha}`;
    const responsavel = fmeaItem.responsavel || activeRecord.responsavelInicial || currentUserName;
    const prazoPadrao = new Date();
    prazoPadrao.setDate(prazoPadrao.getDate() + 15);
    const prazoStr = prazoPadrao.toISOString().split('T')[0];

    const novaAcao: NcAc2Plano5W2HItem = {
      id: `5w2h-${Date.now()}`,
      what: acaoTexto,
      why: `Mitigar modo de falha com NPR ${fmeaItem.rpn}: ${fmeaItem.efeitoPotencial}`,
      where: activeRecord.onde || 'Setor / Chão de fábrica',
      whenStart: new Date().toISOString().split('T')[0],
      whenDeadline: prazoStr,
      who: responsavel,
      how: `Implementar barreiras de controle contra a causa raiz: ${fmeaItem.causaPotencial}`,
      howMuch: 0,
      priority: fmeaItem.rpn >= 200 ? 'Crítica' : fmeaItem.rpn >= 120 ? 'Alta' : 'Média',
      status: 'Não Iniciado',
      origemFmeaId: fmeaItem.id,
      observacoes: `Ação gerada a partir da Matriz FMEA (NPR=${fmeaItem.rpn}).`
    };

    const planosAtuais = activeRecord.planos5W2H || [];
    const updatedRecord: NcAc2Record = {
      ...activeRecord,
      planos5W2H: [...planosAtuais, novaAcao],
      status: activeRecord.status === 'ABERTA' || activeRecord.status === 'EM ANÁLISE' ? 'PLANO DE AÇÃO' : activeRecord.status,
      workflowStage: activeRecord.workflowStage === 'aberto' || activeRecord.workflowStage === 'analise_causa' ? 'plano_5w2h' : activeRecord.workflowStage,
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUserName
    };

    onSaveRecord(updatedRecord);
    addNcAc2Log(
      'Criação de Plano de Ação',
      `Ação 5W2H convertida do FMEA para ${activeRecord.numRegistro}`,
      `Ação: "${acaoTexto}" vinculada ao responsável ${responsavel} com prazo ${prazoStr}.`,
      currentUserName,
      activeRecord.id
    );

    alert(`Ação criada com sucesso a partir do FMEA! Redirecionando para o Plano de Ação 5W2H...`);
    onNavigateTab('plano_5w2h');
  };

  // Pré-preencher FMEA a partir da Causa Raiz do 6M (Integração Direta como Sugestão Técnica)
  const handleImportarCausaRaizParaFmea = () => {
    if (!activeRecord) return;
    const causaTexto = activeRecord.ishikawa?.causaRaizConclusiva || '';
    if (!causaTexto) {
      alert('Esta ocorrência ainda não possui Causa Raiz Conclusiva eleita no 6M Ishikawa.');
      return;
    }

    setEditingFmeaId(null);
    setFmeaProcesso(activeRecord.departamento || '');
    setFmeaModoFalha(activeRecord.titulo || activeRecord.descricaoDesvio.slice(0, 50));
    setFmeaEfeito(activeRecord.descricaoDesvio);
    setFmeaCausa(causaTexto);
    // REGRA SGQ: Não transformar automaticamente disposição/contenção em controle preventivo existente
    setFmeaControles(''); 
    setFmeaSeveridade(activeRecord.gravidade === 'Crítica' ? 9 : activeRecord.gravidade === 'Alta' ? 8 : activeRecord.gravidade === 'Média' ? 6 : 4);
    setFmeaOcorrencia(5);
    setFmeaDeteccao(4);
    setFmeaAcaoRecomendada(`Mitigar e eliminar a causa raiz investigada: ${causaTexto}`);
    setFmeaResponsavel(activeRecord.responsavelInicial || currentUserName);
    const prazoFuturo = new Date();
    prazoFuturo.setDate(prazoFuturo.getDate() + 15);
    setFmeaPrazo(getLocalDateStr(prazoFuturo));
    setFmeaStatus('Não Iniciado');
    setFmeaValidadoTecnico(false); // Valores importados são sugestões até revisão humana explícita
    setFmeaSugestaoOriginal(true);
    setIsFmeaModalOpen(true);
  };

  // Pré-preencher FMEA a partir da falha de máquina registrada na Abertura (Como Sugestão)
  const handleImportarMaquinaParaFmea = () => {
    if (!activeRecord || !activeRecord.envolveMaquina) return;
    setEditingFmeaId(null);
    setFmeaProcesso(activeRecord.departamento || 'Manutenção / Produção');
    setFmeaModoFalha(`Falha ${activeRecord.tipoFalhaMaquina || 'Técnica'} no equipamento ${activeRecord.equipamentoTag || ''}`);
    setFmeaEfeito(activeRecord.descricaoDesvio);
    setFmeaCausa(activeRecord.descricaoFalhaMaquina || `Desvio mecânico/elétrico no equipamento ${activeRecord.equipamentoTag || ''}`);
    setFmeaControles(''); // Controles devem ser revisados e informados pelo responsável
    setFmeaSeveridade(activeRecord.gravidade === 'Crítica' ? 9 : activeRecord.gravidade === 'Alta' ? 8 : activeRecord.gravidade === 'Média' ? 6 : 4);
    setFmeaOcorrencia(5);
    setFmeaDeteccao(4);
    setFmeaAcaoRecomendada('Revisão técnica especializada e substituição preventiva de componentes');
    setFmeaResponsavel(activeRecord.responsavelInicial || currentUserName);
    const prazoFuturo = new Date();
    prazoFuturo.setDate(prazoFuturo.getDate() + 15);
    setFmeaPrazo(getLocalDateStr(prazoFuturo));
    setFmeaStatus('Não Iniciado');
    setFmeaValidadoTecnico(false); // Sugestão pré-preenchida pendente de validação
    setFmeaSugestaoOriginal(true);
    setIsFmeaModalOpen(true);
  };

  return (
    <div className="space-y-6">
      
      {/* BARRA SUPERIOR: SELETOR DE FERRAMENTAS (6M | 5 PORQUÊS | PARETO | FMEA) + SELETOR DE NC */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-4">
        
        {/* Seletor com Foco no 6M e Ferramentas Complementares Recomendadas */}
        {(() => {
          const exigencias = activeRecord ? getExigenciasCriticidade(activeRecord.gravidade || 'Média') : null;
          const temCausa = Boolean(
            activeRecord?.cincoPorques?.causaRaizFinal?.trim() || 
            activeRecord?.ishikawa?.causaRaizConclusiva?.trim()
          );

          const isFmeaObrigatorio = activeRecord && (
            activeRecord.gravidade === 'Crítica' || 
            activeRecord.gravidade === 'Alta' || 
            Boolean(exigencias?.requerFmea) ||
            activeRecord.origem === 'Cliente' ||
            activeRecord.origem === 'Reclamação'
          );

          return (
            <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700">
              {/* Ferramenta Principal: 6M Ishikawa */}
              <button
                type="button"
                onClick={() => setCurrentView('6M')}
                className={`flex items-center space-x-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  currentView === '6M'
                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <GitFork className="w-4 h-4" />
                <span>6M (Ishikawa Principal)</span>
                <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-200 font-extrabold uppercase">
                  Foco Inicial
                </span>
              </button>

              {/* Botão de Alternar Ferramentas Avançadas / Complementares */}
              <button
                type="button"
                onClick={() => setShowAdvancedTools(prev => !prev)}
                className="px-2.5 py-2 rounded-lg text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center gap-1 transition cursor-pointer"
                title="Mostrar/Ocultar ferramentas avançadas e complementares"
              >
                <span>Ferramentas Complementares</span>
                {showAdvancedTools ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>

              {/* Ferramentas Complementares Visíveis Quando Expandido ou Quando Ativas */}
              {(showAdvancedTools || currentView !== '6M') && (
                <>
                  {/* 5 Porquês */}
                  <button
                    type="button"
                    onClick={() => setCurrentView('5PORQUES')}
                    className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      currentView === '5PORQUES'
                        ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                    <span>5 Porquês</span>
                    <span className="text-[9px] px-1.5 py-0.2 rounded bg-purple-200 dark:bg-purple-900/80 text-purple-900 dark:text-purple-200 font-bold uppercase">
                      Recomendado para aprofundar
                    </span>
                  </button>

                  {/* Pareto */}
                  <button
                    type="button"
                    onClick={() => setCurrentView('PARETO')}
                    className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      currentView === 'PARETO'
                        ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <TrendingUp className="w-3.5 h-3.5" />
                    <span>Pareto</span>
                    <span className="text-[9px] px-1.5 py-0.2 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold uppercase">
                      Recorrência & Consolidado
                    </span>
                  </button>

                  {/* FMEA */}
                  <button
                    type="button"
                    onClick={() => setCurrentView('FMEA')}
                    className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      currentView === 'FMEA'
                        ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Flame className="w-3.5 h-3.5" />
                    <span>FMEA</span>
                    {isFmeaObrigatorio ? (
                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-rose-200 dark:bg-rose-950 text-rose-800 dark:text-rose-200 font-extrabold uppercase">
                        Obrigatório (Alta/Risco)
                      </span>
                    ) : (
                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium uppercase">
                        Opcional
                      </span>
                    )}
                  </button>
                </>
              )}
            </div>
          );
        })()}

        {/* Seletor de Ocorrência Integrado para as 4 Ferramentas */}
        <div className="flex items-center space-x-2.5">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-emerald-500" />
            <span>{currentView === 'PARETO' ? 'Filtro de Ocorrência:' : 'Ocorrência em Análise:'}</span>
          </span>
          <select
            value={currentView === 'PARETO' ? paretoNcFilter : (activeRecord?.id || '')}
            onChange={(e) => {
              const val = e.target.value;
              if (currentView === 'PARETO') {
                setParetoNcFilter(val);
                if (val !== 'TODAS') {
                  onSelectRecord(val);
                }
              } else {
                onSelectRecord(val);
                setParetoNcFilter(val);
              }
            }}
            disabled={records.length === 0}
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 text-xs font-bold focus:ring-2 focus:ring-emerald-500 outline-none max-w-[280px] sm:max-w-md truncate disabled:opacity-60 cursor-pointer shadow-xs"
          >
            {records.length === 0 ? (
              <option value="">Nenhuma ocorrência cadastrada</option>
            ) : (
              <>
                {currentView === 'PARETO' && (
                  <option value="TODAS">🌐 Todas as Ocorrências (Consolidado Geral)</option>
                )}
                {records.map(rec => (
                  <option key={rec.id} value={rec.id}>
                    {rec.numRegistro} - {rec.titulo || rec.descricaoDesvio.slice(0, 35)} ({rec.status || 'ABERTA'})
                  </option>
                ))}
              </>
            )}
          </select>
        </div>
      </div>

      {/* CARD INFORMATIVO COMPLETO DA NC ATIVA COM ORIGEM DESTACADA E DADOS DA ABERTURA */}
      {currentView !== 'PARETO' && activeRecord && (() => {
        const origemInfo = getOrigemBadge(activeRecord.origem);
        const causaRaizApurada = activeRecord.cincoPorques?.causaRaizFinal || activeRecord.ishikawa?.cincoPorques?.causaRaizFinal || activeRecord.ishikawa?.causaRaizConclusiva;
        return (
          <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-slate-100">
                    {activeRecord.numRegistro}: {activeRecord.titulo}
                  </span>
                  
                  {/* Badge de Origem em Alto Destaque */}
                  <span 
                    className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold border flex items-center gap-1.5 ${origemInfo.bgColor} ${origemInfo.textColor} ${origemInfo.borderColor}`}
                    title={origemInfo.desc}
                  >
                    <span>Origem:</span>
                    <strong>{origemInfo.label}</strong>
                  </span>

                  {/* Status do Workflow */}
                  {(() => {
                    const temCausa = Boolean(
                      activeRecord.cincoPorques?.causaRaizFinal?.trim() ||
                      activeRecord.ishikawa?.cincoPorques?.causaRaizFinal?.trim() ||
                      activeRecord.ishikawa?.causaRaizConclusiva?.trim()
                    );
                    const totalPlanos = activeRecord.planos5W2H?.length || 0;
                    const st = (temCausa && totalPlanos === 0 && activeRecord.status !== 'ENCERRADA')
                      ? 'Aguardando Plano de Ação'
                      : (activeRecord.status || 'ABERTA');

                    return (
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        st === 'Aguardando Plano de Ação' ? 'bg-purple-100 text-purple-900 dark:bg-purple-950/80 dark:text-purple-200 border border-purple-300 font-extrabold animate-pulse' :
                        st === 'ABERTA' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' :
                        st === 'EM ANÁLISE' ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300' :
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

                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                  <strong>Descrição do Desvio:</strong> {activeRecord.descricaoDesvio}
                </p>
              </div>

              {/* Informações Complementares da Abertura */}
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400 shrink-0">
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                  Setor: <strong className="text-slate-800 dark:text-slate-200">{activeRecord.departamento}</strong>
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                  Gravidade: <strong className="text-slate-800 dark:text-slate-200">{activeRecord.gravidade}</strong>
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                  Data: <strong className="text-slate-800 dark:text-slate-200">{activeRecord.dataAbertura}</strong>
                </span>
              </div>
            </div>

            {/* Linha de Rastreabilidade Operacional da Abertura */}
            <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center gap-3 text-[11px] text-slate-600 dark:text-slate-400">
              {activeRecord.empresaOrigem && (
                <span className="flex items-center gap-1 bg-slate-50 dark:bg-slate-800/60 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                  <Building2 className="w-3 h-3 text-indigo-500" />
                  <span>Empresa/Parceiro: <strong>{activeRecord.empresaOrigem}</strong></span>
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
                  <span>Lote: <strong>{activeRecord.lote}</strong> {activeRecord.quantidade ? `(Qtd: ${activeRecord.quantidade})` : ''}</span>
                </span>
              )}

              {activeRecord.envolveMaquina && activeRecord.equipamentoTag && (
                <span className="flex items-center gap-1 bg-slate-50 dark:bg-slate-800/60 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                  <Cpu className="w-3 h-3 text-sky-500" />
                  <span>Máquina/Tag: <strong>{activeRecord.equipamentoTag}</strong></span>
                </span>
              )}

              {activeRecord.acaoImediataContencao && (
                <span className="flex items-center gap-1 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 rounded text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  <span>Contenção Imediata: <strong>{activeRecord.acaoImediataContencao}</strong></span>
                </span>
              )}

              {causaRaizApurada && (
                <span className="flex items-center gap-1 bg-purple-50 dark:bg-purple-950/40 px-2.5 py-0.5 rounded text-purple-800 dark:text-purple-300 border border-purple-200 dark:border-purple-800 font-semibold ml-auto">
                  <Sparkles className="w-3 h-3 text-purple-600" />
                  <span>Causa Raiz Homologada: <strong>{causaRaizApurada}</strong></span>
                </span>
              )}
            </div>
          </div>
        );
      })()}

      {/* ===================================================================== */}
      {/* 1. VISUALIZAÇÃO: 6M (ISHIKAWA)                                        */}
      {/* ===================================================================== */}
      {currentView === '6M' && !activeRecord && (
        <div className="p-12 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center">
            <GitFork size={28} />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Nenhuma ocorrência registrada para análise
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1">
              Para realizar a análise de causas 6M (Ishikawa), cadastre primeiro uma Não Conformidade real na aba Visão Geral ou Lista Mestre.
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
      )}

      {currentView === '6M' && activeRecord && (
        <div className="space-y-6 animate-fadeIn">
          {saveSuccessMsg && (
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 flex items-center space-x-2 text-sm font-semibold">
              <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
              <span>{saveSuccessMsg}</span>
            </div>
          )}

          {/* Painel Exclusivo: Contexto Herdado da Abertura (Recolhível - Item 4: foco no formulário de causa) */}
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
            <button
              type="button"
              onClick={() => setIsContextoAberturaExpanded(prev => !prev)}
              className="w-full p-3.5 sm:p-4 flex items-center justify-between text-left hover:bg-slate-100/70 dark:hover:bg-slate-800/50 transition cursor-pointer"
            >
              <div className="flex items-center space-x-2.5">
                <span className="p-1.5 rounded-lg bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold text-xs">
                  ℹ️ Contexto da Abertura
                </span>
                <span className="font-bold text-xs sm:text-sm text-slate-800 dark:text-slate-200">
                  Dados Registrados na Abertura (Referência Operacional)
                </span>
              </div>
              <div className="flex items-center space-x-2 text-xs font-semibold text-slate-500">
                <span className="text-[11px] hidden sm:inline">{isContextoAberturaExpanded ? 'Ocultar detalhes' : 'Ver dados de referência'}</span>
                {isContextoAberturaExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </div>
            </button>

            {isContextoAberturaExpanded && (
              <div className="p-4 sm:p-5 pt-0 border-t border-slate-200/60 dark:border-slate-800/60 mt-1 space-y-3">
                <span className="text-[11px] text-slate-500 italic block pt-2">
                  Atenção: Os dados abaixo fornecem apenas contexto operacional e não são considerados causas até confirmação pelo analista.
                </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {/* Contexto: Máquina/Equipamento */}
              <div className="p-3 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-1.5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-slate-500 font-semibold text-[11px]">
                    <span className="flex items-center gap-1"><Cpu className="w-3.5 h-3.5 text-sky-500" /> Máquina/Equipamento:</span>
                    <span className={activeRecord.envolveMaquina ? 'text-sky-600 dark:text-sky-400 font-bold' : 'text-slate-400'}>
                      {activeRecord.envolveMaquina ? 'Sim (Envolve)' : 'Não'}
                    </span>
                  </div>
                  <p className="text-slate-800 dark:text-slate-200 font-medium text-[11px] mt-1">
                    {activeRecord.equipamentoTag ? `Tag: ${activeRecord.equipamentoTag}` : 'Nenhum equipamento específico'}: {activeRecord.descricaoFalhaMaquina || activeRecord.tipoFalhaMaquina || 'Sem detalhe de falha cadastrado'}
                  </p>
                </div>
                {activeRecord.envolveMaquina && activeRecord.equipamentoTag && (
                  <button
                    type="button"
                    onClick={() => {
                      const causaTexto = `Equipamento ${activeRecord.equipamentoTag}: ${activeRecord.descricaoFalhaMaquina || activeRecord.tipoFalhaMaquina || 'Desvio mecânico/elétrico relatado na abertura'}`;
                      if (!ishikawaState.maquina.includes(causaTexto)) {
                        handleAddCause('maquina', causaTexto);
                      } else {
                        alert('Esta causa já foi importada no braço Máquina.');
                      }
                    }}
                    className="w-full mt-2 py-1.5 px-2 rounded-lg bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/60 dark:hover:bg-sky-900/60 border border-sky-300 dark:border-sky-800 text-sky-700 dark:text-sky-300 font-bold text-[11px] flex items-center justify-center gap-1 transition cursor-pointer"
                    title="Importar os dados da máquina explicitamente como causa investigada no braço Máquina"
                  >
                    <Plus className="w-3 h-3 text-sky-600" />
                    <span>Importar para Máquina</span>
                  </button>
                )}
              </div>

              {/* Contexto: Lote / Insumo */}
              <div className="p-3 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-1.5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-slate-500 font-semibold text-[11px]">
                    <span className="flex items-center gap-1"><Box className="w-3.5 h-3.5 text-amber-500" /> Lote e Matéria-prima:</span>
                  </div>
                  <p className="text-slate-800 dark:text-slate-200 font-medium text-[11px] mt-1">
                    {activeRecord.lote ? `Lote: ${activeRecord.lote}` : 'Sem lote apontado'} {activeRecord.empresaOrigem ? `• Fornecedor: ${activeRecord.empresaOrigem}` : ''}
                  </p>
                </div>
                {activeRecord.lote && (
                  <button
                    type="button"
                    onClick={() => {
                      const causaTexto = `Lote investigado: ${activeRecord.lote}${activeRecord.empresaOrigem ? ` (Fornecedor: ${activeRecord.empresaOrigem})` : ''}`;
                      if (!ishikawaState.material.includes(causaTexto)) {
                        handleAddCause('material', causaTexto);
                      } else {
                        alert('Esta causa já foi importada no braço Material.');
                      }
                    }}
                    className="w-full mt-2 py-1.5 px-2 rounded-lg bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/60 dark:hover:bg-amber-900/60 border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300 font-bold text-[11px] flex items-center justify-center gap-1 transition cursor-pointer"
                    title="Importar lote sob investigação para o braço Material"
                  >
                    <Plus className="w-3 h-3 text-amber-600" />
                    <span>Importar para Material</span>
                  </button>
                )}
              </div>

              {/* Contexto: Contenção Imediata (Segregada) */}
              <div className="p-3 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-1.5">
                <div className="flex items-center justify-between text-slate-500 font-semibold text-[11px]">
                  <span className="flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Ação de Contenção:</span>
                  <span className="text-[10px] text-emerald-600 font-bold uppercase">Segregada</span>
                </div>
                <p className="text-slate-800 dark:text-slate-200 font-medium text-[11px] mt-1">
                  {activeRecord.acaoImediataContencao || 'Nenhuma contenção imediata registrada'}
                </p>
                <span className="text-[10px] text-slate-400 block italic">
                  A contenção trata o sintoma imediato; não deve ser inserida como causa do 6M.
                </span>
              </div>

              {/* Contexto: Origem & Gravidade */}
              <div className="p-3 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-1.5">
                <div className="flex items-center justify-between text-slate-500 font-semibold text-[11px]">
                  <span className="flex items-center gap-1"><Layers className="w-3.5 h-3.5 text-purple-500" /> Origem e Gravidade:</span>
                </div>
                <p className="text-slate-800 dark:text-slate-200 font-medium text-[11px] mt-1">
                  Origem: <strong>{activeRecord.origem || 'Interno'}</strong> • Gravidade: <strong>{activeRecord.gravidade}</strong>
                </p>
                <span className="text-[10px] text-slate-400 block italic">
                  Setor: {activeRecord.departamento} • Abertura: {activeRecord.dataAbertura}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

          {/* Grid dos 6Ms */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {CATEGORIAS_6M.map(cat => {
              const causas = ishikawaState[cat.key] || [];
              const isSelectedRoot = ishikawaState.categoriaPrincipal === cat.label;

              return (
                <div 
                  key={cat.key}
                  className={`p-5 rounded-2xl border transition-all flex flex-col justify-between ${
                    isSelectedRoot 
                      ? 'border-emerald-500 shadow-md shadow-emerald-500/10 bg-emerald-50/20 dark:bg-emerald-950/10' 
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                  }`}
                >
                  <div className="space-y-3">
                    {/* Cabeçalho da Categoria */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <div className={`p-2 rounded-xl ${cat.badgeColor}`}>
                          {cat.icon}
                        </div>
                        <div>
                          <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center space-x-1.5">
                            <span>{cat.label}</span>
                            <span 
                              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-help"
                              title={cat.desc}
                            >
                              <HelpCircle className="w-3.5 h-3.5 inline" />
                            </span>
                            {isSelectedRoot && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-600 text-white font-extrabold uppercase">
                                Causa Raiz
                              </span>
                            )}
                          </h4>
                          <span className="text-[10px] text-slate-400 dark:text-slate-500 font-semibold">
                            {causas.length} {causas.length === 1 ? 'causa confirmada' : 'causas confirmadas'}
                          </span>
                        </div>
                      </div>

                      {/* Ação explícita no cabeçalho se houver contexto disponível para esta categoria */}
                      {cat.key === 'maquina' && activeRecord.envolveMaquina && activeRecord.equipamentoTag && (
                        <button
                          type="button"
                          onClick={() => {
                            const causaTexto = `Equipamento ${activeRecord.equipamentoTag}: ${activeRecord.descricaoFalhaMaquina || activeRecord.tipoFalhaMaquina || 'Desvio reportado na abertura'}`;
                            if (!causas.includes(causaTexto)) {
                              handleAddCause('maquina', causaTexto);
                            } else {
                              alert('Esta causa já foi confirmada no braço Máquina.');
                            }
                          }}
                          className="text-[10px] px-2 py-1 rounded bg-sky-100 hover:bg-sky-200 dark:bg-sky-950 text-sky-700 dark:text-sky-300 font-bold transition cursor-pointer"
                          title="Importar tag do equipamento da abertura como causa potencial"
                        >
                          + Puxar Máquina
                        </button>
                      )}
                    </div>

                    {/* Lista de Causas Cadastradas */}
                    <div className="space-y-2 pt-2 min-h-[90px]">
                      {causas.length === 0 ? (
                        <p className="text-xs text-slate-400 italic py-2">
                          Nenhuma causa confirmada para {cat.label.toLowerCase()}.
                        </p>
                      ) : (
                        causas.map((causa, idx) => {
                          const isPrincipal = ishikawaState.causaRaizConclusiva === causa;
                          const isImportada = causa.startsWith('Equipamento ') || causa.startsWith('Lote investigado:');
                          return (
                            <div 
                              key={idx}
                              className={`p-2.5 rounded-xl border text-xs space-y-2 transition-all ${
                                isPrincipal 
                                  ? 'bg-emerald-100/70 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200 font-semibold' 
                                  : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex-1">
                                  <p className="leading-snug">{causa}</p>
                                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400">
                                    <span className="px-1.5 py-0.2 rounded bg-slate-200/80 dark:bg-slate-700 font-semibold">
                                      Categoria: {cat.label}
                                    </span>
                                    <span className="px-1.5 py-0.2 rounded bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 font-bold">
                                      Fonte: {isImportada ? 'Importado da Abertura' : 'Analista (Manual)'}
                                    </span>
                                    <span>Resp: {currentUserName}</span>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveCause(cat.key, idx)}
                                  className="text-slate-400 hover:text-rose-500 p-1 rounded transition-colors"
                                  title="Remover ou recusar causa"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              {/* Ações da Causa: Eleger Raiz, Reclassificar Categoria, Aprofundar 5 Porquês */}
                              <div className="pt-1.5 border-t border-slate-200/60 dark:border-slate-700/60 flex flex-wrap items-center justify-between gap-1.5">
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleSetCausaRaiz(cat.label, causa)}
                                    className={`text-[10px] flex items-center space-x-1 transition-colors cursor-pointer ${
                                      isPrincipal 
                                        ? 'text-emerald-700 dark:text-emerald-300 font-bold underline' 
                                        : 'text-slate-500 hover:text-emerald-600 dark:hover:text-emerald-400'
                                    }`}
                                  >
                                    <Target className="w-3 h-3" />
                                    <span>{isPrincipal ? '★ Causa Raiz Eleita' : 'Eleger como Causa Raiz'}</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleInvestigarCausaNos5Porques(causa, cat.label)}
                                    className="text-[10px] flex items-center space-x-1 text-purple-600 dark:text-purple-400 hover:text-purple-700 dark:hover:text-purple-300 font-bold transition-colors cursor-pointer bg-purple-50 dark:bg-purple-950/40 px-2 py-0.5 rounded border border-purple-200 dark:border-purple-800"
                                    title="Recomendado para aprofundar esta causa verticalmente até o nível sistêmico"
                                  >
                                    <Sparkles className="w-3 h-3 text-purple-500" />
                                    <span>Aprofundar (5 Porquês)</span>
                                  </button>
                                </div>

                                {/* Reclassificar para outra categoria 6M */}
                                <div className="flex items-center space-x-1 text-[10px] text-slate-400">
                                  <span>Mover:</span>
                                  <select
                                    defaultValue=""
                                    onChange={(e) => {
                                      const targetCat = e.target.value as MType;
                                      if (targetCat) {
                                        handleReclassifyCause(cat.key, targetCat, idx);
                                        e.target.value = '';
                                      }
                                    }}
                                    className="px-1 py-0.5 rounded text-[10px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 cursor-pointer outline-none"
                                  >
                                    <option value="" disabled>Reclassificar...</option>
                                    {CATEGORIAS_6M.filter(c => c.key !== cat.key).map(c => (
                                      <option key={c.key} value={c.key}>→ {c.label}</option>
                                    ))}
                                  </select>
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>

                  {/* Input de Nova Causa Confirmada */}
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 mt-3 flex items-center space-x-2">
                    <input
                      type="text"
                      placeholder={`Nova causa confirmada em ${cat.label}...`}
                      value={newCauseInputs[cat.key]}
                      onChange={(e) => setNewCauseInputs(prev => ({ ...prev, [cat.key]: e.target.value }))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddCause(cat.key);
                        }
                      }}
                      className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddCause(cat.key)}
                      className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
                      title="Confirmar e adicionar causa"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Painel de Conclusão da Causa Raiz */}
          <div className="p-6 rounded-2xl bg-gradient-to-br from-emerald-500/10 via-teal-500/5 to-slate-100 dark:from-emerald-950/30 dark:via-slate-900 dark:to-slate-900 border border-emerald-500/30 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="p-2.5 rounded-xl bg-emerald-600 text-white font-bold">
                  <Target className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                    Conclusão da Análise 6M & Causa Raiz Primária
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Sintetize a causa raiz definitiva comprovada pela equipe multidisciplinar ou aprofunde nos 5 Porquês para alimentar o Plano 5W2H.
                  </p>
                </div>
              </div>

              {ishikawaState.categoriaPrincipal && (
                <div className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center space-x-1.5">
                  <span>Categoria Eleita:</span>
                  <strong>{ishikawaState.categoriaPrincipal}</strong>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Descrição Técnica da Causa Raiz Conclusiva *
              </label>
              <textarea
                rows={2}
                placeholder="Ex: Folga mecânica na válvula guilhotina associada a desvio no procedimento de liberação de moega..."
                value={ishikawaState.causaRaizConclusiva}
                onChange={(e) => setIshikawaState(prev => ({ ...prev, causaRaizConclusiva: e.target.value }))}
                className="w-full px-4 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            {/* Justificativa Técnica caso encerre a investigação no 6M sem necessidade dos 5 Porquês */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Justificativa Técnica (Opcional - caso a Causa Raiz esteja comprovada no 6M dispensando os 5 Porquês):
              </label>
              <input
                type="text"
                value={cincoPorquesState.justificativaEncerramentoPrecoce || ''}
                onChange={(e) => setCincoPorquesState(prev => ({ ...prev, justificativaEncerramentoPrecoce: e.target.value }))}
                placeholder="Ex: Causa raiz física comprovada e testada no 6M com evidência técnica irrefutável, sem necessidade de desdobramento adicional."
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
              <div className="text-xs text-slate-500">
                A causa raiz definida alimenta automaticamente o Plano 5W2H e o histórico SGQ.
              </div>
              <div className="flex flex-wrap items-center gap-2 justify-end">
                {/* Botão de Manutenção se categoria for Máquina ou tiver O.S. pendente */}
                {ishikawaState.categoriaPrincipal === 'Máquina' && !activeRecord.osVinculadaNumero && (
                  <button
                    type="button"
                    onClick={handleGerarOsDeMaquina}
                    className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center space-x-1.5 shadow-md shadow-sky-600/20 transition cursor-pointer"
                    title="Causa envolve Máquina: abrir Ordem de Serviço diretamente na Manutenção"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    <span>Abrir O.S. de Manutenção</span>
                  </button>
                )}

                {/* Atalho para Aprofundar nos 5 Porquês */}
                <button
                  type="button"
                  onClick={() => {
                    const causa = ishikawaState.causaRaizConclusiva || activeRecord.titulo || activeRecord.descricaoDesvio;
                    handleInvestigarCausaNos5Porques(causa, ishikawaState.categoriaPrincipal || 'Geral');
                  }}
                  className="px-3.5 py-2 rounded-xl border border-purple-300 dark:border-purple-800 hover:bg-purple-50 dark:hover:bg-purple-950/40 text-purple-700 dark:text-purple-300 text-xs font-bold flex items-center space-x-1.5 transition cursor-pointer"
                  title="Aprofundar a causa raiz verticalmente utilizando a técnica dos 5 Porquês"
                >
                  <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                  <span>Aprofundar nos 5 Porquês</span>
                </button>

                <button
                  type="button"
                  onClick={handleSaveIshikawa}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold flex items-center space-x-1.5 transition cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Salvar 6M</span>
                </button>

                {/* Botão Principal: Gerar Ação 5W2H em 1 Clique */}
                <button
                  type="button"
                  onClick={handleCriarAcao5W2HParaCausaRaiz}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-black flex items-center space-x-2 shadow-lg shadow-emerald-500/25 transition cursor-pointer"
                  title="Criar Ação 5W2H imediata vinculada a esta Causa Raiz"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Gerar Ação 5W2H da Causa</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>

                {/* Botão de Navegação Direta para Etapa 3 */}
                <button
                  type="button"
                  onClick={() => onNavigateTab('plano_5w2h')}
                  className="px-4 py-2 rounded-xl border border-emerald-300 dark:border-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center space-x-1.5 transition cursor-pointer"
                  title="Avançar diretamente para a Etapa 3: Plano de Ação 5W2H"
                >
                  <span>Ver Plano 5W2H</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 2. VISUALIZAÇÃO: 5 PORQUÊS (INVESTIGAÇÃO DE CAUSA RAIZ SISTÊMICA / SGQ) */}
      {/* ===================================================================== */}
      {currentView === '5PORQUES' && !activeRecord && (
        <div className="p-12 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-purple-500/10 text-purple-600 dark:text-purple-400 mx-auto flex items-center justify-center">
            <Sparkles size={28} />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Nenhuma ocorrência selecionada para os 5 Porquês
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1">
              Para investigar a causa raiz sistêmica utilizando a metodologia dos 5 Porquês, selecione ou cadastre uma Não Conformidade.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('visao_geral')}
            className="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-md shadow-purple-600/20 transition cursor-pointer"
          >
            Ir para Visão Geral e Abrir NC
          </button>
        </div>
      )}

      {currentView === '5PORQUES' && activeRecord && (
        <div className="space-y-6 animate-fadeIn">
          {saveSuccessMsg && (
            <div className="p-4 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300 flex items-center space-x-2 text-sm font-semibold">
              <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
              <span>{saveSuccessMsg}</span>
            </div>
          )}

          {/* Banner Didático da Metodologia dos 5 Porquês (ISO 9001 / Six Sigma) */}
          <div className="p-5 rounded-2xl bg-gradient-to-r from-purple-500/10 via-indigo-500/5 to-slate-50 dark:to-slate-900 border border-purple-500/30 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start space-x-3.5">
              <div className="p-2.5 rounded-xl bg-purple-600 text-white shrink-0 mt-0.5">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">
                    Metodologia dos 5 Porquês (Root Cause Analysis - RCA)
                  </h4>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-purple-100 dark:bg-purple-950/80 text-purple-800 dark:text-purple-300 font-extrabold uppercase border border-purple-200 dark:border-purple-800">
                    Padrão SGQ & ISO 9001
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
                  <strong>Como funciona:</strong> O Diagrama de Ishikawa 6M faz o levantamento horizontal de <em>causas potenciais</em>. A técnica dos 5 Porquês aprofunda verticalmente na causa selecionada para identificar <strong>vulnerabilidades no processo ou sistema</strong>. A ferramenta orienta a investigação, mas a causa raiz definitiva e a eliminação do problema exigem comprovação técnica e verificação prática de eficácia aprovadas pelo SGQ.
                </p>
              </div>
            </div>

            {/* Simulações Práticas Prontas para Demonstração e Testes */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
              <span className="text-[11px] font-bold text-purple-700 dark:text-purple-300 whitespace-nowrap self-center sm:self-auto">
                🧪 Simulações Práticas:
              </span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => handleCarregarSimulacao5Porques('qualidade_grao')}
                  className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300 hover:bg-amber-50 text-[11px] font-bold transition cursor-pointer shadow-2xs"
                  title="Simular caso de Fornecedor / Matéria-prima (Umidade de Café)"
                >
                  🌾 Café / Umidade
                </button>
                <button
                  type="button"
                  onClick={() => handleCarregarSimulacao5Porques('maquina_vazamento')}
                  className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-sky-300 dark:border-sky-800 text-sky-700 dark:text-sky-300 hover:bg-sky-50 text-[11px] font-bold transition cursor-pointer shadow-2xs"
                  title="Simular caso de Máquina / Válvula Moega"
                >
                  ⚙️ Válvula / Moega
                </button>
                <button
                  type="button"
                  onClick={() => handleCarregarSimulacao5Porques('cliente_peso')}
                  className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-purple-300 dark:border-purple-800 text-purple-700 dark:text-purple-300 hover:bg-purple-50 text-[11px] font-bold transition cursor-pointer shadow-2xs"
                  title="Simular caso de Cliente / Peso de Sacaria"
                >
                  ⚖️ Cliente / Peso
                </button>
              </div>
            </div>
          </div>

          {/* Painel do Ponto de Partida: O que estamos investigando? */}
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Ponto de Partida da Investigação
                </span>
                <h4 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <span>Problema / Causa Inicial Selecionada do Ishikawa 6M</span>
                  {cincoPorquesState.categoriaInvestigada && (
                    <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 font-extrabold">
                      Categoria 6M: {cincoPorquesState.categoriaInvestigada}
                    </span>
                  )}
                </h4>
              </div>

              {/* Seletor rápido para puxar causas já cadastradas no Ishikawa */}
              <div className="flex items-center space-x-2">
                <span className="text-xs text-slate-500 font-semibold whitespace-nowrap">
                  Puxar Causa do 6M:
                </span>
                <select
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val) {
                      setCincoPorquesState(prev => ({
                        ...prev,
                        causaInvestigada: val,
                        p1: `1º Por quê: Por que ocorreu "${val}"?`
                      }));
                    }
                  }}
                  className="px-3 py-1.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 font-semibold outline-none max-w-[260px] truncate cursor-pointer"
                >
                  <option value="">Selecione uma causa do 6M...</option>
                  {CATEGORIAS_6M.map(cat => (
                    (ishikawaState[cat.key] || []).map((causa, idx) => (
                      <option key={`${cat.key}-${idx}`} value={causa}>
                        [{cat.label}] {causa.slice(0, 45)}...
                      </option>
                    ))
                  ))}
                </select>
              </div>
            </div>

            <div>
              <input
                type="text"
                value={cincoPorquesState.causaInvestigada || ''}
                onChange={(e) => setCincoPorquesState(prev => ({ ...prev, causaInvestigada: e.target.value }))}
                placeholder="Descreva o sintoma ou a causa potencial a ser aprofundada..."
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 font-bold text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
          </div>

          {/* CADEIA VERTICAL DOS 5 PORQUÊS */}
          <div className="space-y-4">
            
            {/* 1º POR QUÊ */}
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-amber-500/30 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2.5">
                  <span className="w-7 h-7 rounded-lg bg-amber-500 text-white font-black text-xs flex items-center justify-center shrink-0">
                    1º
                  </span>
                  <div>
                    <h5 className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-white">
                      1º Por quê? (Sintoma Direto Observável)
                    </h5>
                    <p className="text-[11px] text-slate-500">Qual foi o efeito imediato perceptível no momento da ocorrência?</p>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Pergunta do 1º Nível:</label>
                  <input
                    type="text"
                    value={cincoPorquesState.p1}
                    onChange={(e) => setCincoPorquesState(prev => ({ ...prev, p1: e.target.value }))}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-amber-700 dark:text-amber-300 mb-1">Resposta / Causa Imediata *:</label>
                  <input
                    type="text"
                    value={cincoPorquesState.r1}
                    onChange={(e) => setCincoPorquesState(prev => ({ ...prev, r1: e.target.value }))}
                    placeholder="Ex: O café recebido estava com teor de água acima do padrão..."
                    className="w-full px-3 py-2 text-xs rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 outline-none focus:ring-2 focus:ring-amber-500 font-semibold"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-center -my-2 relative z-10">
              <div className="p-1 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-500 shadow-xs">
                <ArrowDown className="w-4 h-4 animate-bounce" />
              </div>
            </div>

            {/* 2º POR QUÊ */}
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-orange-500/30 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2.5">
                  <span className="w-7 h-7 rounded-lg bg-orange-500 text-white font-black text-xs flex items-center justify-center shrink-0">
                    2º
                  </span>
                  <div>
                    <h5 className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-white">
                      2º Por quê? (Condição Imediata que Causou o Sintoma)
                    </h5>
                    <p className="text-[11px] text-slate-500">O que permitiu ou provocou a ocorrência da causa identificada no 1º por quê?</p>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Pergunta do 2º Nível:</label>
                  <input
                    type="text"
                    value={cincoPorquesState.p2}
                    onChange={(e) => setCincoPorquesState(prev => ({ ...prev, p2: e.target.value }))}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-orange-700 dark:text-orange-300 mb-1">Resposta / Fator Causal *:</label>
                  <input
                    type="text"
                    value={cincoPorquesState.r2}
                    onChange={(e) => setCincoPorquesState(prev => ({ ...prev, r2: e.target.value }))}
                    placeholder="Ex: A triagem de entrada no tombador não barrou o lote na portaria..."
                    className="w-full px-3 py-2 text-xs rounded-xl border border-orange-300 dark:border-orange-700 bg-white dark:bg-slate-900 outline-none focus:ring-2 focus:ring-orange-500 font-semibold"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-center -my-2 relative z-10">
              <div className="p-1 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-500 shadow-xs">
                <ArrowDown className="w-4 h-4" />
              </div>
            </div>

            {/* 3º POR QUÊ */}
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-sky-500/30 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2.5">
                  <span className="w-7 h-7 rounded-lg bg-sky-500 text-white font-black text-xs flex items-center justify-center shrink-0">
                    3º
                  </span>
                  <div>
                    <h5 className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-white">
                      3º Por quê? (Falha Técnica ou Operacional)
                    </h5>
                    <p className="text-[11px] text-slate-500">Por que o processo ou a equipe não agiu para evitar o desvio anterior?</p>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Pergunta do 3º Nível:</label>
                  <input
                    type="text"
                    value={cincoPorquesState.p3}
                    onChange={(e) => setCincoPorquesState(prev => ({ ...prev, p3: e.target.value }))}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-sky-700 dark:text-sky-300 mb-1">Resposta / Desvio Técnico *:</label>
                  <input
                    type="text"
                    value={cincoPorquesState.r3}
                    onChange={(e) => setCincoPorquesState(prev => ({ ...prev, r3: e.target.value }))}
                    placeholder="Ex: A sonda de amostragem estava com bico entupido retirando amostra parcial..."
                    className="w-full px-3 py-2 text-xs rounded-xl border border-sky-300 dark:border-sky-700 bg-white dark:bg-slate-900 outline-none focus:ring-2 focus:ring-sky-500 font-semibold"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-center -my-2 relative z-10">
              <div className="p-1 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-500 shadow-xs">
                <ArrowDown className="w-4 h-4" />
              </div>
            </div>

            {/* 4º POR QUÊ */}
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-indigo-500/30 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2.5">
                  <span className="w-7 h-7 rounded-lg bg-indigo-500 text-white font-black text-xs flex items-center justify-center shrink-0">
                    4º
                  </span>
                  <div>
                    <h5 className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-white">
                      4º Por quê? (Falha de Inspeção / Controle Existente)
                    </h5>
                    <p className="text-[11px] text-slate-500">Por que a barreira existente ou a rotina de controle não detectou essa falha técnica?</p>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Pergunta do 4º Nível:</label>
                  <input
                    type="text"
                    value={cincoPorquesState.p4}
                    onChange={(e) => setCincoPorquesState(prev => ({ ...prev, p4: e.target.value }))}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-indigo-700 dark:text-indigo-300 mb-1">Resposta / Falha no Controle *:</label>
                  <input
                    type="text"
                    value={cincoPorquesState.r4}
                    onChange={(e) => setCincoPorquesState(prev => ({ ...prev, r4: e.target.value }))}
                    placeholder="Ex: Não havia rotina de aferição ou checklist diário do amostrador antes do turno..."
                    className="w-full px-3 py-2 text-xs rounded-xl border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-900 outline-none focus:ring-2 focus:ring-indigo-500 font-semibold"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-center -my-2 relative z-10">
              <div className="p-1 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-500 shadow-xs">
                <ArrowDown className="w-4 h-4 animate-bounce" />
              </div>
            </div>

            {/* 5º POR QUÊ - APROFUNDAMENTO INVESTIGATIVO SISTÊMICO */}
            <div className="p-5 rounded-2xl bg-gradient-to-br from-emerald-500/10 via-teal-500/5 to-white dark:to-slate-900 border-2 border-emerald-500/50 shadow-md shadow-emerald-500/10 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2.5">
                  <span className="w-8 h-8 rounded-xl bg-emerald-600 text-white font-black text-sm flex items-center justify-center shrink-0 shadow-sm">
                    5º
                  </span>
                  <div>
                    <h5 className="font-extrabold text-sm text-emerald-900 dark:text-emerald-300 flex items-center gap-2">
                      <span>5º Por quê? Hipótese de Causa Sistêmica e Vulnerabilidade de Processo</span>
                    </h5>
                    <p className="text-[11px] text-slate-500">Aprofundamento na instrução, capacitação ou controle gerencial. A causa deve ser comprovada com evidências antes de ser homologada.</p>
                  </div>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-600 text-white font-bold uppercase tracking-wider">
                  Hipótese 5º Nível
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Pergunta do 5º Nível:</label>
                  <input
                    type="text"
                    value={cincoPorquesState.p5}
                    onChange={(e) => setCincoPorquesState(prev => ({ ...prev, p5: e.target.value }))}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-emerald-700 dark:text-emerald-300 mb-1">
                    Resposta / Causa Raiz de Processo *:
                  </label>
                  <input
                    type="text"
                    value={cincoPorquesState.r5}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCincoPorquesState(prev => ({
                        ...prev,
                        r5: val,
                        causaRaizFinal: prev.causaRaizFinal ? prev.causaRaizFinal : val
                      }));
                    }}
                    placeholder="Ex: Instrução de Trabalho (IT-REC) desatualizada, sem obrigatoriedade de teste com peso-padrão e limpeza de bico..."
                    className="w-full px-3 py-2 text-xs rounded-xl border-2 border-emerald-400 dark:border-emerald-600 bg-white dark:bg-slate-900 outline-none focus:ring-2 focus:ring-emerald-500 font-bold text-emerald-950 dark:text-emerald-100"
                  />
                </div>
              </div>
            </div>

          </div>

          {/* PAINEL DE HOMOLOGAÇÃO DA CAUSA RAIZ E ALIMENTAÇÃO DO PLANO 5W2H */}
          <div className="p-6 rounded-2xl bg-gradient-to-br from-purple-500/10 via-indigo-500/5 to-slate-100 dark:from-purple-950/30 dark:via-slate-900 dark:to-slate-900 border border-purple-500/30 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center space-x-3">
                <div className="p-2.5 rounded-xl bg-purple-600 text-white font-bold shrink-0">
                  <Target className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">
                    Homologação da Causa Raiz Sistêmica (5 Porquês)
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Esta causa raiz homologada fundamenta o plano de ação e alimenta diretamente o "Por quê" (Why) das ações corretivas 5W2H para neutralizar a causa apurada.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const sugestao = cincoPorquesState.r5 || cincoPorquesState.r4;
                    if (sugestao) {
                      setCincoPorquesState(prev => ({ ...prev, causaRaizFinal: sugestao }));
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg border border-purple-300 dark:border-purple-700 bg-white dark:bg-slate-800 text-purple-700 dark:text-purple-300 text-xs font-bold hover:bg-purple-50 transition cursor-pointer"
                  title="Copiar a resposta do 5º Porquê diretamente para a Causa Raiz Oficial"
                >
                  Copiar do 5º Porquê
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Causa Raiz Sistêmica Homologada (Conclusão Oficial da Equipe) *
              </label>
              <textarea
                rows={2}
                value={cincoPorquesState.causaRaizFinal || cincoPorquesState.r5 || cincoPorquesState.r4 || cincoPorquesState.r3 || cincoPorquesState.r2 || cincoPorquesState.r1 || ''}
                onChange={(e) => setCincoPorquesState(prev => ({ ...prev, causaRaizFinal: e.target.value }))}
                placeholder="Ex: Fragilidade no procedimento IT-REC-02 por ausência de rotina preventiva diária de limpeza e calibração das sondas de recepção..."
                className="w-full px-4 py-2.5 text-xs rounded-xl border-2 border-purple-300 dark:border-purple-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-bold outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            {/* Justificativa Técnica quando encerrado antes do 5º Porquê */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Justificativa Técnica (Caso a causa raiz tenha sido comprovada antes do 5º nível):
              </label>
              <input
                type="text"
                value={cincoPorquesState.justificativaEncerramentoPrecoce || ''}
                onChange={(e) => setCincoPorquesState(prev => ({ ...prev, justificativaEncerramentoPrecoce: e.target.value }))}
                placeholder="Ex: Causa raiz de processo já evidenciada tecnicamente no 3º por quê, dispensando níveis adicionais."
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 outline-none focus:ring-1 focus:ring-purple-500"
              />
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
              <div className="text-xs text-slate-500">
                Responsável técnico: <strong className="text-slate-800 dark:text-slate-200">{cincoPorquesState.responsavel || currentUserName}</strong>
              </div>

              <div className="flex flex-wrap items-center gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setCurrentView('6M')}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold transition cursor-pointer"
                >
                  Voltar ao 6M
                </button>

                <button
                  type="button"
                  onClick={handleSaveCincoPorques}
                  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold flex items-center space-x-1.5 shadow-md shadow-purple-600/20 transition cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Salvar 5 Porquês</span>
                </button>

                {/* Botão de 1 Clique: Gerar Plano de Ação 5W2H para a Causa Raiz */}
                <button
                  type="button"
                  onClick={handleCriarAcao5W2HPara5Porques}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-black flex items-center space-x-2 shadow-lg shadow-purple-500/25 transition cursor-pointer"
                  title="Criar ação no Plano 5W2H atacando diretamente a Causa Raiz apurada"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Gerar Ação 5W2H da Causa Raiz</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 2. VISUALIZAÇÃO: PARETO 80/20 (INTERATIVO COM FILTROS E DRILL-DOWN)   */}
      {/* ===================================================================== */}
      {currentView === 'PARETO' && (
        <div className="space-y-6 animate-fadeIn">
          
          {/* Cabeçalho do Pareto & Filtros Reais */}
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                <TrendingUp className="w-4 h-4 text-emerald-600" />
                <span>Gráfico de Pareto 80/20 (Causas Vitais vs Triviais)</span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 font-extrabold uppercase">
                  Alimentado em Tempo Real
                </span>
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Identifica as 20% das causas responsáveis por 80% dos problemas registrados nas Não Conformidades.
              </p>
            </div>

            {/* Filtros do Pareto */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center space-x-2">
                <span className="text-xs text-slate-500 font-semibold">Ocorrência:</span>
                <select
                  value={paretoNcFilter}
                  onChange={(e) => setParetoNcFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold outline-none max-w-[210px] truncate cursor-pointer"
                >
                  <option value="TODAS">🌐 Todas (Consolidado)</option>
                  {records.map(r => (
                    <option key={r.id} value={r.id}>
                      {r.numRegistro} - {r.titulo || r.descricaoDesvio.slice(0, 18)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center space-x-2">
                <span className="text-xs text-slate-500">Setor:</span>
                <select
                  value={paretoSetorFilter}
                  onChange={(e) => setParetoSetorFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold outline-none cursor-pointer"
                >
                  <option value="TODOS">Todos os Setores</option>
                  <option value="Qualidade">Qualidade</option>
                  <option value="Produção">Produção</option>
                  <option value="Manutenção">Manutenção</option>
                  <option value="Logística">Logística</option>
                  <option value="Compras">Compras</option>
                  <option value="Operações / Armazém">Operações / Armazém</option>
                </select>
              </div>

              <div className="flex items-center space-x-2">
                <span className="text-xs text-slate-500">Status:</span>
                <select
                  value={paretoStatusFilter}
                  onChange={(e) => setParetoStatusFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold outline-none cursor-pointer"
                >
                  <option value="TODOS">Todos os Status</option>
                  <option value="ABERTA">Abertas</option>
                  <option value="EM ANÁLISE">Em Análise</option>
                  <option value="PLANO DE AÇÃO">Plano de Ação</option>
                  <option value="EM EXECUÇÃO">Em Execução</option>
                  <option value="AGUARDANDO EFICÁCIA">Aguardando Eficácia</option>
                  <option value="ENCERRADA">Encerradas</option>
                </select>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setIncluirSimulacoesPareto(!incluirSimulacoesPareto)}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    incluirSimulacoesPareto 
                      ? 'bg-amber-100 border-amber-300 text-amber-900 dark:bg-amber-950/60 dark:border-amber-800 dark:text-amber-200' 
                      : 'bg-white border-slate-200 text-slate-600 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-400'
                  }`}
                  title="Alternar inclusão de simulações / testes no cálculo do Pareto"
                >
                  <span>{incluirSimulacoesPareto ? '🧪 Simulações: Visíveis' : '🧪 Simulações: Ocultas'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Banner Informativo do Escopo do Pareto e Base de Cálculo (Critério 3) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-bold text-emerald-600 dark:text-emerald-400">📊 Base de Cálculo do Pareto:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {totalCausasClassificadas} causas confirmadas no 6M (Denominador: 100%)
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Filtros aplicados: NC={paretoNcFilter === 'TODAS' ? 'Todas' : records.find(r => r.id === paretoNcFilter)?.numRegistro} • Setor={paretoSetorFilter} • Status={paretoStatusFilter}. Base filtrada: {totalOcorrenciasFiltradas} ocorrência(s).
              </p>
            </div>

            {/* Ocorrências Não Classificadas (Apresentadas Separadamente) */}
            <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-amber-800 dark:text-amber-300 font-bold">
                  <span>Não Classificadas no 6M:</span>
                  <span className="font-mono text-sm px-2 py-0.5 rounded-full bg-amber-200 dark:bg-amber-900 text-amber-950 dark:text-amber-100">
                    {semClassificacaoCount}
                  </span>
                </div>
                <p className="text-[10px] text-amber-700/80 dark:text-amber-400/80 mt-1">
                  Ocorrências sem causa raiz ou braço 6M preenchido. Segregadas do cálculo de causas vitais.
                </p>
              </div>
              {semClassificacaoCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const firstUnclassified = semClassificacaoRecords[0];
                    if (firstUnclassified) {
                      onSelectRecord(firstUnclassified.id);
                      setCurrentView('6M');
                    }
                  }}
                  className="mt-2 text-[10px] font-bold text-amber-800 dark:text-amber-300 hover:underline text-left cursor-pointer"
                >
                  Investigar 1ª ocorrência pendente ({semClassificacaoRecords[0]?.numRegistro}) →
                </button>
              )}
            </div>
          </div>

          {/* Gráfico Recharts Interativo ou Mensagem de Estado Vazio */}
          {!paretoData.some(p => p.ocorrencias > 0) ? (
            <div className="p-12 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center">
                <TrendingUp size={28} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Nenhuma ocorrência registrada para análise de Pareto
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1">
                  O gráfico de Pareto 80/20 será alimentado automaticamente conforme ocorrências reais forem cadastradas e tiverem suas causas categorizadas no 6M.
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                <div className="h-80 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={paretoData}
                  margin={{ top: 20, right: 30, left: 0, bottom: 20 }}
                  onClick={(state) => {
                    if (state && state.activeLabel) {
                      setSelectedParetoCategory(String(state.activeLabel));
                    }
                  }}
                >
                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                  <XAxis 
                    dataKey="categoria" 
                    stroke="#94a3b8" 
                    fontSize={12} 
                    tickLine={false} 
                  />
                  <YAxis 
                    yAxisId="left" 
                    stroke="#94a3b8" 
                    fontSize={11} 
                    allowDecimals={false}
                    label={{ value: 'Ocorrências (Qtd)', angle: -90, position: 'insideLeft', offset: 10, fill: '#94a3b8', fontSize: 10 }}
                  />
                  <YAxis 
                    yAxisId="right" 
                    orientation="right" 
                    stroke="#10b981" 
                    domain={[0, 100]} 
                    fontSize={11}
                    unit="%"
                    label={{ value: 'Acumulado (%)', angle: 90, position: 'insideRight', offset: 10, fill: '#10b981', fontSize: 10 }}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: '#0f172a', 
                      borderRadius: '12px', 
                      borderColor: '#334155',
                      color: '#fff',
                      fontSize: '12px'
                    }}
                    formatter={(val: any, name: any) => {
                      if (name === 'Percentual Acumulado') return [`${val}%`, name];
                      return [val, name];
                    }}
                  />
                  <Legend verticalAlign="top" height={36} wrapperStyle={{ fontSize: '12px' }} />
                  <ReferenceLine 
                    yAxisId="right" 
                    y={80} 
                    stroke="#ef4444" 
                    strokeDasharray="4 4" 
                    label={{ value: 'Limite 80% (Causas Vitais)', fill: '#ef4444', fontSize: 11, position: 'top' }}
                  />
                  <Bar 
                    yAxisId="left" 
                    dataKey="ocorrencias" 
                    name="Qtd Ocorrências" 
                    fill="#3b82f6" 
                    radius={[8, 8, 0, 0]} 
                    cursor="pointer"
                  />
                  <Line 
                    yAxisId="right" 
                    type="monotone" 
                    dataKey="acumulado" 
                    name="Percentual Acumulado" 
                    stroke="#10b981" 
                    strokeWidth={3}
                    dot={{ fill: '#10b981', r: 5 }}
                    activeDot={{ r: 8 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            <p className="text-xs text-center text-slate-500 italic">
              💡 Dica: Clique em qualquer barra ou linha da tabela abaixo para ver os registros detalhados daquela categoria.
            </p>
          </div>

          {/* Tabela de Causas Vitais vs Triviais */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Causas Vitais (≤ 80%) */}
            <div className="p-5 rounded-2xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/50 space-y-3">
              <h5 className="font-bold text-xs uppercase tracking-wider text-rose-800 dark:text-rose-300 flex items-center space-x-2">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                <span>Causas Vitais (Foco Prioritário - Até 80%)</span>
              </h5>
              <div className="space-y-2">
                {paretoData.filter(p => p.vital).map(item => (
                  <div 
                    key={item.categoria}
                    onClick={() => setSelectedParetoCategory(item.categoria)}
                    className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
                      selectedParetoCategory === item.categoria
                        ? 'bg-rose-100 dark:bg-rose-900/40 border-rose-400'
                        : 'bg-white dark:bg-slate-900 border-rose-100 dark:border-rose-900/30 hover:border-rose-300'
                    }`}
                  >
                    <div>
                      <span className="font-bold text-xs text-slate-900 dark:text-white">
                        {item.categoria}
                      </span>
                      <p className="text-[11px] text-slate-500">
                        {item.ocorrencias} ocorrências ({item.percentual}% do total)
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-extrabold text-rose-600 dark:text-rose-400">
                        {item.acumulado}% acum.
                      </span>
                      <span className="block text-[10px] text-slate-400">Ver NCs →</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Causas Triviais (> 80%) */}
            <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3">
              <h5 className="font-bold text-xs uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-slate-500" />
                <span>Causas Triviais / Secundárias (&gt; 80%)</span>
              </h5>
              <div className="space-y-2">
                {paretoData.filter(p => !p.vital).map(item => (
                  <div 
                    key={item.categoria}
                    onClick={() => setSelectedParetoCategory(item.categoria)}
                    className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
                      selectedParetoCategory === item.categoria
                        ? 'bg-slate-200 dark:bg-slate-700 border-slate-400'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <div>
                      <span className="font-bold text-xs text-slate-900 dark:text-white">
                        {item.categoria}
                      </span>
                      <p className="text-[11px] text-slate-500">
                        {item.ocorrencias} ocorrências ({item.percentual}%)
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-bold text-slate-600 dark:text-slate-400">
                        {item.acumulado}% acum.
                      </span>
                      <span className="block text-[10px] text-slate-400">Ver NCs →</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Drill-down: Registros que compõem a categoria selecionada */}
          {selectedParetoCategory && (
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-500/30 shadow-lg space-y-4 animate-fadeIn">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <span className="p-2 rounded-lg bg-emerald-600 text-white font-bold text-xs">
                    {selectedParetoCategory}
                  </span>
                  <h5 className="font-bold text-sm text-slate-900 dark:text-white">
                    Ocorrências que compõem o indicador de "{selectedParetoCategory}" ({registrosDaCategoriaPareto.length} registros)
                  </h5>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedParetoCategory(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3">
                {registrosDaCategoriaPareto.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">
                    Nenhum registro específico vinculado no filtro selecionado.
                  </p>
                ) : (
                  registrosDaCategoriaPareto.map(rec => {
                      {
                        const isCausaRaiz = (rec.cincoPorques?.categoriaInvestigada === selectedParetoCategory && rec.cincoPorques?.causaRaizFinal) ||
                          (rec.ishikawa?.categoriaPrincipal === selectedParetoCategory && rec.ishikawa?.causaRaizConclusiva);
                        
                        const catKeyMap: Record<string, MType> = {
                          'Método': 'metodo',
                          'Máquina': 'maquina',
                          'Mão de Obra': 'maoDeObra',
                          'Material': 'material',
                          'Medição': 'medicao',
                          'Meio Ambiente': 'meioAmbiente'
                        };
                        const mKey = catKeyMap[selectedParetoCategory];
                        const causasEspecificas = (mKey && rec.ishikawa?.[mKey]) ? rec.ishikawa[mKey] : [];
                        const causaPrincipalTexto = rec.cincoPorques?.causaRaizFinal || rec.ishikawa?.causaRaizConclusiva || (causasEspecificas.length > 0 ? causasEspecificas[0] : rec.descricaoDesvio);
                        const responsavelCausa = rec.cincoPorques?.responsavel || rec.responsavelInicial || rec.emitente || 'Não atribuído';
                        const dataFormatada = rec.dataAbertura ? rec.dataAbertura.split('-').reverse().join('/') : '-';

                        return (
                          <div 
                            key={rec.id}
                            className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 flex flex-col md:flex-row md:items-start justify-between gap-4 text-xs hover:border-emerald-500/40 transition"
                          >
                            <div className="space-y-2 flex-1">
                              {/* Linha 1: Número da NC, Título, Categoria, Setor e Status */}
                              <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                                <span 
                                  onClick={() => {
                                    onSelectRecord(rec.id);
                                    onNavigateTab('lista_mestre');
                                  }}
                                  className="font-mono font-black text-xs text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                                  title="Abrir ocorrência na Lista Mestre"
                                >
                                  {rec.numRegistro}
                                </span>
                                <span className="text-slate-400">•</span>
                                <span className="font-bold text-slate-900 dark:text-white">{rec.titulo}</span>
                                <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 font-extrabold">
                                  Categoria: {selectedParetoCategory}
                                </span>
                                <span className="px-2 py-0.5 rounded text-[10px] bg-slate-200 dark:bg-slate-700 font-bold text-slate-700 dark:text-slate-300">
                                  Setor: {rec.departamento}
                                </span>
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  rec.status === 'ABERTA' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' :
                                  rec.status === 'ENCERRADA' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' :
                                  'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                                }`}>
                                  Status: {rec.status || 'ABERTA'}
                                </span>
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                                  {isCausaRaiz ? '★ Causa Raiz Homologada' : 'Causa Confirmada no 6M'}
                                </span>
                              </div>

                              {/* Linha 2: Causa detalhada */}
                              <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
                                <div className="text-[11px] text-slate-800 dark:text-slate-200">
                                  <strong className="text-slate-900 dark:text-white">Causa identificada:</strong> {causaPrincipalTexto}
                                </div>
                                {causasEspecificas.length > 1 && (
                                  <div className="text-[10px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800">
                                    <span>Outras causas confirmadas nesta categoria: </span>
                                    {causasEspecificas.filter(c => c !== causaPrincipalTexto).join('; ')}
                                  </div>
                                )}
                              </div>

                              {/* Linha 3: Metadados (Responsável, Data de Abertura e Desvio) */}
                              <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                                <span>Responsável: <strong className="text-slate-700 dark:text-slate-300">{responsavelCausa}</strong></span>
                                <span>•</span>
                                <span>Data de Abertura: <strong className="text-slate-700 dark:text-slate-300">{dataFormatada}</strong></span>
                                <span>•</span>
                                <span className="truncate max-w-md">Desvio: {rec.descricaoDesvio}</span>
                              </div>
                            </div>

                            {/* Ações e Link para abrir a ocorrência */}
                            <div className="flex items-center space-x-2 shrink-0 self-end md:self-center">
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectRecord(rec.id);
                                  onNavigateTab('lista_mestre');
                                }}
                                className="px-3 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-bold text-xs flex items-center space-x-1 transition cursor-pointer"
                                title="Abrir registro completo desta Não Conformidade"
                              >
                                <span>Abrir Ocorrência ↗</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectRecord(rec.id);
                                  setCurrentView('6M');
                                }}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center space-x-1 transition-colors cursor-pointer"
                              >
                                <GitFork className="w-3.5 h-3.5" />
                                <span>Ver 6M</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectRecord(rec.id);
                                  onNavigateTab('plano_5w2h');
                                }}
                                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs transition-colors cursor-pointer"
                              >
                                <span>Plano 5W2H</span>
                              </button>
                            </div>
                          </div>
                        );
                      }
                  })
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )}

      {/* ===================================================================== */}
      {/* 3. VISUALIZAÇÃO: MATRIZ FMEA (NPR = S × O × D CALCULADO AUTOMATICAMENTE) */}
      {/* ===================================================================== */}
      {currentView === 'FMEA' && !activeRecord && (
        <div className="p-12 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-orange-500/10 text-orange-600 dark:text-orange-400 mx-auto flex items-center justify-center">
            <Flame size={28} />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Nenhuma ocorrência registrada para a Matriz FMEA
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1">
              Para cadastrar modos de falha, causas potenciais e calcular o NPR na Matriz FMEA, cadastre ou selecione uma Não Conformidade real.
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
      )}

      {currentView === 'FMEA' && activeRecord && (
        <div className="space-y-6 animate-fadeIn">
          
          {/* Cabeçalho da Matriz FMEA */}
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                <Flame className="w-4 h-4 text-orange-500" />
                <span>Matriz FMEA - Análise de Modos de Falha e Efeitos</span>
                {activeRecord.gravidade === 'Crítica' ? (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300 font-extrabold uppercase border border-rose-300">
                    Obrigatório (NC Crítica: Alto Risco de Impacto Sistêmico)
                  </span>
                ) : activeRecord.gravidade === 'Alta' ? (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-orange-100 dark:bg-orange-950/70 text-orange-800 dark:text-orange-300 font-bold uppercase border border-orange-300">
                    Recomendado (NC Alta: Risco de Cliente / Processo)
                  </span>
                ) : (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium uppercase border border-slate-300">
                    Opcional ({activeRecord.gravidade})
                  </span>
                )}
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                O Número de Prioridade de Risco (NPR) é calculado automaticamente multiplicando Severidade, Ocorrência e Detecção (1 a 10). {activeRecord.gravidade === 'Média' || activeRecord.gravidade === 'Baixa' ? 'Para ocorrências deste nível, o FMEA é opcional e voltado à análise de risco de processo.' : 'Para NCs Críticas, o preenchimento de ao menos um modo de falha com NPR é mandatório para encerramento.'}
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {activeRecord.ishikawa?.causaRaizConclusiva && (
                <button
                  type="button"
                  onClick={handleImportarCausaRaizParaFmea}
                  className="px-3.5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center space-x-1.5 shadow-sm transition-all cursor-pointer"
                  title="Importar a Causa Raiz conclusiva do 6M diretamente para uma nova linha do FMEA"
                >
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>⚡ Importar do 6M</span>
                </button>
              )}

              {activeRecord.envolveMaquina && activeRecord.equipamentoTag && (
                <button
                  type="button"
                  onClick={handleImportarMaquinaParaFmea}
                  className="px-3.5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center space-x-1.5 shadow-sm transition-all cursor-pointer"
                  title="Importar os dados de equipamento e falha da abertura para uma nova linha do FMEA"
                >
                  <Wrench className="w-4 h-4 text-sky-200" />
                  <span>⚙️ Falha de Máquina</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleOpenNewFmeaModal}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 text-white text-xs font-bold flex items-center space-x-2 shadow-lg shadow-orange-600/20 transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>+ Adicionar Modo de Falha</span>
              </button>
            </div>
          </div>

          {/* Tabela Interativa de FMEA Ordenada por Maior NPR */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-semibold uppercase text-[10px] tracking-wider">
                    <th className="py-3 px-3">Processo</th>
                    <th className="py-3 px-3">Modo de Falha</th>
                    <th className="py-3 px-3">Efeito Potencial</th>
                    <th className="py-3 px-3">Causa Potencial</th>
                    <th className="py-3 px-3">Controles Existentes</th>
                    <th className="py-3 px-1 text-center" title="Severidade (1 a 10)">S</th>
                    <th className="py-3 px-1 text-center" title="Ocorrência (1 a 10)">O</th>
                    <th className="py-3 px-1 text-center" title="Detecção (1 a 10)">D</th>
                    <th className="py-3 px-3 text-center font-bold">NPR (S×O×D)</th>
                    <th className="py-3 px-3">Ação Recomendada</th>
                    <th className="py-3 px-3">Responsável</th>
                    <th className="py-3 px-3">Prazo</th>
                    <th className="py-3 px-3 text-center">Status</th>
                    <th className="py-3 px-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {fmeaList.length === 0 ? (
                    <tr>
                      <td colSpan={14} className="py-10 text-center">
                        <div className="max-w-md mx-auto space-y-3">
                          <p className="text-slate-500 dark:text-slate-400 text-xs italic">
                            Nenhum modo de falha cadastrado para a ocorrência <strong>{activeRecord.numRegistro}</strong>.
                          </p>
                          <div className="flex items-center justify-center gap-2 flex-wrap">
                            <button
                              type="button"
                              onClick={handleOpenNewFmeaModal}
                              className="px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold transition cursor-pointer"
                            >
                              + Adicionar Modo de Falha
                            </button>
                            {activeRecord.ishikawa?.causaRaizConclusiva && (
                              <button
                                type="button"
                                onClick={handleImportarCausaRaizParaFmea}
                                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition cursor-pointer flex items-center gap-1"
                              >
                                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                                <span>Gerar do 6M</span>
                              </button>
                            )}
                            {activeRecord.envolveMaquina && activeRecord.equipamentoTag && (
                              <button
                                type="button"
                                onClick={handleImportarMaquinaParaFmea}
                                className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold transition cursor-pointer flex items-center gap-1"
                              >
                                <Wrench className="w-3.5 h-3.5 text-sky-200" />
                                <span>Gerar da Máquina ({activeRecord.equipamentoTag})</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    [...fmeaList]
                      .sort((a, b) => b.rpn - a.rpn) // Ordenado por maior NPR conforme solicitado
                      .map(item => {
                        const isCritico = item.rpn >= 200;
                        const isAlto = item.rpn >= 120 && item.rpn < 200;
                        const isModerado = item.rpn >= 50 && item.rpn < 120;
                        const nprColor = isCritico 
                          ? 'bg-rose-500 text-white shadow-rose-500/30' 
                          : isAlto 
                          ? 'bg-orange-500 text-white shadow-orange-500/30' 
                          : isModerado 
                          ? 'bg-amber-400 text-slate-900 shadow-amber-400/30' 
                          : 'bg-emerald-500 text-white shadow-emerald-500/30';

                        return (
                          <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                            <td className="py-3 px-3 font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              {item.processo || <span className="text-slate-400 italic">-</span>}
                            </td>
                            <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white max-w-[160px]">
                              {item.modoFalha}
                            </td>
                            <td className="py-3 px-3 text-slate-600 dark:text-slate-300 max-w-[180px]">
                              {item.efeitoPotencial}
                            </td>
                            <td className="py-3 px-3 text-slate-600 dark:text-slate-300 max-w-[180px]">
                              {item.causaPotencial}
                            </td>
                            <td className="py-3 px-3 text-slate-600 dark:text-slate-300 max-w-[160px]">
                              {item.controlesExistentes || <span className="text-slate-400 italic">-</span>}
                            </td>
                            <td className="py-3 px-1 text-center font-bold text-slate-700 dark:text-slate-300">{item.severidade}</td>
                            <td className="py-3 px-1 text-center font-bold text-slate-700 dark:text-slate-300">{item.ocorrencia}</td>
                            <td className="py-3 px-1 text-center font-bold text-slate-700 dark:text-slate-300">{item.deteccao}</td>
                            <td className="py-3 px-3 text-center">
                              <span className={`inline-block px-2.5 py-1 rounded-lg text-xs font-black shadow-sm ${nprColor}`}>
                                {item.rpn}
                              </span>
                              <span className="block text-[9px] uppercase font-bold text-slate-400 mt-0.5">
                                {isCritico ? 'Crítico' : isAlto ? 'Alto' : isModerado ? 'Moderado' : 'Baixo'}
                              </span>
                              {item.validadoTecnico ? (
                                <span className="inline-block mt-1 text-[8px] px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-bold border border-emerald-300/40" title={`Homologado por ${item.validadoPor || 'Avaliador SGQ'}`}>
                                  ✓ Validado
                                </span>
                              ) : (
                                <span className="inline-block mt-1 text-[8px] px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 font-bold border border-amber-300/40" title="Valores preliminares sugeridos, pendentes de confirmação pelo responsável técnico">
                                  ⚠️ Sugestão
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 text-slate-700 dark:text-slate-300 max-w-[200px]">
                              {item.acaoRecomendada || <span className="text-slate-400 italic">Não definida</span>}
                            </td>
                            <td className="py-3 px-3 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                              {item.responsavel || '-'}
                            </td>
                            <td className="py-3 px-3 text-slate-600 dark:text-slate-400 whitespace-nowrap font-mono">
                              {item.prazo ? item.prazo.split('-').reverse().join('/') : '-'}
                            </td>
                            <td className="py-3 px-3 text-center whitespace-nowrap">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                item.status === 'Concluído' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' :
                                item.status === 'Em Andamento' ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300' :
                                'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                              }`}>
                                {item.status || 'Não Iniciado'}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-right whitespace-nowrap space-x-1">
                              <button
                                type="button"
                                onClick={() => handleConverterFmeaEm5W2H(item)}
                                className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 text-emerald-600 dark:text-emerald-400 transition-colors"
                                title="Converter em Ação 5W2H"
                              >
                                <Zap className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenEditFmeaModal(item)}
                                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
                                title="Editar"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteFmeaItem(item.id)}
                                className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-colors"
                                title="Excluir"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Modal para Adicionar / Editar Item de FMEA */}
          {isFmeaModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fadeIn">
              <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
                <div className="px-6 py-4 bg-gradient-to-r from-orange-600 to-amber-600 text-white flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Flame className="w-5 h-5" />
                    <h4 className="font-bold text-base">
                      {editingFmeaId ? 'Editar Modo de Falha (FMEA)' : 'Novo Modo de Falha (FMEA)'}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsFmeaModalOpen(false)}
                    className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleSaveFmeaItem} className="p-6 space-y-4 text-xs max-h-[80vh] overflow-y-auto">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Processo / Etapa *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Ex: Recepção e Moega, Torrefação, Beneficiamento..."
                        value={fmeaProcesso}
                        onChange={(e) => setFmeaProcesso(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:ring-2 focus:ring-orange-500 font-semibold"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Modo de Falha Potencial *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Ex: Contaminação cruzada por resíduo anterior"
                        value={fmeaModoFalha}
                        onChange={(e) => setFmeaModoFalha(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:ring-2 focus:ring-orange-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Efeito Potencial da Falha *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Ex: Reprovação no cup test, perda de lote"
                        value={fmeaEfeito}
                        onChange={(e) => setFmeaEfeito(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:ring-2 focus:ring-orange-500"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Causa Potencial da Falha
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: Falha na limpeza de fundo da moega"
                        value={fmeaCausa}
                        onChange={(e) => setFmeaCausa(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:ring-2 focus:ring-orange-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Controles Existentes
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: Inspeção visual de fim de batelada, checklist de higienização"
                      value={fmeaControles}
                      onChange={(e) => setFmeaControles(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>

                  {/* Cálculo Automatizado do NPR */}
                  <div className="p-4 rounded-xl bg-orange-50/70 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-800/40 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-orange-900 dark:text-orange-300 uppercase tracking-wider text-[11px]">
                        Índices de Risco (1 a 10) & Cálculo Automático do NPR
                      </span>
                      <div className="flex items-center space-x-2">
                        <span className="text-slate-600 dark:text-slate-400 font-semibold">NPR Calculado (S×O×D):</span>
                        <span className="px-3 py-1 rounded-lg bg-orange-600 text-white font-black text-sm">
                          {fmeaCalculatedRpn}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                          Severidade (S) [1-10]
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={10}
                          value={fmeaSeveridade}
                          onChange={(e) => setFmeaSeveridade(Math.max(1, Math.min(10, Number(e.target.value))))}
                          className="w-full px-3 py-2 text-center font-bold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                          Ocorrência (O) [1-10]
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={10}
                          value={fmeaOcorrencia}
                          onChange={(e) => setFmeaOcorrencia(Math.max(1, Math.min(10, Number(e.target.value))))}
                          className="w-full px-3 py-2 text-center font-bold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                          Detecção (D) [1-10]
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={10}
                          value={fmeaDeteccao}
                          onChange={(e) => setFmeaDeteccao(Math.max(1, Math.min(10, Number(e.target.value))))}
                          className="w-full px-3 py-2 text-center font-bold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Ação Recomendada de Mitigação
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: Instalar sensor de purga automática e vedação de silicone"
                      value={fmeaAcaoRecomendada}
                      onChange={(e) => setFmeaAcaoRecomendada(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Responsável
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: Líder de Produção"
                        value={fmeaResponsavel}
                        onChange={(e) => setFmeaResponsavel(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:ring-2 focus:ring-orange-500"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Prazo
                      </label>
                      <input
                        type="date"
                        value={fmeaPrazo}
                        onChange={(e) => setFmeaPrazo(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none font-mono"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Status
                      </label>
                      <select
                        value={fmeaStatus}
                        onChange={(e) => setFmeaStatus(e.target.value as any)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none font-semibold"
                      >
                        <option value="Não Iniciado">Não Iniciado</option>
                        <option value="Em Andamento">Em Andamento</option>
                        <option value="Concluído">Concluído</option>
                      </select>
                    </div>
                  </div>

                  {/* Validação Técnica Homologada pelo SGQ / Avaliador */}
                  <div className={`p-3.5 rounded-xl border flex items-start gap-3 transition-colors ${
                    fmeaValidadoTecnico 
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200' 
                      : 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                  }`}>
                    <input
                      id="chk-fmea-validado"
                      type="checkbox"
                      checked={fmeaValidadoTecnico}
                      onChange={(e) => setFmeaValidadoTecnico(e.target.checked)}
                      className="mt-0.5 rounded border-amber-400 text-emerald-600 focus:ring-emerald-500 h-4 w-4 cursor-pointer"
                    />
                    <label htmlFor="chk-fmea-validado" className="text-xs cursor-pointer select-none">
                      <span className="font-bold block">
                        {fmeaValidadoTecnico 
                          ? `✓ Avaliação Técnica Validada por ${currentUserName}` 
                          : '⚠️ Sugestão Preliminar (Pendente de Validação Técnica por Pessoa Autorizada)'}
                      </span>
                      <span className="text-[11px] block mt-0.5 opacity-90">
                        {fmeaValidadoTecnico
                          ? 'Os índices S, O, D e controles foram revisados e homologados tecnicamente segundo os critérios oficiais do SGQ.'
                          : 'Valores importados ou preenchidos automaticamente são tratados como sugestão e não constituem classificação técnica definitiva sem confirmação explícita.'}
                      </span>
                    </label>
                  </div>

                  <div className="flex items-center justify-end space-x-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setIsFmeaModalOpen(false)}
                      className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold shadow-md shadow-orange-600/20 cursor-pointer"
                    >
                      Salvar Item no FMEA
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

        </div>
      )}

      {/* MODAL HOMOLOGADO: EXCLUSÃO DE ITEM FMEA */}
      {modalDeleteFmeaConfirm.isOpen && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in"
          onClick={() => setModalDeleteFmeaConfirm({ isOpen: false, itemId: '', itemDesc: '' })}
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
                  Excluir Linha de Análise FMEA
                </h3>
                <p className="text-xs text-slate-500 font-mono">
                  {activeRecord?.numRegistro}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-1.5 text-xs">
              <span className="text-slate-500 dark:text-slate-400 block font-medium">Modo de Falha:</span>
              <p className="font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                "{modalDeleteFmeaConfirm.itemDesc}"
              </p>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Deseja realmente remover esta linha de análise FMEA? Esta exclusão será registrada no log de auditoria da ocorrência.
            </p>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setModalDeleteFmeaConfirm({ isOpen: false, itemId: '', itemDesc: '' })}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteFmeaEfetivo}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 rounded-xl flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Trash2 size={14} /> Confirmar Exclusão
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
