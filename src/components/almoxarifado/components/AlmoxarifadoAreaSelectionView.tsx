// src/components/almoxarifado/components/AlmoxarifadoAreaSelectionView.tsx
// Tela Inicial Oficial de Seleção dos 3 Almoxarifados Independentes

import React, { useMemo } from 'react';
import { 
  Warehouse, 
  Package, 
  Briefcase, 
  ChevronRight, 
  ShieldCheck, 
  Lock, 
  Boxes, 
  AlertTriangle, 
  DollarSign, 
  Sparkles,
  Layers,
  ArrowRight
} from 'lucide-react';
import { AlmoxarifadoArea, AlmoxarifadoItem, AlmoxarifadoMovimentacao } from '../../../types/almoxarifadoTypes';
import { useAuth } from '../../../context/AuthContext';
import { hasPermission } from '../../../rbac';

interface AlmoxarifadoAreaSelectionViewProps {
  itens: AlmoxarifadoItem[];
  movimentacoes: AlmoxarifadoMovimentacao[];
  onSelectArea: (area: AlmoxarifadoArea) => void;
}

interface AreaCardDefinition {
  id: AlmoxarifadoArea;
  moduleId: 'almoxarifado_armazem' | 'almoxarifado_embalagem' | 'almoxarifado_administrativo';
  titulo: string;
  subtitulo: string;
  descricao: string;
  destaqueBadge: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  accentColor: {
    badge: string;
    iconBg: string;
    iconText: string;
    borderHover: string;
    borderActive: string;
    button: string;
    ring: string;
    gradient: string;
  };
  integradoOs: boolean;
  integradoPatrimonio: boolean;
}

const AREAS_CONFIG: AreaCardDefinition[] = [
  {
    id: 'armazem',
    moduleId: 'almoxarifado_armazem',
    titulo: 'Almoxarifado do Armazém',
    subtitulo: 'Manutenção, Peças e Máquinas',
    descricao: 'Gestão técnica de rolamentos, correias, motores, painéis elétricos, ferramentas e EPIs operacionais.',
    destaqueBadge: 'Integrado à O.S e Patrimônio',
    icon: Warehouse,
    accentColor: {
      badge: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20',
      iconBg: 'bg-rose-500/15 border-rose-500/30',
      iconText: 'text-rose-600 dark:text-rose-400',
      borderHover: 'hover:border-rose-500/50 hover:shadow-rose-500/10',
      borderActive: 'border-rose-500/40 ring-1 ring-rose-500/30',
      button: 'bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-500 hover:to-rose-600 shadow-rose-600/25',
      ring: 'group-hover:ring-rose-500/20',
      gradient: 'from-rose-500/5 to-transparent'
    },
    integradoOs: true,
    integradoPatrimonio: true
  },
  {
    id: 'embalagem',
    moduleId: 'almoxarifado_embalagem',
    titulo: 'Almoxarifado Embalagem',
    subtitulo: 'Sacarias, Fitas e Paletização',
    descricao: 'Estoque independente para sacos de café, big bags, fitas gomadas, filmes stretch, lacres e paletes.',
    destaqueBadge: 'Estoque Dedicado de Embalagens',
    icon: Package,
    accentColor: {
      badge: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
      iconBg: 'bg-amber-500/15 border-amber-500/30',
      iconText: 'text-amber-600 dark:text-amber-400',
      borderHover: 'hover:border-amber-500/50 hover:shadow-amber-500/10',
      borderActive: 'border-amber-500/40 ring-1 ring-amber-500/30',
      button: 'bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 shadow-amber-600/25',
      ring: 'group-hover:ring-amber-500/20',
      gradient: 'from-amber-500/5 to-transparent'
    },
    integradoOs: false,
    integradoPatrimonio: false
  },
  {
    id: 'administrativo',
    moduleId: 'almoxarifado_administrativo',
    titulo: 'Almoxarifado Administrativo',
    subtitulo: 'Escritório, TI e Suprimentos Prediais',
    descricao: 'Gestão exclusiva de papéis, toners, materiais de escritório, copa, descartáveis e limpeza predial.',
    destaqueBadge: 'Estoque Geral de Suprimentos',
    icon: Briefcase,
    accentColor: {
      badge: 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20',
      iconBg: 'bg-sky-500/15 border-sky-500/30',
      iconText: 'text-sky-600 dark:text-sky-400',
      borderHover: 'hover:border-sky-500/50 hover:shadow-sky-500/10',
      borderActive: 'border-sky-500/40 ring-1 ring-sky-500/30',
      button: 'bg-gradient-to-r from-sky-600 to-sky-700 hover:from-sky-500 hover:to-sky-600 shadow-sky-600/25',
      ring: 'group-hover:ring-sky-500/20',
      gradient: 'from-sky-500/5 to-transparent'
    },
    integradoOs: false,
    integradoPatrimonio: false
  }
];

