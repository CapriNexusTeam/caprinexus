// src/components/produtividadeOperacional/tabs/RebeneficioTab.tsx
// Setor 2: Rebenefício • Registro Operacional de Chão de Fábrica
// Integração direta com a Fila de Maquinação e Rebenefício (mesma base sem duplicidade)

import React, { useState, useMemo, useEffect } from 'react';
import { 
  Layers, 
  Search, 
  Clock, 
  CheckCircle2, 
  PlayCircle, 
  AlertCircle, 
  ShieldCheck, 
  Sparkles, 
  FileText, 
  Activity, 
  Sliders, 
  Calendar, 
  User, 
  Filter, 
  TrendingUp, 
  RotateCcw,
  LayoutGrid,
  TableProperties,
  ArrowLeft
} from 'lucide-react';
import { GuiaRebeneficio, GuiaStatus } from '../../classificacao/types';
import { loadStoredGuias, isMockGuia } from '../../classificacao/mockData';
import { 
  normalizarNomeCliente, 
  normalizarDataParaIso, 
  formatarDataBr, 
  obterTimeConclusaoGuia 
} from '../../classificacao/calculations';
import { useFirestoreCollection } from '../../../hooks/useFirestoreCollection';
import { useAuth } from '../../../context/AuthContext';
import { 
  RegistroOperacionalGuia, 
  SetorProdutividade 
} from '../types';
import { 
  loadLocalRegistrosOperacionais, 
  getLocalRegistroPorGuia, 
  criarRegistroOperacionalInicial, 
  saveRegistroOperacional 
} from '../services/registroOperacionalService';
import { GuiaRegistroWorkspace } from '../components/GuiaRegistroWorkspace';

// Normalização padronizada de status da Fila
const normalizarStatus = (st?: string): GuiaStatus => {
  if (!st) return 'Pendente';
  const s = st.trim().toLowerCase();
  if (s.includes('exec') || s.includes('andamento')) return 'Em execução';
  if (s.includes('paus')) return 'Pausado';
  if (s.includes('conclu') || s.includes('final')) return 'Concluído';
  if (s.includes('cancel')) return 'Cancelado';
  return 'Pendente';
};

interface RebeneficioTabProps {
  onVoltar?: () => void;
}

