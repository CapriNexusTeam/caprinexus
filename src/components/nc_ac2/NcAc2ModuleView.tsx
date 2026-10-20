// src/components/nc_ac2/NcAc2ModuleView.tsx
// Módulo Oficial Reestruturado: NCAC 2 Integrada (Gestão Completa de Não Conformidades)

import React, { useState, useEffect } from 'react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import ModuleTabNav, { TabItem, resetModuleScroll } from '../ModuleTabNav';
import { 
  NcAc2Record, 
  NcAc2SubTab, 
  NcAc2Sugestao,
  NcAc2Setor
} from '../../types/ncAc2Types';
import { 
  loadStoredNcAc2Records, 
  saveStoredNcAc2Records, 
  fetchNcAc2FromFirestore, 
  syncNcAc2ToFirestore, 
  deleteNcAc2FromFirestore,
  loadStoredNcAc2Sugestoes,
  saveStoredNcAc2Sugestoes,
  loadStoredNcAc2Logs,
  clearStoredNcAc2Logs,
  addNcAc2Log,
  loadStoredNcAc2Setores,
  saveStoredNcAc2Setores,
  validateAndEnsureUniqueNcAc2NumRegistro,
  repairAndDeduplicateNcAc2Records
} from '../../services/ncAc2Data';

// 7 Abas Oficiais Reestruturadas
import { NcAc2VisaoGeralTab } from './tabs/NcAc2VisaoGeralTab';
import { NcAc2AnalisesTab } from './tabs/NcAc2AnalisesTab';
import { NcAc2Plano5W2HTab } from './tabs/NcAc2Plano5W2HTab';
import { NcAc2ListaMestreTab } from './tabs/NcAc2ListaMestreTab';
import { NcAc2SugestoesTab } from './tabs/NcAc2SugestoesTab';
import { NcAc2CadastrosTab } from './tabs/NcAc2CadastrosTab';
import { NcAc2LogTab } from './tabs/NcAc2LogTab';

// Componentes Auxiliares
import { NcAc2NovaOcorrenciaModal } from './components/NcAc2NovaOcorrenciaModal';
import { NcAc2NotificacoesPopover } from './components/NcAc2NotificacoesPopover';
import { NcAc2ActiveContextBar } from './components/NcAc2ActiveContextBar';
import { NcAc2DossieModal } from './components/NcAc2DossieModal';

import { 
  LayoutDashboard, 
  GitFork, 
  Target, 
  FileSpreadsheet, 
  Lightbulb, 
  FileText, 
  ShieldCheck, 
  Building2
} from 'lucide-react';

interface NcAc2ModuleViewProps {
  currentUser?: {
    name?: string;
    email?: string;
    role?: string;
  };
}

