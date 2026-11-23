import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ModuleTabs } from '../ModuleTabs';
import React, { useState, useEffect, useMemo } from 'react';
import {
  LayoutDashboard,
  Database,
  Building2,
  QrCode,
  Archive,
  FileCheck,
  ShieldCheck,
  Plus,
  Download,
  Sparkles,
  Layers,
  Wrench,
  Tag,
  ChevronRight
} from 'lucide-react';
import { AssetRecord, MacroArea, AssetCategory, SetorPatrimonial } from './types';
import { DEFAULT_SETORES_PATRIMONIAIS, DEFAULT_ASSET_RECORDS } from './mockData';
import { exportAssetsToCsv, exportAssetsToPdf, getAssetVinculos } from './utils';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';
import { useUI } from '../../context/UIContext';
import { ContextualCreateButton } from '../common';

// Tabs
import { InventarioCentralAtivosTab } from './tabs/InventarioCentralAtivosTab';
import { InventarioDashboardTab } from './tabs/InventarioDashboardTab';
import { InventarioAmbientesTab } from './tabs/InventarioAmbientesTab';
import { InventarioEtiquetasTab } from './tabs/InventarioEtiquetasTab';
import { InventarioDesativadosTab } from './tabs/InventarioDesativadosTab';
import { InventarioAuditoriaTab } from './tabs/InventarioAuditoriaTab';

// Modals
import { NovoAtivoModal } from './components/NovoAtivoModal';
import { FichaAtivoModal } from './components/FichaAtivoModal';
import { AssetDetailsModal } from './components/AssetDetailsModal';
import { TransferirAtivoModal } from './components/TransferirAtivoModal';
import { GerenciarSetoresModal } from './components/GerenciarSetoresModal';
import { ManutencaoAtivoFichaModal } from '../ordensServico/components/ManutencaoAtivoFichaModal';
import { manutencaoService } from '../../services/manutencaoService';


export type InventarioTabKey =
  | 'central'
  | 'ambientes'
  | 'etiquetas'
  | 'desativados'
  | 'dashboard'
  | 'auditoria'
  | 'revisao';

const STORAGE_KEY_ASSETS = 'capricornio_inventario_patrimonial_assets_v2';
const STORAGE_KEY_REVISIONS = 'capricornio_inventario_patrimonial_revisions_v2';

