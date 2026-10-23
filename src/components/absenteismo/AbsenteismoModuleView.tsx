import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ModuleTabs } from '../ModuleTabs';
import { ConfirmDeleteModal, ContextualCreateButton } from '../common';
import React, { useState, useEffect, useMemo } from 'react';
import {
  Users,
  LayoutDashboard,
  Database,
  Table,
  CalendarCheck,
  Calendar,
  FileText,
  UserMinus,
  Plus,
  Sparkles,
  HeartPulse
} from 'lucide-react';
import { useData } from '../../context/DataContext';
import {
  AbsenceRecord,
  FeriasRecord,
  ExFuncionarioRecord,
  SlicerState,
  ApoioColaborador
} from './types';
import {
  INITIAL_ABSENCE_RECORDS,
  INITIAL_FERIAS_RECORDS,
  INITIAL_EX_FUNCIONARIOS
} from './mockData';
import { DashboardTab } from './tabs/DashboardTab';
import { BaseDadosTab } from './tabs/BaseDadosTab';
import { DinamicasTab } from './tabs/DinamicasTab';
import { ApoioTab } from './tabs/ApoioTab';
import { FeriasArmazemTab } from './tabs/FeriasArmazemTab';
import { CalendarioFeriasTab } from './tabs/CalendarioFeriasTab';
import { AvisoFeriasTab } from './tabs/AvisoFeriasTab';
import { ExFuncionariosTab } from './tabs/ExFuncionariosTab';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';


type TabType =
  | 'dashboard'
  | 'baseDados'
  | 'dinamica'
  | 'apoio'
  | 'ferias'
  | 'calendario'
  | 'avisoFerias'
  | 'exFuncionarios';