export const NcAc2ModuleView: React.FC<NcAc2ModuleViewProps> = ({ currentUser }) => {
  const currentUserName = currentUser?.name || currentUser?.email?.split('@')[0] || 'Gestor da Qualidade';

  // Base central única de registros da NCAC 2 (Zero mock, dados 100% reais)
  const [records, setRecords] = useState<NcAc2Record[]>(() => loadStoredNcAc2Records());
  const [sugestoes, setSugestoes] = useState<NcAc2Sugestao[]>(() => loadStoredNcAc2Sugestoes());
  const [logs, setLogs] = useState(() => loadStoredNcAc2Logs());
  const [setores, setSetores] = useState<NcAc2Setor[]>(() => loadStoredNcAc2Setores());

  // Aba ativa: visao_geral | analises | plano_5w2h | lista_mestre | sugestoes | cadastros | log
  const [activeTab, setActiveTab] = useState<NcAc2SubTab>(() => {
    try {
      const savedTab = sessionStorage.getItem('capri_ncac2_active_tab');
      if (savedTab && ['visao_geral', 'analises', 'plano_5w2h', 'lista_mestre', 'sugestoes', 'cadastros', 'log'].includes(savedTab)) {
        return savedTab as NcAc2SubTab;
      }
    } catch (_) {}
    return 'visao_geral';
  });

  // NC selecionada no contexto: restaurar do sessionStorage se disponível
  const [activeRecordId, setActiveRecordId] = useState<string | null>(() => {
    try {
      const savedId = sessionStorage.getItem('capri_ncac2_active_record_id');
      if (savedId) {
        const initial = loadStoredNcAc2Records();
        if (initial.some(r => r.id === savedId)) return savedId;
      }
    } catch (_) {}
    const initial = loadStoredNcAc2Records();
    return initial[0]?.id || null;
  });

  // Filtro pré-selecionado para a Lista Mestre (ex: ao clicar num KPI da Visão Geral)
  const [filtroListaMestre, setFiltroListaMestre] = useState<string>('TODOS');
  const [filtroOrigemListaMestre, setFiltroOrigemListaMestre] = useState<string>('TODAS');
  const [filtroDeptoListaMestre, setFiltroDeptoListaMestre] = useState<string>('TODOS');

  // Modal de Nova Ocorrência
  const [isNovaOcorrenciaModalOpen, setIsNovaOcorrenciaModalOpen] = useState(false);

  // Modal do Dossiê 8D
  const [isDossieModalOpen, setIsDossieModalOpen] = useState(false);
  const [dossieRecord, setDossieRecord] = useState<NcAc2Record | null>(null);

  // Registro atualmente em foco
  const activeRecord = records.find(r => r.id === activeRecordId) || records[0] || null;

  // Sincronização inicial com Firestore
  useEffect(() => {
    async function carregarDadosCloud() {
      try {
        const cloudDocs = await fetchNcAc2FromFirestore();
        if (cloudDocs && cloudDocs.length > 0) {
          setRecords(prev => {
            const map = new Map<string, NcAc2Record>();
            prev.forEach(r => map.set(r.id, r));
            cloudDocs.forEach(r => map.set(r.id, r));
            const merged = Array.from(map.values());
            const { repairedRecords, correctionsCount } = repairAndDeduplicateNcAc2Records(merged, currentUserName);
            saveStoredNcAc2Records(repairedRecords);
            if (correctionsCount > 0) {
              refreshLogs();
            }
            return repairedRecords;
          });
        }
      } catch (err) {
        console.warn('Falha na sincronização de nuvem da NCAC 2:', err);
      }
    }
    carregarDadosCloud();
  }, [currentUserName]);

  // Recarregar logs quando alterados
  const refreshLogs = () => {
    setLogs(loadStoredNcAc2Logs());
  };

  // Troca de aba com reset de scroll e fechamento de modais
  const handleTabChange = (tabId: string) => {
    setActiveTab(tabId as NcAc2SubTab);
    try {
      sessionStorage.setItem('capri_ncac2_active_tab', tabId);
    } catch (_) {}
    setIsNovaOcorrenciaModalOpen(false);
    resetModuleScroll();
    refreshLogs();
  };

  // Salvar/Atualizar Registro na base central
  const handleSaveRecord = (savedRecord: NcAc2Record, isAuthorizedOverride?: boolean) => {
    let finalRecord = savedRecord;

    setRecords(prev => {
      const existing = prev.find(r => r.id === savedRecord.id);
      
      // BLOQUEIO DE PERSISTÊNCIA (CRITÉRIO 2):
      // Impede alterações diretas silenciosas em ocorrências já ENCERRADAS a menos que seja
      // uma retificação auditada (aditivo no histórico) ou reabertura formal autorizada
      if (existing && existing.status === 'ENCERRADA' && savedRecord.status === 'ENCERRADA' && !isAuthorizedOverride) {
        const isOnlyAddingRetificacao = 
          (savedRecord.retificacoesPosEncerramento?.length || 0) > (existing.retificacoesPosEncerramento?.length || 0);

        if (!isOnlyAddingRetificacao) {
          console.warn(`[SGQ Proteção] Tentativa bloqueada de alteração não autorizada na NC encerrada ${savedRecord.numRegistro}`);
          alert(`Bloqueio de Segurança SGQ:\nA ocorrência ${savedRecord.numRegistro} está encerrada e protegida contra alterações diretas.\nPara ajustes posteriores, utilize o fluxo de Aditivo de Retificação ou Reabertura Formal.`);
          return prev;
        }
      }

      let updated: NcAc2Record[];
      if (existing) {
        updated = prev.map(r => (r.id === savedRecord.id ? finalRecord : r));
      } else {
        // Validação estrita de unicidade atômica para novos registros (Item 1)
        const outros = prev.filter(r => r.id !== savedRecord.id);
        const { numRegistro, wasCollided } = validateAndEnsureUniqueNcAc2NumRegistro(savedRecord.numRegistro, outros);
        if (wasCollided) {
          finalRecord = {
            ...savedRecord,
            numRegistro
          };
          addNcAc2Log(
            'Ajuste Automático de Numeração',
            `Número colidido corrigido para identificador único: ${numRegistro}`,
            `O identificador "${savedRecord.numRegistro}" já existia na base. Foi gerado o próximo consecutivo único: "${numRegistro}".`,
            currentUserName,
            finalRecord.id
          );
        }
        updated = [finalRecord, ...prev];
      }
      saveStoredNcAc2Records(updated);
      return updated;
    });

    setActiveRecordId(finalRecord.id);
    try {
      sessionStorage.setItem('capri_ncac2_active_record_id', finalRecord.id);
    } catch (_) {}
    syncNcAc2ToFirestore(finalRecord);
    refreshLogs();
  };

  // Excluir Registro definitivamente
  const handleDeleteRecord = (id: string) => {
    setRecords(prev => {
      const updated = prev.filter(r => r.id !== id);
      saveStoredNcAc2Records(updated);
      if (activeRecordId === id) {
        const nextId = updated[0]?.id || null;
        setActiveRecordId(nextId);
        try {
          if (nextId) sessionStorage.setItem('capri_ncac2_active_record_id', nextId);
          else sessionStorage.removeItem('capri_ncac2_active_record_id');
        } catch (_) {}
      }
      return updated;
    });
    deleteNcAc2FromFirestore(id);
    refreshLogs();
  };

  // Selecionar NC e navegar para aba alvo
  const handleSelectRecord = (recordId: string, targetTab?: NcAc2SubTab) => {
    setActiveRecordId(recordId);
    try {
      sessionStorage.setItem('capri_ncac2_active_record_id', recordId);
    } catch (_) {}
    if (targetTab) {
      setActiveTab(targetTab);
      try {
        sessionStorage.setItem('capri_ncac2_active_tab', targetTab);
      } catch (_) {}
      resetModuleScroll();
    }
  };

  // Filtro disparado por clique nos KPIs da Visão Geral
  const handleFilterNavigateFromKpi = (filterKey: string, filterValue: string) => {
    if (filterKey === 'status') {
      setFiltroListaMestre(filterValue);
      setFiltroOrigemListaMestre('TODAS');
      setFiltroDeptoListaMestre('TODOS');
      setActiveTab('lista_mestre');
      resetModuleScroll();
    } else if (filterKey === 'departamento') {
      setFiltroDeptoListaMestre(filterValue);
      setFiltroListaMestre('TODOS');
      setFiltroOrigemListaMestre('TODAS');
      setActiveTab('lista_mestre');
      resetModuleScroll();
    } else if (filterKey === 'origem') {
      setFiltroOrigemListaMestre(filterValue);
      setFiltroListaMestre('TODOS');
      setFiltroDeptoListaMestre('TODOS');
      setActiveTab('lista_mestre');
      resetModuleScroll();
    } else if (filterKey === 'ishikawa') {
      setActiveTab('analises');
      resetModuleScroll();
    } else if (filterKey === 'acoes_atrasadas' || filterKey === 'planoStatus' || filterKey === 'planoProximo') {
      setActiveTab('plano_5w2h');
      resetModuleScroll();
    }
  };

  // Handlers de Sugestões
  const handleAddSugestao = (nova: Omit<NcAc2Sugestao, 'id'>) => {
    const item: NcAc2Sugestao = {
      ...nova,
      id: `sug-nc2-${Date.now()}`
    };
    const updated = [item, ...sugestoes];
    setSugestoes(updated);
    saveStoredNcAc2Sugestoes(updated);
    refreshLogs();
  };

  const handleUpdateSugestao = (id: string, updates: Partial<NcAc2Sugestao>) => {
    const updated = sugestoes.map(s => s.id === id ? { ...s, ...updates } : s);
    setSugestoes(updated);
    saveStoredNcAc2Sugestoes(updated);
    refreshLogs();
  };

  const handleDeleteSugestao = (id: string) => {
    const updated = sugestoes.filter(s => s.id !== id);
    setSugestoes(updated);
    saveStoredNcAc2Sugestoes(updated);
    refreshLogs();
  };

  // Handlers de Cadastros de Setores
  const handleSaveSetores = (novosSetores: NcAc2Setor[]) => {
    setSetores(novosSetores);
    saveStoredNcAc2Setores(novosSetores);
    refreshLogs();
  };

  // Handler de Limpeza de Logs (Protegido por senha)
  const handleClearLogs = () => {
    clearStoredNcAc2Logs();
    setLogs([]);
  };

  // Definição das 7 Abas Oficiais na ordem homologada
  const tabs: TabItem[] = [
    {
      id: 'visao_geral',
      label: 'Visão Geral',
      icon: LayoutDashboard
    },
    {
      id: 'analises',
      label: 'Análises',
      icon: GitFork
    },
    {
      id: 'plano_5w2h',
      label: 'Plano de Ação 5W2H',
      icon: Target
    },
    {
      id: 'lista_mestre',
      label: 'Lista Mestre',
      icon: FileSpreadsheet
    },
    {
      id: 'sugestoes',
      label: 'Sugestões',
      icon: Lightbulb
    },
    {
      id: 'cadastros',
      label: 'Cadastros',
      icon: Building2
    },
    {
      id: 'log',
      label: 'Log',
      icon: FileText
    }
  ];

  return (
    <div className="relative min-h-screen">
      {/* Background Homologado Exclusivo do Módulo (35% Opacidade) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/nc_ac_bg.jpg?v=1" 
          alt="Identificação Visual da NCAC 2" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-emerald-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        {/* Banner Temático Oficial */}
        <ModuleBanner
          title="NC/AC 2 Integrada"
          subtitle="Fluxo Completo de Gestão de Não Conformidades: Abertura, Análise de Causa Raiz, Ação 5W2H, Eficácia e Encerramento"
          themeColor="emerald"
          icon={<ShieldCheck className="w-8 h-8 text-white" />}
          backgroundImage="/nc_ac_bg.jpg?v=1"
          actions={
            <div className="flex items-center space-x-3">
              {/* Popover de Notificações Específicas da NCAC 2 */}
              <NcAc2NotificacoesPopover
                records={records}
                sugestoes={sugestoes}
                onNavigateToTab={(tab, recId) => {
                  setActiveTab(tab);
                  if (recId) setActiveRecordId(recId);
                  resetModuleScroll();
                }}
              />
            </div>
          }
        />

        {/* Navegação Entre as 7 Abas Oficiais */}
        <ModuleTabNav
          tabs={tabs}
          activeTab={activeTab}
          onChange={handleTabChange}
          themeColor="emerald"
        />

        {/* Barra Central de Contexto Integrado "NC em Foco" & Régua de 5 Etapas SGQ */}
        {['visao_geral', 'analises', 'plano_5w2h', 'lista_mestre'].includes(activeTab) && (
          <div className="mt-6">
            <NcAc2ActiveContextBar
              records={records}
              activeRecord={activeRecord}
              activeTab={activeTab}
              onSelectRecord={(id, targetTab) => handleSelectRecord(id, targetTab)}
              onOpenNewModal={() => setIsNovaOcorrenciaModalOpen(true)}
              onNavigateTab={(tab) => {
                setActiveTab(tab);
                resetModuleScroll();
              }}
              onOpenDossieModal={(rec) => {
                setDossieRecord(rec);
                setIsDossieModalOpen(true);
              }}
              onSaveRecord={handleSaveRecord}
              currentUserName={currentUserName}
            />
          </div>
        )}

        {/* Conteúdo Dinâmico Conforme a Aba Selecionada */}
        <div className={['visao_geral', 'analises', 'plano_5w2h', 'lista_mestre'].includes(activeTab) ? 'mt-2' : 'mt-6'}>
          {activeTab === 'visao_geral' && (
            <NcAc2VisaoGeralTab
              records={records}
              onOpenNewModal={() => setIsNovaOcorrenciaModalOpen(true)}
              onFilterNavigate={handleFilterNavigateFromKpi}
              onSelectRecord={handleSelectRecord}
              onSaveRecord={handleSaveRecord}
              currentUser={currentUser}
            />
          )}

          {activeTab === 'analises' && (
            <NcAc2AnalisesTab
              records={records}
              activeRecordId={activeRecordId}
              onSelectRecord={setActiveRecordId}
              onSaveRecord={handleSaveRecord}
              onNavigateTab={(tab) => {
                setActiveTab(tab as NcAc2SubTab);
                resetModuleScroll();
              }}
              currentUser={currentUser}
            />
          )}

          {activeTab === 'plano_5w2h' && (
            <NcAc2Plano5W2HTab
              records={records}
              activeRecordId={activeRecordId}
              onSelectRecord={setActiveRecordId}
              onSaveRecord={handleSaveRecord}
              onNavigateTab={(tab) => {
                setActiveTab(tab as NcAc2SubTab);
                resetModuleScroll();
              }}
              onOpenDossieModal={(rec) => {
                setDossieRecord(rec);
                setIsDossieModalOpen(true);
              }}
              currentUser={currentUser}
            />
          )}

          {activeTab === 'lista_mestre' && (
            <NcAc2ListaMestreTab
              records={records}
              activeRecordId={activeRecordId}
              onSelectRecord={handleSelectRecord}
              onSaveRecord={handleSaveRecord}
              onDeleteRecord={handleDeleteRecord}
              onOpenNewModal={() => setIsNovaOcorrenciaModalOpen(true)}
              onNavigateTab={(tab) => {
                setActiveTab(tab);
                resetModuleScroll();
              }}
              onOpenDossieModal={(rec) => {
                setDossieRecord(rec);
                setIsDossieModalOpen(true);
              }}
              initialFilterStatus={filtroListaMestre}
              initialFilterOrigem={filtroOrigemListaMestre}
              initialFilterDepto={filtroDeptoListaMestre}
              currentUser={currentUser}
            />
          )}

          {activeTab === 'sugestoes' && (
            <NcAc2SugestoesTab
              sugestoes={sugestoes}
              onAddSugestao={handleAddSugestao}
              onUpdateSugestao={handleUpdateSugestao}
              onDeleteSugestao={handleDeleteSugestao}
              currentUser={currentUser}
            />
          )}

          {activeTab === 'cadastros' && (
            <NcAc2CadastrosTab
              setores={setores}
              records={records}
              onSaveSetores={handleSaveSetores}
              currentUser={currentUser}
            />
          )}

          {activeTab === 'log' && (
            <NcAc2LogTab
              logs={logs}
              onClearLogs={handleClearLogs}
            />
          )}
        </div>

        {/* Modal de Abertura de Nova Ocorrência */}
        <NcAc2NovaOcorrenciaModal
          isOpen={isNovaOcorrenciaModalOpen}
          onClose={() => setIsNovaOcorrenciaModalOpen(false)}
          setores={setores}
          onSave={(novaNC) => {
            handleSaveRecord(novaNC);
            addNcAc2Log(
              'Abertura de NC',
              `Ocorrência ${novaNC.numRegistro} registrada com sucesso`,
              `Título: "${novaNC.titulo}". Setor: ${novaNC.departamento}. Gravidade: ${novaNC.gravidade}.`,
              currentUserName,
              novaNC.id
            );
          }}
          onNavigateAfterSave={(tab, recordId) => {
            handleSelectRecord(recordId, tab);
          }}
          currentUser={currentUser}
          records={records}
        />

        {/* Modal do Dossiê Completo 8D para Visualização e Impressão */}
        <NcAc2DossieModal
          isOpen={isDossieModalOpen}
          onClose={() => {
            setIsDossieModalOpen(false);
            setDossieRecord(null);
          }}
          record={dossieRecord}
          onNavigateTab={(tab) => {
            setActiveTab(tab);
            setIsDossieModalOpen(false);
            resetModuleScroll();
          }}
        />
      </ModuleContainer>
    </div>
  );
};

export default NcAc2ModuleView;
