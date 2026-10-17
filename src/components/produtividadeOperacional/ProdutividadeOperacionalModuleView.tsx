// src/components/produtividadeOperacional/ProdutividadeOperacionalModuleView.tsx
// Módulo de Registro Operacional • Armazém
// Setores: Recebimento, Rebenefício, Expedição e Embalagem em Cards Visuais de Chão de Fábrica

import React, { useState, useMemo } from 'react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { 
  TrendingUp, 
  ArrowDownToLine, 
  Layers, 
  Truck, 
  Package,
  PackageCheck,
  ArrowRight,
  CheckCircle2
} from 'lucide-react';
import { SetorProdutividade } from './types';
import { GuiaRebeneficio } from '../classificacao/types';
import { loadStoredGuias, isMockGuia } from '../classificacao/mockData';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';

// Tabs dos Setores
import { RecebimentoTab } from './tabs/RecebimentoTab';
import { RebeneficioTab } from './tabs/RebeneficioTab';
import { ExpedicaoTab } from './tabs/ExpedicaoTab';
import { EmbalagemTab } from './tabs/EmbalagemTab';

interface SetorVisualCard {
  id: SetorProdutividade;
  nome: string;
  categoria: string;
  subtitulo: string;
  setorNumero: string;
  icon: React.ElementType;
  themeColor: 'cyan' | 'amber' | 'emerald' | 'indigo';
  descricao: string;
}

