import React, { useState } from 'react';
import { ShieldAlert, Trash2, RotateCcw, X, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { NcAc2Record } from '../../../types/ncAc2Types';
import { purgeFictitiousNcAc2TestBatch } from '../../../services/ncAc2Data';

interface NcAc2PrepararInicioOperacionalModalProps {
  isOpen: boolean;
  onClose: () => void;
  records: NcAc2Record[];
  onSuccess: (remainingRecords: NcAc2Record[], purgedCount: number) => void;
  currentUser?: {
    name?: string;
    email?: string;
    role?: string;
  };
}

export const NcAc2PrepararInicioOperacionalModal: React.FC<NcAc2PrepararInicioOperacionalModalProps> = ({
  isOpen,
  onClose,
  records,
  onSuccess,
  currentUser
}) => {
  const [confirmText, setConfirmText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  // Identificação transparente do lote fictício (017 a 034)
  const testBatch = records.filter(r => {
    if (r.isTestRecord || r.isSimulacao) return true;
    const num = r.numRegistro || '';
    const t = (r.titulo || '').toUpperCase();
    const d = (r.descricaoDesvio || '').toUpperCase();
    if (t.includes('TESTE AUDITORIA') || d.includes('TESTE AUDITORIA')) return true;
    const match = num.match(/NC(?:\/AC)?-2026-0(1[7-9]|2[0-9]|3[0-4])/);
    return !!match;
  });

  const expectedConfirmText = 'INICIAR OPERACIONAL';
  const isMatch = confirmText.trim().toUpperCase() === expectedConfirmText;

  const handleConfirmPurge = async () => {
    if (!isMatch || isProcessing) return;

    setIsProcessing(true);
    setErrorMessage(null);

    const userName = currentUser?.name || currentUser?.email?.split('@')[0] || 'Administrador SGQ';

    try {
      const res = await purgeFictitiousNcAc2TestBatch(records, userName);
      setIsProcessing(false);
      onSuccess(res.remainingRecords, res.purgedCount);
      onClose();
    } catch (err: any) {
      setIsProcessing(false);
      setErrorMessage(err?.message || 'Falha ao processar a limpeza do lote e reinício da sequência.');
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Cabeçalho */}
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/80 dark:bg-slate-900/80">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 shrink-0">
              <ShieldAlert size={22} />
            </div>
            <div>
              <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">
                Preparação da Base para Início Operacional
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Limpeza autorizada do lote de homologação e reinício da sequência oficial
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isProcessing}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white transition cursor-pointer"
            aria-label="Fechar"
          >
            <X size={18} />
          </button>
        </div>

        {/* Conteúdo */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs text-slate-700 dark:text-slate-300">
          {/* Alerta de Ação Destrutiva Controlada */}
          <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-2">
            <div className="flex items-center gap-2 font-bold text-amber-900 dark:text-amber-200 text-sm">
              <AlertTriangle size={18} className="text-amber-600 shrink-0" />
              <span>Atenção: Ação Irreversível de Preparação Operacional</span>
            </div>
            <p className="text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
              Esta operação realizará a <strong>exclusão definitiva</strong> dos registros de teste do lote de homologação tanto no Cloud Firestore quanto no cache local (via tombstones permanentes), impedindo que recargas ou sincronizações os restaurem.
            </p>
            <p className="text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
              A sequência anual do sistema será reiniciada: a próxima ocorrência aberta receberá oficialmente o número <strong>NC/AC-2026-001</strong>.
            </p>
          </div>

          {/* O que é afetado e o que é preservado */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50/40 dark:bg-rose-950/20">
              <span className="font-bold text-rose-700 dark:text-rose-400 uppercase text-[10px] tracking-wider block mb-1">
                Itens a serem excluídos definitivamente:
              </span>
              <ul className="list-disc list-inside space-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                <li>{testBatch.length} Ocorrência(s) do lote fictício (017 a 034)</li>
                <li>Planos 5W2H e investigações vinculadas ao lote</li>
                <li>Cursor sequencial antigo (será reiniciado para 0)</li>
              </ul>
            </div>

            <div className="p-3 rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20">
              <span className="font-bold text-emerald-700 dark:text-emerald-400 uppercase text-[10px] tracking-wider block mb-1">
                Itens preservados integralmente:
              </span>
              <ul className="list-disc list-inside space-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                <li>Cadastros de setores e departamentos</li>
                <li>Usuários, perfis e permissões de acesso</li>
                <li>Logs técnicos de auditoria do sistema</li>
                <li>Dados de todos os outros módulos</li>
              </ul>
            </div>
          </div>

          {/* Lista das ocorrências identificadas no lote */}
          <div className="space-y-1.5">
            <span className="font-bold text-slate-900 dark:text-white uppercase text-[10px] tracking-wider block">
              Registros identificados no lote ({testBatch.length}):
            </span>
            <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 max-h-36 overflow-y-auto font-mono text-[11px] space-y-1">
              {testBatch.map(r => (
                <div key={r.id} className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                  <span className="font-bold text-slate-900 dark:text-slate-200">{r.numRegistro}</span>
                  <span className="truncate max-w-[280px]">{r.titulo}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-sans">
                    {r.status}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Campo de confirmação textual */}
          <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
            <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
              Para autorizar, digite <span className="font-mono text-amber-600 dark:text-amber-400 font-black">{expectedConfirmText}</span>:
            </label>
            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="Digite exatamente a frase acima"
              disabled={isProcessing}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-mono font-bold outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-100 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 text-xs">
              {errorMessage}
            </div>
          )}
        </div>

        {/* Rodapé de Ações */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/80 dark:bg-slate-900/80">
          <button
            type="button"
            onClick={onClose}
            disabled={isProcessing}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            Cancelar
          </button>

          <button
            type="button"
            onClick={handleConfirmPurge}
            disabled={!isMatch || isProcessing || testBatch.length === 0}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold text-xs flex items-center gap-2 transition cursor-pointer shadow-md disabled:cursor-not-allowed"
          >
            {isProcessing ? (
              <>
                <RotateCcw size={14} className="animate-spin" />
                <span>Processando Limpeza e Reinício...</span>
              </>
            ) : (
              <>
                <Trash2 size={14} />
                <span>Confirmar Limpeza e Iniciar Sequência em 001</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

