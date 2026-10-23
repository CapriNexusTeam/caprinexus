import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ModuleTabs } from '../ModuleTabs';
import React, { useState, useMemo } from 'react';
import {
  Calculator,
  FileSpreadsheet,
  DollarSign,
  Mail,
  Tag,
  Printer,
  History,
  ShieldCheck,
  Plus,
  RefreshCw,
  TrendingUp,
  Layers,
  Sparkles
} from 'lucide-react';
import { ContextualCreateButton, ConfirmDeleteModal } from '../common';
import {
  CargoMovementRecord,
  ServicePriceItem,
  FieldCargoTicket,
  MotorReajusteState
} from './types';
import {
  INITIAL_CARGO_RECORDS,
  INITIAL_FIELD_TICKETS,
  INITIAL_MOTOR_REAJUSTE_STATE,
  buildServicePriceTable
} from './mockData';
import { getServiceDefaultSectorObs } from './utils';
import { MovimentacaoResultadoTab } from './tabs/MovimentacaoResultadoTab';
import { MovimentacaoRegistrosTab } from './tabs/MovimentacaoRegistrosTab';
import { MovimentacaoTabelaPrecosTab } from './tabs/MovimentacaoTabelaPrecosTab';
import { MovimentacaoEmailTab } from './tabs/MovimentacaoEmailTab';
import { MovimentacaoEtiquetaTab } from './tabs/MovimentacaoEtiquetaTab';
import { MovimentacaoSimuladorTab } from './tabs/MovimentacaoSimuladorTab';
import { NovoLancamentoModal } from './components/NovoLancamentoModal';
import { NovaEtiquetaModal } from './components/NovaEtiquetaModal';

import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';

