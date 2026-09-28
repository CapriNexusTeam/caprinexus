import React from 'react';
import {
  BookOpen,
  Info,
  Layers,
  Boxes,
  Scale,
  ShieldCheck,
  AlertTriangle,
  FileSpreadsheet,
  Workflow,
  Sparkles,
  ArrowRight
} from 'lucide-react';

export const LeiaMeTab: React.FC = () => {
  return (
    <div className="space-y-8 animate-fade-in max-w-5xl mx-auto">
      {/* Header */}
      <div className="bg-gradient-to-r from-amber-900 via-amber-950 to-slate-900 text-white p-6 sm:p-8 rounded-2xl shadow-md border border-amber-800/40">
        <div className="flex items-center gap-3 mb-2">
          <BookOpen size={28} className="text-amber-400" />
          <h3 className="text-xl sm:text-2xl font-black uppercase tracking-wider">
            Documentação Operacional — Sistema LAG (Logística do Armazém)
          </h3>
        </div>
        <p className="text-sm text-amber-200/90 leading-relaxed max-w-3xl">
          Manual técnico de gestão de capacidade, slotting e fluxo operacional de café do armazém da <strong>Capricornio Coffees</strong>.
        </p>
      </div>

      {/* Grid de Seções Explicativas */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs sm:text-sm">
        {/* 1. O que é o Sistema */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
          <div className="flex items-center gap-2 font-black text-slate-900 dark:text-white uppercase">
            <span className="w-6 h-6 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 flex items-center justify-center text-xs font-black">
              1
            </span>
            Objetivo do Sistema
          </div>
          <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
            O <strong>LAG (Logística do Armazém)</strong> é o instrumento central de planejamento e slotting de café. Ele calcula, rua por rua (num total de 255 posições demarcadas no piso), quanto espaço existe nominalmente, quanto está ocupado e quanto espaço livre há disponível antes de uma nova carga dar entrada.
          </p>
        </div>

        {/* 2. Tecnologias de Armazenagem */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
          <div className="flex items-center gap-2 font-black text-slate-900 dark:text-white uppercase">
            <span className="w-6 h-6 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 flex items-center justify-center text-xs font-black">
              2
            </span>
            Tecnologias: Big Bags vs. Pallets
          </div>
          <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
            <strong>Big Bags (1.500 kg):</strong> Empilhamento padrão de 3 bags por quadrado demarcado no piso (4,5 t / quadrado). Totaliza 2.457 quadrados (7.371 bags = 11.056,5 t em estoque granel).<br />
            <strong>Pallets:</strong> 26 ruas com 253 pallets no total, divididos entre Mercado Interno (82 pallets) e Exportação (171 pallets).
          </p>
        </div>

        {/* 3. Regra dos Cenários de Pallet */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
          <div className="flex items-center gap-2 font-black text-slate-900 dark:text-white uppercase">
            <span className="w-6 h-6 rounded-full bg-indigo-100 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300 flex items-center justify-center text-xs font-black">
              3
            </span>
            Cenários 60 kg vs 30 kg (Atenção)
          </div>
          <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
            Os cenários de <strong>saca de 60 kg</strong> (22 sacas/pallet = 1.320 kg) e <strong>saca de 30 kg</strong> (25 sacas/pallet = 750 kg) são <strong>alternativas operacionais mutuamente exclusivas</strong> para a mesma área física de 253 pallets. <em>Eles nunca devem ser somados</em> na capacidade total.
          </p>
        </div>

        {/* 4. As 10 Zonas Operacionais */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
          <div className="flex items-center gap-2 font-black text-slate-900 dark:text-white uppercase">
            <span className="w-6 h-6 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 flex items-center justify-center text-xs font-black">
              4
            </span>
            Zonas e Áreas Críticas
          </div>
          <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
            • <strong>Café Certificado (Ruas 170 a 199):</strong> 1.620 t reservadas para cafés com selos (Rainforest, Orgânico, Fairtrade, UTZ).<br />
            • <strong>Não Conformidade / Quarentena (Ruas 168 e 169):</strong> 108 t destinadas a lotes reprovados no laudo ou em auditoria.<br />
            • <strong>Embalagem (E01 a E09):</strong> Área de apoio operacional e insumos, sem estoque de café.
          </p>
        </div>
      </div>

      {/* Tabela de Zonas e Capacidades */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        <h4 className="text-sm font-black uppercase text-slate-900 dark:text-white">
          Resumo de Engenharia das 10 Zonas do Armazém
        </h4>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold">
                <th className="p-2.5">Setor / Zona</th>
                <th className="p-2.5">Posições / Ruas</th>
                <th className="p-2.5">Tecnologia</th>
                <th className="p-2.5 text-right">Quadrados</th>
                <th className="p-2.5 text-right">Capacidade (t)</th>
                <th className="p-2.5">Função Operacional</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              <tr>
                <td className="p-2.5 font-bold">Mercado Interno</td>
                <td className="p-2.5">Ruas A a H</td>
                <td className="p-2.5">Pallet (82 pl)</td>
                <td className="p-2.5 text-right">N/A</td>
                <td className="p-2.5 text-right font-bold">108,24 t</td>
                <td className="p-2.5 text-slate-500">Sacas prontas para torrefadores nacionais</td>
              </tr>
              <tr>
                <td className="p-2.5 font-bold">Exportação</td>
                <td className="p-2.5">Ruas I a Z</td>
                <td className="p-2.5">Pallet (171 pl)</td>
                <td className="p-2.5 text-right">N/A</td>
                <td className="p-2.5 text-right font-bold">225,72 t</td>
                <td className="p-2.5 text-slate-500">Pallets com sacaria de exportação (juta/GrainPro)</td>
              </tr>
              <tr>
                <td className="p-2.5 font-bold">Estoque Bloco 1</td>
                <td className="p-2.5">Ruas 1 a 46</td>
                <td className="p-2.5">Big Bag (3/quad)</td>
                <td className="p-2.5 text-right">495</td>
                <td className="p-2.5 text-right font-bold">2.227,50 t</td>
                <td className="p-2.5 text-slate-500">Armazenagem padrão em big bags</td>
              </tr>
              <tr>
                <td className="p-2.5 font-bold">Recebimento Bloco 2</td>
                <td className="p-2.5">Ruas 47 a 75</td>
                <td className="p-2.5">Big Bag (3/quad)</td>
                <td className="p-2.5 text-right">319</td>
                <td className="p-2.5 text-right font-bold">1.435,50 t</td>
                <td className="p-2.5 text-slate-500">Entrada de lotes aguardando classificação</td>
              </tr>
              <tr>
                <td className="p-2.5 font-bold">Estoque Bloco 2</td>
                <td className="p-2.5">Ruas 78 a 163</td>
                <td className="p-2.5">Big Bag (3/quad)</td>
                <td className="p-2.5 text-right">1.032</td>
                <td className="p-2.5 text-right font-bold">4.644,00 t</td>
                <td className="p-2.5 text-slate-500">Grande pulmão de armazenagem de café bica corrida/preparado</td>
              </tr>
              <tr>
                <td className="p-2.5 font-bold">Pulmão</td>
                <td className="p-2.5">Ruas 164 a 167</td>
                <td className="p-2.5">Big Bag (3/quad)</td>
                <td className="p-2.5 text-right">48</td>
                <td className="p-2.5 text-right font-bold">216,00 t</td>
                <td className="p-2.5 text-slate-500">Alimentação rápida das moegas de rebenefício</td>
              </tr>
              <tr>
                <td className="p-2.5 font-bold text-rose-600">Não Conformidade</td>
                <td className="p-2.5">Ruas 168 e 169</td>
                <td className="p-2.5">Big Bag (3/quad)</td>
                <td className="p-2.5 text-right">24</td>
                <td className="p-2.5 text-right font-bold">108,00 t</td>
                <td className="p-2.5 text-slate-500">Quarentena / café com desvio de qualidade</td>
              </tr>
              <tr>
                <td className="p-2.5 font-bold text-purple-600">Café Certificado</td>
                <td className="p-2.5">Ruas 170 a 199</td>
                <td className="p-2.5">Big Bag (3/quad)</td>
                <td className="p-2.5 text-right">360</td>
                <td className="p-2.5 text-right font-bold">1.620,00 t</td>
                <td className="p-2.5 text-slate-500">Área segregada para cafés com rastreabilidade</td>
              </tr>
              <tr>
                <td className="p-2.5 font-bold">Rebenefício</td>
                <td className="p-2.5">REB-01 a REB-08</td>
                <td className="p-2.5">Big Bag (3/quad)</td>
                <td className="p-2.5 text-right">84</td>
                <td className="p-2.5 text-right font-bold">378,00 t</td>
                <td className="p-2.5 text-slate-500">Liga e preparo de blends para máquinas</td>
              </tr>
              <tr>
                <td className="p-2.5 font-bold">Expedição</td>
                <td className="p-2.5">EXP-01 a EXP-07</td>
                <td className="p-2.5">Big Bag (3/quad)</td>
                <td className="p-2.5 text-right">56</td>
                <td className="p-2.5 text-right font-bold">252,00 t</td>
                <td className="p-2.5 text-slate-500">Cargas liberadas para estufagem de contêineres</td>
              </tr>
              <tr>
                <td className="p-2.5 font-bold">Embalagem</td>
                <td className="p-2.5">E01 a E09</td>
                <td className="p-2.5">Apoio (sem café)</td>
                <td className="p-2.5 text-right">0</td>
                <td className="p-2.5 text-right font-bold">0,00 t</td>
                <td className="p-2.5 text-slate-500">Guarda de sacarias novas, fitas e insumos</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
