import React, { useState, useMemo, useEffect } from 'react';
import {
  Truck,
  Plus,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Check,
  Lock,
  Unlock,
  Camera,
  Search,
  Filter,
  ArrowRight,
  User,
  Phone,
  FileText,
  X,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  Maximize2,
  RefreshCw,
  Sparkles,
  ClipboardCheck
} from 'lucide-react';
import { VeiculoPatio, TipoOperacaoPatio, StatusEtapaPatio, ForracaoStatus, FotoEvidencia, CadastroMotoristaHistorico, isOperacaoContainer } from '../types';
import { RelatorioAtendimentoModal } from '../components/RelatorioAtendimentoModal';

interface PatioGestaoTabProps {
  veiculos: VeiculoPatio[];
  motoristasHistorico: CadastroMotoristaHistorico[];
  onAdicionarVeiculo: (veiculo: VeiculoPatio) => void;
  onAtualizarVeiculo: (veiculo: VeiculoPatio) => void;
  onRemoverVeiculo: (id: string) => void;
  onRegistrarMotorista: (motorista: CadastroMotoristaHistorico) => void;
  onNavegarParaChecklist?: (veiculo: VeiculoPatio, etapa: string) => void;
}

const ETAPAS_ORDEM: StatusEtapaPatio[] = [
  'Portaria',
  'Balança',
  'Armazém',
  'Qualidade',
  'Liberação',
  'Finalizado'
];

export type FiltroEtapaPill = 'todos' | 'portaria' | 'logistica' | 'qualidade' | 'armazem' | 'balanca' | 'finalizados';

