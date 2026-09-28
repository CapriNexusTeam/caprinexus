// src/components/logisticaArmazem/aiMonitor/components/AiMonitorMatrixCards.tsx
import React from 'react';
import { 
  Anchor, 
  FlaskConical, 
  Tag, 
  FileText, 
  Coffee, 
  Bug, 
  Boxes,
  Send,
  UserCheck
} from 'lucide-react';
import { ContratoLogistico, EtapaPendencia, ConfigMonitorLogistica } from '../types';

interface AiMonitorMatrixCardsProps {
  contratos: ContratoLogistico[];
  config: ConfigMonitorLogistica;
  etapaFiltro: EtapaPendencia | null;
  onSelectEtapa: (etapa: EtapaPendencia | null) => void;
  onOpenCobrancaModal: (etapa: EtapaPendencia) => void;
}

export const AiMonitorMatrixCards: React.FC<AiMonitorMatrixCardsProps> = ({
  contratos,
  config,
  etapaFiltro,
  onSelectEtapa,
  onOpenCobrancaModal
}) => {
  // Contadores por Etapa
  const counts = React.useMemo(() => {
    let booking = 0;
    let amostra = 0;
    let marcacao = 0;
    let si = 0;
    let cafe = 0;
    let fumigacao = 0;
    let estufagem = 0;

    contratos.forEach(c => {
      c.pendenciasAtivas.forEach(p => {
        if (p.etapa === 'booking') booking++;
        if (p.etapa === 'amostra') amostra++;
        if (p.etapa === 'marcacao') marcacao++;
        if (p.etapa === 'si') si++;
        if (p.etapa === 'cafe_pronto') cafe++;
        if (p.etapa === 'fumigacao') fumigacao++;
        if (p.etapa === 'estufagem') estufagem++;
      });
    });

    return { booking, amostra, marcacao, si, cafe, fumigacao, estufagem };
  }, [contratos]);

  const cards = [
    {
      etapa: 'booking' as EtapaPendencia,
      titulo: 'Booking',
      subtitulo: 'Confirmação de Praça',
      count: counts.booking,
      icon: Anchor,
      resp: config.responsaveis.booking,
      regra: 'Status Booking = Pendente',
      badgeColor: 'border-blue-500/40 text-blue-500'
    },
    {
      etapa: 'amostra' as EtapaPendencia,
      titulo: 'Amostras',
      subtitulo: 'Envio & Aprovação',
      count: counts.amostra,
      icon: FlaskConical,
      resp: config.responsaveis.amostra,
      regra: 'Status Amostra != Aprovada',
      badgeColor: 'border-indigo-500/40 text-indigo-500'
    },
    {
      etapa: 'marcacao' as EtapaPendencia,
      titulo: 'Marcação',
      subtitulo: 'Identificação de Sacaria',
      count: counts.marcacao,
      icon: Tag,
      resp: config.responsaveis.marcacao,
      regra: 'Status Marcação != Aprovado',
      badgeColor: 'border-amber-500/40 text-amber-500'
    },
    {
      etapa: 'si' as EtapaPendencia,
      titulo: 'SI (Instruções)',
      subtitulo: 'Shipping Instructions',
      count: counts.si,
      icon: FileText,
      resp: config.responsaveis.si,
      regra: 'SI = Aguardando',
      badgeColor: 'border-cyan-500/40 text-cyan-500'
    },
    {
      etapa: 'cafe_pronto' as EtapaPendencia,
      titulo: 'Café Pronto',
      subtitulo: 'Benefício & Preparação',
      count: counts.cafe,
      icon: Coffee,
      resp: config.responsaveis.cafe_pronto,
      regra: 'Cafe Pronto = Não',
      badgeColor: 'border-orange-500/40 text-orange-500'
    },
    {
      etapa: 'fumigacao' as EtapaPendencia,
      titulo: 'Fumigação',
      subtitulo: 'Laudo Fitossanitário',
      count: counts.fumigacao,
      icon: Bug,
      resp: config.responsaveis.fumigacao,
      regra: 'Fumigação = Pendente',
      badgeColor: 'border-purple-500/40 text-purple-500'
    },
    {
      etapa: 'estufagem' as EtapaPendencia,
      titulo: 'Estufagem',
      subtitulo: 'Ovação no Pátio',
      count: counts.estufagem,
      icon: Boxes,
      resp: config.responsaveis.estufagem,
      regra: 'Data Estufagem vencida',
      badgeColor: 'border-rose-500/40 text-rose-500'
    }
  ];

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-teal-500"></span>
          Matriz Operacional de Pendências (7 Etapas Homologadas)
        </h3>
        {etapaFiltro && (
          <button
            onClick={() => onSelectEtapa(null)}
            className="text-[11px] font-bold text-teal-600 dark:text-teal-400 hover:underline cursor-pointer"
          >
            Ver Todas as Etapas
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5 sm:gap-3">
        {cards.map(card => {
          const Icon = card.icon;
          const isSelected = etapaFiltro === card.etapa;
          const hasIssues = card.count > 0;

          return (
            <div
              key={card.etapa}
              className={`p-3 rounded-xl border transition-all flex flex-col justify-between relative ${
                isSelected
                  ? 'bg-teal-500/10 border-teal-500 shadow-md ring-2 ring-teal-500/30'
                  : hasIssues
                  ? 'bg-white dark:bg-slate-900/90 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  : 'bg-slate-50/70 dark:bg-slate-900/50 border-slate-200/60 dark:border-slate-800/60 opacity-80'
              }`}
            >
              <div>
                {/* Cabeçalho do Card */}
                <div className="flex items-center justify-between mb-2">
                  <div className={`p-1.5 rounded-lg ${hasIssues ? 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200' : 'text-slate-400'}`}>
                    <Icon size={16} />
                  </div>
                  <span 
                    onClick={() => onSelectEtapa(isSelected ? null : card.etapa)}
                    className={`text-xs font-mono font-black px-2 py-0.5 rounded-full cursor-pointer transition ${
                      hasIssues 
                        ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-700' 
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                    }`}
                    title="Clique para filtrar contratos desta etapa"
                  >
                    {card.count}
                  </span>
                </div>

                {/* Título e Subtítulo */}
                <h4 
                  onClick={() => onSelectEtapa(isSelected ? null : card.etapa)}
                  className="font-bold text-xs text-slate-900 dark:text-slate-100 cursor-pointer hover:text-teal-500 transition truncate"
                  title={card.titulo}
                >
                  {card.titulo}
                </h4>
                <p className="text-[10px] text-slate-400 truncate mt-0.5" title={card.regra}>
                  {card.subtitulo}
                </p>

                {/* Responsável */}
                <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                  <div className="min-w-0 flex-1">
                    <span className="text-[9px] text-slate-400 uppercase font-semibold block">Resp:</span>
                    <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 truncate block" title={card.resp?.nome}>
                      {card.resp?.nome || 'Não def.'}
                    </span>
                  </div>
                  
                  {/* Botão de Cobrança Rápida */}
                  {hasIssues && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenCobrancaModal(card.etapa);
                      }}
                      className="p-1 rounded bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 text-emerald-600 dark:text-emerald-400 transition cursor-pointer shrink-0 ml-1"
                      title={`Cobrar ${card.resp?.nome || 'responsável'} via WhatsApp / E-mail`}
                    >
                      <Send size={12} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
