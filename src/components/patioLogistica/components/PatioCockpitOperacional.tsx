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
  Sparkles,
  ShieldCheck,
  X,
  RotateCcw
} from 'lucide-react';
import {
  VeiculoPatio,
  TipoOperacaoPatio,
  StatusEtapaPatio,
  PerfilAcessoChecklist,
  CadastroMotoristaHistorico,
  RegistroChecklistAcesso,
  ItemChecklistConfig,
  RespostaChecklist
} from '../types';
import { CHECKLIST_CONFIGS_BY_ROLE } from '../constants';
import { CadastrarEntradaModal } from './CadastrarEntradaModal';

interface PatioCockpitOperacionalProps {
  veiculos: VeiculoPatio[];
  motoristasHistorico: CadastroMotoristaHistorico[];
  checklistsSalvos: RegistroChecklistAcesso[];
  usuarioAtualNome: string;
  perfilPadrao?: PerfilAcessoChecklist;
  onAdicionarVeiculo: (veiculo: VeiculoPatio, motorista?: CadastroMotoristaHistorico) => void;
  onAtualizarVeiculo: (veiculo: VeiculoPatio) => void;
  onSalvarChecklist: (registro: RegistroChecklistAcesso) => void;
  onRegistrarMotorista?: (motorista: CadastroMotoristaHistorico) => void;
}