export const PatioGestaoTab: React.FC<PatioGestaoTabProps> = ({
  veiculos,
  motoristasHistorico,
  onAdicionarVeiculo,
  onAtualizarVeiculo,
  onRemoverVeiculo,
  onRegistrarMotorista,
  onNavegarParaChecklist
}) => {
  const [busca, setBusca] = useState('');
  const [filtroOperacao, setFiltroOperacao] = useState<string>('todos');
  const [filtroStatus, setFiltroStatus] = useState<string>('ativos');
  const [filtroPill, setFiltroPill] = useState<FiltroEtapaPill>('todos');
  const [modalNovoAberto, setModalNovoAberto] = useState(false);
  const [passoCadastro, setPassoCadastro] = useState<1 | 2>(1);
  const [fotoModal, setFotoModal] = useState<FotoEvidencia | null>(null);
  const [modalFotoVeiculoId, setModalFotoVeiculoId] = useState<string | null>(null);
  const [veiculoRelatorioModal, setVeiculoRelatorioModal] = useState<VeiculoPatio | null>(null);
  const [novaFotoDescricao, setNovaFotoDescricao] = useState('');
  const [novaFotoUrl, setNovaFotoUrl] = useState('');
  const [novaFotoTipo, setNovaFotoTipo] = useState<FotoEvidencia['tipo']>('frente');

  // Form State para Novo Veículo
  const [formPlaca, setFormPlaca] = useState('');
  const [formCavalo, setFormCavalo] = useState('');
  const [formCarreta, setFormCarreta] = useState('');
  const [formMotorista, setFormMotorista] = useState('');
  const [formCpf, setFormCpf] = useState('');
  const [formWhatsapp, setFormWhatsapp] = useState('');
  const [formTransportadora, setFormTransportadora] = useState('');
  const [formOrigem, setFormOrigem] = useState('');
  const [formDestino, setFormDestino] = useState('');
  const [formOperacao, setFormOperacao] = useState<TipoOperacaoPatio>('Recebimento Próprio');
  const [formTipoCafe, setFormTipoCafe] = useState('Café Arábica Natural');
  const [formForracao, setFormForracao] = useState<ForracaoStatus>('Sim');
  const [formEmbarcador, setFormEmbarcador] = useState(false);
  const [formDoca, setFormDoca] = useState('Doca 01');
  const [formObservacoes, setFormObservacoes] = useState('');
  const [autoCompleteAtivo, setAutoCompleteAtivo] = useState(false);

  // Histórico consolidado para busca e auto-preenchimento
  const baseHistorico = useMemo(() => {
    const mapa = new Map<string, CadastroMotoristaHistorico>();

    // 1. Veículos já registrados no pátio
    veiculos.forEach(v => {
      if (v.placa && v.motorista) {
        mapa.set(v.placa.toUpperCase(), {
          placa: v.placa.toUpperCase(),
          motorista: v.motorista,
          cpf: v.cpf,
          whatsapp: v.whatsapp,
          transportadora: v.transportadora,
          cavalo: v.cavalo,
          carreta: v.carreta,
          ultimaVisita: v.dataEntrada
        });
      }
    });

    // 2. Motoristas salvos no histórico
    motoristasHistorico.forEach(m => {
      if (m.placa && m.motorista) {
        const existente = mapa.get(m.placa.toUpperCase()) || {};
        mapa.set(m.placa.toUpperCase(), {
          ...existente,
          ...m,
          placa: m.placa.toUpperCase()
        });
      }
    });

    return Array.from(mapa.values());
  }, [veiculos, motoristasHistorico]);

  const aplicarDadosMotorista = (item: CadastroMotoristaHistorico) => {
    setFormPlaca(item.placa.toUpperCase());
    setFormMotorista(item.motorista);
    if (item.cpf) setFormCpf(item.cpf);
    if (item.whatsapp) setFormWhatsapp(item.whatsapp);
    if (item.transportadora) setFormTransportadora(item.transportadora);
    if (item.cavalo) setFormCavalo(item.cavalo);
    if (item.carreta) setFormCarreta(item.carreta);
    setAutoCompleteAtivo(true);
  };

  // Auto-complete ao digitar a placa
  const handlePlacaChange = (val: string) => {
    const limpa = val.toUpperCase().replace(/[^A-Z0-9]/g, '');
    setFormPlaca(limpa);

    if (limpa.length >= 3) {
      const exato = baseHistorico.find(m => m.placa.toUpperCase() === limpa);
      if (exato) {
        aplicarDadosMotorista(exato);
        return;
      }
    }
    setAutoCompleteAtivo(false);
  };

  const handleMotoristaChange = (val: string) => {
    setFormMotorista(val);
    if (val.trim().length >= 3) {
      const exato = baseHistorico.find(m => m.motorista.toLowerCase() === val.trim().toLowerCase());
      if (exato) {
        aplicarDadosMotorista(exato);
        return;
      }
    }
  };

  const sugestoesPlaca = useMemo(() => {
    if (!formPlaca || formPlaca.length < 2 || autoCompleteAtivo) return [];
    const termo = formPlaca.toUpperCase();
    return baseHistorico.filter(m => m.placa.toUpperCase().includes(termo)).slice(0, 4);
  }, [formPlaca, baseHistorico, autoCompleteAtivo]);

  const sugestoesMotorista = useMemo(() => {
    if (!formMotorista || formMotorista.length < 2 || autoCompleteAtivo) return [];
    const termo = formMotorista.toLowerCase();
    return baseHistorico.filter(m => m.motorista.toLowerCase().includes(termo)).slice(0, 4);
  }, [formMotorista, baseHistorico, autoCompleteAtivo]);

  const handleSalvarNovo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formPlaca.trim() || !formMotorista.trim()) return;

    const agora = new Date();
    const horaAtual = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const dataAtual = agora.toISOString().slice(0, 10);
    const isContainer = isOperacaoContainer(formOperacao);

    const novo: VeiculoPatio = {
      id: `patio_${Date.now()}`,
      placa: formPlaca.trim().toUpperCase(),
      cavalo: formCavalo.trim() || undefined,
      carreta: formCarreta.trim() || undefined,
      motorista: formMotorista.trim(),
      cpf: formCpf.trim() || undefined,
      whatsapp: formWhatsapp.trim() || undefined,
      transportadora: formTransportadora.trim(),
      origem: formOrigem.trim() || undefined,
      destino: formDestino.trim() || undefined,
      operacao: formOperacao,
      tipoCafe: isContainer ? undefined : (formTipoCafe.trim() || undefined),
      forracao: isContainer ? 'Sim' : formForracao,
      embarcadorExigeValidacao: isContainer ? false : formEmbarcador,
      embarcadorAprovado: isContainer ? undefined : (formEmbarcador ? false : undefined),
      doca: isContainer ? undefined : (formDoca || undefined),
      status: isContainer ? 'Armazém' : 'Portaria',
      bloqueado: isContainer ? false : (formForracao === 'Pendente' || formEmbarcador),
      motivoBloqueio: isContainer
        ? undefined
        : formForracao === 'Pendente'
        ? 'Forração pendente de verificação'
        : formEmbarcador
        ? 'Aguardando validação do Embarcador'
        : undefined,
      dataEntrada: dataAtual,
      horaEntrada: horaAtual,
      fotos: [],
      checklistsConcluidos: isContainer ? { portaria: true } : {},
      observacoes: formObservacoes.trim() || undefined,
      criadoEm: agora.toISOString(),
      auditoriaHistorico: isContainer
        ? [
            {
              etapa: 'Armazém',
              responsavel: formMotorista.trim() || 'Portaria',
              dataHora: `${dataAtual} ${horaAtual}`,
              transicao: 'Entrada registrada pela Portaria sem exigência de fotos. Processo direcionado automaticamente para o Armazém.',
              observacao: formObservacoes.trim() || undefined
            }
          ]
        : undefined
    };

    onAdicionarVeiculo(novo);

    // Salva motorista no histórico para reuso futuro
    onRegistrarMotorista({
      placa: formPlaca.trim().toUpperCase(),
      motorista: formMotorista.trim(),
      cpf: formCpf.trim() || undefined,
      whatsapp: formWhatsapp.trim() || undefined,
      transportadora: formTransportadora.trim() || undefined,
      cavalo: formCavalo.trim() || undefined,
      carreta: formCarreta.trim() || undefined,
      ultimaVisita: dataAtual
    });

    // Limpa formulário
    setFormPlaca('');
    setFormCavalo('');
    setFormCarreta('');
    setFormMotorista('');
    setFormCpf('');
    setFormWhatsapp('');
    setFormTransportadora('');
    setFormOrigem('');
    setFormDestino('');
    setFormObservacoes('');
    setAutoCompleteAtivo(false);
    setModalNovoAberto(false);

    // Redireciona automaticamente para Armazém se contêiner, ou Portaria para demais
    if (onNavegarParaChecklist) {
      onNavegarParaChecklist(novo, isContainer ? 'armazem' : 'portaria');
    }
  };

  // Avançar Etapa com validação estrita de conclusão de pré-requisitos da etapa atual
  const handleAvancarEtapa = (veiculo: VeiculoPatio) => {
    // 1. Bloqueio operacional impeditivo
    if (veiculo.bloqueado) {
      alert(`⚠️ Avanço Bloqueado!\n\nMotivo: ${veiculo.motivoBloqueio || 'Pendência operacional não resolvida'}.\n\nRegularize a ocorrência antes de encaminhar o veículo para a próxima etapa.`);
      return;
    }

    // 2. Validação da etapa atual: só avançar se a etapa atual tiver checklist/processo concluído
    if (veiculo.status === 'Portaria' && !veiculo.checklistsConcluidos?.portaria) {
      const abrir = window.confirm(
        `⚠️ Checklist da Portaria Pendente!\n\n` +
        `O veículo ${veiculo.placa} precisa ter o Checklist da Portaria concluído antes de ser encaminhado para a Balança.\n\n` +
        `Deseja abrir o Checklist da Portaria agora para preencher e liberar o veículo?`
      );
      if (abrir && onNavegarParaChecklist) {
        onNavegarParaChecklist(veiculo, 'portaria');
      }
      return;
    }

    if (veiculo.status === 'Balança' && !veiculo.checklistsConcluidos?.balanca) {
      const abrir = window.confirm(
        `⚠️ Checklist da Balança Pendente!\n\n` +
        `O veículo ${veiculo.placa} ainda não teve o Checklist/Pesagem da Balança concluído.\n\n` +
        `Deseja abrir o Checklist da Balança agora para registrar a pesagem?`
      );
      if (abrir && onNavegarParaChecklist) {
        onNavegarParaChecklist(veiculo, 'balanca');
      }
      return;
    }

    if (veiculo.status === 'Qualidade' && !veiculo.checklistsConcluidos?.qualidade) {
      const abrir = window.confirm(
        `⚠️ Checklist da Qualidade Pendente!\n\n` +
        `O laudo e validação da Qualidade do veículo ${veiculo.placa} ainda não foram concluídos.\n\n` +
        `Deseja abrir o Checklist da Qualidade agora?`
      );
      if (abrir && onNavegarParaChecklist) {
        onNavegarParaChecklist(veiculo, 'qualidade');
      }
      return;
    }

    if (veiculo.status === 'Armazém' && !veiculo.checklistsConcluidos?.armazem) {
      const abrir = window.confirm(
        `⚠️ Checklist do Armazém Pendente!\n\n` +
        `O checklist de conferência/descarga do Armazém do veículo ${veiculo.placa} ainda não foi concluído.\n\n` +
        `Deseja abrir o Checklist do Armazém agora?`
      );
      if (abrir && onNavegarParaChecklist) {
        onNavegarParaChecklist(veiculo, 'armazem');
      }
      return;
    }

    let proxima: StatusEtapaPatio;
    if (veiculo.status === 'Portaria' && isOperacaoContainer(veiculo.operacao)) {
      proxima = 'Armazém';
    } else {
      const idx = ETAPAS_ORDEM.indexOf(veiculo.status);
      if (idx < ETAPAS_ORDEM.length - 1) {
        proxima = ETAPAS_ORDEM[idx + 1];
      } else {
        return;
      }
    }

    const agora = new Date();
    const horaAtual = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const dataAtual = agora.toISOString().slice(0, 10);

      const atualizado: VeiculoPatio = {
        ...veiculo,
        status: proxima,
        dataSaida: proxima === 'Finalizado' ? (veiculo.dataSaida || dataAtual) : veiculo.dataSaida,
        horaSaida: proxima === 'Finalizado' ? (veiculo.horaSaida || horaAtual) : veiculo.horaSaida,
        auditoriaHistorico: [
          ...(veiculo.auditoriaHistorico || []),
          {
            etapa: proxima,
            responsavel: 'Operador de Pátio',
            dataHora: `${dataAtual} ${horaAtual}`,
            transicao: `Avanço manual de etapa: ${veiculo.status} ➔ ${proxima}`
          }
        ]
      };
      onAtualizarVeiculo(atualizado);
  };

  // Alternar Bloqueio
  const handleToggleBloqueio = (veiculo: VeiculoPatio) => {
    if (veiculo.bloqueado) {
      onAtualizarVeiculo({
        ...veiculo,
        bloqueado: false,
        motivoBloqueio: undefined
      });
    } else {
      const motivo = window.prompt('Informe o motivo do bloqueio operacional deste veículo:', 'Divergência de documentos ou pendência de forração');
      if (motivo) {
        onAtualizarVeiculo({
          ...veiculo,
          bloqueado: true,
          motivoBloqueio: motivo
        });
      }
    }
  };

  // Adicionar Foto
  const handleAdicionarFoto = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalFotoVeiculoId || !novaFotoUrl.trim()) return;

    const veiculo = veiculos.find(v => v.id === modalFotoVeiculoId);
    if (!veiculo) return;

    const novaFoto: FotoEvidencia = {
      id: `foto_${Date.now()}`,
      tipo: novaFotoTipo,
      url: novaFotoUrl.trim(),
      descricao: novaFotoDescricao.trim() || `Evidência - ${novaFotoTipo}`,
      data: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    };

    onAtualizarVeiculo({
      ...veiculo,
      fotos: [...veiculo.fotos, novaFoto]
    });

    setModalFotoVeiculoId(null);
    setNovaFotoUrl('');
    setNovaFotoDescricao('');
  };

  // Estatísticas calculadas
  const stats = useMemo(() => {
    const total = veiculos.length;
    const ativos = veiculos.filter(v => v.status !== 'Finalizado').length;
    const bloqueados = veiculos.filter(v => v.bloqueado && v.status !== 'Finalizado').length;
    const naPortaria = veiculos.filter(v => v.status === 'Portaria').length;
    const emOperacao = veiculos.filter(v => v.status === 'Armazém' || v.status === 'Balança').length;
    const liberados = veiculos.filter(v => v.status === 'Liberação').length;
    const finalizados = veiculos.filter(v => v.status === 'Finalizado').length;

    return { total, ativos, bloqueados, naPortaria, emOperacao, liberados, finalizados };
  }, [veiculos]);

  // Contagens por etapa para a barra de filtros
  const contagensEtapas = useMemo(() => {
    const portaria = veiculos.filter(v => v.status === 'Portaria').length;
    const logistica = veiculos.filter(v => v.status === 'Liberação').length;
    const qualidade = veiculos.filter(v => v.status === 'Qualidade').length;
    const armazem = veiculos.filter(v => v.status === 'Armazém').length;
    const balanca = veiculos.filter(v => v.status === 'Balança').length;
    const finalizados = veiculos.filter(v => v.status === 'Finalizado').length;

    return { portaria, logistica, qualidade, armazem, balanca, finalizados };
  }, [veiculos]);

  // Filtragem da lista
  const veiculosFiltrados = useMemo(() => {
    const filtrados = veiculos.filter(v => {
      // Filtro pelas abas/pills de etapa
      if (filtroPill === 'todos') {
        if (filtroStatus === 'ativos' && v.status === 'Finalizado') return false;
        if (filtroStatus === 'finalizados' && v.status !== 'Finalizado') return false;
      } else if (filtroPill === 'portaria') {
        if (v.status !== 'Portaria') return false;
      } else if (filtroPill === 'logistica') {
        if (v.status !== 'Liberação') return false;
      } else if (filtroPill === 'qualidade') {
        if (v.status !== 'Qualidade') return false;
      } else if (filtroPill === 'armazem') {
        if (v.status !== 'Armazém') return false;
      } else if (filtroPill === 'balanca') {
        if (v.status !== 'Balança') return false;
      } else if (filtroPill === 'finalizados') {
        if (v.status !== 'Finalizado') return false;
      }

      // Filtro de bloqueados (se selecionado via dropdown)
      if (filtroStatus === 'bloqueados' && (!v.bloqueado || v.status === 'Finalizado')) return false;

      // Filtro de operação
      if (filtroOperacao !== 'todos') {
        if (isOperacaoContainer(filtroOperacao)) {
          if (!isOperacaoContainer(v.operacao)) return false;
        } else if (v.operacao !== filtroOperacao) {
          return false;
        }
      }

      // Filtro de busca textual
      if (busca.trim()) {
        const termo = busca.toLowerCase();
        const match =
          v.placa.toLowerCase().includes(termo) ||
          v.motorista.toLowerCase().includes(termo) ||
          v.transportadora.toLowerCase().includes(termo) ||
          (v.doca && v.doca.toLowerCase().includes(termo)) ||
          (v.origem && v.origem.toLowerCase().includes(termo)) ||
          (v.destino && v.destino.toLowerCase().includes(termo));
        if (!match) return false;
      }

      return true;
    });

    // Ordenação: Nova entrada sempre no topo (o mais recente primeiro)
    return filtrados.sort((a, b) => {
      const getTs = (v: VeiculoPatio) => {
        if (v.criadoEm) {
          const t = new Date(v.criadoEm).getTime();
          if (!isNaN(t)) return t;
        }
        if (v.dataEntrada) {
          const t = new Date(`${v.dataEntrada}T${v.horaEntrada || '00:00'}`).getTime();
          if (!isNaN(t)) return t;
        }
        return 0;
      };
      return getTs(b) - getTs(a);
    });
  }, [veiculos, filtroPill, filtroStatus, filtroOperacao, busca]);

  // Paginação Padronizada (12 itens por página)
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 12;

  useEffect(() => {
    setCurrentPage(1);
  }, [busca, filtroOperacao, filtroStatus, filtroPill]);

  const totalPages = Math.ceil(veiculosFiltrados.length / pageSize) || 1;
  const safePage = Math.min(Math.max(1, currentPage), totalPages);

  const paginatedVeiculos = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return veiculosFiltrados.slice(start, start + pageSize);
  }, [veiculosFiltrados, safePage]);

  const startIndex = veiculosFiltrados.length > 0 ? (safePage - 1) * pageSize + 1 : 0;
  const endIndex = Math.min(safePage * pageSize, veiculosFiltrados.length);

  return (
    <div className="w-full min-w-0 space-y-6">
      {/* Top Banner Operacional & Métricas */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        <button
          type="button"
          onClick={() => {
            setFiltroPill('todos');
            setFiltroStatus('ativos');
          }}
          className={`bg-white dark:bg-slate-900 border text-left rounded-2xl p-4 shadow-xs transition-all cursor-pointer ${
            filtroPill === 'todos' && filtroStatus === 'ativos'
              ? 'border-teal-500 ring-2 ring-teal-500/20'
              : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Total no Pátio</span>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-3xl font-black text-slate-900 dark:text-white">{stats.ativos}</span>
            <Truck className="text-teal-600 dark:text-teal-400" size={22} />
          </div>
          <span className="text-xs text-slate-400 mt-1 block">Veículos em trânsito</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setFiltroPill('portaria');
            setFiltroStatus('ativos');
          }}
          className={`bg-white dark:bg-slate-900 border text-left rounded-2xl p-4 shadow-xs transition-all cursor-pointer ${
            filtroPill === 'portaria'
              ? 'border-amber-500 ring-2 ring-amber-500/20'
              : 'border-slate-200 dark:border-slate-800 hover:border-amber-300 dark:hover:border-amber-900/60'
          }`}
        >
          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">Na Portaria</span>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-3xl font-black text-amber-600 dark:text-amber-400">{stats.naPortaria}</span>
            <Clock className="text-amber-500" size={22} />
          </div>
          <span className="text-xs text-slate-400 mt-1 block">Aguardando checklist</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setFiltroPill('armazem');
            setFiltroStatus('ativos');
          }}
          className={`bg-white dark:bg-slate-900 border text-left rounded-2xl p-4 shadow-xs transition-all cursor-pointer ${
            filtroPill === 'armazem' || filtroPill === 'balanca'
              ? 'border-sky-500 ring-2 ring-sky-500/20'
              : 'border-slate-200 dark:border-slate-800 hover:border-sky-300 dark:hover:border-sky-900/60'
          }`}
        >
          <span className="text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">Em Operação</span>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-3xl font-black text-sky-600 dark:text-sky-400">{stats.emOperacao}</span>
            <RefreshCw className="text-sky-500" size={22} />
          </div>
          <span className="text-xs text-slate-400 mt-1 block">Docas & Balança</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setFiltroPill('logistica');
            setFiltroStatus('ativos');
          }}
          className={`bg-white dark:bg-slate-900 border text-left rounded-2xl p-4 shadow-xs transition-all cursor-pointer ${
            filtroPill === 'logistica'
              ? 'border-emerald-500 ring-2 ring-emerald-500/20'
              : 'border-slate-200 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-900/60'
          }`}
        >
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Prontos / Liberação</span>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-3xl font-black text-emerald-600 dark:text-emerald-400">{stats.liberados}</span>
            <CheckCircle2 className="text-emerald-500" size={22} />
          </div>
          <span className="text-xs text-slate-400 mt-1 block">Aguardando saída</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setFiltroStatus('bloqueados');
          }}
          className={`border text-left rounded-2xl p-4 shadow-xs transition-all cursor-pointer ${
            filtroStatus === 'bloqueados'
              ? 'border-rose-500 ring-2 ring-rose-500/20 bg-rose-50/40 dark:bg-rose-950/30'
              : stats.bloqueados > 0
              ? 'border-rose-300 dark:border-rose-900/60 bg-rose-50/30 dark:bg-slate-900 hover:border-rose-400'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300'
          }`}
        >
          <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">Bloqueados</span>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-3xl font-black text-rose-600 dark:text-rose-400">{stats.bloqueados}</span>
            <ShieldAlert className="text-rose-500" size={22} />
          </div>
          <span className="text-xs text-rose-500/80 mt-1 block">Com travas operacionais</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setFiltroPill('finalizados');
            setFiltroStatus('finalizados');
          }}
          className={`bg-white dark:bg-slate-900 border text-left rounded-2xl p-4 shadow-xs transition-all cursor-pointer ${
            filtroPill === 'finalizados' || filtroStatus === 'finalizados'
              ? 'border-slate-600 dark:border-slate-400 ring-2 ring-slate-400/20'
              : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Finalizados</span>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-3xl font-black text-slate-700 dark:text-slate-300">{stats.finalizados}</span>
            <CheckCircle2 className="text-slate-400" size={22} />
          </div>
          <span className="text-xs text-slate-400 mt-1 block">Cargas concluídas</span>
        </button>
      </div>

      {/* Barra de Filtros e Ações (Mobile-First Responsiva) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:p-4 shadow-xs flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="flex flex-col sm:flex-row flex-1 items-stretch sm:items-center gap-2.5 sm:gap-3 w-full">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              type="text"
              placeholder="Buscar por placa, motorista, transportadora ou doca..."
              value={busca}
              onChange={e => setBusca(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full sm:w-auto shrink-0">
            <select
              value={filtroOperacao}
              onChange={e => setFiltroOperacao(e.target.value)}
              className="py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="todos">Todas as Operações</option>
              <option value="Recebimento Próprio">Recebimento Próprio</option>
              <option value="Recebimento Terceiros">Recebimento Terceiros</option>
              <option value="Expedição Mercado Interno">Expedição Mercado Interno</option>
              <option value="Expedição Contêiner">Expedição Contêiner</option>
            </select>

            <select
              value={filtroStatus}
              onChange={e => {
                const val = e.target.value;
                setFiltroStatus(val);
                if (val === 'ativos') setFiltroPill('todos');
                if (val === 'finalizados') setFiltroPill('finalizados');
              }}
              className="py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="ativos">Apenas Ativos no Pátio</option>
              <option value="bloqueados">Somente Bloqueados</option>
              <option value="finalizados">Somente Finalizados</option>
              <option value="todos">Todos os Registros</option>
            </select>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setPassoCadastro(1);
            setModalNovoAberto(true);
          }}
          className="w-full lg:w-auto min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm shadow-lg shadow-teal-500/25 ring-2 ring-teal-400/60 animate-pulse hover:animate-none transition-all shrink-0 cursor-pointer"
        >
          <Plus size={18} />
          Nova Entrada no Pátio
        </button>
      </div>

      {/* Barra de Abas / Filtros por Etapa (Padrão Homologado CapriFlow) */}
      <div className="bg-slate-900/60 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl p-2.5 shadow-xs flex items-center gap-2 overflow-x-auto scrollbar-thin">
        <button
          type="button"
          onClick={() => {
            setFiltroPill('todos');
            if (filtroStatus === 'finalizados' || filtroStatus === 'bloqueados') setFiltroStatus('ativos');
          }}
          className={`px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer shrink-0 ${
            filtroPill === 'todos' && filtroStatus !== 'bloqueados'
              ? 'bg-[#4a2434] text-white border border-[#753b52] shadow-xs'
              : 'bg-slate-100 dark:bg-[#151720]/80 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800/90 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          Pátio inteiro
        </button>

        {[
          { id: 'portaria' as const, label: 'Portaria', count: contagensEtapas.portaria },
          { id: 'logistica' as const, label: 'Logística', count: contagensEtapas.logistica },
          { id: 'qualidade' as const, label: 'Qualidade', count: contagensEtapas.qualidade },
          { id: 'armazem' as const, label: 'Armazém', count: contagensEtapas.armazem },
          { id: 'balanca' as const, label: 'Balança', count: contagensEtapas.balanca }
        ].map(item => {
          const isAtivo = filtroPill === item.id && filtroStatus !== 'bloqueados';
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setFiltroPill(item.id);
                if (filtroStatus === 'finalizados' || filtroStatus === 'bloqueados') setFiltroStatus('ativos');
              }}
              className={`px-3.5 py-2 rounded-xl text-sm font-semibold transition-all inline-flex items-center gap-2 cursor-pointer shrink-0 ${
                isAtivo
                  ? 'bg-[#4a2434] text-white border border-[#753b52] shadow-xs'
                  : 'bg-slate-100 dark:bg-[#151720]/80 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-800/90 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <span>{item.label}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                  isAtivo
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-200 dark:bg-[#282b3a] text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700/80'
                }`}
              >
                {item.count}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => {
            setFiltroPill('finalizados');
            setFiltroStatus('finalizados');
          }}
          className={`px-3.5 py-2 rounded-xl text-sm font-semibold transition-all inline-flex items-center gap-2 cursor-pointer shrink-0 ${
            filtroPill === 'finalizados'
              ? 'border-2 border-emerald-500 bg-emerald-700/40 text-emerald-100 font-bold shadow-xs shadow-emerald-500/20'
              : 'border border-emerald-500/60 bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-950/40'
          }`}
        >
          <span className="font-bold">✓ Finalizados</span>
          <span
            className={`px-2 py-0.5 rounded-full text-xs font-bold ${
              filtroPill === 'finalizados'
                ? 'bg-emerald-500/30 text-emerald-100'
                : 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40'
            }`}
          >
            {contagensEtapas.finalizados}
          </span>
        </button>
      </div>

      {/* Fila Operacional ao Vivo */}
      <div className="space-y-4">
        {veiculosFiltrados.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center">
            <Truck className="mx-auto text-slate-300 dark:text-slate-700 mb-3" size={48} />
            <h3 className="text-base font-bold text-slate-700 dark:text-slate-300">Nenhum veículo encontrado com os filtros selecionados</h3>
            <p className="text-xs text-slate-400 mt-1">Cadastre uma nova entrada ou ajuste a busca acima.</p>
          </div>
        ) : (
          paginatedVeiculos.map((veiculo, index) => {
            const etapaAtualIdx = ETAPAS_ORDEM.indexOf(veiculo.status);

            // Card Homologado Especial para Veículos Finalizados (Estilo CapriFlow)
            if (veiculo.status === 'Finalizado') {
              return (
                <div
                  key={veiculo.id}
                  className="w-full min-w-0 bg-[#12141c] dark:bg-[#0f1118] border border-slate-800 rounded-xl p-4 sm:p-5 shadow-xs transition-all relative overflow-hidden"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    {/* Bloco Esquerda: Ícone Check + Placa + Motorista + Status Concluído */}
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center text-white shrink-0 shadow-xs mt-0.5">
                        <Check size={18} strokeWidth={3} />
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="text-xl font-black text-emerald-300 font-mono tracking-wider">
                            {veiculo.placa}
                          </span>
                          <span className="text-sm font-semibold text-slate-200 truncate">
                            {veiculo.motorista}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
                          <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block shrink-0" />
                          <span>
                            Concluído · {veiculo.dataSaida ? `${new Date(`${veiculo.dataSaida}T12:00:00`).toLocaleDateString('pt-BR')} às ${veiculo.horaSaida ? veiculo.horaSaida.slice(0, 5) : '17:00'}` : '11/09/2026 às 17:00'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Bloco Direita: Tag de Operação + Botão Relatório e Fotos */}
                    <div className="flex flex-wrap sm:flex-col items-start sm:items-end justify-between sm:justify-center gap-2.5 shrink-0">
                      <span className="px-3 py-1 rounded-lg text-xs font-bold bg-[#3d2e16] text-[#e0a84d] border border-[#6b4e20]/60">
                        {veiculo.operacao}
                      </span>

                      <button
                        type="button"
                        onClick={() => setVeiculoRelatorioModal(veiculo)}
                        className="px-4 py-2 rounded-xl bg-[#d32752] hover:bg-[#b81f45] active:scale-95 text-white font-bold text-xs flex items-center gap-2 shadow-xs transition cursor-pointer"
                      >
                        <FileText size={16} />
                        Relatório e Fotos
                      </button>
                    </div>
                  </div>

                  {/* Linhas Segmentadas Inferiores em Rosa (100% Concluído) */}
                  <div className="flex items-center gap-2 w-full pt-4 mt-2">
                    {[0, 1, 2, 3, 4, 5, 6].map(i => (
                      <div key={i} className="h-1 flex-1 rounded-full bg-rose-400/80" />
                    ))}
                  </div>
                </div>
              );
            }

            return (
              <div
                key={veiculo.id}
                className={`w-full min-w-0 bg-white dark:bg-slate-900 border rounded-2xl p-5 shadow-xs transition-all relative overflow-hidden ${
                  veiculo.bloqueado
                    ? 'border-rose-300 dark:border-rose-900/70 ring-1 ring-rose-500/20'
                    : 'border-slate-200 dark:border-slate-800 hover:border-teal-400 dark:hover:border-teal-600'
                }`}
              >
                {/* Faixa lateral indicativa de bloqueio */}
                {veiculo.bloqueado && (
                  <div className="absolute top-0 left-0 bottom-0 w-2 bg-rose-500" />
                )}

                <div className="flex w-full min-w-0 flex-col lg:flex-row lg:items-center justify-between gap-4">
                  {/* Bloco 1: Placa Mercosul + Motorista + Operação */}
                  <div className="flex min-w-0 flex-1 items-start gap-4">
                    {/* Placa Estilo Mercosul Oficial */}
                    <div
                      onClick={() => onNavegarParaChecklist && onNavegarParaChecklist(veiculo, veiculo.status)}
                      className="shrink-0 w-32 border-2 border-slate-800 dark:border-slate-200 rounded-lg overflow-hidden bg-white shadow-xs cursor-pointer hover:border-teal-500 hover:shadow-md transition"
                      title="Clique para abrir o checklist deste veículo"
                    >
                      <div className="bg-blue-700 text-white text-[9px] font-black uppercase text-center py-0.5 tracking-widest flex items-center justify-between px-2">
                        <span>BRASIL</span>
                        <span className="text-[7px]">BR</span>
                      </div>
                      <div className="py-1 text-center font-black tracking-wider text-xl text-slate-950 font-mono">
                        {veiculo.placa}
                      </div>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3
                          onClick={() => onNavegarParaChecklist && onNavegarParaChecklist(veiculo, veiculo.status)}
                          className="text-base font-black text-slate-900 dark:text-white cursor-pointer hover:text-teal-600 dark:hover:text-teal-400 transition"
                          title="Clique para abrir o checklist deste veículo"
                        >
                          {veiculo.motorista}
                        </h3>
                        <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full ${
                          veiculo.operacao && veiculo.operacao.includes('Recebimento')
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : veiculo.operacao && veiculo.operacao.includes('Expedição')
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                            : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}>
                          {veiculo.operacao || 'A Definir'}
                        </span>

                        {veiculo.doca && (
                          <span className="text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-md">
                            {veiculo.doca}
                          </span>
                        )}

                        {veiculo.bloqueado && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 animate-pulse">
                            <AlertTriangle size={12} />
                            Bloqueado
                          </span>
                        )}
                      </div>

                      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-xs text-slate-500 dark:text-slate-400">
                        <span>Transportadora: <strong className="text-slate-700 dark:text-slate-200">{veiculo.transportadora}</strong></span>
                        {veiculo.cavalo && <span>Cavalo: {veiculo.cavalo}</span>}
                        {veiculo.tipoCafe && <span>Carga: {veiculo.tipoCafe}</span>}
                        <span>Entrada: {veiculo.horaEntrada} ({new Date(`${veiculo.dataEntrada}T12:00:00`).toLocaleDateString('pt-BR')})</span>
                      </div>

                      {/* Regras e Travas Operacionais */}
                      <div className="flex flex-wrap items-center gap-2 mt-2">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                          veiculo.forracao === 'Sim'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/30 dark:border-emerald-800'
                            : veiculo.forracao === 'Pendente'
                            ? 'bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-950/30 dark:border-rose-800 font-black'
                            : 'bg-slate-50 border-slate-200 text-slate-600 dark:bg-slate-800'
                        }`}>
                          Forração: {veiculo.forracao}
                        </span>

                        {veiculo.embarcadorExigeValidacao && (
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                            veiculo.embarcadorAprovado
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/30 dark:border-emerald-800'
                              : 'bg-amber-50 border-amber-200 text-amber-700 dark:bg-amber-950/30 dark:border-amber-800'
                          }`}>
                            Embarcador: {veiculo.embarcadorAprovado ? 'Aprovado' : 'Validação Pendente'}
                          </span>
                        )}

                        {veiculo.motivoBloqueio && (
                          <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400">
                            Motivo: {veiculo.motivoBloqueio}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Bloco 2: Ações Operacionais e Status do Checklist Atual */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {/* Indicador de checklist da etapa atual */}
                    {veiculo.status === 'Portaria' && (
                      veiculo.checklistsConcluidos?.portaria ? (
                        <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 flex items-center gap-1 shadow-2xs">
                          <CheckCircle2 size={13} className="text-emerald-600" />
                          Checklist Portaria OK
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onNavegarParaChecklist && onNavegarParaChecklist(veiculo, 'portaria')}
                          className="text-[10px] font-black text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 px-2.5 py-1.5 rounded-xl border border-amber-300 dark:border-amber-700 flex items-center gap-1 cursor-pointer transition shadow-2xs animate-pulse"
                          title="Clique para preencher o checklist da Portaria agora"
                        >
                          <Clock size={13} className="text-amber-600" />
                          Preencher Checklist Portaria
                        </button>
                      )
                    )}

                    {veiculo.status === 'Balança' && (
                      veiculo.checklistsConcluidos?.balanca ? (
                        <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 flex items-center gap-1 shadow-2xs">
                          <CheckCircle2 size={13} className="text-emerald-600" />
                          Pesagem Balança OK
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onNavegarParaChecklist && onNavegarParaChecklist(veiculo, 'balanca')}
                          className="text-[10px] font-black text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 px-2.5 py-1.5 rounded-xl border border-amber-300 dark:border-amber-700 flex items-center gap-1 cursor-pointer transition shadow-2xs"
                          title="Clique para registrar o checklist da Balança"
                        >
                          <Clock size={13} className="text-amber-600" />
                          Checklist Balança Pendente
                        </button>
                      )
                    )}

                    {veiculo.status === 'Qualidade' && (
                      veiculo.checklistsConcluidos?.qualidade ? (
                        <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 flex items-center gap-1 shadow-2xs">
                          <CheckCircle2 size={13} className="text-emerald-600" />
                          Laudo Qualidade OK
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onNavegarParaChecklist && onNavegarParaChecklist(veiculo, 'qualidade')}
                          className="text-[10px] font-black text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 px-2.5 py-1.5 rounded-xl border border-amber-300 dark:border-amber-700 flex items-center gap-1 cursor-pointer transition shadow-2xs"
                        >
                          <Clock size={13} className="text-amber-600" />
                          Laudo Qualidade Pendente
                        </button>
                      )
                    )}

                    {veiculo.status === 'Armazém' && (
                      veiculo.checklistsConcluidos?.armazem ? (
                        <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 flex items-center gap-1 shadow-2xs">
                          <CheckCircle2 size={13} className="text-emerald-600" />
                          Checklist Armazém OK
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onNavegarParaChecklist && onNavegarParaChecklist(veiculo, 'armazem')}
                          className="text-[10px] font-black text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 px-2.5 py-1.5 rounded-xl border border-amber-300 dark:border-amber-700 flex items-center gap-1 cursor-pointer transition shadow-2xs"
                        >
                          <Clock size={13} className="text-amber-600" />
                          Checklist Armazém Pendente
                        </button>
                      )
                    )}

                    <button
                      type="button"
                      onClick={() => handleToggleBloqueio(veiculo)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                        veiculo.bloqueado
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 hover:bg-emerald-100'
                          : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 hover:bg-rose-100'
                      }`}
                    >
                      {veiculo.bloqueado ? <Unlock size={14} /> : <Lock size={14} />}
                      {veiculo.bloqueado ? 'Desbloquear' : 'Bloquear'}
                    </button>

                    <button
                      type="button"
                      onClick={() => onNavegarParaChecklist && onNavegarParaChecklist(veiculo, veiculo.status)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-black shadow-xs transition cursor-pointer"
                      title={`Abrir checklist da etapa atual (${veiculo.status})`}
                    >
                      <ClipboardCheck size={14} />
                      Abrir Checklist
                    </button>
                  </div>
                </div>

                {/* Stepper de Etapas do Fluxo */}
                <div className="mt-5 w-full min-w-0 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex w-full min-w-0 items-center justify-between gap-1 overflow-x-auto py-3 px-2">
                    {ETAPAS_ORDEM.slice(0, 5).map((etapa, eIdx) => {
                      const isPassada = etapaAtualIdx > eIdx;
                      const isAtual = etapaAtualIdx === eIdx;

                      return (
                        <div
                          key={etapa}
                          className="flex-1 flex flex-col items-center min-w-[70px] group cursor-pointer transition-transform hover:scale-105"
                          onClick={() => onNavegarParaChecklist && onNavegarParaChecklist(veiculo, etapa)}
                          title={`Clique para abrir o checklist de ${etapa} deste veículo`}
                        >
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-all ${
                            isPassada
                              ? 'bg-teal-600 text-white shadow-xs group-hover:bg-teal-500'
                              : isAtual
                              ? 'ring-4 ring-teal-500/25 bg-teal-600 text-white scale-110 shadow-md group-hover:ring-teal-500/40'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-400 group-hover:bg-slate-200 dark:group-hover:bg-slate-700'
                          }`}>
                            {isPassada ? (
                              <CheckCircle2 size={16} className="shrink-0" />
                            ) : (
                              <span className="leading-none text-xs font-bold flex items-center justify-center select-none">
                                {eIdx + 1}
                              </span>
                            )}
                          </div>
                          <span className={`text-[10px] mt-2 font-bold uppercase tracking-wider text-center ${
                            isAtual
                              ? 'text-teal-600 dark:text-teal-400 font-black'
                              : isPassada
                              ? 'text-slate-700 dark:text-slate-300'
                              : 'text-slate-400 dark:text-slate-600'
                          }`}>
                            {etapa}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Rodapé Oficial de Paginação */}
      {veiculosFiltrados.length > 0 && (
        <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 shadow-xs">
          <div>
            Mostrando {startIndex}–{endIndex} de {veiculosFiltrados.length} registros
          </div>
          {totalPages > 1 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-800 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft size={14} /> Anterior
              </button>
              <span className="font-bold text-slate-700 dark:text-slate-300">
                Página {safePage} de {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-800 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
              >
                Próxima <ChevronRight size={14} />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Modal: Nova Entrada de Veículo na Portaria (Fluxo em 2 Etapas: Operação -> Cadastro) */}
      {modalNovoAberto && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !formPlaca && !formMotorista) {
              setModalNovoAberto(false);
            }
          }}
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-2xl w-full shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-teal-500/10 text-teal-600 flex items-center justify-center">
                  <Truck size={22} />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900 dark:text-white">Cadastrar Entrada no Pátio</h3>
                  <p className="text-xs text-slate-500">
                    {passoCadastro === 1 ? 'Passo 1 de 2: Selecione o Tipo de Operação' : 'Passo 2 de 2: Dados do Veículo e Motorista'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalNovoAberto(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            {/* Passo 1: Seleção do Tipo de Operação */}
            {passoCadastro === 1 ? (
              <div className="mt-5 space-y-4">
                <div className="text-center py-2">
                  <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-md bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                    Etapa 1 de 2 · Identificação da Operação
                  </span>
                  <h4 className="text-base font-black text-slate-900 dark:text-white mt-2">
                    Qual é o Tipo de Operação deste Veículo?
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Selecione para carregar o cadastro com o tipo de operação já definido e configurado.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
                  {/* Opção 1: Recebimento Próprio */}
                  <button
                    type="button"
                    onClick={() => {
                      setFormOperacao('Recebimento Próprio');
                      setPassoCadastro(2);
                    }}
                    className="p-5 rounded-2xl border-2 border-emerald-500/40 hover:border-emerald-500 bg-emerald-50/20 dark:bg-emerald-950/20 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/40 text-left transition-all cursor-pointer group shadow-xs flex flex-col justify-between"
                  >
                    <div>
                      <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Truck size={22} />
                      </div>
                      <h5 className="text-base font-black text-slate-900 dark:text-white mt-3 flex items-center gap-2">
                        Recebimento Próprio
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200">
                          Fazendas
                        </span>
                      </h5>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Café originário das fazendas do Grupo Capricornio. Direcionamento para pesagem e classificação.
                      </p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-emerald-200/40 dark:border-emerald-800/40 flex items-center justify-between text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      <span>Selecionar Recebimento Próprio</span>
                      <ChevronRight size={16} />
                    </div>
                  </button>

                  {/* Opção 2: Recebimento Terceiros */}
                  <button
                    type="button"
                    onClick={() => {
                      setFormOperacao('Recebimento Terceiros');
                      setPassoCadastro(2);
                    }}
                    className="p-5 rounded-2xl border-2 border-teal-500/40 hover:border-teal-500 bg-teal-50/20 dark:bg-teal-950/20 hover:bg-teal-50/40 dark:hover:bg-teal-950/40 text-left transition-all cursor-pointer group shadow-xs flex flex-col justify-between"
                  >
                    <div>
                      <div className="w-10 h-10 rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Truck size={22} />
                      </div>
                      <h5 className="text-base font-black text-slate-900 dark:text-white mt-3 flex items-center gap-2">
                        Recebimento Terceiros
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-100 dark:bg-teal-900 text-teal-800 dark:text-teal-200">
                          Parceiros
                        </span>
                      </h5>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Cooperativas, parceiros comerciais e produtores externos. Direcionamento para descarga no armazém.
                      </p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-teal-200/40 dark:border-teal-800/40 flex items-center justify-between text-xs font-bold text-teal-600 dark:text-teal-400">
                      <span>Selecionar Recebimento Terceiros</span>
                      <ChevronRight size={16} />
                    </div>
                  </button>
                </div>

                {/* Opções de Expedição */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-2">
                    Ou selecione uma Operação de Expedição:
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setFormOperacao('Expedição Mercado Interno');
                        setPassoCadastro(2);
                      }}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600 text-left text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between transition cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <span>Expedição Mercado Interno</span>
                      <ChevronRight size={14} className="text-slate-400" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFormOperacao('Expedição Contêiner');
                        setPassoCadastro(2);
                      }}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600 text-left text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between transition cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <span>Expedição Contêiner (Porto/Santos)</span>
                      <ChevronRight size={14} className="text-slate-400" />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              /* Passo 2: Formulário de Cadastro com a Operação já Selecionada */
              <form onSubmit={handleSalvarNovo} className="mt-5 space-y-4">
                {/* Banner de Operação Pré-selecionada com atalho para trocar */}
                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-teal-50/70 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 shadow-2xs">
                  <div className="flex items-center gap-2.5">
                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-teal-600 text-white">
                      Tipo de Operação
                    </span>
                    <span className="text-sm font-black text-teal-950 dark:text-teal-200">
                      {formOperacao}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPassoCadastro(1)}
                    className="text-xs font-bold text-teal-700 dark:text-teal-300 hover:underline cursor-pointer"
                  >
                    Alterar Operação
                  </button>
                </div>

                {/* Placa com Alerta de Auto-Complete */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                    Placa do Veículo *
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      placeholder="Ex: ABC1D23"
                      value={formPlaca}
                      onChange={e => handlePlacaChange(e.target.value)}
                      maxLength={8}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-lg font-black tracking-wider uppercase focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                    {autoCompleteAtivo && (
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1 text-[11px] font-bold text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50 px-2 py-0.5 rounded-md">
                        <Sparkles size={12} />
                        Dados recuperados!
                      </span>
                    )}

                    {/* Sugestões de Placas Salvas */}
                    {sugestoesPlaca.length > 0 && (
                      <div className="absolute z-30 left-0 right-0 mt-1 bg-white dark:bg-slate-800 border border-teal-500/50 rounded-xl shadow-xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-700">
                        {sugestoesPlaca.map(s => (
                          <button
                            key={s.placa}
                            type="button"
                            onClick={() => aplicarDadosMotorista(s)}
                            className="w-full text-left px-3.5 py-2 hover:bg-teal-50 dark:hover:bg-teal-950/40 flex items-center justify-between text-xs cursor-pointer transition"
                          >
                            <div>
                              <span className="font-mono font-black text-teal-600 dark:text-teal-400">{s.placa}</span>
                              <span className="text-slate-700 dark:text-slate-200 ml-2 font-bold">{s.motorista}</span>
                            </div>
                            <span className="text-[10px] text-slate-400">{s.transportadora || 'Sem transportadora'}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    Digite a placa ou o nome do motorista para recuperar os dados salvos automaticamente.
                  </span>
                </div>

                {/* Grid: Dados do Motorista e Veículo */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="relative">
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Nome do Motorista *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Nome completo"
                      value={formMotorista}
                      onChange={e => handleMotoristaChange(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                    />

                    {/* Sugestões de Motoristas Salvos */}
                    {sugestoesMotorista.length > 0 && (
                      <div className="absolute z-30 left-0 right-0 mt-1 bg-white dark:bg-slate-800 border border-teal-500/50 rounded-xl shadow-xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-700">
                        {sugestoesMotorista.map(s => (
                          <button
                            key={s.placa + s.motorista}
                            type="button"
                            onClick={() => aplicarDadosMotorista(s)}
                            className="w-full text-left px-3.5 py-2 hover:bg-teal-50 dark:hover:bg-teal-950/40 flex items-center justify-between text-xs cursor-pointer transition"
                          >
                            <div>
                              <span className="font-bold text-slate-900 dark:text-white">{s.motorista}</span>
                              <span className="font-mono text-teal-600 dark:text-teal-400 ml-2 text-[11px] font-bold">({s.placa})</span>
                            </div>
                            <span className="text-[10px] text-slate-400">{s.transportadora || 'Sem transportadora'}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Transportadora *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Razão social ou transportadora"
                    value={formTransportadora}
                    onChange={e => setFormTransportadora(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    CPF do Motorista
                  </label>
                  <input
                    type="text"
                    placeholder="000.000.000-00"
                    value={formCpf}
                    onChange={e => setFormCpf(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    WhatsApp / Telefone
                  </label>
                  <input
                    type="text"
                    placeholder="(00) 00000-0000"
                    value={formWhatsapp}
                    onChange={e => setFormWhatsapp(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                  />
                </div>
              </div>

              {/* Grid: Tipo de Operação e Carga (Campos Condicionais para Expedição Contêiner) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Tipo de Operação *
                  </label>
                  <select
                    value={formOperacao}
                    onChange={e => setFormOperacao(e.target.value as TipoOperacaoPatio)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold"
                  >
                    <option value="Recebimento Próprio">Recebimento Próprio</option>
                    <option value="Recebimento Terceiros">Recebimento Terceiros</option>
                    <option value="Expedição Mercado Interno">Expedição Mercado Interno</option>
                    <option value="Expedição Contêiner">Expedição Contêiner / Container (Porto/Santos)</option>
                  </select>
                </div>

                {!isOperacaoContainer(formOperacao) && (
                  <>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                        Tipo de Café e Carga
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: Café Arábica Natural, Bags..."
                        value={formTipoCafe}
                        onChange={e => setFormTipoCafe(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                        Forração de Proteção *
                      </label>
                      <select
                        value={formForracao}
                        onChange={e => setFormForracao(e.target.value as ForracaoStatus)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold"
                      >
                        <option value="Sim">Sim (Adequada)</option>
                        <option value="Não">Não possui</option>
                        <option value="Pendente">Pendente de verificação (Bloqueia)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                        Doca Designada
                      </label>
                      <select
                        value={formDoca}
                        onChange={e => setFormDoca(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold"
                      >
                        <option value="Doca 01">Doca 01 (Estufagem de Contêiner)</option>
                        <option value="Doca 02">Doca 02 (Descarga Grãos / Bags)</option>
                        <option value="Doca 03">Doca 03 (Expedição Mercado Interno)</option>
                        <option value="Pátio Externo">Pátio Externo (Aguardando chamada)</option>
                      </select>
                    </div>
                  </>
                )}
              </div>

              {/* Checkbox de Embarcador (Oculto para Expedição Contêiner) */}
              {!isOperacaoContainer(formOperacao) && (
                <div className="pt-2">
                  <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formEmbarcador}
                      onChange={e => setFormEmbarcador(e.target.checked)}
                      className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500"
                    />
                    <div>
                      <span className="text-xs font-black text-slate-800 dark:text-slate-200 block">
                        Operação com Exigência de Embarcador
                      </span>
                      <span className="text-[11px] text-slate-400">
                        Requer aprovação prévia das fotos do caminhão e amostra de café antes da liberação final.
                      </span>
                    </div>
                  </label>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Observações de Chegada
                </label>
                <textarea
                  rows={2}
                  placeholder="Lotes previstos, estado do lacre, número de NF..."
                  value={formObservacoes}
                  onChange={e => setFormObservacoes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setPassoCadastro(1)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 cursor-pointer"
                >
                  Voltar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-black shadow-xs cursor-pointer flex items-center gap-2"
                >
                  {isOperacaoContainer(formOperacao)
                    ? 'Confirmar Entrada e Encaminhar ao Armazém ➔'
                    : 'Confirmar Entrada e Abrir Checklist ➔'}
                </button>
              </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Modal: Adicionar Foto de Evidência */}
      {modalFotoVeiculoId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 max-w-md w-full shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Camera size={18} className="text-teal-600" />
                Adicionar Foto de Evidência
              </h3>
              <button onClick={() => setModalFotoVeiculoId(null)} className="text-slate-400">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAdicionarFoto} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Tipo de Evidência
                </label>
                <select
                  value={novaFotoTipo}
                  onChange={e => setNovaFotoTipo(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold"
                >
                  <option value="frente">1. Frente do caminhão / Placa</option>
                  <option value="traseira">2. Traseira do caminhão / Placa</option>
                  <option value="lateral_direita">3. Lateral direita</option>
                  <option value="lateral_esquerda">4. Lateral esquerda</option>
                  <option value="tanque">5. Tanque de combustível</option>
                  <option value="outros">6. Outros / Evidências gerais</option>
                  <option value="lateral">Lateral / Condições da Lona</option>
                  <option value="lacre">Lacre de Chegada / Saída</option>
                  <option value="inspecao">Inspeção Interna do Contêiner</option>
                  <option value="carga">Carga / Estufagem</option>
                  <option value="documento">Documento / Canhoto</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                  URL da Imagem / Evidência *
                </label>
                <input
                  type="url"
                  required
                  placeholder="https://... ou cole link da foto"
                  value={novaFotoUrl}
                  onChange={e => setNovaFotoUrl(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Descrição Breve
                </label>
                <input
                  type="text"
                  placeholder="Ex: Foto da placa frontal legível"
                  value={novaFotoDescricao}
                  onChange={e => setNovaFotoDescricao(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setModalFotoVeiculoId(null)}
                  className="px-3 py-2 rounded-xl border text-xs font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold"
                >
                  Salvar Foto
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Visualizador Ampliado de Foto */}
      {fotoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-3xl w-full p-4 relative shadow-2xl">
            <button
              onClick={() => setFotoModal(null)}
              className="absolute top-4 right-4 p-2 rounded-full bg-slate-800 text-white hover:bg-slate-700 transition"
            >
              <X size={20} />
            </button>
            <div className="max-h-[70vh] flex items-center justify-center overflow-hidden rounded-xl bg-black">
              <img src={fotoModal.url} alt={fotoModal.descricao} className="max-h-[70vh] w-auto object-contain" />
            </div>
            <div className="mt-3 flex items-center justify-between text-white text-xs px-2">
              <span className="font-bold">{fotoModal.descricao}</span>
              <span className="text-slate-400">Capturada às {fotoModal.data}</span>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Relatório & Fotos Oficial de Atendimento */}
      {veiculoRelatorioModal && (
        <RelatorioAtendimentoModal
          veiculo={veiculoRelatorioModal}
          onClose={() => setVeiculoRelatorioModal(null)}
        />
      )}
    </div>
  );
};
