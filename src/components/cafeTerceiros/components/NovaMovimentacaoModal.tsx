import React, { useState, useEffect } from 'react';
import {
  X,
  Plus,
  Save,
  Building2,
  Calendar,
  Layers,
  FileText,
  AlertTriangle,
  CheckCircle2,
  Settings2
} from 'lucide-react';
import {
  ThirdPartyMovement,
  ThirdPartyServiceType,
  ThirdPartySector
} from '../types';
import { REBENEFICIO_MACHINES, DEFAULT_CLIENTS } from '../mockData';

interface NovaMovimentacaoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (movement: ThirdPartyMovement) => void;
  editingMovement: ThirdPartyMovement | null;
  totalExistingRows: number;
}

export const NovaMovimentacaoModal: React.FC<NovaMovimentacaoModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingMovement,
  totalExistingRows
}) => {
  const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [client, setClient] = useState<string>('Capal');
  const [customClient, setCustomClient] = useState<string>('');
  const [guiaLote, setGuiaLote] = useState<string>('');
  const [service, setService] = useState<ThirdPartyServiceType>('Recebimento');
  const [qtdSacas, setQtdSacas] = useState<number>(378);
  const [sector, setSector] = useState<ThirdPartySector>('Recebimento');
  
  // Rebenefício máquinas
  const [isAllMachines, setIsAllMachines] = useState<boolean>(true);
  const [pl, setPl] = useState<string>('');
  const [sdp, setSdp] = useState<string>('');
  const [classVal, setClassVal] = useState<string>('');
  const [mesa, setMesa] = useState<string>('');
  const [sel, setSel] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  useEffect(() => {
    if (editingMovement) {
      setDate(editingMovement.date);
      if (DEFAULT_CLIENTS.includes(editingMovement.client)) {
        setClient(editingMovement.client);
        setCustomClient('');
      } else {
        setClient('Outro');
        setCustomClient(editingMovement.client);
      }
      setGuiaLote(editingMovement.guiaLote);
      setService(editingMovement.service);
      setQtdSacas(editingMovement.qtdSacas);
      setSector(editingMovement.sector);
      setPl(editingMovement.pl !== null && editingMovement.pl !== undefined ? String(editingMovement.pl) : '');
      setSdp(editingMovement.sdp !== null && editingMovement.sdp !== undefined ? String(editingMovement.sdp) : '');
      setClassVal(editingMovement.class !== null && editingMovement.class !== undefined ? String(editingMovement.class) : '');
      setMesa(editingMovement.mesa !== null && editingMovement.mesa !== undefined ? String(editingMovement.mesa) : '');
      setSel(editingMovement.sel !== null && editingMovement.sel !== undefined ? String(editingMovement.sel) : '');
      setNotes(editingMovement.notes || '');
    } else {
      setDate(new Date().toISOString().split('T')[0]);
      setClient('Capal');
      setCustomClient('');
      setGuiaLote('');
      setService('Recebimento');
      setQtdSacas(378);
      setSector('Recebimento');
      setPl('');
      setSdp('');
      setClassVal('');
      setMesa('');
      setSel('');
      setNotes('');
    }
  }, [editingMovement, isOpen]);

  // Adjust sector automatically when service changes
  const handleServiceChange = (newService: ThirdPartyServiceType) => {
    setService(newService);
    if (newService === 'Recebimento') {
      setSector('Recebimento');
    } else if (newService === 'Rebenefício') {
      setSector('Rebenefício');
      // Pre-fill machines if empty
      if (!pl && !sdp && !classVal && !mesa && !sel) {
        setPl(String(qtdSacas));
        setSdp(String(qtdSacas));
        setClassVal(String(qtdSacas));
        setMesa(String(qtdSacas));
        setSel(String(qtdSacas));
      }
    } else if (newService === 'Embarque') {
      setSector('Expedição');
    } else if (newService === 'Pilha Simples') {
      setSector('Recebimento');
    }
  };

  const handleFillAllMachines = () => {
    setPl(String(qtdSacas));
    setSdp(String(qtdSacas));
    setClassVal(String(qtdSacas));
    setMesa(String(qtdSacas));
    setSel(String(qtdSacas));
  };

  const handleClearMachines = () => {
    setPl('');
    setSdp('');
    setClassVal('');
    setMesa('');
    setSel('');
  };

  if (!isOpen) return null;

  const finalClientName = client === 'Outro' ? customClient.trim() || 'Cliente Não Informado' : client;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const finalQtd = Number(qtdSacas) || 0;

    // Formulas calculadas da planilha F_057
    const entradaQtd = service === 'Recebimento' ? finalQtd : null;
    const pilhaSimplesQtd = service === 'Pilha Simples' ? finalQtd : null;
    const saidaEmbarqueQtd = service === 'Embarque' ? finalQtd : null;

    const plVal = service === 'Rebenefício' && pl !== '' ? Number(pl) : null;
    const sdpVal = service === 'Rebenefício' && sdp !== '' ? Number(sdp) : null;
    const classValNum = service === 'Rebenefício' && classVal !== '' ? Number(classVal) : null;
    const mesaVal = service === 'Rebenefício' && mesa !== '' ? Number(mesa) : null;
    const selVal = service === 'Rebenefício' && sel !== '' ? Number(sel) : null;

    // Warning de incompleto se for rebenefício e alguma máquina estiver vazia
    const hasIncomplete =
      service === 'Rebenefício' &&
      (plVal === null || sdpVal === null || classValNum === null || mesaVal === null || selVal === null);

    const movement: ThirdPartyMovement = {
      id: editingMovement?.id || `MOV-${Date.now().toString().slice(-5)}`,
      lineIndex: editingMovement?.lineIndex || totalExistingRows + 1,
      date,
      client: finalClientName,
      guiaLote: guiaLote.trim() || 'S/N',
      service,
      qtdSacas: finalQtd,
      entradaQtd,
      pilhaSimplesQtd,
      saidaEmbarqueQtd,
      pl: plVal,
      sdp: sdpVal,
      class: classValNum,
      mesa: mesaVal,
      sel: selVal,
      incompleteWarning: hasIncomplete,
      notes: notes.trim(),
      sector,
      createdAt: editingMovement?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    onSave(movement);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
      <div className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/60 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                F_057 (Ver.00 – 17/02/2026)
              </span>
              <span className="text-xs text-slate-500">Controle de Café de Terceiros</span>
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-1 flex items-center gap-2">
              <Layers className="text-amber-500" size={18} />
              {editingMovement ? 'Editar Lançamento de Movimentação' : 'Novo Lançamento no Livro F_057'}
            </h3>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
          {/* Row 1: Data, Cliente, Guia/Lote */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Data do Movimento *
              </label>
              <input
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
                required
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-medium"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Cliente / Parceiro *
              </label>
              <select
                value={client}
                onChange={e => setClient(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-bold"
              >
                <option value="Capal">Capal</option>
                <option value="Eisa">Eisa</option>
                <option value="Outro">Outro Cliente...</option>
              </select>
              {client === 'Outro' && (
                <input
                  type="text"
                  placeholder="Nome do cliente"
                  value={customClient}
                  onChange={e => setCustomClient(e.target.value)}
                  className="mt-1.5 w-full p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  required
                />
              )}
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Guia / Lote do Cliente *
              </label>
              <input
                type="text"
                placeholder="Ex: 23/039/26 ou EI-8802/26"
                value={guiaLote}
                onChange={e => setGuiaLote(e.target.value)}
                required
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono font-bold"
              />
            </div>
          </div>

          {/* Row 2: Serviço, Quantidade de Sacas, Setor */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Serviço Prestado *
              </label>
              <select
                value={service}
                onChange={e => handleServiceChange(e.target.value as ThirdPartyServiceType)}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-amber-300 dark:border-amber-700/60 text-slate-900 dark:text-white font-black"
              >
                <option value="Recebimento">Recebimento (ENT)</option>
                <option value="Rebenefício">Rebenefício (Linha Máquinas)</option>
                <option value="Pilha Simples">Pilha Simples (PS)</option>
                <option value="Embarque">Embarque / Saída (SD)</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Qtd. Sacas (60kg) *
              </label>
              <input
                type="number"
                min="1"
                step="1"
                value={qtdSacas}
                onChange={e => {
                  const val = Number(e.target.value);
                  setQtdSacas(val);
                  if (service === 'Rebenefício' && isAllMachines) {
                    setPl(String(val));
                    setSdp(String(val));
                    setClassVal(String(val));
                    setMesa(String(val));
                    setSel(String(val));
                  }
                }}
                required
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono font-black text-sm"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Setor do Armazém
              </label>
              <select
                value={sector}
                onChange={e => setSector(e.target.value as ThirdPartySector)}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              >
                <option value="Recebimento">Recebimento</option>
                <option value="Rebenefício">Rebenefício</option>
                <option value="Expedição">Expedição</option>
              </select>
            </div>
          </div>

          {/* Se for Rebenefício, exibe bloco de máquinas J-N */}
          {service === 'Rebenefício' && (
            <div className="p-4 rounded-2xl bg-amber-500/5 border border-amber-500/20 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Settings2 size={15} className="text-amber-500" />
                    Fluxo de Máquinas no Rebenefício (Colunas J a N)
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Registre a quantidade em sacas processada em cada máquina da linha de rebenefício.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleFillAllMachines}
                    className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-amber-500/20 text-amber-800 dark:text-amber-300 hover:bg-amber-500/30 transition-colors"
                  >
                    Repetir {qtdSacas} scs em Todas
                  </button>
                  <button
                    type="button"
                    onClick={handleClearMachines}
                    className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-300 transition-colors"
                  >
                    Limpar
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-1">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center justify-between">
                    <span>PL (Pré-Limpeza)</span>
                  </label>
                  <input
                    type="number"
                    placeholder="scs"
                    value={pl}
                    onChange={e => setPl(e.target.value)}
                    className="w-full p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    SDP (Sep. Pedras)
                  </label>
                  <input
                    type="number"
                    placeholder="scs"
                    value={sdp}
                    onChange={e => setSdp(e.target.value)}
                    className="w-full p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    CLASS (Classificador)
                  </label>
                  <input
                    type="number"
                    placeholder="scs"
                    value={classVal}
                    onChange={e => setClassVal(e.target.value)}
                    className={`w-full p-2 rounded-xl bg-white dark:bg-slate-800 border text-slate-900 dark:text-white font-mono font-bold ${
                      classVal === '' ? 'border-amber-400 dark:border-amber-600' : 'border-slate-200 dark:border-slate-700'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    MESA (Mesa Densim.)
                  </label>
                  <input
                    type="number"
                    placeholder="scs"
                    value={mesa}
                    onChange={e => setMesa(e.target.value)}
                    className="w-full p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    SEL (Eletrônica)
                  </label>
                  <input
                    type="number"
                    placeholder="scs"
                    value={sel}
                    onChange={e => setSel(e.target.value)}
                    className="w-full p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono font-bold"
                  />
                </div>
              </div>

              {(!pl || !sdp || !classVal || !mesa || !sel) && (
                <div className="flex items-center gap-1.5 text-[11px] text-rose-600 dark:text-rose-400 font-semibold pt-1">
                  <AlertTriangle size={13} />
                  <span>Atenção: Máquinas sem preenchimento serão sinalizadas em vermelho para auditoria.</span>
                </div>
              )}
            </div>
          )}

          {/* Observações */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Observações & Detalhes Operacionais
            </label>
            <textarea
              rows={2}
              placeholder="Ex: Padrão de exportação, número do contêiner, umidade, motorista ou detalhes da pilha..."
              value={notes}
              onChange={e => setNotes(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </div>

          {/* Footer Buttons */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 font-bold rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 transition-colors flex items-center gap-1.5 shadow-sm"
            >
              <Save size={15} />
              {editingMovement ? 'Salvar Alterações' : 'Registrar no Livro'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
