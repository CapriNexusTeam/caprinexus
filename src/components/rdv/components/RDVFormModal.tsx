import React, { useState, useEffect } from 'react';
import { X, Plane, Calendar, MapPin, DollarSign, Building2, User } from 'lucide-react';
import { RDVReport, RDVStatus } from '../types/rdv';
import { StorageService } from '../services/storage';
import { useToast } from './Toast';

interface RDVFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (rdv: RDVReport) => void;
  editingRdv?: RDVReport | null;
}

export const RDVFormModal: React.FC<RDVFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingRdv
}) => {
  const { toast } = useToast();
  const policy = StorageService.getPolicy();
  const activeUser = StorageService.getActiveUser();

  const [title, setTitle] = useState('');
  const [destination, setDestination] = useState('');
  const [purpose, setPurpose] = useState('');
  const [employeeName, setEmployeeName] = useState(activeUser.name);
  const [employeeEmail, setEmployeeEmail] = useState(activeUser.email);
  const [department, setDepartment] = useState(activeUser.department);
  const [project, setProject] = useState('');
  const [departureDate, setDepartureDate] = useState(new Date().toISOString().split('T')[0]);
  const [returnDate, setReturnDate] = useState(new Date().toISOString().split('T')[0]);
  const [advanceAmount, setAdvanceAmount] = useState('0');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (editingRdv) {
      setTitle(editingRdv.title);
      setDestination(editingRdv.destination);
      setPurpose(editingRdv.purpose);
      setEmployeeName(editingRdv.employeeName);
      setEmployeeEmail(editingRdv.employeeEmail);
      setDepartment(editingRdv.department);
      setProject(editingRdv.project || '');
      setDepartureDate(editingRdv.departureDate);
      setReturnDate(editingRdv.returnDate);
      setAdvanceAmount(editingRdv.advanceAmount.toString());
      setNotes(editingRdv.notes || '');
    } else {
      setTitle('');
      setDestination('');
      setPurpose('');
      setEmployeeName(activeUser.name);
      setEmployeeEmail(activeUser.email);
      setDepartment(activeUser.department);
      setProject('');
      setDepartureDate(new Date().toISOString().split('T')[0]);
      setReturnDate(new Date().toISOString().split('T')[0]);
      setAdvanceAmount('0');
      setNotes('');
    }
  }, [editingRdv, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim() || !destination.trim()) {
      toast({
        type: 'warning',
        title: 'Campos obrigatórios',
        description: 'Informe o título e o destino da viagem.'
      });
      return;
    }

    if (new Date(returnDate) < new Date(departureDate)) {
      toast({
        type: 'warning',
        title: 'Datas inválidas',
        description: 'A data de retorno não pode ser anterior à data de partida.'
      });
      return;
    }

    const numAdvance = parseFloat(advanceAmount.replace(',', '.')) || 0;

    const rdv: RDVReport = editingRdv
      ? {
          ...editingRdv,
          title: title.trim(),
          destination: destination.trim(),
          purpose: purpose.trim(),
          employeeName: employeeName.trim(),
          employeeEmail: employeeEmail.trim(),
          department,
          project: project.trim() || undefined,
          departureDate,
          returnDate,
          advanceAmount: numAdvance,
          notes: notes.trim() || undefined,
          updatedAt: new Date().toISOString()
        }
      : {
          id: `rdv-${Date.now()}`,
          code: `RDV-2026-${String(Math.floor(100 + Math.random() * 900))}`,
          title: title.trim(),
          destination: destination.trim(),
          purpose: purpose.trim(),
          employeeName: employeeName.trim(),
          employeeEmail: employeeEmail.trim(),
          department,
          project: project.trim() || undefined,
          departureDate,
          returnDate,
          status: 'Rascunho' as RDVStatus,
          advanceAmount: numAdvance,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          notes: notes.trim() || undefined,
          history: [
            {
              id: `hist-${Date.now()}`,
              date: new Date().toISOString(),
              user: employeeName,
              role: 'Colaborador',
              action: 'Criação do Relatório',
              comment: `RDV criado com adiantamento de R$ ${numAdvance.toFixed(2)}`
            }
          ]
        };

    onSave(rdv);
    toast({
      type: 'success',
      title: editingRdv ? 'RDV atualizado com sucesso!' : 'Novo RDV criado!',
      description: `${rdv.code} — ${rdv.title}`
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/80 backdrop-blur-xs overflow-y-auto">
      <div className="bg-[#180812] rounded-2xl w-full max-w-2xl shadow-2xl border border-[#381123] overflow-hidden my-6 animate-in zoom-in-95">
        <div className="px-6 py-4 bg-[#14080e] border-b border-[#381123] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#821a36]/20 border border-[#a32247]/30 flex items-center justify-center text-[#f4728f]">
              <Plane className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">
                {editingRdv ? `Editar ${editingRdv.code}` : 'Criar Novo Relatório de Viagem (RDV)'}
              </h2>
              <p className="text-xs text-slate-400">
                Preencha as informações do deslocamento e adiantamento corporativo
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-2">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 bg-[#180812]">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Título / Motivo Resumido da Viagem *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="Ex: Visita Comercial e Alinhamento Técnico"
              className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-[#381123] bg-[#280c1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#a32247]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Destino (Cidade / UF) *
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
              <input
                type="text"
                required
                value={destination}
                onChange={e => setDestination(e.target.value)}
                placeholder="Ex: Belo Horizonte / MG"
                className="w-full text-sm pl-9 pr-3 py-2.5 rounded-xl border border-[#381123] bg-[#280c1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#a32247]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Data de Partida *
              </label>
              <input
                type="date"
                required
                value={departureDate}
                onChange={e => setDepartureDate(e.target.value)}
                className="w-full text-sm px-3 py-2 rounded-xl border border-[#381123] bg-[#280c1d] text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#a32247]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Data de Retorno *
              </label>
              <input
                type="date"
                required
                value={returnDate}
                onChange={e => setReturnDate(e.target.value)}
                className="w-full text-sm px-3 py-2 rounded-xl border border-[#381123] bg-[#280c1d] text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#a32247]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Colaborador Solicitante
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="text"
                  required
                  value={employeeName}
                  onChange={e => setEmployeeName(e.target.value)}
                  className="w-full text-sm pl-9 pr-3 py-2 rounded-xl border border-[#381123] bg-[#280c1d] text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#a32247]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Adiantamento Financeiro Recebido (R$)
              </label>
              <div className="relative">
                <span className="text-sm font-bold text-slate-500 absolute left-3 top-2">
                  R$
                </span>
                <input
                  type="text"
                  value={advanceAmount}
                  onChange={e => setAdvanceAmount(e.target.value)}
                  placeholder="0,00"
                  className="w-full text-sm font-bold pl-10 pr-3 py-2 rounded-xl border border-[#381123] bg-[#280c1d] focus:outline-none focus:ring-2 focus:ring-[#a32247] text-[#f4728f]"
                />
              </div>
              <span className="text-[11px] text-slate-400 mt-0.5 block">
                Valor prévio depositado pela empresa para custear a viagem
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Finalidade Detalhada da Viagem
            </label>
            <textarea
              rows={2}
              value={purpose}
              onChange={e => setPurpose(e.target.value)}
              placeholder="Descreva os objetivos, clientes visitados ou eventos participados..."
              className="w-full text-xs px-3 py-2 rounded-xl border border-[#381123] bg-[#280c1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#a32247]"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#381123]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-semibold text-slate-300 bg-[#280c1d] hover:bg-[#341026] border border-[#381123] rounded-xl transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#821a36] to-[#a32247] hover:from-[#961e3f] hover:to-[#ba2752] text-white text-xs font-bold shadow-md shadow-[#821a36]/30 transition-all cursor-pointer"
            >
              {editingRdv ? 'Salvar Alterações' : 'Criar Relatório de Viagem'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
