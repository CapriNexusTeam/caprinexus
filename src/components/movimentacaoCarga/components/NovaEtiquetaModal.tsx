import React, { useState } from 'react';
import {
  X,
  Tag,
  Save,
  Truck,
  User,
  Calendar,
  CheckCircle2
} from 'lucide-react';
import { FieldCargoTicket, ServicePriceItem } from '../types';

interface NovaEtiquetaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (ticket: FieldCargoTicket) => void;
  priceTable: ServicePriceItem[];
}

export const NovaEtiquetaModal: React.FC<NovaEtiquetaModalProps> = ({
  isOpen,
  onClose,
  onSave,
  priceTable
}) => {
  const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [sector, setSector] = useState<'RECEBIMENTO' | 'EXPEDIÇÃO' | 'DIARISTA' | 'REBENEFÍCIO'>('RECEBIMENTO');
  const [serviceCode, setServiceCode] = useState<string>(priceTable[0]?.code || 'SRV-01');
  const [quantity, setQuantity] = useState<number>(600);
  const [collaboratorsCount, setCollaboratorsCount] = useState<number>(4);
  const [isAfter17h, setIsAfter17h] = useState<boolean>(false);
  const [responsibleName, setResponsibleName] = useState<string>('Valdir Silveira (Conferente)');
  const [truckPlate, setTruckPlate] = useState<string>('');
  const [driverName, setDriverName] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  if (!isOpen) return null;

  const selectedService = priceTable.find(s => s.code === serviceCode) || priceTable[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const randomTicketNumber = Math.floor(10000 + Math.random() * 90000).toString();

    const newTicket: FieldCargoTicket = {
      id: `ETQ-${randomTicketNumber}`,
      ticketNumber: randomTicketNumber,
      date,
      sector,
      serviceCode: selectedService.code,
      serviceName: selectedService.name,
      quantity: Number(quantity) || 0,
      unit: selectedService.unit,
      isAfter17h,
      collaboratorsCount: Number(collaboratorsCount) || 1,
      responsibleName,
      signatureStatus: 'ASSINADO',
      truckPlate,
      driverName,
      notes,
      createdAt: new Date().toISOString()
    };

    onSave(newTicket);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
      <div className="bg-white dark:bg-slate-900 w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/60">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                FICHA DE CAMPO • F_060
              </span>
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5 flex items-center gap-2">
              <Tag className="text-amber-500" size={18} />
              Emitir Nova Etiqueta de Movimentação na Doca
            </h3>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Data
              </label>
              <input
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
                required
                className="w-full p-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Setor da Doca
              </label>
              <select
                value={sector}
                onChange={e => setSector(e.target.value as any)}
                className="w-full p-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              >
                <option value="RECEBIMENTO">Recebimento</option>
                <option value="EXPEDIÇÃO">Expedição</option>
                <option value="REBENEFÍCIO">Rebenefício</option>
                <option value="DIARISTA">Diarista</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Serviço Executado
            </label>
            <select
              value={serviceCode}
              onChange={e => setServiceCode(e.target.value)}
              className="w-full p-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            >
              {priceTable.map(s => (
                <option key={s.code} value={s.code}>
                  [{s.code}] {s.name} ({s.unit})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Quantidade Movimentada ({selectedService?.unit})
              </label>
              <input
                type="number"
                value={quantity}
                onChange={e => setQuantity(Number(e.target.value))}
                min="1"
                required
                className="w-full p-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Nº de Movimentadores / Diaristas
              </label>
              <input
                type="number"
                value={collaboratorsCount}
                onChange={e => setCollaboratorsCount(Number(e.target.value))}
                min="1"
                required
                className="w-full p-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono font-bold"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Placa do Veículo
              </label>
              <input
                type="text"
                value={truckPlate}
                onChange={e => setTruckPlate(e.target.value)}
                placeholder="Ex: ABC-1234"
                className="w-full p-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Nome do Motorista
              </label>
              <input
                type="text"
                value={driverName}
                onChange={e => setDriverName(e.target.value)}
                placeholder="Ex: José Carlos"
                className="w-full p-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={isAfter17h}
                onChange={e => setIsAfter17h(e.target.checked)}
                className="rounded text-amber-500 focus:ring-amber-500 w-4 h-4"
              />
              <span>Operação Realizada Após as 17h (+50%)</span>
            </label>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Responsável / Conferente
            </label>
            <input
              type="text"
              value={responsibleName}
              onChange={e => setResponsibleName(e.target.value)}
              className="w-full p-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Observações da Carga
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Doca 02, sem avarias, selo de lacre..."
              className="w-full p-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </div>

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
              Gerar Etiqueta
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
