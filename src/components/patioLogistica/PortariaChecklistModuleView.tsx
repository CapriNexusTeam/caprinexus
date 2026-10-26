import React, { useState, useEffect } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { useAuth } from '../../context/AuthContext';
import {
  VeiculoPatio,
  RegistroChecklistAcesso,
  CadastroMotoristaHistorico,
  StatusEtapaPatio,
  isOperacaoContainer
} from './types';
import {
  STORAGE_PATIO_KEYS,
  INITIAL_VEICULOS_PATIO_MOCK,
  INITIAL_MOTORISTAS_MOCK
} from './constants';
import { ChecklistsAcessoTab } from './tabs/ChecklistsAcessoTab';
import {
  subscribePatioVeiculos,
  subscribePatioChecklists,
  subscribePatioMotoristas,
  salvarVeiculoFirestore,
  salvarChecklistFirestore,
  salvarMotoristaFirestore
} from './patioLogisticaService';
import { notificarConclusaoChecklist } from './patioNotificationService';

export const PortariaChecklistModuleView: React.FC = () => {
  const { user } = useAuth();

  // Estado dos Veículos no Pátio (apenas para leitura/vínculo no select)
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

  // Sincronização em tempo real com Firestore
  useEffect(() => {
    const unsubVeiculos = subscribePatioVeiculos(remotos => {
      setVeiculos(remotos);
    });

    const unsubChecklists = subscribePatioChecklists(remotos => {
      setChecklists(remotos);
    });

    const unsubMotoristas = subscribePatioMotoristas(remotos => {
      setMotoristas(remotos);
    });

    return () => {
      unsubVeiculos();
      unsubChecklists();
      unsubMotoristas();
    };
  }, []);

  // Persistência em cache local
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PATIO_KEYS.CHECKLISTS, JSON.stringify(checklists));
    } catch (_) {}
  }, [checklists]);

  const handleRegistrarMotorista = (novoMotorista: CadastroMotoristaHistorico) => {
    setMotoristas(prev => {
      const semDuplicado = prev.filter(m => 
        m.placa.toUpperCase() !== novoMotorista.placa.toUpperCase() &&
        m.motorista.toLowerCase() !== novoMotorista.motorista.toLowerCase()
      );
      const atualizados = [novoMotorista, ...semDuplicado];
      try {
        localStorage.setItem(STORAGE_PATIO_KEYS.MOTORISTAS, JSON.stringify(atualizados));
      } catch (_) {}
      return atualizados;
    });
    salvarMotoristaFirestore(novoMotorista).catch(err => {
      console.warn('Erro ao salvar motorista no Firestore:', err);
    });
  };

  const handleSalvarChecklist = (registro: RegistroChecklistAcesso) => {
    const isEdicao = checklists.some(c => c.id === registro.id);
    setChecklists(prev => {
      const existe = prev.some(c => c.id === registro.id);
      if (existe) {
        return prev.map(c => c.id === registro.id ? registro : c);
      }
      return [registro, ...prev];
    });

    salvarChecklistFirestore(registro).catch(err => {
      console.warn('Erro ao salvar checklist no Firestore:', err);
    });

    // Se o checklist estiver vinculado a um veículo no pátio, atualiza os dados correspondentes
    const veiculoAlvo = veiculos.find(v => v.id === registro.veiculoId || v.placa === registro.placa);
    if (veiculoAlvo) {
      let proximaEtapaAutomatica: StatusEtapaPatio | null = null;
      const isContainer = isOperacaoContainer(veiculoAlvo.operacao);

      if (!registro.bloqueanteReprovado) {
        if (veiculoAlvo.status === 'Portaria') {
          proximaEtapaAutomatica = isContainer ? 'Armazém' : 'Balança';
        }
      }

      const agora = new Date();
      const dataAtual = agora.toLocaleDateString('pt-BR');
      const horaAtual = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      const novoStatus: StatusEtapaPatio = proximaEtapaAutomatica || veiculoAlvo.status;

      const fotosRegistro = registro.fotos || [];
      const fotosVeiculoAtuais = veiculoAlvo.fotos || [];
      const novasFotos = fotosRegistro.filter(fr => !fotosVeiculoAtuais.some(fv => fv.id === fr.id));
      const fotosAtualizadas = [...fotosVeiculoAtuais, ...novasFotos];

      const historicoAtualizado = [
        ...(veiculoAlvo.auditoriaHistorico || []),
        {
          etapa: novoStatus,
          responsavel: registro.responsavel,
          dataHora: `${dataAtual} ${horaAtual}`,
          transicao: proximaEtapaAutomatica
            ? `Avanço automático após Checklist de PORTARIA concluído`
            : `Checklist de PORTARIA ${isEdicao ? 'atualizado' : 'registrado'}`,
          observacao: registro.observacaoGeral
        }
      ];

      const veiculoAtualizado: VeiculoPatio = {
        ...veiculoAlvo,
        status: novoStatus,
        checklistsConcluidos: {
          ...veiculoAlvo.checklistsConcluidos,
          portaria: !registro.bloqueanteReprovado
        },
        fotos: fotosAtualizadas,
        bloqueado: registro.bloqueanteReprovado ? true : veiculoAlvo.bloqueado,
        motivoBloqueio: registro.bloqueanteReprovado
          ? `Reprovado no Checklist de Portaria`
          : veiculoAlvo.motivoBloqueio,
        auditoriaHistorico: historicoAtualizado
      };

      setVeiculos(prev => prev.map(v => v.id === veiculoAtualizado.id ? veiculoAtualizado : v));
      salvarVeiculoFirestore(veiculoAtualizado).catch(err => {
        console.warn('Erro ao sincronizar status do veículo no Firestore:', err);
      });

      notificarConclusaoChecklist(registro, veiculoAtualizado).catch(err => {
        console.warn('Erro ao disparar notificações de conclusão de checklist:', err);
      });
    }

    alert(isEdicao ? 'Checklist atualizado com sucesso!' : 'Checklist salvo e sincronizado com sucesso!');
  };

  return (
    <div className="relative min-h-screen">
      {/* Background Homologado do Módulo (35% Opacidade Homologado) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img
          src="/movimentacao_carga_bg.jpg?v=1"
          alt=""
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65" />
        <div className="absolute inset-0 bg-radial from-teal-500/5 via-transparent to-slate-950/70" />
      </div>

      <ModuleContainer className="relative z-10">
        <ModuleBanner
          title="Checklist da Portaria"
          subtitle="Inspeção de entrada e saída, integridade externa, lacres e documentação do motorista."
          badgeText="Caprinexus Portaria"
          icon={<ClipboardCheck size={24} />}
          themeColor="teal"
          backgroundImage="/movimentacao_carga_bg.jpg?v=1"
        />

        <div className="mt-4">
          <ChecklistsAcessoTab
            veiculos={veiculos}
            checklistsSalvos={checklists}
            acessoAtivo="portaria"
            apenasAcesso="portaria"
            allowedAcessos={['portaria']}
            onSelecionarAcesso={() => {}}
            onSalvarChecklist={handleSalvarChecklist}
            motoristasHistorico={motoristas}
            onRegistrarMotorista={handleRegistrarMotorista}
            onAdicionarVeiculo={undefined}
          />
        </div>
      </ModuleContainer>
    </div>
  );
};

export default PortariaChecklistModuleView;
