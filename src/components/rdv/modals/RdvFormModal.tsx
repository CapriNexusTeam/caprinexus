// src/components/rdv/modals/RdvFormModal.tsx
// Modal de Criação e Edição de Relatório de Viagem (RDV)

import React, { useState, useEffect } from 'react';
import { 
  X, 
  Car, 
  Calendar, 
  User, 
  MapPin, 
  Navigation, 
  FileText, 
  CreditCard, 
  Check, 
  AlertCircle, 
  Save, 
  Clock, 
  Building2 
} from 'lucide-react';
import { 
  RdvRecord, 
  RdvReason, 
  RDV_REASONS, 
  RdvPixType, 
  RDV_PIX_TYPES, 
  RDV_PAYMENT_STATUS_LABELS,
  RdvPaymentStatus 
} from '../types/rdv';
import { Collaborator } from '../../horasExtras/types';
import { getLocalDateStr, isUserAuthorizedForPayment } from '../services/rdvService';

interface RdvFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (record: RdvRecord, updateColabPix?: { collaboratorId: string; pixType: string; pixKey: string }) => Promise<void>;
  initialRecord?: RdvRecord | null;
  collaborators: Collaborator[];
  currentUser: any;
  existingRecords: RdvRecord[];
}

export const RdvFormModal: React.FC<RdvFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialRecord,
  collaborators,
  currentUser,
  existingRecords
}) => {
  if (!isOpen) return null;

  const isEditing = Boolean(initialRecord);
  const isAdmin = isUserAuthorizedForPayment(currentUser);
  const hojeStr = getLocalDateStr();

  // Estados dos campos
  const [date, setDate] = useState(initialRecord?.date || hojeStr);
  const [collaboratorId, setCollaboratorId] = useState(initialRecord?.collaboratorId || '');
  const [destination, setDestination] = useState(initialRecord?.destination || '');
  const [distanceKm, setDistanceKm] = useState<string>(
    initialRecord?.distanceKm !== undefined ? String(initialRecord.distanceKm) : ''
  );
  const [vehicle, setVehicle] = useState(initialRecord?.vehicle || '');
  const [reason, setReason] = useState<RdvReason | string>(initialRecord?.reason || 'Visita técnica');
  const [reasonDetails, setReasonDetails] = useState(initialRecord?.reasonDetails || '');
  const [notes, setNotes] = useState(initialRecord?.notes || '');
  const [pixType, setPixType] = useState<RdvPixType>(initialRecord?.pixType || 'CPF');
  const [pixKey, setPixKey] = useState(initialRecord?.pixKey || '');
  const [salvarPixNoCadastro, setSalvarPixNoCadastro] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<RdvPaymentStatus>(
    initialRecord?.paymentStatus || 'PENDING_PAYMENT'
  );

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Ao selecionar um colaborador, carrega automaticamente os dados de PIX vinculados
  const handleCollaboratorChange = (selectedId: string) => {
    setCollaboratorId(selectedId);
    const colab = collaborators.find(c => c.id === selectedId);
    if (colab) {
      if (colab.pixType) setPixType(colab.pixType as RdvPixType);
      if (colab.pixKey) setPixKey(colab.pixKey);
    }
  };

  // Se for nova ocorrência e ainda não selecionou colaborador, seleciona o primeiro por padrão
  useEffect(() => {
    if (!collaboratorId && collaborators.length > 0 && !isEditing) {
      const primeiro = collaborators[0];
      setCollaboratorId(primeiro.id);
      if (primeiro.pixType) setPixType(primeiro.pixType as RdvPixType);
      if (primeiro.pixKey) setPixKey(primeiro.pixKey);
    }
  }, [collaborators, collaboratorId, isEditing]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const kmNum = parseFloat(distanceKm.replace(',', '.'));
    if (isNaN(kmNum) || kmNum <= 0) {
      setErrorMsg('Informe uma quilometragem válida maior que zero.');
      return;
    }

    if (!destination.trim()) {
      setErrorMsg('O endereço ou destino da viagem é obrigatório.');
      return;
    }

    if (!vehicle.trim()) {
      setErrorMsg('Informe o veículo utilizado no deslocamento.');
      return;
    }

    const selectedColab = collaborators.find(c => c.id === collaboratorId);
    const colabName = selectedColab?.name || (initialRecord?.collaboratorName || 'Colaborador');

    setIsSubmitting(true);
    try {
      const nowIso = new Date().toISOString();
      const currentUserName = currentUser?.username || currentUser?.name || currentUser?.email?.split('@')[0] || 'Usuário';

      const finalRecord: RdvRecord = {
        id: initialRecord?.id || `rdv-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
        numRdv: initialRecord?.numRdv || '', // Será preenchido pelo serviço se novo
        date,
        collaboratorId,
        collaboratorName: colabName,
        collaboratorRole: selectedColab?.role || initialRecord?.collaboratorRole,
        collaboratorDepartment: selectedColab?.department || initialRecord?.collaboratorDepartment,
        destination: destination.trim(),
        distanceKm: kmNum,
        vehicle: vehicle.trim(),
        reason,
        reasonDetails: reason === 'Outro' ? reasonDetails.trim() : undefined,
        notes: notes.trim() || undefined,
        pixType: pixKey.trim() ? pixType : undefined,
        pixKey: pixKey.trim() || undefined,
        paymentStatus: isEditing && isAdmin ? paymentStatus : 'PENDING_PAYMENT',
        createdAt: initialRecord?.createdAt || nowIso,
        createdBy: initialRecord?.createdBy || currentUserName,
        updatedAt: isEditing ? nowIso : undefined,
        updatedBy: isEditing ? currentUserName : undefined,
        paidAt: initialRecord?.paidAt,
        paidBy: initialRecord?.paidBy
      };

      const updateColabPix = salvarPixNoCadastro && collaboratorId && pixKey.trim()
        ? { collaboratorId, pixType: String(pixType), pixKey: pixKey.trim() }
        : undefined;

      await onSave(finalRecord, updateColabPix);
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Falha ao salvar relatório de viagem.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const veiculosSugeridos = [
    'Fiat Strada - Placa FTR-1020',
    'VW Saveiro - Placa SAV-3040',
    'Toyota Hilux - Placa HLX-5060',
    'Veículo Próprio / Particular',
    'Veículo Locado / Terceirizado'
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-xs animate-fadeIn overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-2xl w-full my-6 overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Cabeçalho do Modal */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/60 shrink-0">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded-xl bg-teal-600 text-white shadow-sm">
              <Car className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>{isEditing ? 'Editar Relatório de Viagem' : 'Novo Relatório de Viagem (RDV)'}</span>
                {initialRecord?.numRdv && (
                  <span className="font-mono text-teal-600 dark:text-teal-400 bg-teal-500/10 px-2 py-0.5 rounded text-xs border border-teal-500/20">
                    {initialRecord.numRdv}
                  </span>
                )}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Operações Manutenção • Lançamento de deslocamento e controle financeiro
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Formulário */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Linha 1: Data e Colaborador */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                <span>Data da Viagem *</span>
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-teal-500 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                <span>Colaborador (Base Oficial) *</span>
              </label>
              <select
                required
                value={collaboratorId}
                onChange={(e) => handleCollaboratorChange(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-teal-500 font-medium"
              >
                {collaborators.length === 0 ? (
                  <option value="">Nenhum colaborador encontrado</option>
                ) : (
                  collaborators.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.role ? `(${c.role})` : ''}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          {/* Linha 2: Destino e Quilometragem */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                <span>Endereço / Destino *</span>
              </label>
              <input
                type="text"
                required
                placeholder="Ex: Rua das Flores, 120 - Varginha/MG"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-teal-500 font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                <Navigation className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                <span>Quilômetros (Ida + Volta) *</span>
              </label>
              <div className="relative">
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  required
                  placeholder="Ex: 45.0"
                  value={distanceKm}
                  onChange={(e) => setDistanceKm(e.target.value)}
                  className="w-full px-3 py-2 pr-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-teal-500 font-mono font-bold"
                />
                <span className="absolute right-3 top-2.5 text-xs font-bold text-slate-400 pointer-events-none">
                  km
                </span>
              </div>
            </div>
          </div>

          {/* Linha 3: Veículo e Motivo */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                <Car className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                <span>Veículo Utilizado *</span>
              </label>
              <input
                type="text"
                required
                list="veiculos-lista-sugestoes"
                placeholder="Selecione ou digite o veículo..."
                value={vehicle}
                onChange={(e) => setVehicle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-teal-500 font-medium"
              />
              <datalist id="veiculos-lista-sugestoes">
                {veiculosSugeridos.map(v => (
                  <option key={v} value={v} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                <span>Motivo da Viagem *</span>
              </label>
              <select
                required
                value={reason}
                onChange={(e) => setReason(e.target.value as RdvReason)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-teal-500 font-medium"
              >
                {RDV_REASONS.map(r => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
          </div>

          {reason === 'Outro' && (
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Detalhamento do Motivo *
              </label>
              <input
                type="text"
                required
                placeholder="Especifique o motivo do deslocamento..."
                value={reasonDetails}
                onChange={(e) => setReasonDetails(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          )}

          {/* Linha 4: Chave PIX e Tipo */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                <span>Chave PIX para Pagamento / Reembolso</span>
              </span>
              <span className="text-[11px] text-slate-400">Vinculada ao colaborador</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                  Tipo de Chave
                </label>
                <select
                  value={pixType}
                  onChange={(e) => setPixType(e.target.value as RdvPixType)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs outline-none focus:ring-2 focus:ring-teal-500"
                >
                  {RDV_PIX_TYPES.map(t => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                  Chave PIX (Informada ou Cadastrada)
                </label>
                <input
                  type="text"
                  placeholder="Informe a chave PIX do colaborador..."
                  value={pixKey}
                  onChange={(e) => setPixKey(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs outline-none focus:ring-2 focus:ring-teal-500 font-mono"
                />
              </div>
            </div>

            {pixKey.trim() && (
              <label className="flex items-center gap-2 pt-1 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={salvarPixNoCadastro}
                  onChange={(e) => setSalvarPixNoCadastro(e.target.checked)}
                  className="rounded text-teal-600 focus:ring-teal-500 border-slate-300"
                />
                <span>Salvar/atualizar esta chave PIX no cadastro do colaborador para futuras viagens</span>
              </label>
            )}
          </div>

          {/* Linha 5: Observações */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Observações Complementares (Opcional)
            </label>
            <textarea
              rows={2}
              placeholder="Detalhes adicionais sobre a viagem, caronas, ocorrências ou justificativas..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          {/* Status Financeiro Inicial / Edição */}
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <div>
                <span className="font-bold text-slate-900 dark:text-white block">Status Financeiro:</span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {!isEditing 
                    ? 'Novo RDV inicia automaticamente como "Pendente para pagamento".'
                    : 'Alteração para "Pago" é restrita a administradores autorizados.'}
                </span>
              </div>
            </div>
            
            <span className="px-2.5 py-1 rounded-full font-bold text-[11px] bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
              {RDV_PAYMENT_STATUS_LABELS[paymentStatus]}
            </span>
          </div>

          {/* Botões do Rodapé */}
          <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold transition cursor-pointer"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 transition shadow-sm cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{isSubmitting ? 'Salvando...' : (isEditing ? 'Salvar Alterações' : 'Lançar Viagem')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

