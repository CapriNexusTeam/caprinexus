import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  TrendingUp,
  Upload
} from 'lucide-react';
import type { ComprasLocalMvpState } from '../../../types/comprasWorkflow';
import type { SuprimentoParametro } from '../../../services/comprasBaseService';
import {
  buildConsumoPorDepartamento,
  buildRelatorioFinanceiroRows,
  buildRelatorioFiscalRows,
  buildSerieVariacaoPrecosI2,
  parseTrelloImportInput,
  type TrelloImportPreviewItem
} from '../../../services/comprasWorkflowService';

interface ComprasRelatoriosImportacaoTabProps {
  mvpState: ComprasLocalMvpState;
  parametros: SuprimentoParametro[];
  onImportarTrello: (items: TrelloImportPreviewItem[]) => Promise<void> | void;
}

export const ComprasRelatoriosImportacaoTab: React.FC<ComprasRelatoriosImportacaoTabProps> = ({
  mvpState,
  parametros,
  onImportarTrello
}) => {
  const [subTab, setSubTab] = useState<'e8_inteligencia' | 'e9_relatorios' | 'e10_trello'>('e8_inteligencia');
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [i2ItemCodigo, setI2ItemCodigo] = useState('');
  const [i2Conceito, setI2Conceito] = useState<'valorUnitario' | 'custoTotal'>('valorUnitario');

  // E10 Trello
  const [trelloRaw, setTrelloRaw] = useState('');
  const [trelloErro, setTrelloErro] = useState<string | null>(null);
  const [trelloPreview, setTrelloPreview] = useState<TrelloImportPreviewItem[]>([]);

  const historicoPrecos = mvpState.historicoPrecos || [];
  const itensComPreco = useMemo(
    () => Array.from(new Set(historicoPrecos.map(p => p.codigoMaterial))).sort(),
    [historicoPrecos]
  );
  const serieI2 = useMemo(
    () =>
      buildSerieVariacaoPrecosI2(
        historicoPrecos,
        i2ItemCodigo || itensComPreco[0] || undefined,
        parametros
      ),
    [historicoPrecos, i2ItemCodigo, itensComPreco, parametros]
  );
  const consumoPorDept = useMemo(
    () => buildConsumoPorDepartamento(mvpState.movimentacoes, mvpState.requisicoesMaterial),
    [mvpState.movimentacoes, mvpState.requisicoesMaterial]
  );

  const fiscalRows = useMemo(
    () => buildRelatorioFiscalRows(mvpState.recebimentos, dataInicio || undefined, dataFim || undefined),
    [mvpState.recebimentos, dataInicio, dataFim]
  );

  const financeiroRows = useMemo(
    () => buildRelatorioFinanceiroRows(mvpState.recebimentos, mvpState.pedidos, mvpState.cotacoes),
    [mvpState.recebimentos, mvpState.pedidos, mvpState.cotacoes]
  );

  const par27 = useMemo(
    () => parametros.find(p => p.codigo === 'PAR-27')?.valor || 'Não definida (indicador sem meta)',
    [parametros]
  );

  const totalRqs = mvpState.requisicoes.length;
  const totalUrgentes = mvpState.requisicoes.filter(r => r.urgencia === 'URGENTE').length;
  const pctUrgentes = totalRqs > 0 ? ((totalUrgentes / totalRqs) * 100).toFixed(1) : '0.0';

  const exportSheet = (rows: Array<Record<string, any>>, filename: string, format: 'xlsx' | 'csv') => {
    const data = rows.length > 0 ? rows : [{ Mensagem: 'Sem registros no período selecionado' }];
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Relatorio');
    XLSX.writeFile(wb, `${filename}.${format}`, { bookType: format });
  };

  const handleParseTrello = () => {
    try {
      setTrelloErro(null);
      const parsed = parseTrelloImportInput(trelloRaw, mvpState.requisicoes);
      if (parsed.length === 0) {
        setTrelloErro('Nenhum cartão válido identificado. Use JSON do Trello ou CSV (numero_rq,titulo,setor,status,etiquetas).');
      }
      setTrelloPreview(parsed);
    } catch (err: any) {
      setTrelloErro(err?.message || 'Erro ao interpretar arquivo JSON ou CSV do Trello.');
      setTrelloPreview([]);
    }
  };

  const handleTrelloFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setTrelloRaw(reader.result);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-amber-400" />
            <span>E8–E10 • Inteligência, Relatórios e Importador Trello</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Base de preços e consumo (E8), exportação Fiscal e Financeira em Excel/CSV (E9) e importação única do Trello (E10).
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
          {[
            { id: 'e8_inteligencia' as const, label: `E8 • Preços e Consumo (${historicoPrecos.length})`, icon: <TrendingUp className="w-3.5 h-3.5" /> },
            { id: 'e9_relatorios' as const, label: 'E9 • Relatórios Fiscal e Financeiro', icon: <FileSpreadsheet className="w-3.5 h-3.5" /> },
            { id: 'e10_trello' as const, label: 'E10 • Importador Trello', icon: <Upload className="w-3.5 h-3.5" /> }
          ].map(t => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                subTab === t.id ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* E8 — Preços e Consumo + I2 Evolução */}
      {subTab === 'e8_inteligencia' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-amber-400" />
                  <span>I2 • Variação de Preços e Alta Recorrente (PAR-24)</span>
                </h3>
                <p className="text-xs text-slate-400">
                  Série histórica baseada em recebimentos reais conferidos (C10), alternando entre preço unitário e custo total.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="i2-item-select" className="sr-only">Selecionar material para série de preços</label>
                <select
                  id="i2-item-select"
                  name="i2Item"
                  value={i2ItemCodigo || itensComPreco[0] || ''}
                  onChange={e => setI2ItemCodigo(e.target.value)}
                  className="h-9 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                >
                  {itensComPreco.length === 0 ? (
                    <option value="">Sem histórico de preços</option>
                  ) : (
                    itensComPreco.map(cod => (
                      <option key={cod} value={cod}>{cod}</option>
                    ))
                  )}
                </select>
                <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setI2Conceito('valorUnitario')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                      i2Conceito === 'valorUnitario' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                    }`}
                  >
                    Preço Unitário
                  </button>
                  <button
                    type="button"
                    onClick={() => setI2Conceito('custoTotal')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                      i2Conceito === 'custoTotal' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                    }`}
                  >
                    Custo Total
                  </button>
                </div>
                <span
                  className={`text-[11px] font-bold px-2.5 py-1 rounded-xl border ${
                    serieI2.altaRecorrente
                      ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                      : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                  }`}
                >
                  {serieI2.altaRecorrente
                    ? `PAR-24 • Alta recorrente (${serieI2.altasSeguidas} seguidas)`
                    : `Sem alta recorrente (${serieI2.variacaoUltimaPct >= 0 ? '+' : ''}${serieI2.variacaoUltimaPct}%)`}
                </span>
              </div>
            </div>

            {serieI2.pontos.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-400">
                Conclua recebimentos em C10 para visualizar o gráfico de evolução de preços (I2).
              </div>
            ) : (
              <div className="h-60 w-full pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={serieI2.pontos} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="dataLabel" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#334155',
                        borderRadius: '12px',
                        color: '#f8fafc',
                        fontSize: 12
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey={i2Conceito}
                      stroke="#f59e0b"
                      strokeWidth={2}
                      dot={{ r: 4, fill: '#f59e0b' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">Histórico Estruturado de Preços (C10)</h3>
            {historicoPrecos.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-400">
                Nenhum preço gravado ainda. Conclua uma conferência em C10 para alimentar a base de preços.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
                      <th className="py-2 pr-2">Item</th>
                      <th className="py-2 px-2">Fornecedor</th>
                      <th className="py-2 px-2">Unitário</th>
                      <th className="py-2 px-2">Total</th>
                      <th className="py-2 pl-2">PC / Data</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {historicoPrecos.map(p => (
                      <tr key={p.id}>
                        <td className="py-2 pr-2">
                          <span className="font-mono font-bold text-amber-300">{p.codigoMaterial}</span>
                          <span className="text-slate-300 ml-1">({p.unidadeBase || 'UN'})</span>
                        </td>
                        <td className="py-2 px-2 text-slate-200">{p.fornecedorNome}</td>
                        <td className="py-2 px-2 font-semibold text-emerald-300 tabular-nums">R$ {Number(p.valorUnitario || 0).toFixed(2)}</td>
                        <td className="py-2 px-2 text-slate-300 tabular-nums">R$ {Number(p.custoTotal || p.valorUnitario || 0).toFixed(2)}</td>
                        <td className="py-2 pl-2 text-slate-400 tabular-nums">
                          {p.pcNumero || p.documentoRef} • {new Date(p.registradoEm).toLocaleDateString('pt-BR')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">Consumo por Item e Centro de Custo (A4)</h3>
            {consumoPorDept.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-400">
                Nenhuma saída de material registrada ainda em A4.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
                      <th className="py-2 pr-2">Material</th>
                      <th className="py-2 px-2">Setor / CC</th>
                      <th className="py-2 px-2">Qtd Total</th>
                      <th className="py-2 pl-2">Custo Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {consumoPorDept.map((c, idx) => (
                      <tr key={`${c.codigoMaterial}-${c.centroCusto}-${idx}`}>
                        <td className="py-2 pr-2 font-mono font-bold text-amber-300">{c.codigoMaterial}</td>
                        <td className="py-2 px-2 text-slate-200">{c.departamento} ({c.centroCusto})</td>
                        <td className="py-2 px-2 text-slate-300 tabular-nums">{c.quantidadeTotal}</td>
                        <td className="py-2 pl-2 font-semibold text-emerald-300 tabular-nums">R$ {c.custoTotal.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          </div>
        </div>
      )}

      {/* E9 — Relatórios Operacionais Fiscal e Financeiro */}
      {subTab === 'e9_relatorios' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
              <div className="text-[11px] text-slate-400">Notas Recebidas (Fiscal)</div>
              <div className="text-xl font-bold text-white mt-1 tabular-nums">{fiscalRows.length}</div>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
              <div className="text-[11px] text-slate-400">Títulos Previstos (Financeiro)</div>
              <div className="text-xl font-bold text-emerald-300 mt-1 tabular-nums">{financeiroRows.length}</div>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
              <div className="text-[11px] text-slate-400">Compras Urgentes (PAR-27)</div>
              <div className="text-xl font-bold text-amber-300 mt-1 tabular-nums">{pctUrgentes}% ({totalUrgentes}/{totalRqs})</div>
              <div className="text-[10px] text-slate-500 mt-0.5">{par27}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
              <h3 className="text-sm font-bold text-white">Relatório Fiscal (Notas Recebidas)</h3>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="e9-data-inicio" className="block text-[11px] text-slate-400 mb-1">Data Início</label>
                  <input
                    id="e9-data-inicio"
                    name="dataInicio"
                    type="date"
                    value={dataInicio}
                    onChange={e => setDataInicio(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                  />
                </div>
                <div>
                  <label htmlFor="e9-data-fim" className="block text-[11px] text-slate-400 mb-1">Data Fim</label>
                  <input
                    id="e9-data-fim"
                    name="dataFim"
                    type="date"
                    value={dataFim}
                    onChange={e => setDataFim(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => exportSheet(fiscalRows, 'relatorio_fiscal_compras', 'xlsx')}
                  className="h-9 px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Exportar Fiscal (Excel)</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportSheet(fiscalRows, 'relatorio_fiscal_compras', 'csv')}
                  className="h-9 px-3.5 rounded-xl border border-slate-700 hover:border-amber-500/50 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Exportar Fiscal (CSV)</span>
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
              <h3 className="text-sm font-bold text-white">Relatório Financeiro (Previsão por Condição)</h3>
              <p className="text-xs text-slate-400">
                Calcula o vencimento previsto a partir da data de recebimento e condição de pagamento da cotação vencedora.
              </p>
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => exportSheet(financeiroRows, 'relatorio_financeiro_compras', 'xlsx')}
                  className="h-9 px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Exportar Financeiro (Excel)</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportSheet(financeiroRows, 'relatorio_financeiro_compras', 'csv')}
                  className="h-9 px-3.5 rounded-xl border border-slate-700 hover:border-emerald-500/50 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Exportar Financeiro (CSV)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* E10 — Importador Único do Trello */}
      {subTab === 'e10_trello' && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white">E10 • Importador Único do Trello (JSON ou CSV)</h3>
              <p className="text-xs text-slate-400">
                Cole o JSON exportado do Trello ou CSV (numero_rq,titulo,setor,status,etiquetas) para pré-visualizar e evitar duplicidades.
              </p>
            </div>
            <label className="h-9 px-3 rounded-xl border border-slate-700 hover:border-amber-500/50 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-amber-400" />
              <span>Carregar JSON / CSV</span>
              <input type="file" accept=".json,.csv,.txt" className="hidden" onChange={e => handleTrelloFile(e.target.files?.[0])} />
            </label>
          </div>

          <textarea
            rows={5}
            value={trelloRaw}
            onChange={e => setTrelloRaw(e.target.value)}
            placeholder={'Exemplo CSV:\nTR-101,Compra de papel A4,Administrativo,EMC,Papelaria\nTR-102,Botina EPI,Armazém,AOR,Urgente'}
            className="w-full p-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-slate-100 font-mono"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleParseTrello}
              className="h-9 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
            >
              Pré-visualizar Importação
            </button>
            {trelloPreview.some(i => !i.duplicado) && (
              <button
                type="button"
                onClick={async () => {
                  await onImportarTrello(trelloPreview);
                  setTrelloPreview([]);
                  setTrelloRaw('');
                }}
                className="h-9 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
              >
                Confirmar Importação ({trelloPreview.filter(i => !i.duplicado).length} novo(s))
              </button>
            )}
          </div>

          {trelloErro && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{trelloErro}</span>
            </div>
          )}

          {trelloPreview.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950 text-[11px] uppercase text-slate-400">
                  <tr>
                    <th className="py-2 px-3">Ref. Trello</th>
                    <th className="py-2 px-3">Título</th>
                    <th className="py-2 px-3">Setor</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3">Duplicidade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {trelloPreview.map((item, idx) => (
                    <tr key={`${item.codigoExterno}-${idx}`}>
                      <td className="py-2 px-3 font-mono font-bold text-amber-300">{item.codigoExterno}</td>
                      <td className="py-2 px-3 text-white">{item.titulo}</td>
                      <td className="py-2 px-3 text-slate-300">{item.setor}</td>
                      <td className="py-2 px-3 font-semibold text-sky-300">{item.statusMapeado}</td>
                      <td className="py-2 px-3">
                        {item.duplicado ? (
                          <span className="text-rose-300 font-bold">Duplicado (ignorado)</span>
                        ) : (
                          <span className="text-emerald-300 inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Novo
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
