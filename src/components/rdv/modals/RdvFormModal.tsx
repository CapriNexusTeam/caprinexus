// src/components/rdv/modals/RdvFormModal.tsx
// Modal de Criação e Edição de Relatório de Viagem (RDV) - CAPRI NEXUS

import React, { useState, useEffect, useMemo } from 'react';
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
  ShieldCheck,
  Plus
} from 'lucide-react';
import { 
  RdvRecord, 
  RdvPixType, 
  RDV_PIX_TYPES, 
  RdvVehicleType,
  RdvMotivoItem
} from '../types/rdv';
import { Collaborator } from '../../horasExtras/types';
import { 
  getLocalDateStr, 
  loadStoredRdvMotivos, 
  addOrGetRdvMotivo,
  findCollaboratorForUser 
} from '../services/rdvService';
import { isMasterAdmin, hasPermission } from '../../../rbac';
import { auth } from '../../../services/firebaseConfig';

interface RdvFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (record: RdvRecord, updateColabPix?: { collaboratorId: string; pixType: string; pixKey: string }, editReason?: string) => Promise<void>;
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
  const hojeStr = getLocalDateStr();

  // 1. Identificação de privilégios de Administrador / Gestão Operacional
  const isAdmin = useMemo(() => {
    if (!currentUser) return false;
    const role = String(currentUser.role || '').toLowerCase().trim();
    return Boolean(
      role === 'admin' ||
      role === 'administrador' ||
      role === 'manutencao' ||
      role === 'control' ||
      role === 'controladoria' ||
      currentUser.isMaster === true ||
      isMasterAdmin(currentUser) ||
      hasPermission(currentUser, 'rdv', 'create') ||
      hasPermission(currentUser, 'rdv', 'edit')
    );
  }, [currentUser]);

  // Lista de colaboradores ativos ordenados alfabeticamente
  const activeCollaborators = useMemo(() => {
    return (collaborators || [])
      .filter(c => c.status !== 'Inativo' && c.name?.trim())
      .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'pt-BR'));
  }, [collaborators]);

  // Identificação automática do Colaborador vinculado ao usuário logado (padrão)
  const defaultLinkedCollaborator = useMemo<Collaborator | null>(() => {
    if (initialRecord && initialRecord.collaboratorId) {
      const found = collaborators.find(c => c.id === initialRecord.collaboratorId);
      if (found) return found;
      return {
        id: initialRecord.collaboratorId,
        name: initialRecord.collaboratorName,
        role: initialRecord.collaboratorRole || 'Colaborador',
        pixType: initialRecord.pixType,
        pixKey: initialRecord.pixKey
      } as Collaborator;
    }
    return findCollaboratorForUser(currentUser, collaborators);
  }, [currentUser, collaborators, initialRecord]);

  // Seleção de colaborador (para administradores escolherem qualquer colaborador ativo)
  const [selectedCollaboratorId, setSelectedCollaboratorId] = useState<string>(() => {
    if (initialRecord?.collaboratorId) return initialRecord.collaboratorId;
    if (defaultLinkedCollaborator?.id) return defaultLinkedCollaborator.id;
    return '';
  });

  useEffect(() => {
    if (initialRecord?.collaboratorId) {
      setSelectedCollaboratorId(initialRecord.collaboratorId);
    } else if (defaultLinkedCollaborator?.id && !selectedCollaboratorId) {
      setSelectedCollaboratorId(defaultLinkedCollaborator.id);
    }
  }, [defaultLinkedCollaborator, initialRecord]);

  // Colaborador efetivo para o lançamento
  const effectiveCollaborator = useMemo<Collaborator | null>(() => {
    if (isAdmin) {
      if (selectedCollaboratorId) {
        const found = collaborators.find(c => c.id === selectedCollaboratorId);
        if (found) return found;
      }
      return defaultLinkedCollaborator;
    }
    return defaultLinkedCollaborator;
  }, [isAdmin, selectedCollaboratorId, collaborators, defaultLinkedCollaborator]);

  // 2. Catálogo de Motivos dinâmico
  const [motivosCatalogo, setMotivosCatalogo] = useState<RdvMotivoItem[]>(() => {
    return loadStoredRdvMotivos();
  });
  const motivosAtivos = useMemo(() => motivosCatalogo.filter(m => m.active), [motivosCatalogo]);

  // Estados dos campos
  const [date, setDate] = useState(initialRecord?.date || hojeStr);
  const [destination, setDestination] = useState(initialRecord?.destination || '');
  const [distanceKm, setDistanceKm] = useState<string>(
    initialRecord?.distanceKm !== undefined ? String(initialRecord.distanceKm) : ''
  );
  
  // Veículo próprio estritamente Carro ou Moto
  const [vehicleType, setVehicleType] = useState<RdvVehicleType>(
    initialRecord?.vehicleType === 'Moto' || initialRecord?.vehicle?.toLowerCase().includes('moto')
      ? 'Moto'
      : 'Carro'
  );

  // Motivo da viagem
  const [selectedReason, setSelectedReason] = useState<string>(() => {
    if (initialRecord?.reason) return initialRecord.reason;
    return motivosAtivos.length > 0 ? motivosAtivos[0].name : 'Visita técnica';
  });
  const [isCustomReason, setIsCustomReason] = useState<boolean>(false);
  const [customReasonText, setCustomReasonText] = useState<string>('');

  // Justificativa obrigatória em caso de edição
  const [editReason, setEditReason] = useState<string>('');
  const [confirmEditStep, setConfirmEditStep] = useState<boolean>(false);

  // Observações e PIX
  const [notes, setNotes] = useState(initialRecord?.notes || '');
  const [pixType, setPixType] = useState<RdvPixType>(
    initialRecord?.pixType || effectiveCollaborator?.pixType || 'CPF'
  );
  const [pixKey, setPixKey] = useState(
    initialRecord?.pixKey || effectiveCollaborator?.pixKey || ''
  );
  const [salvarPixNoCadastro, setSalvarPixNoCadastro] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  // Troca de colaborador por administrador atualiza dados de PIX automaticamente
  const handleCollaboratorSelect = (colabId: string) => {
    setSelectedCollaboratorId(colabId);
    const chosen = collaborators.find(c => c.id === colabId);
    if (chosen) {
      if (chosen.pixType) setPixType(chosen.pixType as RdvPixType);
      if (chosen.pixKey) setPixKey(chosen.pixKey);
    }
  };

  // Ao montar ou mudar colaborador efetivo, atualiza dados de PIX caso não seja edição com PIX prévio
  useEffect(() => {
    if (!initialRecord && effectiveCollaborator) {
      if (effectiveCollaborator.pixType) setPixType(effectiveCollaborator.pixType as RdvPixType);
      if (effectiveCollaborator.pixKey) setPixKey(effectiveCollaborator.pixKey);
    }
  }, [effectiveCollaborator, initialRecord]);

  const handleReasonSelectChange = (val: string) => {
    if (val === '__OUTRO__') {
      setIsCustomReason(true);
      setSelectedReason('Outro');
    } else {
      setIsCustomReason(false);
      setSelectedReason(val);
    }
  };

  const handlePreSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!isAdmin && !effectiveCollaborator) {
      setErrorMsg('Seu usuário não está vinculado a um colaborador cadastrado. O lançamento não pode ser realizado.');
      return;
    }

    if (isAdmin && !effectiveCollaborator) {
      setErrorMsg('Selecione um colaborador para registrar este relatório de viagem.');
      return;
    }

    const kmNum = parseFloat(distanceKm.replace(',', '.'));
    if (isNaN(kmNum) || kmNum <= 0) {
      setErrorMsg('Informe uma quilometragem válida maior que zero.');
      return;
    }

    if (!destination.trim()) {
      setErrorMsg('O endereço ou destino da viagem é obrigatório.');
      return;
    }

    if (isCustomReason && !customReasonText.trim()) {
      setErrorMsg('Por favor, informe o nome do novo motivo da viagem.');
      return;
    }

    if (isEditing && !editReason.trim()) {
      setErrorMsg('O motivo / justificativa da alteração é obrigatório ao editar um RDV.');
      return;
    }

    // Se estiver editando, exige confirmação formal antes de salvar
    if (isEditing) {
      setConfirmEditStep(true);
      return;
    }

    // Se for novo, prossegue direto
    executeSave();
  };

  const executeSave = async () => {
    setIsSubmitting(true);
    setErrorMsg('');

    try {
      const kmNum = parseFloat(distanceKm.replace(',', '.'));
      const nowIso = new Date().toISOString();
      const currentUserName = currentUser?.username || currentUser?.name || currentUser?.email?.split('@')[0] || 'Usuário';
      const currentUserId = auth.currentUser?.uid || currentUser?.id || currentUser?.uid || '';

      // 1. Resolução do motivo
      let finalReasonName = selectedReason;
      let finalMotivoId = '';

      if (isCustomReason && customReasonText.trim()) {
        const novoMotivo = addOrGetRdvMotivo(customReasonText.trim(), currentUserName);
        finalReasonName = novoMotivo.name;
        finalMotivoId = novoMotivo.id;
        // Atualiza estado local de catálogo
        setMotivosCatalogo(loadStoredRdvMotivos());
      } else {
        const matched = motivosCatalogo.find(m => m.name.toLowerCase() === selectedReason.toLowerCase());
        if (matched) {
          finalMotivoId = matched.id;
        }
      }

      const colabId = effectiveCollaborator?.id || 'SEM_ID';
      const colabName = effectiveCollaborator?.name || (initialRecord?.collaboratorName || 'Colaborador');

      const finalRecord: RdvRecord = {
        id: initialRecord?.id || `rdv-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
        numRdv: initialRecord?.numRdv || '', // preenchido pelo serviço na criação
        date,
        collaboratorId: colabId,
        collaboratorName: colabName,
        collaboratorRole: effectiveCollaborator?.role || initialRecord?.collaboratorRole,
        collaboratorDepartment: effectiveCollaborator?.department || initialRecord?.collaboratorDepartment,
        destination: destination.trim(),
        distanceKm: kmNum,
        vehicleOwnership: 'PROPRIO',
        vehicleType,
        vehicle: `${vehicleType} (Veículo Próprio)`,
        motivoId: finalMotivoId || undefined,
        reason: finalReasonName,
        notes: notes.trim() || undefined,
        pixType: pixKey.trim() ? pixType : undefined,
        pixKey: pixKey.trim() || undefined,
        paymentStatus: initialRecord?.paymentStatus || 'PENDING_PAYMENT',
        createdAt: initialRecord?.createdAt || nowIso,
        createdBy: initialRecord?.createdBy || currentUserName,
        criadoPorUsuarioId: initialRecord?.criadoPorUsuarioId || currentUserId || undefined,
        createdByUserId: initialRecord?.createdByUserId || currentUserId || undefined,
        updatedAt: isEditing ? nowIso : undefined,
        updatedBy: isEditing ? currentUserName : undefined,
        paidAt: initialRecord?.paidAt,
        paidBy: initialRecord?.paidBy,
        auditTrail: initialRecord?.auditTrail || []
      };

      const updateColabPix = salvarPixNoCadastro && colabId && pixKey.trim()
        ? { collaboratorId: colabId, pixType: String(pixType), pixKey: pixKey.trim() }
        : undefined;

      await onSave(finalRecord, updateColabPix, isEditing ? editReason.trim() : undefined);
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Falha ao salvar relatório de viagem.');
      setConfirmEditStep(false);
    } finally {
      setIsSubmitting(false);
    }
  };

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
                  <span className="font-mono text-teal-600 dark:text-teal-400 bg-teal-500/10 px-2 py-0.5 rounded text-xs border border-teal-500/20 font-black">
                    {initialRecord.numRdv}
                  </span>
                )}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Operações Manutenção • Deslocamento com veículo próprio e controle financeiro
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

        {/* Formulário Principal */}
        <form onSubmit={handlePreSubmit} className="p-6 space-y-5 overflow-y-auto">
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Alerta de bloqueio caso o usuário comum não possua colaborador vinculado */}
          {!isAdmin && !effectiveCollaborator && !isEditing && (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200 text-xs flex items-start gap-3">
              <AlertCircle className="w-5 h-5 shrink-0 text-amber-500 mt-0.5" />
              <div>
                <p className="font-bold">Seu usuário não está vinculado a um colaborador cadastrado.</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Para realizar lançamentos de viagem, certifique-se de que seu usuário possua um cadastro ativo correspondente no módulo de Gestão de Colaboradores.
                </p>
              </div>
            </div>
          )}

          {/* Banner informativo para perfil Administrador */}
          {isAdmin && !isEditing && (
            <div className="p-3 rounded-xl bg-teal-500/10 border border-teal-500/30 text-teal-800 dark:text-teal-200 text-xs flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                <span className="font-semibold">Modo Administrador: Selecione o colaborador para este lançamento de viagem.</span>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-teal-500/20 text-teal-700 dark:text-teal-300 font-bold">
                Liberado
              </span>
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
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                  <span>Colaborador *</span>
                </span>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                  isAdmin && !isEditing
                    ? 'text-teal-600 dark:text-teal-400 bg-teal-500/10'
                    : 'text-teal-600 dark:text-teal-400 bg-teal-500/10'
                }`}>
                  {isAdmin && !isEditing ? 'Seleção Liberada' : 'Automático'}
                </span>
              </label>

              {isAdmin && !isEditing ? (
                <select
                  value={selectedCollaboratorId}
                  onChange={(e) => handleCollaboratorSelect(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-teal-500 font-semibold cursor-pointer"
                >
                  <option value="">Selecione o colaborador...</option>
                  {activeCollaborators.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.name}{c.role ? ` (${c.role})` : ''}{c.department ? ` - ${c.department}` : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  readOnly
                  value={effectiveCollaborator ? `${effectiveCollaborator.name}${effectiveCollaborator.role ? ` (${effectiveCollaborator.role})` : ''}` : 'Seu usuário não está vinculado a um colaborador'}
                  className={`w-full px-3 py-2 rounded-xl border text-sm font-semibold cursor-not-allowed select-none ${
                    effectiveCollaborator
                      ? 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200'
                      : 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400'
                  }`}
                />
              )}
            </div>
          </div>

          {/* Linha 2: Veículo Próprio (Carro ou Moto) */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Car className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                <span>Veículo Próprio *</span>
              </span>
              <span className="text-[10px] text-slate-400 font-medium">
                Deslocamento exclusivamente com veículo particular
              </span>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setVehicleType('Carro')}
                className={`p-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer select-none ${
                  vehicleType === 'Carro'
                    ? 'bg-teal-600 text-white border-teal-600 shadow-md shadow-teal-600/20 ring-2 ring-teal-500/30'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:border-slate-400'
                }`}
              >
                <Car size={18} />
                <span>Carro (Veículo Próprio)</span>
              </button>

              <button
                type="button"
                onClick={() => setVehicleType('Moto')}
                className={`p-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer select-none ${
                  vehicleType === 'Moto'
                    ? 'bg-teal-600 text-white border-teal-600 shadow-md shadow-teal-600/20 ring-2 ring-teal-500/30'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:border-slate-400'
                }`}
              >
                <Navigation size={18} />
                <span>Moto (Veículo Próprio)</span>
              </button>
            </div>
          </div>

          {/* Linha 3: Destino e Quilometragem */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                <span>Destino / Endereço Completo *</span>
              </label>
              <input
                type="text"
                required
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="Ex: Fazenda Santa Maria, Escritório Central, etc."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-teal-500 font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                <Navigation className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                <span>Km Total (Ida e Volta) *</span>
              </label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                required
                value={distanceKm}
                onChange={(e) => setDistanceKm(e.target.value)}
                placeholder="Ex: 45.5"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-teal-500 font-mono"
              />
            </div>
          </div>

          {/* Linha 4: Motivo da Viagem (Catálogo Mestre + Outro) */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                <span>Motivo da Viagem *</span>
              </span>
              <span className="text-[10px] text-slate-400">
                Catálogo mestre dinâmico
              </span>
            </label>

            <select
              value={isCustomReason ? '__OUTRO__' : selectedReason}
              onChange={(e) => handleReasonSelectChange(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-teal-500 font-medium"
            >
              {motivosAtivos.map(m => (
                <option key={m.id} value={m.name}>
                  {m.name}
                </option>
              ))}
              <option value="__OUTRO__">Outro (cadastrar novo motivo)...</option>
            </select>

            {isCustomReason && (
              <div className="pt-1 animate-fadeIn">
                <input
                  type="text"
                  required
                  value={customReasonText}
                  onChange={(e) => setCustomReasonText(e.target.value)}
                  placeholder="Digite o novo motivo da viagem..."
                  className="w-full px-3 py-2 rounded-xl border border-teal-500 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-teal-500 font-medium shadow-xs"
                />
                <p className="text-[10px] text-teal-600 dark:text-teal-400 mt-1 flex items-center gap-1">
                  <Check size={11} />
                  <span>Este novo motivo será salvo automaticamente no catálogo mestre.</span>
                </p>
              </div>
            )}
          </div>

          {/* Linha 5: Dados de Pagamento (PIX) */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                <span>Chave PIX para Reembolso</span>
              </span>
              <span className="text-[10px] text-slate-400">
                Opcional ou preenchimento automático
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <select
                  value={pixType}
                  onChange={(e) => setPixType(e.target.value as RdvPixType)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs outline-none focus:ring-2 focus:ring-teal-500 font-medium"
                >
                  {RDV_PIX_TYPES.map(t => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <input
                  type="text"
                  value={pixKey}
                  onChange={(e) => setPixKey(e.target.value)}
                  placeholder="Informe a chave PIX..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs outline-none focus:ring-2 focus:ring-teal-500 font-mono"
                />
              </div>
            </div>

            {pixKey.trim() && effectiveCollaborator && (
              <label className="flex items-center gap-2 pt-1 text-xs text-slate-600 dark:text-slate-400 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={salvarPixNoCadastro}
                  onChange={(e) => setSalvarPixNoCadastro(e.target.checked)}
                  className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                />
                <span>Salvar ou atualizar esta chave PIX no cadastro oficial do colaborador</span>
              </label>
            )}
          </div>

          {/* Linha 6: Justificativa Obrigatória em caso de EDIÇÃO */}
          {isEditing && (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-2 animate-fadeIn">
              <label className="block text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-amber-500" />
                <span>Motivo / Justificativa da Alteração *</span>
              </label>
              <textarea
                required
                rows={2}
                value={editReason}
                onChange={(e) => setEditReason(e.target.value)}
                placeholder="Descreva o motivo desta retificação (alimentará a trilha de auditoria imutável)..."
                className="w-full px-3 py-2 rounded-xl border border-amber-400/50 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs outline-none focus:ring-2 focus:ring-amber-500"
              />
              <p className="text-[10px] text-amber-700 dark:text-amber-400">
                Obrigatório para conformidade e rastreabilidade contra alterações indevidas.
              </p>
            </div>
          )}

          {/* Linha 7: Observações gerais */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Observações Gerais (Opcional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Informações adicionais sobre o percurso, abastecimento, etc."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          {/* Rodapé / Ações */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold transition cursor-pointer"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={isSubmitting || (!isAdmin && !effectiveCollaborator && !isEditing) || (isAdmin && !effectiveCollaborator && !isEditing)}
              className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-bold shadow-md shadow-teal-600/20 transition flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed"
            >
              <Save size={15} />
              <span>{isSubmitting ? 'Salvando...' : isEditing ? 'Salvar Alterações' : 'Registrar RDV'}</span>
            </button>
          </div>
        </form>

        {/* Modal interno de Confirmação Formal de Edição */}
        {confirmEditStep && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-fadeIn">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 animate-scaleUp">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-500 border border-amber-500/30">
                  <AlertCircle size={22} />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Confirma a alteração deste RDV?
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {initialRecord?.numRdv} • As alterações serão registradas no histórico
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs space-y-1">
                <p className="font-semibold text-slate-700 dark:text-slate-300">Justificativa informada:</p>
                <p className="italic text-slate-600 dark:text-slate-400">"{editReason}"</p>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setConfirmEditStep(false)}
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={executeSave}
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs shadow-md transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Check size={14} />
                  <span>{isSubmitting ? 'Gravando...' : 'Confirmar Alteração'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
