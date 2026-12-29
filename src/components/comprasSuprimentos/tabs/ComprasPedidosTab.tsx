import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  Kanban,
  List,
  Mail,
  Pencil,
  Printer,
  ShoppingBag,
  Truck,
  X
} from 'lucide-react';
import type {
  ComprasLocalMvpState,
  CotacaoCompra,
  PedidoCompra,
  StatusDocumentoCompras
} from '../../../types/comprasWorkflow';
import { normalizeComprasStatus } from '../../../types/comprasWorkflow';
import {
  buildPedidoCompraEmail,
  isPedidoAtrasado,
  validarEdicaoPcParaBaixo
} from '../../../services/comprasWorkflowService';

interface ComprasPedidosTabProps {
  mvpState: ComprasLocalMvpState;
  onEmitirPc: (cot: CotacaoCompra, dataPrevistaEntrega: string, observacoes: string) => void;
  onEditarPcParaBaixo: (pcId: string, novoValorTotal: number, observacoes: string) => void;
  onAlterarStatusPc: (pcId: string, status: StatusDocumentoCompras) => void;
  onOpenRecebimento?: (pcId: string) => void;
}

export const ComprasPedidosTab: React.FC<ComprasPedidosTabProps> = ({
  mvpState,
  onEmitirPc,
  onEditarPcParaBaixo,
  onAlterarStatusPc,
  onOpenRecebimento
}) => {
  const [modoVisao, setModoVisao] = useState<'lista' | 'kanban'>('lista');
  const [dataPrevista, setDataPrevista] = useState('');
  const [obsEmissao, setObsEmissao] = useState('');

  // Edição apenas para baixo
  const [editingPc, setEditingPc] = useState<PedidoCompra | null>(null);
  const [editValor, setEditValor] = useState('');
  const [editObs, setEditObs] = useState('');
  const [erroEdit, setErroEdit] = useState<string | null>(null);

  // Popup de e-mail Outlook Web (clique humano)
  const [emailPc, setEmailPc] = useState<PedidoCompra | null>(null);
  const [webmailEnv, setWebmailEnv] = useState<'office' | 'live'>('office');
  const [copiado, setCopiado] = useState(false);

  const cotsProntasParaPc = useMemo(() => {
    const jaEmitidas = new Set(mvpState.pedidos.map(p => p.cotId));
    return mvpState.cotacoes.filter(c => {
      const st = normalizeComprasStatus(c.status);
      return (st === 'PED' || c.status === 'APROVADA') && !jaEmitidas.has(c.id);
    });
  }, [mvpState.cotacoes, mvpState.pedidos]);

  const emailPreview = useMemo(
    () => (emailPc ? buildPedidoCompraEmail(emailPc, webmailEnv) : null),
    [emailPc, webmailEnv]
  );

  const handlePrintPdf = (pc: PedidoCompra) => {
    const w = window.open('', '_blank', 'width=840,height=700');
    if (!w) return;
    const valorFmt = Number(pc.valorTotal || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    w.document.write(`
      <html><head><title>Pedido de Compra ${pc.numero}</title>
      <style>body{font-family:Arial,sans-serif;padding:28px;color:#0f172a}h1{font-size:20px;margin-bottom:4px}.meta{color:#475569;font-size:13px;margin-bottom:16px}.box{border:1px solid #cbd5e1;border-radius:8px;padding:14px;margin-bottom:12px}</style>
      </head><body>
      <h1>Caprinexus — Pedido de Compra ${pc.numero}</h1>
      <div class="meta">Fornecedor: <strong>${pc.fornecedorNome}</strong> | Referência: ${pc.cotNumero || pc.cotId} | Status: ${pc.status}</div>
      <div class="box"><p><strong>Valor Total:</strong> ${valorFmt}</p><p><strong>Previsão de Entrega:</strong> ${pc.dataPrevistaEntrega || 'A definir'}</p><p><strong>Observações:</strong> ${pc.observacoes || '-'}</p></div>
      <script>window.onload=function(){window.print();}</script>
      </body></html>
    `);
    w.document.close();
  };

  const handleSaveDownward = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPc) return;
    const novoVal = Number(editValor);
    const check = validarEdicaoPcParaBaixo(editingPc, novoVal, editingPc.itens);
    if (!check.valido) {
      setErroEdit(check.motivoBloqueio || 'Edição permitida apenas para baixo.');
      return;
    }
    setErroEdit(null);
    onEditarPcParaBaixo(editingPc.id, novoVal, editObs);
    setEditingPc(null);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-amber-400" />
            <span>C8–C9 • Pedido de Compra e Acompanhamento</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Emissão de PC numerado, edição restrita para baixo, impressão PDF, atalho Outlook Web e acompanhamento em Lista ou Kanban.
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
          <button
            type="button"
            onClick={() => setModoVisao('lista')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
              modoVisao === 'lista' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>Lista</span>
          </button>
          <button
            type="button"
            onClick={() => setModoVisao('kanban')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
              modoVisao === 'kanban' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
            }`}
          >
            <Kanban className="w-3.5 h-3.5" />
            <span>Kanban</span>
          </button>
        </div>
      </div>

      {cotsProntasParaPc.length > 0 && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/20 p-4 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
            Cotações Aprovadas Prontas para Emitir PC ({cotsProntasParaPc.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {cotsProntasParaPc.map(cot => (
              <div key={cot.id} className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-bold text-amber-300">{cot.numero}</span>
                  <span className="font-bold text-emerald-300">
                    {cot.valorTotalCotado.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                  </span>
                </div>
                <p className="text-xs text-slate-300">{cot.fornecedorVencedorNome} • {cot.rqNumero}</p>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="date"
                    value={dataPrevista}
                    onChange={e => setDataPrevista(e.target.value)}
                    className="h-8 px-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                  />
                  <input
                    type="text"
                    value={obsEmissao}
                    onChange={e => setObsEmissao(e.target.value)}
                    placeholder="Observações do PC"
                    className="flex-1 h-8 px-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => onEmitirPc(cot, dataPrevista, obsEmissao)}
                    className="h-8 px-3 rounded-lg text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer"
                  >
                    Emitir PC
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {mvpState.pedidos.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center text-xs text-slate-400">
          Nenhum Pedido de Compra emitido até o momento.
        </div>
      ) : modoVisao === 'lista' ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-slate-400 border-b border-slate-800">
                <th className="py-2 pr-3">PC</th>
                <th className="py-2 pr-3">Fornecedor</th>
                <th className="py-2 pr-3">Valor Total</th>
                <th className="py-2 pr-3">Entrega Prevista</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {mvpState.pedidos.map(pc => {
                const atrasado = isPedidoAtrasado(pc);
                return (
                  <tr key={pc.id}>
                    <td className="py-2.5 pr-3 font-mono font-bold text-amber-300">{pc.numero}</td>
                    <td className="py-2.5 pr-3 text-white">{pc.fornecedorNome}</td>
                    <td className="py-2.5 pr-3 font-semibold text-emerald-300">
                      {Number(pc.valorTotal || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className={atrasado ? 'text-rose-400 font-bold inline-flex items-center gap-1' : 'text-slate-300'}>
                        {atrasado && <AlertTriangle className="w-3.5 h-3.5" />}
                        {pc.dataPrevistaEntrega ? pc.dataPrevistaEntrega.slice(0, 10).split('-').reverse().join('/') : 'A definir'}
                        {atrasado && ' (ATRASADO)'}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3">
                      <select
                        value={pc.status}
                        onChange={e => onAlterarStatusPc(pc.id, e.target.value as StatusDocumentoCompras)}
                        className="h-7 px-2 rounded-lg bg-slate-950 border border-slate-700 text-[11px] text-white"
                      >
                        <option value="PED">PED • Emitido</option>
                        <option value="AEN">AEN • Aguardando Entrega</option>
                        <option value="EPA">EPA • Entrega Parcial</option>
                        <option value="PRG">PRG • Pendente Regularização</option>
                        <option value="REC">REC • Recebido</option>
                        <option value="CON">CON • Concluído</option>
                      </select>
                    </td>
                    <td className="py-2.5">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPc(pc);
                            setEditValor(String(pc.valorTotal));
                            setEditObs(pc.observacoes || '');
                            setErroEdit(null);
                          }}
                          title="Editar para baixo"
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePrintPdf(pc)}
                          title="Exportar ou imprimir PDF"
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEmailPc(pc);
                            setCopiado(false);
                          }}
                          title="Notificar fornecedor por e-mail"
                          className="p-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 cursor-pointer"
                        >
                          <Mail className="w-3.5 h-3.5" />
                        </button>
                        {onOpenRecebimento && (
                          <button
                            type="button"
                            onClick={() => onOpenRecebimento(pc.id)}
                            title="Abrir Recebimento e Aceite (C10–C11)"
                            className="px-2 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Truck className="w-3.5 h-3.5" />
                            <span>Receber</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          {(['PED', 'AEN', 'EPA', 'CON'] as const).map(col => {
            const cards = mvpState.pedidos.filter(p => normalizeComprasStatus(p.status) === col);
            return (
              <div key={col} className="rounded-2xl border border-slate-800 bg-slate-900/60 p-3 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-300">
                  <span>{col}</span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-800">{cards.length}</span>
                </div>
                {cards.map(pc => {
                  const atrasado = isPedidoAtrasado(pc);
                  return (
                    <div
                      key={pc.id}
                      className={`p-3 rounded-xl border space-y-1.5 ${
                        atrasado ? 'border-rose-500/50 bg-rose-950/20' : 'border-slate-800 bg-slate-950/70'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-bold text-amber-300">{pc.numero}</span>
                        {atrasado && <span className="text-[10px] font-bold text-rose-400">ATRASADO</span>}
                      </div>
                      <p className="text-xs text-white truncate">{pc.fornecedorNome}</p>
                      <p className="text-xs font-semibold text-emerald-300">
                        {Number(pc.valorTotal || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                      </p>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}

      {editingPc && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form onSubmit={handleSaveDownward} className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Editar {editingPc.numero} (Apenas para baixo)</h3>
              <button type="button" onClick={() => setEditingPc(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Novo Valor Total (máximo {editingPc.valorTotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })})
              </label>
              <input
                type="number"
                step="0.01"
                value={editValor}
                onChange={e => setEditValor(e.target.value)}
                className="w-full h-9 px-3 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Observações</label>
              <input
                type="text"
                value={editObs}
                onChange={e => setEditObs(e.target.value)}
                className="w-full h-9 px-3 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>
            {erroEdit && <p className="text-xs text-rose-400">{erroEdit}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingPc(null)} className="h-9 px-3 rounded-xl text-xs text-slate-300 bg-slate-800 cursor-pointer">
                Cancelar
              </button>
              <button type="submit" className="h-9 px-4 rounded-xl text-xs font-bold bg-amber-500 text-slate-950 cursor-pointer">
                Salvar Ajuste
              </button>
            </div>
          </form>
        </div>
      )}

      {emailPc && emailPreview && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Enviar Pedido {emailPc.numero} por E-mail</h3>
              <button type="button" onClick={() => setEmailPc(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-400">Ambiente webmail:</span>
              <select
                value={webmailEnv}
                onChange={e => setWebmailEnv(e.target.value as 'office' | 'live')}
                className="h-8 px-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
              >
                <option value="office">Outlook Corporativo (outlook.office.com)</option>
                <option value="live">Outlook Pessoal (outlook.live.com)</option>
              </select>
            </div>
            <pre className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-300 whitespace-pre-wrap max-h-56 overflow-y-auto">
              {emailPreview.copyText}
            </pre>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <a href={emailPreview.mailtoHref} className="text-xs text-slate-400 hover:text-slate-200 underline">
                App padrão (mailto:)
              </a>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(emailPreview.copyText);
                    setCopiado(true);
                  }}
                  className="h-9 px-3 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white flex items-center gap-1.5 cursor-pointer"
                >
                  {copiado ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiado ? 'Copiado!' : 'Copiar mensagem'}</span>
                </button>
                <a
                  href={emailPreview.outlookWebUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-9 px-4 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center gap-1.5"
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
  );
};
