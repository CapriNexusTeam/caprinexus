import React, { useState, useEffect } from 'react';
import {
  X,
  Plus,
  Save,
  Calendar,
  DollarSign,
  Users,
  Tag,
  Clock,
  CheckCircle2,
  FileSpreadsheet
} from 'lucide-react';
import { CargoMovementRecord, ServicePriceItem } from '../types';
import { getDayOfWeekLabel, formatCurrency } from '../utils';
import { CURRENT_YEAR } from '../mockData';

interface NovoLancamentoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (record: CargoMovementRecord) => void;
  priceTable: ServicePriceItem[];
  editingRecord?: CargoMovementRecord | null;
  initialDate?: string;
}

export const NovoLancamentoModal: React.FC<NovoLancamentoModalProps> = ({
  isOpen,
  onClose,
  onSave,
  priceTable,
  editingRecord,
  initialDate
}) => {
  const [date, setDate] = useState<string>(
    editingRecord ? editingRecord.date : initialDate || new Date().toISOString().split('T')[0]
  );
  const [serviceCode, setServiceCode] = useState<string>(
    editingRecord ? editingRecord.serviceCode : priceTable[0]?.code || 'SRV-01'
  );
  const [quantity, setQuantity] = useState<number>(
    editingRecord ? editingRecord.quantity : 1000
  );
  const [collaboratorsCount, setCollaboratorsCount] = useState<number>(
    editingRecord ? editingRecord.collaboratorsCount : 4
  );
  const [sector, setSector] = useState<'RECEBIMENTO' | 'EXPEDIÇÃO' | 'DIARISTA' | 'REBENEFÍCIO' | 'OUTROS'>(
    editingRecord?.sector || 'RECEBIMENTO'
  );
  const [isAfter17h, setIsAfter17h] = useState<boolean>(
    editingRecord?.isAfter17h || false
  );
  const [workerNames, setWorkerNames] = useState<string>(
    editingRecord?.workerNames || ''
  );
  const [ticketOriginNumber, setTicketOriginNumber] = useState<string>(
    editingRecord?.ticketOriginNumber || ''
  );
  const [supervisorName, setSupervisorName] = useState<string>(
    editingRecord?.supervisorName || 'Roberto Alves'
  );
  const [observations, setObservations] = useState<string>(
    editingRecord?.observations || ''
  );

  useEffect(() => {
    if (editingRecord) {
      setDate(editingRecord.date);
      setServiceCode(editingRecord.serviceCode);
      setQuantity(editingRecord.quantity);
      setCollaboratorsCount(editingRecord.collaboratorsCount);
      setSector(editingRecord.sector || 'RECEBIMENTO');
      setIsAfter17h(editingRecord.isAfter17h || false);
      setWorkerNames(editingRecord.workerNames || '');
      setTicketOriginNumber(editingRecord.ticketOriginNumber || '');
      setSupervisorName(editingRecord.supervisorName || 'Roberto Alves');
      setObservations(editingRecord.observations || '');
    } else if (initialDate) {
      setDate(initialDate);
    }
  }, [editingRecord, initialDate]);

  if (!isOpen) return null;

  const selectedService = priceTable.find(s => s.code === serviceCode) || priceTable[0];
  const unitPrice = selectedService ? selectedService.prices[CURRENT_YEAR] || 0 : 0;
  const totalPrice = (Number(quantity) || 0) * unitPrice;
  const dayOfWeek = getDayOfWeekLabel(date);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const newRecord: CargoMovementRecord = {
      id: editingRecord ? editingRecord.id : `REG-${date}-${Date.now().toString().slice(-4)}`,
      date,
      dayOfWeek,
      serviceCode: selectedService.code,
      serviceName: selectedService.name,
      quantity: Number(quantity) || 0,
      collaboratorsCount: Number(collaboratorsCount) || 1,
      unit: selectedService.unit,
      unitPrice,
      totalPrice,
      sector,
      isAfter17h,
      workerNames,
      ticketOriginNumber,
      supervisorName,
      observations,
      createdAt: editingRecord?.createdAt || new Date().toISOString()
    };

    onSave(newRecord);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
      <div className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/60">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                REGISTRO DIÁRIO F_060
              </span>
              <span className="text-xs text-slate-500">{dayOfWeek}</span>
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5 flex items-center gap-2">
              <FileSpreadsheet className="text-amber-500" size={18} />
              {editingRecord ? 'Editar Apontamento de Movimentação' : 'Novo Lançamento Diário'}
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
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Data */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Data do Serviço
              </label>
              <input
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
                required
                className="w-full p-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>

            {/* Setor */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Setor Operacional
              </label>
              <select
                value={sector}
                onChange={e => setSector(e.target.value as any)}
                className="w-full p-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              >
                <option value="RECEBIMENTO">Recebimento</option>
                <option value="EXPEDIÇÃO">Expedição</option>
                <option value="REBENEFÍCIO">Rebenefício</option>
                <option value="DIARISTA">Diarista / Apoio</option>
                <option value="OUTROS">Outros</option>
              </select>
            </div>

            {/* Número da Etiqueta Origem */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Nº Etiqueta / Ficha
              </label>
              <input
                type="text"
                value={ticketOriginNumber}
                onChange={e => setTicketOriginNumber(e.target.value)}
                placeholder="Ex: ETQ-8415"
                className="w-full p-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono"
              />
            </div>
          </div>

          {/* Serviço Selection */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Tipo de Serviço / Atividade (Tabela 2026)
            </label>
            <select
              value={serviceCode}
              onChange={e => setServiceCode(e.target.value)}
              className="w-full p-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-medium"
            >
              {priceTable.map(s => (
                <option key={s.code} value={s.code}>
                  [{s.code}] {s.name} — {formatCurrency(s.prices[CURRENT_YEAR])}/{s.unit}
                </option>
              ))}
            </select>
          </div>

          {/* Quantity & Collaborators */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Quantidade Movimentada ({selectedService?.unit})
              </label>
              <input
                type="number"
                value={quantity}
                onChange={e => setQuantity(Number(e.target.value))}
                min="0"
                step="any"
                required
                className="w-full p-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono font-bold text-base"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Nº de Colaboradores / Movimentadores
              </label>
              <input
                type="number"
                value={collaboratorsCount}
                onChange={e => setCollaboratorsCount(Number(e.target.value))}
                min="1"
                max="30"
                required
                className="w-full p-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono font-bold text-base"
              />
            </div>
          </div>

          {/* Price Calculation Banner */}
          <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-xl border border-amber-200/80 dark:border-amber-800/60 flex items-center justify-between text-xs">
            <div>
              <span className="text-[10px] uppercase font-bold text-amber-800 dark:text-amber-400 block">
                Valor Total por Produção
              </span>
              <span className="text-slate-600 dark:text-slate-300 text-[11px]">
                {quantity} {selectedService?.unit} × {formatCurrency(unitPrice)}
              </span>
            </div>

            <div className="text-lg font-black font-mono text-amber-950 dark:text-amber-300">
              {formatCurrency(totalPrice)}
            </div>
          </div>

          {/* Worker Names & Details */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Nomes dos Diaristas / Ajudantes Envolvidos
            </label>
            <input
              type="text"
              value={workerNames}
              onChange={e => setWorkerNames(e.target.value)}
              placeholder="Ex: Carlos, João, Marcos, Tiago"
              className="w-full p-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Supervisor / Conferente
              </label>
              <input
                type="text"
                value={supervisorName}
                onChange={e => setSupervisorName(e.target.value)}
                className="w-full p-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>

            <div className="flex items-center pt-5">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isAfter17h}
                  onChange={e => setIsAfter17h(e.target.checked)}
                  className="rounded text-amber-500 focus:ring-amber-500 w-4 h-4"
                />
                <span>Operação Após 17h (Hora Extra +50%)</span>
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Observações / Detalhes Operacionais
            </label>
            <textarea
              rows={2}
              value={observations}
              onChange={e => setObservations(e.target.value)}
              placeholder="Placa do caminhão, lote, observações de qualidade..."
              className="w-full p-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </div>

          {/* Modal Actions */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-bold rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 transition-colors flex items-center gap-1.5 shadow-sm"
            >
              <Save size={15} />
              {editingRecord ? 'Salvar Alterações' : 'Confirmar Lançamento'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
