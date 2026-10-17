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
  RotateCcw 
} from 'lucide-react';
import { GuiaRebeneficio, GuiaStatus } from '../../classificacao/types';
import { loadStoredGuias, isMockGuia } from '../../classificacao/mockData';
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

export const RebeneficioTab: React.FC = () => {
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

  // Filtros de busca e status da fila
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Todos' | GuiaStatus>('Todos');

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

  // Consolidação das guias oficiais (Firestore com fallback no LocalStorage da Fila)
  const guiasConsolidadas = useMemo(() => {
    const rawList = (firestoreGuias && firestoreGuias.length > 0) ? firestoreGuias : localGuias;
    const reais = rawList.filter(g => !isMockGuia(g));
    // Ordena pela posição de sequência da Fila de Rebenefício
    return [...reais].sort((a, b) => (Number(a.ordem) || 9999) - (Number(b.ordem) || 9999));
  }, [firestoreGuias, localGuias]);

  // Mapa consolidado de registros operacionais (Firestore + LocalStorage)
  const mapaRegistros = useMemo(() => {
    const mapa: Record<string, RegistroOperacionalGuia> = { ...localRegistros };
    if (firestoreRegistros && firestoreRegistros.length > 0) {
      for (const reg of firestoreRegistros) {
        if (reg.guiaId) {
          mapa[reg.guiaId] = reg;
        }
      }
    }
    return mapa;
  }, [firestoreRegistros, localRegistros]);

  // Guias filtradas para exibição
  const guiasFiltradas = useMemo(() => {
    return guiasConsolidadas.filter(g => {
      const matchSearch = searchTerm === '' || 
        g.numeroGuia.toLowerCase().includes(searchTerm.toLowerCase()) ||
        g.depositante.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (g.observacoes && g.observacoes.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchStatus = statusFilter === 'Todos' || g.status === statusFilter;

      return matchSearch && matchStatus;
    });
  }, [guiasConsolidadas, searchTerm, statusFilter]);

  // Abertura e seleção da guia para iniciar apontamentos operacionais
  const handleSelecionarGuia = (guia: GuiaRebeneficio) => {
    let reg = mapaRegistros[guia.id];
    if (!reg) {
      // Cria a estrutura operacional inicial vinculada à guia da fila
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

  // Métricas rápidas da Fila de Rebenefício
  const totalGuias = guiasConsolidadas.length;
  const guiasComRegistroIniciado = guiasConsolidadas.filter(g => !!mapaRegistros[g.id]).length;
  const guiasConcluidas = guiasConsolidadas.filter(g => mapaRegistros[g.id]?.statusGeral === 'CONCLUIDO').length;
  const volumeTotalSacas = guiasConsolidadas.reduce((acc, g) => acc + (Number(g.quantidadeSacas) || 0), 0);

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

          <div className="flex items-center gap-2 text-xs font-mono font-bold text-slate-500 bg-slate-100 dark:bg-slate-800/80 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700">
            <User size={14} className="text-cyan-500" />
            <span>Operador: <strong>{currentUserName}</strong></span>
          </div>
        </div>
      </div>

      {/* =========================================================================
          2. PAINEL DE INDICADORES DA FILA DE REBENEFÍCIO
         ========================================================================= */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {/* Card 1: Guias na Sequência */}
        <div className="p-4 rounded-xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Guias na Fila</span>
            <Layers size={16} className="text-cyan-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
            {totalGuias} <span className="text-xs font-normal text-slate-400">guias</span>
          </div>
          <p className="text-[10px] text-slate-400">
            Programação oficial de maquinação
          </p>
        </div>

        {/* Card 2: Registros Iniciados */}
        <div className="p-4 rounded-xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Registros Iniciados</span>
            <PlayCircle size={16} className="text-amber-500" />
          </div>
          <div className="text-2xl font-black text-amber-600 dark:text-amber-400 font-mono">
            {guiasComRegistroIniciado} <span className="text-xs font-normal text-slate-400">guias</span>
          </div>
          <p className="text-[10px] text-slate-400">
            Em apontamento de chão de fábrica
          </p>
        </div>

        {/* Card 3: Concluídas no Chão de Fábrica */}
        <div className="p-4 rounded-xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Fechamento Final</span>
            <CheckCircle2 size={16} className="text-emerald-500" />
          </div>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
            {guiasConcluidas} <span className="text-xs font-normal text-slate-400">concluídas</span>
          </div>
          <p className="text-[10px] text-slate-400">
            Com balanço de massa encerrado
          </p>
        </div>

        {/* Card 4: Volume Total Programado */}
        <div className="p-4 rounded-xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Volume Programado</span>
            <Activity size={16} className="text-indigo-500" />
          </div>
          <div className="text-2xl font-black text-indigo-600 dark:text-indigo-400 font-mono">
            {volumeTotalSacas.toLocaleString('pt-BR')} <span className="text-xs font-normal text-slate-400">scs</span>
          </div>
          <p className="text-[10px] text-slate-400">
            Sacas totais da sequência atual
          </p>
        </div>
      </div>

      {/* =========================================================================
          3. BARRA DE FILTROS E BUSCA
         ========================================================================= */}
      <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        {/* Campo de Busca */}
        <div className="relative w-full sm:w-80">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por guia, cliente ou lote..."
            className="w-full pl-10 pr-4 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-cyan-500"
          />
        </div>

        {/* Filtro por Status da Programação da Fila */}
        <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 shrink-0">Status:</span>
          {(['Todos', 'Pendente', 'Em execução', 'Pausado', 'Concluído'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 cursor-pointer ${
                statusFilter === st
                  ? 'bg-cyan-600 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* =========================================================================
          4. LISTA DAS GUIAS DA FILA DE REBENEFÍCIO COM AÇÃO DE REGISTRO
         ========================================================================= */}
      <div className="space-y-3">
        {guiasFiltradas.length === 0 ? (
          <div className="p-12 text-center rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-dashed border-slate-200 dark:border-slate-800">
            <Layers size={40} className="mx-auto text-slate-300 dark:text-slate-600 mb-3" />
            <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              Nenhuma guia encontrada
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Verifique os filtros de busca ou cadastre novas guias na <strong>Fila de Maquinação e Operações</strong>.
            </p>
          </div>
        ) : (
          guiasFiltradas.map((guia, index) => {
            const reg = mapaRegistros[guia.id];
            const temRegistro = !!reg;
            const statusReg = reg?.statusGeral || 'NAO_INICIADO';
            const countBags = reg?.producao?.bags?.length || 0;
            const countParadas = reg?.paradas?.length || 0;
            const isConcluidoReg = statusReg === 'CONCLUIDO';
            const isRfa = !!(guia.certificado && /rfa|rainforest/i.test(guia.certificado));

            return (
              <div 
                key={guia.id}
                className="p-4 sm:p-5 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 hover:border-cyan-500/40 shadow-sm transition-all hover:shadow-md flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4"
              >
                {/* Informações da Guia da Fila */}
                <div className="flex items-start gap-3.5 w-full lg:w-auto">
                  {/* Posição na Sequência da Fila */}
                  <div className="w-12 h-12 rounded-xl bg-cyan-500/10 border border-cyan-500/25 flex flex-col items-center justify-center text-cyan-600 dark:text-cyan-400 shrink-0 font-mono">
                    <span className="text-[9px] uppercase font-bold text-slate-400">POS</span>
                    <span className="text-lg font-black leading-tight">#{guia.ordem || index + 1}</span>
                  </div>

                  <div className="space-y-1 w-full">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono font-black text-cyan-600 dark:text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded border border-cyan-500/20">
                        {guia.numeroGuia}
                      </span>

                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded font-mono ${
                        guia.status === 'Em execução' ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30' :
                        guia.status === 'Pausado' ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30' :
                        guia.status === 'Concluído' ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30' :
                        'bg-slate-500/15 text-slate-600 dark:text-slate-400 border border-slate-500/30'
                      }`}>
                        Fila: {guia.status}
                      </span>

                      {isRfa && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center gap-1 font-mono">
                          <ShieldCheck size={11} /> RFA
                        </span>
                      )}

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

                    <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white uppercase tracking-tight">
                      {guia.depositante}
                    </h3>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 font-mono">
                      <span>Volume Programado: <strong className="text-slate-800 dark:text-slate-200">{guia.quantidadeSacas?.toLocaleString('pt-BR') || 0} sacas</strong></span>
                      {guia.certificado && <span>Certificação: <strong className="text-slate-700 dark:text-slate-300">{guia.certificado}</strong></span>}
                      {guia.observacoes && (
                        <span className="text-slate-400 italic truncate max-w-xs font-sans" title={guia.observacoes}>
                          "{guia.observacoes}"
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Resumo Operacional e Botão de Ação */}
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
          })
        )}
      </div>
    </div>
  );
};
