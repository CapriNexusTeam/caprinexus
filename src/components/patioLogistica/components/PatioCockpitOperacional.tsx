import React, { useState, useMemo, useEffect } from 'react';
import {
  Truck,
  Plus,
  AlertTriangle,
  Clock,
  CheckCircle2,
  XCircle,
  Search,
  Filter,
  ArrowRight,
  User,
  Lock,
  ShieldAlert,
  ClipboardCheck,
  Scale,
  Package,
  CheckSquare,
  Send,
  X
} from 'lucide-react';
import {
  VeiculoPatio,
  PerfilAcessoChecklist,
  StatusEtapaPatio,
  CadastroMotoristaHistorico,
  RegistroChecklistAcesso,
  ItemChecklistConfig,
  RespostaChecklist
} from '../types';
import { CHECKLIST_CONFIGS_BY_ROLE } from '../constants';
import { cn } from '../../../utils/cn';

// Subcomponentes modulares coesos
import { OperationStep, TruckEntry, ChecklistData, EtapaFluxoInfo } from './cockpit/types';
import { PatioHeader } from './cockpit/PatioHeader';
import { SectorStepper } from './cockpit/SectorStepper';
import { LockedStatePlaceholder } from './cockpit/LockedStatePlaceholder';
import { ChecklistForm } from './cockpit/ChecklistForm';
import { NewEntryDialog } from './cockpit/NewEntryDialog';

interface PatioCockpitOperacionalProps {
  veiculos: VeiculoPatio[];
  motoristasHistorico: CadastroMotoristaHistorico[];
  checklistsSalvos: RegistroChecklistAcesso[];
  usuarioAtualNome: string;
  perfilPadrao?: PerfilAcessoChecklist;
  onAdicionarVeiculo: (veiculo: VeiculoPatio, motorista?: CadastroMotoristaHistorico) => void;
  onAtualizarVeiculo: (veiculo: VeiculoPatio) => void;
  onSalvarChecklist: (checklist: RegistroChecklistAcesso) => void;
  onRegistrarMotorista?: (motorista: CadastroMotoristaHistorico) => void;
}

const ETAPAS_FLUXO: EtapaFluxoInfo[] = [
  {
    id: 'portaria',
    statusAlvo: 'Portaria',
    label: 'Portaria',
    sublabel: 'Checklist e Entrada',
    proximaEtapa: 'Balança',
    proximaEtapaLabel: 'Balança Rodoviária',
    icon: Truck
  },
  {
    id: 'balanca',
    statusAlvo: 'Balança',
    label: 'Balança',
    sublabel: 'Pesagem Inicial/Final',
    proximaEtapa: 'Armazém',
    proximaEtapaLabel: 'Armazém / Descarga',
    icon: Scale
  },
  {
    id: 'armazem',
    statusAlvo: 'Armazém',
    label: 'Armazém',
    sublabel: 'Descarga e Carregamento',
    proximaEtapa: 'Qualidade',
    proximaEtapaLabel: 'Classificação Técnica',
    icon: Package
  },
  {
    id: 'qualidade',
    statusAlvo: 'Qualidade',
    label: 'Qualidade',
    sublabel: 'Amostragem e Laudo',
    proximaEtapa: 'Liberação',
    proximaEtapaLabel: 'Liberação de Saída',
    icon: CheckSquare
  },
  {
    id: 'logistica',
    statusAlvo: 'Liberação',
    label: 'Logística',
    sublabel: 'Documentação e Saída',
    proximaEtapa: 'Finalizado',
    proximaEtapaLabel: 'Concluir Operação',
    icon: Send
  }
];

