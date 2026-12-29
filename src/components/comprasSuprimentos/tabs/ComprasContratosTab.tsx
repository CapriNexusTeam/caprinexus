import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  FileText,
  Plus,
  Receipt
} from 'lucide-react';
import type { ComprasLocalMvpState, ContratoRecorrente } from '../../../types/comprasWorkflow';
import type {
  SuprimentoDepartamentoCC,
  SuprimentoFornecedor,
  SuprimentoParametro
} from '../../../services/comprasBaseService';
import { avaliarAlertaContratoPar22 } from '../../../services/comprasWorkflowService';

interface ComprasContratosTabProps {
  mvpState: ComprasLocalMvpState;
  fornecedores: SuprimentoFornecedor[];
  departamentos: SuprimentoDepartamentoCC[];
  parametros: SuprimentoParametro[];
  onCriarContrato: (input: {
    fornecedorNome: string;
    objeto: string;
    valorMensal: number;
    dataInicio: string;
    dataFim: string;
    indiceReajuste: string;
    responsavel: string;
    departamento: string;
    centroCusto: string;
  }) => Promise<void> | void;
  onRegistrarConferenciaMensal: (input: {
    contratoId: string;
    competencia: string;
    nfNumero: string;
    valorNf: number;
    observacao?: string;
  }) => Promise<void> | void;
}

