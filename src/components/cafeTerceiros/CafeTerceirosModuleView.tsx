import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ModuleTabs } from '../ModuleTabs';
import React, { useState } from 'react';
import {
  Layers,
  FileSpreadsheet,
  Printer,
  History,
  Building2,
  Plus,
  Sparkles,
  ShieldCheck,
  AlertTriangle
} from 'lucide-react';
import {
  ThirdPartyMovement,
  DocumentRevisionF057
} from './types';
import {
  INITIAL_F057_REVISIONS
} from './mockData';
import { RegistroMovimentacoesTab } from './tabs/RegistroMovimentacoesTab';
import { RegistroMovimentacoesImpreTab } from './tabs/RegistroMovimentacoesImpreTab';
import { ControleRevisaoTab } from './tabs/ControleRevisaoTab';
import { ExtratoClienteTab } from './tabs/ExtratoClienteTab';
import { NovaMovimentacaoModal } from './components/NovaMovimentacaoModal';
import { ConfirmDeleteModal } from '../common/SecurityModals/ConfirmDeleteModal';
import { ContextualCreateButton } from '../common/GlobalFab/ContextualCreateButton';

import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';

export const CafeTerceirosModuleView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'registro' | 'impre' | 'extrato' | 'revisao'>('registro');

  // Movements state sincronizado em tempo real no Cloud Firestore
  const {
    data: movements,
    addDoc: addMovementDoc,
    updateDoc: updateMovementDoc,
    deleteDoc: deleteMovementDoc,
    batchDelete: batchDeleteMovements,
    batchAdd: batchAddMovements,
  } = useFirestoreCollection<ThirdPartyMovement>('cafe_terceiros', {
    orderByField: 'data',
    orderDirection: 'desc',
    initialData: [],
  });

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingMovement, setEditingMovement] = useState<ThirdPartyMovement | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  // Handlers
  const handleSaveMovement = async (newMov: ThirdPartyMovement) => {
    const exists = movements.some(m => m.id === newMov.id);
    if (exists) {
      await updateMovementDoc(newMov.id, newMov);
    } else {
      await addMovementDoc(newMov, newMov.id);
    }
    setEditingMovement(null);
  };

  const handleEditMovement = (mov: ThirdPartyMovement) => {
    setEditingMovement(mov);
    setIsModalOpen(true);
  };

  const handleDeleteMovement = (id: string) => {
    setDeleteId(id);
  };

  const handleBatchDeleteMovements = async (ids: string[]) => {
    await batchDeleteMovements(ids);
  };

  const pendingWarnings = movements.filter(m => m.incompleteWarning).length;

  return (
    <div className="relative min-h-screen">
      {/* Background Exclusivo da aba Café de Terceiros (35% Opacidade) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/cafe_terceiros_bg.jpg?v=1" 
          alt="Movimentação de Café de Terceiros e Lotes Segregados" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-amber-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        {/* Breadcrumb Contextual Homologado */}
        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2 flex items-center gap-1.5">
          <span className="hover:text-slate-700 dark:hover:text-slate-200">Módulo</span>
          <span>›</span>
          <span className="hover:text-slate-700 dark:hover:text-slate-200">Qualidade e Recepção de Café</span>
          <span>›</span>
          <span className="text-amber-600 dark:text-amber-400 font-bold">Café de Terceiros</span>
        </div>

        {/* Top Banner Controlado SGQ F_057 */}
        <ModuleBanner
          title="Movimentação de Café de Terceiros"
          subtitle="Controle e rastreabilidade de café armazenado e rebeneficiado para terceiros com detalhamento por máquina."
          badgeText="F_057 • Ver.00"
          icon={<Layers size={24} />}
          themeColor="amber"
          backgroundImage="/cafe_terceiros_bg.jpg?v=1"
          actions={
            <ContextualCreateButton
              label="Novo Lançamento"
              themeColor="amber"
              onClick={() => {
                setEditingMovement(null);
                setIsModalOpen(true);
              }}
            />
          }
        />

      {/* Sub-Tabs Bar */}
      <ModuleTabs
        tabs={[
          { id: 'registro', label: 'REGISTRO_DE_MOVIMENTAÇÕES (Livro Principal)', icon: FileSpreadsheet, badge: movements.length },
          { id: 'impre', label: 'REGISTRO_DE_MOVIMENTAÇÕES_IMPRE (Para Impressão)', icon: Printer },
          { id: 'extrato', label: 'EXTRATO E FATURAMENTO POR CLIENTE', icon: Building2 },
          { id: 'revisao', label: 'CONTROLE DE REVISÃO', icon: History }
        ]}
        activeTab={activeTab}
        onChange={(tabId) => setActiveTab(tabId as any)}
        themeColor="amber"
      />

      {/* Sub-Tabs Content Router */}
      <div>
        {activeTab === 'registro' && (
          <RegistroMovimentacoesTab
            movements={movements}
            onOpenNewModal={() => {
              setEditingMovement(null);
              setIsModalOpen(true);
            }}
            onEditMovement={handleEditMovement}
            onDeleteMovement={handleDeleteMovement}
            onBatchDeleteMovements={handleBatchDeleteMovements}
          />
        )}

        {activeTab === 'impre' && <RegistroMovimentacoesImpreTab />}

        {activeTab === 'extrato' && <ExtratoClienteTab movements={movements} />}

        {activeTab === 'revisao' && <ControleRevisaoTab revisions={INITIAL_F057_REVISIONS} />}
      </div>

      {/* Modal Lançamento / Edição */}
      <NovaMovimentacaoModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingMovement(null);
        }}
        onSave={handleSaveMovement}
        editingMovement={editingMovement}
        totalExistingRows={movements.length}
      />

      {/* Modal Oficial de Exclusão com Digitação de EXCLUIR */}
      <ConfirmDeleteModal
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={async () => {
          if (deleteId) {
            await deleteMovementDoc(deleteId);
            setDeleteId(null);
          }
        }}
        title="Excluir Lançamento de Café de Terceiros"
        itemDescription="Lançamento do livro de movimentações de terceiros"
        impactWarning="Tem certeza que deseja remover este lançamento do livro principal de movimentações? Esta ação não pode ser desfeita."
      />
      </ModuleContainer>
    </div>
  );
};
