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
import { getDayOfWeekLabel, formatCurrency4, formatCurrency, getServiceDefaultSectorObs } from '../utils';

interface NovoLancamentoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (record: CargoMovementRecord) => void;
  priceTable: ServicePriceItem[];
  activeYear?: number;
  editingRecord?: CargoMovementRecord | null;
  initialDate?: string;
}

export const NovoLancamentoModal: React.FC<NovoLancamentoModalProps> = ({
  isOpen,
  onClose,
  onSave,
  priceTable,
  activeYear = 2026,
  editingRecord,
  initialDate
}) => {
  const [date, setDate] = useState<string>(
    editingRecord ? editingRecord.date : initialDate || new Date().toISOString().split('T')[0]
  );
  const [serviceName, setServiceName] = useState<string>(() => {
    if (editingRecord) return editingRecord.serviceName;
    return priceTable[0]?.name || 'Descarga de sacaria 30/60,5 kg p/bloco ou corte na moega/big bag';
  });
  const [quantity, setQuantity] = useState<number>(
    editingRecord ? editingRecord.quantity : 1000
  );
  const [collaboratorsCount, setCollaboratorsCount] = useState<number>(
    editingRecord ? editingRecord.collaboratorsCount : 4
  );
  const [sectorObservacao, setSectorObservacao] = useState<string>(() => {
    if (editingRecord?.sectorObservacao) return editingRecord.sectorObservacao;
    return getServiceDefaultSectorObs(priceTable[0]?.name || '');
  });
  const [ticketOriginNumber, setTicketOriginNumber] = useState<string>(
    editingRecord?.ticketOriginNumber || ''
  );
  const [supervisorName, setSupervisorName] = useState<string>(
    editingRecord?.supervisorName || 'Roberto Alves'
  );
  const [workerNames, setWorkerNames] = useState<string>(
    editingRecord?.workerNames || ''
  );
  const [observations, setObservations] = useState<string>(
    editingRecord?.observations || ''
  );

  // Encontra o serviço selecionado pelo NOME (vinculação obrigatória por nome conforme especificação)
  const selectedService = priceTable.find(s => 
    s.name.trim().toLowerCase() === serviceName.trim().toLowerCase()
  ) || priceTable[0];

  // Valor unitário vigente carregado automaticamente do motor de reajuste
  const unitPrice = selectedService ? (selectedService.prices[activeYear] ?? 0) : 0;
  const totalPrice = (Number(quantity) || 0) * unitPrice;
  const dayOfWeek = getDayOfWeekLabel(date);

  // Quando o serviço mudar, atualiza automaticamente o Setor/Observação padrão
  const handleServiceChange = (newServiceName: string) => {
    setServiceName(newServiceName);
    const autoSector = getServiceDefaultSectorObs(newServiceName);
    setSectorObservacao(autoSector);
  };

  useEffect(() => {
    if (editingRecord) {
      setDate(editingRecord.date);
      setServiceName(editingRecord.serviceName);
      setQuantity(editingRecord.quantity);
      setCollaboratorsCount(editingRecord.collaboratorsCount);
      setSectorObservacao(editingRecord.sectorObservacao || getServiceDefaultSectorObs(editingRecord.serviceName));
      setTicketOriginNumber(editingRecord.ticketOriginNumber || '');
      setSupervisorName(editingRecord.supervisorName || 'Roberto Alves');
      setWorkerNames(editingRecord.workerNames || '');
      setObservations(editingRecord.observations || '');
    } else if (initialDate) {
      setDate(initialDate);
    }
  }, [editingRecord, initialDate]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Grava um novo registro no histórico (não sobrescreve, adiciona linha)
    const newRecord: CargoMovementRecord = {
      id: editingRecord ? editingRecord.id : `REG-${date}-${Date.now().toString().slice(-4)}`,
      date,
      dayOfWeek,
      serviceCode: selectedService?.code || '1',
      serviceName: selectedService?.name || serviceName,
      quantity: Number(quantity) || 0,
      collaboratorsCount: Number(collaboratorsCount) || 1,
      unit: selectedService?.unit || 'SC',
      unitPrice,
      totalPrice,
      sectorObservacao: sectorObservacao || getServiceDefaultSectorObs(selectedService?.name || ''),
      isAfter17h: selectedService?.is50Percent || false,
      ticketOriginNumber,
      workerNames,
      supervisorName,
      observations,
      createdAt: editingRecord?.createdAt || new Date().toISOString()
    };

    onSave(newRecord);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
      <div className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/60">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                LANÇAMENTO OPERACIONAL • F_060
              </span>
              <span className="text-xs text-slate-500 font-bold">{dayOfWeek}</span>
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5 flex items-center gap-2">
              <FileSpreadsheet className="text-amber-500" size={18} />
              {editingRecord ? 'Editar Apontamento de Movimentação' : 'Novo Lançamento Diário de Carga'}
            </h3>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* 1. Data */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Data da Operação
              </label>
              <input
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
                required
                className="w-full p-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono font-bold"
              />
            </div>

            {/* Setor / Observação Automático por Serviço */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center justify-between">
                <span>Setor / Observação Automático</span>
                <span className="text-[10px] text-amber-600 dark:text-amber-400 font-normal">Auto-preenchido</span>
              </label>
              <input
                type="text"
                value={sectorObservacao}
                onChange={e => setSectorObservacao(e.target.value)}
                placeholder='Ex: "DESCARGA SAC.", "REMOÇÃO", "JOEL / RUSSO"'
                className="w-full p-2.5 text-xs rounded-xl bg-amber-50/40 dark:bg-amber-950/20 border border-amber-300 dark:border-amber-800 text-amber-950 dark:text-amber-200 font-bold font-mono"
              />
            </div>
          </div>

          {/* 2. Serviço (dropdown, carrega o valor unitário vigente automaticamente do motor de reajuste) */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Serviço / Atividade Homologada
              </label>
              <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                Tarifa Vigente ({activeYear}): {formatCurrency4(unitPrice)}/{selectedService?.unit}
              </span>
            </div>
            <select
              value={selectedService?.name || serviceName}
              onChange={e => handleServiceChange(e.target.value)}
              className="w-full p-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-medium cursor-pointer"
            >
              {priceTable.map(s => {
                const sPrice = s.prices[activeYear] ?? 0;
                const opLabel = s.operationalNumber ? `[Op. ${s.operationalNumber}] ` : `[Cód. ${s.code}] `;
                return (
                  <option key={s.name} value={s.name}>
                    {opLabel}{s.name} — {formatCurrency4(sPrice)} / {s.unit}
                  </option>
                );
              })}
            </select>
          </div>

          {/* 3. Qtd. Movimentada & 4. Nº Colaboradores */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Quantidade Movimentada ({selectedService?.unit || 'SC'})
              </label>
              <input
                type="number"
                value={quantity}
                onChange={e => setQuantity(Number(e.target.value))}
                min="0"
                step="any"
                required
                className="w-full p-2.5 text-base rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono font-black"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">
                Para serviços de diaristas, informe as diárias ou mantenha a contagem de colaboradores.
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Nº de Colaboradores (Equipe do Dia)
              </label>
              <input
                type="number"
                value={collaboratorsCount}
                onChange={e => setCollaboratorsCount(Number(e.target.value))}
                min="1"
                max="40"
                required
                className="w-full p-2.5 text-base rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono font-black"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">
                Utilizado para o cálculo de garantia do piso diário do movimentador.
              </span>
            </div>
          </div>

          {/* Banner de Total Calculado em Tempo Real */}
          <div className="p-3.5 bg-amber-50 dark:bg-amber-950/40 rounded-xl border border-amber-200 dark:border-amber-800/60 flex items-center justify-between text-xs">
            <div>
              <span className="text-[10px] uppercase font-bold text-amber-800 dark:text-amber-400 block">
                Custo de Produção deste Lançamento
              </span>
              <span className="text-slate-600 dark:text-slate-300 text-[11px] font-mono">
                {quantity} {selectedService?.unit} × {formatCurrency4(unitPrice)}
              </span>
            </div>

            <div className="text-xl font-black font-mono text-amber-950 dark:text-amber-300">
              {formatCurrency(totalPrice)}
            </div>
          </div>

          {/* Campos Complementares */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Nº Etiqueta / Ficha F_060
              </label>
              <input
                type="text"
                value={ticketOriginNumber}
                onChange={e => setTicketOriginNumber(e.target.value)}
                placeholder="Ex: ETQ-8415"
                className="w-full p-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Conferente / Supervisor Doca
              </label>
              <input
                type="text"
                value={supervisorName}
                onChange={e => setSupervisorName(e.target.value)}
                className="w-full p-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Observações / Detalhes
            </label>
            <input
              type="text"
              value={observations}
              onChange={e => setObservations(e.target.value)}
              placeholder="Placa do caminhão, lote de café, observações adicionais..."
              className="w-full p-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </div>

          {/* Modal Actions */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-bold rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Save size={15} />
              {editingRecord ? 'Salvar Alterações' : 'Gravar no Histórico'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
