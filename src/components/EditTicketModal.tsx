
import React, { useState, useEffect } from 'react';
import { Ticket, TicketStatus, UserRole } from '../types';
import { Button, Spinner } from './ui';
import { X, Save, Play, CheckCircle, Trash2, Briefcase, Calendar, CheckSquare, DollarSign, FileText, AlertCircle, Clock } from 'lucide-react';
import { saveCollectionDocToTurso, deleteCollectionDocFromTurso } from '../services/tursoService';

const updateTicket = (id: string, data: Record<string, any>) =>
  saveCollectionDocToTurso('tickets', id, { ...data, id });
const deleteTicket = (id: string) =>
  deleteCollectionDocFromTurso('tickets', id);

interface EditTicketModalProps {
  isOpen: boolean;
  onClose: () => void;
  ticket: Ticket;
  logAction: (action: string, details?: Record<string, any>) => void;
  userRole: UserRole;
  userEmail: string;
}

const formatDuration = (ms?: number) => {
    if (typeof ms !== 'number' || ms < 0) return 'N/A';
    const totalMinutes = Math.floor(ms / 60000);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${hours}h ${minutes}m`;
};


const EditTicketModal: React.FC<EditTicketModalProps> = ({ isOpen, onClose, ticket, logAction, userRole, userEmail }) => {
    // Component Mode: 'view', 'start', 'finalize'
    const [mode, setMode] = useState<'view' | 'start' | 'finalize'>('view');

    // States for Editable Fields
    const [status, setStatus] = useState<TicketStatus>(ticket.status);
    const [dueDate, setDueDate] = useState<string>(ticket.dueDate || '');
    
    // Finalization Fields
    const [cost, setCost] = useState<string>(ticket.cost?.toString() || '');
    const [costObservations, setCostObservations] = useState<string>(ticket.costObservations || '');
    const [workSummary, setWorkSummary] = useState<string>(ticket.workSummary || '');
    
    // Start Fields
    const [maintenanceNature, setMaintenanceNature] = useState<'interna' | 'terceiros'>(ticket.maintenanceNature || 'interna');
    const [thirdPartyProvider, setThirdPartyProvider] = useState<string>(ticket.thirdPartyProvider || '');
    
    const [isSaving, setIsSaving] = useState(false);

    const isAdmin = userRole === 'admin';
    const isManutencao = userRole === 'manutencao';
    const isMaster = isAdmin;
    
    const canDelete = isAdmin || isMaster;
    const canStartOrFinish = isManutencao || isAdmin;
    const canEditDetails = isAdmin || isManutencao;

    const formFieldClasses = "w-full p-2.5 border rounded-lg border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-200 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 transition-colors disabled:bg-slate-100 dark:disabled:bg-slate-800/50 disabled:cursor-not-allowed disabled:text-slate-500";

    useEffect(() => {
        if (isOpen) {
            // Reset state based on ticket every time modal opens
            setMode('view');
            setStatus(ticket.status);
            setDueDate(ticket.dueDate || '');
            setCost(ticket.cost?.toString() || '');
            setCostObservations(ticket.costObservations || '');
            setWorkSummary(ticket.workSummary || '');
            setMaintenanceNature(ticket.maintenanceNature || 'interna');
            setThirdPartyProvider(ticket.thirdPartyProvider || '');
        }
    }, [isOpen, ticket]);

    const handleUpdateDetails = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);
        const updates: Partial<Ticket> = {
            status: status,
            dueDate: dueDate,
        };
        try {
            await updateTicket(ticket.id, updates);
            logAction('update_ticket', { ticketId: ticket.id, ticketNumber: ticket.ticketNumber, changes: updates });
            onClose();
        } catch (error) {
            console.error("Failed to update ticket details", error);
            alert("Erro ao atualizar os detalhes da OS.");
        } finally {
            setIsSaving(false);
        }
    };

    const handleStartWork = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);
        const updates: Partial<Ticket> = { 
            status: 'EM_ANDAMENTO', 
            startedAt: new Date(),
            maintenanceNature,
            thirdPartyProvider: maintenanceNature === 'terceiros' ? thirdPartyProvider : ''
        };
        try {
            await updateTicket(ticket.id, updates);
            logAction('start_ticket_work', { ticketId: ticket.id, ticketNumber: ticket.ticketNumber, ...updates });
            onClose();
        } catch (error) {
             console.error("Failed to start ticket work", error);
             alert("Erro ao iniciar OS.");
        } finally {
            setIsSaving(false);
        }
    };

    const handleConfirmFinalization = async (e: React.FormEvent) => {
        e.preventDefault();
        
        // Validation Logic
        if (!workSummary.trim()) {
            alert("O 'Resumo do Serviço Realizado' é obrigatório para finalizar a OS.");
            return;
        }
        
        const numericCost = parseFloat(cost);
        if (cost && !isNaN(numericCost) && numericCost > 0 && !costObservations.trim()) {
            alert("Ao informar um custo, o campo 'Observações do Custo' torna-se obrigatório.");
            return;
        }

        setIsSaving(true);
        
        // Calculate Time Spent
        let startTime = new Date().getTime();
        if (ticket.startedAt) {
             startTime = (ticket.startedAt as any)?.toDate ? (ticket.startedAt as any).toDate().getTime() : new Date(ticket.startedAt as any).getTime();
        }
        const endTime = new Date().getTime();
        const totalTimeSpent = ticket.startedAt ? endTime - startTime : 0;

        const updates: Partial<Ticket> = {
            status: 'PENDENTE_VALIDACAO',
            workSummary,
            cost: !isNaN(numericCost) ? numericCost : 0,
            costObservations: cost ? costObservations : undefined,
            totalTimeSpent,
            updatedAt: new Date() // Set completion time
        };

        try {
            await updateTicket(ticket.id, updates);
            logAction('finish_ticket_work', { ticketId: ticket.id, ticketNumber: ticket.ticketNumber, cost: updates.cost });
            onClose();
        } catch (error) {
            console.error("Failed to finish ticket work", error);
            alert("Erro ao finalizar OS.");
        } finally {
            setIsSaving(false);
        }
    };

    const handleValidateAndClose = async () => {
        setIsSaving(true);
        const updates: Partial<Ticket> = {
            status: 'FINALIZADA',
            validadoPor: userEmail,
        };
        try {
            await updateTicket(ticket.id, updates);
            logAction('validate_ticket', { ticketId: ticket.id, ticketNumber: ticket.ticketNumber, validator: userEmail });
            onClose();
        } catch (error) {
            console.error("Failed to validate ticket", error);
            alert("Erro ao validar a OS.");
        } finally {
            setIsSaving(false);
        }
    };

    const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);

    const handleDelete = () => {
        if (!canDelete) return;
        setIsDeleteConfirmOpen(true);
    };

    const confirmDeleteTicket = async () => {
        setIsSaving(true);
        try {
            await deleteTicket(ticket.id);
            logAction('delete_ticket', { ticketId: ticket.id, ticketNumber: ticket.ticketNumber, motivo: 'Exclusão definitiva permanente' });
            setIsDeleteConfirmOpen(false);
            onClose();
        } catch (error) {
            console.error("Failed to delete ticket", error);
            alert("Erro ao excluir a OS.");
        } finally {
            setIsSaving(false);
        }
    };

    if (!isOpen) return null;

    const renderContent = () => {
        // --- START WORK FORM ---
        if (mode === 'start') {
            return (
                <form onSubmit={handleStartWork} className="p-6 space-y-6">
                    <h3 className="font-bold text-lg text-slate-800 dark:text-slate-100 border-b pb-2 border-slate-100 dark:border-slate-800">
                        Iniciar Ordem de Serviço
                    </h3>
                    
                    <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg border border-blue-100 dark:border-blue-800">
                        <label className="block text-sm font-bold text-blue-900 dark:text-blue-300 mb-3">Quem realizará o serviço? *</label>
                        <div className="flex flex-col sm:flex-row gap-4">
                            <label className="flex items-center gap-2 cursor-pointer p-2 rounded hover:bg-white/50 dark:hover:bg-black/20 transition-colors">
                                <input type="radio" name="maintenanceNature" value="interna" checked={maintenanceNature === 'interna'} onChange={() => setMaintenanceNature('interna')} className="w-4 h-4 text-indigo-600"/>
                                <span className="font-medium text-slate-700 dark:text-slate-300">Equipe Interna</span>
                            </label>
                            <label className="flex items-center gap-2 cursor-pointer p-2 rounded hover:bg-white/50 dark:hover:bg-black/20 transition-colors">
                                <input type="radio" name="maintenanceNature" value="terceiros" checked={maintenanceNature === 'terceiros'} onChange={() => setMaintenanceNature('terceiros')} className="w-4 h-4 text-indigo-600"/>
                                <span className="font-medium text-slate-700 dark:text-slate-300">Terceirizado</span>
                            </label>
                        </div>
                    </div>

                    {maintenanceNature === 'terceiros' && (
                        <div className="animate-fade-in">
                            <label className="block text-sm font-bold mb-1 text-slate-700 dark:text-slate-300">Nome do Prestador / Empresa *</label>
                            <input value={thirdPartyProvider} onChange={e => setThirdPartyProvider(e.target.value)} required className={formFieldClasses} placeholder="Ex: Eletro Técnica Ltda"/>
                        </div>
                    )}

                    <div className="pt-4 flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
                        <Button type="button" variant="secondary" onClick={() => setMode('view')}>Cancelar</Button>
                        <Button type="submit" disabled={isSaving}>
                            {isSaving ? <Spinner className="mr-2"/> : <Play size={16} className="mr-2"/>}
                            Confirmar Início
                        </Button>
                    </div>
                </form>
            );
        }
        
        // --- FINALIZE WORK FORM ---
        if (mode === 'finalize') {
            return (
                <form onSubmit={handleConfirmFinalization} className="p-6 space-y-6">
                    <h3 className="font-bold text-lg text-slate-800 dark:text-slate-100 border-b pb-2 border-slate-100 dark:border-slate-800">
                        Finalizar Ordem de Serviço
                    </h3>
                    
                    <div>
                        <label className="block text-sm font-bold mb-2 text-slate-700 dark:text-slate-300 flex items-center gap-2">
                            <FileText size={16} /> Resumo do Serviço Realizado <span className="text-red-500">*</span>
                        </label>
                        <textarea 
                            value={workSummary} 
                            onChange={e => setWorkSummary(e.target.value)} 
                            rows={6} 
                            required 
                            className={formFieldClasses} 
                            placeholder="Descreva detalhadamente o que foi feito para resolver o problema..."
                        ></textarea>
                    </div>

                    <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-lg border border-slate-200 dark:border-slate-700 space-y-4">
                        <h4 className="text-sm font-bold text-slate-500 uppercase flex items-center gap-2">
                            <DollarSign size={14}/> Custos (Opcional)
                        </h4>
                        <div>
                            <label className="block text-sm font-medium mb-1 text-slate-700 dark:text-slate-300">Custo Total (R$)</label>
                            <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">R$</span>
                                <input 
                                    type="number" 
                                    step="0.01" 
                                    min="0" 
                                    value={cost} 
                                    onChange={e => setCost(e.target.value)} 
                                    className={`${formFieldClasses} pl-10`} 
                                    placeholder="0.00"
                                />
                            </div>
                        </div>
                        
                        {(cost && parseFloat(cost) > 0) && (
                             <div className="animate-fade-in">
                                <label className="block text-sm font-medium mb-1 text-slate-700 dark:text-slate-300">
                                    Observações do Custo <span className="text-red-500">*</span>
                                </label>
                                <textarea 
                                    value={costObservations} 
                                    onChange={e => setCostObservations(e.target.value)} 
                                    rows={2} 
                                    required 
                                    className={formFieldClasses} 
                                    placeholder="Ex: Compra de peça X, mão de obra terceirizada..."
                                />
                            </div>
                        )}
                    </div>

                    <div className="pt-4 flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
                        <Button type="button" variant="secondary" onClick={() => setMode('view')}>Cancelar</Button>
                        <Button type="submit" disabled={isSaving} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                            {isSaving ? <Spinner className="mr-2"/> : <CheckCircle size={16} className="mr-2"/>}
                            Concluir Serviço
                        </Button>
                    </div>
                </form>
            );
        }
        
        // --- VIEW DETAILS MODE ---
        return (
            <div className="p-6 space-y-6">
                {/* Description Box */}
                <div>
                    <h3 className="text-sm font-bold text-slate-500 uppercase mb-2">Descrição do Problema</h3>
                    <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-lg border border-slate-200 dark:border-slate-700">
                        <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                            {ticket.description}
                        </p>
                    </div>
                </div>

                {/* Work Summary - Highlighting the Result */}
                {ticket.workSummary && (
                    <div className="animate-fade-in">
                        <h3 className="text-sm font-bold text-emerald-600 dark:text-emerald-400 uppercase mb-2 flex items-center gap-2">
                            <CheckCircle size={16}/> Resolução / Serviço Realizado
                        </h3>
                        <div className="bg-emerald-50 dark:bg-emerald-900/10 p-4 rounded-lg border border-emerald-100 dark:border-emerald-800/30">
                            <p className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed font-medium">
                                {ticket.workSummary}
                            </p>
                            
                            {ticket.maintenanceNature === 'terceiros' && (
                                <div className="mt-3 pt-3 border-t border-emerald-200 dark:border-emerald-800/30 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                                    <Briefcase size={12}/> 
                                    Executado por: <strong>{ticket.thirdPartyProvider}</strong> (Terceiro)
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Costs Section - Only if cost exists */}
                {ticket.cost && ticket.cost > 0 && (
                    <div className="animate-fade-in">
                        <h3 className="text-sm font-bold text-slate-500 uppercase mb-2">Custos</h3>
                        <div className="flex flex-col sm:flex-row gap-4">
                            <div className="bg-white dark:bg-slate-800 p-3 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm min-w-[150px]">
                                <span className="text-xs text-slate-400 block mb-1">Valor Total</span>
                                <span className="text-xl font-bold text-slate-800 dark:text-slate-100">
                                    R$ {ticket.cost.toFixed(2)}
                                </span>
                            </div>
                            {ticket.costObservations && (
                                <div className="flex-1 bg-slate-50 dark:bg-slate-800/50 p-3 rounded-lg border border-slate-200 dark:border-slate-700">
                                    <span className="text-xs text-slate-400 block mb-1">Detalhes do Custo</span>
                                    <p className="text-sm text-slate-600 dark:text-slate-300">{ticket.costObservations}</p>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Management Section (Editable for Admin/Manutencao) */}
                <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-lg border border-slate-200 dark:border-slate-700">
                    <h3 className="text-sm font-bold text-slate-500 uppercase mb-3 flex items-center gap-2">
                        <Briefcase size={14}/> Dados de Gerenciamento
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-500 mb-1">Status Atual</label>
                            {canEditDetails ? (
                                <select 
                                    value={status} 
                                    onChange={(e) => setStatus(e.target.value as TicketStatus)} 
                                    className={formFieldClasses}
                                >
                                    <option value="ABERTO">Aberto</option>
                                    <option value="EM_ANDAMENTO">Em Andamento</option>
                                    <option value="AGUARDANDO">Aguardando</option>
                                    <option value="PENDENTE_VALIDACAO">Pendente Validação</option>
                                    <option value="FINALIZADA">Finalizada</option>
                                </select>
                            ) : (
                                <div className="p-2 bg-slate-100 dark:bg-slate-800 rounded text-sm font-medium">{ticket.status.replace('_', ' ')}</div>
                            )}
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-500 mb-1">Vencimento</label>
                            {canEditDetails ? (
                                <input 
                                    type="date" 
                                    value={dueDate} 
                                    onChange={(e) => setDueDate(e.target.value)} 
                                    className={formFieldClasses}
                                />
                            ) : (
                                <div className="p-2 bg-slate-100 dark:bg-slate-800 rounded text-sm font-medium">{ticket.dueDate ? new Date(ticket.dueDate).toLocaleDateString('pt-BR') : 'Não definida'}</div>
                            )}
                        </div>
                        
                        {/* Timestamps */}
                        <div className="grid grid-cols-2 gap-4 col-span-1 md:col-span-2 mt-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                            <div>
                                <label className="block text-xs font-bold text-slate-400 mb-1">Iniciado em</label>
                                <div className="text-sm font-mono text-slate-600 dark:text-slate-300">
                                    {ticket.startedAt 
                                        ? new Date((ticket.startedAt as any).toDate ? (ticket.startedAt as any).toDate() : ticket.startedAt).toLocaleString('pt-BR') 
                                        : '-'}
                                </div>
                            </div>
                             <div>
                                <label className="block text-xs font-bold text-slate-400 mb-1">Duração Total</label>
                                <div className="text-sm font-mono text-slate-600 dark:text-slate-300 flex items-center gap-1">
                                    <Clock size={12}/> {formatDuration(ticket.totalTimeSpent)}
                                </div>
                            </div>
                        </div>
                    </div>
                    
                    {canEditDetails && (status !== ticket.status || dueDate !== (ticket.dueDate || '')) && (
                        <div className="mt-4 flex justify-end">
                            <Button size="sm" onClick={handleUpdateDetails} disabled={isSaving}>
                                {isSaving ? <Spinner className="mr-2"/> : <Save size={14} className="mr-2"/>} Salvar Alterações
                            </Button>
                        </div>
                    )}
                </div>
            </div>
        );
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
            <div className="bg-white dark:bg-slate-900 rounded-xl shadow-2xl w-full max-w-2xl m-4 max-h-[90vh] flex flex-col transform transition-all duration-300 scale-95 opacity-0 animate-scale-in">
                <header className="p-6 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center rounded-t-xl shrink-0">
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">OS #{String(ticket.ticketNumber).padStart(4, '0')}</h2>
                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                                ticket.priority === 'URGENTE' ? 'bg-red-100 text-red-700' : 
                                ticket.priority === 'ALTA' ? 'bg-orange-100 text-orange-700' : 
                                'bg-slate-100 text-slate-600'
                            }`}>
                                {ticket.priority}
                            </span>
                        </div>
                        <p className="text-sm text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1">
                            {ticket.equipment} <span className="mx-1">•</span> {ticket.sector}
                        </p>
                    </div>
                    <button onClick={onClose} className="text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                        <X size={24} />
                    </button>
                </header>
                
                <div className="overflow-y-auto flex-1">
                    {renderContent()}
                </div>

                <footer className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/30 rounded-b-xl flex flex-col sm:flex-row justify-between items-center gap-3 shrink-0">
                    <div className="w-full sm:w-auto">
                        {canDelete && ticket.status !== 'FINALIZADA' && (
                            <Button type="button" variant="ghost" onClick={handleDelete} disabled={isSaving} className="w-full sm:w-auto text-red-600 dark:text-red-500 hover:bg-red-100 dark:hover:bg-red-900/20 hover:text-red-700">
                                <Trash2 size={16} className="mr-2"/> Excluir
                            </Button>
                        )}
                    </div>
                    <div className="flex flex-col sm:flex-row justify-end gap-3 w-full sm:w-auto">
                        <Button variant="secondary" onClick={onClose} className="w-full sm:w-auto">Fechar</Button>
                        
                        {canStartOrFinish && ticket.status === 'ABERTO' && mode === 'view' && (
                           <Button onClick={() => setMode('start')} disabled={isSaving} className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white">
                                <Play size={16} className="mr-2"/> Iniciar Manutenção
                           </Button>
                        )}
                        {canStartOrFinish && ticket.status === 'EM_ANDAMENTO' && mode === 'view' && (
                           <Button onClick={() => setMode('finalize')} disabled={isSaving} className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-500/20">
                               <CheckCircle size={16} className="mr-2"/> Finalizar OS
                           </Button>
                        )}
                        {isAdmin && ticket.status === 'PENDENTE_VALIDACAO' && mode === 'view' && (
                           <Button onClick={handleValidateAndClose} disabled={isSaving} className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg">
                               <CheckSquare size={16} className="mr-2"/> Validar e Encerrar
                           </Button>
                        )}
                    </div>
                </footer>
            </div>

            {/* Modal Homologado de Confirmação de Exclusão de O.S */}
            {isDeleteConfirmOpen && (
                <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-150">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
                        <div className="flex items-center gap-3">
                            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-400">
                                <Trash2 size={22} />
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                                    Excluir Ordem de Serviço
                                </h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                    OS-{String(ticket.ticketNumber).padStart(4, '0')} • Ação Irreversível
                                </p>
                            </div>
                        </div>

                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                            Tem certeza que deseja excluir definitivamente a <strong>OS-{String(ticket.ticketNumber).padStart(4, '0')}</strong> do banco de dados?
                            Esta ação removerá todos os registros técnicos, apontamentos de peças e histórico associados.
                        </p>

                        <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
                            <Button 
                                variant="secondary" 
                                size="sm" 
                                onClick={() => setIsDeleteConfirmOpen(false)}
                                disabled={isSaving}
                            >
                                Cancelar
                            </Button>
                            <Button 
                                variant="primary" 
                                size="sm" 
                                onClick={confirmDeleteTicket} 
                                disabled={isSaving}
                                className="bg-rose-600 hover:bg-rose-700 text-white font-bold"
                            >
                                {isSaving ? <Spinner className="w-4 h-4 mr-1.5" /> : <Trash2 size={14} className="mr-1.5" />}
                                Excluir Definitivamente
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default EditTicketModal;