export const ComprasContratosTab: React.FC<ComprasContratosTabProps> = ({
  mvpState,
  fornecedores,
  departamentos,
  parametros,
  onCriarContrato,
  onRegistrarConferenciaMensal
}) => {
  const [fornecedorNome, setFornecedorNome] = useState('');
  const [objeto, setObjeto] = useState('');
  const [valorMensal, setValorMensal] = useState('');
  const [dataInicio, setDataInicio] = useState(() => new Date().toISOString().slice(0, 10));
  const [dataFim, setDataFim] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 45);
    return d.toISOString().slice(0, 10);
  });
  const [indiceReajuste, setIndiceReajuste] = useState('IPCA');
  const [responsavel, setResponsavel] = useState('');
  const [deptId, setDeptId] = useState(departamentos[0]?.id || '');
  const [erroForm, setErroForm] = useState<string | null>(null);

  // Conferência mensal NF vs contratado
  const [checkingContrato, setCheckingContrato] = useState<ContratoRecorrente | null>(null);
  const [competencia, setCompetencia] = useState(() => new Date().toISOString().slice(0, 7));
  const [nfNumero, setNfNumero] = useState('');
  const [valorNf, setValorNf] = useState('');
  const [obsCheck, setObsCheck] = useState('');

  const contratos = mvpState.contratos || [];

  const contratosComAlerta = useMemo(() => {
    return contratos.map(c => ({
      contrato: c,
      alerta: avaliarAlertaContratoPar22(c.dataFim, parametros)
    }));
  }, [contratos, parametros]);

  const totalAlertas = useMemo(
    () => contratosComAlerta.filter(x => x.alerta.nivel !== 'VIGENTE').length,
    [contratosComAlerta]
  );

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fornecedorNome.trim() || !objeto.trim()) {
      setErroForm('Informe o fornecedor e o objeto do contrato.');
      return;
    }
    const valor = Number(valorMensal);
    if (!Number.isFinite(valor) || valor <= 0) {
      setErroForm('Informe o valor mensal maior que zero.');
      return;
    }
    if (!responsavel.trim()) {
      setErroForm('Informe o responsável pelo acompanhamento do contrato.');
      return;
    }
    setErroForm(null);
    const dept = departamentos.find(d => d.id === deptId) || departamentos[0];
    await onCriarContrato({
      fornecedorNome: fornecedorNome.trim(),
      objeto: objeto.trim(),
      valorMensal: valor,
      dataInicio,
      dataFim,
      indiceReajuste: indiceReajuste.trim() || 'IPCA',
      responsavel: responsavel.trim(),
      departamento: dept?.departamento || 'Administrativo',
      centroCusto: dept?.codigo_cc || dept?.centro_custo || 'CC-101'
    });
    setFornecedorNome('');
    setObjeto('');
    setValorMensal('');
  };

  const handleCheckSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkingContrato || !nfNumero.trim()) return;
    await onRegistrarConferenciaMensal({
      contratoId: checkingContrato.id,
      competencia,
      nfNumero: nfNumero.trim(),
      valorNf: Number(valorNf || checkingContrato.valorMensal),
      observacao: obsCheck.trim() || undefined
    });
    setCheckingContrato(null);
    setNfNumero('');
    setObsCheck('');
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <FileText className="w-4 h-4 text-amber-400" />
            <span>C12 • Contratos Recorrentes e Vigência</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Controle de contratos recorrentes, alertas de vencimento em 60 e 30 dias (PAR-22) e conferência mensal de NF versus valor contratado.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`text-xs font-bold px-3 py-1.5 rounded-xl border ${
              totalAlertas > 0
                ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
            }`}
          >
            {totalAlertas > 0 ? `${totalAlertas} alerta(s) PAR-22 ativo(s)` : 'Sem vencimentos próximos'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Cadastro de Contrato */}
        <form
          onSubmit={handleCreateSubmit}
          className="xl:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3.5"
        >
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Plus className="w-4 h-4 text-amber-400" />
            <span>Novo Contrato Recorrente</span>
          </h3>

          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">Fornecedor *</label>
            <input
              type="text"
              list="c12-fornecedores-list"
              value={fornecedorNome}
              onChange={e => setFornecedorNome(e.target.value)}
              placeholder="Nome ou razão social do fornecedor"
              className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-white"
            />
            <datalist id="c12-fornecedores-list">
              {fornecedores.map(f => (
                <option key={f.id} value={f.nome_fantasia || f.razao_social} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">Objeto do Contrato *</label>
            <input
              type="text"
              value={objeto}
              onChange={e => setObjeto(e.target.value)}
              placeholder="Ex.: Manutenção preventiva de empilhadeiras"
              className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">Valor Mensal (R$) *</label>
              <input
                type="number"
                step="0.01"
                value={valorMensal}
                onChange={e => setValorMensal(e.target.value)}
                placeholder="0,00"
                className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">Reajuste</label>
              <input
                type="text"
                value={indiceReajuste}
                onChange={e => setIndiceReajuste(e.target.value)}
                placeholder="IPCA / IGP-M"
                className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">Início Vigência *</label>
              <input
                type="date"
                value={dataInicio}
                onChange={e => setDataInicio(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">Fim Vigência *</label>
              <input
                type="date"
                value={dataFim}
                onChange={e => setDataFim(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">Responsável *</label>
              <input
                type="text"
                value={responsavel}
                onChange={e => setResponsavel(e.target.value)}
                placeholder="Nome do gestor"
                className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">Centro de Custo *</label>
              <select
                value={deptId}
                onChange={e => setDeptId(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-white"
              >
                {departamentos.map(d => (
                  <option key={d.id} value={d.id}>{d.departamento} ({d.codigo_cc})</option>
                ))}
              </select>
            </div>
          </div>

          {erroForm && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{erroForm}</span>
            </div>
          )}

          <button
            type="submit"
            className="w-full h-10 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
          >
            Cadastrar Contrato (C12)
          </button>
        </form>

        {/* Lista de Contratos e Conferência Mensal */}
        <div className="xl:col-span-7 space-y-4">
          {checkingContrato && (
            <form
              onSubmit={handleCheckSubmit}
              className="rounded-2xl border border-amber-500/40 bg-slate-900/80 p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-amber-400" />
                  <span>Conferência Mensal — {checkingContrato.numero}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setCheckingContrato(null)}
                  className="text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Fechar
                </button>
              </div>
              <p className="text-xs text-slate-400">
                Valor contratado: <strong>R$ {checkingContrato.valorMensal.toFixed(2)}</strong> • Comparado com tolerância PAR-16.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">Competência *</label>
                  <input
                    type="month"
                    value={competencia}
                    onChange={e => setCompetencia(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">Número NF *</label>
                  <input
                    type="text"
                    value={nfNumero}
                    onChange={e => setNfNumero(e.target.value)}
                    placeholder="Ex.: 9876"
                    className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">Valor NF (R$) *</label>
                  <input
                    type="number"
                    step="0.01"
                    value={valorNf}
                    onChange={e => setValorNf(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950 text-xs text-white"
                  />
                </div>
              </div>

              <input
                type="text"
                value={obsCheck}
                onChange={e => setObsCheck(e.target.value)}
                placeholder="Observações da conferência mensal..."
                className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950 text-xs text-white"
              />

              <div className="flex justify-end gap-2">
                <button
                  type="submit"
                  className="h-9 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  Salvar Conferência Mensal
                </button>
              </div>
            </form>
          )}

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-amber-400" />
              <span>Contratos Cadastrados ({contratos.length})</span>
            </h3>

            {contratos.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center text-xs text-slate-400">
                Nenhum contrato recorrente cadastrado ainda.
              </div>
            ) : (
              <div className="space-y-3">
                {contratosComAlerta.map(({ contrato, alerta }) => (
                  <div key={contrato.id} className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-amber-300 font-mono">{contrato.numero}</span>
                          <span className="text-xs font-semibold text-white">{contrato.fornecedorNome}</span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                              alerta.nivel === 'VENCIDO' || alerta.nivel === 'CRITICO_30'
                                ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                                : alerta.nivel === 'ALERTA_60'
                                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                                  : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            }`}
                          >
                            {alerta.nivel === 'VENCIDO'
                              ? `VENCIDO há ${Math.abs(alerta.diasRestantes)} dia(s)`
                              : alerta.nivel === 'CRITICO_30'
                                ? `Alerta ${alerta.marco30}d • Vence em ${alerta.diasRestantes}d`
                                : alerta.nivel === 'ALERTA_60'
                                  ? `Alerta ${alerta.marco60}d • Vence em ${alerta.diasRestantes}d`
                                  : `Vigente (${alerta.diasRestantes}d)`}
                          </span>
                        </div>
                        <div className="text-xs text-slate-300 mt-1">{contrato.objeto}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Mensal: <strong>R$ {contrato.valorMensal.toFixed(2)}</strong> • Reajuste: {contrato.indiceReajuste} •{' '}
                          Vigência: {contrato.dataInicio.split('-').reverse().join('/')} até{' '}
                          {contrato.dataFim.split('-').reverse().join('/')} • Resp.: {contrato.responsavel} ({contrato.centroCusto})
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setCheckingContrato(contrato);
                          setValorNf(String(contrato.valorMensal));
                        }}
                        className="h-8 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold cursor-pointer"
                      >
                        Conferir NF do Mês
                      </button>
                    </div>

                    {contrato.conferenciasMensais?.length > 0 && (
                      <div className="pt-2 border-t border-slate-800/80 space-y-1">
                        {contrato.conferenciasMensais.slice(0, 3).map(ch => (
                          <div key={ch.id} className="text-[11px] flex items-center justify-between gap-2 text-slate-300">
                            <span className="flex items-center gap-1.5">
                              {ch.dentroTolerancia ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                              ) : (
                                <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                              )}
                              <span>
                                <strong>{ch.competencia}</strong> • NF {ch.nfNumero} • R$ {ch.valorNf.toFixed(2)}{' '}
                                ({ch.dentroTolerancia ? 'Conforme contrato' : 'Divergente PAR-16'})
                              </span>
                            </span>
                            <span className="text-slate-500">{ch.conferidoPor}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