export const RebeneficioTab: React.FC<RebeneficioTabProps> = ({ onVoltar }) => {
  const { user } = useAuth();
  const currentUserName = useMemo(() => {
    return user?.username || user?.email?.split('@')[0] || 'Operador Capri';
  }, [user]);

  // Conexão Firestore oficial: GuiaRebeneficio ('rebeneficio_guias')
  const {
    data: firestoreGuias,
    loading: loadingFirestore
  } = useFirestoreCollection<GuiaRebeneficio>('rebeneficio_guias', {
    orderByField: 'ordem',
    orderDirection: 'asc'
  });

  // Conexão Firestore para Registros Operacionais ('rebeneficio_registros_operacionais')
  const {
    data: firestoreRegistros
  } = useFirestoreCollection<RegistroOperacionalGuia>('rebeneficio_registros_operacionais', {
    orderByField: 'atualizadoEm',
    orderDirection: 'desc'
  });

  // Estado local para resiliência offline e sincronização
  const [localGuias, setLocalGuias] = useState<GuiaRebeneficio[]>(() => loadStoredGuias());
  const [localRegistros, setLocalRegistros] = useState<Record<string, RegistroOperacionalGuia>>(() => loadLocalRegistrosOperacionais());

  // Guia selecionada no chão de fábrica
  const [selectedGuiaId, setSelectedGuiaId] = useState<string | null>(null);

  // Filtros: por padrão, SEMPRE exibe as guias Pendentes da fila
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Pendente' | 'Fila' | 'Em execução' | 'Pausado' | 'Concluído' | 'Todos'>('Pendente');

  // Modo de visualização: 'cards' para mobile/toque ou 'tabela' idêntica à Fila de Rebenefício
  const [viewMode, setViewMode] = useState<'cards' | 'tabela'>('cards');

  // Listener para sincronização local quando registros operacionais forem alterados
  useEffect(() => {
    const handleUpdate = () => {
      setLocalRegistros(loadLocalRegistrosOperacionais());
    };
    window.addEventListener('talos_registro_operacional_updated', handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      window.removeEventListener('talos_registro_operacional_updated', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, []);

  // Consolidação das guias oficiais com normalização de nome do cliente do cadastro
  const guiasConsolidadas = useMemo(() => {
    const rawList = (firestoreGuias && firestoreGuias.length > 0) ? firestoreGuias : localGuias;
    const reais = rawList
      .filter(g => !isMockGuia(g))
      .map(g => {
        const clientePadrao = normalizarNomeCliente(g.depositante);
        return {
          ...g,
          depositante: clientePadrao,
          status: normalizarStatus(g.status),
          certificado: (g.certificado && g.certificado.trim() !== '' && g.certificado.trim().toLowerCase() !== 'convencional' && g.certificado.trim() !== '-')
            ? g.certificado.trim()
            : undefined
        };
      });

    return reais;
  }, [firestoreGuias, localGuias]);

  // Lista de guias ativas ordenadas por prioridade da fila (Em execução, Pendente e Pausado)
  // Espelha exatamente a mesma esteira da Fila de Rebenefício original
  const guiasAtivas = useMemo(() => {
    return guiasConsolidadas
      .filter(g => {
        const norm = normalizarStatus(g.status);
        return norm === 'Em execução' || norm === 'Pendente' || norm === 'Pausado';
      })
      .sort((a, b) => {
        const ordA = typeof a.ordem === 'number' ? a.ordem : 999999;
        const ordB = typeof b.ordem === 'number' ? b.ordem : 999999;
        if (ordA !== ordB) return ordA - ordB;
        return (a.criadoEm || '').localeCompare(b.criadoEm || '');
      });
  }, [guiasConsolidadas]);

  // Estatísticas oficiais sincronizadas com a Fila
  const stats = useMemo(() => {
    let pendentesCount = 0;
    let emExecucaoCount = 0;
    let pausadasCount = 0;
    let concluidasCount = 0;
    let sacasPendentes = 0;

    for (const g of guiasConsolidadas) {
      const st = normalizarStatus(g.status);
      const scs = Number(g.quantidadeSacas) || 0;

      if (st === 'Pendente') {
        pendentesCount++;
        sacasPendentes += scs;
      } else if (st === 'Em execução') {
        emExecucaoCount++;
      } else if (st === 'Pausado') {
        pausadasCount++;
      } else if (st === 'Concluído') {
        concluidasCount++;
      }
    }

    return {
      total: guiasConsolidadas.length,
      filaCount: guiasAtivas.length,
      pendentesCount,
      emExecucaoCount,
      pausadasCount,
      concluidasCount,
      sacasPendentes
    };
  }, [guiasConsolidadas, guiasAtivas]);

  // Mapa consolidado de registros operacionais (Firestore + LocalStorage)
  const mapaRegistros = useMemo(() => {
    const mapa: Record<string, RegistroOperacionalGuia> = { ...localRegistros };
    if (firestoreRegistros && firestoreRegistros.length > 0) {
      for (const reg of firestoreRegistros) {
        if (reg.guiaId) {
          mapa[reg.guiaId] = {
            ...reg,
            cliente: normalizarNomeCliente(reg.cliente)
          };
        }
      }
    }
    return mapa;
  }, [firestoreRegistros, localRegistros]);

  // Guias filtradas para exibição com ordenação fiel à esteira do Rebenefício
  const guiasFiltradas = useMemo(() => {
    const list = guiasConsolidadas.filter(g => {
      const matchSearch = searchTerm === '' || 
        g.numeroGuia.toLowerCase().includes(searchTerm.toLowerCase()) ||
        g.depositante.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (g.observacoes && g.observacoes.toLowerCase().includes(searchTerm.toLowerCase()));

      let matchStatus = true;
      if (statusFilter === 'Fila') {
        const norm = normalizarStatus(g.status);
        matchStatus = norm === 'Em execução' || norm === 'Pendente' || norm === 'Pausado';
      } else if (statusFilter === 'Todos') {
        matchStatus = true;
      } else {
        matchStatus = normalizarStatus(g.status) === statusFilter;
      }

      return matchSearch && matchStatus;
    });

    // Caso 1: Se o filtro for 'Pendente', 'Em execução' ou 'Fila', ordena estritamente pela sequência da esteira (#1, #2...)
    if (statusFilter === 'Pendente' || statusFilter === 'Em execução' || statusFilter === 'Fila') {
      return [...list].sort((a, b) => {
        const ordA = typeof a.ordem === 'number' ? a.ordem : 999999;
        const ordB = typeof b.ordem === 'number' ? b.ordem : 999999;
        if (ordA !== ordB) return ordA - ordB;
        return (a.criadoEm || '').localeCompare(b.criadoEm || '');
      });
    }

    // Caso 2: Concluídos mostram os mais recentes no topo
    if (statusFilter === 'Concluído') {
      return [...list].sort((a, b) => {
        const timeA = obterTimeConclusaoGuia(a);
        const timeB = obterTimeConclusaoGuia(b);
        if (timeA !== timeB) return timeB.localeCompare(timeA);
        return (b.ordem ?? 0) - (a.ordem ?? 0);
      });
    }

    // Caso 3: Todos os status agrupados: ativas primeiro pela ordem, depois concluídas
    return [...list].sort((a, b) => {
      const getPrio = (st: GuiaStatus) => {
        const norm = normalizarStatus(st);
        if (norm === 'Concluído') return 2;
        if (norm === 'Cancelado') return 3;
        return 1;
      };

      const prioA = getPrio(a.status);
      const prioB = getPrio(b.status);
      if (prioA !== prioB) return prioA - prioB;

      const ordA = typeof a.ordem === 'number' ? a.ordem : 999999;
      const ordB = typeof b.ordem === 'number' ? b.ordem : 999999;
      if (ordA !== ordB) return ordA - ordB;

      return (a.criadoEm || '').localeCompare(b.criadoEm || '');
    });
  }, [guiasConsolidadas, searchTerm, statusFilter]);

  // Abertura e seleção da guia para iniciar apontamentos operacionais
  const handleSelecionarGuia = (guia: GuiaRebeneficio) => {
    let reg = mapaRegistros[guia.id];
    if (!reg) {
      reg = criarRegistroOperacionalInicial(guia, currentUserName);
      saveRegistroOperacional(reg);
      setLocalRegistros(prev => ({ ...prev, [guia.id]: reg }));
    }
    setSelectedGuiaId(guia.id);
  };

  // Se houver uma guia selecionada, renderiza o Workspace Operacional completo
  if (selectedGuiaId) {
    const guiaAtiva = guiasConsolidadas.find(g => g.id === selectedGuiaId);
    let registroAtivo = mapaRegistros[selectedGuiaId];

    if (guiaAtiva) {
      if (!registroAtivo) {
        registroAtivo = criarRegistroOperacionalInicial(guiaAtiva, currentUserName);
      }

      return (
        <GuiaRegistroWorkspace
          guia={guiaAtiva}
          registroInicial={registroAtivo}
          currentUser={currentUserName}
          onVoltar={() => setSelectedGuiaId(null)}
        />
      );
    }
  }

  const guiasComRegistroIniciado = guiasConsolidadas.filter(g => !!mapaRegistros[g.id]).length;
  const guiasFechamentoConcluido = guiasConsolidadas.filter(g => mapaRegistros[g.id]?.statusGeral === 'CONCLUIDO').length;

  return (
    <div className="space-y-6">
      {/* =========================================================================
          1. CABEÇALHO DO SETOR: REBENEFÍCIO (REGISTRO OPERACIONAL)
         ========================================================================= */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-cyan-500/20 shadow-md">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-600 dark:text-cyan-400 shrink-0 shadow-xs">
              <Layers size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20 font-mono">
                  SETOR 02 • PROCESSAMENTO
                </span>
                <span className="text-[10px] font-bold text-slate-400">
                  Usinagem e Maquinação
                </span>
              </div>
              <h2 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight mt-0.5">
                Registro Operacional do Rebenefício
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Acompanhamento e documentação digital de chão de fábrica sincronizados em tempo real com a <strong>Fila de Rebenefício</strong>.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {onVoltar && (
              <button
                type="button"
                onClick={onVoltar}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer shadow-xs active:scale-95 border border-slate-200 dark:border-slate-700"
                title="Voltar para a tela de seleção dos 4 Setores"
              >
                <ArrowLeft size={14} />
                <span>Voltar aos Setores</span>
              </button>
            )}

            <div className="flex items-center gap-2 text-xs font-mono font-bold text-slate-500 bg-slate-100 dark:bg-slate-800/80 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700">
              <User size={14} className="text-cyan-500" />
              <span>Operador: <strong>{currentUserName}</strong></span>
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          2. PAINEL DE INDICADORES DA FILA DE REBENEFÍCIO
         ========================================================================= */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {/* Card 1: Guias Pendentes na Sequência */}
        <div className="p-4 rounded-xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Pendentes na Fila</span>
            <Layers size={16} className="text-cyan-500" />
          </div>
          <div className="text-2xl font-black text-cyan-600 dark:text-cyan-400 font-mono">
            {stats.pendentesCount} <span className="text-xs font-normal text-slate-400">guias</span>
          </div>
          <p className="text-[10px] text-slate-400">
            Sequência oficial ativa: 1 a {stats.filaCount}
          </p>
        </div>

        {/* Card 2: Em Execução */}
        <div className="p-4 rounded-xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Em Execução</span>
            <PlayCircle size={16} className="text-emerald-500" />
          </div>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
            {stats.emExecucaoCount} <span className="text-xs font-normal text-slate-400">guias</span>
          </div>
          <p className="text-[10px] text-slate-400">
            Linhas de maquinação ativas
          </p>
        </div>

        {/* Card 3: Registros Iniciados */}
        <div className="p-4 rounded-xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Registros Iniciados</span>
            <Activity size={16} className="text-amber-500" />
          </div>
          <div className="text-2xl font-black text-amber-600 dark:text-amber-400 font-mono">
            {guiasComRegistroIniciado} <span className="text-xs font-normal text-slate-400">apontamentos</span>
          </div>
          <p className="text-[10px] text-slate-400">
            {guiasFechamentoConcluido} fechamento(s) finalizados
          </p>
        </div>

        {/* Card 4: Volume Pendente Programado */}
        <div className="p-4 rounded-xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Volume Pendente</span>
            <TrendingUp size={16} className="text-indigo-500" />
          </div>
          <div className="text-2xl font-black text-indigo-600 dark:text-indigo-400 font-mono">
            {stats.sacasPendentes.toLocaleString('pt-BR')} <span className="text-xs font-normal text-slate-400">scs</span>
          </div>
          <p className="text-[10px] text-slate-400">
            Sacas aguardando processamento
          </p>
        </div>
      </div>

      {/* =========================================================================
          3. BARRA DE FILTROS (SEMPRE PENDENTES POR PADRÃO) E ALTERNÂNCIA DE VISÃO
         ========================================================================= */}
      <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Campo de Busca */}
        <div className="relative w-full md:w-72 lg:w-80">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por guia, cliente ou lote..."
            className="w-full pl-10 pr-4 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-cyan-500"
          />
        </div>

        {/* Abas de Filtros de Status (Pendentes como primeira opção e selecionado por padrão) */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          {[
            { id: 'Pendente', label: 'Pendentes', count: stats.pendentesCount },
            { id: 'Fila', label: 'Fila Ativa', count: stats.filaCount },
            { id: 'Em execução', label: 'Em execução', count: stats.emExecucaoCount },
            { id: 'Pausado', label: 'Pausadas', count: stats.pausadasCount },
            { id: 'Concluído', label: 'Concluídas', count: stats.concluidasCount },
            { id: 'Todos', label: 'Todas', count: stats.total },
          ].map((f) => {
            const isSelected = statusFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id as any)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-cyan-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <span>{f.label}</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-md font-mono ${
                  isSelected ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
                }`}>
                  {f.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Alternância de Visualização: Cards vs Tabela */}
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl shrink-0 self-end md:self-auto">
          <button
            type="button"
            onClick={() => setViewMode('cards')}
            className={`p-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              viewMode === 'cards'
                ? 'bg-white dark:bg-slate-900 text-cyan-600 dark:text-cyan-400 shadow-xs'
                : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
            }`}
            title="Visualização em Cards de Chão de Fábrica"
          >
            <LayoutGrid size={16} />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('tabela')}
            className={`p-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              viewMode === 'tabela'
                ? 'bg-white dark:bg-slate-900 text-cyan-600 dark:text-cyan-400 shadow-xs'
                : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
            }`}
            title="Visualização em Tabela Oficial da Fila"
          >
            <TableProperties size={16} />
          </button>
        </div>
      </div>

      {/* =========================================================================
          4. LISTA DAS GUIAS DA FILA DE REBENEFÍCIO (ORDENADA: #1, #2, #3...)
         ========================================================================= */}
      {guiasFiltradas.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-dashed border-slate-200 dark:border-slate-800">
          <Layers size={40} className="mx-auto text-slate-300 dark:text-slate-600 mb-3" />
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
            Nenhuma guia encontrada com o filtro selecionado
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Alterne o filtro para <strong>Pendentes</strong> ou <strong>Fila Ativa</strong> para conferir as guias da programação.
          </p>
        </div>
      ) : viewMode === 'cards' ? (
        /* VISÃO 1: CARDS MODERNOS COM POSIÇÃO OFICIAL DA FILA (#1, #2, #3...) */
        <div className="space-y-3">
          {guiasFiltradas.map((guia, index) => {
            const reg = mapaRegistros[guia.id];
            const temRegistro = !!reg;
            const statusReg = reg?.statusGeral || 'NAO_INICIADO';
            const countBags = reg?.producao?.bags?.length || 0;
            const countParadas = reg?.paradas?.length || 0;
            const isConcluidoReg = statusReg === 'CONCLUIDO';
            const isRfa = !!(guia.certificado && /rfa|rainforest/i.test(guia.certificado));

            // Posição oficial na esteira ativa da fila (1, 2, 3...) igual na Fila de Rebenefício
            const isAtiva = guia.status === 'Em execução' || guia.status === 'Pendente' || guia.status === 'Pausado';
            const posAtivaIndex = guiasAtivas.findIndex(g => g.id === guia.id);
            const posNumero = posAtivaIndex !== -1 ? posAtivaIndex + 1 : (isAtiva ? (index + 1) : null);

            return (
              <div 
                key={guia.id}
                className="p-4 sm:p-5 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 hover:border-cyan-500/40 shadow-sm transition-all hover:shadow-md flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4"
              >
                {/* Identificação e Posição na Sequência Oficial da Fila */}
                <div className="flex items-start gap-3.5 w-full lg:w-auto">
                  {/* Posição na Fila (#1, #2, #3...) */}
                  <div className="w-12 h-12 rounded-xl bg-cyan-500/10 border border-cyan-500/25 flex flex-col items-center justify-center text-cyan-600 dark:text-cyan-400 shrink-0 font-mono shadow-inner">
                    <span className="text-[9px] uppercase font-bold text-slate-400">POS</span>
                    <span className="text-lg font-black leading-tight">{posNumero ? `#${posNumero}` : '—'}</span>
                  </div>

                  <div className="space-y-1 w-full">
                    <div className="flex flex-wrap items-center gap-2">
                      {/* Número da Guia */}
                      <span className="text-xs font-mono font-black text-cyan-600 dark:text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded border border-cyan-500/20">
                        {guia.numeroGuia}
                      </span>

                      {/* Status da Fila */}
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded font-mono ${
                        guia.status === 'Em execução' ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30' :
                        guia.status === 'Pendente' ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30' :
                        guia.status === 'Pausado' ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30' :
                        guia.status === 'Concluído' ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30' :
                        'bg-slate-500/15 text-slate-600 dark:text-slate-400 border border-slate-500/30'
                      }`}>
                        Fila: {guia.status}
                      </span>

                      {/* Certificação RFA */}
                      {isRfa && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center gap-1 font-mono">
                          <ShieldCheck size={11} /> RFA
                        </span>
                      )}

                      {/* Limpeza de Linha Obrigatória */}
                      {guia.necessarioLimparLinha && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 flex items-center gap-1">
                          <AlertCircle size={11} /> Limpeza de Linha
                        </span>
                      )}

                      {/* Status do Registro Operacional de Chão de Fábrica */}
                      <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded font-mono ${
                        statusReg === 'CONCLUIDO' ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30' :
                        statusReg === 'FECHADO_DIARIO' ? 'bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30' :
                        statusReg === 'EM_ANDAMENTO' ? 'bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30' :
                        'bg-slate-100 dark:bg-slate-800 text-slate-400 border border-slate-200 dark:border-slate-700'
                      }`}>
                        Registro: {
                          statusReg === 'CONCLUIDO' ? 'Concluído' :
                          statusReg === 'FECHADO_DIARIO' ? 'Fechamento Diário Ativo' :
                          statusReg === 'EM_ANDAMENTO' ? 'Em Andamento' : 'Não Iniciado'
                        }
                      </span>
                    </div>

                    {/* Nome do Cliente Padronizado com o Cadastro Oficial */}
                    <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">
                      {guia.depositante}
                    </h3>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 font-mono">
                      <span>Volume Programado: <strong className="text-slate-800 dark:text-slate-200">{Number(guia.quantidadeSacas).toLocaleString('pt-BR')} sacas</strong></span>
                      {guia.certificado && <span>Certificação: <strong className="text-slate-700 dark:text-slate-300">{guia.certificado}</strong></span>}
                      {guia.dataEnvio && <span>Envio: <strong className="text-slate-600 dark:text-slate-400">{formatarDataBr(guia.dataEnvio, guia.numeroGuia)}</strong></span>}
                      {guia.observacoes && (
                        <span className="text-slate-400 italic truncate max-w-sm font-sans" title={guia.observacoes}>
                          "{guia.observacoes}"
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Resumo dos Apontamentos e Botão de Ação */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto lg:shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100 dark:border-slate-800">
                  {temRegistro && (
                    <div className="flex items-center gap-3 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs font-mono">
                      <div>
                        <span className="text-[10px] text-slate-400 block">Bags</span>
                        <strong className="text-cyan-600 dark:text-cyan-400">{countBags} un</strong>
                      </div>
                      <div className="w-px h-6 bg-slate-200 dark:bg-slate-800" />
                      <div>
                        <span className="text-[10px] text-slate-400 block">Paradas</span>
                        <strong className="text-amber-600 dark:text-amber-400">{countParadas}</strong>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => handleSelecionarGuia(guia)}
                    className={`flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer shadow-md active:scale-95 ${
                      isConcluidoReg
                        ? 'bg-slate-800 hover:bg-slate-700 text-white dark:bg-slate-700 dark:hover:bg-slate-600'
                        : temRegistro
                        ? 'bg-cyan-600 hover:bg-cyan-500 text-white'
                        : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    }`}
                  >
                    <PlayCircle size={16} />
                    <span>
                      {isConcluidoReg ? 'Ver Registros' : temRegistro ? 'Continuar Registros' : 'Iniciar Registros'}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* VISÃO 2: TABELA OFICIAL IDÊNTICA À FILA DE REBENEFÍCIO */
        <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800/80 shadow-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-bold uppercase text-[10px] bg-slate-50/70 dark:bg-slate-950/40">
                  <th className="py-3 px-3 text-center">Fila</th>
                  <th className="py-3 px-4">Depositante / Cliente</th>
                  <th className="py-3 px-3 text-center">Nº Guia</th>
                  <th className="py-3 px-3 text-center">Certificado</th>
                  <th className="py-3 px-3 text-right">Volume (Sacas)</th>
                  <th className="py-3 px-3 text-center">Data Envio</th>
                  <th className="py-3 px-3 text-center">Status Fila</th>
                  <th className="py-3 px-3 text-center">Registro Chão</th>
                  <th className="py-3 px-4">Observações</th>
                  <th className="py-3 px-4 text-center">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-mono">
                {guiasFiltradas.map((guia, index) => {
                  const reg = mapaRegistros[guia.id];
                  const statusReg = reg?.statusGeral || 'NAO_INICIADO';
                  const isConcluidoReg = statusReg === 'CONCLUIDO';
                  const isRfa = !!(guia.certificado && /rfa|rainforest/i.test(guia.certificado));

                  const isAtiva = guia.status === 'Em execução' || guia.status === 'Pendente' || guia.status === 'Pausado';
                  const posAtivaIndex = guiasAtivas.findIndex(g => g.id === guia.id);
                  const posNumero = posAtivaIndex !== -1 ? posAtivaIndex + 1 : (isAtiva ? (index + 1) : null);

                  return (
                    <tr key={guia.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                      {/* Posição na Fila */}
                      <td className="py-3 px-3 text-center font-bold text-cyan-600 dark:text-cyan-400 whitespace-nowrap">
                        {posNumero ? (
                          <span className="px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/20 font-black">
                            #{posNumero}
                          </span>
                        ) : (
                          <span className="text-slate-400 font-normal">—</span>
                        )}
                      </td>

                      {/* Depositante Padronizado */}
                      <td className="py-3 px-4 font-black text-slate-900 dark:text-white uppercase whitespace-nowrap">
                        {guia.depositante}
                      </td>

                      {/* Nº Guia */}
                      <td className="py-3 px-3 text-center font-bold text-amber-600 dark:text-amber-400 whitespace-nowrap">
                        {guia.numeroGuia}
                      </td>

                      {/* Certificado */}
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        {isRfa ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-mono">
                            RFA
                          </span>
                        ) : guia.certificado ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {guia.certificado}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      {/* Volume Sacas */}
                      <td className="py-3 px-3 text-right font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {Number(guia.quantidadeSacas).toLocaleString('pt-BR')}
                      </td>

                      {/* Data Envio */}
                      <td className="py-3 px-3 text-center text-slate-500 whitespace-nowrap">
                        {formatarDataBr(guia.dataEnvio, guia.numeroGuia)}
                      </td>

                      {/* Status da Fila */}
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          guia.status === 'Em execução' ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' :
                          guia.status === 'Pendente' ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400' :
                          guia.status === 'Pausado' ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400' :
                          'bg-slate-500/15 text-slate-500'
                        }`}>
                          {guia.status}
                        </span>
                      </td>

                      {/* Status do Registro */}
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          statusReg === 'CONCLUIDO' ? 'bg-emerald-500/20 text-emerald-600' :
                          statusReg === 'FECHADO_DIARIO' ? 'bg-indigo-500/20 text-indigo-600' :
                          statusReg === 'EM_ANDAMENTO' ? 'bg-cyan-500/20 text-cyan-600' :
                          'text-slate-400'
                        }`}>
                          {statusReg === 'CONCLUIDO' ? 'Concluído' :
                           statusReg === 'FECHADO_DIARIO' ? 'Diário Ativo' :
                           statusReg === 'EM_ANDAMENTO' ? 'Em Andamento' : 'Não Iniciado'}
                        </span>
                      </td>

                      {/* Observações */}
                      <td className="py-3 px-4 max-w-xs truncate text-slate-500 font-sans" title={guia.observacoes}>
                        {guia.observacoes || '—'}
                      </td>

                      {/* Botão de Ação */}
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSelecionarGuia(guia)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer shadow-xs active:scale-95 ${
                            isConcluidoReg
                              ? 'bg-slate-700 hover:bg-slate-600 text-white'
                              : reg
                              ? 'bg-cyan-600 hover:bg-cyan-500 text-white'
                              : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                          }`}
                        >
                          {isConcluidoReg ? 'Ver Registros' : reg ? 'Continuar' : 'Iniciar'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