export const InventarioPatrimonialModuleView: React.FC = () => {
  const { addNotification } = useUI();
  const [activeTab, setActiveTab] = useState<InventarioTabKey>('central');

  // Consulta de integridade referencial com Ordens de Serviço e Planos de Manutenção
  const { data: allOsData } = useFirestoreCollection<any>('ordens_servico', { initialData: [] });
  const { data: allPlanosData } = useFirestoreCollection<any>('maintenance_plans', { initialData: [] });

  // Modal States
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<AssetRecord | null>(null);
  const [fichaAsset, setFichaAsset] = useState<AssetRecord | null>(null);
  const [isFichaModalOpen, setIsFichaModalOpen] = useState(false);
  const [selectedAssetForMaintenance, setSelectedAssetForMaintenance] = useState<AssetRecord | null>(null);
  const [isMaintenanceModalOpen, setIsMaintenanceModalOpen] = useState(false);

  // Asset Details 360 & Transfer Modal States
  const [detailsAsset, setDetailsAsset] = useState<AssetRecord | null>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [transferAsset, setTransferAsset] = useState<AssetRecord | null>(null);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);

  // Preselected room for new asset modal
  const [modalMacroArea, setModalMacroArea] = useState<MacroArea | undefined>(undefined);
  const [modalRoom, setModalRoom] = useState<string | undefined>(undefined);
  const [modalCategory, setModalCategory] = useState<AssetCategory | undefined>(undefined);
  const [modalParentEquipment, setModalParentEquipment] = useState<string | undefined>(undefined);

  // Assets State sincronizado com Cloud Firestore em tempo real
  const {
    data: assetsData,
    addDoc: addAssetDoc,
    updateDoc: updateAssetDoc,
    deleteDoc: deleteAssetDoc,
    batchDelete: batchDeleteAssets,
  } = useFirestoreCollection<AssetRecord>('inventario_patrimonial', {
    orderByField: 'tag',
    orderDirection: 'asc',
    initialData: []
  });

  const assets = useMemo(() => {
    const firestoreList = assetsData || [];
    const merged = [...firestoreList];
    DEFAULT_ASSET_RECORDS.forEach(def => {
      if (!merged.some(a => (a.tag || '').trim().toLowerCase() === def.tag.toLowerCase() || a.id === def.id)) {
        merged.push(def);
      }
    });
    return merged;
  }, [assetsData]);

  // Setores e Ambientes State sincronizado com Cloud Firestore em tempo real
  const {
    data: setoresData,
    addDoc: addSetorDoc,
    deleteDoc: deleteSetorDoc,
  } = useFirestoreCollection<SetorPatrimonial>('setores_patrimoniais', {
    orderByField: 'nome',
    orderDirection: 'asc',
    initialData: DEFAULT_SETORES_PATRIMONIAIS
  });

  // Lista de IDs de setores excluídos pelo usuário para evitar ressurreição
  const [deletedSectorIds, setDeletedSectorIds] = useState<string[]>(() => {
    try {
      const raw = typeof window !== 'undefined' ? localStorage.getItem('talos_patrimonio_deleted_setores') : null;
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  // Garante que todos os setores (padrão + customizados do Firestore) estejam integrados de forma segura,
  // impedindo que a criação ou exclusão de um setor apague os demais setores da planta.
  const setores = useMemo(() => {
    const map = new Map<string, SetorPatrimonial>();

    // 1. Carrega setores padrão da planta (exceto os que o usuário excluiu intencionalmente)
    DEFAULT_SETORES_PATRIMONIAIS.forEach(s => {
      if (!deletedSectorIds.includes(s.id)) {
        map.set(s.id, s);
      }
    });

    // 2. Mescla / adiciona os setores gerenciados no Cloud Firestore
    (setoresData || []).forEach(s => {
      if (!deletedSectorIds.includes(s.id)) {
        map.set(s.id, s);
      }
    });

    return Array.from(map.values());
  }, [setoresData, deletedSectorIds]);
  const [isGerenciarSetoresOpen, setIsGerenciarSetoresOpen] = useState(false);

  const handleSaveSetor = async (setor: SetorPatrimonial) => {
    if (deletedSectorIds.includes(setor.id)) {
      const next = deletedSectorIds.filter(id => id !== setor.id);
      setDeletedSectorIds(next);
      try {
        localStorage.setItem('talos_patrimonio_deleted_setores', JSON.stringify(next));
      } catch {}
    }
    await addSetorDoc(setor, setor.id);
  };

  const handleDeleteSetor = async (setorId: string) => {
    try {
      const next = Array.from(new Set([...deletedSectorIds, setorId]));
      setDeletedSectorIds(next);
      localStorage.setItem('talos_patrimonio_deleted_setores', JSON.stringify(next));
    } catch {}
    await deleteSetorDoc(setorId);
  };

  // Handlers sincronizados com Firestore
  const handleSaveAsset = async (asset: AssetRecord) => {
    await addAssetDoc(asset, asset.id);
  };

  const handleDeleteAsset = async (id: string) => {
    const targetAsset = assets.find(a => a.id === id || a.tag === id);
    const targetId = targetAsset ? targetAsset.id : id;
    await updateAssetDoc(targetId, {
      status: 'DESATIVADO',
      deactivationDate: new Date().toISOString().split('T')[0],
      deactivationReason: 'Baixa solicitada pelo operador',
      destination: 'ARMAZEM_INSERVIVEIS'
    });
    addNotification?.(`Ativo ${targetAsset?.tag || id} marcado como Desativado / Baixa Patrimonial.`, 'info');
  };

  const handleDeleteAssetPermanently = async (id: string) => {
    const targetAsset = assets.find(a => a.id === id || a.tag === id);
    const targetId = targetAsset ? targetAsset.id : id;
    const targetTag = targetAsset?.tag || id;

    // Bloqueio rigoroso de integridade referencial: O.S. e Planos Preventivos
    const vinculos = getAssetVinculos(targetAsset || { id: targetId, tag: targetTag }, allOsData || [], allPlanosData || []);

    if (vinculos.hasVinculos) {
      addNotification?.(
        `Não é permitido excluir permanentemente o ativo ${targetTag} pois ele possui ${vinculos.detalhes.join(' e ')}. Para preservar a rastreabilidade técnica e auditoria, mantenha o item como Desativado / Baixa Patrimonial.`,
        'error'
      );
      return;
    }

    // Exclusão definitiva para itens sem histórico
    await deleteAssetDoc(targetId);
    addNotification?.(`Ativo ${targetTag} excluído definitivamente do cadastro.`, 'info');
  };

  const handleBatchDeactivateAssets = async (ids: string[]) => {
    const today = new Date().toISOString().split('T')[0];
    for (const id of ids) {
      await updateAssetDoc(id, {
        status: 'DESATIVADO',
        deactivationDate: today,
        deactivationReason: 'Baixa em lote solicitada pelo operador',
        destination: 'ARMAZEM_INSERVIVEIS'
      });
    }
  };

  const handleBatchDeleteAssetsPermanently = async (ids: string[]) => {
    const allowedIds: string[] = [];
    let blockedCount = 0;

    for (const id of ids) {
      const targetAsset = assets.find(a => a.id === id || a.tag === id);
      const targetId = targetAsset ? targetAsset.id : id;
      const vinculos = getAssetVinculos(targetAsset || { id: targetId }, allOsData || [], allPlanosData || []);

      if (vinculos.hasVinculos) {
        blockedCount++;
      } else {
        allowedIds.push(targetId);
      }
    }

    if (allowedIds.length > 0) {
      await batchDeleteAssets(allowedIds);
      addNotification?.(`${allowedIds.length} ativo(s) sem histórico excluídos permanentemente.`, 'info');
    }

    if (blockedCount > 0) {
      addNotification?.(
        `${blockedCount} ativo(s) não puderam ser excluídos definitivamente porque possuem histórico de O.S ou planos preventivos vinculados.`,
        'error'
      );
    }
  };

  const handleBatchReactivateAssets = async (ids: string[]) => {
    for (const id of ids) {
      await updateAssetDoc(id, {
        status: 'ATIVO',
        deactivationReason: undefined,
        destination: undefined
      });
    }
  };

  const handleReactivateAsset = async (id: string) => {
    await updateAssetDoc(id, {
      status: 'ATIVO',
      deactivationReason: undefined,
      destination: undefined
    });
  };

  const handleOpenNewModal = (macro?: MacroArea, roomName?: string, cat?: AssetCategory, parentTag?: string) => {
    setEditingAsset(null);
    setModalMacroArea(macro);
    setModalRoom(roomName);
    setModalCategory(cat);
    setModalParentEquipment(parentTag);
    setIsNewModalOpen(true);
  };

  const handleEditAsset = (asset: AssetRecord) => {
    setEditingAsset(asset);
    setIsNewModalOpen(true);
  };

  const handleViewFicha = (asset: AssetRecord) => {
    setFichaAsset(asset);
    setIsFichaModalOpen(true);
  };

  const handleSelectAsset = (asset: AssetRecord) => {
    setDetailsAsset(asset);
    setIsDetailsModalOpen(true);
  };

  const handleOpenTransfer = (asset: AssetRecord) => {
    setTransferAsset(asset);
    setIsTransferModalOpen(true);
  };

  const handleSaveTransfer = async (updatedAsset: AssetRecord) => {
    await updateAssetDoc(updatedAsset.id, updatedAsset);
    if (detailsAsset && detailsAsset.id === updatedAsset.id) {
      setDetailsAsset(updatedAsset);
    }
  };

  const handleUpdateAssetFromDetails = async (updatedAsset: AssetRecord) => {
    await updateAssetDoc(updatedAsset.id, updatedAsset);
    setDetailsAsset(updatedAsset);
  };

  const handleViewMaintenanceHistory = (asset: AssetRecord) => {
    setSelectedAssetForMaintenance(asset);
    setIsMaintenanceModalOpen(true);
  };

  const handleOpenNovaOs = (ativoTag?: string) => {
    manutencaoService.openNovaOsModal(ativoTag);
  };



  return (
    <div className="relative min-h-screen">
      {/* Background Exclusivo da aba Registro Patrimonial (35% Opacidade) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/inventario_patrimonial_bg.jpg?v=2" 
          alt="Registro Patrimonial e Plaqueta de Ativo Fixo" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-100/70 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-amber-500/5 via-transparent to-slate-200/80 dark:to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        {/* Top Header Navigation Bar */}
        <ModuleBanner
          title="Registro Patrimonial"
          subtitle="Gestão técnica de ativos e equipamentos com identificação física e histórico integrado."
          badgeText="Central de Gestão de Ativos"
          icon={<Building2 size={24} />}
          themeColor="slate"
          backgroundImage="/inventario_patrimonial_bg.jpg?v=2"
          actions={
          <>
            <button
              onClick={() => exportAssetsToPdf(assets, 'Relatório Geral de Inventário Patrimonial', 'Todos os Ambientes e Ativos')}
              className="px-3.5 py-2 text-xs font-bold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white transition-colors flex items-center gap-1.5 shadow-sm cursor-pointer"
              title="Gerar PDF para auditoria de campo com formulário de checagem"
            >
              <Download size={14} />
              Exportar PDF
            </button>
            <button
              onClick={() => exportAssetsToCsv(assets)}
              className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/90 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Download size={14} />
              CSV
            </button>
          </>
        }
      />

      {/* ModuleTabs Standard Navigation Bar */}
      <ModuleTabs
        tabs={[
          { id: 'central', label: 'Central de Ativos', icon: Database, badge: assets.length },
          { id: 'ambientes', label: 'Setores e Localizações', icon: Building2 },
          { id: 'etiquetas', label: 'Etiquetas', icon: QrCode },
          { id: 'dashboard', label: 'Analytics e Indicadores', icon: LayoutDashboard },
          { id: 'desativados', label: 'Descomissionamento e Baixas', icon: Archive, badge: assets.filter(a => a.status === 'DESATIVADO' || a.status === 'BAIXADO').length || undefined },
          { id: 'auditoria', label: 'Auditoria e Movimentações', icon: ShieldCheck }
        ]}
        activeTab={activeTab === 'revisao' ? 'auditoria' : activeTab}
        onChange={(tabId) => setActiveTab(tabId as any)}
        themeColor="amber"
      />

      {/* Trilha de Navegação (Breadcrumb) + Botão Contextual Global de Criação (+) */}
      <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="px-3 py-1.5 bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 rounded-xl flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 font-semibold shadow-2xs flex-1 min-w-0 overflow-x-auto">
          <span className="text-slate-400 dark:text-slate-500 shrink-0">Módulo</span>
          <ChevronRight size={13} className="text-slate-400 shrink-0" />
          <span className="text-slate-700 dark:text-slate-300 font-bold shrink-0">Registro Patrimonial</span>
          <ChevronRight size={13} className="text-slate-400 shrink-0" />
          {activeTab === 'central' && (
            <span className="text-amber-700 dark:text-amber-400 font-black shrink-0">Central de Ativos</span>
          )}
          {activeTab === 'ambientes' && (
            <span className="text-amber-700 dark:text-amber-400 font-black shrink-0">Setores e Localizações</span>
          )}
          {activeTab === 'etiquetas' && (
            <span className="text-amber-700 dark:text-amber-400 font-black shrink-0">Etiquetas e QR Code</span>
          )}
          {activeTab === 'dashboard' && (
            <span className="text-amber-700 dark:text-amber-400 font-black shrink-0">Analytics e Indicadores</span>
          )}
          {activeTab === 'desativados' && (
            <span className="text-amber-700 dark:text-amber-400 font-black shrink-0">Descomissionamento e Baixas</span>
          )}
          {(activeTab === 'auditoria' || activeTab === 'revisao') && (
            <span className="text-amber-700 dark:text-amber-400 font-black shrink-0">Auditoria e Movimentações</span>
          )}
        </div>

        <div className="shrink-0 flex items-center justify-end">
          <ContextualCreateButton
            label={
              activeTab === 'ambientes'
                ? 'Novo Ativo no Setor'
                : activeTab === 'desativados'
                ? 'Novo Ativo Baixado'
                : 'Novo Ativo'
            }
            themeColor="amber"
            onClick={() => handleOpenNewModal()}
          />
        </div>
      </div>

      {/* Main Tab Content */}
      <div className="transition-all">
        {activeTab === 'central' && (
          <InventarioCentralAtivosTab
            assets={assets}
            onOpenNewAsset={() => handleOpenNewModal()}
            onSelectAsset={handleSelectAsset}
            onOpenNovaOs={handleOpenNovaOs}
            onOpenTransferir={handleOpenTransfer}
            onEditAsset={handleEditAsset}
            onDeleteAsset={handleDeleteAsset}
            onViewHistoricoManutencao={handleViewMaintenanceHistory}
          />
        )}

        {activeTab === 'dashboard' && (
          <InventarioDashboardTab
            assets={assets}
            setores={setores}
            onSelectMacroArea={macro => {
              setActiveTab('ambientes');
            }}
            onNavigateToTab={tab => setActiveTab(tab as InventarioTabKey)}
          />
        )}

        {activeTab === 'ambientes' && (
          <InventarioAmbientesTab
            assets={assets}
            setores={setores}
            onSaveSetor={handleSaveSetor}
            onDeleteSetor={handleDeleteSetor}
            onOpenNewModalWithRoom={(macro, room, cat, parentTag) => handleOpenNewModal(macro, room, cat, parentTag)}
            onEditAsset={handleEditAsset}
            onViewFicha={handleSelectAsset}
            onViewHistoricoManutencao={handleViewMaintenanceHistory}
            onOpenNovaOs={handleOpenNovaOs}
          />
        )}

        {activeTab === 'etiquetas' && (
          <InventarioEtiquetasTab
            assets={assets}
            setores={setores}
            onSelectAssetForFicha={handleSelectAsset}
          />
        )}

        {activeTab === 'desativados' && (
          <InventarioDesativadosTab
            assets={assets}
            allOs={allOsData}
            allPlanos={allPlanosData}
            onReactivateAsset={handleReactivateAsset}
            onBatchReactivateAssets={handleBatchReactivateAssets}
            onOpenNewDeactivatedModal={() => handleOpenNewModal(undefined, undefined, undefined)}
            onDeleteAssetPermanently={handleDeleteAssetPermanently}
            onBatchDeleteAssetPermanently={handleBatchDeleteAssetsPermanently}
          />
        )}

        {(activeTab === 'auditoria' || activeTab === 'revisao') && (
          <InventarioAuditoriaTab
            assets={assets}
            onSelectAsset={handleSelectAsset}
            onOpenTransferir={handleOpenTransfer}
          />
        )}
      </div>

      {/* New / Edit Asset Modal */}
      <NovoAtivoModal
        isOpen={isNewModalOpen}
        onClose={() => {
          setIsNewModalOpen(false);
          setEditingAsset(null);
          setModalMacroArea(undefined);
          setModalRoom(undefined);
          setModalCategory(undefined);
          setModalParentEquipment(undefined);
        }}
        onSave={handleSaveAsset}
        editingAsset={editingAsset}
        initialMacroArea={modalMacroArea}
        initialRoom={modalRoom}
        initialCategory={modalCategory}
        initialParentEquipment={modalParentEquipment}
        allAssets={assets}
        setores={setores}
        onOpenGerenciarSetores={() => setIsGerenciarSetoresOpen(true)}
      />

      {/* Gerenciar Setores e Ambientes Modal */}
      <GerenciarSetoresModal
        isOpen={isGerenciarSetoresOpen}
        onClose={() => setIsGerenciarSetoresOpen(false)}
        setores={setores}
        assets={assets}
        onSaveSetor={handleSaveSetor}
        onDeleteSetor={handleDeleteSetor}
      />

      {/* Asset Details 360 Hub Modal */}
      <AssetDetailsModal
        isOpen={isDetailsModalOpen}
        onClose={() => {
          setIsDetailsModalOpen(false);
          setDetailsAsset(null);
        }}
        asset={detailsAsset}
        onOpenNovaOs={handleOpenNovaOs}
        onOpenTransferir={handleOpenTransfer}
        onEditAsset={(asset) => {
          setIsDetailsModalOpen(false);
          handleEditAsset(asset);
        }}
        onUpdateAsset={handleUpdateAssetFromDetails}
      />

      {/* Transfer Asset Modal */}
      <TransferirAtivoModal
        isOpen={isTransferModalOpen}
        onClose={() => {
          setIsTransferModalOpen(false);
          setTransferAsset(null);
        }}
        asset={transferAsset}
        onSaveTransfer={handleSaveTransfer}
      />

      {/* Ficha Individual Asset Modal */}
      <FichaAtivoModal
        isOpen={isFichaModalOpen}
        onClose={() => {
          setIsFichaModalOpen(false);
          setFichaAsset(null);
        }}
        asset={fichaAsset}
        onViewHistoricoManutencao={handleViewMaintenanceHistory}
        onOpenNovaOs={handleOpenNovaOs}
      />

      {/* Modal Completo de Manutenção / Histórico de O.S (CMMS Confiabilidade) */}
      <ManutencaoAtivoFichaModal
        isOpen={isMaintenanceModalOpen}
        ativo={selectedAssetForMaintenance}
        onClose={() => {
          setIsMaintenanceModalOpen(false);
          setSelectedAssetForMaintenance(null);
        }}
        onOpenNovaOsParaAtivo={(tag) => handleOpenNovaOs(tag)}
      />
      </ModuleContainer>
    </div>
  );
};
