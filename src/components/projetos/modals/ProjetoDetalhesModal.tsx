// src/components/projetos/modals/ProjetoDetalhesModal.tsx
// Modal Dossiê Completo do Projeto PDCA com Ações, Indicadores, Medições, Histórico e Exclusão Segura

import React, { useState, useMemo } from 'react';
import {
  ProjetoPdca,
  AtividadePdca,
  IndicadorPdca,
  MedicaoPdca,
  PdcaFase
} from '../../../types/projetosPdcaTypes';
import { AppUser } from '../../../types';
import {
  calcularResumoProjeto,
  calcularIndicador,
  formatBrDate,
  formatBrNumber,
  getBusinessDateStr,
  isAtividadeAtrasada
} from '../../../services/projetosPdcaCalculos';
import {
  canEditProjectDetails,
  canDeleteProject,
  excluirProjetoPdca,
  excluirAtividadePdca,
  excluirIndicadorPdca
} from '../../../services/projetosPdcaData';
import {
  exportarProjetoPdf,
  exportarProjetosPdcaExcel
} from '../../../services/projetosPdcaExport';
import {
  X,
  Target,
  FileSpreadsheet,
  FileText,
  Edit2,
  Trash2,
  Plus,
  CheckCircle2,
  Clock,
  AlertTriangle,
  AlertOctagon,
  Calendar,
  User,
  Layers,
  FolderKanban,
  Activity,
  History,
  Info,
  Lock,
  ArrowRight,
  TrendingDown,
  TrendingUp,
  Download
} from 'lucide-react';

interface ProjetoDetalhesModalProps {
  isOpen: boolean;
  onClose: () => void;
  projeto: ProjetoPdca | null;
  atividades: AtividadePdca[];
  indicadores: IndicadorPdca[];
  medicoes: MedicaoPdca[];
  currentUser: AppUser;
  onEditarProjeto: (projeto: ProjetoPdca) => void;
  onNovaAtividade: (projetoId: string) => void;
  onEditarAtividade: (atividade: AtividadePdca, projeto: ProjetoPdca) => void;
  onNovoIndicador: (projetoId: string) => void;
  onEditarIndicador: (indicador: IndicadorPdca, projeto: ProjetoPdca) => void;
  onNovaMedicao: (indicador: IndicadorPdca, projeto: ProjetoPdca) => void;
  onProjetoExcluido: () => void;
}

