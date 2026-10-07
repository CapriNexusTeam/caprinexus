import React, { useState, useMemo } from 'react';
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
  ChevronRight,
  ShieldAlert,
  Maximize2,
  RefreshCw,
  Sparkles
} from 'lucide-react';
import { VeiculoPatio, TipoOperacaoPatio, StatusEtapaPatio, ForracaoStatus, FotoEvidencia, CadastroMotoristaHistorico } from '../types';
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

  // Auto-complete ao digitar a placa
  const handlePlacaChange = (val: string) => {
    const limpa = val.toUpperCase().replace(/[^A-Z0-9]/g, '');
    setFormPlaca(limpa);

    if (limpa.length >= 7) {
      const encontrado = motoristasHistorico.find(m => m.placa.toUpperCase() === limpa);
      if (encontrado) {
        setFormMotorista(encontrado.motorista);
        if (encontrado.cpf) setFormCpf(encontrado.cpf);
        if (encontrado.whatsapp) setFormWhatsapp(encontrado.whatsapp);
        if (encontrado.transportadora) setFormTransportadora(encontrado.transportadora);
        setAutoCompleteAtivo(true);
      }
    } else {
      setAutoCompleteAtivo(false);
    }
  };

  const handleSalvarNovo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formPlaca.trim() || !formMotorista.trim()) return;

    const agora = new Date();
    const horaAtual = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const dataAtual = agora.toISOString().slice(0, 10);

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
      tipoCafe: formTipoCafe.trim() || undefined,
      forracao: formForracao,
      embarcadorExigeValidacao: formEmbarcador,
      embarcadorAprovado: formEmbarcador ? false : undefined,
      doca: formDoca,
      status: 'Portaria',
      bloqueado: formForracao === 'Pendente' || formEmbarcador,
      motivoBloqueio:
        formForracao === 'Pendente'
          ? 'Forração pendente de verificação'
          : formEmbarcador
          ? 'Aguardando validação do Embarcador'
          : undefined,
      dataEntrada: dataAtual,
      horaEntrada: horaAtual,
      fotos: [],
      checklistsConcluidos: {},
      observacoes: formObservacoes.trim() || undefined,
      criadoEm: agora.toISOString()
    };

    onAdicionarVeiculo(novo);

    // Salva motorista no histórico para reuso futuro
    onRegistrarMotorista({
      placa: formPlaca.trim().toUpperCase(),
      motorista: formMotorista.trim(),
      cpf: formCpf.trim() || undefined,
      whatsapp: formWhatsapp.trim() || undefined,
      transportadora: formTransportadora.trim() || undefined,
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
  };

  // Avançar Etapa
  const handleAvancarEtapa = (veiculo: VeiculoPatio) => {
    const idx = ETAPAS_ORDEM.indexOf(veiculo.status);
    if (idx < ETAPAS_ORDEM.length - 1) {
      const proxima = ETAPAS_ORDEM[idx + 1];
      const agora = new Date();
      const horaAtual = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      const dataAtual = agora.toISOString().slice(0, 10);

      const atualizado: VeiculoPatio = {
        ...veiculo,
        status: proxima,
        dataSaida: proxima === 'Finalizado' ? dataAtual : veiculo.dataSaida,
        horaSaida: proxima === 'Finalizado' ? horaAtual : veiculo.horaSaida
      };
      onAtualizarVeiculo(atualizado);
    }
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
    return veiculos.filter(v => {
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
      if (filtroOperacao !== 'todos' && v.operacao !== filtroOperacao) return false;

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
  }, [veiculos, filtroPill, filtroStatus, filtroOperacao, busca]);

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

      {/* Barra de Filtros e Ações */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs flex flex-col md:flex-row gap-3 items-center justify-between">
        <div className="flex flex-1 items-center gap-3 w-full">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              type="text"
              placeholder="Buscar por placa, motorista, transportadora ou doca..."
              value={busca}
              onChange={e => setBusca(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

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

        <button
          type="button"
          onClick={() => setModalNovoAberto(true)}
          className="w-full md:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm shadow-xs transition-all shrink-0 cursor-pointer"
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
          veiculosFiltrados.map((veiculo, index) => {
            const etapaAtualIdx = ETAPAS_ORDEM.indexOf(veiculo.status);

            // Card Homologado Especial para Veículos Finalizados (Estilo CapriFlow)
            if (veiculo.status === 'Finalizado') {
              return (
                <div
                  key={veiculo.id}
                  className="w-full min-w-0 bg-[#12141c] dark:bg-[#0f1118] border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs transition-all relative overflow-hidden"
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

                    {/* Bloco Direita: Tag de Operação + Botão Relatório & Fotos */}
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
                        Relatório & Fotos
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
                    <div className="shrink-0 w-32 border-2 border-slate-800 dark:border-slate-200 rounded-lg overflow-hidden bg-white shadow-xs">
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
                        <h3 className="text-base font-black text-slate-900 dark:text-white">
                          {veiculo.motorista}
                        </h3>
                        <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full ${
                          veiculo.operacao.includes('Recebimento')
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        }`}>
                          {veiculo.operacao}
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

                  {/* Bloco 2: Ações Operacionais */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setModalFotoVeiculoId(veiculo.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                      title="Adicionar evidência fotográfica"
                    >
                      <Camera size={14} />
                      Fotos ({veiculo.fotos.length})
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleBloqueio(veiculo)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition ${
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
                      onClick={() => handleAvancarEtapa(veiculo)}
                      disabled={veiculo.bloqueado}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-black shadow-xs transition"
                    >
                      Avançar Etapa
                      <ChevronRight size={14} />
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
                          className="flex-1 flex flex-col items-center min-w-[70px] group cursor-pointer"
                          onClick={() => onNavegarParaChecklist && onNavegarParaChecklist(veiculo, etapa.toLowerCase())}
                        >
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-all ${
                            isPassada
                              ? 'bg-teal-600 text-white'
                              : isAtual
                              ? 'ring-4 ring-teal-500/25 bg-teal-600 text-white scale-110 shadow-md'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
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

                {/* Galeria de Fotos em Miniatura do Veículo */}
                {veiculo.fotos.length > 0 && (
                  <div className="mt-3 flex w-full min-w-0 items-center gap-2 overflow-x-auto pt-2">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0">
                      Evidências ({veiculo.fotos.length}):
                    </span>
                    {veiculo.fotos.map(foto => (
                      <div
                        key={foto.id}
                        onClick={() => setFotoModal(foto)}
                        className="relative group shrink-0 w-16 h-12 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 cursor-pointer shadow-xs hover:border-teal-500 transition"
                      >
                        <img src={foto.url} alt={foto.descricao} className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition text-white">
                          <Maximize2 size={12} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Modal: Nova Entrada de Veículo na Portaria */}
      {modalNovoAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-2xl w-full shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-teal-500/10 text-teal-600 flex items-center justify-center">
                  <Truck size={22} />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900 dark:text-white">Cadastrar Entrada no Pátio</h3>
                  <p className="text-xs text-slate-500">Registro na Portaria com auto-recuperação de cadastro do motorista</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalNovoAberto(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSalvarNovo} className="mt-5 space-y-4">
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
                      Motorista identificado!
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-slate-400 mt-1 block">
                  Identifica a placa e recupera o último motorista cadastrado automaticamente.
                </span>
              </div>

              {/* Grid: Dados do Motorista e Veículo */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Nome do Motorista *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Nome completo"
                    value={formMotorista}
                    onChange={e => setFormMotorista(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                  />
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

              {/* Grid: Tipo de Operação e Carga */}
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
                    <option value="Expedição Contêiner">Expedição Contêiner (Porto/Santos)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Tipo de Café / Carga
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
              </div>

              {/* Checkbox de Embarcador */}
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
                  onClick={() => setModalNovoAberto(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-black shadow-xs"
                >
                  Confirmar Entrada no Pátio
                </button>
              </div>
            </form>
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
                  <option value="frente">Frente do Veículo / Placa</option>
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
