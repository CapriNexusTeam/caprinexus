// src/components/produtividadeOperacional/components/GuiaAberturaCard.tsx
// Formulário e identificação da abertura do Registro Operacional da Guia
// Inclui instruções de maquinação, classificador (até 10 peneiras), mesas e Dashboard Operacional de Metas

import React, { useState, useMemo } from 'react';
import { 
  FileCheck2, 
  Save, 
  CheckCircle2, 
  Clock, 
  Sliders, 
  FileText,
  Plus,
  Edit3,
  X,
  Layers,
  ArrowRight,
  Check,
  Scale,
  Package,
  TrendingUp,
  Percent,
  AlertTriangle
} from 'lucide-react';
import { GuiaRebeneficio } from '../../classificacao/types';
import { 
  RegistroOperacionalGuia, 
  AberturaGuiaData,
  MesaEletronicaConfigItem
} from '../types';
import {
  DEFAULT_CLASSIFICADOR_PENEIRAS,
  DEFAULT_MESAS_ELETRONICAS,
  formatarNumeroGuiaComBarra
} from '../services/registroOperacionalService';

interface GuiaAberturaCardProps {
  guia: GuiaRebeneficio;
  registro: RegistroOperacionalGuia;
  currentUser: string;
  onSave: (dadosAbertura: AberturaGuiaData, liberarFormularios: boolean) => void;
}