const ETAPAS_FLUXO: Array<{
  id: PerfilAcessoChecklist;
  statusAlvo: StatusEtapaPatio;
  label: string;
  sublabel: string;
  proximaEtapa: StatusEtapaPatio;
  proximaEtapaLabel: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}> = [
  {
    id: 'portaria',
    statusAlvo: 'Portaria',
    label: 'Portaria',
    sublabel: 'Identificação e Liberação',
    proximaEtapa: 'Balança',
    proximaEtapaLabel: 'Balança',
    icon: ShieldCheck
  },
  {
    id: 'balanca',
    statusAlvo: 'Balança',
    label: 'Balança',
    sublabel: 'Pesagem Inicial e Final',
    proximaEtapa: 'Armazém',
    proximaEtapaLabel: 'Armazém',
    icon: Scale
  },
  {
    id: 'armazem',
    statusAlvo: 'Armazém',
    label: 'Armazém',
    sublabel: 'Descarga, Doca e Estufagem',
    proximaEtapa: 'Qualidade',
    proximaEtapaLabel: 'Qualidade',
    icon: Package
  },
  {
    id: 'qualidade',
    statusAlvo: 'Qualidade',
    label: 'Qualidade',
    sublabel: 'Classificação e Amostragem',
    proximaEtapa: 'Liberação',
    proximaEtapaLabel: 'Liberação / Logística',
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
  // Estado da etapa ativa no stepper horizontal
  const [etapaAtiva, setEtapaAtiva] = useState<PerfilAcessoChecklist>(perfilPadrao);

  // Veículo selecionado na fila para atendimento no painel direito
  const [veiculoSelecionadoId, setVeiculoSelecionadoId] = useState<string | null>(null);

  // Filtros da fila (coluna esquerda)
  const [buscaFila, setBuscaFila] = useState('');
  const [filtroFila, setFiltroFila] = useState<'etapa' | 'todos' | 'bloqueados'>('todos');

  // Modal de Nova Entrada
  const [modalEntradaAberto, setModalEntradaAberto] = useState(false);

  // Estados do formulário de checklist
  const [responsavelChecklist, setResponsavelChecklist] = useState(usuarioAtualNome);
  const [respostasChecklist, setRespostasChecklist] = useState<Record<string, RespostaChecklist>>({});
  const [observacoesChecklist, setObservacoesChecklist] = useState('');
  const [erroChecklist, setErroChecklist] = useState('');
  const [modalBloqueioAberto, setModalBloqueioAberto] = useState(false);
  const [motivoBloqueioInput, setMotivoBloqueioInput] = useState('');

  // Sincroniza usuário inicial
  useEffect(() => {
    if (usuarioAtualNome && !responsavelChecklist) {
      setResponsavelChecklist(usuarioAtualNome);
    }
  }, [usuarioAtualNome, responsavelChecklist]);

  // Informações da etapa ativa
  const configEtapa = useMemo(() => {
    return (
      ETAPAS_FLUXO.find(e => e.id === etapaAtiva) || ETAPAS_FLUXO[0]
    );
  }, [etapaAtiva]);

  const configItensChecklist = useMemo(() => {
    return CHECKLIST_CONFIGS_BY_ROLE[etapaAtiva] || CHECKLIST_CONFIGS_BY_ROLE.portaria;
  }, [etapaAtiva]);

  // Identificação do veículo atualmente selecionado
  const veiculoSelecionado = useMemo(() => {
    if (!veiculoSelecionadoId) return null;
    return veiculos.find(v => v.id === veiculoSelecionadoId) || null;
  }, [veiculos, veiculoSelecionadoId]);

  // UX Operacional Sequencial: O formulário inicia em estado vazio/bloqueado.
  // A seleção ocorre exclusivamente quando o operador clica em "+ Nova Entrada no Pátio"
  // ou seleciona ativamente um caminhão na fila ao vivo à esquerda.
  useEffect(() => {
    // Se o veículo selecionado foi removido da lista, limpa a seleção
    if (veiculoSelecionadoId && !veiculos.some(v => v.id === veiculoSelecionadoId)) {
      setVeiculoSelecionadoId(null);
    }
  }, [veiculos, veiculoSelecionadoId]);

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
      setErroChecklist('');
    }
  }, [veiculoSelecionadoId, etapaAtiva, checklistsSalvos, configItensChecklist]);

  // Métricas Rápidas (KPIs inline)
  const kpis = useMemo(() => {
    const naPortaria = veiculos.filter(v => v.status === 'Portaria').length;
    const noPatio = veiculos.filter(v => v.status !== 'Finalizado').length;
    const bloqueados = veiculos.filter(v => v.bloqueado).length;

    // Contadores por etapa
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

  // Lista filtrada de caminhões para a coluna esquerda
  const filaFiltrada = useMemo(() => {
    const termo = buscaFila.trim().toLowerCase();

    return veiculos
      .filter(v => {
        // Filtro por termo de busca
        if (termo) {
          const matchPlaca = v.placa.toLowerCase().includes(termo);
          const matchMotorista = v.motorista.toLowerCase().includes(termo);
          const matchTransp = v.transportadora.toLowerCase().includes(termo);
          const matchCavalo = (v.cavalo || '').toLowerCase().includes(termo);
          if (!matchPlaca && !matchMotorista && !matchTransp && !matchCavalo) {
            return false;
          }
        }

        // Filtro por pill
        if (filtroFila === 'bloqueados') return v.bloqueado;
        if (filtroFila === 'etapa') return v.status === configEtapa.statusAlvo;
        return v.status !== 'Finalizado'; // Todos ativos no pátio
      })
      .sort((a, b) => {
        // Prioriza bloqueados no topo
        if (a.bloqueado && !b.bloqueado) return -1;
        if (!a.bloqueado && b.bloqueado) return 1;
        // Depois os da etapa ativa
        const aNaEtapa = a.status === configEtapa.statusAlvo;
        const bNaEtapa = b.status === configEtapa.statusAlvo;
        if (aNaEtapa && !bNaEtapa) return -1;
        if (!aNaEtapa && bNaEtapa) return 1;
        return b.criadoEm.localeCompare(a.criadoEm);
      });
  }, [veiculos, buscaFila, filtroFila, configEtapa.statusAlvo]);

  // Manipulação de respostas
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

  // Verificação em tempo real de conformidade dos itens do checklist
  const temBloqueanteReprovado = useMemo(() => {
    return configItensChecklist.itens.some(item => {
      const resp = respostasChecklist[item.id];
      return item.bloqueante && resp && resp.aprovado === false;
    });
  }, [configItensChecklist, respostasChecklist]);

  const temItemNaoConforme = useMemo(() => {
    return configItensChecklist.itens.some(item => {
      const resp = respostasChecklist[item.id];
      return resp && resp.aprovado === false;
    });
  }, [configItensChecklist, respostasChecklist]);

  // Salvar checklist e avançar para próxima etapa
  const handleAprovarEAvancar = (e: React.FormEvent) => {
    e.preventDefault();
    setErroChecklist('');

    if (!veiculoSelecionado) {
      setErroChecklist('Nenhum veículo selecionado para atendimento.');
      return;
    }

    if (!responsavelChecklist.trim()) {
      setErroChecklist('Informe o nome do responsável pelo checklist.');
      return;
    }

    // Verificar se algum item bloqueante foi reprovado
    const temBloqueanteReprovado = configItensChecklist.itens.some(item => {
      const resp = respostasChecklist[item.id];
      if (item.bloqueante && resp && resp.aprovado === false) {
        return true;
      }
      return false;
    });

    if (temBloqueanteReprovado) {
      setErroChecklist(
        'Existe(m) item(ns) bloqueante(s) reprovado(s). O veículo não pode avançar sem conformidade.'
      );
      return;
    }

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

    // Atualização do Veículo: avanço de etapa no pátio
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

    // Mensagem de sucesso
    alert(
      `Checklist de ${configEtapa.label} concluído com sucesso!\n\nVeículo ${veiculoSelecionado.placa} avançou para: ${configEtapa.proximaEtapaLabel}.`
    );

    // Ao concluir, o checklist volta ao estado de prontidão (aguardando próxima entrada ou seleção)
    setVeiculoSelecionadoId(null);
  };

  // Bloquear veículo / registrar não conformidade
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
    // Ao concluir o bloqueio, retorna o checklist ao estado de prontidão
    setVeiculoSelecionadoId(null);
    alert(`O veículo ${veiculoSelecionado.placa} foi bloqueado com sucesso.`);
  };

  const handleDesbloquearVeiculo = () => {
    if (!veiculoSelecionado) return;
    if (window.confirm(`Deseja desbloquear o veículo ${veiculoSelecionado.placa}?`)) {
      const agora = new Date();
      const dataAtual = agora.toISOString().slice(0, 10);
      const horaAtual = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

      const veiculoAtualizado: VeiculoPatio = {
        ...veiculoSelecionado,
        bloqueado: false,
        motivoBloqueio: undefined,
        auditoriaHistorico: [
          ...(veiculoSelecionado.auditoriaHistorico || []),
          {
            etapa: veiculoSelecionado.status,
            responsavel: responsavelChecklist.trim() || usuarioAtualNome,
            dataHora: `${dataAtual} ${horaAtual}`,
            transicao: `Veículo DESBLOQUEADO na etapa ${configEtapa.label}`,
            observacao: 'Desbloqueio manual operacional'
          }
        ]
      };

      onAtualizarVeiculo(veiculoAtualizado);
    }
  };

  return (
    <div className="space-y-5">
      {/* 1. BARRA SUPERIOR UNIFICADA (HEADER & KPIS INLINE) */}
      <div className="bg-slate-900/90 dark:bg-slate-950/90 border border-slate-800 rounded-3xl p-4 sm:p-6 shadow-xl backdrop-blur-md">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          {/* Identificação e Status */}
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-teal-500/20 to-emerald-500/20 text-teal-400 border border-teal-500/30 flex items-center justify-center shrink-0 shadow-inner">
              <Truck size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                  Pátio e Logística
                </h1>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-950/80 text-emerald-400 border border-emerald-800/80">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Operação Online
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Monitoramento ao vivo de fila, conferência integrada e avanço de etapas operacionais
              </p>
            </div>
          </div>

          {/* KPIs Inline & Botão de Ação Única */}
          <div className="flex flex-wrap items-center gap-3">
            {/* KPI 1: Fila Portaria */}
            <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-slate-800/60 border border-slate-700/60 shadow-xs">
              <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center font-bold">
                <Clock size={16} />
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block leading-tight">
                  Fila Portaria
                </span>
                <span className="text-base font-black text-amber-400 leading-none">
                  {kpis.naPortaria}
                </span>
              </div>
            </div>

            {/* KPI 2: No Pátio */}
            <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-slate-800/60 border border-slate-700/60 shadow-xs">
              <div className="w-8 h-8 rounded-lg bg-teal-500/10 text-teal-400 flex items-center justify-center font-bold">
                <Truck size={16} />
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block leading-tight">
                  No Pátio
                </span>
                <span className="text-base font-black text-teal-400 leading-none">
                  {kpis.noPatio}
                </span>
              </div>
            </div>

            {/* KPI 3: Bloqueados */}
            <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-slate-800/60 border border-slate-700/60 shadow-xs">
              <div className="w-8 h-8 rounded-lg bg-rose-500/10 text-rose-400 flex items-center justify-center font-bold">
                <ShieldAlert size={16} />
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block leading-tight">
                  Bloqueios
                </span>
                <span className="text-base font-black text-rose-400 leading-none">
                  {kpis.bloqueados}
                </span>
              </div>
            </div>

            {/* Ação Principal Única */}
            <button
              type="button"
              onClick={() => setModalEntradaAberto(true)}
              className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-teal-900/30 border border-emerald-400/40 transition-all cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
            >
              <Plus size={16} className="stroke-[3]" />
              <span>Nova Entrada no Pátio</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. STEPPER HORIZONTAL SUAVE DE FASES OPERACIONAIS */}
      <div className="bg-slate-900/70 border border-slate-800/80 rounded-2xl p-2 shadow-md">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5">
          {ETAPAS_FLUXO.map((etapa, idx) => {
            const isAtiva = etapaAtiva === etapa.id;
            const Icon = etapa.icon;
            const count = kpis.porEtapa[etapa.id] || 0;

            return (
              <button
                key={etapa.id}
                type="button"
                onClick={() => setEtapaAtiva(etapa.id)}
                className={`flex items-center justify-between p-3 rounded-xl border text-left transition-all cursor-pointer relative overflow-hidden ${
                  isAtiva
                    ? 'border-teal-500/80 bg-teal-950/40 text-white shadow-md ring-1 ring-teal-500/40'
                    : 'border-slate-800 bg-slate-900/50 hover:bg-slate-800/60 text-slate-400 hover:text-slate-200'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                      isAtiva
                        ? 'bg-teal-500 text-slate-950 font-black'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    <Icon size={15} />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block leading-none">
                      Etapa {idx + 1}
                    </span>
                    <h4 className={`text-xs font-black truncate mt-1 ${isAtiva ? 'text-white' : 'text-slate-300'}`}>
                      {etapa.label}
                    </h4>
                  </div>
                </div>

                <span
                  className={`text-[10px] font-black px-2 py-0.5 rounded-full shrink-0 ${
                    count > 0
                      ? isAtiva
                        ? 'bg-teal-500 text-slate-950'
                        : 'bg-teal-950 text-teal-300 border border-teal-800/60'
                      : 'bg-slate-800 text-slate-500'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. ÁREA DE TRABALHO OPERACIONAL (LAYOUT DIVIDIDO 35% / 65%) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* COLUNA ESQUERDA: FILA E MONITORIZAÇÃO AO VIVO (35% -> lg:col-span-5) */}
        <div className="lg:col-span-5 space-y-3">
          <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-4 shadow-xl">
            {/* Header da Coluna com Busca e Filtros Rápidos */}
            <div className="space-y-3 pb-3 border-b border-slate-800">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Truck size={17} className="text-teal-400" />
                  <h3 className="text-sm font-black text-white">Fila ao Vivo no Pátio</h3>
                </div>
                <span className="text-[11px] font-bold text-slate-400">
                  {filaFiltrada.length} veículo(s)
                </span>
              </div>

              {/* Campo de Busca Rápida */}
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  placeholder="Buscar por placa, motorista ou transportadora..."
                  value={buscaFila}
                  onChange={e => setBuscaFila(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-800/70 border border-slate-700/70 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-teal-500"
                />
              </div>

              {/* Filtros em Pills Rápidos */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setFiltroFila('todos')}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition cursor-pointer ${
                    filtroFila === 'todos'
                      ? 'bg-slate-700 text-white'
                      : 'bg-slate-800/60 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Todos ({veiculos.filter(v => v.status !== 'Finalizado').length})
                </button>
                <button
                  type="button"
                  onClick={() => setFiltroFila('etapa')}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition cursor-pointer ${
                    filtroFila === 'etapa'
                      ? 'bg-teal-600 text-white'
                      : 'bg-slate-800/60 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Nesta Fase ({kpis.porEtapa[etapaAtiva] || 0})
                </button>
                <button
                  type="button"
                  onClick={() => setFiltroFila('bloqueados')}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition cursor-pointer ${
                    filtroFila === 'bloqueados'
                      ? 'bg-rose-600 text-white'
                      : 'bg-slate-800/60 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Bloqueios ({kpis.bloqueados})
                </button>
              </div>
            </div>

            {/* Lista com Rolagem Fluida */}
            <div className="mt-3 space-y-2.5 max-h-[680px] overflow-y-auto pr-1 scrollbar-thin">
              {filaFiltrada.length === 0 ? (
                <div className="text-center py-10 px-4 text-slate-500">
                  <Truck size={32} className="mx-auto mb-2 opacity-30" />
                  <p className="text-xs font-bold">Nenhum caminhão encontrado para este filtro.</p>
                </div>
              ) : (
                filaFiltrada.map(veiculo => {
                  const isSelecionado = veiculoSelecionadoId === veiculo.id;
                  const isNaEtapaAtiva = veiculo.status === configEtapa.statusAlvo;

                  return (
                    <div
                      key={veiculo.id}
                      onClick={() => setVeiculoSelecionadoId(veiculo.id)}
                      className={`p-3.5 rounded-2xl border transition-all cursor-pointer relative overflow-hidden ${
                        isSelecionado
                          ? 'border-teal-500 bg-teal-950/25 ring-2 ring-teal-500/30 shadow-md'
                          : veiculo.bloqueado
                          ? 'border-rose-900/60 bg-rose-950/20 hover:border-rose-700'
                          : isNaEtapaAtiva
                          ? 'border-slate-700/80 bg-slate-800/50 hover:border-teal-500/50'
                          : 'border-slate-800 bg-slate-900/40 hover:border-slate-700'
                      }`}
                    >
                      {/* Faixa lateral indicativa de bloqueio */}
                      {veiculo.bloqueado && (
                        <div className="absolute top-0 left-0 bottom-0 w-1.5 bg-rose-500" />
                      )}

                      <div className="flex items-start justify-between gap-2">
                        {/* Placa em Destaque Mercosul/Mono */}
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-black text-sm px-2 py-0.5 rounded-md bg-slate-950 border border-slate-700 text-white tracking-wider">
                            {veiculo.placa}
                          </span>
                          <span
                            className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-md ${
                              veiculo.status === 'Portaria'
                                ? 'bg-amber-950/80 text-amber-300 border border-amber-800/80'
                                : veiculo.status === 'Balança'
                                ? 'bg-cyan-950/80 text-cyan-300 border border-cyan-800/80'
                                : veiculo.status === 'Armazém'
                                ? 'bg-teal-950/80 text-teal-300 border border-teal-800/80'
                                : veiculo.status === 'Qualidade'
                                ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-800/80'
                                : 'bg-indigo-950/80 text-indigo-300 border border-indigo-800/80'
                            }`}
                          >
                            {veiculo.status}
                          </span>
                        </div>

                        {/* Tempo de Espera */}
                        <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                          <Clock size={11} />
                          {veiculo.horaEntrada}
                        </span>
                      </div>

                      {/* Motorista e Transportadora */}
                      <div className="mt-2 text-xs">
                        <h4 className="font-bold text-white truncate">{veiculo.motorista}</h4>
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">
                          {veiculo.transportadora}
                        </p>
                      </div>

                      {/* Rodapé do Card com Operação e Alertas */}
                      <div className="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t border-slate-800/60 text-[10px]">
                        <span className="text-slate-400 truncate">
                          {veiculo.tipoProdutoCarga || veiculo.tipoCafe || veiculo.operacao}
                        </span>

                        {veiculo.bloqueado ? (
                          <span className="font-black text-rose-400 flex items-center gap-1 shrink-0">
                            <AlertTriangle size={11} />
                            Bloqueado
                          </span>
                        ) : veiculo.checklistsConcluidos?.[etapaAtiva] ? (
                          <span className="font-bold text-emerald-400 flex items-center gap-1 shrink-0">
                            <CheckCircle2 size={11} />
                            Checklist OK
                          </span>
                        ) : isNaEtapaAtiva ? (
                          <span className="font-black text-teal-400 flex items-center gap-1 shrink-0">
                            Aguardando Checklist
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

        {/* COLUNA DIREITA: PAINEL DE AÇÃO E CHECKLIST OPERACIONAL (65% -> lg:col-span-7) */}
        <div className="lg:col-span-7 space-y-4">
          {!veiculoSelecionado ? (
            /* Estado Inicial Vazio / Bloqueado */
            <div className="relative rounded-3xl overflow-hidden border border-slate-800 bg-slate-900/70 p-6 sm:p-8 shadow-2xl">
              {/* Empty State Informativo Central */}
              <div className="text-center py-8 sm:py-12 px-4 max-w-lg mx-auto">
                <div className="w-16 h-16 rounded-2xl bg-slate-800/80 border border-slate-700/80 text-amber-400 flex items-center justify-center mx-auto mb-4 shadow-inner">
                  <Lock size={30} className="stroke-[2.5]" />
                </div>

                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800/90 border border-slate-700 text-slate-300 text-[11px] font-black uppercase tracking-wider mb-4">
                  <Lock size={12} className="text-amber-400" />
                  <span>Etapa Bloqueada</span>
                </div>

                <h3 className="text-lg sm:text-xl font-black text-white">
                  Nenhum veículo em conferência
                </h3>

                <p className="text-xs sm:text-sm text-slate-400 mt-2 leading-relaxed">
                  Nenhum veículo em conferência. Clique em <strong className="text-teal-400 font-bold">'+ Nova Entrada no Pátio'</strong> ou selecione um caminhão da fila para iniciar o checklist.
                </p>

                {/* Botão Primário Hero em Destaque */}
                <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setModalEntradaAberto(true)}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-teal-900/40 border border-emerald-400/40 transition-all cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
                  >
                    <Plus size={16} className="stroke-[3]" />
                    <span>+ Nova Entrada no Pátio</span>
                  </button>

                  {filaFiltrada.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setVeiculoSelecionadoId(filaFiltrada[0].id)}
                      className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition cursor-pointer"
                    >
                      <span>Selecionar da Fila ({filaFiltrada[0].placa})</span>
                      <ArrowRight size={14} />
                    </button>
                  )}
                </div>
              </div>

              {/* Seção desativada com opacidade ~40% (Identificação, condições externas e liberação de entrada) */}
              <div className="mt-4 border-t border-slate-800/80 pt-6 pointer-events-none opacity-40 select-none">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800/60 mb-4">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                      Formulário Operacional
                    </span>
                    <h4 className="text-sm font-bold text-slate-400">
                      Identificação, condições externas e liberação de entrada
                    </h4>
                  </div>
                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-slate-800 text-slate-500 border border-slate-700">
                    Aguardando Início
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-4">
                  <div className="h-10 rounded-xl bg-slate-800/40 border border-slate-800" />
                  <div className="h-10 rounded-xl bg-slate-800/40 border border-slate-800" />
                  <div className="h-10 rounded-xl bg-slate-800/40 border border-slate-800" />
                  <div className="h-10 rounded-xl bg-slate-800/40 border border-slate-800" />
                </div>

                <div className="space-y-2.5">
                  <div className="h-12 rounded-2xl bg-slate-800/30 border border-slate-800/60" />
                  <div className="h-12 rounded-2xl bg-slate-800/30 border border-slate-800/60" />
                  <div className="h-12 rounded-2xl bg-slate-800/30 border border-slate-800/60" />
                </div>
              </div>
            </div>
          ) : (
            /* Formulário Operacional Completo */
            <form onSubmit={handleAprovarEAvancar} className="space-y-4">
              {/* Card de Identificação do Veículo Atendido */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 shadow-xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
                  <div className="flex items-center gap-3">
                    <div className="shrink-0 font-mono font-black text-xl px-3 py-1 rounded-xl bg-slate-950 border border-teal-500/60 text-white tracking-wider shadow-inner">
                      {veiculoSelecionado.placa}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-black text-white">{veiculoSelecionado.motorista}</h3>
                        {veiculoSelecionado.bloqueado && (
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-rose-950 text-rose-400 border border-rose-800 animate-pulse">
                            Bloqueado
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400">{veiculoSelecionado.transportadora}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {veiculoSelecionado.bloqueado ? (
                      <button
                        type="button"
                        onClick={handleDesbloquearVeiculo}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 border border-emerald-500/40 text-xs font-bold transition cursor-pointer"
                      >
                        Desbloquear Veículo
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setModalBloqueioAberto(true)}
                        className="px-3 py-1.5 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 text-rose-400 border border-rose-500/40 text-xs font-bold transition cursor-pointer"
                      >
                        Bloquear Entrada
                      </button>
                    )}
                  </div>
                </div>

                {/* Grid Compacto de Metadados do Veículo */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-3 text-xs">
                  <div className="p-2 rounded-xl bg-slate-800/40 border border-slate-800">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Operação</span>
                    <span className="font-bold text-slate-200 truncate block mt-0.5">
                      {veiculoSelecionado.operacao}
                    </span>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-800/40 border border-slate-800">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Produto / Carga</span>
                    <span className="font-bold text-slate-200 truncate block mt-0.5">
                      {veiculoSelecionado.tipoProdutoCarga || veiculoSelecionado.tipoCafe || 'Não informado'}
                    </span>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-800/40 border border-slate-800">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Horário Entrada</span>
                    <span className="font-bold text-slate-200 block mt-0.5">
                      {veiculoSelecionado.horaEntrada}
                    </span>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-800/40 border border-slate-800">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Etapa Atual</span>
                    <span className="font-bold text-teal-400 block mt-0.5">
                      {veiculoSelecionado.status}
                    </span>
                  </div>
                </div>

                {veiculoSelecionado.motivoBloqueio && (
                  <div className="mt-3 p-2.5 rounded-xl bg-rose-950/40 border border-rose-800/60 text-xs font-bold text-rose-300 flex items-center gap-2">
                    <AlertTriangle size={15} className="shrink-0 text-rose-400" />
                    <span>Motivo do Bloqueio: {veiculoSelecionado.motivoBloqueio}</span>
                  </div>
                )}
              </div>

              {/* Card de Preenchimento do Checklist da Fase */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-teal-950 text-teal-300 border border-teal-800/60">
                        Checklist Oficial · {configEtapa.label}
                      </span>
                      <span className="text-xs text-slate-400">
                        {configItensChecklist.subtitulo}
                      </span>
                    </div>
                    <h3 className="text-base font-black text-white mt-1">
                      Identificação, condições externas e liberação de entrada
                    </h3>
                  </div>

                  {/* Campo de Responsável */}
                  <div className="w-full sm:w-64">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Responsável pelo Checklist *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Nome do operador..."
                      value={responsavelChecklist}
                      onChange={e => setResponsavelChecklist(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl bg-slate-800/80 border border-slate-700 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>
                </div>

                {erroChecklist && (
                  <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-300 text-xs font-bold flex items-center gap-2">
                    <AlertTriangle size={15} className="shrink-0" />
                    <span>{erroChecklist}</span>
                  </div>
                )}

                {/* Lista de Perguntas Objetivas com Toggles/Switches Confortáveis */}
                <div className="space-y-3">
                  {configItensChecklist.itens.map((item, idx) => {
                    const resp = respostasChecklist[item.id];
                    const isAprovado = resp?.aprovado === true;
                    const isReprovado = resp?.aprovado === false;

                    return (
                      <div
                        key={item.id}
                        className={`p-3.5 rounded-2xl border transition-all ${
                          isReprovado && item.bloqueante
                            ? 'border-rose-800/80 bg-rose-950/20'
                            : isAprovado
                            ? 'border-slate-800 bg-slate-800/30'
                            : 'border-slate-800 bg-slate-900/50'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className="w-5 h-5 rounded-full bg-slate-800 text-slate-400 text-[11px] font-bold flex items-center justify-center shrink-0">
                                {idx + 1}
                              </span>
                              <h4 className="text-xs sm:text-sm font-bold text-white">
                                {item.texto}
                              </h4>
                              {item.bloqueante && (
                                <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-rose-950 text-rose-300 border border-rose-800 shrink-0">
                                  Bloqueante
                                </span>
                              )}
                            </div>
                            {item.orientacao && (
                              <p className="text-[11px] text-slate-400 mt-1 pl-7">
                                {item.orientacao}
                              </p>
                            )}
                          </div>

                          {/* Seletores Rápidos de Clique */}
                          <div className="shrink-0 pl-7 sm:pl-0">
                            {item.tipoResposta === 'select' && item.opcoes ? (
                              <div className="flex items-center gap-1.5">
                                {item.opcoes.map(opcao => {
                                  const isSelected = resp?.valorTexto === opcao;
                                  const isOpcaoPendente = opcao === 'Pendente';
                                  const isOpcaoNao = opcao === 'Não';

                                  return (
                                    <button
                                      key={opcao}
                                      type="button"
                                      onClick={() => handleSelectOpcao(item, opcao)}
                                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                                        isSelected
                                          ? isOpcaoPendente || (item.bloqueante && isOpcaoNao)
                                            ? 'bg-rose-600 text-white shadow-xs'
                                            : 'bg-teal-600 text-white shadow-xs'
                                          : 'border border-slate-700 text-slate-300 hover:bg-slate-800'
                                      }`}
                                    >
                                      {opcao}
                                    </button>
                                  );
                                })}
                              </div>
                            ) : (
                              /* Toggles / Switches Confortáveis: Conforme vs Não Conforme */
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleToggleBoolean(item, true)}
                                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                                    isAprovado
                                      ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/30'
                                      : 'border border-slate-700 hover:border-emerald-500/50 text-slate-300 hover:bg-slate-800'
                                  }`}
                                >
                                  <CheckCircle2 size={14} />
                                  <span>Conforme (Sim)</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleToggleBoolean(item, false)}
                                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                                    isReprovado
                                      ? 'bg-rose-600 text-white shadow-md shadow-rose-900/30'
                                      : 'border border-slate-700 hover:border-rose-500/50 text-slate-300 hover:bg-slate-800'
                                  }`}
                                >
                                  <XCircle size={14} />
                                  <span>Não Conforme (Não)</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Observações Operacionais */}
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Observações Operacionais
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Informações adicionais da conferência, anomalias ou observações de trânsito..."
                    value={observacoesChecklist}
                    onChange={e => setObservacoesChecklist(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800/80 border border-slate-700 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-teal-500"
                  />
                </div>

                {/* Barra de Ações de Conclusão ao Fundo (Sequencial) */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-3 border-t border-slate-800">
                  {temBloqueanteReprovado || temItemNaoConforme ? (
                    <button
                      type="button"
                      onClick={() => {
                        setMotivoBloqueioInput(
                          'Não conformidade identificada no checklist de entrada: item reprovado.'
                        );
                        setModalBloqueioAberto(true);
                      }}
                      className="w-full px-6 py-3 rounded-xl bg-gradient-to-r from-rose-700 to-red-600 hover:from-rose-600 hover:to-red-500 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-rose-950/50 border border-rose-400/40 transition cursor-pointer flex items-center justify-center gap-2"
                    >
                      <AlertTriangle size={16} className="shrink-0" />
                      <span>Bloquear Entrada / Enviar para Pátio Externo</span>
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setModalBloqueioAberto(true)}
                        className="px-4 py-2.5 rounded-xl border border-rose-800/80 hover:bg-rose-950/40 text-rose-400 font-bold text-xs uppercase tracking-wider transition cursor-pointer flex items-center justify-center gap-2"
                      >
                        <AlertTriangle size={15} />
                        <span>Bloquear Entrada</span>
                      </button>

                      <button
                        type="submit"
                        className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-emerald-900/40 border border-emerald-400/40 transition cursor-pointer flex items-center justify-center gap-2"
                      >
                        <CheckCircle2 size={16} className="stroke-[2.5]" />
                        <span>
                          {etapaAtiva === 'portaria'
                            ? 'Liberar Entrada e Encaminhar para Balança'
                            : `Aprovar e Avançar para ${configEtapa.proximaEtapaLabel}`}
                        </span>
                        <ArrowRight size={15} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Modal: Nova Entrada no Pátio Integrada */}
      {modalEntradaAberto && (
        <CadastrarEntradaModal
          isOpen={modalEntradaAberto}
          onClose={() => setModalEntradaAberto(false)}
          motoristasHistorico={motoristasHistorico}
          onConfirmar={(novoVeiculo, motoristaInfo) => {
            onAdicionarVeiculo(novoVeiculo, motoristaInfo);
            if (onRegistrarMotorista && motoristaInfo) {
              onRegistrarMotorista(motoristaInfo);
            }
            setVeiculoSelecionadoId(novoVeiculo.id);
            setModalEntradaAberto(false);
          }}
        />
      )}

      {/* Modal: Bloquear Veículo / Registrar Ocorrência */}
      {modalBloqueioAberto && veiculoSelecionado && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2 text-rose-400">
                <AlertTriangle size={20} />
                <h3 className="text-base font-black text-white">Bloquear Veículo</h3>
              </div>
              <button
                type="button"
                onClick={() => setModalBloqueioAberto(false)}
                className="text-slate-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-slate-300">
              Informe o motivo operacional para bloquear o veículo <strong className="font-mono text-white">{veiculoSelecionado.placa}</strong>. O veículo não poderá avançar para as próximas etapas até que a pendência seja sanada.
            </p>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Motivo do Bloqueio *
              </label>
              <textarea
                rows={3}
                required
                placeholder="Ex: Documentação fiscal divergente, vazamento de combustível na carroceria..."
                value={motivoBloqueioInput}
                onChange={e => setMotivoBloqueioInput(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-rose-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalBloqueioAberto(false)}
                className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 text-xs font-bold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmarBloqueio}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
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