export const AbsenteismoModuleView: React.FC = () => {
  const { users } = useData();
  const [activeTab, setActiveTab] = useState<TabType>('dashboard');

  // Absences State sincronizado com Cloud Firestore em tempo real
  const {
    data: records,
    addDoc: addAbsenceDoc,
    updateDoc: updateAbsenceDoc,
    deleteDoc: deleteAbsenceDoc,
    batchDelete: batchDeleteAbsence,
  } = useFirestoreCollection<AbsenceRecord>('absenteismo_registros', {
    orderByField: 'data',
    orderDirection: 'desc',
    initialData: INITIAL_ABSENCE_RECORDS
  });

  // Ferias State sincronizado com Cloud Firestore em tempo real
  const {
    data: ferias,
    addDoc: addFeriasDoc,
    updateDoc: updateFeriasDoc,
    deleteDoc: deleteFeriasDoc,
    batchDelete: batchDeleteFerias,
  } = useFirestoreCollection<FeriasRecord>('absenteismo_ferias', {
    orderByField: 'dataInicio',
    orderDirection: 'desc',
    initialData: INITIAL_FERIAS_RECORDS
  });

  // Ex-Funcionários State sincronizado com Cloud Firestore em tempo real
  const {
    data: exFuncionarios,
    addDoc: addExDoc,
    updateDoc: updateExDoc,
    deleteDoc: deleteExDoc,
    batchDelete: batchDeleteEx,
  } = useFirestoreCollection<ExFuncionarioRecord>('absenteismo_desligados', {
    orderByField: 'dataDesligamento',
    orderDirection: 'desc',
    initialData: INITIAL_EX_FUNCIONARIOS
  });

  // Departments available from registered users + defaults
  const availableDepartments = useMemo(() => {
    const depts = new Set<string>([
      'Separação',
      'Cartonagem',
      'Montagem',
      'Envase',
      'Armazém',
      'Rebenefício',
      'Recebimento',
      'Manutenção',
      'Embalagem'
    ]);
    users.forEach(u => {
      const dept = (u as any).departamento;
      if (dept && typeof dept === 'string' && dept.trim()) {
        depts.add(dept.trim());
      }
    });
    return Array.from(depts);
  }, [users]);

  // Slicer State for Dashboard Tab
  const [slicers, setSlicers] = useState<SlicerState>({
    ano: 'TODOS',
    mes: 'TODOS',
    genero: 'TODOS',
    departamento: 'TODOS',
    motivo: 'TODOS'
  });

  // Modal for adding/editing an absence
  const [isAbsenceModalOpen, setIsAbsenceModalOpen] = useState(false);
  const [editingAbsence, setEditingAbsence] = useState<AbsenceRecord | null>(null);
  const [absenceFormData, setAbsenceFormData] = useState<Partial<AbsenceRecord>>({
    turno: '1',
    colaborador: '',
    departamento: 'Separação',
    data: new Date().toISOString().split('T')[0],
    motivo: 'Atestado',
    atendimento: 'Médico',
    horario: 'Integral',
    horasPerdidas: 8.8,
    observacoes: ''
  });

  // Handle collaborator selection and auto-fill department
  const handleCollaboratorChange = (colabName: string) => {
    const matchedUser = users.find(u => {
      const uName = (u.username || (u as any).name || '').trim().toLowerCase();
      return uName === colabName.trim().toLowerCase();
    });
    const defaultDept = matchedUser?.role === 'admin' 
      ? 'Administração' 
      : matchedUser?.role === 'qualidade' 
      ? 'Qualidade' 
      : matchedUser?.role === 'manutencao' 
      ? 'Manutenção' 
      : 'Armazém';
    const resolvedDept = (matchedUser as any)?.departamento || defaultDept;

    setAbsenceFormData(prev => ({
      ...prev,
      colaborador: colabName,
      departamento: resolvedDept || prev.departamento || 'Separação'
    }));
  };

  // Absence actions
  const handleOpenNewAbsence = () => {
    setEditingAbsence(null);
    setAbsenceFormData({
      turno: '1',
      colaborador: '',
      departamento: 'Separação',
      data: new Date().toISOString().split('T')[0],
      motivo: 'Atestado',
      atendimento: 'Médico',
      horario: 'Integral',
      horasPerdidas: 8.8,
      observacoes: ''
    });
    setIsAbsenceModalOpen(true);
  };

  const handleEditAbsence = (item: AbsenceRecord) => {
    setEditingAbsence(item);
    setAbsenceFormData({ ...item });
    setIsAbsenceModalOpen(true);
  };

  // Controle de Exclusão Segura com ConfirmDeleteModal
  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'absence' | 'ferias' | 'exFuncionario';
    id: string;
    description: string;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDeleteAbsence = (id: string) => {
    const record = records.find(r => r.id === id);
    setDeleteTarget({
      type: 'absence',
      id,
      description: record ? `Registro de Ausência: ${record.colaborador} (${record.data} - ${record.motivo})` : `Ausência #${id}`
    });
  };

  const handleBatchDeleteAbsence = async (ids: string[]) => {
    await batchDeleteAbsence(ids);
  };

  const handleSaveAbsence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!absenceFormData.colaborador || !absenceFormData.data) return;

    const dt = new Date(absenceFormData.data);
    const dayNames = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    const monthNames = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

    const newRecord: AbsenceRecord = {
      id: editingAbsence?.id || `ABS-${Date.now().toString().slice(-4)}`,
      turno: absenceFormData.turno || '1',
      colaborador: (absenceFormData.colaborador || '').trim() || 'Colaborador',
      departamento: absenceFormData.departamento || 'Separação',
      data: absenceFormData.data,
      diaSemana: dayNames[dt.getDay()],
      semanaIso: `SEM ${Math.ceil((dt.getDate() + 6) / 7)}`,
      mes: monthNames[dt.getMonth()],
      ano: dt.getFullYear(),
      motivo: absenceFormData.motivo || 'Atestado',
      atendimento: absenceFormData.atendimento || 'Médico',
      horario: absenceFormData.horario || 'Integral',
      horasPerdidas: Number(absenceFormData.horasPerdidas) || 8.8,
      observacoes: absenceFormData.observacoes || ''
    };

    if (editingAbsence) {
      await updateAbsenceDoc(editingAbsence.id, newRecord);
    } else {
      await addAbsenceDoc(newRecord, newRecord.id);
    }

    setIsAbsenceModalOpen(false);
  };

  // Ferias actions
  const handleSaveFerias = async (newFerias: FeriasRecord) => {
    await addFeriasDoc(newFerias, newFerias.id);
  };

  const handleDeleteFerias = (id: string) => {
    const item = ferias.find(f => f.id === id);
    setDeleteTarget({
      type: 'ferias',
      id,
      description: item ? `Programação de Férias: ${item.colaborador} (${item.mesProgramado || item.inicioFerias || id})` : `Férias #${id}`
    });
  };

  const handleBatchDeleteFerias = async (ids: string[]) => {
    await batchDeleteFerias(ids);
  };

  // Ex-funcionários actions
  const handleSaveExFuncionario = async (newEx: ExFuncionarioRecord) => {
    await addExDoc(newEx, newEx.id);
  };

  const handleDeleteExFuncionario = (id: string) => {
    const item = exFuncionarios.find(e => e.id === id);
    setDeleteTarget({
      type: 'exFuncionario',
      id,
      description: item ? `Registro de Desligamento: ${item.colaborador} (${item.funcao || id})` : `Ex-Colaborador #${id}`
    });
  };

  const handleBatchDeleteExFuncionario = async (ids: string[]) => {
    await batchDeleteEx(ids);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      if (deleteTarget.type === 'absence') {
        await deleteAbsenceDoc(deleteTarget.id);
      } else if (deleteTarget.type === 'ferias') {
        await deleteFeriasDoc(deleteTarget.id);
      } else if (deleteTarget.type === 'exFuncionario') {
        await deleteExDoc(deleteTarget.id);
      }
      setDeleteTarget(null);
    } catch (err) {
      console.error('Erro ao excluir registro:', err);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="relative min-h-screen">
      {/* Background Exclusivo da aba Absenteísmo e RH (35% Opacidade) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/absenteismo_rh_bg.jpg?v=2" 
          alt="Controle de Ponto, Absenteísmo e RH" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-violet-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        {/* Breadcrumb Oficial */}
        <nav className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2">
          <span>Recursos Humanos e Gestão</span>
          <span>/</span>
          <span className="font-semibold text-slate-800 dark:text-slate-200">Absenteísmo</span>
        </nav>

        {/* Top Banner */}
        <ModuleBanner
          title="Absenteísmo e Gestão de Equipe do Armazém"
          subtitle="Análise estatística de absenteísmo, controle de férias e escala dos colaboradores do Armazém."
          badgeText="RH e Pessoas"
          icon={<Users size={24} />}
          themeColor="violet"
          backgroundImage="/absenteismo_rh_bg.jpg?v=2"
          actions={
            <button
              onClick={handleOpenNewAbsence}
              className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 active:bg-violet-800 text-white font-bold text-xs flex items-center gap-2 shadow-md shadow-violet-600/25 transition-transform active:scale-95 cursor-pointer"
            >
              <Plus size={16} />
              <span>Lançar Ausência</span>
            </button>
          }
      />

      {/* ModuleTabs Standard Navigation Bar */}
      <ModuleTabs
        tabs={[
          { id: 'dashboard', label: '1. Dashboard RH', icon: LayoutDashboard },
          { id: 'baseDados', label: '2. Base de Dados', icon: Database, badge: records.length },
          { id: 'dinamica', label: '3. Tabelas Dinâmicas (6)', icon: Table },
          { id: 'apoio', label: '4. Apoio e Validação', icon: HeartPulse },
          { id: 'ferias', label: '5. Férias Armazém', icon: CalendarCheck, badge: ferias.length },
          { id: 'calendario', label: '6. Calendário Mensal', icon: Calendar },
          { id: 'avisoFerias', label: '7. Aviso de Férias', icon: FileText },
          { id: 'exFuncionarios', label: '8. Ex-Funcionários', icon: UserMinus, badge: exFuncionarios.length }
        ]}
        activeTab={activeTab}
        onChange={(tabId) => setActiveTab(tabId as TabType)}
        themeColor="violet"
      />

      {/* Active Tab View Rendering */}
      <div>
        {activeTab === 'dashboard' && (
          <DashboardTab
            records={records}
            slicers={slicers}
            onUpdateSlicers={setSlicers}
          />
        )}

        {activeTab === 'baseDados' && (
          <BaseDadosTab
            records={records}
            onOpenNewModal={handleOpenNewAbsence}
            onEditRecord={handleEditAbsence}
            onDeleteRecord={handleDeleteAbsence}
            onBatchDeleteRecords={handleBatchDeleteAbsence}
          />
        )}

        {activeTab === 'dinamica' && <DinamicasTab records={records} />}

        {activeTab === 'apoio' && <ApoioTab />}

        {activeTab === 'ferias' && (
          <FeriasArmazemTab
            ferias={ferias}
            onSaveFerias={handleSaveFerias}
            onDeleteFerias={handleDeleteFerias}
            onBatchDeleteFerias={handleBatchDeleteFerias}
          />
        )}

        {activeTab === 'calendario' && <CalendarioFeriasTab ferias={ferias} />}

        {activeTab === 'avisoFerias' && <AvisoFeriasTab ferias={ferias} />}

        {activeTab === 'exFuncionarios' && (
          <ExFuncionariosTab
            exFuncionarios={exFuncionarios}
            onSaveExFuncionario={handleSaveExFuncionario}
            onDeleteExFuncionario={handleDeleteExFuncionario}
            onBatchDeleteExFuncionarios={handleBatchDeleteExFuncionario}
          />
        )}
      </div>

      {/* Modal for Creating/Editing Absences - Centered in Viewport */}
      {isAbsenceModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 my-auto">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="text-violet-600 dark:text-violet-400" size={20} />
              {editingAbsence ? 'Editar Registro de Ausência' : 'Novo Lançamento de Ausência'}
            </h3>

            <form onSubmit={handleSaveAbsence} className="space-y-3.5 text-xs">
              {/* Colaborador & Departamento */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Colaborador *:
                </label>
                <input
                  type="text"
                  required
                  list="colab-users-list"
                  value={absenceFormData.colaborador || ''}
                  onChange={e => handleCollaboratorChange(e.target.value)}
                  placeholder="Selecione ou digite o nome do colaborador..."
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-medium focus:ring-2 focus:ring-violet-500 focus:outline-none"
                />
                <datalist id="colab-users-list">
                  {users.map(u => {
                    const displayName = u.username || (u as any).name || 'Colaborador';
                    const userDept = (u as any).departamento || (u.role === 'admin' ? 'Administração' : 'Armazém');
                    return (
                      <option key={u.id} value={displayName}>
                        {displayName} {u.cargo ? `(${u.cargo})` : ''} • {userDept}
                      </option>
                    );
                  })}
                </datalist>
                <p className="text-[11px] text-slate-500 mt-1">
                  Selecione um usuário cadastrado para preencher o departamento automaticamente.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Departamento *:
                  </label>
                  <input
                    type="text"
                    required
                    list="abs-deptos-list"
                    value={absenceFormData.departamento || ''}
                    onChange={e => setAbsenceFormData({ ...absenceFormData, departamento: e.target.value })}
                    placeholder="Departamento"
                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-medium focus:ring-2 focus:ring-violet-500 focus:outline-none"
                  />
                  <datalist id="abs-deptos-list">
                    {availableDepartments.map(d => (
                      <option key={d} value={d} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Turno:
                  </label>
                  <select
                    value={absenceFormData.turno || '1'}
                    onChange={e => setAbsenceFormData({ ...absenceFormData, turno: e.target.value as any })}
                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-medium focus:ring-2 focus:ring-violet-500 focus:outline-none cursor-pointer"
                  >
                    <option value="1">Turno 1</option>
                    <option value="2">Turno 2</option>
                  </select>
                </div>
              </div>

              {/* Data da Ausência e Horas Perdidas */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Data da Ausência *:
                  </label>
                  <input
                    type="date"
                    required
                    value={absenceFormData.data || ''}
                    onChange={e => setAbsenceFormData({ ...absenceFormData, data: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-mono text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-violet-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Horas Perdidas *:
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    max="24"
                    required
                    value={absenceFormData.horasPerdidas || ''}
                    onChange={e => setAbsenceFormData({ ...absenceFormData, horasPerdidas: parseFloat(e.target.value) })}
                    placeholder="Ex: 8.8"
                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-mono text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-violet-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Motivo e Atendimento */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Motivo da Ausência *:
                  </label>
                  <select
                    value={absenceFormData.motivo || 'Atestado'}
                    onChange={e => setAbsenceFormData({ ...absenceFormData, motivo: e.target.value as any })}
                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-medium focus:ring-2 focus:ring-violet-500 focus:outline-none cursor-pointer"
                  >
                    <option value="Atestado">Atestado</option>
                    <option value="Atrasos Justificados">Atrasos Justificados</option>
                    <option value="Atrasos não Justificados">Atrasos não Justificados</option>
                    <option value="Faltas Justificadas">Faltas Justificadas</option>
                    <option value="Acompanhamento">Acompanhamento</option>
                    <option value="Trânsito">Trânsito</option>
                    <option value="Faltas não Justificadas">Faltas não Justificadas</option>
                    <option value="Odontológico">Odontológico</option>
                    <option value="Saída Antecipada">Saída Antecipada</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Tipo de Atendimento:
                  </label>
                  <select
                    value={absenceFormData.atendimento || 'Médico'}
                    onChange={e => setAbsenceFormData({ ...absenceFormData, atendimento: e.target.value as any })}
                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-medium focus:ring-2 focus:ring-violet-500 focus:outline-none cursor-pointer"
                  >
                    <option value="Médico">Médico</option>
                    <option value="Odontológico">Odontológico</option>
                    <option value="Falta sem Justificativa">Falta sem Justificativa</option>
                    <option value="Atraso">Atraso</option>
                    <option value="Declaração de Horas">Declaração de Horas</option>
                  </select>
                </div>
              </div>

              {/* Observações / CID */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Observações / CID / Detalhes:
                </label>
                <textarea
                  rows={2}
                  value={absenceFormData.observacoes || ''}
                  onChange={e => setAbsenceFormData({ ...absenceFormData, observacoes: e.target.value })}
                  placeholder="Ex: CID J06, consulta médica realizada no período matutino..."
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-violet-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAbsenceModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 active:bg-violet-700 text-white font-bold transition-all shadow-md shadow-violet-600/20 cursor-pointer"
                >
                  Salvar Registro
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

        {/* Modal de Exclusão Segura */}
        <ConfirmDeleteModal
          isOpen={!!deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onConfirm={handleConfirmDelete}
          title="Confirmar Exclusão de Registro"
          itemDescription={deleteTarget?.description}
          impactWarning="Esta ação é irreversível e removerá este registro do banco de dados do Armazém."
          isLoading={isDeleting}
        />

        {/* FAB Contextual de Criação */}
        <ContextualCreateButton
          label="Lançar Ausência"
          onClick={handleOpenNewAbsence}
          options={[
            {
              id: 'lancar-ausencia',
              label: 'Lançar Nova Ausência',
              icon: <Plus size={16} />,
              onClick: handleOpenNewAbsence
            }
          ]}
          themeColor="indigo"
        />
      </ModuleContainer>
    </div>
  );
};
