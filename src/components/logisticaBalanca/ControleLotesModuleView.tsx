// src/components/logisticaBalanca/ControleLotesModuleView.tsx
// Módulo de Operações Balança • Controle de Lotes

import React, { useState } from 'react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { Scale } from 'lucide-react';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';
import { useNotify } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';
import { ControleLoteRecord } from './types';
import { MOCK_CONTROLE_LOTES } from './mockData';

// Tabs e Modais
import { ControleLotesTab } from './tabs/ControleLotesTab';
import { NovoControleLoteModal } from './components/NovoControleLoteModal';

export const ControleLotesModuleView: React.FC = () => {
  const { notify } = useNotify();
  const { user } = useAuth();

  // Modais de Controle de Lotes
  const [isNovoModalOpen, setIsNovoModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<ControleLoteRecord | null>(null);

  // Sincronização em tempo real do Controle de Lotes no Firestore com carga instantânea (0ms)
  const {
    data: records,
    loading: isLoading,
    addDoc,
    updateDoc,
    deleteDoc
  } = useFirestoreCollection<ControleLoteRecord>('controle_lotes_balanca', {
    orderByField: 'data',
    orderDirection: 'desc',
    initialData: MOCK_CONTROLE_LOTES
  });

  // Handlers CRUD
  const handleSaveRecord = async (data: Omit<ControleLoteRecord, 'id'> & { id?: string }) => {
    try {
      const currentUserName = user?.username || user?.email || 'Operador Balança';
      if (editingRecord) {
        // Atualizar
        await updateDoc(editingRecord.id, {
          ...data,
          atualizadoEm: new Date().toISOString()
        });
        notify.success(`Lote ${data.lote} atualizado com sucesso!`);
      } else {
        // Criar
        const newId = data.id || `LOTE-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
        await addDoc({
          ...data,
          id: newId,
          criadoPor: currentUserName,
          criadoEm: new Date().toISOString()
        }, newId);
        notify.success(`Lote ${data.lote} cadastrado com sucesso!`);
      }
      setEditingRecord(null);
      setIsNovoModalOpen(false);
    } catch (err: any) {
      console.error('Erro ao salvar lote:', err);
      notify.error(`Erro ao salvar: ${err.message || 'Falha na conexão com banco de dados'}`);
    }
  };

  const handleDeleteRecord = async (id: string) => {
    try {
      await deleteDoc(id);
      notify.success('Registro de lote excluído com sucesso!');
    } catch (err: any) {
      console.error('Erro ao deletar lote:', err);
      notify.error(`Erro ao excluir lote: ${err.message}`);
    }
  };

  return (
    <div className="relative min-h-screen">
      {/* Background Exclusivo do Módulo Controle de Lotes (35% Opacidade Homologado) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/logistica_balanca_bg.jpg?v=1" 
          alt="Operações Balança • Controle de Lotes" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-indigo-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        {/* Top Banner do Módulo Homologado */}
        <ModuleBanner
          title="OPERAÇÕES BALANÇA • CONTROLE DE LOTES"
          subtitle="Aferição de pesagens, conferência de quebras/acréscimos e logística rodoviária de embarques."
          badgeText="Balança Rodoviária & Armazém"
          icon={<Scale size={24} />}
          themeColor="indigo"
          backgroundImage="/logistica_balanca_bg.jpg?v=1"
        />

        {/* Conteúdo Principal do Módulo */}
        <div className="mt-4">
          <ControleLotesTab
            records={records}
            onOpenNovoModal={() => {
              setEditingRecord(null);
              setIsNovoModalOpen(true);
            }}
            onOpenEditarModal={(rec) => {
              setEditingRecord(rec);
              setIsNovoModalOpen(true);
            }}
            onDeleteRecord={handleDeleteRecord}
            isLoading={isLoading}
          />
        </div>
      </ModuleContainer>

      {/* Modal de Criação / Edição de Lote */}
      <NovoControleLoteModal
        isOpen={isNovoModalOpen}
        onClose={() => {
          setIsNovoModalOpen(false);
          setEditingRecord(null);
        }}
        onSave={handleSaveRecord}
        editingRecord={editingRecord}
      />
    </div>
  );
};

export default ControleLotesModuleView;
