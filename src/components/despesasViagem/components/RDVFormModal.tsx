import React, { useState, useEffect, useRef, useMemo } from 'react';
import { X, Plane, Calendar, MapPin, DollarSign, Building2, User, Users, Search, Plus, Check, ChevronDown, ChevronUp } from 'lucide-react';
import { RDVReport, RDVStatus, RDVParticipant } from '../types/rdv';
import { StorageService } from '../services/storage';
import { useToast } from './Toast';
import { useData } from '../../../context/DataContext';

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

  // Usuários do sistema CapriNexus
  let systemUsers: any[] = [];
  try {
    const dataContext = useData();
    systemUsers = dataContext?.users || [];
  } catch (_) {}

  const departureInputRef = useRef<HTMLInputElement>(null);
  const returnInputRef = useRef<HTMLInputElement>(null);
  const participantSearchRef = useRef<HTMLDivElement>(null);

  const [title, setTitle] = useState('');
  const [destination, setDestination] = useState('');
  const [route, setRoute] = useState('');
  const [purpose, setPurpose] = useState('');
  const [employeeName, setEmployeeName] = useState(activeUser.name);
  const [employeeEmail, setEmployeeEmail] = useState(activeUser.email);
  const [department, setDepartment] = useState(activeUser.department);
  const [costCenter, setCostCenter] = useState('');
  const [managerApprover, setManagerApprover] = useState('');
  const [pixKey, setPixKey] = useState('');
  const [project, setProject] = useState('');
  const [departureDate, setDepartureDate] = useState(new Date().toISOString().split('T')[0]);
  const [returnDate, setReturnDate] = useState(new Date().toISOString().split('T')[0]);
  const [advanceAmount, setAdvanceAmount] = useState('0');
  const [notes, setNotes] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Participantes da viagem
  const [participants, setParticipants] = useState<RDVParticipant[]>([]);
  const [participantSearch, setParticipantSearch] = useState('');
  const [isSearchingParticipants, setIsSearchingParticipants] = useState(false);

  // Lista unificada e desduplicada de usuários disponíveis para seleção
  const availableUsers = useMemo(() => {
    const list: Array<{ name: string; email: string; department?: string; role?: string }> = [];
    const seen = new Set<string>();

    systemUsers.forEach(u => {
      if (u.email && !seen.has(u.email.toLowerCase().trim())) {
        seen.add(u.email.toLowerCase().trim());
        list.push({
          name: u.name || u.email.split('@')[0],
          email: u.email.toLowerCase().trim(),
          department: u.department || 'Geral',
          role: u.role
        });
      }
    });

    const rdvUsers = StorageService.getUsers();
    rdvUsers.forEach(u => {
      if (u.email && !seen.has(u.email.toLowerCase().trim())) {
        seen.add(u.email.toLowerCase().trim());
        list.push({
          name: u.name || u.email.split('@')[0],
          email: u.email.toLowerCase().trim(),
          department: u.department || 'Geral',
          role: u.role
        });
      }
    });

    return list.sort((a, b) => a.name.localeCompare(b.name));
  }, [systemUsers]);

  // Filtro de busca de participantes
  const filteredAvailableUsers = useMemo(() => {
    if (!participantSearch.trim()) return [];
    const term = participantSearch.toLowerCase().trim();
    return availableUsers.filter(u =>
      u.name.toLowerCase().includes(term) || u.email.toLowerCase().includes(term)
    ).slice(0, 8);
  }, [availableUsers, participantSearch]);

  // Fechar dropdown ao clicar fora
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (participantSearchRef.current && !participantSearchRef.current.contains(e.target as Node)) {
        setIsSearchingParticipants(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const currentActiveUser = StorageService.getActiveUser();

    if (editingRdv) {
      setTitle(editingRdv.title);
      setDestination(editingRdv.destination);
      setRoute(editingRdv.route || '');
      setPurpose(editingRdv.purpose);
      setEmployeeName(editingRdv.employeeName);
      setEmployeeEmail(editingRdv.employeeEmail);
      setDepartment(editingRdv.department);
      setCostCenter(editingRdv.costCenter || '');
      setManagerApprover(editingRdv.managerApprover || '');
      setPixKey(editingRdv.pixKey || '');
      setProject(editingRdv.project || '');
      setDepartureDate(editingRdv.departureDate);
      setReturnDate(editingRdv.returnDate);
      setAdvanceAmount(editingRdv.advanceAmount.toString());
      setNotes(editingRdv.notes || '');
      setParticipants(StorageService.getRDVParticipants(editingRdv));
    } else {
      setTitle('');
      setDestination('');
      setRoute('');
      setPurpose('');
      setEmployeeName(currentActiveUser.name);
      setEmployeeEmail(currentActiveUser.email);
      setDepartment(currentActiveUser.department);
      setCostCenter(currentActiveUser.department || '');
      setManagerApprover('');
      setPixKey('');
      setProject('');
      setDepartureDate(new Date().toISOString().split('T')[0]);
      setReturnDate(new Date().toISOString().split('T')[0]);
      setAdvanceAmount('0');
      setNotes('');
      // Criador é inserido automaticamente como responsável e participante inicial
      setParticipants([
        {
          name: currentActiveUser.name,
          email: currentActiveUser.email,
          department: currentActiveUser.department,
          role: currentActiveUser.role,
          isCreator: true,
          joinedAt: new Date().toISOString()
        }
      ]);
    }
  }, [editingRdv, isOpen]);

  const handleAddParticipant = (userToAdd: { name: string; email: string; department?: string; role?: string }) => {
    const cleanEmail = userToAdd.email.toLowerCase().trim();
    if (participants.some(p => p.email.toLowerCase().trim() === cleanEmail)) {
      toast({
        type: 'warning',
        title: 'Participante já incluso',
        description: `${userToAdd.name} já faz parte desta viagem.`
      });
      return;
    }

    setParticipants(prev => [
      ...prev,
      {
        name: userToAdd.name,
        email: cleanEmail,
        department: userToAdd.department,
        role: userToAdd.role,
        isCreator: false,
        joinedAt: new Date().toISOString()
      }
    ]);
    setParticipantSearch('');
    setIsSearchingParticipants(false);
  };

  const handleRemoveParticipant = (emailToRemove: string) => {
    const cleanEmail = emailToRemove.toLowerCase().trim();
    const target = participants.find(p => p.email.toLowerCase().trim() === cleanEmail);
    if (target?.isCreator) {
      toast({
        type: 'warning',
        title: 'Ação não permitida',
        description: 'O criador da viagem não pode ser removido da lista de participantes.'
      });
      return;
    }
    setParticipants(prev => prev.filter(p => p.email.toLowerCase().trim() !== cleanEmail));
  };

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
          route: route.trim() || destination.trim(),
          purpose: purpose.trim(),
          employeeName: employeeName.trim(),
          employeeEmail: employeeEmail.trim(),
          department,
          costCenter: costCenter.trim() || undefined,
          managerApprover: managerApprover.trim() || undefined,
          pixKey: pixKey.trim() || undefined,
          project: project.trim() || undefined,
          departureDate,
          returnDate,
          advanceAmount: numAdvance,
          notes: notes.trim() || undefined,
          participants,
          updatedAt: new Date().toISOString()
        }
      : {
          id: `rdv-${Date.now()}`,
          code: `RDV-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
          title: title.trim(),
          destination: destination.trim(),
          route: route.trim() || destination.trim(),
          purpose: purpose.trim(),
          employeeName: employeeName.trim(),
          employeeEmail: employeeEmail.trim(),
          department,
          costCenter: costCenter.trim() || undefined,
          managerApprover: managerApprover.trim() || undefined,
          pixKey: pixKey.trim() || undefined,
          project: project.trim() || undefined,
          departureDate,
          returnDate,
          advanceAmount: numAdvance,
          notes: notes.trim() || undefined,
          status: 'Rascunho',
          totalExpenses: 0,
          totalMileage: 0,
          netBalance: -numAdvance,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          participants,
          history: [
            {
              id: `hist-${Date.now()}`,
              date: new Date().toISOString(),
              user: activeUser.name,
              role: activeUser.role,
              action: 'Criação do Relatório',
              newStatus: 'Rascunho',
              comment: `Relatório de viagem criado com ${participants.length} participante(s).`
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-6 animate-in zoom-in-95">
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-850/80 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-500">
              <Plane className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editingRdv ? `Editar ${editingRdv.code}` : 'Criar Novo Relatório de Viagem (RDV)'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Preencha as informações do deslocamento e adiantamento corporativo
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-2 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 bg-white dark:bg-slate-900">
          {/* ETAPA 1: Dados Essenciais (Sempre visível) */}
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Destino Principal *
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    required
                    value={destination}
                    onChange={e => setDestination(e.target.value)}
                    placeholder="Ex: Belo Horizonte / MG"
                    className="w-full text-xs sm:text-sm pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Motivo / Título da Viagem *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder="Ex: Visita Comercial e Alinhamento Técnico"
                  className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Data de Partida *
                </label>
                <div
                  className="relative cursor-pointer"
                  onClick={() => {
                    try {
                      departureInputRef.current?.showPicker();
                    } catch (_) {
                      departureInputRef.current?.focus();
                    }
                  }}
                >
                  <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                  <input
                    ref={departureInputRef}
                    type="date"
                    required
                    value={departureDate}
                    onChange={e => setDepartureDate(e.target.value)}
                    onClick={e => {
                      try {
                        if ('showPicker' in e.currentTarget && typeof e.currentTarget.showPicker === 'function') {
                          e.currentTarget.showPicker();
                        }
                      } catch (_) {}
                    }}
                    className="w-full text-xs sm:text-sm pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 cursor-pointer"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Data de Retorno *
                </label>
                <div
                  className="relative cursor-pointer"
                  onClick={() => {
                    try {
                      returnInputRef.current?.showPicker();
                    } catch (_) {
                      returnInputRef.current?.focus();
                    }
                  }}
                >
                  <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                  <input
                    ref={returnInputRef}
                    type="date"
                    required
                    value={returnDate}
                    onChange={e => setReturnDate(e.target.value)}
                    onClick={e => {
                      try {
                        if ('showPicker' in e.currentTarget && typeof e.currentTarget.showPicker === 'function') {
                          e.currentTarget.showPicker();
                        }
                      } catch (_) {}
                    }}
                    className="w-full text-xs sm:text-sm pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 cursor-pointer"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Adiantamento (R$)
                </label>
                <div className="relative">
                  <span className="text-xs font-bold text-slate-400 dark:text-slate-500 absolute left-3 top-2.5">
                    R$
                  </span>
                  <input
                    type="text"
                    value={advanceAmount}
                    onChange={e => setAdvanceAmount(e.target.value)}
                    placeholder="0,00"
                    className="w-full text-xs sm:text-sm font-bold pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 text-rose-600 dark:text-rose-400"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* ETAPA 2: Acordeão Recolhido por Padrão (Configurações Contábeis e Participantes) */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50/60 dark:bg-slate-950/40">
            <button
              type="button"
              onClick={() => setShowAdvanced(prev => !prev)}
              className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-slate-100/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Building2 className="w-4 h-4 text-rose-500 shrink-0" />
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Configurações Contábeis e Participantes
                </span>
                <span className="hidden sm:inline text-[10px] font-medium text-slate-500 dark:text-slate-400 truncate">
                  · {costCenter || 'Centro de Custo padrão'} · {participants.length} participante(s)
                </span>
              </div>
              {showAdvanced ? (
                <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
              )}
            </button>

            {showAdvanced && (
              <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-4 bg-white dark:bg-slate-900 animate-in fade-in">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Colaborador Solicitante
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        required
                        value={employeeName}
                        onChange={e => setEmployeeName(e.target.value)}
                        className="w-full text-xs sm:text-sm pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Roteiro da Viagem
                    </label>
                    <input
                      type="text"
                      value={route}
                      onChange={e => setRoute(e.target.value)}
                      placeholder="Ex: Campinas → Congonhas → Betim"
                      className="w-full text-xs sm:text-sm px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Centro de Custo
                    </label>
                    <input
                      type="text"
                      value={costCenter}
                      onChange={e => setCostCenter(e.target.value)}
                      placeholder="Ex: Operações Betim"
                      className="w-full text-xs sm:text-sm px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Gestor Aprovador
                    </label>
                    <input
                      type="text"
                      value={managerApprover}
                      onChange={e => setManagerApprover(e.target.value)}
                      placeholder="Ex: Rogério Dias"
                      className="w-full text-xs sm:text-sm px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Chave PIX para Reembolso
                    </label>
                    <input
                      type="text"
                      value={pixKey}
                      onChange={e => setPixKey(e.target.value)}
                      placeholder="CPF, celular ou e-mail"
                      className="w-full text-xs sm:text-sm px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 font-mono"
                    />
                  </div>
                </div>

                {/* Participantes da Viagem */}
                <div ref={participantSearchRef} className="space-y-2.5 p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                      <Users className="w-4 h-4 text-rose-500" />
                      Participantes da viagem ({participants.length})
                    </label>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Acesso compartilhado e despesas individuais
                    </span>
                  </div>

                  {/* Input de busca e seleção de participantes */}
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={participantSearch}
                      onChange={e => {
                        setParticipantSearch(e.target.value);
                        setIsSearchingParticipants(true);
                      }}
                      onFocus={() => setIsSearchingParticipants(true)}
                      placeholder="Pesquisar colaborador por nome ou email..."
                      className="w-full text-xs pl-8 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-rose-500"
                    />

                    {/* Dropdown com resultados da busca */}
                    {isSearchingParticipants && participantSearch.trim().length > 0 && (
                      <div className="absolute left-0 right-0 top-full mt-1 z-30 max-h-48 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl divide-y divide-slate-100 dark:divide-slate-800">
                        {filteredAvailableUsers.length === 0 ? (
                          <div className="p-3 text-xs text-slate-400 text-center">
                            Nenhum colaborador encontrado para "{participantSearch}"
                          </div>
                        ) : (
                          filteredAvailableUsers.map(user => {
                            const isAlreadyAdded = participants.some(p => p.email.toLowerCase() === user.email.toLowerCase());
                            return (
                              <button
                                key={user.email}
                                type="button"
                                disabled={isAlreadyAdded}
                                onClick={() => handleAddParticipant(user)}
                                className="w-full px-3 py-2 text-left flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/60 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
                              >
                                <div>
                                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                                    {user.name}
                                  </span>
                                  <span className="text-[10px] text-slate-400 font-mono">
                                    {user.email} {user.department && `· ${user.department}`}
                                  </span>
                                </div>
                                {isAlreadyAdded ? (
                                  <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-md">
                                    Já adicionado
                                  </span>
                                ) : (
                                  <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 px-2 py-0.5 rounded-md flex items-center gap-1">
                                    <Plus className="w-3 h-3" /> Adicionar
                                  </span>
                                )}
                              </button>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>

                  {/* Lista dos participantes adicionados (chips visuais) */}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {participants.map(p => (
                      <div
                        key={p.email}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs shadow-2xs ${
                          p.isCreator
                            ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900 text-rose-900 dark:text-rose-200'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        <div className="w-5 h-5 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center font-bold text-[10px] text-slate-700 dark:text-slate-300">
                          {p.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <span className="font-semibold block leading-tight">{p.name}</span>
                          <span className="text-[9px] text-slate-400 block leading-tight">
                            {p.isCreator ? 'Responsável da Viagem' : p.department || 'Participante'}
                          </span>
                        </div>
                        {!p.isCreator && (
                          <button
                            type="button"
                            onClick={() => handleRemoveParticipant(p.email)}
                            className="ml-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                            title="Remover participante"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Finalidade Detalhada da Viagem
                  </label>
                  <textarea
                    rows={2}
                    value={purpose}
                    onChange={e => setPurpose(e.target.value)}
                    placeholder="Descreva os objetivos, clientes visitados ou eventos participados..."
                    className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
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
              {editingRdv ? 'Salvar Alterações' : 'Criar Relatório de Viagem'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