export const GuiaAberturaCard: React.FC<GuiaAberturaCardProps> = ({
  guia,
  registro,
  currentUser,
  onSave
}) => {
  // Estado dos dados da Abertura
  const [formData, setFormData] = useState<AberturaGuiaData>({
    iniciado: true,
    dataHoraAbertura: registro.abertura.dataHoraAbertura || new Date().toISOString(),
    usuarioAbertura: registro.abertura.usuarioAbertura || currentUser,
    pesoReferenciaSacaKg: registro.abertura.pesoReferenciaSacaKg || 60,
    quantidadePrevistaSacas: registro.abertura.quantidadePrevistaSacas || guia.quantidadeSacas || 0,
    guiaServicoFormatada: registro.abertura.guiaServicoFormatada || formatarNumeroGuiaComBarra(guia.numeroGuia),
    certificadoRfaConfirmado: registro.certificacaoRfa || registro.abertura.certificadoRfaConfirmado,
    
    // Instruções Operacionais de Maquinação
    instrucoesMaquinacao: registro.abertura.instrucoesMaquinacao || (guia.observacoes ? `Observações da fila: ${guia.observacoes}` : 'Processamento padrão de rebenefício. Atentar para corte de peneiras e regulagem das mesas densimétricas conforme instrução técnica.'),

    // Peneiras Alvo do Classificador (Até 10 peneiras)
    classificadorPeneirasAlvo: registro.abertura.classificadorPeneirasAlvo && registro.abertura.classificadorPeneirasAlvo.length > 0
      ? [...registro.abertura.classificadorPeneirasAlvo]
      : [...DEFAULT_CLASSIFICADOR_PENEIRAS],

    // Mesas Densimétricas e Eletrônicas (Até 10 peneiras)
    mesasEletronicas: registro.abertura.mesasEletronicas && registro.abertura.mesasEletronicas.length > 0
      ? [...registro.abertura.mesasEletronicas]
      : DEFAULT_MESAS_ELETRONICAS.map(m => ({ ...m })),

    peneirasAlvo: registro.abertura.peneirasAlvo?.length ? registro.abertura.peneirasAlvo : ['17/18', '16', '15', '14', 'MK', '12/13', 'Fundo'],
    distribuicaoPercentualPrevista: registro.abertura.distribuicaoPercentualPrevista || {},
    statusAbertura: registro.abertura.statusAbertura || 'RASCUNHO'
  });

  // Controle do Pop-up Modal de Parâmetros e Instruções
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [modalTab, setModalTab] = useState<'instrucoes' | 'classificador' | 'mesas'>('instrucoes');

  // Estado temporário do modal para permitir cancelar ou confirmar
  const [tempData, setTempData] = useState<AberturaGuiaData>(formData);

  const isLiberado = formData.statusAbertura === 'LIBERADO';
  const pesoRef = formData.pesoReferenciaSacaKg > 0 ? formData.pesoReferenciaSacaKg : 60;
  const volumePrevistoSacas = formData.quantidadePrevistaSacas || guia.quantidadeSacas || 0;
  const limiteQuebraKg = Number(((volumePrevistoSacas * pesoRef * 0.23) / 100).toFixed(2));

  // Abrir o modal sincronizado com os dados atuais
  const handleOpenModal = () => {
    // Garante que o array tenha até 10 posições
    const penList = [...(formData.classificadorPeneirasAlvo || DEFAULT_CLASSIFICADOR_PENEIRAS)];
    while (penList.length < 10) penList.push('-');

    const mesasList = [...(formData.mesasEletronicas || DEFAULT_MESAS_ELETRONICAS)];
    while (mesasList.length < 10) mesasList.push({ peneira: '-', tipoMesa: '-', tipoEletronica: '-' });

    setTempData({
      ...formData,
      classificadorPeneirasAlvo: penList.slice(0, 10),
      mesasEletronicas: mesasList.slice(0, 10)
    });
    setIsModalOpen(true);
  };

  // Confirmar e salvar alterações feitas no modal
  const handleConfirmModal = () => {
    setFormData(tempData);
    setIsModalOpen(false);
    onSave(tempData, false);
  };

  // Salvar rascunho ou liberar formulários
  const handleSalvar = (liberar: boolean) => {
    const atualizado: AberturaGuiaData = {
      ...formData,
      statusAbertura: liberar ? 'LIBERADO' : 'RASCUNHO'
    };
    setFormData(atualizado);
    onSave(atualizado, liberar);
  };

  // =========================================================================
  // DADOS EM TEMPO REAL PARA O DASHBOARD OPERACIONAL DE PENEIRAS
  // =========================================================================
  const bags = registro.producao?.bags || [];
  
  // Agrupamento dos bags por peneira
  const producaoPorPeneira = useMemo(() => {
    const mapa: Record<string, { bags: number; sacas: number; pesoKg: number }> = {};
    for (const b of bags) {
      const pen = (b.peneira || 'Geral').trim();
      if (!mapa[pen]) mapa[pen] = { bags: 0, sacas: 0, pesoKg: 0 };
      mapa[pen].bags += 1;
      mapa[pen].pesoKg += Number(b.pesoKg) || 0;
      mapa[pen].sacas += Number(b.sacasEquivalentes) || (b.pesoKg / pesoRef);
    }
    return mapa;
  }, [bags, pesoRef]);

  // Totais globais já produzidos
  const totalBagsProduzidos = bags.length;
  const totalKgProduzidos = bags.reduce((acc, b) => acc + (Number(b.pesoKg) || 0), 0);
  const totalSacasProduzidas = Number((totalKgProduzidos / pesoRef).toFixed(2));
  const percentualConclusaoGeral = volumePrevistoSacas > 0 ? Math.min(100, Number(((totalSacasProduzidas / volumePrevistoSacas) * 100).toFixed(1))) : 0;
  const saldoRestanteSacas = Math.max(0, Number((volumePrevistoSacas - totalSacasProduzidas).toFixed(2)));

  // Quebras totais apontadas
  const perdasRegistradasKg = (registro.quebrasPerdas?.itens || []).reduce((acc, item) => acc + (Number(item.pesoKg) || 0), 0);
  const perdasPercentual = (volumePrevistoSacas * pesoRef) > 0 ? Number(((perdasRegistradasKg / (volumePrevistoSacas * pesoRef)) * 100).toFixed(3)) : 0;

  // Lista normalizada das 10 peneiras para exibição e metas
  const peneirasDetalhadas = useMemo(() => {
    const lista = formData.classificadorPeneirasAlvo && formData.classificadorPeneirasAlvo.length > 0 
      ? formData.classificadorPeneirasAlvo 
      : DEFAULT_CLASSIFICADOR_PENEIRAS;

    return lista.slice(0, 10).map((item, idx) => {
      const posStr = `${idx + 1}ª Peneira`;
      if (!item || item.trim() === '-') {
        return {
          posicao: posStr,
          raw: '-',
          nomePeneira: '-',
          percentualEsperado: 0,
          sacasEsperadas: 0,
          sacasProduzidas: 0,
          bagsCount: 0,
          pesoKg: 0,
          percentualAtingido: 0,
          status: 'INATIVO' as const
        };
      }

      // Extrai nome e percentual (ex: "17/18 - 30%" -> nome: "17/18", percentual: 30)
      let nomePeneira = item.trim();
      let percentualEsperado = 0;
      const match = item.match(/^(.+?)\s*-\s*(\d+(?:[.,]\d+)?)\s*%/);
      if (match) {
        nomePeneira = match[1].trim();
        percentualEsperado = parseFloat(match[2].replace(',', '.'));
      } else {
        const simpleMatch = item.match(/(\d+(?:[.,]\d+)?)\s*%/);
        if (simpleMatch) {
          percentualEsperado = parseFloat(simpleMatch[1].replace(',', '.'));
        }
      }

      const sacasEsperadas = volumePrevistoSacas > 0 && percentualEsperado > 0 
        ? Number(((volumePrevistoSacas * percentualEsperado) / 100).toFixed(1))
        : 0;

      // Busca na produção por correspondência exata ou parcial do nome
      let sacasProduzidas = 0;
      let bagsCount = 0;
      let pesoKg = 0;

      for (const [penBag, dados] of Object.entries(producaoPorPeneira)) {
        if (
          penBag.toLowerCase() === nomePeneira.toLowerCase() ||
          penBag.toLowerCase().includes(nomePeneira.toLowerCase()) ||
          nomePeneira.toLowerCase().includes(penBag.toLowerCase())
        ) {
          sacasProduzidas += dados.sacas;
          bagsCount += dados.bags;
          pesoKg += dados.pesoKg;
        }
      }

      sacasProduzidas = Number(sacasProduzidas.toFixed(1));

      const percentualAtingido = sacasEsperadas > 0 
        ? Math.round((sacasProduzidas / sacasEsperadas) * 100)
        : (sacasProduzidas > 0 ? 100 : 0);

      const status = sacasProduzidas >= sacasEsperadas && sacasEsperadas > 0
        ? ('CONCLUIDO' as const)
        : sacasProduzidas > 0
        ? ('EM_ANDAMENTO' as const)
        : ('PENDENTE' as const);

      return {
        posicao: posStr,
        raw: item,
        nomePeneira,
        percentualEsperado,
        sacasEsperadas,
        sacasProduzidas,
        bagsCount,
        pesoKg,
        percentualAtingido,
        status
      };
    });
  }, [formData.classificadorPeneirasAlvo, volumePrevistoSacas, producaoPorPeneira]);

  return (
    <div className="w-full flex flex-col space-y-6">
      {/* =========================================================================
          1. BARRA DE AÇÕES PRINCIPAIS DA ABERTURA
         ========================================================================= */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-cyan-500/25 shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20 font-mono">
              ETAPA 01 • ABERTURA OPERACIONAL
            </span>
            <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded font-mono ${
              isLiberado
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
            }`}>
              {isLiberado ? 'LIBERADO PARA LINHA' : 'RASCUNHO EM PREENCHIMENTO'}
            </span>
          </div>
          <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight mt-1">
            Instruções Operacionais e Parâmetros da Guia {formData.guiaServicoFormatada || guia.numeroGuia}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Defina as instruções de maquinação, peneiras do classificador e regulagens das mesas para a equipe de linha.
          </p>
        </div>

        {/* Botão de + para abrir a aba pop-up e botões de ação */}
        <div className="flex items-center gap-2.5 w-full sm:w-auto flex-wrap">
          <button
            type="button"
            onClick={handleOpenModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-black uppercase tracking-wider transition-all cursor-pointer shadow-md active:scale-95"
            title="Abrir formulário pop-up para preencher instruções e detalhes técnicos"
          >
            <Plus size={16} />
            <span>Preencher Instruções e Parâmetros</span>
          </button>

          <button
            type="button"
            onClick={() => handleSalvar(false)}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer active:scale-95 shadow-xs"
          >
            <Save size={14} />
            <span>Salvar Rascunho</span>
          </button>

          <button
            type="button"
            onClick={() => handleSalvar(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase tracking-wider transition-all cursor-pointer shadow-md active:scale-95"
          >
            <CheckCircle2 size={15} />
            <span>{isLiberado ? 'Atualizar e Manter Liberado' : 'Salvar e Liberar para Linha'}</span>
          </button>
        </div>
      </div>

      {/* =========================================================================
          2. INSTRUÇÕES OPERACIONAIS DE MAQUINAÇÃO (CARD LIMPO QUE EXPANDE PARA BAIXO)
         ========================================================================= */}
      <div className="w-full rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400">
              <FileText size={20} />
            </div>
            <div>
              <h4 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight">
                Instruções Operacionais de Maquinação
              </h4>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">
                Diretrizes Técnicas de Processamento do Lote
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold transition-all cursor-pointer"
          >
            <Edit3 size={13} />
            <span>Editar Instruções</span>
          </button>
        </div>

        {/* Texto Amplo das Instruções de Maquinação */}
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800/80 text-sm leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap font-sans">
          {formData.instrucoesMaquinacao || 'Nenhuma instrução específica informada. Processamento padrão de rebenefício.'}
        </div>

        <div className="text-[11px] text-slate-400 flex flex-wrap items-center justify-between border-t border-slate-100 dark:border-slate-800/80 pt-2.5 gap-2 font-mono">
          <span>Responsável pelo Registro: <strong className="text-slate-700 dark:text-slate-300">{formData.usuarioAbertura}</strong></span>
          {guia.aspecto && (
            <span>Padrão de Aspecto: <strong className="text-amber-500 dark:text-amber-400 font-bold">{guia.aspecto}</strong></span>
          )}
          <span>Abertura da Guia: <strong className="text-slate-700 dark:text-slate-300">{new Date(formData.dataHoraAbertura).toLocaleDateString('pt-BR')}</strong></span>
        </div>
      </div>

      {/* =========================================================================
          3. PADRÕES REGULATÓRIOS: CLASSIFICADOR (ATÉ 10 PENEIRAS) E MESAS
         ========================================================================= */}
      <div className="w-full rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-600 dark:text-cyan-400">
              <Sliders size={20} />
            </div>
            <div>
              <h4 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight">
                Padrões Regulatórios do Classificador e Mesas
              </h4>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">
                Até 10 posições ordenadas de cima para baixo
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer"
          >
            <Edit3 size={13} />
            <span>Editar Padrões (1ª a 10ª)</span>
          </button>
        </div>

        {/* 3.1 Classificador: 10 Peneiras Ordenadas */}
        <div className="space-y-2.5">
          <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 block font-mono">
            Classificador • 10 Peneiras Alvo (Ordem de Cima para Baixo):
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2">
            {peneirasDetalhadas.map((item, idx) => (
              <div 
                key={idx}
                className={`p-2.5 rounded-xl border text-center space-y-1 transition-all ${
                  item.raw !== '-'
                    ? 'bg-slate-50 dark:bg-slate-950/60 border-cyan-500/25'
                    : 'bg-slate-50/50 dark:bg-slate-950/30 border-slate-200 dark:border-slate-800/60 opacity-60'
                }`}
              >
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block font-mono">
                  {idx + 1}ª Peneira
                </span>
                <span className="text-xs font-black text-cyan-600 dark:text-cyan-400 font-mono block truncate">
                  {item.raw || '-'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 3.2 Mesa Densimétrica e Selecionadoras Eletrônicas */}
        <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 block font-mono">
            Regulagem de Cortes: Mesa Densimétrica e Selecionadoras Eletrônicas (Até 10 Cortes):
          </span>
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-xs text-center border-collapse">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 font-mono">
                  <th className="p-2.5 text-left rounded-l-xl font-black uppercase">Equipamento / Regra</th>
                  {(formData.mesasEletronicas || DEFAULT_MESAS_ELETRONICAS).slice(0, 10).map((item, idx) => (
                    <th key={idx} className="p-2 font-black uppercase text-cyan-600 dark:text-cyan-400 whitespace-nowrap">
                      {idx + 1}ª ({item.peneira})
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                <tr>
                  <td className="p-2.5 text-left font-bold text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    Mesa Densimétrica <span className="text-[10px] text-slate-400">(TIPO X - 1) =</span>
                  </td>
                  {(formData.mesasEletronicas || DEFAULT_MESAS_ELETRONICAS).slice(0, 10).map((item, idx) => (
                    <td key={idx} className="p-2 font-black text-slate-900 dark:text-white">
                      <span className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-[11px]">
                        {item.tipoMesa || '-'}
                      </span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-2.5 text-left font-bold text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    Selecionadoras Eletrônicas <span className="text-[10px] text-slate-400">(TIPO) =</span>
                  </td>
                  {(formData.mesasEletronicas || DEFAULT_MESAS_ELETRONICAS).slice(0, 10).map((item, idx) => (
                    <td key={idx} className="p-2 font-black text-slate-900 dark:text-white">
                      <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-[11px]">
                        {item.tipoEletronica || '-'}
                      </span>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* =========================================================================
          4. DASHBOARD OPERACIONAL DE METAS E ACOMPANHAMENTO DAS PENEIRAS EM TEMPO REAL
         ========================================================================= */}
      <div className="w-full rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-cyan-500/30 p-5 sm:p-6 shadow-md space-y-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <TrendingUp size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 font-mono">
                  DASHBOARD OPERACIONAL
                </span>
                <span className="text-[10px] font-bold text-slate-400 font-mono">
                  Atualização Dinâmica de Chão de Fábrica
                </span>
              </div>
              <h4 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight mt-0.5">
                Metas e Acompanhamento da Produção por Peneira
              </h4>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-mono font-bold text-slate-500">
            <span>Guia: <strong>{guia.numeroGuia}</strong></span>
            <span>•</span>
            <span>Volume: <strong className="text-cyan-600 dark:text-cyan-400">{volumePrevistoSacas.toLocaleString('pt-BR')} scs</strong></span>
          </div>
        </div>

        {/* Cards Resumo de Desempenho Global da Linha */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800/80 space-y-1">
            <span className="text-[10px] font-bold uppercase text-slate-400">Volume Produzido</span>
            <div className="text-xl font-black text-slate-900 dark:text-white font-mono">
              {totalSacasProduzidas.toLocaleString('pt-BR')} <span className="text-xs font-normal text-slate-400">scs</span>
            </div>
            <div className="w-full bg-slate-200 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden mt-1">
              <div 
                className="bg-cyan-500 h-full rounded-full transition-all duration-500"
                style={{ width: `${percentualConclusaoGeral}%` }}
              />
            </div>
            <p className="text-[10px] text-cyan-600 dark:text-cyan-400 font-mono">{percentualConclusaoGeral}% do previsto concluído</p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800/80 space-y-1">
            <span className="text-[10px] font-bold uppercase text-slate-400">Bags Aferidos</span>
            <div className="text-xl font-black text-cyan-600 dark:text-cyan-400 font-mono">
              {totalBagsProduzidos} <span className="text-xs font-normal text-slate-400">bags</span>
            </div>
            <p className="text-[11px] text-slate-500 font-mono">{totalKgProduzidos.toLocaleString('pt-BR')} kg pesados</p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800/80 space-y-1">
            <span className="text-[10px] font-bold uppercase text-slate-400">Saldo a Processar</span>
            <div className="text-xl font-black text-amber-600 dark:text-amber-400 font-mono">
              {saldoRestanteSacas.toLocaleString('pt-BR')} <span className="text-xs font-normal text-slate-400">scs</span>
            </div>
            <p className="text-[11px] text-slate-500 font-mono">Aguardando ensaque</p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800/80 space-y-1">
            <span className="text-[10px] font-bold uppercase text-slate-400">Tolerância de Quebra (0,23%)</span>
            <div className="text-xl font-black font-mono text-slate-900 dark:text-white">
              {limiteQuebraKg} <span className="text-xs font-normal text-slate-400">kg máx</span>
            </div>
            <p className={`text-[11px] font-mono font-bold ${
              perdasRegistradasKg <= limiteQuebraKg ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
            }`}>
              {perdasRegistradasKg} kg apontados ({perdasPercentual}%)
            </p>
          </div>
        </div>

        {/* Tabela de Acompanhamento das Metas por Peneira */}
        <div className="space-y-2">
          <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 block font-mono">
            Acompanhamento em Tempo Real por Peneira:
          </span>
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-950/40 text-slate-500 font-mono uppercase text-[10px]">
                  <th className="py-2.5 px-3">Posição</th>
                  <th className="py-2.5 px-3">Peneira Alvo</th>
                  <th className="py-2.5 px-3 text-center">% Esperado</th>
                  <th className="py-2.5 px-3 text-right">Meta (Sacas)</th>
                  <th className="py-2.5 px-3 text-right">Produzido (Sacas)</th>
                  <th className="py-2.5 px-3 text-center">Bags</th>
                  <th className="py-2.5 px-4 text-center">Progresso (%)</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-mono">
                {peneirasDetalhadas.filter(p => p.raw !== '-').map((item, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-2.5 px-3 font-bold text-slate-400">{item.posicao}</td>
                    <td className="py-2.5 px-3 font-black text-slate-900 dark:text-white">{item.nomePeneira}</td>
                    <td className="py-2.5 px-3 text-center text-slate-600 dark:text-slate-300">
                      {item.percentualEsperado > 0 ? `${item.percentualEsperado}%` : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-slate-700 dark:text-slate-300">
                      {item.sacasEsperadas > 0 ? `${item.sacasEsperadas.toLocaleString('pt-BR')} scs` : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-black text-cyan-600 dark:text-cyan-400">
                      {item.sacasProduzidas > 0 ? `${item.sacasProduzidas.toLocaleString('pt-BR')} scs` : '0 scs'}
                    </td>
                    <td className="py-2.5 px-3 text-center font-bold text-slate-600 dark:text-slate-400">
                      {item.bagsCount} un
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="w-full flex items-center gap-2">
                        <div className="flex-1 bg-slate-200 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                          <div 
                            className={`h-full rounded-full transition-all duration-500 ${
                              item.percentualAtingido >= 100 
                                ? 'bg-emerald-500' 
                                : item.percentualAtingido > 0 
                                ? 'bg-cyan-500' 
                                : 'bg-transparent'
                            }`}
                            style={{ width: `${Math.min(100, item.percentualAtingido)}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-black w-10 text-right">
                          {item.percentualAtingido}%
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                        item.status === 'CONCLUIDO'
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                          : item.status === 'EM_ANDAMENTO'
                          ? 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-400 border border-slate-200 dark:border-slate-700'
                      }`}>
                        {item.status === 'CONCLUIDO' ? 'Atingido' : item.status === 'EM_ANDAMENTO' ? 'Em Produção' : 'Aguardando'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* =========================================================================
          5. BANNER DE LIBERAÇÃO PARA A PRÓXIMA ETAPA (LIBERAÇÃO DE LINHA)
         ========================================================================= */}
      <div className={`w-full p-5 rounded-2xl border transition-all ${
        isLiberado
          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-900 dark:text-emerald-200'
          : 'bg-cyan-500/10 border-cyan-500/30 text-cyan-900 dark:text-cyan-200'
      }`}>
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold ${
              isLiberado ? 'bg-emerald-600 text-white' : 'bg-cyan-600 text-white'
            }`}>
              {isLiberado ? <CheckCircle2 size={22} /> : <ArrowRight size={20} />}
            </div>
            <div>
              <h4 className="text-sm font-black uppercase tracking-tight">
                {isLiberado ? 'Abertura Liberada com Sucesso!' : 'Pronto para Iniciar a Liberação de Linha?'}
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                {isLiberado
                  ? 'Os parâmetros da guia estão homologados. A aba "Liberação de Linha" está pronta para inspeção.'
                  : 'Após conferir as instruções e parâmetros, clique no botão ao lado para salvar e liberar para linha.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleSalvar(true)}
            className={`px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer shadow-md active:scale-95 shrink-0 ${
              isLiberado
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'bg-cyan-600 hover:bg-cyan-500 text-white ring-2 ring-cyan-500/30'
            }`}
          >
            {isLiberado ? 'Confirmar e Salvar Alterações' : 'Salvar e Liberar para Linha →'}
          </button>
        </div>
      </div>

      {/* =========================================================================
          6. POP-UP MODAL ENXUTO ("ABA POP UP QUE O USUÁRIO PREENCHE")
          (Apenas Instruções, Classificador de 10 Peneiras e Mesas)
         ========================================================================= */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-4xl rounded-3xl bg-white dark:bg-slate-900 border border-cyan-500/30 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            
            {/* Topo do Modal */}
            <div className="p-4 sm:p-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/80 dark:bg-slate-950/50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-600 dark:text-cyan-400 font-bold">
                  <Sliders size={20} />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">
                    Instruções e Parâmetros da Guia {tempData.guiaServicoFormatada || guia.numeroGuia}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Preencha as diretrizes de maquinação e os padrões de peneira e mesa (até 10 posições).
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                title="Fechar"
              >
                <X size={20} />
              </button>
            </div>

            {/* Abas internas do Modal (Foco Cirúrgico: 1. Instruções, 2. Classificador, 3. Mesas) */}
            <div className="flex items-center gap-1 px-4 sm:px-6 pt-3 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
              <button
                type="button"
                onClick={() => setModalTab('instrucoes')}
                className={`px-3.5 py-2 rounded-t-xl text-xs font-bold transition-all border-b-2 cursor-pointer ${
                  modalTab === 'instrucoes'
                    ? 'border-cyan-500 text-cyan-600 dark:text-cyan-400 bg-cyan-50/50 dark:bg-cyan-950/20'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                1. Instruções de Maquinação
              </button>
              <button
                type="button"
                onClick={() => setModalTab('classificador')}
                className={`px-3.5 py-2 rounded-t-xl text-xs font-bold transition-all border-b-2 cursor-pointer ${
                  modalTab === 'classificador'
                    ? 'border-cyan-500 text-cyan-600 dark:text-cyan-400 bg-cyan-50/50 dark:bg-cyan-950/20'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                2. Classificador (1ª a 10ª Peneira)
              </button>
              <button
                type="button"
                onClick={() => setModalTab('mesas')}
                className={`px-3.5 py-2 rounded-t-xl text-xs font-bold transition-all border-b-2 cursor-pointer ${
                  modalTab === 'mesas'
                    ? 'border-cyan-500 text-cyan-600 dark:text-cyan-400 bg-cyan-50/50 dark:bg-cyan-950/20'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                3. Mesas e Eletrônicas (1ª a 10ª)
              </button>
            </div>

            {/* Conteúdo rolável do Modal */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1">
              {/* TAB 1: INSTRUÇÕES DE MAQUINAÇÃO */}
              {modalTab === 'instrucoes' && (
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 block mb-1">
                      Instruções Operacionais de Maquinação (Como Maquinar o Lote):
                    </label>
                    <textarea
                      rows={8}
                      value={tempData.instrucoesMaquinacao || ''}
                      onChange={(e) => setTempData(prev => ({ ...prev, instrucoesMaquinacao: e.target.value }))}
                      placeholder="Descreva aqui instruções operacionais para o chão de fábrica (ex: velocidade de corte, peneira de corte, atenção a impurezas, ensaque...)"
                      className="w-full p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-cyan-500/30 leading-relaxed font-sans"
                    />
                  </div>

                  <div className="p-3.5 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-xs text-cyan-900 dark:text-cyan-200">
                    <strong>Dica de Chão de Fábrica:</strong> Essas instruções serão impressas no Boletim Oficial em PDF e servirão de guia permanente para os operadores nas etapas de Pré-Limpeza, Classificador e Mesas.
                  </div>
                </div>
              )}

              {/* TAB 2: CLASSIFICADOR (ATÉ 10 PENEIRAS EM ORDEM DE CIMA PARA BAIXO) */}
              {modalTab === 'classificador' && (
                <div className="space-y-4">
                  <p className="text-xs text-slate-500">
                    Defina até 10 peneiras na ordem de cima para baixo (ex: 17/18 - 30%, 16 - 25%, 15 - 20%, 14 - 10%, MK - 8%...).
                  </p>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {Array.from({ length: 10 }).map((_, idx) => {
                      const val = (tempData.classificadorPeneirasAlvo && tempData.classificadorPeneirasAlvo[idx]) || '-';
                      return (
                        <div key={idx} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center gap-3">
                          <span className="w-20 text-[11px] font-black uppercase text-slate-400 font-mono shrink-0">
                            {idx + 1}ª Peneira:
                          </span>
                          <input
                            type="text"
                            value={val === '-' ? '' : val}
                            onChange={(e) => {
                              const list = [...(tempData.classificadorPeneirasAlvo || DEFAULT_CLASSIFICADOR_PENEIRAS)];
                              while (list.length < 10) list.push('-');
                              list[idx] = e.target.value.trim() ? e.target.value : '-';
                              setTempData(prev => ({ ...prev, classificadorPeneirasAlvo: list }));
                            }}
                            placeholder="Ex: 17/18 - 30%"
                            className="flex-1 p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-black font-mono text-cyan-600 dark:text-cyan-400 outline-none"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 3: MESAS E ELETRÔNICAS (ATÉ 10 CORTES) */}
              {modalTab === 'mesas' && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-500">
                    Configure os tipos esperados para cada uma das 10 peneiras na Mesa Densimétrica e Selecionadoras Eletrônicas:
                  </p>
                  
                  <div className="space-y-2">
                    {Array.from({ length: 10 }).map((_, idx) => {
                      const currentItem = (tempData.mesasEletronicas && tempData.mesasEletronicas[idx]) || { peneira: '-', tipoMesa: '-', tipoEletronica: '-' };
                      const penClassificador = (tempData.classificadorPeneirasAlvo && tempData.classificadorPeneirasAlvo[idx]) || '-';
                      
                      return (
                        <div key={idx} className="grid grid-cols-12 gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 items-center">
                          <div className="col-span-3 sm:col-span-2 font-mono font-black text-xs text-cyan-600 dark:text-cyan-400 truncate">
                            {idx + 1}ª ({penClassificador.split('-')[0].trim() || `Pos ${idx + 1}`})
                          </div>

                          <div className="col-span-4 sm:col-span-5">
                            <label className="text-[9px] font-bold text-slate-400 uppercase block">Tipo Mesa Densimétrica</label>
                            <input
                              type="text"
                              value={currentItem.tipoMesa === '-' ? '' : currentItem.tipoMesa}
                              onChange={(e) => {
                                const list = [...(tempData.mesasEletronicas || DEFAULT_MESAS_ELETRONICAS)];
                                while (list.length < 10) list.push({ peneira: '-', tipoMesa: '-', tipoEletronica: '-' });
                                list[idx] = { 
                                  ...list[idx], 
                                  peneira: penClassificador.split('-')[0].trim() || `Pos ${idx + 1}`,
                                  tipoMesa: e.target.value.trim() ? e.target.value : '-' 
                                };
                                setTempData(prev => ({ ...prev, mesasEletronicas: list }));
                              }}
                              placeholder="Ex: 1, 2, 2/3"
                              className="w-full p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold outline-none"
                            />
                          </div>

                          <div className="col-span-5 sm:col-span-5">
                            <label className="text-[9px] font-bold text-slate-400 uppercase block">Tipo Eletrônica</label>
                            <input
                              type="text"
                              value={currentItem.tipoEletronica === '-' ? '' : currentItem.tipoEletronica}
                              onChange={(e) => {
                                const list = [...(tempData.mesasEletronicas || DEFAULT_MESAS_ELETRONICAS)];
                                while (list.length < 10) list.push({ peneira: '-', tipoMesa: '-', tipoEletronica: '-' });
                                list[idx] = { 
                                  ...list[idx], 
                                  peneira: penClassificador.split('-')[0].trim() || `Pos ${idx + 1}`,
                                  tipoEletronica: e.target.value.trim() ? e.target.value : '-' 
                                };
                                setTempData(prev => ({ ...prev, mesasEletronicas: list }));
                              }}
                              placeholder="Ex: 2, 3, 3/4"
                              className="w-full p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold outline-none"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Rodapé do Modal */}
            <div className="p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/80 dark:bg-slate-950/50">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={handleConfirmModal}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-black uppercase tracking-wider transition-all cursor-pointer shadow-md active:scale-95"
              >
                <Check size={16} />
                <span>Salvar e Aplicar Detalhes na Página</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default GuiaAberturaCard;