export const ProjetoDetalhesModal: React.FC<ProjetoDetalhesModalProps> = ({
  isOpen,
  onClose,
  projeto,
  atividades,
  indicadores,
  medicoes,
  currentUser,
  onEditarProjeto,
  onNovaAtividade,
  onEditarAtividade,
  onNovoIndicador,
  onEditarIndicador,
  onNovaMedicao,
  onProjetoExcluido
}) => {
  const [tabAtiva, setTabAtiva] = useState<'visao_geral' | 'cronograma' | 'indicadores' | 'historico'>('visao_geral');
  const [exportando, setExportando] = useState(false);

  // Estado para exclusão segura com digitação de "EXCLUIR"
  const [modalExcluirAberto, setModalExcluirAberto] = useState(false);
  const [palavraConfirmacao, setPalavraConfirmacao] = useState('');
  const [excluindo, setExcluindo] = useState(false);
  const [erroExclusao, setErroExclusao] = useState<string | null>(null);

  const hojeStr = getBusinessDateStr();

  // Filtrar apenas dados deste projeto
  const atividadesDoProjeto = useMemo(() => {
    if (!projeto) return [];
    return atividades.filter(a => a.projetoId === projeto.id);
  }, [atividades, projeto]);

  const indicadoresDoProjeto = useMemo(() => {
    if (!projeto) return [];
    return indicadores.filter(i => i.projetoId === projeto.id);
  }, [indicadores, projeto]);

  const resumo = useMemo(() => {
    if (!projeto) return null;
    return calcularResumoProjeto(projeto, atividadesDoProjeto, indicadoresDoProjeto, medicoes, hojeStr);
  }, [projeto, atividadesDoProjeto, indicadoresDoProjeto, medicoes, hojeStr]);

  if (!isOpen || !projeto || !resumo) return null;

  const podeEditar = canEditProjectDetails(currentUser, projeto);
  const podeExcluir = canDeleteProject(currentUser, projeto);

  // Ações de exportação
  const handleExportPdf = async () => {
    setExportando(true);
    try {
      await exportarProjetoPdf(projeto, atividadesDoProjeto, indicadoresDoProjeto, medicoes);
    } catch (err: any) {
      alert(`Erro ao gerar PDF: ${err.message || 'Falha na exportação'}`);
    } finally {
      setExportando(false);
    }
  };

  const handleExportExcel = () => {
    try {
      exportarProjetosPdcaExcel([projeto], atividadesDoProjeto, indicadoresDoProjeto, medicoes);
    } catch (err: any) {
      alert(`Erro ao exportar Excel: ${err.message || 'Falha na exportação'}`);
    }
  };

  // Exclusão definitiva
  const handleConfirmarExclusao = async () => {
    if (palavraConfirmacao.trim().toUpperCase() !== 'EXCLUIR') {
      setErroExclusao('Digite a palavra EXCLUIR exatamente para autorizar a operação.');
      return;
    }

    setExcluindo(true);
    setErroExclusao(null);
    try {
      const res = await excluirProjetoPdca(projeto, currentUser, palavraConfirmacao);
      if (!res.success) {
        setErroExclusao(res.error || 'Erro ao excluir projeto.');
        return;
      }
      setModalExcluirAberto(false);
      onProjetoExcluido();
      onClose();
    } catch (err: any) {
      setErroExclusao(err.message || 'Erro inesperado ao excluir projeto.');
    } finally {
      setExcluindo(false);
    }
  };

  // Exclusão de atividade pontual
  const handleExcluirAtividade = async (ativ: AtividadePdca) => {
    if (!window.confirm(`Confirma a exclusão da atividade "${ativ.descricao}"?`)) return;
    try {
      await excluirAtividadePdca(ativ, projeto, currentUser);
    } catch (err: any) {
      alert(`Erro ao excluir atividade: ${err.message}`);
    }
  };

  // Exclusão de indicador pontual
  const handleExcluirIndicador = async (ind: IndicadorPdca) => {
    if (!window.confirm(`Confirma a exclusão do indicador "${ind.nome}"? Todas as suas medições também serão excluídas.`)) return;
    try {
      const res = await excluirIndicadorPdca(ind, projeto, indicadoresDoProjeto, currentUser);
      if (!res.success) {
        alert(res.error || 'Erro ao excluir indicador.');
      }
    } catch (err: any) {
      alert(`Erro ao excluir indicador: ${err.message}`);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-dossie-titulo"
    >
      <div className="relative w-full max-w-5xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-6">
        {/* Cabeçalho do Modal */}
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <Target size={26} />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300">
                    {projeto.codigo}
                  </span>
                  {projeto.isDemonstrativo && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-400 border border-amber-300">
                      Demonstrativo / Fictício
                    </span>
                  )}
                  <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {projeto.area}
                  </span>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                    resumo.situacaoPrazo === 'Prazo vencido'
                      ? 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-400'
                      : resumo.situacaoPrazo === 'Atenção'
                      ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400'
                      : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                  }`}>
                    {resumo.situacaoPrazo}
                  </span>
                </div>
                <h2 id="modal-dossie-titulo" className="text-xl font-bold text-slate-900 dark:text-white mt-1">
                  {projeto.nome}
                </h2>
              </div>
            </div>

            {/* Ações Rápidas do Cabeçalho */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportExcel}
                title="Exportar para Excel"
                className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <FileSpreadsheet size={18} className="text-emerald-600" />
              </button>
              <button
                type="button"
                onClick={handleExportPdf}
                disabled={exportando}
                title="Gerar Dossiê em PDF"
                className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition disabled:opacity-50"
              >
                <FileText size={18} className="text-red-600" />
              </button>
              {podeEditar && (
                <button
                  type="button"
                  onClick={() => onEditarProjeto(projeto)}
                  title="Editar Dados do Projeto"
                  className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  <Edit2 size={18} className="text-blue-600" />
                </button>
              )}
              {podeExcluir && (
                <button
                  type="button"
                  onClick={() => {
                    setPalavraConfirmacao('');
                    setErroExclusao(null);
                    setModalExcluirAberto(true);
                  }}
                  title="Excluir Projeto"
                  className="p-2.5 rounded-xl border border-red-200 dark:border-red-800 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition"
                >
                  <Trash2 size={18} />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="p-2.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                aria-label="Fechar detalhes do projeto"
              >
                <X size={20} />
              </button>
            </div>
          </div>

          {/* Abas Internas do Dossiê */}
          <div className="flex items-center gap-1 sm:gap-2 mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 overflow-x-auto">
            <button
              type="button"
              onClick={() => setTabAtiva('visao_geral')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
                tabAtiva === 'visao_geral'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Info size={14} />
              <span>Visão Geral e Metodologia</span>
            </button>
            <button
              type="button"
              onClick={() => setTabAtiva('cronograma')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
                tabAtiva === 'cronograma'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <FolderKanban size={14} />
              <span>Cronograma PDCA ({atividadesDoProjeto.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTabAtiva('indicadores')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
                tabAtiva === 'indicadores'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Activity size={14} />
              <span>Indicadores e Medições ({indicadoresDoProjeto.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTabAtiva('historico')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
                tabAtiva === 'historico'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <History size={14} />
              <span>Histórico e Auditoria</span>
            </button>
          </div>
        </div>

        {/* Conteúdo das Abas */}
        <div className="p-6 max-h-[calc(85vh-170px)] overflow-y-auto space-y-6">
          {/* ABA 1: VISÃO GERAL */}
          {tabAtiva === 'visao_geral' && (
            <div className="space-y-6">
              {/* Barra de Progresso Geral e Ciclo PDCA */}
              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                      Evolução do Ciclo Metodológico PDCA
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded font-mono bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                      Fase Atual: {resumo.faseAtual}
                    </span>
                  </div>
                  <span className="text-lg font-black text-blue-600 dark:text-blue-400">
                    {resumo.percentualTotalConcluido}%
                  </span>
                </div>

                {/* Régua de Fases */}
                <div className="grid grid-cols-4 gap-2 pt-2">
                  {[
                    { id: 'P', nome: 'Planejar', progresso: resumo.percentualPorFase.P.percentual ?? 0 },
                    { id: 'D', nome: 'Executar', progresso: resumo.percentualPorFase.D.percentual ?? 0 },
                    { id: 'C', nome: 'Verificar', progresso: resumo.percentualPorFase.C.percentual ?? 0 },
                    { id: 'A', nome: 'Agir', progresso: resumo.percentualPorFase.A.percentual ?? 0 }
                  ].map(f => (
                    <div key={f.id} className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-bold text-slate-700 dark:text-slate-300">{f.id} — {f.nome}</span>
                        <span className="font-semibold text-slate-500">{f.progresso}%</span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-500 rounded-full transition-all duration-300"
                          style={{ width: `${f.progresso}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Informações Centrais em Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <span className="text-xs text-slate-400 block mb-1">Responsável Principal</span>
                  <div className="flex items-center gap-2">
                    <User size={16} className="text-blue-500 shrink-0" />
                    <span className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {projeto.responsavelNome}
                    </span>
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <span className="text-xs text-slate-400 block mb-1">Criador do Projeto</span>
                  <div className="flex items-center gap-2">
                    <Lock size={16} className="text-amber-500 shrink-0" />
                    <span className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {projeto.criadorNome}
                    </span>
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <span className="text-xs text-slate-400 block mb-1">Prazo Final Homologado</span>
                  <div className="flex items-center gap-2">
                    <Calendar size={16} className="text-purple-500 shrink-0" />
                    <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      {formatBrDate(projeto.prazoFinal)}
                    </span>
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <span className="text-xs text-slate-400 block mb-1">Desfecho das Metas</span>
                  <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    {resumo.resultadoMetasGeral}
                  </span>
                </div>
              </div>

              {/* Detalhes Descritivos */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Problema ou Oportunidade Identificada
                  </h3>
                  <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                    {projeto.descricaoProblema || 'Nenhum detalhe informado.'}
                  </p>
                </div>

                <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Objetivo Mensurável (Meta SMART)
                  </h3>
                  <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                    {projeto.objetivo || 'Nenhum objetivo informado.'}
                  </p>
                </div>
              </div>

              {/* Indicadores Principais de Resumo */}
              {indicadoresDoProjeto.length > 0 && (
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
                    Desempenho dos Indicadores Vinculados
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {indicadoresDoProjeto.map(ind => {
                      const resInd = calcularIndicador(ind, medicoes);
                      const isMetaAtingida = resInd.situacaoResultado === 'Meta atingida';
                      return (
                        <div key={ind.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                          <div className="flex items-center justify-between mb-2">
                            <span className="font-bold text-sm text-slate-800 dark:text-slate-200">
                              {ind.nome}
                            </span>
                            <span className={`text-xs px-2 py-0.5 rounded font-semibold ${
                              isMetaAtingida
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}>
                              {resInd.situacaoResultado}
                            </span>
                          </div>
                          <div className="grid grid-cols-3 gap-2 text-xs text-center pt-1 border-t border-slate-100 dark:border-slate-800">
                            <div>
                              <span className="text-[10px] text-slate-400 block">Linha Base</span>
                              <span className="font-medium text-slate-600 dark:text-slate-400">
                                {formatBrNumber(ind.linhaDeBase)} {ind.unidade}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400 block">Último Valor</span>
                              <span className="font-bold text-blue-600 dark:text-blue-400">
                                {resInd.ultimoValor !== null ? `${formatBrNumber(resInd.ultimoValor)} ${ind.unidade}` : 'Sem medição'}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400 block">Meta</span>
                              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                {formatBrNumber(ind.meta)} {ind.unidade}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ABA 2: CRONOGRAMA PDCA */}
          {tabAtiva === 'cronograma' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Atividades e Ações Metodológicas
                  </h3>
                  <p className="text-xs text-slate-500">
                    Etapas distribuídas pelas quatro fases do ciclo PDCA
                  </p>
                </div>
                {podeEditar && (
                  <button
                    type="button"
                    onClick={() => onNovaAtividade(projeto.id)}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition"
                  >
                    <Plus size={14} />
                    <span>Adicionar Ação</span>
                  </button>
                )}
              </div>

              {atividadesDoProjeto.length === 0 ? (
                <div className="p-8 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-slate-500 text-sm">
                  Nenhuma atividade cadastrada ainda neste projeto.
                </div>
              ) : (
                <div className="divide-y divide-slate-200 dark:border-slate-800 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden bg-white dark:bg-slate-900">
                  {atividadesDoProjeto.map(ativ => {
                    const atrasada = isAtividadeAtrasada(ativ, hojeStr);
                    return (
                      <div key={ativ.id} className="p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <span className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                            ativ.fase === 'P' ? 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300' :
                            ativ.fase === 'D' ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' :
                            ativ.fase === 'C' ? 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300' :
                            'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                          }`}>
                            {ativ.fase}
                          </span>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-sm text-slate-900 dark:text-white">
                                {ativ.descricao}
                              </span>
                              <span className={`text-[10px] px-2 py-0.5 rounded font-semibold ${
                                ativ.status === 'Concluída'
                                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                  : atrasada
                                  ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                                  : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                              }`}>
                                {ativ.status}
                              </span>
                            </div>
                            <div className="flex items-center gap-4 text-xs text-slate-500 mt-1 flex-wrap">
                              <span>Resp: <strong className="text-slate-700 dark:text-slate-300">{ativ.responsavelNome}</strong></span>
                              <span>Prazo: {formatBrDate(ativ.prazo)}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 self-end sm:self-center">
                          <button
                            type="button"
                            onClick={() => onEditarAtividade(ativ, projeto)}
                            className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                            title="Editar / Atualizar Status"
                          >
                            <Edit2 size={16} />
                          </button>
                          {podeEditar && (
                            <button
                              type="button"
                              onClick={() => handleExcluirAtividade(ativ)}
                              className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                              title="Excluir Ação"
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ABA 3: INDICADORES E MEDIÇÕES */}
          {tabAtiva === 'indicadores' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Indicadores do Projeto
                  </h3>
                  <p className="text-xs text-slate-500">
                    Métricas de controle e acompanhamento de eficácia
                  </p>
                </div>
                {podeEditar && (
                  <button
                    type="button"
                    onClick={() => onNovoIndicador(projeto.id)}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition"
                  >
                    <Plus size={14} />
                    <span>Adicionar Indicador</span>
                  </button>
                )}
              </div>

              {indicadoresDoProjeto.map(ind => {
                const resInd = calcularIndicador(ind, medicoes);
                const medicoesDesteInd = medicoes.filter(m => m.indicadorId === ind.id);
                const isMetaAtingida = resInd.situacaoResultado === 'Meta atingida';

                return (
                  <div key={ind.id} className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-base text-slate-900 dark:text-white">
                            {ind.nome}
                          </h4>
                          <span className="text-xs px-2 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 font-medium">
                            {ind.sentido}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Frequência: {ind.frequencia} • Responsável: {ind.responsavelNome}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onNovaMedicao(ind, projeto)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold shadow-sm transition"
                        >
                          <Activity size={14} />
                          <span>Lançar Medição</span>
                        </button>
                        {podeEditar && (
                          <>
                            <button
                              type="button"
                              onClick={() => onEditarIndicador(ind, projeto)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                              title="Editar Indicador"
                            >
                              <Edit2 size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleExcluirIndicador(ind)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                              title="Excluir Indicador"
                            >
                              <Trash2 size={16} />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Resumo Numérico */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-center text-xs">
                      <div>
                        <span className="text-[10px] text-slate-400 block">Linha de Base</span>
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          {formatBrNumber(ind.linhaDeBase)} {ind.unidade}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Meta</span>
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          {formatBrNumber(ind.meta)} {ind.unidade}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Última Medição</span>
                        <span className="font-bold text-blue-600 dark:text-blue-400">
                          {resInd.ultimoValor !== null ? `${formatBrNumber(resInd.ultimoValor)} ${ind.unidade}` : 'Nenhuma'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Progresso da Meta</span>
                        <span className={`font-bold ${isMetaAtingida ? 'text-emerald-600' : 'text-blue-600'}`}>
                          {resInd.percentualCaminhoMeta !== null ? `${resInd.percentualCaminhoMeta}%` : '—'}
                        </span>
                      </div>
                    </div>

                    {/* Histórico das Medições */}
                    {medicoesDesteInd.length > 0 ? (
                      <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                            <tr>
                              <th className="py-2 px-3">Data</th>
                              <th className="py-2 px-3">Valor Apurado</th>
                              <th className="py-2 px-3">Observações</th>
                              <th className="py-2 px-3">Responsável</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {medicoesDesteInd.map(m => (
                              <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                <td className="py-2 px-3 font-medium">{formatBrDate(m.dataMedicao)}</td>
                                <td className="py-2 px-3 font-bold text-slate-900 dark:text-white">
                                  {formatBrNumber(m.valor)} {ind.unidade}
                                </td>
                                <td className="py-2 px-3 text-slate-500">{m.observacoes || '—'}</td>
                                <td className="py-2 px-3 text-slate-500">{m.autorNome}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400 italic">
                        Nenhuma medição registrada para este indicador ainda.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* ABA 4: HISTÓRICO E AUDITORIA */}
          {tabAtiva === 'historico' && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Registro de Eventos e Auditoria
              </h3>
              {projeto.historico && projeto.historico.length > 0 ? (
                <div className="space-y-2 border-l-2 border-blue-500/30 pl-4 ml-2">
                  {projeto.historico.map((h, i) => (
                    <div key={i} className="text-xs space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{h.acao}</span>
                        <span className="text-[10px] text-slate-400">{formatBrDate(h.dataHora.slice(0, 10))}</span>
                      </div>
                      <p className="text-slate-500 dark:text-slate-400">{h.detalhes || 'Sem detalhes adicionais.'}</p>
                      <span className="text-[10px] text-slate-400">Por: {h.usuarioNome}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500 italic">
                  Nenhum registro de auditoria arquivado.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Modal de Dupla Confirmação para Exclusão Definitiva */}
      {modalExcluirAberto && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-red-200 dark:border-red-900/60 p-6 space-y-4">
            <div className="w-12 h-12 rounded-xl bg-red-100 dark:bg-red-950/50 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto">
              <AlertOctagon size={28} />
            </div>

            <div className="text-center space-y-1">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Excluir Projeto Definitivamente
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Esta ação é irreversível. Todas as atividades, indicadores, medições e históricos do projeto <strong className="text-slate-800 dark:text-slate-200">{projeto.codigo}</strong> serão excluídos permanentemente.
              </p>
            </div>

            {erroExclusao && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs">
                {erroExclusao}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 text-center">
                Para autorizar, digite exatamente a palavra <span className="font-mono text-red-600 font-bold">EXCLUIR</span>:
              </label>
              <input
                type="text"
                value={palavraConfirmacao}
                onChange={e => setPalavraConfirmacao(e.target.value)}
                placeholder="EXCLUIR"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-center font-mono font-bold tracking-widest text-slate-900 dark:text-white focus:ring-2 focus:ring-red-500"
              />
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setModalExcluirAberto(false)}
                disabled={excluindo}
                className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmarExclusao}
                disabled={excluindo || palavraConfirmacao.trim().toUpperCase() !== 'EXCLUIR'}
                className="flex-1 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-md shadow-red-600/20 transition disabled:opacity-50"
              >
                {excluindo ? 'Excluindo...' : 'Confirmar Exclusão'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
