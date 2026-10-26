import React, { useState, useEffect, useMemo } from 'react';
import {
  ClipboardCheck,
  Truck,
  Plus,
  CheckCircle2,
  AlertTriangle,
  BookOpen
} from 'lucide-react';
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
import { CadastrarEntradaModal } from './components/CadastrarEntradaModal';
import { ManualPortariaModal } from './components/ManualPortariaModal';
import {
  subscribePatioVeiculos,
  subscribePatioChecklists,
  subscribePatioMotoristas,
  salvarVeiculoFirestore,
  salvarChecklistFirestore,
  salvarMotoristaFirestore
} from './patioLogisticaService';
import {
  notificarNovaEntradaPatio,
  notificarConclusaoChecklist
} from './patioNotificationService';

export const PortariaChecklistModuleView: React.FC = () => {
  const { user } = useAuth();

  // Modais operacionais
  const [modalEntradaAberto, setModalEntradaAberto] = useState(false);
  const [modalManualAberto, setModalManualAberto] = useState(false);
  const [veiculoPreSelecionado, setVeiculoPreSelecionado] = useState<VeiculoPatio | null>(null);

  // Estado dos Veículos no Pátio (leitura em tempo real + vinculação direta)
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

  // Indicadores rápidos da Portaria
  const dataHojeStr = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const caminhoesAguardandoPortaria = useMemo(() => {
    return veiculos.filter(v => v.status === 'Portaria').length;
  }, [veiculos]);

  const checklistsHojeCount = useMemo(() => {
    return checklists.filter(c => c.acesso === 'portaria' && c.data === dataHojeStr).length;
  }, [checklists, dataHojeStr]);

  const bloqueiosAtivosCount = useMemo(() => {
    return checklists.filter(c => c.acesso === 'portaria' && c.bloqueanteReprovado).length;
  }, [checklists]);

  const handleAdicionarVeiculo = (novo: VeiculoPatio) => {
    setVeiculos(prev => [novo, ...prev]);
    salvarVeiculoFirestore(novo).catch(err => {
      console.warn('Erro ao salvar veículo no Firestore:', err);
    });
    notificarNovaEntradaPatio(novo).catch(err => {
      console.warn('Erro ao disparar notificação de entrada:', err);
    });
  };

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

  // Ao confirmar entrada pelo botão hero do topo
  const handleConfirmarNovaEntrada = (novoVeiculo: VeiculoPatio, motoristaInfo: CadastroMotoristaHistorico) => {
    handleAdicionarVeiculo(novoVeiculo);
    handleRegistrarMotorista(motoristaInfo);
    setVeiculoPreSelecionado(novoVeiculo);
    setModalEntradaAberto(false);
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
    setVeiculoPreSelecionado(null);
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

      <ModuleContainer className="relative z-10 space-y-5">
        <ModuleBanner
          title="Checklist da Portaria"
          subtitle="Painel operacional único para inspeção de veículos, lacres e registro de entradas no pátio."
          badgeText="Caprinexus Portaria"
          icon={<ClipboardCheck size={24} />}
          themeColor="teal"
          backgroundImage="/movimentacao_carga_bg.jpg?v=1"
        />

        {/* 1. HERO OPERACIONAL: BOTÃO "NOVA ENTRADA NO PÁTIO" COM DESTAQUE MÁXIMO E MÉTRICAS */}
        <section aria-label="Ação Principal da Portaria" className="relative">
          <div className="bg-slate-900/90 dark:bg-slate-900/95 border-2 border-emerald-500/40 rounded-3xl p-4 sm:p-6 shadow-2xl backdrop-blur-xl relative overflow-hidden">
            {/* Halo sutil de iluminação */}
            <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
            <div className="absolute bottom-0 left-0 w-64 h-64 bg-teal-500/10 rounded-full blur-3xl pointer-events-none -ml-20 -mb-20" />

            <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              
              {/* BOTÃO PRINCIPAL COM ANIMAÇÃO PULSANTE E BRILHO SUAVE */}
              <div className="flex-1 w-full lg:max-w-xl">
                <button
                  type="button"
                  onClick={() => setModalEntradaAberto(true)}
                  aria-label="Registrar Nova Entrada no Pátio"
                  className="animate-portaria-pulse w-full group relative overflow-hidden rounded-2xl p-4 sm:p-5 bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black shadow-2xl shadow-emerald-950/60 border-2 border-emerald-300/80 cursor-pointer transition-transform active:scale-[0.98] flex items-center justify-between gap-3.5 sm:gap-4 text-left"
                >
                  <div className="flex items-center gap-3.5 sm:gap-4">
                    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center shrink-0 border border-white/30 shadow-inner group-hover:scale-105 transition-transform">
                      <Truck size={28} className="text-white drop-shadow-sm" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-950/60 text-emerald-200 border border-emerald-400/40">
                          Ação Principal
                        </span>
                      </div>
                      <h2 className="text-lg sm:text-2xl font-black text-white tracking-tight leading-tight mt-0.5">
                        Nova Entrada no Pátio
                      </h2>
                      <p className="text-xs sm:text-sm font-semibold text-emerald-100/90 leading-tight">
                        Cadastrar motorista e caminhão para chegada e conferência
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-white/20 border border-white/30 text-white group-hover:translate-x-1 transition-transform shrink-0">
                    <Plus size={22} className="stroke-[3]" />
                  </div>
                </button>
              </div>

              {/* PAINEL COMPACTO DE STATUS E PENDÊNCIAS OPERACIONAIS */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3 w-full lg:w-auto">
                {/* Card 1: Caminhões na Portaria */}
                <div className="p-3 sm:p-3.5 rounded-2xl bg-slate-800/80 border border-slate-700/60 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-300">Fila Portaria</span>
                    <Truck size={15} className="text-teal-400" />
                  </div>
                  <div className="mt-2 flex items-baseline gap-1.5">
                    <span className="text-xl sm:text-2xl font-black text-white">{caminhoesAguardandoPortaria}</span>
                    <span className="text-[10px] font-semibold text-slate-400">veículo(s)</span>
                  </div>
                </div>

                {/* Card 2: Checklists Realizados Hoje */}
                <div className="p-3 sm:p-3.5 rounded-2xl bg-slate-800/80 border border-slate-700/60 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-300">Hoje</span>
                    <CheckCircle2 size={15} className="text-emerald-400" />
                  </div>
                  <div className="mt-2 flex items-baseline gap-1.5">
                    <span className="text-xl sm:text-2xl font-black text-white">{checklistsHojeCount}</span>
                    <span className="text-[10px] font-semibold text-slate-400">salvo(s)</span>
                  </div>
                </div>

                {/* Card 3: Bloqueios / Pendências Ativas */}
                <div className="p-3 sm:p-3.5 rounded-2xl bg-slate-800/80 border border-slate-700/60 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-300">Bloqueios</span>
                    <AlertTriangle size={15} className={bloqueiosAtivosCount > 0 ? 'text-rose-400' : 'text-slate-400'} />
                  </div>
                  <div className="mt-2 flex items-baseline gap-1.5">
                    <span className={`text-xl sm:text-2xl font-black ${bloqueiosAtivosCount > 0 ? 'text-rose-400' : 'text-white'}`}>
                      {bloqueiosAtivosCount}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-400">alerta(s)</span>
                  </div>
                </div>
              </div>

              {/* Botão de Manual da Portaria */}
              <div className="w-full lg:w-auto flex justify-end">
                <button
                  type="button"
                  onClick={() => setModalManualAberto(true)}
                  className="w-full lg:w-auto inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition cursor-pointer border border-slate-700 shadow-sm"
                  title="Abrir Manual Rápido de Instruções da Portaria"
                >
                  <BookOpen size={15} className="text-teal-400" />
                  <span>Manual Rápido</span>
                </button>
              </div>

            </div>
          </div>
        </section>

        {/* 2. FORMULÁRIO E REGISTROS DO CHECKLIST DA PORTARIA */}
        <section aria-label="Formulário e Histórico de Checklists da Portaria">
          <ChecklistsAcessoTab
            veiculos={veiculos}
            checklistsSalvos={checklists}
            acessoAtivo="portaria"
            apenasAcesso="portaria"
            allowedAcessos={['portaria']}
            onSelecionarAcesso={() => {}}
            onSalvarChecklist={handleSalvarChecklist}
            veiculoPreSelecionado={veiculoPreSelecionado}
            motoristasHistorico={motoristas}
            onRegistrarMotorista={handleRegistrarMotorista}
            onAdicionarVeiculo={handleAdicionarVeiculo}
          />
        </section>

        {/* MODAL OFICIAL DE NOVA ENTRADA NO PÁTIO INTEGRADO */}
        {modalEntradaAberto && (
          <CadastrarEntradaModal
            isOpen={modalEntradaAberto}
            onClose={() => setModalEntradaAberto(false)}
            motoristasHistorico={motoristas}
            onConfirmar={handleConfirmarNovaEntrada}
          />
        )}

        {/* MODAL DE MANUAL RÁPIDO DA PORTARIA */}
        {modalManualAberto && (
          <ManualPortariaModal
            isOpen={modalManualAberto}
            onClose={() => setModalManualAberto(false)}
          />
        )}
      </ModuleContainer>
    </div>
  );
};

export default PortariaChecklistModuleView;
