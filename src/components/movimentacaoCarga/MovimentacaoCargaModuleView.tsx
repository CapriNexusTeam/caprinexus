import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ModuleTabs } from '../ModuleTabs';
import React, { useState, useEffect } from 'react';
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
import {
  CargoMovementRecord,
  ServicePriceItem,
  FieldCargoTicket
} from './types';
import {
  MASTER_PRICE_TABLE,
  GUARANTEED_DAILY_RATES,
  INITIAL_CARGO_RECORDS,
  INITIAL_FIELD_TICKETS,
  CURRENT_GUARANTEED_DAILY_RATE
} from './mockData';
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

  // Tabela Mestra de Preços
  const [priceTable, setPriceTable] = useState<ServicePriceItem[]>(MASTER_PRICE_TABLE);

  // Modais
  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<CargoMovementRecord | null>(null);
  const [isTicketModalOpen, setIsTicketModalOpen] = useState(false);

  // Handlers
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
    const srv = priceTable.find(s => s.code === ticket.serviceCode) || priceTable[0];
    const unitPrice = srv.prices[2026] || 0;
    const totalPrice = (ticket.quantity || 0) * unitPrice;

    const newRecord: CargoMovementRecord = {
      id: `REG-${ticket.date}-${Date.now().toString().slice(-4)}`,
      date: ticket.date,
      dayOfWeek: '', // calculado no salvamento
      serviceCode: ticket.serviceCode,
      serviceName: ticket.serviceName,
      quantity: ticket.quantity,
      collaboratorsCount: ticket.collaboratorsCount,
      unit: ticket.unit,
      unitPrice,
      totalPrice,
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

  const handleResetToDefault = async () => {
    if (window.confirm('Deseja redefinir os dados para os valores padrão da planilha F_060?')) {
      await batchDeleteRecords(records.map(r => r.id));
      await batchAddRecords(INITIAL_CARGO_RECORDS);
      await batchDeleteTickets(tickets.map(t => t.id));
      await batchAddTickets(INITIAL_FIELD_TICKETS);
      setPriceTable(MASTER_PRICE_TABLE);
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
          subtitle="Apuração e cálculo de remuneração da mão de obra terceirizada com garantia contratual de piso mínimo."
          badgeText="F_060 • Ver.02"
          icon={<Calculator size={24} />}
          themeColor="cyan"
          backgroundImage="/movimentacao_carga_bg.jpg?v=2"
          actions={
          <>
            <button
              onClick={handleResetToDefault}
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

      {/* Navigation Sub-Tabs Bar */}
      <ModuleTabs
        tabs={[
          { id: 'resultado', label: 'RESULTADO (Apuração Semanal)', icon: Calculator },
          { id: 'registros', label: 'REGISTROS (Lançamentos Diários)', icon: FileSpreadsheet, badge: records.length },
          { id: 'tabela_precos', label: 'Plan1 (Tabela Mestra e INPC)', icon: DollarSign },
          { id: 'email', label: 'E-MAIL (Comunicação Pronta)', icon: Mail },
          { id: 'etiqueta', label: 'ETIQUETA (Ficha de Doca)', icon: Tag, badge: tickets.length },
          { id: 'simulador', label: 'SIMULADOR DE CUSTO', icon: Sparkles }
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
            guaranteedDailyRate={CURRENT_GUARANTEED_DAILY_RATE}
            onNavigateToTab={tabKey => setActiveTab(tabKey)}
            onOpenNewRecordModal={d => {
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
            guaranteedRates={GUARANTEED_DAILY_RATES}
            onUpdatePriceTable={setPriceTable}
          />
        )}

        {activeTab === 'email' && (
          <MovimentacaoEmailTab
            records={records}
            priceTable={priceTable}
            guaranteedDailyRate={CURRENT_GUARANTEED_DAILY_RATE}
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

        {activeTab === 'simulador' && (
          <MovimentacaoSimuladorTab
            priceTable={priceTable}
            guaranteedDailyRate={CURRENT_GUARANTEED_DAILY_RATE}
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
        editingRecord={editingRecord}
      />

      {/* Modal Etiqueta */}
      <NovaEtiquetaModal
        isOpen={isTicketModalOpen}
        onClose={() => setIsTicketModalOpen(false)}
        onSave={handleSaveTicket}
        priceTable={priceTable}
      />
      </ModuleContainer>
    </div>
  );
};