export const AlmoxarifadoAreaSelectionView: React.FC<AlmoxarifadoAreaSelectionViewProps> = ({
  itens,
  movimentacoes,
  onSelectArea
}) => {
  const { user } = useAuth();

  // Métricas agregadas por Almoxarifado
  const areaStats = useMemo(() => {
    const stats: Record<AlmoxarifadoArea, { totalItens: number; saldoFisico: number; valorTotal: number; criticos: number }> = {
      armazem: { totalItens: 0, saldoFisico: 0, valorTotal: 0, criticos: 0 },
      embalagem: { totalItens: 0, saldoFisico: 0, valorTotal: 0, criticos: 0 },
      administrativo: { totalItens: 0, saldoFisico: 0, valorTotal: 0, criticos: 0 }
    };

    itens.forEach(it => {
      const area: AlmoxarifadoArea = it.area || 'armazem';
      const saldo = it.estoqueAtual ?? it.quantidade ?? 0;
      const custo = it.custoMedio || it.custoUnitario || 0;
      const min = it.estoqueMinimo || 0;

      if (!stats[area]) {
        stats[area] = { totalItens: 0, saldoFisico: 0, valorTotal: 0, criticos: 0 };
      }

      stats[area].totalItens += 1;
      stats[area].saldoFisico += saldo;
      stats[area].valorTotal += saldo * custo;
      if (saldo <= min) {
        stats[area].criticos += 1;
      }
    });

    return stats;
  }, [itens]);

  return (
    <div className="space-y-6">
      {/* Cabeçalho de Boas-Vindas e Explicação */}
      <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md p-6 sm:p-7 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="p-3.5 rounded-2xl bg-gradient-to-br from-rose-500/15 via-amber-500/15 to-sky-500/15 border border-slate-300/40 dark:border-slate-700/60 text-slate-800 dark:text-slate-100 shrink-0">
              <Boxes size={28} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                  Estrutura Multialmoxarifado
                </span>
                <span className="text-[11px] text-slate-400 font-medium hidden sm:inline">
                  • 3 Áreas de Estoque Independentes
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-1">
                Selecione o Almoxarifado para Acesso
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-3xl leading-relaxed">
                Cada almoxarifado opera com catálogo de itens, estoque físico, lançamentos de entrada e baixa, indicadores e relatórios completamente separados.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Grid Principal com os 3 Cards de Almoxarifado */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {AREAS_CONFIG.map((areaDef) => {
          const AreaIcon = areaDef.icon;
          const stats = areaStats[areaDef.id] || { totalItens: 0, saldoFisico: 0, valorTotal: 0, criticos: 0 };

          // Verificação de permissão específica da área
          const isAllowed = hasPermission(user, areaDef.moduleId, 'view') || 
            (areaDef.id === 'armazem' && hasPermission(user, 'almoxarifado', 'view'));

          return (
            <div
              key={areaDef.id}
              className={`group relative rounded-2xl border transition-all duration-300 flex flex-col justify-between overflow-hidden ${
                isAllowed
                  ? `bg-white/90 dark:bg-slate-900/90 border-slate-200/90 dark:border-slate-800/90 shadow-sm hover:shadow-xl ${areaDef.accentColor.borderHover} cursor-pointer`
                  : 'bg-slate-100/70 dark:bg-slate-950/40 border-slate-200/50 dark:border-slate-800/40 opacity-70 cursor-not-allowed'
              }`}
              onClick={() => {
                if (isAllowed) {
                  onSelectArea(areaDef.id);
                }
              }}
            >
              {/* Top Accent Gradient Background */}
              <div className={`absolute top-0 left-0 right-0 h-32 bg-gradient-to-b ${areaDef.accentColor.gradient} pointer-events-none`} />

              <div className="relative p-5 sm:p-6 space-y-4">
                {/* Header do Card */}
                <div className="flex items-start justify-between gap-3">
                  <div className={`p-3 rounded-2xl border ${areaDef.accentColor.iconBg} ${areaDef.accentColor.iconText} transition-transform duration-300 group-hover:scale-110 shadow-xs`}>
                    <AreaIcon size={24} />
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${areaDef.accentColor.badge}`}>
                      {areaDef.destaqueBadge}
                    </span>
                    {!isAllowed && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-300 dark:border-slate-700 flex items-center gap-1">
                        <Lock size={10} /> Sem Permissão
                      </span>
                    )}
                  </div>
                </div>

                {/* Título e Descrição */}
                <div>
                  <h3 className="text-lg font-black text-slate-900 dark:text-white group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors">
                    {areaDef.titulo}
                  </h3>
                  <div className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-0.5">
                    {areaDef.subtitulo}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-2.5 leading-relaxed line-clamp-3">
                    {areaDef.descricao}
                  </p>
                </div>

                {/* Badge de Integração */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800/60 flex items-center gap-2 text-[11px]">
                  {areaDef.integradoOs ? (
                    <span className="inline-flex items-center gap-1.5 font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/20">
                      <ShieldCheck size={13} />
                      Integrado com Ordem de Serviço e Patrimônio
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/60 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700/60">
                      Estoque operacional isolado (Sem vínculo com O.S)
                    </span>
                  )}
                </div>

                {/* Mini Indicadores em Tempo Real protegidos por autorização */}
                {isAllowed ? (
                  <div className="grid grid-cols-3 gap-2 pt-2">
                    <div className="bg-slate-50 dark:bg-slate-950/60 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-800/60 text-center">
                      <span className="text-[9px] uppercase font-bold text-slate-400 block tracking-wider">Itens</span>
                      <span className="text-sm font-black text-slate-800 dark:text-slate-200 font-mono">
                        {stats.totalItens}
                      </span>
                    </div>

                    <div className="bg-slate-50 dark:bg-slate-950/60 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-800/60 text-center">
                      <span className="text-[9px] uppercase font-bold text-slate-400 block tracking-wider">Críticos</span>
                      <span className={`text-sm font-black font-mono ${stats.criticos > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                        {stats.criticos}
                      </span>
                    </div>

                    <div className="bg-slate-50 dark:bg-slate-950/60 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-800/60 text-center">
                      <span className="text-[9px] uppercase font-bold text-slate-400 block tracking-wider">Valor</span>
                      <span className="text-xs font-black text-slate-800 dark:text-slate-200 font-mono block truncate" title={`R$ ${stats.valorTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}>
                        R$ {stats.valorTotal >= 1000 ? `${(stats.valorTotal / 1000).toFixed(1)}k` : stats.valorTotal.toFixed(0)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="pt-2">
                    <div className="bg-slate-100/90 dark:bg-slate-950/60 p-3 rounded-xl border border-slate-200/80 dark:border-slate-800/80 flex items-center justify-center gap-2 text-slate-500 dark:text-slate-400">
                      <Lock size={13} className="shrink-0 text-slate-400 dark:text-slate-500" />
                      <span className="text-[11px] font-semibold tracking-wide">
                        Indicadores restritos por controle de acesso
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Botão Inferior de Entrada */}
              <div className="p-4 sm:p-5 pt-0">
                <button
                  type="button"
                  disabled={!isAllowed}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isAllowed) onSelectArea(areaDef.id);
                  }}
                  className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    isAllowed
                      ? `${areaDef.accentColor.button} text-white shadow-md hover:scale-[1.01] active:scale-95`
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {isAllowed ? (
                    <>
                      <span>Acessar {areaDef.titulo}</span>
                      <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                    </>
                  ) : (
                    <>
                      <Lock size={13} />
                      <span>Acesso Não Autorizado</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
