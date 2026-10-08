import React, { useState, useEffect } from 'react';
import {
  Truck,
  ClipboardCheck,
  FileText,
  BookOpen,
  ArrowRightLeft
} from 'lucide-react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ModuleTabs } from '../ModuleTabs';
import {
  VeiculoPatio,
  RegistroChecklistAcesso,
  DocumentacaoEmbarque,
  CadastroMotoristaHistorico,
  PerfilAcessoChecklist
} from './types';
import {
  STORAGE_PATIO_KEYS,
  INITIAL_VEICULOS_PATIO_MOCK,
  INITIAL_MOTORISTAS_MOCK,
  INITIAL_DOCS_EMBARQUE_MOCK
} from './constants';
import { PatioGestaoTab } from './tabs/PatioGestaoTab';
import { ChecklistsAcessoTab } from './tabs/ChecklistsAcessoTab';
import { DocumentacaoEmbarqueTab } from './tabs/DocumentacaoEmbarqueTab';
import { RegrasFluxoTab } from './tabs/RegrasFluxoTab';
import {
  subscribePatioDocumentos,
  subscribePatioVeiculos,
  subscribePatioChecklists,
  subscribePatioMotoristas,
  salvarDocumentoFirestore,
  excluirDocumentoFirestore,
  salvarVeiculoFirestore,
  excluirVeiculoFirestore,
  salvarChecklistFirestore,
  salvarMotoristaFirestore,
  sincronizarPendenciasLocaisParaNuvem
} from './patioLogisticaService';

interface PatioLogisticaModuleViewProps {
  embedMode?: boolean;
}

