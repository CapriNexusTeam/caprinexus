// src/components/almoxarifado/components/AlmoxarifadoEstornoParcialModal.tsx - Modal de Estorno / Devolução Parcial de Saídas
import React, { useState, useEffect, useMemo } from 'react';
import { 
  X, 
  RotateCcw, 
  Package, 
  Wrench, 
  AlertCircle, 
  ArrowRight, 
  CheckCircle2,
  Building,
  Calendar,
  User,
  Layers
} from 'lucide-react';
import { AlmoxarifadoMovimentacao, AlmoxarifadoItem } from '../../../types/almoxarifadoTypes';
import { almoxarifadoService } from '../../../services/almoxarifadoService';
import { useNotify } from '../../../context/NotificationContext';

interface AlmoxarifadoEstornoParcialModalProps {
  isOpen: boolean;
  onClose: () => void;
  movimentacao: AlmoxarifadoMovimentacao | null;
  movimentacoes?: AlmoxarifadoMovimentacao[];
  item?: AlmoxarifadoItem | null;
  usuarioLogado: string;
  onSuccess?: () => void;
}

export const AlmoxarifadoEstornoParcialModal: React.FC<AlmoxarifadoEstornoParcialModalProps> = ({
  isOpen,
  onClose,
  movimentacao,
  movimentacoes,
  item,
  usuarioLogado,
  onSuccess
}) => {
  const { notify } = useNotify();

  const [quantidade, setQuantidade] = useState<number | ''>('');
  const [motivo, setMotivo] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reconciliação autoritativa do saldo estornável (inclui devoluções novas e estornos anteriores por cancelamento/remoção)
  const infoSaldo = useMemo(() => {
    if (!movimentacao) {
      return {
        quantidadeOriginal: 0,
        quantidadeEstornada: 0,
        saldoEstornavel: 0,
        isEstornadoTotal: true,
        estornosVinculados: []
      };
    }
    return almoxarifadoService.calcularSaldoEstornavelSaida(movimentacao, movimentacoes);
  }, [movimentacao, movimentacoes]);

  const qtdOriginal = infoSaldo.quantidadeOriginal;
  const jaEstornado = infoSaldo.quantidadeEstornada;
  const saldoEstornavel = infoSaldo.saldoEstornavel;
  const isDevolvidoTotal = infoSaldo.isEstornadoTotal;

  const custoUnitario = Number(movimentacao?.custoUnitario || item?.custoMedio || 0);
  const estoqueAtual = Number(item?.estoqueAtual || 0);

  // Reset do formulário ao abrir
  useEffect(() => {
    if (isOpen && movimentacao) {
      setQuantidade('');
      setMotivo('');
      setIsSubmitting(false);
    }
  }, [isOpen, movimentacao]);

  if (!isOpen || !movimentacao) return null;

  const qtdNum = Number(quantidade) || 0;
  const isQtdValida = !isDevolvidoTotal && qtdNum > 0 && qtdNum <= saldoEstornavel;
  const valorEstornoTotal = qtdNum * custoUnitario;
  const novoEstoqueProjetado = estoqueAtual + (isQtdValida ? qtdNum : 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || isDevolvidoTotal) return;

    if (!isQtdValida) {
      notify.warning({
        title: 'Quantidade Inválida',
        message: `Informe uma quantidade entre 1 e ${saldoEstornavel} ${item?.unidade || 'un'}.`
      });
      return;
    }

    if (!motivo.trim()) {
      notify.warning({
        title: 'Motivo Obrigatório',
        message: 'Por favor, informe a justificativa para a devolução do material.'
      });
      return;
    }

    setIsSubmitting(true);
    try {
      await almoxarifadoService.estornarParcialmenteSaida({
        movimentacaoId: movimentacao.id,
        quantidade: qtdNum,
        motivo: motivo.trim(),
        usuario: usuarioLogado || 'Operador',
      });

      notify.success({
        title: 'Devolução Concluída',
        message: `Devolução de ${qtdNum} ${item?.unidade || 'un'} registrada com sucesso!`
      });

      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      console.error('[AlmoxarifadoEstornoParcialModal] Erro ao estornar:', err);
      notify.error({
        title: 'Erro no Estorno',
        message: err?.message || 'Falha ao processar estorno parcial.'
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in"
      onClick={() => !isSubmitting && onClose()}
    >
      <div 
        className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-lg w-full shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Topo do Modal */}
        <div className="px-5 py-4 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/10 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/20">
              <RotateCcw size={20} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Devolução Parcial de Material
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Estorno ao estoque físico com rastreabilidade da saída
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer disabled:opacity-50"
            title="Fechar"
          >
            <X size={18} />
          </button>
        </div>

        {/* Corpo do Modal */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Card Resumo da Saída Original */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 space-y-2 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="font-mono text-[11px] font-bold text-slate-500 dark:text-slate-400 block">
                  {movimentacao.codigoItem || movimentacao.codigo || 'PEÇA'}
                </span>
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  {movimentacao.descricaoItem || movimentacao.descricao || 'Item do Almoxarifado'}
                </span>
              </div>
              <span className="px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400 font-bold text-[10px] uppercase shrink-0 border border-rose-500/20">
                Saída Original
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 border-t border-slate-200/60 dark:border-slate-700/40 text-[11px]">
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Qtd. Baixada:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{qtdOriginal} {item?.unidade || 'un'}</span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Já Devolvido:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{jaEstornado} {item?.unidade || 'un'}</span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Saldo Estornável:</span>
                <span className="font-bold text-amber-600 dark:text-amber-400">{saldoEstornavel} {item?.unidade || 'un'}</span>
              </div>
            </div>

            {/* Vínculo de O.S e Equipamento */}
            {movimentacao.numeroOs && (
              <div className="pt-1.5 border-t border-slate-200/60 dark:border-slate-700/40 flex items-center justify-between text-[11px]">
                <div className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400 font-medium truncate">
                  <Wrench size={13} className="shrink-0" />
                  <span className="truncate">O.S #{movimentacao.numeroOs} {movimentacao.equipamento ? `— ${movimentacao.equipamento}` : ''}</span>
                </div>
                {movimentacao.ativoTag && (
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold shrink-0">
                    {movimentacao.ativoTag}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Alerta de Saída Já Devolvida / Estornada Integralmente */}
          {isDevolvidoTotal && (
            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200 space-y-1.5 text-xs animate-fade-in">
              <div className="flex items-center gap-2 font-bold text-amber-700 dark:text-amber-300">
                <AlertCircle size={16} className="shrink-0" />
                <span>Saída já integralmente estornada ao estoque</span>
              </div>
              <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                Esta movimentação não possui saldo estornável disponível (saldo: 0 {item?.unidade || 'un'}). 
                {infoSaldo.motivoEstornoHistorico 
                  ? ` O estorno foi realizado anteriormente (${infoSaldo.motivoEstornoHistorico}).` 
                  : ' O estorno foi realizado por cancelamento da O.S., remoção de peça ou devolução anterior.'}
              </p>
            </div>
          )}

          {/* Campo Quantidade a Devolver */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <span>Quantidade a Devolver:</span>
                <span className="text-rose-500">*</span>
              </label>
              <button
                type="button"
                disabled={isDevolvidoTotal}
                onClick={() => setQuantidade(saldoEstornavel)}
                className={`text-[11px] font-bold ${
                  isDevolvidoTotal
                    ? 'text-slate-400 cursor-not-allowed'
                    : 'text-amber-600 hover:text-amber-700 dark:text-amber-400 hover:underline cursor-pointer'
                }`}
              >
                Devolver Total ({saldoEstornavel} {item?.unidade || 'un'})
              </button>
            </div>
            <div className="relative">
              <input
                type="number"
                min="0.001"
                max={saldoEstornavel}
                step="any"
                required
                disabled={isDevolvidoTotal}
                value={isDevolvidoTotal ? 0 : quantidade}
                onChange={e => {
                  const val = e.target.value;
                  setQuantidade(val === '' ? '' : Number(val));
                }}
                placeholder={isDevolvidoTotal ? 'Saldo estornável esgotado (0 un)' : `Informe entre 1 e ${saldoEstornavel}`}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-semibold transition ${
                  isDevolvidoTotal
                    ? 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400 cursor-not-allowed'
                    : quantidade !== '' && !isQtdValida
                    ? 'border-rose-400 ring-2 ring-rose-400/20 text-rose-600 bg-white dark:bg-slate-900'
                    : 'border-slate-300 dark:border-slate-700 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 text-slate-900 dark:text-white bg-white dark:bg-slate-900'
                }`}
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                {item?.unidade || 'UN'}
              </span>
            </div>
            {!isDevolvidoTotal && quantidade !== '' && !isQtdValida && (
              <p className="text-[11px] text-rose-500 font-medium">
                {qtdNum <= 0
                  ? 'A quantidade deve ser maior que zero.'
                  : `A quantidade máxima passível de devolução é ${saldoEstornavel} ${item?.unidade || 'un'}.`}
              </p>
            )}
          </div>

          {/* Campo Motivo do Estorno */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <span>Motivo / Justificativa da Devolução:</span>
              <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={2}
              required
              disabled={isDevolvidoTotal}
              value={motivo}
              onChange={e => setMotivo(e.target.value)}
              placeholder={isDevolvidoTotal ? 'Devolução indisponível pois o saldo é zero.' : 'Ex: Sobra de material não aplicada na manutenção; Peça devolvida intacta ao estoque...'}
              className={`w-full px-3.5 py-2 rounded-xl border text-xs focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition resize-none ${
                isDevolvidoTotal
                  ? 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400 cursor-not-allowed'
                  : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white'
              }`}
            />
          </div>

          {/* Card de Impacto Projetado */}
          {isQtdValida && (
            <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 space-y-2 text-xs">
              <span className="font-bold text-amber-900 dark:text-amber-200 block text-[11px] uppercase tracking-wide">
                Resumo do Impacto da Devolução:
              </span>
              <div className="space-y-1.5 text-slate-700 dark:text-slate-300 text-[11px]">
                <div className="flex items-center justify-between">
                  <span>Estoque Físico da Peça:</span>
                  <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    {estoqueAtual} <ArrowRight size={11} /> {novoEstoqueProjetado} {item?.unidade || 'un'} (+{qtdNum})
                  </span>
                </div>
                {movimentacao.numeroOs && (
                  <div className="flex items-center justify-between">
                    <span>Abatimento de Custo na O.S #{movimentacao.numeroOs}:</span>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      - R$ {valorEstornoTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between pt-1 border-t border-amber-200/60 dark:border-amber-900/40">
                  <span className="text-slate-500 dark:text-slate-400">Novo Saldo Estornável da Saída:</span>
                  <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                    {saldoEstornavel - qtdNum} {item?.unidade || 'un'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Rodapé e Botões */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isDevolvidoTotal || !isQtdValida || !motivo.trim()}
              className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-500 transition shadow-sm flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Processando...</span>
                </>
              ) : isDevolvidoTotal ? (
                <>
                  <AlertCircle size={14} />
                  <span>Saldo Estornável Esgotado</span>
                </>
              ) : (
                <>
                  <RotateCcw size={14} />
                  <span>Confirmar Devolução</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
