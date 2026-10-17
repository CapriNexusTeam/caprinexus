// src/components/produtividadeOperacional/components/GuiaRegistroWorkspace.tsx
// Workspace de Navegação Operacional de Chão de Fábrica para a Guia Selecionada

import React, { useState } from 'react';
import { 
  ArrowLeft, 
  FileCheck2, 
  ShieldCheck, 
  Filter, 
  Sliders, 
  Activity, 
  Eye, 
  Package, 
  Clock, 
  TrendingUp, 
  CalendarCheck, 
  CheckCircle2, 
  AlertCircle, 
  User, 
  Scale, 
  Layers,
  Lock,
  FileDown
} from 'lucide-react';
import { GuiaRebeneficio } from '../../classificacao/types';
import { 
  RegistroOperacionalGuia, 
  SubTabDocumentacao, 
  AberturaGuiaData, 
  InspecaoLiberacaoLinha, 
  InspecaoPreLimpeza, 
  InspecaoClassificador, 
  InspecaoMesaDensimetrica, 
  InspecaoSelecionadora, 
  ProducaoBag, 
  ProducaoResultadoItem, 
  ParadaItem, 
  QuebraPerdaItem, 
  FechamentoDiarioItem, 
  FechamentoFinalGuia 
} from '../types';
import { saveRegistroOperacional } from '../services/registroOperacionalService';
import { exportarBoletimOperacionalPdf } from '../services/boletimOperacionalPdfService';

// Componentes dos Formulários
import { GuiaAberturaCard } from './GuiaAberturaCard';
import { LiberacaoLinhaForm } from './LiberacaoLinhaForm';
import { PreLimpezaForm } from './PreLimpezaForm';
import { ClassificadorForm } from './ClassificadorForm';
import { MesaDensimetricaForm } from './MesaDensimetricaForm';
import { SelecionadorasForm } from './SelecionadorasForm';
import { ProducaoForm } from './ProducaoForm';
import { ParadasForm } from './ParadasForm';
import { ProdutividadePerdasForm } from './ProdutividadePerdasForm';
import { FechamentoForm } from './FechamentoForm';

interface GuiaRegistroWorkspaceProps {
  guia: GuiaRebeneficio;
  registroInicial: RegistroOperacionalGuia;
  currentUser: string;
  onVoltar: () => void;
}

