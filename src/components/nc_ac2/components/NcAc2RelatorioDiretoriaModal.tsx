import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Calendar,
  CheckSquare,
  Download,
  FileText,
  Square,
  X
} from 'lucide-react';
import { NcAc2Record } from '../../../types/ncAc2Types';
import { formatNcAc2DisplayId, getLocalDateStr } from '../../../services/ncAc2Data';
import {
  NcExecutivoPeriodoPreset,
  classifyNcExecutivoStatus,
  computeNcExecutivoSummary,
  gerarRelatorioExecutivoDiretoriaPdf,
  getPresetDateRange
} from '../../../services/ncAc2ExecutivoPdfGenerator';

interface NcAc2RelatorioDiretoriaModalProps {
  isOpen: boolean;
  onClose: () => void;
  records: NcAc2Record[];
}

function getDefaultMesAnoLabel(date: Date = new Date()): string {
  const mes = date.toLocaleDateString('pt-BR', { month: 'long' }).toUpperCase();
  return `${mes} ${date.getFullYear()}`;
}

export const NcAc2RelatorioDiretoriaModal: React.FC<NcAc2RelatorioDiretoriaModalProps> = ({
  isOpen,
  onClose,
  records
}) => {
  const initialRange = useMemo(() => getPresetDateRange('semanal'), []);
  const [preset, setPreset] = useState<NcExecutivoPeriodoPreset>('semanal');
  const [dataInicial, setDataInicial] = useState<string>(initialRange.dataInicial);
  const [dataFinal, setDataFinal] = useState<string>(initialRange.dataFinal);

  const [titulo, setTitulo] = useState<string>('RELATÓRIO SEMANAL - NÃO CONFORMIDADES');
  const [subtitulo, setSubtitulo] = useState<string>(
    `CAPRICORNIO COFFEES | ${getDefaultMesAnoLabel()}`
  );
  const [numeroEdicao, setNumeroEdicao] = useState<string>('Nº 1');

  const [orderedIds, setOrderedIds] = useState<string[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [gerando, setGerando] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const hojeStr = getLocalDateStr();

  const summary = useMemo(
    () => computeNcExecutivoSummary(records, dataInicial, dataFinal, hojeStr),
    [records, dataInicial, dataFinal, hojeStr]
  );

  // Ordena inicialmente por prioridade executiva (Atrasada -> Crítica -> Alta -> Média -> Baixa)
  useEffect(() => {
    if (!isOpen) return;
    const pesoStatus = (r: NcAc2Record): number => {
      const st = classifyNcExecutivoStatus(r, hojeStr);
      if (st === 'Atrasada') return 0;
      if (st === 'Aguardando Eficácia') return 1;
      if (st === 'Em Andamento') return 2;
      return 3;
    };
    const pesoGravidade = (g?: string): number => {
      if (g === 'Crítica') return 0;
      if (g === 'Alta') return 1;
      if (g === 'Média') return 2;
      return 3;
    };

    const sorted = [...summary.recordsInPeriod].sort((a, b) => {
      const diffSt = pesoStatus(a) - pesoStatus(b);
      if (diffSt !== 0) return diffSt;
      return pesoGravidade(a.gravidade) - pesoGravidade(b.gravidade);
    });

    const ids = sorted.map(r => r.id);
    setOrderedIds(ids);
    setSelectedIds(ids.slice(0, 6));
  }, [isOpen, summary.recordsInPeriod, hojeStr]);

  if (!isOpen) return null;

  const handleSelectPreset = (next: Exclude<NcExecutivoPeriodoPreset, 'personalizado'>) => {
    setPreset(next);
    const range = getPresetDateRange(next);
    setDataInicial(range.dataInicial);
    setDataFinal(range.dataFinal);
  };

  const recordById = new Map<string, NcAc2Record>(
    summary.recordsInPeriod.map(r => [r.id, r])
  );

  const orderedRecords = orderedIds
    .map(id => recordById.get(id))
    .filter((r): r is NcAc2Record => Boolean(r));

  const selectedSet = new Set(selectedIds);
  const prioridadesParaPdf = orderedRecords.filter(r => selectedSet.has(r.id));

  const toggleSelect = (id: string) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const movePosition = (id: string, direction: -1 | 1) => {
    setOrderedIds(prev => {
      const idx = prev.indexOf(id);
      if (idx === -1) return prev;
      const targetIdx = idx + direction;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(targetIdx, 0, moved);
      return next;
    });
  };

  const handleGerarPdf = () => {
    setGerando(true);
    setFeedback(null);
    try {
      const res = gerarRelatorioExecutivoDiretoriaPdf({
        titulo,
        subtitulo,
        numeroEdicao,
        dataInicial,
        dataFinal,
        summary,
        prioridades: prioridadesParaPdf
      });
      setFeedback(`PDF gerado (${res.pageCount} página): ${res.fileName}`);
    } catch (err: any) {
      setFeedback(err?.message || 'Erro ao gerar relatório PDF.');
    } finally {
      setGerando(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="nc-relatorio-diretoria-titulo"
    >
      <div className="w-full max-w-5xl max-h-[92vh] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl flex flex-col overflow-hidden">
        {/* Cabeçalho do Modal */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="nc-relatorio-diretoria-titulo"
                className="text-base sm:text-lg font-bold text-slate-900 dark:text-white"
              >
                Relatório Diretoria (PDF 1 Página)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                A4 Retrato • KPIs, 3 gráficos em alta resolução e tabela de Prioridades de Ação
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal de relatório diretoria"
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Corpo com Scroll */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* 1. Seletor de Período */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-emerald-500" />
                <span>Período do Relatório</span>
              </span>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'semanal', label: 'Semanal' },
                    { id: 'quinzenal', label: 'Quinzenal' },
                    { id: 'mensal', label: 'Mensal' }
                  ] as const
                ).map(item => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectPreset(item.id)}
                    className={`h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      preset === item.id
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-emerald-500'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="nc-dir-data-inicial"
                  className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1"
                >
                  Data Inicial
                </label>
                <input
                  id="nc-dir-data-inicial"
                  name="dataInicial"
                  type="date"
                  value={dataInicial}
                  onChange={e => {
                    setPreset('personalizado');
                    setDataInicial(e.target.value);
                  }}
                  className="w-full h-9 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label
                  htmlFor="nc-dir-data-final"
                  className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1"
                >
                  Data Final
                </label>
                <input
                  id="nc-dir-data-final"
                  name="dataFinal"
                  type="date"
                  value={dataFinal}
                  onChange={e => {
                    setPreset('personalizado');
                    setDataFinal(e.target.value);
                  }}
                  className="w-full h-9 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                />
              </div>
            </div>
          </div>

          {/* 2. Cabeçalho Editável */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-3">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200 block">
              Cabeçalho do PDF
            </span>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-6">
                <label
                  htmlFor="nc-dir-titulo"
                  className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1"
                >
                  Título
                </label>
                <input
                  id="nc-dir-titulo"
                  name="titulo"
                  type="text"
                  value={titulo}
                  onChange={e => setTitulo(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <div className="md:col-span-4">
                <label
                  htmlFor="nc-dir-subtitulo"
                  className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1"
                >
                  Subtítulo
                </label>
                <input
                  id="nc-dir-subtitulo"
                  name="subtitulo"
                  type="text"
                  value={subtitulo}
                  onChange={e => setSubtitulo(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <div className="md:col-span-2">
                <label
                  htmlFor="nc-dir-edicao"
                  className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1"
                >
                  Edição
                </label>
                <input
                  id="nc-dir-edicao"
                  name="numeroEdicao"
                  type="text"
                  value={numeroEdicao}
                  onChange={e => setNumeroEdicao(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                />
              </div>
            </div>
          </div>

          {/* 3. Resumo dos KPIs Recalculados */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {[
              { label: 'Total NCs (Ano)', val: summary.total, cls: 'text-slate-900 dark:text-white border-slate-200 dark:border-slate-800' },
              { label: 'Abertas no período', val: summary.abertasNoPeriodo, cls: 'text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-800' },
              { label: 'Alta / Crítica', val: summary.altaCritica, cls: 'text-red-600 dark:text-red-400 border-red-200 dark:border-red-900/60' },
              { label: 'Atrasadas (Geral)', val: summary.atrasadas, cls: 'text-red-600 dark:text-red-400 border-red-200 dark:border-red-900/60' },
              { label: 'Aguard. Eficácia (Geral)', val: summary.aguardandoEficacia, cls: 'text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-900/60' },
              { label: 'Encerradas', val: summary.encerradas, cls: 'text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/60' }
            ].map(k => (
              <div
                key={k.label}
                className={`rounded-xl border bg-slate-50 dark:bg-slate-950/60 p-3 text-center ${k.cls}`}
              >
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{k.label}</div>
                <div className="text-xl font-bold mt-1 tabular-nums">{k.val}</div>
              </div>
            ))}
          </div>

          {/* 4. Seleção e Ordenação de PRIORIDADES DE AÇÃO */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-800 dark:text-slate-100">
                  PRIORIDADES DE AÇÃO ({selectedIds.length} selecionada(s))
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Marque as NCs que entrarão na tabela do PDF e use as setas para definir a ordem exata.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedIds(orderedRecords.slice(0, 6).map(r => r.id))}
                  className="h-7 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:border-emerald-500 cursor-pointer"
                >
                  Top 6
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="h-7 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:border-rose-500 cursor-pointer"
                >
                  Limpar seleção
                </button>
              </div>
            </div>

            {selectedIds.length > 8 && (
              <div className="rounded-xl border border-amber-400/50 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-500" />
                <span>
                  Você selecionou {selectedIds.length} linhas. Acima de 8 linhas o texto será compactado automaticamente para manter <strong>1 única página A4 retrato</strong>.
                </span>
              </div>
            )}

            {orderedRecords.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                Nenhuma NC encontrada no período selecionado. Ajuste as datas acima para incluir ocorrências.
              </div>
            ) : (
              <div className="max-h-60 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900">
                {orderedRecords.map((rec, idx) => {
                  const checked = selectedSet.has(rec.id);
                  const st = classifyNcExecutivoStatus(rec, hojeStr);
                  return (
                    <div
                      key={rec.id}
                      className={`px-3 py-2 flex items-center justify-between gap-3 text-xs ${
                        checked ? 'bg-emerald-500/5' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleSelect(rec.id)}
                        className="flex items-center gap-2.5 flex-1 min-w-0 text-left cursor-pointer"
                      >
                        {checked ? (
                          <CheckSquare className="w-4 h-4 text-emerald-500 shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                        <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                          {formatNcAc2DisplayId(rec.numRegistro, rec.tipo)}
                        </span>
                        <span className="truncate text-slate-800 dark:text-slate-200">
                          {rec.titulo || rec.descricaoDesvio || '-'}
                        </span>
                      </button>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="hidden sm:inline text-[11px] text-slate-500 dark:text-slate-400">
                          {rec.setorDestino || rec.departamento || '-'}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {rec.gravidade}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            st === 'Atrasada'
                              ? 'bg-red-500/15 text-red-600 dark:text-red-300'
                              : st === 'Aguardando Eficácia'
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                : st === 'Encerrada'
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                          }`}
                        >
                          {st}
                        </span>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => movePosition(rec.id, -1)}
                            disabled={idx === 0}
                            aria-label={`Subir prioridade de ${rec.numRegistro}`}
                            className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-emerald-500 disabled:opacity-35 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => movePosition(rec.id, 1)}
                            disabled={idx === orderedRecords.length - 1}
                            aria-label={`Descer prioridade de ${rec.numRegistro}`}
                            className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-emerald-500 disabled:opacity-35 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {feedback && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
              {feedback}
            </div>
          )}
        </div>

        {/* Rodapé */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-3">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Formato: A4 Retrato • Garantia matemática de 1 página
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Fechar
            </button>
            <button
              type="button"
              onClick={handleGerarPdf}
              disabled={gerando}
              className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 cursor-pointer shadow-sm"
            >
              <Download className="w-4 h-4" />
              <span>{gerando ? 'Gerando PDF...' : 'Gerar PDF (1 Página)'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
