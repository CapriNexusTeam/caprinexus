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
  repairAndDeduplicateNcAc2Records,
  validarEncerramentoNc
} from '../../services/ncAc2Data';

// 5 Abas Oficiais Reestruturadas
import { NcAc2VisaoGeralTab } from './tabs/NcAc2VisaoGeralTab';
import { NcAc2ListaMestreTab } from './tabs/NcAc2ListaMestreTab';
import { NcAc2TratamentoView } from './tabs/NcAc2TratamentoView';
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

  // Aba ativa: visao_geral | registros | sugestoes | cadastros | log
  const [activeTab, setActiveTab] = useState<NcAc2SubTab>(() => {
    try {
      const savedTab = sessionStorage.getItem('capri_ncac2_active_tab');
      if (savedTab && ['visao_geral', 'registros', 'sugestoes', 'cadastros', 'log'].includes(savedTab)) {
        return savedTab as NcAc2SubTab;
      }
      // Compatibilidade se estava em lista_mestre, analises ou plano_5w2h
      if (savedTab && ['lista_mestre', 'analises', 'plano_5w2h'].includes(savedTab)) {
        return 'registros';
      }
    } catch (_) {}
    return 'visao_geral';
  });

  // NC em tratamento individual (Página Única da NC)
  const [tratamentoRecordId, setTratamentoRecordId] = useState<string | null>(null);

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

  // Filtro pré-selecionado para Registros (ex: ao clicar num KPI da Visão Geral)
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
      
      // BLOQUEIO DE PERSISTÊNCIA (F01 - CRÍTICO):
      // Impede alterações diretas silenciosas em ocorrências já ENCERRADAS a menos que seja
      // uma retificação auditada (aditivo no histórico) ou reabertura formal autorizada
      const isRecordEncerrado = existing && (
        existing.status === 'ENCERRADA' || 
        existing.workflowStage === 'encerrada' || 
        existing.statusGeral === 'Concluído'
      );

      if (isRecordEncerrado && !isAuthorizedOverride) {
        // Se estiver tentando reabrir formalmente, o chamador passará isAuthorizedOverride = true
        const isOnlyAddingRetificacao = 
          (savedRecord.retificacoesPosEncerramento?.length || 0) > (existing?.retificacoesPosEncerramento?.length || 0);

        if (!isOnlyAddingRetificacao) {
          console.warn(`[SGQ Proteção F01] Tentativa bloqueada de alteração em NC encerrada: ${savedRecord.numRegistro}`);
          alert(`⛔ Bloqueio de Segurança SGQ (F01):\nA ocorrência ${savedRecord.numRegistro} está encerrada e protegida contra alterações.\nPara registrar ajustes, utilize o fluxo formal de Aditivo de Retificação ou Reabertura Formal.`);
          return prev;
        }
      }

      // BLOQUEIO DE SEGURANÇA SGQ NA TRANSIÇÃO PARA ENCERRADA (CRITÉRIO 1):
      // Impede que qualquer camada grave a NC como ENCERRADA sem atender às regras homologadas
      if (savedRecord.status === 'ENCERRADA' && (!existing || existing.status !== 'ENCERRADA') && !isAuthorizedOverride) {
        const validacao = validarEncerramentoNc(savedRecord);
        if (!validacao.podeEncerrar) {
          console.warn(`[SGQ Proteção] Tentativa bloqueada de encerramento sem atendimento integral aos critérios: ${savedRecord.numRegistro}`);
          alert(
            `⛔ Bloqueio de Segurança SGQ — Encerramento Rejeitado para ${savedRecord.numRegistro}:\n\n` +
            validacao.bloqueios.map(b => `• ${b}`).join('\n') +
            `\n\nPróxima ação requerida: ${validacao.proximaAcao}`
          );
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
      const finalTab = (targetTab as string) === 'lista_mestre' || (targetTab as string) === 'analises' || (targetTab as string) === 'plano_5w2h' ? 'registros' : targetTab;
      setActiveTab(finalTab);
      try {
        sessionStorage.setItem('capri_ncac2_active_tab', finalTab);
      } catch (_) {}
      resetModuleScroll();
    }
  };

  // Filtro disparado por clique nos KPIs da Visão Geral
  const handleFilterNavigateFromKpi = (filterKey: string, filterValue: string) => {
    setTratamentoRecordId(null);
    if (filterKey === 'status') {
      setFiltroListaMestre(filterValue);
      setFiltroOrigemListaMestre('TODAS');
      setFiltroDeptoListaMestre('TODOS');
      setActiveTab('registros');
      resetModuleScroll();
    } else if (filterKey === 'departamento') {
      setFiltroDeptoListaMestre(filterValue);
      setFiltroListaMestre('TODOS');
      setFiltroOrigemListaMestre('TODAS');
      setActiveTab('registros');
      resetModuleScroll();
    } else if (filterKey === 'origem') {
      setFiltroOrigemListaMestre(filterValue);
      setFiltroListaMestre('TODOS');
      setFiltroDeptoListaMestre('TODOS');
      setActiveTab('registros');
      resetModuleScroll();
    } else if (filterKey === 'ishikawa' || filterKey === 'acoes_atrasadas' || filterKey === 'planoStatus' || filterKey === 'planoProximo' || filterKey === 'planoAtrasado' || filterKey === 'gravidade') {
      setActiveTab('registros');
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

  // Definição das 5 Abas Oficiais na ordem homologada (Item 1 dos Requisitos)
  const tabs: TabItem[] = [
    {
      id: 'visao_geral',
      label: 'Visão Geral',
      icon: LayoutDashboard
    },
    {
      id: 'registros',
      label: 'Registros',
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
          subtitle="Fluxo Unificado de Gestão de Não Conformidades: Ocorrência, Investigação, Plano de Ação, Eficácia e Encerramento"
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
                  const finalTab = (tab as string) === 'lista_mestre' || (tab as string) === 'analises' || (tab as string) === 'plano_5w2h' ? 'registros' : tab;
                  setActiveTab(finalTab as NcAc2SubTab);
                  if (recId) {
                    setActiveRecordId(recId);
                    const found = records.find(r => r.id === recId);
                    if (found) setTratamentoRecordId(found.id);
                  }
                  resetModuleScroll();
                }}
              />
            </div>
          }
        />

        {/* Navegação Entre as 5 Abas Oficiais */}
        <ModuleTabNav
          tabs={tabs}
          activeTab={activeTab === 'lista_mestre' as any ? 'registros' : activeTab}
          onChange={(tabId) => {
            setTratamentoRecordId(null);
            handleTabChange(tabId);
          }}
          themeColor="emerald"
        />

        {/* Conteúdo Dinâmico Conforme a Aba Selecionada */}
        <div className="mt-6">
          {activeTab === 'visao_geral' && (
            <NcAc2VisaoGeralTab
              records={records}
              onOpenNewModal={() => setIsNovaOcorrenciaModalOpen(true)}
              onFilterNavigate={handleFilterNavigateFromKpi}
              onSelectRecord={(recId) => {
                setActiveRecordId(recId);
                const found = records.find(r => r.id === recId);
                if (found) {
                  setTratamentoRecordId(found.id);
                  setActiveTab('registros');
                }
              }}
              onSaveRecord={handleSaveRecord}
              currentUser={currentUser}
            />
          )}

          {(activeTab === 'registros' || (activeTab as string) === 'lista_mestre') && (
            <>
              {/* Se o usuário clicou em uma NC específica, exibe a Página Única de Tratamento */}
              {tratamentoRecordId ? (
                (() => {
                  const recEmTratamento = records.find(r => r.id === tratamentoRecordId) || records[0];
                  if (!recEmTratamento) return null;
                  return (
                    <NcAc2TratamentoView
                      record={recEmTratamento}
                      records={records}
                      onBack={() => setTratamentoRecordId(null)}
                      onSaveRecord={handleSaveRecord}
                      onOpenDossieModal={(rec) => {
                        setDossieRecord(rec);
                        setIsDossieModalOpen(true);
                      }}
                      currentUser={currentUser}
                    />
                  );
                })()
              ) : (
                /* Caso contrário, exibe a base central de Registros (Tabela | Cards | Kanban) */
                <NcAc2ListaMestreTab
                  records={records}
                  activeRecordId={activeRecordId}
                  onSelectRecord={(id) => {
                    handleSelectRecord(id);
                    const rec = records.find(r => r.id === id);
                    if (rec) setTratamentoRecordId(rec.id);
                  }}
                  onOpenTratamento={(rec) => {
                    setActiveRecordId(rec.id);
                    setTratamentoRecordId(rec.id);
                  }}
                  onSaveRecord={handleSaveRecord}
                  onDeleteRecord={handleDeleteRecord}
                  onOpenNewModal={() => setIsNovaOcorrenciaModalOpen(true)}
                  onNavigateTab={(tab) => {
                    const finalTab = (tab as string) === 'lista_mestre' || (tab as string) === 'analises' || (tab as string) === 'plano_5w2h' ? 'registros' : tab;
                    setActiveTab(finalTab);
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
            </>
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
