import React, { useState, useEffect, useMemo } from 'react';
import { ShieldAlert, Trash2, RotateCcw, X, AlertTriangle, CheckCircle2, Lock } from 'lucide-react';
import { NcAc2Record } from '../../../types/ncAc2Types';
import { purgeFictitiousNcAc2TestBatch } from '../../../services/ncAc2Data';
import { isWilianUser } from '../../../context/UIContext';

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
  const [isFinished, setIsFinished] = useState(false);
  const [resultInfo, setResultInfo] = useState<{
    purgedCount: number;
    purgedNums: string[];
    remainingRecords: NcAc2Record[];
  } | null>(null);

  // Validação estrita de autorização
  const isAuthorized = currentUser?.role === 'admin' || isWilianUser(currentUser?.name || currentUser?.email || '');

  // Reset de estados a cada abertura do modal
  useEffect(() => {
    if (isOpen) {
      setConfirmText('');
      setErrorMessage(null);
      setIsProcessing(false);
      setIsFinished(false);
      setResultInfo(null);
    }
  }, [isOpen]);

  // Identificação transparente e ordenada do lote fictício (017 a 034)
  const testBatch = useMemo(() => {
    return records.filter(r => {
      if (r.isTestRecord || r.isSimulacao) return true;
      const num = r.numRegistro || '';
      const t = (r.titulo || '').toUpperCase();
      const d = (r.descricaoDesvio || '').toUpperCase();
      if (t.includes('TESTE AUDITORIA') || d.includes('TESTE AUDITORIA')) return true;
      const match = num.match(/NC(?:\/AC)?-2026-0(1[7-9]|2[0-9]|3[0-4])/);
      return !!match;
    }).sort((a, b) => (a.numRegistro || '').localeCompare(b.numRegistro || ''));
  }, [records]);

  const expectedConfirmText = 'INICIAR OPERACIONAL';
  const isMatch = confirmText.trim().toUpperCase() === expectedConfirmText;

  if (!isOpen) return null;

  const rangeStr = testBatch.length > 0 
    ? `${testBatch[0].numRegistro || 'NC/AC-2026-017'} a ${testBatch[testBatch.length - 1].numRegistro || 'NC/AC-2026-034'}`
    : 'NC/AC-2026-017 a NC/AC-2026-034';

  const handleConfirmPurge = async () => {
    if (!isMatch || isProcessing || !isAuthorized || testBatch.length === 0) return;

    setIsProcessing(true);
    setErrorMessage(null);

    const userName = currentUser?.name || currentUser?.email?.split('@')[0] || 'Administrador SGQ';

    try {
      const res = await purgeFictitiousNcAc2TestBatch(records, userName, currentUser);
      setIsProcessing(false);
      setIsFinished(true);
      setResultInfo({
        purgedCount: res.purgedCount,
        purgedNums: res.purgedNums,
        remainingRecords: res.remainingRecords
      });
    } catch (err: any) {
      setIsProcessing(false);
      setErrorMessage(err?.message || 'Falha ao processar a limpeza do lote e reinício da sequência.');
    }
  };

  const handleCloseAfterSuccess = () => {
    if (resultInfo) {
      onSuccess(resultInfo.remainingRecords, resultInfo.purgedCount);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Cabeçalho */}
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/80 dark:bg-slate-900/80">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-xl ${isFinished ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30' : 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30'} shrink-0`}>
              {isFinished ? <CheckCircle2 size={22} /> : <ShieldAlert size={22} />}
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
            onClick={isFinished ? handleCloseAfterSuccess : onClose}
            disabled={isProcessing}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white transition cursor-pointer"
            aria-label="Fechar"
          >
            <X size={18} />
          </button>
        </div>

        {/* Conteúdo */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs text-slate-700 dark:text-slate-300">
          {isFinished && resultInfo ? (
            /* Tela de Confirmação do Resultado Real */
            <div className="space-y-4 py-2">
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 space-y-3">
                <div className="flex items-center gap-2 font-bold text-emerald-900 dark:text-emerald-200 text-sm">
                  <CheckCircle2 size={20} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Preparação da Base Concluída com Sucesso!</span>
                </div>
                <p className="text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
                  Foram excluídos definitivamente <strong>{resultInfo.purgedCount} registros fictícios</strong> ({rangeStr}) da base de dados e do Cloud Firestore.
                </p>
                <div className="p-3 rounded-lg bg-emerald-100/60 dark:bg-emerald-900/40 border border-emerald-300/60 dark:border-emerald-700/60 text-emerald-950 dark:text-emerald-100 text-xs font-semibold">
                  A sequência anual do sistema para 2026 foi reiniciada em zero. A próxima ocorrência que for aberta no sistema receberá oficialmente o número <strong>NC/AC-2026-001</strong>.
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 text-xs">
                Todos os setores, departamentos, usuários, colaboradores e logs técnicos de auditoria permanecem integralmente preservados.
              </div>
            </div>
          ) : (
            <>
              {/* Alerta de Restrição se Usuário Não For Autorizado */}
              {!isAuthorized && (
                <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 flex items-center gap-2.5 text-rose-900 dark:text-rose-200 text-xs font-semibold">
                  <Lock size={18} className="text-rose-600 shrink-0" />
                  <span>
                    Acesso Restrito: Apenas administradores do sistema ou Wilian possuem permissão para executar a preparação da base operacional.
                  </span>
                </div>
              )}

              {/* Alerta de Ação Destrutiva Controlada */}
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-2">
                <div className="flex items-center gap-2 font-bold text-amber-900 dark:text-amber-200 text-sm">
                  <AlertTriangle size={18} className="text-amber-600 shrink-0" />
                  <span>Atenção: Ação Irreversível de Preparação Operacional</span>
                </div>
                <p className="text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
                  Esta operação realizará a <strong>exclusão definitiva</strong> dos registros de teste do lote de homologação tanto no Cloud Firestore quanto no armazenamento local (via tombstones permanentes), impedindo que recargas ou sincronizações os restaurem.
                </p>
                <div className="p-2.5 rounded-lg bg-amber-100/70 dark:bg-amber-900/40 border border-amber-300/50 dark:border-amber-700/50 font-bold text-amber-950 dark:text-amber-100 text-xs">
                  O reinício da sequência anual garantirá que a próxima ocorrência cadastrada receba oficialmente o identificador <strong>NC/AC-2026-001</strong>.
                </div>
              </div>

              {/* O que é afetado e o que é preservado */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50/40 dark:bg-rose-950/20">
                  <span className="font-bold text-rose-700 dark:text-rose-400 uppercase text-[10px] tracking-wider block mb-1">
                    Itens a serem excluídos definitivamente:
                  </span>
                  <ul className="list-disc list-inside space-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                    <li><strong>{testBatch.length} ocorrências fictícias</strong> ({rangeStr})</li>
                    <li>Planos 5W2H e investigações vinculadas a esse lote</li>
                    <li>Cursor sequencial legado (reiniciado para 0)</li>
                    <li>Exclusão permanente no Firestore e tombstones locais</li>
                  </ul>
                </div>

                <div className="p-3 rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20">
                  <span className="font-bold text-emerald-700 dark:text-emerald-400 uppercase text-[10px] tracking-wider block mb-1">
                    Itens preservados integralmente:
                  </span>
                  <ul className="list-disc list-inside space-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                    <li>Cadastros de setores e departamentos</li>
                    <li>Usuários, colaboradores e permissões de acesso</li>
                    <li>Logs técnicos de auditoria do sistema</li>
                    <li>Dados de todos os demais módulos</li>
                  </ul>
                </div>
              </div>

              {/* Lista das ocorrências identificadas no lote */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 dark:text-white uppercase text-[10px] tracking-wider">
                    Registros identificados no lote ({testBatch.length}):
                  </span>
                  <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                    {rangeStr}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 max-h-36 overflow-y-auto font-mono text-[11px] space-y-1">
                  {testBatch.map(r => (
                    <div key={r.id} className="flex items-center justify-between text-slate-600 dark:text-slate-400 py-0.5 border-b border-slate-200/50 dark:border-slate-800/50 last:border-none">
                      <span className="font-bold text-slate-900 dark:text-slate-200">{r.numRegistro}</span>
                      <span className="truncate max-w-[280px] text-[11px]">{r.titulo}</span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-sans font-semibold">
                        {r.status}
                      </span>
                    </div>
                  ))}
                  {testBatch.length === 0 && (
                    <div className="text-center py-2 text-slate-500 italic">
                      Nenhum registro de homologação pendente no lote.
                    </div>
                  )}
                </div>
              </div>

              {/* Campo de confirmação textual */}
              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                  Para autorizar a preparação da base, digite <span className="font-mono text-rose-600 dark:text-rose-400 font-black select-all">{expectedConfirmText}</span>:
                </label>
                <input
                  type="text"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder="Digite exatamente: INICIAR OPERACIONAL"
                  disabled={isProcessing || !isAuthorized}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-mono font-bold outline-none focus:ring-2 focus:ring-rose-500 uppercase"
                />
                <div className="flex items-center gap-1.5 text-[11px]">
                  {isMatch ? (
                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold">
                      <CheckCircle2 size={13} />
                      Texto verificado com sucesso. Botão de confirmação liberado.
                    </span>
                  ) : confirmText.trim().length > 0 ? (
                    <span className="text-amber-600 dark:text-amber-400 font-semibold">
                      O texto informado não coincide exatamente com "{expectedConfirmText}".
                    </span>
                  ) : (
                    <span className="text-slate-400 dark:text-slate-500">
                      Aguardando confirmação digitada para habilitar o botão de exclusão.
                    </span>
                  )}
                </div>
              </div>

              {errorMessage && (
                <div className="p-3 rounded-xl bg-rose-100 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 text-xs font-semibold">
                  {errorMessage}
                </div>
              )}
            </>
          )}
        </div>

        {/* Rodapé de Ações */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/80 dark:bg-slate-900/80">
          {isFinished ? (
            <button
              type="button"
              onClick={handleCloseAfterSuccess}
              className="w-full px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs transition cursor-pointer shadow-md"
            >
              Concluir e Fechar
            </button>
          ) : (
            <>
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
                disabled={!isMatch || isProcessing || !isAuthorized || testBatch.length === 0}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white font-bold text-xs flex items-center gap-2 transition cursor-pointer shadow-md disabled:cursor-not-allowed"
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
            </>
          )}
        </div>
      </div>
    </div>
  );
};