export const MovimentacaoCargaModuleView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<string>('resultado');
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  // Estado do Motor de Reajuste (Histórico Anual e Índices com persistência local)
  const [motorState, setMotorState] = useState<MotorReajusteState>(() => {
    try {
      const saved = localStorage.getItem('talos_motor_reajuste_state_v2');
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.error('Erro ao ler estado do motor de reajuste:', e);
    }
    return INITIAL_MOTOR_REAJUSTE_STATE;
  });

  // Salva no localStorage sempre que o motor for alterado
  const handleUpdateMotorState = (newState: MotorReajusteState) => {
    setMotorState(newState);
    try {
      localStorage.setItem('talos_motor_reajuste_state_v2', JSON.stringify(newState));
    } catch (e) {
      console.error('Erro ao salvar estado do motor de reajuste:', e);
    }
  };

  const handleResetMotorState = () => {
    if (window.confirm('Deseja restaurar as taxas e índices oficiais do Motor de Reajuste?')) {
      handleUpdateMotorState(INITIAL_MOTOR_REAJUSTE_STATE);
    }
  };

  // Tabela Mestra de Serviços e Preços calculada dinamicamente a partir do Motor de Reajuste
  const priceTable = useMemo(() => {
    return buildServicePriceTable(motorState);
  }, [motorState]);

  // Diária do movimentador vigente (Item 15) no ano ativo
  const diaristaMovimentadorSrv = priceTable.find(s =>
    s.name.toLowerCase().includes('diarista movimentador') && !s.name.toLowerCase().includes('hora extra') && !s.name.toLowerCase().includes('mínimo')
  );
  const currentGuaranteedRate = diaristaMovimentadorSrv?.prices[motorState.activeYear] || 213.2475;

  // Registros sincronizados em tempo real no Cloud Firestore com carga instantânea (0ms)
  const {
    data: records,
    addDoc: addRecordDoc,
    updateDoc: updateRecordDoc,
    deleteDoc: deleteRecordDoc,
    batchDelete: batchDeleteRecords,
    batchAdd: batchAddRecords,
  } = useFirestoreCollection<CargoMovementRecord>('movimentacao_carga', {
    orderByField: 'date',
    orderDirection: 'desc',
    initialData: INITIAL_CARGO_RECORDS,
  });

  // Fichas de Doca / Tickets sincronizados em tempo real no Cloud Firestore
  const {
    data: tickets,
    addDoc: addTicketDoc,
    deleteDoc: deleteTicketDoc,
    batchDelete: batchDeleteTickets,
    batchAdd: batchAddTickets,
  } = useFirestoreCollection<FieldCargoTicket>('movimentacao_carga_tickets', {
    orderByField: 'date',
    orderDirection: 'desc',
    initialData: INITIAL_FIELD_TICKETS,
  });

  // Modais
  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<CargoMovementRecord | null>(null);
  const [isTicketModalOpen, setIsTicketModalOpen] = useState(false);

  // Handlers de registros
  const handleSaveRecord = async (newRec: CargoMovementRecord) => {
    const exists = records.some(r => r.id === newRec.id);
    if (exists) {
      await updateRecordDoc(newRec.id, newRec);
    } else {
      await addRecordDoc(newRec, newRec.id);
    }
    setEditingRecord(null);
  };

  const handleEditRecord = (rec: CargoMovementRecord) => {
    setEditingRecord(rec);
    setIsRecordModalOpen(true);
  };

  const handleDeleteRecord = async (id: string) => {
    if (window.confirm('Deseja realmente excluir este lançamento de movimentação?')) {
      await deleteRecordDoc(id);
    }
  };

  const handleBatchDeleteRecords = async (ids: string[]) => {
    await batchDeleteRecords(ids);
  };

  const handleSaveTicket = async (newTicket: FieldCargoTicket) => {
    await addTicketDoc(newTicket, newTicket.id || `ticket_${Date.now()}`);
  };

  const handleConvertTicketToRecord = (ticket: FieldCargoTicket) => {
    // Vínculo obrigatório pelo nome do serviço
    const srv = priceTable.find(s => 
      (ticket.serviceName && s.name.trim().toLowerCase() === ticket.serviceName.trim().toLowerCase()) ||
      s.code === ticket.serviceCode
    ) || priceTable[0];

    const unitPrice = srv.prices[motorState.activeYear] || 0;
    const totalPrice = (ticket.quantity || 0) * unitPrice;
    const autoSector = getServiceDefaultSectorObs(srv.name);

    const newRecord: CargoMovementRecord = {
      id: `REG-${ticket.date}-${Date.now().toString().slice(-4)}`,
      date: ticket.date,
      dayOfWeek: '', // calculado no salvamento
      serviceCode: srv.code,
      serviceName: srv.name,
      quantity: ticket.quantity,
      collaboratorsCount: ticket.collaboratorsCount,
      unit: ticket.unit || srv.unit,
      unitPrice,
      totalPrice,
      sectorObservacao: autoSector,
      sector: ticket.sector as any,
      isAfter17h: ticket.isAfter17h,
      ticketOriginNumber: `ETQ-${ticket.ticketNumber}`,
      supervisorName: ticket.responsibleName,
      observations: ticket.notes || `Gerado a partir da ficha de doca #${ticket.ticketNumber}`,
      createdAt: new Date().toISOString()
    };

    setEditingRecord(newRecord);
    setIsRecordModalOpen(true);
  };

  const handleConfirmReset = async () => {
    try {
      setIsResetting(true);
      await batchDeleteRecords(records.map(r => r.id));
      await batchAddRecords(INITIAL_CARGO_RECORDS);
      await batchDeleteTickets(tickets.map(t => t.id));
      await batchAddTickets(INITIAL_FIELD_TICKETS);
      handleUpdateMotorState(INITIAL_MOTOR_REAJUSTE_STATE);
      setIsResetModalOpen(false);
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="relative min-h-screen">
      {/* Background Exclusivo da aba Movimentação de Carga (35% Opacidade) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/movimentacao_carga_bg.jpg?v=2" 
          alt="Movimentação de Carga - Sindicato dos Trabalhadores" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-cyan-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        {/* Top Banner Controlado SGQ F_060 */}
        <ModuleBanner
          title="Movimentação de Carga"
          subtitle="Motor de reajuste ano a ano, apuração semanal e garantia contratual de piso mínimo diário."
          badgeText="F_060 • Ver.03"
          icon={<Calculator size={24} />}
          themeColor="cyan"
          backgroundImage="/movimentacao_carga_bg.jpg?v=2"
          actions={
            <>
              <button
                onClick={() => setIsResetModalOpen(true)}
                className="p-2.5 text-slate-300 hover:text-white bg-slate-800/90 hover:bg-slate-700 rounded-xl transition-colors border border-slate-700 cursor-pointer shadow-sm"
                title="Redefinir Dados F_060"
              >
                <RefreshCw size={16} />
              </button>
              <button
                onClick={() => {
                  setEditingRecord(null);
                  setIsRecordModalOpen(true);
                }}
                className="px-4 py-2 text-xs font-bold rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition-colors flex items-center gap-1.5 shadow-md shadow-cyan-500/20 cursor-pointer"
              >
                <Plus size={16} />
                Novo Lançamento
              </button>
            </>
          }
        />

        {/* Breadcrumb Contextual */}
        <div className="flex items-center gap-2 text-xs text-slate-400 my-2 font-medium">
          <span>Módulo</span>
          <span>/</span>
          <span className="text-cyan-400 font-semibold">Movimentação de Carga</span>
          <span>/</span>
          <span className="text-slate-200 capitalize">
            {activeTab === 'resultado' ? 'Resultado (Apuração Semanal)' :
             activeTab === 'registros' ? 'Registros (Lançamentos Diários)' :
             activeTab === 'tabela_precos' ? 'Reajuste de Valores' :
             activeTab === 'simulador' ? 'Simulador de Custo' :
             activeTab === 'etiqueta' ? 'Etiquetas (Ficha de Doca)' : activeTab}
          </span>
        </div>

        {/* Navigation Sub-Tabs Bar */}
        <ModuleTabs
          tabs={[
            { id: 'resultado', label: 'RESULTADO (Apuração Semanal)', icon: Calculator },
            { id: 'registros', label: 'REGISTROS (Lançamentos Diários)', icon: FileSpreadsheet, badge: records.length },
            { id: 'tabela_precos', label: 'REAJUSTE DE VALORES (Motor Anual)', icon: DollarSign },
            { id: 'simulador', label: 'SIMULADOR DE CUSTO', icon: Sparkles },
            { id: 'etiqueta', label: 'ETIQUETA (Ficha de Doca)', icon: Tag, badge: tickets.length }
          ]}
          activeTab={activeTab}
          onChange={(tabId) => setActiveTab(tabId)}
          themeColor="cyan"
        />

        {/* Sub-Tabs Content Router */}
        <div>
          {activeTab === 'resultado' && (
            <MovimentacaoResultadoTab
              records={records}
              priceTable={priceTable}
              activeYear={motorState.activeYear}
              onNavigateToTab={tabKey => setActiveTab(tabKey)}
              onOpenNewRecordModal={() => {
                setEditingRecord(null);
                setIsRecordModalOpen(true);
              }}
            />
          )}

          {activeTab === 'registros' && (
            <MovimentacaoRegistrosTab
              records={records}
              priceTable={priceTable}
              onOpenNewRecordModal={() => {
                setEditingRecord(null);
                setIsRecordModalOpen(true);
              }}
              onEditRecord={handleEditRecord}
              onDeleteRecord={handleDeleteRecord}
              onBatchDeleteRecords={handleBatchDeleteRecords}
            />
          )}

          {activeTab === 'tabela_precos' && (
            <MovimentacaoTabelaPrecosTab
              priceTable={priceTable}
              motorState={motorState}
              onUpdateMotorState={handleUpdateMotorState}
              onResetMotorState={handleResetMotorState}
            />
          )}

          {activeTab === 'simulador' && (
            <MovimentacaoSimuladorTab
              priceTable={priceTable}
              activeYear={motorState.activeYear}
            />
          )}

          {activeTab === 'email' && (
            <MovimentacaoEmailTab
              records={records}
              priceTable={priceTable}
              guaranteedDailyRate={currentGuaranteedRate}
            />
          )}

          {activeTab === 'etiqueta' && (
            <MovimentacaoEtiquetaTab
              tickets={tickets}
              priceTable={priceTable}
              onOpenNewTicketModal={() => setIsTicketModalOpen(true)}
              onConvertTicketToRecord={handleConvertTicketToRecord}
            />
          )}
        </div>

        {/* Modal Lançamento */}
        <NovoLancamentoModal
          isOpen={isRecordModalOpen}
          onClose={() => {
            setIsRecordModalOpen(false);
            setEditingRecord(null);
          }}
          onSave={handleSaveRecord}
          priceTable={priceTable}
          activeYear={motorState.activeYear}
          editingRecord={editingRecord}
        />

        {/* Modal Etiqueta */}
        <NovaEtiquetaModal
          isOpen={isTicketModalOpen}
          onClose={() => setIsTicketModalOpen(false)}
          onSave={handleSaveTicket}
          priceTable={priceTable}
        />

        {/* Modal de Confirmação de Redefinição Geral */}
        <ConfirmDeleteModal
          isOpen={isResetModalOpen}
          onClose={() => setIsResetModalOpen(false)}
          onConfirm={handleConfirmReset}
          title="Redefinir Dados F_060"
          itemDescription="Todos os lançamentos e fichas de doca da planilha padrão F_060"
          impactWarning="Esta ação redefinirá a base de movimentação de carga para os padrões oficiais SGQ."
          isLoading={isResetting}
        />

        {/* FAB Contextual de Criação */}
        <ContextualCreateButton
          label="Novo Lançamento"
          onClick={() => {
            setEditingRecord(null);
            setIsRecordModalOpen(true);
          }}
          options={[
            {
              id: 'novo-lancamento',
              label: 'Novo Lançamento Diário',
              icon: <Plus size={16} />,
              onClick: () => {
                setEditingRecord(null);
                setIsRecordModalOpen(true);
              }
            },
            {
              id: 'nova-ficha-doca',
              label: 'Nova Ficha de Doca (Etiqueta)',
              icon: <Tag size={16} />,
              onClick: () => setIsTicketModalOpen(true)
            }
          ]}
          themeColor="cyan"
        />
      </ModuleContainer>
    </div>
  );
};
