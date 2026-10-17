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
  // Setor Ativo — Padrão inicial: SELECAO (mostra exclusivamente os 4 cards visuais)
  const [activeSetor, setActiveSetor] = useState<'SELECAO' | SetorProdutividade>('SELECAO');
  const [hoveredSetor, setHoveredSetor] = useState<SetorProdutividade | null>(null);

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

  // =========================================================================
  // SE UM SETOR ESTIVER ATIVO: RENDERIZA EXCLUSIVAMENTE O SETOR COM O BOTÃO VOLTAR
  // =========================================================================
  if (activeSetor !== 'SELECAO') {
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
          {activeSetor === 'recebimento' && (
            <RecebimentoTab onVoltar={() => setActiveSetor('SELECAO')} />
          )}
          {activeSetor === 'rebeneficio' && (
            <RebeneficioTab onVoltar={() => setActiveSetor('SELECAO')} />
          )}
          {activeSetor === 'expedicao' && (
            <ExpedicaoTab onVoltar={() => setActiveSetor('SELECAO')} />
          )}
          {activeSetor === 'embalagem' && (
            <EmbalagemTab onVoltar={() => setActiveSetor('SELECAO')} />
          )}
        </ModuleContainer>
      </div>
    );
  }

  // =========================================================================
  // TELA INICIAL: SELEÇÃO DOS 4 CARDS (HUB OPERACIONAL LIMPO E ELEGANTE)
  // =========================================================================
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

        {/* Guia Visual de Orientação */}
        <div className="flex items-center justify-between px-1 pt-1">
          <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            Selecione o setor operacional para abrir os registros e apontamentos de chão de fábrica:
          </p>
        </div>

        {/* =========================================================================
            CARDS VISUAIS DOS SETORES (PADRÃO FILA DE MAQUINAÇÃO PARA O CHÃO DE FÁBRICA)
           ========================================================================= */}
        <div 
          onMouseLeave={() => setHoveredSetor(null)}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-6 items-stretch pt-2"
        >
          {setores.map((setor) => {
            const isHovered = hoveredSetor === setor.id;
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
                btnActive: 'bg-cyan-600 text-white shadow-md',
                btnHover: 'bg-cyan-600 text-white'
              },
              amber: {
                activeBorder: 'border-amber-500 dark:border-amber-400 ring-4 ring-amber-500/25',
                hoverBorder: 'hover:border-amber-400',
                iconActive: 'bg-amber-600 text-white border-amber-500',
                iconInactive: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
                badgeActive: 'bg-amber-600 text-white border-amber-500',
                category: 'text-amber-600 dark:text-amber-400',
                bgGlow: 'bg-gradient-to-br from-amber-500/[0.12] via-transparent to-transparent',
                btnActive: 'bg-amber-600 text-white shadow-md',
                btnHover: 'bg-amber-600 text-white'
              },
              emerald: {
                activeBorder: 'border-emerald-500 dark:border-emerald-400 ring-4 ring-emerald-500/25',
                hoverBorder: 'hover:border-emerald-400',
                iconActive: 'bg-emerald-600 text-white border-emerald-500',
                iconInactive: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
                badgeActive: 'bg-emerald-600 text-white border-emerald-500',
                category: 'text-emerald-600 dark:text-emerald-400',
                bgGlow: 'bg-gradient-to-br from-emerald-500/[0.12] via-transparent to-transparent',
                btnActive: 'bg-emerald-600 text-white shadow-md',
                btnHover: 'bg-emerald-600 text-white'
              },
              indigo: {
                activeBorder: 'border-indigo-500 dark:border-indigo-400 ring-4 ring-indigo-500/25',
                hoverBorder: 'hover:border-indigo-400',
                iconActive: 'bg-indigo-600 text-white border-indigo-500',
                iconInactive: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30',
                badgeActive: 'bg-indigo-600 text-white border-indigo-500',
                category: 'text-indigo-600 dark:text-indigo-400',
                bgGlow: 'bg-gradient-to-br from-indigo-500/[0.12] via-transparent to-transparent',
                btnActive: 'bg-indigo-600 text-white shadow-md',
                btnHover: 'bg-indigo-600 text-white'
              }
            }[setor.themeColor];

            return (
              <div
                key={setor.id}
                onClick={() => setActiveSetor(setor.id)}
                onMouseEnter={() => setHoveredSetor(setor.id)}
                onFocus={() => setHoveredSetor(setor.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setActiveSetor(setor.id); }}
                className={`group relative bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-2xl sm:rounded-3xl border-2 p-6 transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden focus:outline-none select-none ${
                  isHovered
                    ? `${corConfig.activeBorder} shadow-2xl -translate-y-2 scale-[1.015]`
                    : `border-slate-200/90 dark:border-slate-800 shadow-md ${corConfig.hoverBorder} hover:shadow-xl hover:-translate-y-1`
                }`}
              >
                {/* Efeito Glow Gradiente no Hover */}
                <div className={`absolute inset-0 ${corConfig.bgGlow} transition-opacity duration-200 ${
                  isHovered ? 'opacity-100' : 'opacity-0'
                }`}></div>

                <div className="relative z-10 space-y-4">
                  {/* Topo: Ícone e Badge do Setor */}
                  <div className="flex items-center justify-between">
                    <div className={`w-14 h-14 rounded-2xl border flex items-center justify-center transition-all duration-200 shadow-sm ${
                      isHovered
                        ? `${corConfig.iconActive} scale-105 shadow-md`
                        : corConfig.iconInactive
                    }`}>
                      <Icon size={26} />
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border transition-colors font-mono ${
                        isHovered
                          ? `${corConfig.badgeActive} shadow-xs`
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                      }`}>
                        {setor.setorNumero}
                      </span>
                    </div>
                  </div>

                  {/* Título e Categoria */}
                  <div>
                    <span className={`text-[10px] font-black uppercase tracking-widest block mb-1 ${corConfig.category}`}>
                      {setor.categoria}
                    </span>
                    <h3 className="text-2xl font-black text-slate-900 dark:text-slate-100 tracking-tight leading-tight">
                      {setor.nome}
                    </h3>
                    <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 mt-0.5">
                      {setor.subtitulo}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                      {setor.descricao}
                    </p>
                  </div>

                  {/* Detalhe Operacional */}
                  {setor.id === 'rebeneficio' && (
                    <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs font-bold text-amber-700 dark:text-amber-300 flex items-center justify-between font-mono">
                      <span>Fila de Maquinação:</span>
                      <span className="px-2 py-0.5 rounded-md bg-amber-500/20 font-black">
                        {rebeneficioGuiasCount} guias ativas
                      </span>
                    </div>
                  )}
                </div>

                {/* Rodapé: Botão de Ação */}
                <div className="relative z-10 pt-5 mt-5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                  <span className={`text-xs font-bold transition-colors ${
                    isHovered ? corConfig.category : 'text-slate-500 group-hover:text-slate-800 dark:group-hover:text-slate-200'
                  }`}>
                    Acessar {setor.nome}
                  </span>

                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all duration-200 ${
                    isHovered
                      ? corConfig.btnHover
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200'
                  }`}>
                    <ArrowRight size={16} className="group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </ModuleContainer>
    </div>
  );
};

export default ProdutividadeOperacionalModuleView;