export const GuiaRegistroWorkspace: React.FC<GuiaRegistroWorkspaceProps> = ({
  guia,
  registroInicial,
  currentUser,
  onVoltar
}) => {
  const [registro, setRegistro] = useState<RegistroOperacionalGuia>(registroInicial);
  const [activeTab, setActiveTab] = useState<SubTabDocumentacao>('abertura');

  const isLiberado = registro.abertura.statusAbertura === 'LIBERADO';
  const isConcluido = registro.statusGeral === 'CONCLUIDO';

  // Salvar alterações no registro
  const handleUpdateRegistro = (novo: RegistroOperacionalGuia) => {
    setRegistro(novo);
    saveRegistroOperacional(novo);
  };

  // 1. Salvar Abertura
  const handleSaveAbertura = (dadosAbertura: AberturaGuiaData, liberar: boolean) => {
    const atualizado: RegistroOperacionalGuia = {
      ...registro,
      abertura: dadosAbertura,
      statusGeral: isConcluido ? 'CONCLUIDO' : (liberar ? 'EM_ANDAMENTO' : 'NAO_INICIADO'),
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUser
    };
    handleUpdateRegistro(atualizado);

    if (liberar && activeTab === 'abertura') {
      setActiveTab('liberacao_linha');
    }
  };

  // 2. Liberação de Linha
  const handleAddLiberacao = (inspecao: InspecaoLiberacaoLinha) => {
    const atualizado: RegistroOperacionalGuia = {
      ...registro,
      inspecoes: {
        ...registro.inspecoes,
        liberacaoLinha: [inspecao, ...registro.inspecoes.liberacaoLinha]
      },
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUser
    };
    handleUpdateRegistro(atualizado);
  };

  const handleDeleteLiberacao = (id: string) => {
    const atualizado: RegistroOperacionalGuia = {
      ...registro,
      inspecoes: {
        ...registro.inspecoes,
        liberacaoLinha: registro.inspecoes.liberacaoLinha.filter(i => i.id !== id)
      },
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUser
    };
    handleUpdateRegistro(atualizado);
  };

  // 3. Pré-Limpeza
  const handleAddPreLimpeza = (inspecao: InspecaoPreLimpeza) => {
    const atualizado: RegistroOperacionalGuia = {
      ...registro,
      inspecoes: {
        ...registro.inspecoes,
        preLimpeza: [inspecao, ...registro.inspecoes.preLimpeza]
      },
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUser
    };
    handleUpdateRegistro(atualizado);
  };

  const handleDeletePreLimpeza = (id: string) => {
    const atualizado: RegistroOperacionalGuia = {
      ...registro,
      inspecoes: {
        ...registro.inspecoes,
        preLimpeza: registro.inspecoes.preLimpeza.filter(i => i.id !== id)
      },
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUser
    };
    handleUpdateRegistro(atualizado);
  };

  // 4. Classificador
  const handleAddClassificador = (inspecao: InspecaoClassificador) => {
    const atualizado: RegistroOperacionalGuia = {
      ...registro,
      inspecoes: {
        ...registro.inspecoes,
        classificador: [inspecao, ...registro.inspecoes.classificador]
      },
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUser
    };
    handleUpdateRegistro(atualizado);
  };

  const handleDeleteClassificador = (id: string) => {
    const atualizado: RegistroOperacionalGuia = {
      ...registro,
      inspecoes: {
        ...registro.inspecoes,
        classificador: registro.inspecoes.classificador.filter(i => i.id !== id)
      },
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUser
    };
    handleUpdateRegistro(atualizado);
  };

  // 5. Mesa Densimétrica
  const handleAddMesa = (inspecao: InspecaoMesaDensimetrica) => {
    const atualizado: RegistroOperacionalGuia = {
      ...registro,
      inspecoes: {
        ...registro.inspecoes,
        mesaDensimetrica: [inspecao, ...registro.inspecoes.mesaDensimetrica]
      },
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUser
    };
    handleUpdateRegistro(atualizado);
  };

  const handleDeleteMesa = (id: string) => {
    const atualizado: RegistroOperacionalGuia = {
      ...registro,
      inspecoes: {
        ...registro.inspecoes,
        mesaDensimetrica: registro.inspecoes.mesaDensimetrica.filter(i => i.id !== id)
      },
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUser
    };
    handleUpdateRegistro(atualizado);
  };

  // 6. Selecionadoras
  const handleAddSelecionadora = (inspecao: InspecaoSelecionadora) => {
    const atualizado: RegistroOperacionalGuia = {
      ...registro,
      inspecoes: {
        ...registro.inspecoes,
        selecionadorasOpticas: [inspecao, ...registro.inspecoes.selecionadorasOpticas]
      },
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUser
    };
    handleUpdateRegistro(atualizado);
  };

  const handleDeleteSelecionadora = (id: string) => {
    const atualizado: RegistroOperacionalGuia = {
      ...registro,
      inspecoes: {
        ...registro.inspecoes,
        selecionadorasOpticas: registro.inspecoes.selecionadorasOpticas.filter(i => i.id !== id)
      },
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUser
    };
    handleUpdateRegistro(atualizado);
  };

  // 7. Produção: Bags e Resultados
  const handleAddBag = (bag: ProducaoBag) => {
    const atualizado: RegistroOperacionalGuia = {
      ...registro,
      producao: {
        ...registro.producao,
        bags: [bag, ...registro.producao.bags]
      },
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUser
    };
    handleUpdateRegistro(atualizado);
  };

  const handleDeleteBag = (id: string) => {
    const atualizado: RegistroOperacionalGuia = {
      ...registro,
      producao: {
        ...registro.producao,
        bags: registro.producao.bags.filter(b => b.id !== id)
      },
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUser
    };
    handleUpdateRegistro(atualizado);
  };

  const handleAddResultado = (res: ProducaoResultadoItem) => {
    const atualizado: RegistroOperacionalGuia = {
      ...registro,
      producao: {
        ...registro.producao,
        resultados: [res, ...registro.producao.resultados]
      },
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUser
    };
    handleUpdateRegistro(atualizado);
  };

  const handleDeleteResultado = (id: string) => {
    const atualizado: RegistroOperacionalGuia = {
      ...registro,
      producao: {
        ...registro.producao,
        resultados: registro.producao.resultados.filter(r => r.id !== id)
      },
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUser
    };
    handleUpdateRegistro(atualizado);
  };

  // 8. Paradas
  const handleAddParada = (parada: ParadaItem) => {
    const atualizado: RegistroOperacionalGuia = {
      ...registro,
      paradas: [parada, ...registro.paradas],
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUser
    };
    handleUpdateRegistro(atualizado);
  };

  const handleDeleteParada = (id: string) => {
    const atualizado: RegistroOperacionalGuia = {
      ...registro,
      paradas: registro.paradas.filter(p => p.id !== id),
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUser
    };
    handleUpdateRegistro(atualizado);
  };

  // 9. Quebras e Perdas
  const handleAddPerdaItem = (item: QuebraPerdaItem) => {
    const atualizado: RegistroOperacionalGuia = {
      ...registro,
      quebrasPerdas: {
        ...registro.quebrasPerdas,
        itens: [item, ...registro.quebrasPerdas.itens]
      },
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUser
    };
    handleUpdateRegistro(atualizado);
  };

  const handleDeletePerdaItem = (id: string) => {
    const atualizado: RegistroOperacionalGuia = {
      ...registro,
      quebrasPerdas: {
        ...registro.quebrasPerdas,
        itens: registro.quebrasPerdas.itens.filter(i => i.id !== id)
      },
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUser
    };
    handleUpdateRegistro(atualizado);
  };

  const handleUpdateLimiteReferencia = (novoLimite: number) => {
    const atualizado: RegistroOperacionalGuia = {
      ...registro,
      quebrasPerdas: {
        ...registro.quebrasPerdas,
        limitePercentualReferencia: novoLimite
      },
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUser
    };
    handleUpdateRegistro(atualizado);
  };

  // 10. Fechamento Diário
  const handleSalvarFechamentoDiario = (fechamento: FechamentoDiarioItem) => {
    const atualizado: RegistroOperacionalGuia = {
      ...registro,
      fechamentosDiarios: [fechamento, ...registro.fechamentosDiarios],
      statusGeral: 'FECHADO_DIARIO',
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUser
    };
    handleUpdateRegistro(atualizado);
  };

  // 11. Fechamento Final
  const handleConcluirFechamentoFinal = (fechamentoFinal: FechamentoFinalGuia) => {
    const atualizado: RegistroOperacionalGuia = {
      ...registro,
      fechamentoFinal,
      statusGeral: 'CONCLUIDO',
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUser
    };
    handleUpdateRegistro(atualizado);
    alert(`Fechamento Final da Guia ${registro.numeroGuia} concluído e arquivado com sucesso!`);
  };

  // Reabertura
  const handleReabrirGuia = () => {
    const confirma = window.confirm(`Deseja realmente reabrir os registros da Guia ${registro.numeroGuia}?`);
    if (!confirma) return;

    const atualizado: RegistroOperacionalGuia = {
      ...registro,
      fechamentoFinal: null,
      statusGeral: 'EM_ANDAMENTO',
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUser
    };
    handleUpdateRegistro(atualizado);
  };

  // Resumo de contagens para as abas
  const countLiberacao = registro.inspecoes?.liberacaoLinha?.length || 0;
  const countPreLimpeza = registro.inspecoes?.preLimpeza?.length || 0;
  const countClassificador = registro.inspecoes?.classificador?.length || 0;
  const countMesa = registro.inspecoes?.mesaDensimetrica?.length || 0;
  const countSelecionadoras = registro.inspecoes?.selecionadorasOpticas?.length || 0;
  const countBags = registro.producao?.bags?.length || 0;
  const countParadas = registro.paradas?.length || 0;
  const countFechamentos = registro.fechamentosDiarios?.length || 0;

  // Estados de liberação sequencial de etapas (Regra de Negócio: Abertura -> Liberação de Linha -> Demais Abas)
  const isAberturaLiberada = registro.abertura.statusAbertura === 'LIBERADO';
  const isLinhaLiberada = isAberturaLiberada && countLiberacao > 0;
  const [lockedNotice, setLockedNotice] = useState<string | null>(null);

  // Lista de Abas do Chão de Fábrica com Bloqueio Sequencial
  const subTabsConfig: { 
    id: SubTabDocumentacao; 
    label: string; 
    icon: React.ElementType; 
    badge?: string | number; 
    status: 'NAO_INICIADA' | 'EM_ANDAMENTO' | 'CONCLUIDA';
    isLocked: boolean;
    lockMessage: string;
  }[] = [
    {
      id: 'abertura',
      label: 'Abertura',
      icon: FileCheck2,
      badge: isAberturaLiberada ? 'Liberado' : 'Rascunho',
      status: isAberturaLiberada ? 'CONCLUIDA' : 'EM_ANDAMENTO',
      isLocked: false,
      lockMessage: ''
    },
    {
      id: 'liberacao_linha',
      label: 'Liberação de Linha',
      icon: ShieldCheck,
      badge: countLiberacao > 0 ? `${countLiberacao}` : undefined,
      status: countLiberacao > 0 ? 'CONCLUIDA' : (isAberturaLiberada ? 'EM_ANDAMENTO' : 'NAO_INICIADA'),
      isLocked: !isAberturaLiberada,
      lockMessage: 'A aba "Liberação de Linha" será desbloqueada assim que a Abertura da Guia for preenchida e liberada.'
    },
    {
      id: 'pre_limpeza',
      label: 'Pré-Limpeza',
      icon: Filter,
      badge: countPreLimpeza > 0 ? `${countPreLimpeza}` : undefined,
      status: countPreLimpeza > 0 ? 'EM_ANDAMENTO' : 'NAO_INICIADA',
      isLocked: !isLinhaLiberada,
      lockMessage: !isAberturaLiberada 
        ? 'Aba bloqueada: preencha e libere a Abertura da Guia primeiro.'
        : 'Aba bloqueada: registre a inspeção na aba "Liberação de Linha" para desbloquear os demais formulários.'
    },
    {
      id: 'classificador',
      label: 'Classificador',
      icon: Sliders,
      badge: countClassificador > 0 ? `${countClassificador}` : undefined,
      status: countClassificador > 0 ? 'EM_ANDAMENTO' : 'NAO_INICIADA',
      isLocked: !isLinhaLiberada,
      lockMessage: !isAberturaLiberada 
        ? 'Aba bloqueada: preencha e libere a Abertura da Guia primeiro.'
        : 'Aba bloqueada: registre a inspeção na aba "Liberação de Linha" para desbloquear os demais formulários.'
    },
    {
      id: 'mesa_densimetrica',
      label: 'Mesa Densimétrica',
      icon: Activity,
      badge: countMesa > 0 ? `${countMesa}` : undefined,
      status: countMesa > 0 ? 'EM_ANDAMENTO' : 'NAO_INICIADA',
      isLocked: !isLinhaLiberada,
      lockMessage: !isAberturaLiberada 
        ? 'Aba bloqueada: preencha e libere a Abertura da Guia primeiro.'
        : 'Aba bloqueada: registre a inspeção na aba "Liberação de Linha" para desbloquear os demais formulários.'
    },
    {
      id: 'selecionadoras',
      label: 'Selecionadoras',
      icon: Eye,
      badge: countSelecionadoras > 0 ? `${countSelecionadoras}` : undefined,
      status: countSelecionadoras > 0 ? 'EM_ANDAMENTO' : 'NAO_INICIADA',
      isLocked: !isLinhaLiberada,
      lockMessage: !isAberturaLiberada 
        ? 'Aba bloqueada: preencha e libere a Abertura da Guia primeiro.'
        : 'Aba bloqueada: registre a inspeção na aba "Liberação de Linha" para desbloquear os demais formulários.'
    },
    {
      id: 'producao',
      label: 'Produção',
      icon: Package,
      badge: countBags > 0 ? `${countBags} bags` : undefined,
      status: countBags > 0 ? 'EM_ANDAMENTO' : 'NAO_INICIADA',
      isLocked: !isLinhaLiberada,
      lockMessage: !isAberturaLiberada 
        ? 'Aba bloqueada: preencha e libere a Abertura da Guia primeiro.'
        : 'Aba bloqueada: registre a inspeção na aba "Liberação de Linha" para desbloquear os demais formulários.'
    },
    {
      id: 'paradas',
      label: 'Paradas',
      icon: Clock,
      badge: countParadas > 0 ? `${countParadas}` : undefined,
      status: countParadas > 0 ? 'EM_ANDAMENTO' : 'NAO_INICIADA',
      isLocked: !isLinhaLiberada,
      lockMessage: !isAberturaLiberada 
        ? 'Aba bloqueada: preencha e libere a Abertura da Guia primeiro.'
        : 'Aba bloqueada: registre a inspeção na aba "Liberação de Linha" para desbloquear os demais formulários.'
    },
    {
      id: 'produtividade_perdas',
      label: 'Produtividade e Perdas',
      icon: TrendingUp,
      status: countBags > 0 ? 'EM_ANDAMENTO' : 'NAO_INICIADA',
      isLocked: !isLinhaLiberada,
      lockMessage: !isAberturaLiberada 
        ? 'Aba bloqueada: preencha e libere a Abertura da Guia primeiro.'
        : 'Aba bloqueada: registre a inspeção na aba "Liberação de Linha" para desbloquear os demais formulários.'
    },
    {
      id: 'fechamento',
      label: 'Fechamento',
      icon: CalendarCheck,
      badge: isConcluido ? 'Finalizado' : (countFechamentos > 0 ? `${countFechamentos} diário(s)` : undefined),
      status: isConcluido ? 'CONCLUIDA' : (countFechamentos > 0 ? 'EM_ANDAMENTO' : 'NAO_INICIADA'),
      isLocked: !isLinhaLiberada,
      lockMessage: !isAberturaLiberada 
        ? 'Aba bloqueada: preencha e libere a Abertura da Guia primeiro.'
        : 'Aba bloqueada: registre a inspeção na aba "Liberação de Linha" para desbloquear os demais formulários.'
    }
  ];

  // Handler de clique nas abas com validação de bloqueio
  const handleTabClick = (tab: typeof subTabsConfig[0]) => {
    if (tab.isLocked) {
      setLockedNotice(tab.lockMessage);
      return;
    }
    setLockedNotice(null);
    setActiveTab(tab.id);
  };

  return (
    <div className="space-y-5">
      {/* =========================================================================
          CABEÇALHO FIXO DE NAVEGAÇÃO DA GUIA
          (Informações unificadas e completas, aproveitando todo o espaço disponível)
         ========================================================================= */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-cyan-500/30 shadow-md">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onVoltar}
              className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all cursor-pointer shadow-xs active:scale-95 shrink-0"
              title="Voltar para a lista de guias da fila"
            >
              <ArrowLeft size={18} />
            </button>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border border-cyan-500/25 font-mono">
                  REGISTRO OPERACIONAL DE CHÃO DE FÁBRICA
                </span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded font-mono ${
                  registro.statusGeral === 'CONCLUIDO'
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                    : registro.statusGeral === 'FECHADO_DIARIO'
                    ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30'
                    : registro.statusGeral === 'EM_ANDAMENTO'
                    ? 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30'
                    : 'bg-slate-500/15 text-slate-600 dark:text-slate-400 border border-slate-500/30'
                }`}>
                  Status: {
                    registro.statusGeral === 'CONCLUIDO' ? 'Concluída' :
                    registro.statusGeral === 'FECHADO_DIARIO' ? 'Fechado no Dia (Ativa)' :
                    registro.statusGeral === 'EM_ANDAMENTO' ? 'Em Andamento' : 'Não Iniciado'
                  }
                </span>

                {guia.necessarioLimparLinha && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                    Limpeza de Linha Obrigatória
                  </span>
                )}
              </div>

              <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight mt-1">
                Guia {guia.numeroGuia} • <span className="text-cyan-600 dark:text-cyan-400">{guia.depositante}</span>
              </h2>

              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Volume Programado: <strong>{guia.quantidadeSacas?.toLocaleString('pt-BR') || 0} sacas</strong> • Operador: <strong>{currentUser}</strong>
              </p>
            </div>
          </div>

          {/* Lado Direito do Cabeçalho: Badges de Certificação e Etapas do Fluxo */}
          <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto justify-start lg:justify-end border-t lg:border-t-0 pt-3 lg:pt-0 border-slate-100 dark:border-slate-800">
            {/* Certificação RFA Pré-definida */}
            <span className={`px-3 py-1.5 rounded-xl text-xs font-mono font-black uppercase tracking-wider border flex items-center gap-1.5 shadow-xs ${
              (registro.certificacaoRfa || registro.abertura.certificadoRfaConfirmado)
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
            }`}>
              <ShieldCheck size={15} className={(registro.certificacaoRfa || registro.abertura.certificadoRfaConfirmado) ? 'text-emerald-500' : 'text-slate-400'} />
              <span>{(registro.certificacaoRfa || registro.abertura.certificadoRfaConfirmado) ? 'RFA CERTIFICADO' : 'CONVENCIONAL (NÃO RFA)'}</span>
            </span>

            {/* Etapa Operacional Ativa */}
            <span className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 shadow-xs ${
              !isAberturaLiberada
                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                : !isLinhaLiberada
                ? 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30'
                : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
            }`}>
              {!isAberturaLiberada ? (
                <>
                  <AlertCircle size={15} className="text-amber-500" />
                  <span>Etapa 1: Abertura</span>
                </>
              ) : !isLinhaLiberada ? (
                <>
                  <Clock size={15} className="text-cyan-500" />
                  <span>Etapa 2: Liberação de Linha</span>
                </>
              ) : (
                <>
                  <CheckCircle2 size={15} className="text-emerald-500" />
                  <span>Etapa 3: Linha em Execução</span>
                </>
              )}
            </span>

            {/* Data e Hora de Abertura */}
            <span className="text-xs text-slate-400 dark:text-slate-500 font-mono hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60">
              <Clock size={13} className="text-cyan-500" />
              <span>{new Date(registro.abertura.dataHoraAbertura || Date.now()).toLocaleDateString('pt-BR')}</span>
            </span>

            {/* Botão de Exportação Oficial do Boletim Operacional em PDF */}
            <button
              type="button"
              onClick={() => exportarBoletimOperacionalPdf(guia, registro)}
              className="px-3.5 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider bg-gradient-to-r from-cyan-600 to-cyan-500 hover:from-cyan-500 hover:to-cyan-400 text-white flex items-center gap-2 shadow-sm transition-all active:scale-95 cursor-pointer shrink-0"
              title="Gerar e Baixar Boletim Operacional de Rebenefício Oficial em PDF (RFA e Auditorias)"
            >
              <FileDown size={15} />
              <span>Boletim PDF</span>
            </button>
          </div>
        </div>
      </div>

      {/* =========================================================================
          BARRA DE SUB-ABAS DOS FORMULÁRIOS DIGITAIS (COM GATING E BLOQUEIO VISUAL)
         ========================================================================= */}
      <div className="overflow-x-auto pb-1 scrollbar-none">
        <div className="flex items-center gap-1.5 min-w-max p-1 bg-white/70 dark:bg-slate-900/70 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800/80">
          {subTabsConfig.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabClick(tab)}
                className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap active:scale-95 ${
                  isActive
                    ? 'bg-cyan-600 text-white shadow-sm cursor-pointer'
                    : tab.isLocked
                    ? 'text-slate-400 dark:text-slate-600 opacity-60 cursor-not-allowed hover:bg-transparent'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 cursor-pointer'
                }`}
                title={tab.isLocked ? tab.lockMessage : tab.label}
              >
                {tab.isLocked ? (
                  <Lock size={13} className="text-slate-400" />
                ) : (
                  <Icon size={14} className={isActive ? 'text-white' : 'text-cyan-500'} />
                )}
                <span>{tab.label}</span>

                {/* Badge ou status */}
                {tab.badge && !tab.isLocked && (
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-md font-mono ${
                    isActive 
                      ? 'bg-white/20 text-white' 
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}>
                    {tab.badge}
                  </span>
                )}

                {/* Status Dot */}
                <span 
                  className={`w-1.5 h-1.5 rounded-full ${
                    tab.isLocked ? 'bg-slate-300 dark:bg-slate-700' :
                    tab.status === 'CONCLUIDA' ? 'bg-emerald-400' :
                    tab.status === 'EM_ANDAMENTO' ? 'bg-cyan-400' : 'bg-slate-300 dark:bg-slate-600'
                  }`} 
                  title={tab.isLocked ? 'Bloqueada' : tab.status === 'CONCLUIDA' ? 'Concluída' : 'Em andamento'}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Alerta de Notificação ao tentar acessar aba bloqueada */}
      {lockedNotice && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between gap-3 animate-in fade-in duration-200">
          <div className="flex items-center gap-2">
            <Lock size={15} className="text-amber-500 shrink-0" />
            <span>{lockedNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setLockedNotice(null)}
            className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-900 dark:text-amber-200 font-bold text-xs shrink-0 cursor-pointer"
          >
            Entendido
          </button>
        </div>
      )}

      {/* Banner de Orientação da Etapa Atual */}
      {!isAberturaLiberada && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle size={16} className="text-amber-500 shrink-0" />
            <span>
              <strong>Etapa 1 em Andamento:</strong> Preencha as instruções de maquinação e parâmetros técnicos na aba <strong>Abertura</strong> e clique em <strong>Salvar e Liberar para Linha</strong> para desbloquear a Liberação de Linha.
            </span>
          </div>
          {activeTab !== 'abertura' && (
            <button
              type="button"
              onClick={() => setActiveTab('abertura')}
              className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs shrink-0 cursor-pointer"
            >
              Ir para Abertura
            </button>
          )}
        </div>
      )}

      {isAberturaLiberada && !isLinhaLiberada && (
        <div className="p-3.5 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-xs text-cyan-800 dark:text-cyan-300 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck size={16} className="text-cyan-500 shrink-0" />
            <span>
              <strong>Etapa 2 em Andamento:</strong> Abertura concluída! Registre a inspeção de conformidade na aba <strong>Liberação de Linha</strong> para liberar as demais abas operacionais do rebenefício.
            </span>
          </div>
          {activeTab !== 'liberacao_linha' && (
            <button
              type="button"
              onClick={() => setActiveTab('liberacao_linha')}
              className="px-3 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs shrink-0 cursor-pointer"
            >
              Ir para Liberação de Linha →
            </button>
          )}
        </div>
      )}

      {isLinhaLiberada && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-800 dark:text-emerald-300 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={16} className="text-emerald-500 shrink-0" />
            <span>
              <strong>Fluxo Totalmente Liberado:</strong> Abertura e Liberação de Linha confirmadas. Todos os formulários operacionais de chão de fábrica estão liberados para esta guia.
            </span>
          </div>
        </div>
      )}

      {/* =========================================================================
          CONTEÚDO DA SUB-ABA ATIVA
         ========================================================================= */}
      <div className="transition-all duration-300">
        {activeTab === 'abertura' && (
          <GuiaAberturaCard
            guia={guia}
            registro={registro}
            currentUser={currentUser}
            onSave={handleSaveAbertura}
          />
        )}

        {activeTab === 'liberacao_linha' && (
          <LiberacaoLinhaForm
            numeroGuia={guia.numeroGuia}
            currentUser={currentUser}
            inspecoes={registro.inspecoes.liberacaoLinha}
            peneirasAlvo={registro.abertura.peneirasAlvo}
            onAddInspecao={handleAddLiberacao}
            onDeleteInspecao={handleDeleteLiberacao}
          />
        )}

        {activeTab === 'pre_limpeza' && (
          <PreLimpezaForm
            numeroGuia={guia.numeroGuia}
            currentUser={currentUser}
            inspecoes={registro.inspecoes.preLimpeza}
            peneirasAlvo={registro.abertura.peneirasAlvo}
            onAddInspecao={handleAddPreLimpeza}
            onDeleteInspecao={handleDeletePreLimpeza}
          />
        )}

        {activeTab === 'classificador' && (
          <ClassificadorForm
            numeroGuia={guia.numeroGuia}
            currentUser={currentUser}
            inspecoes={registro.inspecoes.classificador}
            peneirasAlvo={registro.abertura.peneirasAlvo}
            distribuicaoPercentualPrevista={registro.abertura.distribuicaoPercentualPrevista}
            onAddInspecao={handleAddClassificador}
            onDeleteInspecao={handleDeleteClassificador}
          />
        )}

        {activeTab === 'mesa_densimetrica' && (
          <MesaDensimetricaForm
            numeroGuia={guia.numeroGuia}
            currentUser={currentUser}
            inspecoes={registro.inspecoes.mesaDensimetrica}
            peneirasAlvo={registro.abertura.peneirasAlvo}
            defeitosMaximosReferencia={registro.abertura.parametrosReferencia?.defeitosMaximos}
            onAddInspecao={handleAddMesa}
            onDeleteInspecao={handleDeleteMesa}
          />
        )}

        {activeTab === 'selecionadoras' && (
          <SelecionadorasForm
            numeroGuia={guia.numeroGuia}
            currentUser={currentUser}
            inspecoes={registro.inspecoes.selecionadorasOpticas}
            peneirasAlvo={registro.abertura.peneirasAlvo}
            onAddInspecao={handleAddSelecionadora}
            onDeleteInspecao={handleDeleteSelecionadora}
          />
        )}

        {activeTab === 'producao' && (
          <ProducaoForm
            numeroGuia={guia.numeroGuia}
            currentUser={currentUser}
            pesoReferenciaSacaKg={registro.abertura.pesoReferenciaSacaKg}
            peneirasAlvo={registro.abertura.peneirasAlvo}
            bags={registro.producao.bags}
            resultados={registro.producao.resultados}
            onAddBag={handleAddBag}
            onDeleteBag={handleDeleteBag}
            onAddResultado={handleAddResultado}
            onDeleteResultado={handleDeleteResultado}
          />
        )}

        {activeTab === 'paradas' && (
          <ParadasForm
            numeroGuia={guia.numeroGuia}
            currentUser={currentUser}
            paradas={registro.paradas}
            onAddParada={handleAddParada}
            onDeleteParada={handleDeleteParada}
          />
        )}

        {activeTab === 'produtividade_perdas' && (
          <ProdutividadePerdasForm
            registro={registro}
            currentUser={currentUser}
            onAddPerdaItem={handleAddPerdaItem}
            onDeletePerdaItem={handleDeletePerdaItem}
            onUpdateLimiteReferencia={handleUpdateLimiteReferencia}
          />
        )}

        {activeTab === 'fechamento' && (
          <FechamentoForm
            registro={registro}
            guia={guia}
            currentUser={currentUser}
            onSalvarFechamentoDiario={handleSalvarFechamentoDiario}
            onConcluirFechamentoFinal={handleConcluirFechamentoFinal}
            onReabrirGuia={handleReabrirGuia}
          />
        )}
      </div>
    </div>
  );
};
