import React, { useState, useEffect } from 'react';
import { X, Navigation, Calendar, MapPin, Gauge } from 'lucide-react';
import { MileageRecord, RDVReport } from '../types/rdv';
import { StorageService } from '../services/storage';
import { useToast } from './Toast';

interface MileageModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (record: MileageRecord) => void;
  rdvId: string;
  editingRecord?: MileageRecord | null;
}

export const MileageModal: React.FC<MileageModalProps> = ({
  isOpen,
  onClose,
  onSave,
  rdvId,
  editingRecord
}) => {
  const { toast } = useToast();
  const policy = StorageService.getPolicy();

  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [purpose, setPurpose] = useState('');
  const [startKm, setStartKm] = useState('');
  const [endKm, setEndKm] = useState('');
  const [distanceKm, setDistanceKm] = useState('0');
  const [ratePerKm, setRatePerKm] = useState(policy.ratePerKm.toString());
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (editingRecord) {
      setDate(editingRecord.date);
      setOrigin(editingRecord.origin);
      setDestination(editingRecord.destination);
      setPurpose(editingRecord.purpose);
      setStartKm(editingRecord.startKm ? editingRecord.startKm.toString() : '');
      setEndKm(editingRecord.endKm ? editingRecord.endKm.toString() : '');
      setDistanceKm(editingRecord.distanceKm.toString());
      setRatePerKm(editingRecord.ratePerKm.toString());
      setNotes(editingRecord.notes || '');
    } else {
      setDate(new Date().toISOString().split('T')[0]);
      setOrigin('');
      setDestination('');
      setPurpose('');
      setStartKm('');
      setEndKm('');
      setDistanceKm('0');
      setRatePerKm(policy.ratePerKm.toString());
      setNotes('');
    }
  }, [editingRecord, isOpen, policy.ratePerKm]);

  // Recalculate distance if start and end KM are entered
  const handleOdometerChange = (start: string, end: string) => {
    setStartKm(start);
    setEndKm(end);
    const s = parseFloat(start);
    const e = parseFloat(end);
    if (!isNaN(s) && !isNaN(e) && e >= s) {
      setDistanceKm((e - s).toFixed(1));
    }
  };

  const calculatedTotal = (parseFloat(distanceKm) || 0) * (parseFloat(ratePerKm) || 0);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!origin.trim() || !destination.trim()) {
      toast({
        type: 'warning',
        title: 'Trajeto obrigatório',
        description: 'Informe a origem e o destino do deslocamento.'
      });
      return;
    }

    const dist = parseFloat(distanceKm) || 0;
    if (dist <= 0) {
      toast({
        type: 'warning',
        title: 'Quilometragem inválida',
        description: 'A distância percorrida deve ser maior que zero km.'
      });
      return;
    }

    const rate = parseFloat(ratePerKm) || policy.ratePerKm;

    const activeUser = StorageService.getActiveUser();

    const record: MileageRecord = {
      id: editingRecord ? editingRecord.id : `km-${Date.now()}`,
      rdvId,
      date,
      origin: origin.trim(),
      destination: destination.trim(),
      purpose: purpose.trim() || undefined,
      startKm: startKm ? parseFloat(startKm) : undefined,
      endKm: endKm ? parseFloat(endKm) : undefined,
      distanceKm: dist,
      ratePerKm: rate,
      totalAmount: dist * rate,
      notes: notes.trim() || undefined,
      userId: editingRecord?.userId || activeUser.id,
      userEmail: editingRecord?.userEmail || activeUser.email,
      userName: editingRecord?.userName || activeUser.name
    };

    onSave(record);
    toast({
      type: 'success',
      title: editingRecord ? 'Deslocamento atualizado!' : 'Quilometragem lançada!',
      description: `${dist} km — R$ ${(dist * rate).toFixed(2)}`
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-6 animate-in zoom-in-95">
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-850/80 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-500">
              <Navigation className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editingRecord ? 'Editar Deslocamento' : 'Lançar Quilometragem (Km Rodado)'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Reembolso por uso de veículo próprio ou corporativo
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-2 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 bg-white dark:bg-slate-900">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Data do Deslocamento *
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="date"
                  required
                  value={date}
                  onChange={e => setDate(e.target.value)}
                  className="w-full text-xs sm:text-sm pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Tarifa por Km (R$)
              </label>
              <input
                type="number"
                step="0.01"
                required
                value={ratePerKm}
                onChange={e => setRatePerKm(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-rose-600 dark:text-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 font-bold"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Ponto de Origem *
              </label>
              <input
                type="text"
                required
                value={origin}
                onChange={e => setOrigin(e.target.value)}
                placeholder="Ex: Hotel Savassi (BH)"
                className="w-full text-xs sm:text-sm px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Ponto de Destino *
              </label>
              <input
                type="text"
                required
                value={destination}
                onChange={e => setDestination(e.target.value)}
                placeholder="Ex: Distrito Industrial Betim"
                className="w-full text-xs sm:text-sm px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
              />
            </div>
          </div>

          {/* Odômetro */}
          <div className="p-3.5 bg-slate-50 dark:bg-slate-850/60 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
            <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider block">
              Odômetro do Veículo (Opcional)
            </span>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">Km Inicial</label>
                <input
                  type="number"
                  value={startKm}
                  onChange={e => handleOdometerChange(e.target.value, endKm)}
                  placeholder="Ex: 42150"
                  className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">Km Final</label>
                <input
                  type="number"
                  value={endKm}
                  onChange={e => handleOdometerChange(startKm, e.target.value)}
                  placeholder="Ex: 42245"
                  className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 mb-0.5">Distância (Km) *</label>
                <input
                  type="number"
                  step="0.1"
                  required
                  value={distanceKm}
                  onChange={e => setDistanceKm(e.target.value)}
                  className="w-full text-xs font-bold px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                />
              </div>
            </div>
          </div>

          {/* Total Preview */}
          <div className="p-3.5 bg-rose-50/80 dark:bg-rose-950/30 rounded-xl border border-rose-200 dark:border-rose-900/50 flex items-center justify-between">
            <div>
              <span className="text-xs text-rose-700 dark:text-rose-300 font-medium">Reembolso Calculado:</span>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {distanceKm || 0} km × R$ {parseFloat(ratePerKm || '0').toFixed(2)}/km
              </p>
            </div>
            <div className="text-right">
              <span className="text-lg font-black text-rose-600 dark:text-rose-400">
                R$ {calculatedTotal.toFixed(2)}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Motivo do Deslocamento
            </label>
            <input
              type="text"
              value={purpose}
              onChange={e => setPurpose(e.target.value)}
              placeholder="Ex: Visita a clientes industriais na região metropolitana"
              className="w-full text-xs sm:text-sm px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xs transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold uppercase tracking-wider shadow-xs transition-colors cursor-pointer active:scale-95"
            >
              Salvar Deslocamento
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