export const ProdutividadeOperacionalModuleView: React.FC = () => {
  // Setor Ativo — Padrão inicial: Rebenefício (foco principal do chão de fábrica) ou Recebimento
  const [activeSetor, setActiveSetor] = useState<SetorProdutividade>('rebeneficio');

  // Conexão passiva com guias da fila para indicador em tempo real no card de Rebenefício
  const { data: firestoreGuias } = useFirestoreCollection<GuiaRebeneficio>('rebeneficio_guias');
  const [localGuias] = useState<GuiaRebeneficio[]>(() => loadStoredGuias());

  const rebeneficioGuiasCount = useMemo(() => {
    const list = (firestoreGuias && firestoreGuias.length > 0) ? firestoreGuias : localGuias;
    return list.filter(g => !isMockGuia(g) && (g.status === 'Pendente' || g.status === 'Em execução' || g.status === 'Pausado')).length;
  }, [firestoreGuias, localGuias]);

  // Definição dos 4 Setores em Cards Visuais (Idêntico ao padrão da Fila de Maquinação)
  const setores: SetorVisualCard[] = [
    {
      id: 'recebimento',
      nome: 'Recebimento',
      setorNumero: 'Setor 01',
      categoria: 'Fluxo de Entrada',
      subtitulo: 'Descarregamento e Recepção',
      descricao: 'Recepção física, conferência de lotes e pesagens de entrada de café cru.',
      icon: Truck,
      themeColor: 'cyan'
    },
    {
      id: 'rebeneficio',
      nome: 'Rebenefício',
      setorNumero: 'Setor 02',
      categoria: 'Usinagem e Maquinação',
      subtitulo: 'Chão de Fábrica e PCP',
      descricao: 'Inspeções de linha, mesas densimétricas, selecionadoras, bags e fechamentos.',
      icon: Layers,
      themeColor: 'amber'
    },
    {
      id: 'expedicao',
      nome: 'Expedição',
      setorNumero: 'Setor 03',
      categoria: 'Fluxo de Saída',
      subtitulo: 'Embarque e Despacho',
      descricao: 'Conferência de saída, liberação veicular, carregamento e romaneios de envio.',
      icon: PackageCheck,
      themeColor: 'emerald'
    },
    {
      id: 'embalagem',
      nome: 'Embalagem',
      setorNumero: 'Setor 04',
      categoria: 'Ensaque e Big Bags',
      subtitulo: 'Paletização e Sacaria',
      descricao: 'Fracionamento em sacaria, envase de big bags, padronização e etiquetagem.',
      icon: Package,
      themeColor: 'indigo'
    }
  ];

  return (
    <div className="relative min-h-screen">
      {/* Background Exclusivo do Módulo Produtividade Operacional (35% Opacidade - Regra 3) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/boletim_producao_bg.jpg?v=1" 
          alt="Registro Operacional de Armazém" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-emerald-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        {/* Banner Oficial do Módulo */}
        <ModuleBanner
          title="REGISTRO OPERACIONAL"
          subtitle="Central de registros operacionais e chão de fábrica integrados às filas de movimentação do armazém."
          badgeText="Chão de Fábrica • Operações"
          icon={<TrendingUp size={24} />}
          themeColor="emerald"
          backgroundImage="/boletim_producao_bg.jpg?v=1"
        />

        {/* =========================================================================
            CARDS VISUAIS DOS SETORES (PADRÃO FILA DE MAQUINAÇÃO PARA O CHÃO DE FÁBRICA)
           ========================================================================= */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 items-stretch pt-1">
          {setores.map((setor) => {
            const isActive = activeSetor === setor.id;
            const Icon = setor.icon;

            // Cores dinâmicas para cada setor
            const corConfig = {
              cyan: {
                activeBorder: 'border-cyan-500 dark:border-cyan-400 ring-4 ring-cyan-500/25',
                hoverBorder: 'hover:border-cyan-400',
                iconActive: 'bg-cyan-600 text-white border-cyan-500',
                iconInactive: 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border-cyan-500/30',
                badgeActive: 'bg-cyan-600 text-white border-cyan-500',
                category: 'text-cyan-600 dark:text-cyan-400',
                bgGlow: 'bg-gradient-to-br from-cyan-500/[0.12] via-transparent to-transparent',
                btnActive: 'bg-cyan-600 text-white shadow-md'
              },
              amber: {
                activeBorder: 'border-amber-500 dark:border-amber-400 ring-4 ring-amber-500/25',
                hoverBorder: 'hover:border-amber-400',
                iconActive: 'bg-amber-600 text-white border-amber-500',
                iconInactive: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
                badgeActive: 'bg-amber-600 text-white border-amber-500',
                category: 'text-amber-600 dark:text-amber-400',
                bgGlow: 'bg-gradient-to-br from-amber-500/[0.12] via-transparent to-transparent',
                btnActive: 'bg-amber-600 text-white shadow-md'
              },
              emerald: {
                activeBorder: 'border-emerald-500 dark:border-emerald-400 ring-4 ring-emerald-500/25',
                hoverBorder: 'hover:border-emerald-400',
                iconActive: 'bg-emerald-600 text-white border-emerald-500',
                iconInactive: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
                badgeActive: 'bg-emerald-600 text-white border-emerald-500',
                category: 'text-emerald-600 dark:text-emerald-400',
                bgGlow: 'bg-gradient-to-br from-emerald-500/[0.12] via-transparent to-transparent',
                btnActive: 'bg-emerald-600 text-white shadow-md'
              },
              indigo: {
                activeBorder: 'border-indigo-500 dark:border-indigo-400 ring-4 ring-indigo-500/25',
                hoverBorder: 'hover:border-indigo-400',
                iconActive: 'bg-indigo-600 text-white border-indigo-500',
                iconInactive: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30',
                badgeActive: 'bg-indigo-600 text-white border-indigo-500',
                category: 'text-indigo-600 dark:text-indigo-400',
                bgGlow: 'bg-gradient-to-br from-indigo-500/[0.12] via-transparent to-transparent',
                btnActive: 'bg-indigo-600 text-white shadow-md'
              }
            }[setor.themeColor];

            return (
              <div
                key={setor.id}
                onClick={() => setActiveSetor(setor.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setActiveSetor(setor.id); }}
                className={`group relative bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-2xl sm:rounded-3xl border-2 p-5 transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden focus:outline-none select-none ${
                  isActive
                    ? `${corConfig.activeBorder} shadow-xl -translate-y-1.5 scale-[1.015]`
                    : `border-slate-200/90 dark:border-slate-800 shadow-sm ${corConfig.hoverBorder} hover:shadow-md hover:-translate-y-0.5`
                }`}
              >
                {/* Efeito Glow Gradiente quando Ativo */}
                <div className={`absolute inset-0 ${corConfig.bgGlow} transition-opacity duration-200 ${
                  isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-60'
                }`}></div>

                <div className="relative z-10 space-y-3.5">
                  {/* Topo: Ícone e Badge do Setor */}
                  <div className="flex items-center justify-between">
                    <div className={`w-12 h-12 rounded-xl border flex items-center justify-center transition-all duration-200 shadow-sm ${
                      isActive
                        ? `${corConfig.iconActive} scale-105 shadow-md`
                        : corConfig.iconInactive
                    }`}>
                      <Icon size={24} />
                    </div>

                    <div className="flex items-center gap-1.5">
                      {isActive && (
                        <span className="flex h-2 w-2 relative">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                        </span>
                      )}
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border transition-colors font-mono ${
                        isActive
                          ? `${corConfig.badgeActive} shadow-xs`
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                      }`}>
                        {setor.setorNumero}
                      </span>
                    </div>
                  </div>

                  {/* Título e Categoria */}
                  <div>
                    <span className={`text-[10px] font-black uppercase tracking-widest block mb-0.5 ${corConfig.category}`}>
                      {setor.categoria}
                    </span>
                    <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-100 tracking-tight leading-tight">
                      {setor.nome}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-snug line-clamp-2">
                      {setor.descricao}
                    </p>
                  </div>

                  {/* Detalhe Operacional */}
                  {setor.id === 'rebeneficio' && (
                    <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[11px] font-bold text-amber-700 dark:text-amber-300 flex items-center justify-between font-mono">
                      <span>Fila de Maquinação:</span>
                      <span className="px-1.5 py-0.2 rounded bg-amber-500/20 font-black">
                        {rebeneficioGuiasCount} guias ativas
                      </span>
                    </div>
                  )}
                </div>

                {/* Rodapé: Botão de Ação / Status */}
                <div className="relative z-10 pt-4 mt-4 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                  <span className={`text-xs font-bold transition-colors ${
                    isActive ? corConfig.category : 'text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300'
                  }`}>
                    {isActive ? 'Setor Ativo no Momento' : `Acessar ${setor.nome}`}
                  </span>

                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-200 ${
                    isActive
                      ? corConfig.btnActive
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 group-hover:translate-x-0.5'
                  }`}>
                    {isActive ? <CheckCircle2 size={16} /> : <ArrowRight size={14} />}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* =========================================================================
            CONTEÚDO DO SETOR SELECIONADO
           ========================================================================= */}
        <div className="mt-6">
          {activeSetor === 'recebimento' && <RecebimentoTab />}
          {activeSetor === 'rebeneficio' && <RebeneficioTab />}
          {activeSetor === 'expedicao' && <ExpedicaoTab />}
          {activeSetor === 'embalagem' && <EmbalagemTab />}
        </div>
      </ModuleContainer>
    </div>
  );
};

export default ProdutividadeOperacionalModuleView;

