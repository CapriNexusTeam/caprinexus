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

    const dist = parseFloat(distanceKm);
    const rate = parseFloat(ratePerKm);

    if (!origin.trim() || !destination.trim()) {
      toast({ type: 'warning', title: 'Campos obrigatórios', description: 'Preencha origem e destino do trajeto.' });
      return;
    }

    if (isNaN(dist) || dist <= 0) {
      toast({ type: 'warning', title: 'Quilometragem inválida', description: 'Informe uma distância maior que zero.' });
      return;
    }

    const record: MileageRecord = {
      id: editingRecord ? editingRecord.id : `mil-${Date.now()}`,
      rdvId,
      date,
      origin: origin.trim(),
      destination: destination.trim(),
      purpose: purpose.trim(),
      startKm: startKm ? parseFloat(startKm) : undefined,
      endKm: endKm ? parseFloat(endKm) : undefined,
      distanceKm: dist,
      ratePerKm: rate,
      totalAmount: dist * rate,
      notes: notes.trim() || undefined
    };

    onSave(record);
    toast({
      type: 'success',
      title: 'Quilometragem lançada!',
      description: `${dist} km rodados — R$ ${(dist * rate).toFixed(2)}`
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/80 backdrop-blur-xs overflow-y-auto">
      <div className="bg-[#180812] rounded-2xl w-full max-w-lg shadow-2xl border border-[#381123] overflow-hidden animate-in zoom-in-95">
        <div className="px-6 py-4 bg-[#14080e] border-b border-[#381123] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#821a36]/20 border border-[#a32247]/30 flex items-center justify-center text-[#f4728f]">
              <Navigation className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">
                {editingRecord ? 'Editar Deslocamento' : 'Lançar Quilometragem (Km Rodado)'}
              </h2>
              <p className="text-xs text-slate-400">
                Reembolso por uso de veículo próprio ou corporativo
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-2">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 bg-[#180812]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Data do Deslocamento *
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="date"
                  required
                  value={date}
                  onChange={e => setDate(e.target.value)}
                  className="w-full text-sm pl-9 pr-3 py-2 rounded-xl border border-[#381123] bg-[#280c1d] text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#a32247]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Tarifa por Km (R$)
              </label>
              <input
                type="number"
                step="0.01"
                required
                value={ratePerKm}
                onChange={e => setRatePerKm(e.target.value)}
                className="w-full text-sm px-3 py-2 rounded-xl border border-[#381123] bg-[#280c1d] text-[#f4728f] focus:outline-none focus:ring-2 focus:ring-[#a32247] font-bold"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Ponto de Origem *
              </label>
              <input
                type="text"
                required
                value={origin}
                onChange={e => setOrigin(e.target.value)}
                placeholder="Ex: Hotel Savassi (BH)"
                className="w-full text-sm px-3 py-2 rounded-xl border border-[#381123] bg-[#280c1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#a32247]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Ponto de Destino *
              </label>
              <input
                type="text"
                required
                value={destination}
                onChange={e => setDestination(e.target.value)}
                placeholder="Ex: Distrito Industrial Betim"
                className="w-full text-sm px-3 py-2 rounded-xl border border-[#381123] bg-[#280c1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#a32247]"
              />
            </div>
          </div>

          {/* Odometer entries */}
          <div className="p-3 bg-[#200a16] rounded-xl border border-[#381123] space-y-2">
            <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">
              Odômetro do Veículo (Opcional)
            </span>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] text-slate-400 mb-0.5">Km Inicial</label>
                <input
                  type="number"
                  value={startKm}
                  onChange={e => handleOdometerChange(e.target.value, endKm)}
                  placeholder="Ex: 42150"
                  className="w-full text-xs px-2 py-1.5 rounded-lg border border-[#381123] bg-[#280c1d] text-slate-100 placeholder:text-slate-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-0.5">Km Final</label>
                <input
                  type="number"
                  value={endKm}
                  onChange={e => handleOdometerChange(startKm, e.target.value)}
                  placeholder="Ex: 42245"
                  className="w-full text-xs px-2 py-1.5 rounded-lg border border-[#381123] bg-[#280c1d] text-slate-100 placeholder:text-slate-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-300 mb-0.5">Distância (Km) *</label>
                <input
                  type="number"
                  step="0.1"
                  required
                  value={distanceKm}
                  onChange={e => setDistanceKm(e.target.value)}
                  className="w-full text-xs font-bold px-2 py-1.5 rounded-lg border border-[#381123] bg-[#280c1d] text-[#f4728f] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Total Preview */}
          <div className="p-3.5 bg-[#821a36]/20 rounded-xl border border-[#a32247]/30 flex items-center justify-between">
            <div>
              <span className="text-xs text-rose-200 font-medium">Reembolso Calculado:</span>
              <p className="text-xs text-rose-300/80">
                {distanceKm || 0} km × R$ {parseFloat(ratePerKm || '0').toFixed(2)}/km
              </p>
            </div>
            <div className="text-right">
              <span className="text-lg font-extrabold text-[#f4728f]">
                R$ {calculatedTotal.toFixed(2)}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Motivo do Deslocamento
            </label>
            <input
              type="text"
              value={purpose}
              onChange={e => setPurpose(e.target.value)}
              placeholder="Ex: Visita a clientes industriais na região metropolitana"
              className="w-full text-xs px-3 py-2 rounded-xl border border-[#381123] bg-[#280c1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#a32247]"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#381123]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-300 bg-[#280c1d] hover:bg-[#341026] border border-[#381123] rounded-xl transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#821a36] to-[#a32247] hover:from-[#961e3f] hover:to-[#ba2752] text-white text-xs font-bold shadow-md shadow-[#821a36]/30 transition-all cursor-pointer"
            >
              Salvar Deslocamento
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
