import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ModuleTabs } from '../ModuleTabs';
import React, { useState, useEffect } from 'react';
import { useNotify } from '../../context/NotificationContext';
import { 
  Flame, 
  FileSpreadsheet, 
  Calculator, 
  BarChart3, 
  RotateCcw, 
  Settings,
  X,
  Save,
  Truck
} from 'lucide-react';
import { GlpSubTab, GlpExchangeRecord, EquipmentInfo } from './types';
import { 
  INITIAL_GLP_RECORDS, 
  DEFAULT_EQUIPMENTS,
  STANDARD_BOTIJAO_COST
} from './mockData';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';
import { GlpRegistroTab } from './tabs/GlpRegistroTab';
import { GlpConsumoCalcTab } from './tabs/GlpConsumoCalcTab';
import { GlpDashboardTab } from './tabs/GlpDashboardTab';

export const GlpModuleView: React.FC = () => {
  const { notify } = useNotify();
  const [activeTab, setActiveTab] = useState<GlpSubTab>('dashboard');

  // Expurgar qualquer preferência legada de sub-aba
  useEffect(() => {
    try {
      localStorage.removeItem('talos_glp_active_subtab');
    } catch {}
  }, []);

  // Registros de trocas de GLP sincronizados em tempo real no Cloud Firestore
  const {
    data: records,
    addDoc: addRecordDoc,
    updateDoc: updateRecordDoc,
    deleteDoc: deleteRecordDoc,
    batchDelete: batchDeleteRecords,
    batchAdd: batchAddRecords,
  } = useFirestoreCollection<GlpExchangeRecord>('consumo_glp', {
    orderByField: 'data',
    orderDirection: 'desc',
    initialData: INITIAL_GLP_RECORDS,
  });

  // Equipamentos e Custo Padrão persistidos
  const [equipments, setEquipments] = useState<EquipmentInfo[]>(() => {
    try {
      const saved = localStorage.getItem('talos_glp_equipments');
      if (saved) return JSON.parse(saved);
    } catch {}
    return DEFAULT_EQUIPMENTS;
  });

  const [standardCost, setStandardCost] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('talos_glp_standard_cost');
      if (saved) {
        const parsed = parseFloat(saved);
        if (!isNaN(parsed) && parsed > 0) return parsed;
      }
    } catch {}
    return STANDARD_BOTIJAO_COST;
  });

  // Modal de Configuração de Equipamentos & Custo
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [editingEquipments, setEditingEquipments] = useState<EquipmentInfo[]>(equipments);
  const [editingCost, setEditingCost] = useState<string>(standardCost.toString());

  const showToast = (msg: string, type: 'success' | 'info' = 'success') => {
    notify[type]({
      title: 'Consumo de GLP',
      message: msg
    });
  };

  const handleOpenConfig = () => {
    setEditingEquipments(JSON.parse(JSON.stringify(equipments)));
    setEditingCost(standardCost.toString());
    setIsConfigModalOpen(true);
  };

  const handleSaveConfig = () => {
    const costNum = parseFloat(editingCost);
    if (isNaN(costNum) || costNum <= 0) {
      alert('Informe um custo unitário válido para o botijão.');
      return;
    }

    setEquipments(editingEquipments);
    setStandardCost(costNum);

    try {
      localStorage.setItem('talos_glp_equipments', JSON.stringify(editingEquipments));
      localStorage.setItem('talos_glp_standard_cost', costNum.toString());
    } catch {}

    setIsConfigModalOpen(false);
    showToast('Configurações de empilhadeiras e custo de GLP salvas com sucesso!');
  };

  // Synchronize records
  const handleAddRecord = async (newRecordData: Omit<GlpExchangeRecord, 'id' | 'createdAt'>) => {
    const newId = `GLP_${newRecordData.data.replace(/-/g, '')}_${String(records.length + 1).padStart(3, '0')}`;
    const newRecord: GlpExchangeRecord = {
      ...newRecordData,
      id: newId,
      createdAt: new Date().toISOString(),
    };

    await addRecordDoc(newRecord, newId);
    showToast('Nova troca de botijão registrada com sucesso!');
  };

  const handleUpdateRecord = async (updatedRecord: GlpExchangeRecord) => {
    await updateRecordDoc(updatedRecord.id, updatedRecord);
    showToast('Registro de troca atualizado com sucesso!');
  };

  const handleDeleteRecord = async (id: string) => {
    await deleteRecordDoc(id);
    showToast('Registro excluído com sucesso!', 'info');
  };

  const handleBatchDeleteRecords = async (ids: string[]) => {
    await batchDeleteRecords(ids);
    showToast(`${ids.length} registros excluídos com sucesso!`, 'info');
  };

  const handleResetToDefaults = async () => {
    if (window.confirm('Deseja restaurar os registros e parâmetros oficiais de consumo de GLP?')) {
      await batchDeleteRecords(records.map(r => r.id));
      await batchAddRecords(INITIAL_GLP_RECORDS);
      setEquipments(DEFAULT_EQUIPMENTS);
      setStandardCost(STANDARD_BOTIJAO_COST);
      try {
        localStorage.removeItem('talos_glp_equipments');
        localStorage.removeItem('talos_glp_standard_cost');
      } catch {}
      showToast('Dados e parâmetros restaurados para o padrão oficial de fábrica!');
    }
  };

  return (
    <div className="relative min-h-screen">
      {/* Background Exclusivo da aba Consumo de GLP (35% Opacidade) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/consumo_glp_bg.jpg?v=1" 
          alt="Controle de Consumo de Gás GLP P20" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-orange-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">

        {/* Main Header with Document Metadata F_052 */}
        <ModuleBanner
          title="Controle de Consumo de Gás GLP"
          subtitle="Gestão de eficiência energética de empilhadeiras P20, histórico de trocas e controle de autonomia operacional."
          badgeText="F_052 • Ver.00"
          icon={<Flame size={24} />}
          themeColor="orange"
          backgroundImage="/consumo_glp_bg.jpg?v=1"
          actions={
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleOpenConfig}
                className="px-3.5 py-2 text-xs font-semibold text-slate-300 bg-slate-800/90 hover:bg-slate-700 rounded-xl flex items-center gap-1.5 transition-colors border border-slate-700 cursor-pointer shadow-sm"
                title="Configurar especificações das empilhadeiras e custo padrão do botijão"
              >
                <Settings size={14} className="text-amber-400" /> Configurar Empilhadeiras e Custos
              </button>
              <button
                type="button"
                onClick={handleResetToDefaults}
                className="px-3.5 py-2 text-xs font-semibold text-slate-300 bg-slate-800/90 hover:bg-slate-700 rounded-xl flex items-center gap-1.5 transition-colors border border-slate-700 cursor-pointer shadow-sm"
                title="Restaurar registros originais de 2025–2026 (97 trocas)"
              >
                <RotateCcw size={14} /> Restaurar Base
              </button>
            </div>
          }
        />

        {/* 3 Architecture Sub-Tabs Oficiais */}
        <ModuleTabs
          tabs={[
            { id: 'dashboard', label: '1. Dashboard e Indicadores', icon: BarChart3 },
            { id: 'registro', label: '2. Registro de Trocas', icon: FileSpreadsheet, badge: records.length },
            { id: 'consumo', label: '3. Cálculo de Consumo', icon: Calculator },
          ]}
          activeTab={activeTab}
          onChange={(tabId) => setActiveTab(tabId as GlpSubTab)}
          themeColor="orange"
        />

        {/* Active Tab Component Render */}
        <div>
          {activeTab === 'dashboard' && (
            <GlpDashboardTab
              records={records}
              equipments={equipments}
            />
          )}

          {activeTab === 'registro' && (
            <GlpRegistroTab
              records={records}
              equipments={equipments}
              standardCost={standardCost}
              onAddRecord={handleAddRecord}
              onUpdateRecord={handleUpdateRecord}
              onDeleteRecord={handleDeleteRecord}
              onBatchDeleteRecords={handleBatchDeleteRecords}
              onResetToDefaults={handleResetToDefaults}
            />
          )}

          {activeTab === 'consumo' && (
            <GlpConsumoCalcTab
              records={records}
              equipments={equipments}
            />
          )}
        </div>
      </ModuleContainer>

      {/* Modal de Configurações das Empilhadeiras e Custo do Botijão */}
      {isConfigModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500">
                  <Settings size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Parâmetros das Empilhadeiras e Custo de GLP
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Ajuste as características técnicas dos equipamentos e valor unitário do botijão P20
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsConfigModalOpen(false)}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
              {/* Custo Padrão do Botijão */}
              <div className="bg-amber-50 dark:bg-amber-950/30 p-4 rounded-xl border border-amber-200 dark:border-amber-900/50">
                <label className="block text-xs font-bold text-amber-900 dark:text-amber-300 uppercase tracking-wider mb-1.5">
                  Custo Unitário do Botijão P20 (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={editingCost}
                  onChange={(e) => setEditingCost(e.target.value)}
                  className="w-full text-sm bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 rounded-xl px-3 py-2 text-slate-900 dark:text-slate-100 font-bold focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
                <span className="text-[11px] text-amber-700 dark:text-amber-400 mt-1 block">
                  Valor aplicado como padrão em novos registros de trocas de botijões P20.
                </span>
              </div>

              {/* Configurações por Empilhadeira */}
              <div className="space-y-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Truck size={14} className="text-amber-500" />
                  Especificações das Empilhadeiras
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {editingEquipments.map((eq, index) => (
                    <div 
                      key={eq.tag} 
                      className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3"
                    >
                      <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-700">
                        <span className="font-black text-sm text-slate-900 dark:text-slate-100">
                          {eq.tag}
                        </span>
                        <select
                          value={eq.status}
                          onChange={(e) => {
                            const updated = [...editingEquipments];
                            updated[index].status = e.target.value as any;
                            setEditingEquipments(updated);
                          }}
                          className="text-[11px] font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-slate-700 dark:text-slate-300"
                        >
                          <option value="OPERACIONAL">OPERACIONAL</option>
                          <option value="MANUTENÇÃO">MANUTENÇÃO</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                          Nome / Descrição
                        </label>
                        <input
                          type="text"
                          value={eq.nome}
                          onChange={(e) => {
                            const updated = [...editingEquipments];
                            updated[index].nome = e.target.value;
                            setEditingEquipments(updated);
                          }}
                          className="w-full text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-slate-100"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                            Capacidade
                          </label>
                          <input
                            type="text"
                            value={eq.capacidadeCarga}
                            onChange={(e) => {
                              const updated = [...editingEquipments];
                              updated[index].capacidadeCarga = e.target.value;
                              setEditingEquipments(updated);
                            }}
                            className="w-full text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-slate-100"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                            Ano Fabricação
                          </label>
                          <input
                            type="number"
                            value={eq.anoFabricacao}
                            onChange={(e) => {
                              const updated = [...editingEquipments];
                              updated[index].anoFabricacao = parseInt(e.target.value) || 2020;
                              setEditingEquipments(updated);
                            }}
                            className="w-full text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-slate-100"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                          Tipo de Combustão
                        </label>
                        <input
                          type="text"
                          value={eq.tipoCombustao}
                          onChange={(e) => {
                            const updated = [...editingEquipments];
                            updated[index].tipoCombustao = e.target.value;
                            setEditingEquipments(updated);
                          }}
                          className="w-full text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-slate-100"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                          Horímetro Base Inicial (h)
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          value={eq.horimetroBase}
                          onChange={(e) => {
                            const updated = [...editingEquipments];
                            updated[index].horimetroBase = parseFloat(e.target.value) || 0;
                            setEditingEquipments(updated);
                          }}
                          className="w-full text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-slate-100 font-mono"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsConfigModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-xl transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveConfig}
                className="px-4 py-2 text-xs font-bold text-slate-950 bg-amber-500 hover:bg-amber-400 rounded-xl flex items-center gap-1.5 shadow-sm transition-transform active:scale-95"
              >
                <Save size={14} /> Salvar Parâmetros
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
