import React, { useState } from 'react';
import {
  ParametrosConfig,
  RuaArmazem,
  RuaCalculada,
  SetorArmazem
} from '../types';
import { calcularRua } from '../calculations';
import { SETOR_COLORS } from '../constants';
import {
  MapPin,
  Info,
  ArrowRight,
  Boxes,
  Layers,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Flame,
  ShieldAlert,
  Compass,
  Maximize2
} from 'lucide-react';

interface MapaArmazemTabProps {
  ruas: RuaArmazem[];
  config: ParametrosConfig;
  onSelectRuaForEdit?: (rua: RuaCalculada) => void;
}

export const MapaArmazemTab: React.FC<MapaArmazemTabProps> = ({
  ruas,
  config,
  onSelectRuaForEdit
}) => {
  const [selectedRua, setSelectedRua] = useState<RuaCalculada | null>(null);
  const [highlightSetor, setHighlightSetor] = useState<SetorArmazem | 'TODOS'>('TODOS');

  const ruasCalculadas = ruas.map(r => calcularRua(r, config));

  const getRua = (codigo: string): RuaCalculada | undefined => {
    return ruasCalculadas.find(r => r.codigo === codigo || r.rua === codigo || r.id === codigo);
  };

  const renderRuaCell = (ruaItem: RuaCalculada) => {
    const isSelected = selectedRua?.id === ruaItem.id;
    const isFaded = highlightSetor !== 'TODOS' && ruaItem.setor !== highlightSetor;
    const setorCores = SETOR_COLORS[ruaItem.setor];

    let bgStyle = 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700';
    if (ruaItem.status === 'Crítico') {
      bgStyle = 'bg-rose-500 text-white border-rose-600 shadow-sm animate-pulse';
    } else if (ruaItem.status === 'Atenção') {
      bgStyle = 'bg-amber-400 dark:bg-amber-500 text-slate-950 border-amber-500 font-bold';
    } else if (ruaItem.status === 'Normal') {
      bgStyle = 'bg-blue-500 text-white border-blue-600';
    } else if (ruaItem.status === 'Apoio') {
      bgStyle = 'bg-slate-300 dark:bg-slate-700 text-slate-800 dark:text-slate-300 border-slate-400';
    }

    return (
      <button
        key={ruaItem.id}
        onClick={() => setSelectedRua(ruaItem)}
        className={`group relative p-1 text-[10px] font-mono font-bold rounded-lg border transition-all flex flex-col items-center justify-center cursor-pointer min-h-[36px] ${bgStyle} ${
          isSelected ? 'ring-2 ring-indigo-500 ring-offset-2 scale-105 z-10' : 'hover:scale-105'
        } ${isFaded ? 'opacity-25' : 'opacity-100'}`}
        title={`${ruaItem.codigo} (${ruaItem.rua}) - ${ruaItem.setor}: ${ruaItem.unidadesOcupadas}/${ruaItem.capacidadeUnidades} (${ruaItem.ocupacaoPercent}%)`}
      >
        <span className="leading-none">{ruaItem.codigo.replace('RUA-', '')}</span>
        {ruaItem.unidadesOcupadas > 0 && (
          <span className="text-[8px] opacity-90 leading-none mt-0.5">
            {ruaItem.ocupacaoPercent}%
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header com Legendas de Cores e Filtro Rápido */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <Compass size={22} className="text-emerald-500" />
              <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-wider">
                Planta Visual & Mapa Conceitual do Armazém
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Layout esquemático integrado das 255 posições de armazenagem e fluxo contínuo de café da Capricornio Coffees.
            </p>
          </div>

          {/* Filtro de Destaque por Setor */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Destacar:</span>
            <select
              value={highlightSetor}
              onChange={e => setHighlightSetor(e.target.value as any)}
              className="p-1.5 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-amber-500 outline-none cursor-pointer"
            >
              <option value="TODOS">Todos os Setores</option>
              <option value="Mercado Interno">Mercado Interno (A-H)</option>
              <option value="Exportação">Exportação (I-Z)</option>
              <option value="Estoque">Estoque (Bloco 1 & 2)</option>
              <option value="Recebimento">Recebimento</option>
              <option value="Café Certificado">Café Certificado (170-199)</option>
              <option value="Rebenefício">Rebenefício</option>
              <option value="Expedição">Expedição</option>
              <option value="Pulmão">Pulmão</option>
              <option value="Não Conformidade">Não Conformidade (Área Vermelha)</option>
              <option value="Embalagem">Embalagem (E01-E09)</option>
            </select>
          </div>
        </div>

        {/* Legenda Operacional de Cores */}
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="font-bold text-slate-400 uppercase text-[10px]">Status:</span>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-300" />
            <span className="text-slate-600 dark:text-slate-300">Vazio (0%)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-md bg-blue-500" />
            <span className="text-slate-600 dark:text-slate-300">Normal (&lt;80%)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-md bg-amber-400" />
            <span className="text-slate-600 dark:text-slate-300">Atenção (≥80%)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-md bg-rose-500" />
            <span className="text-slate-600 dark:text-slate-300">Crítico (≥95%)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-md bg-slate-300 dark:bg-slate-700" />
            <span className="text-slate-600 dark:text-slate-300">Apoio (E01-E09)</span>
          </div>
        </div>
      </div>

      {/* FLUXO LOGÍSTICO DO ARMAZÉM (DIAGRAMA SUPERIOR) */}
      <div className="bg-gradient-to-r from-teal-900 via-indigo-950 to-blue-900 text-white p-4 sm:p-5 rounded-2xl shadow-md border border-indigo-800/60">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm font-black">
          <div className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-xl backdrop-blur-sm">
            <span className="w-2 h-2 rounded-full bg-teal-400 animate-ping" />
            <span>1. RECEBIMENTO</span>
          </div>
          <ArrowRight size={16} className="text-teal-300 shrink-0" />
          <div className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-xl backdrop-blur-sm">
            <span>2. CLASSIFICAÇÃO & DEFINIÇÃO DE LIGA</span>
          </div>
          <ArrowRight size={16} className="text-indigo-300 shrink-0" />
          <div className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-xl backdrop-blur-sm">
            <span>3. REBENEFÍCIO / ESTOQUE</span>
          </div>
          <ArrowRight size={16} className="text-blue-300 shrink-0" />
          <div className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-xl backdrop-blur-sm">
            <span className="w-2 h-2 rounded-full bg-blue-400" />
            <span>4. EXPEDIÇÃO & EXPORTAÇÃO</span>
          </div>
        </div>
      </div>

      {/* PLANTA ESQUEMÁTICA DAS ZONAS DO ARMAZÉM */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Mapa / Layout Visual Principal (3 colunas) */}
        <div className="lg:col-span-3 space-y-6">
          {/* ZONA 1: APOIO, MERCADO INTERNO E EXPORTAÇÃO (PALLETIZADO) */}
          <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
              <h4 className="text-xs font-black uppercase text-slate-800 dark:text-slate-200 flex items-center gap-2">
                <Layers size={16} className="text-emerald-500" />
                Zona Palletizada & Apoio Operacional (253 Pallets + Apoio)
              </h4>
              <span className="text-[11px] text-slate-400">Mercado Interno (A-H), Exportação (I-Z), Apoio (E01-E09)</span>
            </div>

            {/* Apoio Embalagem (E01 a E09) */}
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase block mb-1.5">
                Embalagem / Materiais de Apoio (E01 a E09 — Sem café):
              </span>
              <div className="grid grid-cols-9 gap-1.5">
                {ruasCalculadas.filter(r => r.setor === 'Embalagem').map(renderRuaCell)}
              </div>
            </div>

            {/* Mercado Interno (Ruas A a H - 82 pallets) */}
            <div>
              <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase block mb-1.5">
                Mercado Interno (Ruas A a H — 82 pallets / 108,24 t):
              </span>
              <div className="grid grid-cols-8 gap-1.5">
                {ruasCalculadas.filter(r => r.setor === 'Mercado Interno').map(renderRuaCell)}
              </div>
            </div>

            {/* Exportação (Ruas I a Z - 171 pallets) */}
            <div>
              <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 uppercase block mb-1.5">
                Exportação (Ruas I a Z — 171 pallets / 225,72 t):
              </span>
              <div className="grid grid-cols-6 sm:grid-cols-9 lg:grid-cols-9 gap-1.5">
                {ruasCalculadas.filter(r => r.setor === 'Exportação').map(renderRuaCell)}
              </div>
            </div>
          </div>

          {/* ZONA 2: EXPEDIÇÃO, REBENEFÍCIO E RECEBIMENTO TRANSITÓRIO */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Expedição */}
            <div className="bg-sky-50/40 dark:bg-sky-950/20 p-4 rounded-2xl border border-sky-200 dark:border-sky-900/40 space-y-2">
              <div className="flex justify-between items-center text-xs font-bold text-sky-800 dark:text-sky-300">
                <span>Expedição (Docas)</span>
                <span>252 t</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {ruasCalculadas.filter(r => r.setor === 'Expedição').map(renderRuaCell)}
              </div>
            </div>

            {/* Rebenefício */}
            <div className="bg-indigo-50/40 dark:bg-indigo-950/20 p-4 rounded-2xl border border-indigo-200 dark:border-indigo-900/40 space-y-2">
              <div className="flex justify-between items-center text-xs font-bold text-indigo-800 dark:text-indigo-300">
                <span>Rebenefício (Liga/Moega)</span>
                <span>378 t</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {ruasCalculadas.filter(r => r.setor === 'Rebenefício').map(renderRuaCell)}
              </div>
            </div>

            {/* Recebimento Transitório */}
            <div className="bg-teal-50/40 dark:bg-teal-950/20 p-4 rounded-2xl border border-teal-200 dark:border-teal-900/40 space-y-2">
              <div className="flex justify-between items-center text-xs font-bold text-teal-800 dark:text-teal-300">
                <span>Recebimento Pátio</span>
                <span>189 t</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {ruasCalculadas.filter(r => r.codigo.startsWith('REC-')).map(renderRuaCell)}
              </div>
            </div>
          </div>

          {/* CORREDOR CENTRAL DE CIRCULAÇÃO DE EMPILHADEIRAS */}
          <div className="bg-slate-200 dark:bg-slate-800/80 p-2.5 rounded-xl border border-dashed border-slate-400 dark:border-slate-600 text-center text-[10px] font-black text-slate-600 dark:text-slate-300 uppercase tracking-widest">
            ⇄ Corredor & Fluxo Principal de Trânsito de Máquinas e Empilhadeiras ⇄
          </div>

          {/* ZONA 3: ESTOQUE BLOCO 1 (RUAS 1 A 46) */}
          <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
            <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-2">
              <h4 className="text-xs font-black uppercase text-amber-700 dark:text-amber-400 flex items-center gap-2">
                <Boxes size={16} />
                Estoque Bloco 1 (Ruas 1 a 46 — 495 quadrados / 1.485 bags / 2.227,5 t)
              </h4>
              <span className="text-[11px] text-slate-400">Armazenagem padrão em Big Bag 1.500kg</span>
            </div>
            <div className="grid grid-cols-6 sm:grid-cols-10 lg:grid-cols-12 gap-1.5">
              {ruasCalculadas.filter(r => {
                const num = parseInt(r.codigo.replace('RUA-', ''), 10);
                return num >= 1 && num <= 46;
              }).map(renderRuaCell)}
            </div>
          </div>

          {/* ZONA 4: RECEBIMENTO BLOCO 2 (RUAS 47 A 75) + RESERVADAS 76-77 */}
          <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
            <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-2">
              <h4 className="text-xs font-black uppercase text-teal-700 dark:text-teal-400 flex items-center gap-2">
                <Boxes size={16} />
                Recebimento Bloco 2 (Ruas 47 a 75 — 319 quadrados / 957 bags / 1.435,5 t)
              </h4>
              <span className="text-[11px] text-slate-400">Recepção de lotes pendentes</span>
            </div>
            <div className="grid grid-cols-6 sm:grid-cols-10 lg:grid-cols-10 gap-1.5">
              {ruasCalculadas.filter(r => {
                const num = parseInt(r.codigo.replace('RUA-', ''), 10);
                return num >= 47 && num <= 77;
              }).map(renderRuaCell)}
            </div>
          </div>

          {/* ZONA 5: ESTOQUE BLOCO 2 (RUAS 78 A 163 - GRANDE ARMAZENAGEM) */}
          <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
            <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-2">
              <h4 className="text-xs font-black uppercase text-amber-700 dark:text-amber-400 flex items-center gap-2">
                <Boxes size={16} />
                Estoque Bloco 2 (Ruas 78 a 163 — 1.032 quadrados / 3.096 bags / 4.644 t)
              </h4>
              <span className="text-[11px] text-slate-400">Principal pulmão de volume em Big Bags</span>
            </div>
            <div className="grid grid-cols-6 sm:grid-cols-10 lg:grid-cols-12 gap-1.5 max-h-[300px] overflow-y-auto p-1 scrollbar-hide">
              {ruasCalculadas.filter(r => {
                const num = parseInt(r.codigo.replace('RUA-', ''), 10);
                return num >= 78 && num <= 163;
              }).map(renderRuaCell)}
            </div>
          </div>

          {/* ZONA 6: PULMÃO, QUARENTENA/NÃO CONFORMIDADE E CAFÉ CERTIFICADO */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Pulmão (164-167) */}
            <div className="bg-violet-50/40 dark:bg-violet-950/20 p-4 rounded-2xl border border-violet-200 dark:border-violet-900/40 space-y-2">
              <div className="flex justify-between items-center text-xs font-bold text-violet-800 dark:text-violet-300">
                <span>Pulmão (164 a 167)</span>
                <span>216 t</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {ruasCalculadas.filter(r => {
                  const num = parseInt(r.codigo.replace('RUA-', ''), 10);
                  return num >= 164 && num <= 167;
                }).map(renderRuaCell)}
              </div>
            </div>

            {/* Quarentena / Não Conformidade (168-169 - Área Vermelha) */}
            <div className="bg-rose-50 dark:bg-rose-950/30 p-4 rounded-2xl border border-rose-300 dark:border-rose-800/80 space-y-2">
              <div className="flex justify-between items-center text-xs font-bold text-rose-800 dark:text-rose-300">
                <span className="flex items-center gap-1">
                  <ShieldAlert size={14} className="text-rose-600" />
                  Área Vermelha / Quarentena
                </span>
                <span>108 t</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {ruasCalculadas.filter(r => {
                  const num = parseInt(r.codigo.replace('RUA-', ''), 10);
                  return num >= 168 && num <= 169;
                }).map(renderRuaCell)}
              </div>
            </div>

            {/* Café Certificado (170-199) */}
            <div className="bg-purple-50/40 dark:bg-purple-950/20 p-4 rounded-2xl border border-purple-200 dark:border-purple-900/40 space-y-2">
              <div className="flex justify-between items-center text-xs font-bold text-purple-800 dark:text-purple-300">
                <span>Café Certificado (170 a 199)</span>
                <span>1.620 t</span>
              </div>
              <div className="grid grid-cols-6 gap-1 max-h-24 overflow-y-auto">
                {ruasCalculadas.filter(r => {
                  const num = parseInt(r.codigo.replace('RUA-', ''), 10);
                  return num >= 170 && num <= 199;
                }).map(renderRuaCell)}
              </div>
            </div>
          </div>
        </div>

        {/* Painel Lateral de Detalhes da Rua Selecionada (1 coluna) */}
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm sticky top-4">
            <h4 className="text-xs font-black uppercase text-slate-900 dark:text-white flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3 mb-3">
              <MapPin size={16} className="text-indigo-500" />
              Detalhes da Posição Selecionada
            </h4>

            {selectedRua ? (
              <div className="space-y-4 animate-fade-in">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xl font-black text-slate-900 dark:text-white">
                      {selectedRua.codigo}
                    </span>
                    <span className="text-xs text-slate-400 block">{selectedRua.rua}</span>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-black ${
                      selectedRua.status === 'Crítico'
                        ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                        : selectedRua.status === 'Atenção'
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        : selectedRua.status === 'Apoio'
                        ? 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300'
                        : selectedRua.status === 'Normal'
                        ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {selectedRua.status}
                  </span>
                </div>

                <div className="space-y-2 text-xs border-y border-slate-100 dark:border-slate-800 py-3">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Setor:</span>
                    <strong className="text-slate-800 dark:text-slate-200">{selectedRua.setor}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Bloco / Faixa:</span>
                    <strong className="text-slate-800 dark:text-slate-200">{selectedRua.blocoFaixa}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Tecnologia:</span>
                    <strong className="text-slate-800 dark:text-slate-200">{selectedRua.tecnologia}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Quadrados Demarcados:</span>
                    <strong className="text-slate-800 dark:text-slate-200">{selectedRua.quadrados}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Capacidade Nominal:</span>
                    <strong className="text-slate-800 dark:text-slate-200">{selectedRua.capacidadeUnidades} unid. ({selectedRua.capacidadeTon} t)</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Unidades Ocupadas:</span>
                    <strong className="text-amber-600 dark:text-amber-400">{selectedRua.unidadesOcupadas} unid. ({selectedRua.pesoOcupadoTon} t)</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Unidades Livres:</span>
                    <strong className="text-emerald-600 dark:text-emerald-400">{selectedRua.unidadesLivres} unid.</strong>
                  </div>
                  <div className="flex justify-between font-bold">
                    <span className="text-slate-500">Taxa de Ocupação:</span>
                    <span className="text-slate-900 dark:text-white">{selectedRua.ocupacaoPercent}%</span>
                  </div>
                </div>

                {selectedRua.loteAtual && (
                  <div className="bg-indigo-50 dark:bg-indigo-950/40 p-3 rounded-xl border border-indigo-200 dark:border-indigo-800 text-xs">
                    <span className="text-[10px] uppercase font-bold text-indigo-600 dark:text-indigo-400 block">Lote em Estoque:</span>
                    <div className="font-mono font-bold text-indigo-900 dark:text-indigo-200 mt-0.5">
                      {selectedRua.loteAtual}
                    </div>
                    {selectedRua.tipoCafe && (
                      <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-1">
                        {selectedRua.tipoCafe}
                      </div>
                    )}
                  </div>
                )}

                {selectedRua.observacao && (
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                    "{selectedRua.observacao}"
                  </div>
                )}
              </div>
            ) : (
              <div className="py-12 text-center text-slate-400 text-xs font-semibold">
                Clique em qualquer posição no mapa para inspecionar capacidade, lote e ocupação.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