export const PatioCockpitOperacional: React.FC<PatioCockpitOperacionalProps> = ({
  veiculos,
  motoristasHistorico,
  checklistsSalvos,
  usuarioAtualNome,
  perfilPadrao = 'portaria',
  onAdicionarVeiculo,
  onAtualizarVeiculo,
  onSalvarChecklist,
  onRegistrarMotorista
}) => {
  // 1. Estados da interface e filtros
  const [etapaAtiva, setEtapaAtiva] = useState<PerfilAcessoChecklist>(perfilPadrao);
  const [veiculoSelecionadoId, setVeiculoSelecionadoId] = useState<string | null>(null);
  const [buscaFila, setBuscaFila] = useState('');
  const [filtroFila, setFiltroFila] = useState<'etapa' | 'todos' | 'bloqueados'>('todos');
  const [modalEntradaAberto, setModalEntradaAberto] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 2. Estados do formulário de checklist
  const [responsavelChecklist, setResponsavelChecklist] = useState(usuarioAtualNome);
  const [respostasChecklist, setRespostasChecklist] = useState<Record<string, RespostaChecklist>>({});
  const [observacoesChecklist, setObservacoesChecklist] = useState('');
  const [modalBloqueioAberto, setModalBloqueioAberto] = useState(false);
  const [motivoBloqueioInput, setMotivoBloqueioInput] = useState('');

  // Sincroniza usuário inicial
  useEffect(() => {
    if (usuarioAtualNome && !responsavelChecklist) {
      setResponsavelChecklist(usuarioAtualNome);
    }
  }, [usuarioAtualNome, responsavelChecklist]);

  // Informações da etapa ativa no stepper
  const configEtapa = useMemo(() => {
    return ETAPAS_FLUXO.find(e => e.id === etapaAtiva) || ETAPAS_FLUXO[0];
  }, [etapaAtiva]);

  const configItensChecklist = useMemo(() => {
    return CHECKLIST_CONFIGS_BY_ROLE[etapaAtiva] || CHECKLIST_CONFIGS_BY_ROLE.portaria;
  }, [etapaAtiva]);

  // Veículo selecionado
  const veiculoSelecionado: TruckEntry | null = useMemo(() => {
    if (!veiculoSelecionadoId) return null;
    return veiculos.find(v => v.id === veiculoSelecionadoId) || null;
  }, [veiculos, veiculoSelecionadoId]);

  // Limpa seleção se veículo não existir mais
  useEffect(() => {
    if (veiculoSelecionadoId && !veiculos.some(v => v.id === veiculoSelecionadoId)) {
      setVeiculoSelecionadoId(null);
    }
  }, [veiculos, veiculoSelecionadoId]);

  // 3. MÁQUINA DE ESTADOS OPERACIONAL (OperationStep)
  const currentStep: OperationStep = useMemo(() => {
    if (modalEntradaAberto) return 'MODAL_ENTRY';
    if (isSubmitting) return 'SUBMITTING';
    if (veiculoSelecionado) return 'CHECKLIST_ACTIVE';
    return 'IDLE_LOCKED';
  }, [modalEntradaAberto, isSubmitting, veiculoSelecionado]);

  // Carregar respostas existentes quando selecionar outro veículo ou etapa
  useEffect(() => {
    if (veiculoSelecionado) {
      const checklistExistente = checklistsSalvos.find(
        c =>
          (c.veiculoId === veiculoSelecionado.id || c.placa === veiculoSelecionado.placa) &&
          c.acesso === etapaAtiva
      );

      if (checklistExistente) {
        setRespostasChecklist(checklistExistente.respostas || {});
        setObservacoesChecklist(checklistExistente.observacaoGeral || '');
        if (checklistExistente.responsavel) {
          setResponsavelChecklist(checklistExistente.responsavel);
        }
      } else {
        // Inicializa com respostas padrão neutras para a etapa
        const inicial: Record<string, RespostaChecklist> = {};
        configItensChecklist.itens.forEach(item => {
          if (item.tipoResposta === 'select' && item.opcoes) {
            inicial[item.id] = { aprovado: true, valorTexto: item.opcoes[0] };
          } else {
            inicial[item.id] = { aprovado: true, valorTexto: 'Sim' };
          }
        });
        setRespostasChecklist(inicial);
        setObservacoesChecklist('');
      }
    } else {
      setRespostasChecklist({});
      setObservacoesChecklist('');
    }
  }, [veiculoSelecionado, etapaAtiva, checklistsSalvos, configItensChecklist]);

  // KPIs Inline do Topo
  const kpis = useMemo(() => {
    const naPortaria = veiculos.filter(v => v.status === 'Portaria').length;
    const noPatio = veiculos.filter(v => v.status !== 'Finalizado').length;
    const bloqueados = veiculos.filter(v => v.bloqueado).length;

    const porEtapa: Record<string, number> = {
      portaria: naPortaria,
      balanca: veiculos.filter(v => v.status === 'Balança').length,
      armazem: veiculos.filter(v => v.status === 'Armazém').length,
      qualidade: veiculos.filter(v => v.status === 'Qualidade').length,
      logistica: veiculos.filter(v => v.status === 'Liberação').length
    };

    return {
      naPortaria,
      noPatio,
      bloqueados,
      porEtapa
    };
  }, [veiculos]);

  // Fila filtrada para a coluna da esquerda
  const filaFiltrada = useMemo(() => {
    const termo = buscaFila.trim().toLowerCase();

    return veiculos
      .filter(v => {
        if (termo) {
          const matchPlaca = v.placa.toLowerCase().includes(termo);
          const matchMotorista = v.motorista.toLowerCase().includes(termo);
          const matchTransp = v.transportadora.toLowerCase().includes(termo);
          if (!matchPlaca && !matchMotorista && !matchTransp) return false;
        }

        if (filtroFila === 'bloqueados') return v.bloqueado;
        if (filtroFila === 'etapa') return v.status === configEtapa.statusAlvo;
        return v.status !== 'Finalizado';
      })
      .sort((a, b) => {
        if (a.bloqueado && !b.bloqueado) return -1;
        if (!a.bloqueado && b.bloqueado) return 1;
        const aNaEtapa = a.status === configEtapa.statusAlvo;
        const bNaEtapa = b.status === configEtapa.statusAlvo;
        if (aNaEtapa && !bNaEtapa) return -1;
        if (!aNaEtapa && bNaEtapa) return 1;
        return b.criadoEm.localeCompare(a.criadoEm);
      });
  }, [veiculos, buscaFila, filtroFila, configEtapa.statusAlvo]);

  // Caminhões aguardando especificamente na portaria para o LockedStatePlaceholder
  const caminhoesAguardandoPortaria = useMemo(() => {
    return veiculos.filter(v => v.status === 'Portaria' && !v.bloqueado);
  }, [veiculos]);

  // Manipulação de respostas do checklist
  const handleToggleBoolean = (item: ItemChecklistConfig, aprovado: boolean) => {
    setRespostasChecklist(prev => ({
      ...prev,
      [item.id]: {
        ...prev[item.id],
        aprovado,
        valorTexto: aprovado ? 'Sim' : 'Não'
      }
    }));
  };

  const handleSelectOpcao = (item: ItemChecklistConfig, valor: string) => {
    const reprovado = valor === 'Pendente' || (item.bloqueante && valor === 'Não');
    setRespostasChecklist(prev => ({
      ...prev,
      [item.id]: {
        ...prev[item.id],
        aprovado: !reprovado,
        valorTexto: valor
      }
    }));
  };

  // Verificação em tempo real de conformidade
  const temBloqueanteReprovado = useMemo(() => {
    return configItensChecklist.itens.some(item => {
      const resp = respostasChecklist[item.id];
      return item.bloqueante && resp && resp.aprovado === false;
    });
  }, [configItensChecklist, respostasChecklist]);

  const checklistData: ChecklistData = useMemo(() => ({
    responsavel: responsavelChecklist,
    respostas: respostasChecklist,
    observacoes: observacoesChecklist,
    bloqueanteReprovado: temBloqueanteReprovado,
    concluido: true
  }), [responsavelChecklist, respostasChecklist, observacoesChecklist, temBloqueanteReprovado]);

  // Submissão e avanço para a próxima etapa (Balança)
  const handleAprovarEAvancar = (e: React.FormEvent) => {
    e.preventDefault();

    if (!veiculoSelecionado) return;

    if (!responsavelChecklist.trim()) {
      alert('Informe o nome do operador responsável pelo checklist.');
      return;
    }

    if (temBloqueanteReprovado) {
      alert('Existe item bloqueante reprovado. O veículo deve ter a entrada bloqueada.');
      return;
    }

    setIsSubmitting(true);

    const agora = new Date();
    const dataAtual = agora.toISOString().slice(0, 10);
    const horaAtual = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

    // Registro do Checklist
    const novoRegistro: RegistroChecklistAcesso = {
      id: `chk_${etapaAtiva}_${Date.now()}`,
      acesso: etapaAtiva,
      veiculoId: veiculoSelecionado.id,
      placa: veiculoSelecionado.placa,
      motorista: veiculoSelecionado.motorista,
      data: dataAtual,
      responsavel: responsavelChecklist.trim(),
      respostas: respostasChecklist,
      bloqueanteReprovado: false,
      concluido: true,
      observacaoGeral: observacoesChecklist.trim() || undefined,
      fotos: veiculoSelecionado.fotos || [],
      criadoEm: agora.toISOString()
    };

    onSalvarChecklist(novoRegistro);

    // Avanço de etapa no pátio
    const proximoStatus = configEtapa.proximaEtapa;
    const historicoAtualizado = [
      ...(veiculoSelecionado.auditoriaHistorico || []),
      {
        etapa: proximoStatus,
        responsavel: responsavelChecklist.trim(),
        dataHora: `${dataAtual} ${horaAtual}`,
        transicao: `Concluído checklist de ${configEtapa.label}. Avançado para ${configEtapa.proximaEtapaLabel}.`,
        observacao: observacoesChecklist.trim() || undefined
      }
    ];

    const veiculoAtualizado: VeiculoPatio = {
      ...veiculoSelecionado,
      status: proximoStatus,
      checklistsConcluidos: {
        ...veiculoSelecionado.checklistsConcluidos,
        [etapaAtiva]: true
      },
      bloqueado: false,
      motivoBloqueio: undefined,
      dataSaida: proximoStatus === 'Finalizado' ? (veiculoSelecionado.dataSaida || dataAtual) : veiculoSelecionado.dataSaida,
      horaSaida: proximoStatus === 'Finalizado' ? (veiculoSelecionado.horaSaida || horaAtual) : veiculoSelecionado.horaSaida,
      auditoriaHistorico: historicoAtualizado
    };

    onAtualizarVeiculo(veiculoAtualizado);

    setTimeout(() => {
      setIsSubmitting(false);
      // Retorna automaticamente ao estado IDLE_LOCKED de prontidão
      setVeiculoSelecionadoId(null);
    }, 200);
  };

  // Bloqueio de veículo / não conformidade
  const handleConfirmarBloqueio = () => {
    if (!veiculoSelecionado) return;
    if (!motivoBloqueioInput.trim()) {
      alert('Por favor, descreva o motivo do bloqueio operacional.');
      return;
    }

    const agora = new Date();
    const dataAtual = agora.toISOString().slice(0, 10);
    const horaAtual = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

    const veiculoAtualizado: VeiculoPatio = {
      ...veiculoSelecionado,
      bloqueado: true,
      motivoBloqueio: motivoBloqueioInput.trim(),
      auditoriaHistorico: [
        ...(veiculoSelecionado.auditoriaHistorico || []),
        {
          etapa: veiculoSelecionado.status,
          responsavel: responsavelChecklist.trim() || usuarioAtualNome,
          dataHora: `${dataAtual} ${horaAtual}`,
          transicao: `Veículo BLOQUEADO na etapa ${configEtapa.label}`,
          observacao: motivoBloqueioInput.trim()
        }
      ]
    };

    onAtualizarVeiculo(veiculoAtualizado);
    setModalBloqueioAberto(false);
    setMotivoBloqueioInput('');
    setVeiculoSelecionadoId(null);
  };

  return (
    <div className="space-y-5 text-slate-200">
      {/* 1. PatioHeader (Subcomponente 1): Identificação, KPIs e CTA Guia com Glow/Pulse */}
      <PatioHeader
        currentStep={currentStep}
        kpis={kpis}
        onOpenNewEntry={() => setModalEntradaAberto(true)}
      />

      {/* 2. SectorStepper (Subcomponente 2): Etapas Operacionais com contador de pendências */}
      <SectorStepper
        etapas={ETAPAS_FLUXO}
        etapaAtiva={etapaAtiva}
        pendenciasPorEtapa={kpis.porEtapa}
        onSelectEtapa={etapaId => {
          setEtapaAtiva(etapaId);
          setVeiculoSelecionadoId(null);
        }}
      />

      {/* 3. Grid Operacional Principal (Coluna Esquerda: Fila / Coluna Direita: Ação e Formulário) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* COLUNA ESQUERDA: FILA DE VEÍCULOS AO VIVO (35% -> lg:col-span-5) */}
        <div className="lg:col-span-5 space-y-3">
          <div className="bg-[#0F172A] border border-[#1E293B] rounded-3xl p-4 shadow-xl">
            {/* Header da Fila e Busca */}
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#1E293B]">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-[#00D2A0] animate-ping" />
                <h2 className="text-sm font-black text-white uppercase tracking-wider">
                  Fila ao Vivo ({filaFiltrada.length})
                </h2>
              </div>

              {/* Botão sutil de filtro */}
              <div className="flex items-center gap-1 bg-[#090D16] p-1 rounded-xl border border-[#1E293B]">
                <button
                  type="button"
                  onClick={() => setFiltroFila('todos')}
                  className={cn(
                    'px-2 py-1 text-[10px] font-bold rounded-lg transition cursor-pointer',
                    filtroFila === 'todos'
                      ? 'bg-[#00D2A0] text-[#090D16]'
                      : 'text-slate-400 hover:text-slate-200'
                  )}
                >
                  Todos
                </button>
                <button
                  type="button"
                  onClick={() => setFiltroFila('etapa')}
                  className={cn(
                    'px-2 py-1 text-[10px] font-bold rounded-lg transition cursor-pointer',
                    filtroFila === 'etapa'
                      ? 'bg-[#00D2A0] text-[#090D16]'
                      : 'text-slate-400 hover:text-slate-200'
                  )}
                >
                  {configEtapa.label}
                </button>
                <button
                  type="button"
                  onClick={() => setFiltroFila('bloqueados')}
                  className={cn(
                    'px-2 py-1 text-[10px] font-bold rounded-lg transition cursor-pointer',
                    filtroFila === 'bloqueados'
                      ? 'bg-rose-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  )}
                >
                  Bloqueados
                </button>
              </div>
            </div>

            {/* Input de Busca Rápida */}
            <div className="relative mt-3">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                placeholder="Buscar placa, motorista ou transportadora..."
                value={buscaFila}
                onChange={e => setBuscaFila(e.target.value)}
                className="w-full pl-9 pr-3 py-2 min-h-[44px] rounded-xl bg-[#090D16] border border-[#1E293B] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-[#00D2A0]"
              />
              {buscaFila && (
                <button
                  type="button"
                  onClick={() => setBuscaFila('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Lista com Rolagem Otimizada */}
            <div className="mt-3 space-y-2 max-h-[620px] overflow-y-auto pr-1">
              {filaFiltrada.length === 0 ? (
                <div className="p-8 text-center border border-dashed border-[#1E293B] rounded-2xl bg-[#090D16]/50">
                  <Truck size={28} className="mx-auto text-slate-600 mb-2" />
                  <p className="text-xs text-slate-400 font-bold">Nenhum veículo encontrado</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Utilize o botão acima para registrar uma nova entrada.
                  </p>
                </div>
              ) : (
                filaFiltrada.map(veiculo => {
                  const isSelecionado = veiculoSelecionadoId === veiculo.id;
                  const isNaEtapaAtiva = veiculo.status === configEtapa.statusAlvo;

                  return (
                    <div
                      key={veiculo.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setVeiculoSelecionadoId(veiculo.id)}
                      onKeyDown={e => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setVeiculoSelecionadoId(veiculo.id);
                        }
                      }}
                      className={cn(
                        'p-3.5 min-h-[72px] rounded-2xl border transition-all text-left cursor-pointer relative',
                        'focus:outline-none focus:ring-2 focus:ring-[#00D2A0]/50',
                        isSelecionado
                          ? 'border-[#00D2A0] bg-[#00D2A0]/10 shadow-md ring-1 ring-[#00D2A0]/40'
                          : veiculo.bloqueado
                          ? 'border-rose-900/60 bg-rose-950/20 hover:bg-rose-950/30'
                          : 'border-[#1E293B] bg-[#090D16] hover:border-slate-700 hover:bg-[#1E293B]/40'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-black text-sm text-white px-2 py-0.5 rounded-lg bg-[#0F172A] border border-slate-700">
                            {veiculo.placa}
                          </span>
                          <span
                            className={cn(
                              'text-[9px] font-black uppercase px-2 py-0.5 rounded-md',
                              veiculo.status === 'Portaria'
                                ? 'bg-amber-950/80 text-amber-300 border border-amber-800/80'
                                : veiculo.status === 'Balança'
                                ? 'bg-cyan-950/80 text-cyan-300 border border-cyan-800/80'
                                : 'bg-indigo-950/80 text-indigo-300 border border-indigo-800/80'
                            )}
                          >
                            {veiculo.status}
                          </span>
                        </div>

                        <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                          <Clock size={11} />
                          {veiculo.horaEntrada}
                        </span>
                      </div>

                      <div className="mt-2 text-xs">
                        <h4 className="font-bold text-white truncate">{veiculo.motorista}</h4>
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">
                          {veiculo.transportadora}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-2 pt-2 border-t border-[#1E293B] text-[10px]">
                        <span className="text-slate-400 truncate">
                          {veiculo.tipoProdutoCarga || veiculo.tipoCafe || veiculo.operacao}
                        </span>

                        {veiculo.bloqueado ? (
                          <span className="font-black text-rose-400 flex items-center gap-1 shrink-0">
                            <AlertTriangle size={11} />
                            Bloqueado
                          </span>
                        ) : isNaEtapaAtiva ? (
                          <span className="font-black text-[#00D2A0] flex items-center gap-1 shrink-0">
                            Pronto para Conferência
                          </span>
                        ) : null}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* COLUNA DIREITA: PAINEL DE AÇÃO E MÁQUINA DE ESTADOS (65% -> lg:col-span-7) */}
        <div className="lg:col-span-7 space-y-4">
          {currentStep === 'IDLE_LOCKED' ? (
            /* Subcomponente 3: LockedStatePlaceholder (Card bloqueado com CTA pulsante e grid de seleção rápida) */
            <LockedStatePlaceholder
              caminhoesFila={caminhoesAguardandoPortaria}
              onOpenNewEntry={() => setModalEntradaAberto(true)}
              onSelectCaminhao={id => setVeiculoSelecionadoId(id)}
            />
          ) : veiculoSelecionado ? (
            /* Subcomponente 4: ChecklistForm (Formulário interativo desbloqueado com controles ergonômicos) */
            <ChecklistForm
              veiculo={veiculoSelecionado}
              itens={configItensChecklist.itens}
              checklistData={checklistData}
              responsavelNome={responsavelChecklist}
              isSubmitting={isSubmitting}
              onToggleConforme={handleToggleBoolean}
              onSelectOpcao={handleSelectOpcao}
              onChangeObservacoes={setObservacoesChecklist}
              onChangeResponsavel={setResponsavelChecklist}
              onSubmit={handleAprovarEAvancar}
              onSolicitarBloqueio={() => {
                setMotivoBloqueioInput(
                  temBloqueanteReprovado
                    ? 'Item bloqueante reprovado no checklist de entrada.'
                    : 'Bloqueio operacional preventivo.'
                );
                setModalBloqueioAberto(true);
              }}
              proximaEtapaLabel={configEtapa.proximaEtapaLabel}
              etapaNome={configEtapa.label}
            />
          ) : null}
        </div>
      </div>

      {/* Subcomponente 5: NewEntryDialog (Modal de cadastro rápido de entrada) */}
      {modalEntradaAberto && (
        <NewEntryDialog
          isOpen={modalEntradaAberto}
          onClose={() => setModalEntradaAberto(false)}
          motoristasHistorico={motoristasHistorico}
          onConfirmar={(novoVeiculo, motoristaInfo) => {
            onAdicionarVeiculo(novoVeiculo, motoristaInfo);
            if (onRegistrarMotorista && motoristaInfo) {
              onRegistrarMotorista(motoristaInfo);
            }
            // Transiciona imediatamente para CHECKLIST_ACTIVE
            setVeiculoSelecionadoId(novoVeiculo.id);
            setModalEntradaAberto(false);
          }}
        />
      )}

      {/* Modal de Bloqueio Operacional */}
      {modalBloqueioAberto && veiculoSelecionado && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#090D16]/85 backdrop-blur-xs"
        >
          <div className="w-full max-w-md bg-[#0F172A] border border-rose-800/80 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-400">
              <div className="w-10 h-10 rounded-xl bg-rose-950 border border-rose-800 flex items-center justify-center shrink-0">
                <AlertTriangle size={20} />
              </div>
              <div>
                <h3 className="text-base font-black text-white">Bloquear Acesso ao Pátio</h3>
                <p className="text-xs text-slate-400">Veículo: {veiculoSelecionado.placa}</p>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1">
                Motivo do Bloqueio *
              </label>
              <textarea
                rows={3}
                required
                placeholder="Descreva o motivo (ex: vazamento de combustível, documentação irregular)..."
                value={motivoBloqueioInput}
                onChange={e => setMotivoBloqueioInput(e.target.value)}
                className="w-full px-3 py-2 min-h-[56px] rounded-xl bg-[#090D16] border border-[#1E293B] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-rose-500"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#1E293B]">
              <button
                type="button"
                onClick={() => setModalBloqueioAberto(false)}
                className="px-4 py-2 min-h-[44px] rounded-xl border border-[#1E293B] text-slate-300 text-xs font-bold hover:bg-[#1E293B] transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmarBloqueio}
                className="px-5 py-2 min-h-[44px] rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black uppercase tracking-wider shadow-lg transition cursor-pointer"
              >
                Confirmar Bloqueio
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