export const PatioLogisticaModuleView: React.FC<PatioLogisticaModuleViewProps> = ({ embedMode }) => {
  const [activeTab, setActiveTab] = useState<'patio' | 'checklists' | 'documentacao' | 'regras'>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PATIO_KEYS.ACTIVE_TAB);
      if (saved && ['patio', 'checklists', 'documentacao', 'regras'].includes(saved)) {
        return saved as any;
      }
    } catch (_) {}
    return 'patio';
  });

  const [acessoChecklist, setAcessoChecklist] = useState<PerfilAcessoChecklist>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PATIO_KEYS.ACTIVE_CHECKLIST_ROLE);
      if (saved && ['portaria', 'balanca', 'armazem', 'qualidade', 'logistica'].includes(saved)) {
        return saved as any;
      }
    } catch (_) {}
    return 'portaria';
  });

  const [veiculoPreSelecionado, setVeiculoPreSelecionado] = useState<VeiculoPatio | null>(null);

  // Estado dos Veículos no Pátio (LocalStorage)
  const [veiculos, setVeiculos] = useState<VeiculoPatio[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PATIO_KEYS.VEICULOS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.error('Erro ao ler veículos do pátio do LocalStorage:', e);
    }
    return INITIAL_VEICULOS_PATIO_MOCK;
  });

  // Estado do Histórico de Motoristas para Auto-complete
  const [motoristas, setMotoristas] = useState<CadastroMotoristaHistorico[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PATIO_KEYS.MOTORISTAS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.error('Erro ao ler histórico de motoristas:', e);
    }
    return INITIAL_MOTORISTAS_MOCK;
  });

  // Estado dos Checklists Salvos
  const [checklists, setChecklists] = useState<RegistroChecklistAcesso[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PATIO_KEYS.CHECKLISTS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.error('Erro ao ler checklists salvos:', e);
    }
    return [];
  });

  // Estado dos Documentos de Embarque
  const [documentos, setDocumentos] = useState<DocumentacaoEmbarque[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PATIO_KEYS.DOCUMENTACAO);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.error('Erro ao ler documentos de embarque:', e);
    }
    return INITIAL_DOCS_EMBARQUE_MOCK;
  });

  // Sincronização em Tempo Real com Firestore + Migração de Registros Locais
  useEffect(() => {
    // 1. Ouve Documentação de Embarque da nuvem
    const unsubDocs = subscribePatioDocumentos(remotos => {
      setDocumentos(remotos);
    });

    // 2. Ouve Fila de Veículos da nuvem
    const unsubVeiculos = subscribePatioVeiculos(remotos => {
      setVeiculos(remotos);
    });

    // 3. Ouve Checklists de Acesso da nuvem
    const unsubChecklists = subscribePatioChecklists(remotos => {
      setChecklists(remotos);
    });

    // 4. Ouve Histórico de Motoristas da nuvem
    const unsubMotoristas = subscribePatioMotoristas(remotos => {
      setMotoristas(remotos);
    });

    // Migração de segurança: se o Luís já salvou documentos no PC, sobe para o Firestore imediatamente
    try {
      const raw = localStorage.getItem(STORAGE_PATIO_KEYS.DOCUMENTACAO);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          sincronizarPendenciasLocaisParaNuvem(parsed);
        }
      }
    } catch (_) {}

    return () => {
      unsubDocs();
      unsubVeiculos();
      unsubChecklists();
      unsubMotoristas();
    };
  }, []);

  // Sincronização LocalStorage (Cache offline)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PATIO_KEYS.VEICULOS, JSON.stringify(veiculos));
    } catch (_) {}
  }, [veiculos]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PATIO_KEYS.MOTORISTAS, JSON.stringify(motoristas));
    } catch (_) {}
  }, [motoristas]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PATIO_KEYS.CHECKLISTS, JSON.stringify(checklists));
    } catch (_) {}
  }, [checklists]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PATIO_KEYS.DOCUMENTACAO, JSON.stringify(documentos));
    } catch (_) {}
  }, [documentos]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PATIO_KEYS.ACTIVE_TAB, activeTab);
    } catch (_) {}
  }, [activeTab]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PATIO_KEYS.ACTIVE_CHECKLIST_ROLE, acessoChecklist);
    } catch (_) {}
  }, [acessoChecklist]);

  // Manipuladores de Veículos com Persistência Cloud
  const handleAdicionarVeiculo = (novo: VeiculoPatio) => {
    setVeiculos(prev => [novo, ...prev]);
    salvarVeiculoFirestore(novo).catch(err => {
      console.warn('Erro ao salvar veículo no Firestore:', err);
    });
  };

  const handleAtualizarVeiculo = (atualizado: VeiculoPatio) => {
    setVeiculos(prev => prev.map(v => (v.id === atualizado.id ? atualizado : v)));
    salvarVeiculoFirestore(atualizado).catch(err => {
      console.warn('Erro ao atualizar veículo no Firestore:', err);
    });
  };

  const handleRemoverVeiculo = (id: string) => {
    setVeiculos(prev => prev.filter(v => v.id !== id));
    excluirVeiculoFirestore(id).catch(err => {
      console.warn('Erro ao excluir veículo do Firestore:', err);
    });
  };

  const handleRegistrarMotorista = (novoMotorista: CadastroMotoristaHistorico) => {
    setMotoristas(prev => {
      const semDuplicado = prev.filter(m => m.placa.toUpperCase() !== novoMotorista.placa.toUpperCase());
      return [novoMotorista, ...semDuplicado];
    });
    salvarMotoristaFirestore(novoMotorista).catch(err => {
      console.warn('Erro ao salvar motorista no Firestore:', err);
    });
  };

  const handleSalvarChecklist = (registro: RegistroChecklistAcesso) => {
    setChecklists(prev => [registro, ...prev]);
    salvarChecklistFirestore(registro).catch(err => {
      console.warn('Erro ao salvar checklist no Firestore:', err);
    });

    // Se o checklist reprovou item bloqueante, atualiza o veículo para bloqueado
    if (registro.veiculoId) {
      setVeiculos(prev =>
        prev.map(v => {
          if (v.id === registro.veiculoId) {
            const veiculoAtualizado = {
              ...v,
              checklistsConcluidos: {
                ...v.checklistsConcluidos,
                [registro.acesso]: !registro.bloqueanteReprovado
              },
              bloqueado: registro.bloqueanteReprovado ? true : v.bloqueado,
              motivoBloqueio: registro.bloqueanteReprovado
                ? `Reprovado no Checklist de ${registro.acesso}`
                : v.motivoBloqueio
            };
            salvarVeiculoFirestore(veiculoAtualizado).catch(err => {
              console.warn('Erro ao sincronizar status do veículo no Firestore:', err);
            });
            return veiculoAtualizado;
          }
          return v;
        })
      );
    }

    alert('Checklist salvo e sincronizado na nuvem com sucesso!');
  };

  const handleSalvarDocumento = (doc: DocumentacaoEmbarque) => {
    setDocumentos(prev => {
      const existe = prev.some(d => d.id === doc.id);
      if (existe) {
        return prev.map(d => (d.id === doc.id ? doc : d));
      }
      return [doc, ...prev];
    });
    salvarDocumentoFirestore(doc).catch(err => {
      console.warn('Erro ao salvar documento no Firestore:', err);
    });
  };

  const handleExcluirDocumento = (id: string) => {
    if (window.confirm('Deseja realmente remover este documento de embarque?')) {
      setDocumentos(prev => prev.filter(d => d.id !== id));
      excluirDocumentoFirestore(id).catch(err => {
        console.warn('Erro ao excluir documento do Firestore:', err);
      });
    }
  };

  const handleNavegarParaChecklist = (veiculo: VeiculoPatio, etapaNome: string) => {
    const mapaEtapas: Record<string, PerfilAcessoChecklist> = {
      portaria: 'portaria',
      balança: 'balanca',
      balanca: 'balanca',
      armazém: 'armazem',
      armazem: 'armazem',
      qualidade: 'qualidade',
      liberação: 'logistica',
      liberacao: 'logistica'
    };

    const target = mapaEtapas[etapaNome] || 'portaria';
    setAcessoChecklist(target);
    setVeiculoPreSelecionado(veiculo);
    setActiveTab('checklists');
  };

  const tabsConfig = [
    { id: 'patio', label: 'Gerenciamento do Pátio', icon: Truck },
    { id: 'checklists', label: 'Checklists por Acesso', icon: ClipboardCheck },
    { id: 'documentacao', label: 'Documentação de Embarque', icon: FileText },
    { id: 'regras', label: 'Regras do Fluxo Piloto', icon: BookOpen }
  ];

  const renderContent = () => (
    <>
      <ModuleTabs
        tabs={tabsConfig}
        activeTab={activeTab}
        onChange={tabId => {
          setActiveTab(tabId as any);
          setVeiculoPreSelecionado(null);
        }}
        themeColor="teal"
      />

      <div className="mt-4">
        {activeTab === 'patio' && (
          <PatioGestaoTab
            veiculos={veiculos}
            motoristasHistorico={motoristas}
            onAdicionarVeiculo={handleAdicionarVeiculo}
            onAtualizarVeiculo={handleAtualizarVeiculo}
            onRemoverVeiculo={handleRemoverVeiculo}
            onRegistrarMotorista={handleRegistrarMotorista}
            onNavegarParaChecklist={handleNavegarParaChecklist}
          />
        )}

        {activeTab === 'checklists' && (
          <ChecklistsAcessoTab
            veiculos={veiculos}
            checklistsSalvos={checklists}
            acessoAtivo={acessoChecklist}
            onSelecionarAcesso={setAcessoChecklist}
            onSalvarChecklist={handleSalvarChecklist}
            veiculoPreSelecionado={veiculoPreSelecionado}
          />
        )}

        {activeTab === 'documentacao' && (
          <DocumentacaoEmbarqueTab
            documentos={documentos}
            onSalvarDocumento={handleSalvarDocumento}
            onExcluirDocumento={handleExcluirDocumento}
          />
        )}

        {activeTab === 'regras' && <RegrasFluxoTab />}
      </div>
    </>
  );

  if (embedMode) {
    return <div className="space-y-4">{renderContent()}</div>;
  }

  return (
    <div className="relative min-h-screen">
      {/* Background Exclusivo do Módulo (35% Opacidade Homologado) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img
          src="/movimentacao_carga_bg.jpg?v=1"
          alt="Controle de Pátio e Logística"
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-teal-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        {/* Module Banner Oficial */}
        <ModuleBanner
          title="Pátio e Logística (CapriFlow)"
          subtitle="Gerenciamento individual de pátio, fila ao vivo de caminhões, checklists por setor e documentação de embarque."
          badgeText="CapriFlow Integrado"
          icon={<Truck size={24} />}
          themeColor="teal"
          backgroundImage="/movimentacao_carga_bg.jpg?v=1"
        />

        {renderContent()}
      </ModuleContainer>
    </div>
  );
};

export default PatioLogisticaModuleView;
