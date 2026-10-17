// src/components/produtividadeOperacional/components/GuiaAberturaCard.tsx
// Formulário e identificação da abertura do Registro Operacional da Guia
// Espelha fielmente a planilha oficial de chão de fábrica (DADOS DA GUIA GERAL, CLASSIFICADOR, MESA e ELETRÔNICAS)

import React, { useState } from 'react';
import { 
  FileCheck2, 
  Save, 
  CheckCircle2, 
  Clock, 
  User, 
  ShieldCheck, 
  Sliders, 
  AlertCircle,
  FileText,
  RotateCcw,
  Sparkles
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
  const isRfaOriginal = !!(guia.certificado && /rfa|rainforest/i.test(guia.certificado));

  const [formData, setFormData] = useState<AberturaGuiaData>({
    iniciado: true,
    dataHoraAbertura: registro.abertura.dataHoraAbertura || new Date().toISOString(),
    usuarioAbertura: registro.abertura.usuarioAbertura || currentUser,
    pesoReferenciaSacaKg: registro.abertura.pesoReferenciaSacaKg || 60,
    quantidadePrevistaSacas: registro.abertura.quantidadePrevistaSacas || guia.quantidadeSacas || 0,
    
    // Dados da Planilha Oficial (conforme foto de referência)
    guiaServicoFormatada: registro.abertura.guiaServicoFormatada || formatarNumeroGuiaComBarra(guia.numeroGuia),
    certificadoRfaConfirmado: registro.abertura.certificadoRfaConfirmado !== undefined
      ? registro.abertura.certificadoRfaConfirmado
      : isRfaOriginal,
    classificadorPeneirasAlvo: registro.abertura.classificadorPeneirasAlvo && registro.abertura.classificadorPeneirasAlvo.length > 0
      ? registro.abertura.classificadorPeneirasAlvo
      : [...DEFAULT_CLASSIFICADOR_PENEIRAS],
    mesasEletronicas: registro.abertura.mesasEletronicas && registro.abertura.mesasEletronicas.length > 0
      ? registro.abertura.mesasEletronicas
      : DEFAULT_MESAS_ELETRONICAS.map(m => ({ ...m })),

    peneirasAlvo: registro.abertura.peneirasAlvo?.length ? registro.abertura.peneirasAlvo : ['16/18', '14/15', 'Moca', 'Fundo'],
    distribuicaoPercentualPrevista: registro.abertura.distribuicaoPercentualPrevista || {
      '16/18': 60,
      '14/15': 20,
      'Moca': 10,
      'Fundo': 10
    },
    parametrosReferencia: {
      defeitosMaximos: registro.abertura.parametrosReferencia?.defeitosMaximos ?? 12,
      umidadeAlvo: registro.abertura.parametrosReferencia?.umidadeAlvo ?? 11.5,
      tipoCafe: registro.abertura.parametrosReferencia?.tipoCafe || 'Arábica Bica Corrida'
    },
    observacoes: registro.abertura.observacoes || guia.observacoes || '',
    statusAbertura: registro.abertura.statusAbertura || 'RASCUNHO'
  });

  const isLiberado = formData.statusAbertura === 'LIBERADO';

  // Handler para alterar itens do classificador
  const handleClassificadorItemChange = (index: number, val: string) => {
    const list = [...(formData.classificadorPeneirasAlvo || DEFAULT_CLASSIFICADOR_PENEIRAS)];
    list[index] = val;
    setFormData(prev => ({
      ...prev,
      classificadorPeneirasAlvo: list
    }));
  };

  // Handler para alterar tipo na Mesa Densimétrica
  const handleMesaTipoChange = (index: number, val: string) => {
    const list = [...(formData.mesasEletronicas || DEFAULT_MESAS_ELETRONICAS)];
    list[index] = { ...list[index], tipoMesa: val };
    setFormData(prev => ({
      ...prev,
      mesasEletronicas: list
    }));
  };

  // Handler para alterar tipo nas Eletrônicas
  const handleEletronicaTipoChange = (index: number, val: string) => {
    const list = [...(formData.mesasEletronicas || DEFAULT_MESAS_ELETRONICAS)];
    list[index] = { ...list[index], tipoEletronica: val };
    setFormData(prev => ({
      ...prev,
      mesasEletronicas: list
    }));
  };

  // Restaurar padrão da planilha da foto
  const handleRestaurarPadraoPlanilha = () => {
    setFormData(prev => ({
      ...prev,
      guiaServicoFormatada: formatarNumeroGuiaComBarra(guia.numeroGuia),
      certificadoRfaConfirmado: isRfaOriginal,
      classificadorPeneirasAlvo: [...DEFAULT_CLASSIFICADOR_PENEIRAS],
      mesasEletronicas: DEFAULT_MESAS_ELETRONICAS.map(m => ({ ...m }))
    }));
  };

  const handleSalvar = (liberar: boolean) => {
    const atualizado: AberturaGuiaData = {
      ...formData,
      statusAbertura: liberar ? 'LIBERADO' : 'RASCUNHO'
    };
    setFormData(atualizado);
    onSave(atualizado, liberar);
  };

  return (
    <div className="space-y-6">
      {/* =========================================================================
          1. CARD DE IDENTIFICAÇÃO E STATUS DA GUIA
         ========================================================================= */}
      <div className="p-4 sm:p-6 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-cyan-500/30 shadow-md space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-600 dark:text-cyan-400 font-bold shrink-0 shadow-inner">
              <FileCheck2 size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20 font-mono">
                  ABERTURA DE REGISTRO
                </span>
                <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded font-mono ${
                  isLiberado
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                    : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                }`}>
                  {isLiberado ? 'FORMULÁRIOS LIBERADOS' : 'RASCUNHO / EM PREENCHIMENTO'}
                </span>
              </div>
              <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight mt-0.5">
                Guia {guia.numeroGuia} • {guia.depositante}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleSalvar(false)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer active:scale-95 shadow-xs"
            >
              <Save size={14} />
              <span>Salvar Rascunho</span>
            </button>
            <button
              type="button"
              onClick={() => handleSalvar(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-black uppercase tracking-wider transition-all cursor-pointer shadow-md active:scale-95"
            >
              <CheckCircle2 size={14} />
              <span>{isLiberado ? 'Atualizar e Manter Liberado' : 'Salvar e Liberar Formulários'}</span>
            </button>
          </div>
        </div>

        {/* Informações Automáticas Carregadas da Programação */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 pt-1">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800/80">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Número da Guia</span>
            <span className="text-sm sm:text-base font-black text-slate-900 dark:text-white font-mono">{guia.numeroGuia}</span>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800/80">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Cliente / Depositante</span>
            <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 truncate block" title={guia.depositante}>
              {guia.depositante}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800/80">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Volume Programado</span>
            <span className="text-sm sm:text-base font-black text-cyan-600 dark:text-cyan-400 font-mono">
              {Number(guia.quantidadeSacas).toLocaleString('pt-BR')} sacas
            </span>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800/80">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Certificação RFA</span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <ShieldCheck size={14} className={formData.certificadoRfaConfirmado ? 'text-emerald-500' : 'text-slate-400'} />
              <span className={`text-xs font-black uppercase ${formData.certificadoRfaConfirmado ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}>
                {formData.certificadoRfaConfirmado ? 'Sim (RFA Certificado)' : 'Não'}
              </span>
            </div>
          </div>
        </div>

        {/* Rastreabilidade de Usuário e Horário da Abertura */}
        <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200/60 dark:border-slate-800/60">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-1.5">
              <User size={13} className="text-cyan-500" />
              <span>Responsável: <strong>{formData.usuarioAbertura}</strong></span>
            </div>
            <div className="flex items-center gap-1.5">
              <Clock size={13} className="text-cyan-500" />
              <span>Data e hora: <strong>{new Date(formData.dataHoraAbertura).toLocaleString('pt-BR')}</strong></span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRestaurarPadraoPlanilha}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold text-xs transition-colors cursor-pointer border border-emerald-500/20"
            title="Recarregar os valores padrão oficiais da planilha de rebenefício"
          >
            <RotateCcw size={12} />
            <span>Restaurar Padrão da Planilha</span>
          </button>
        </div>
      </div>

      {/* =========================================================================
          2. TABELAS OFICIAIS DE REBENEFÍCIO (DADOS DA GUIA GERAL, CLASSIFICADOR, MESA, ELETRÔNICAS)
             FORMATO IDÊNTICO À PLANILHA OFICIAL DE CHÃO DE FÁBRICA
         ========================================================================= */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 shadow-md overflow-hidden space-y-0 font-sans">
        
        {/* --- SEÇÃO 1: DADOS DA GUIA GERAL --- */}
        <div className="border-b border-slate-300 dark:border-slate-700">
          <div className="bg-[#1c3f2e] dark:bg-[#132c20] text-white text-center py-2 px-4 font-black uppercase text-xs sm:text-sm tracking-wider">
            DADOS DA GUIA GERAL
          </div>
          <div className="divide-y divide-slate-300 dark:divide-slate-700 text-xs sm:text-sm">
            {/* Linha 1: Nº GUIA DE SERVIÇO */}
            <div className="grid grid-cols-1 sm:grid-cols-12 items-stretch">
              <div className="sm:col-span-4 bg-[#eff4f1] dark:bg-slate-800/90 font-black text-slate-800 dark:text-slate-200 px-4 py-3 flex items-center justify-start sm:justify-center uppercase border-r border-slate-300 dark:border-slate-700">
                Nº GUIA DE SERVIÇO:
              </div>
              <div className="sm:col-span-8 bg-white dark:bg-slate-900 px-4 py-2 flex items-center justify-center font-mono font-black text-base sm:text-lg text-slate-900 dark:text-white">
                <input
                  type="text"
                  value={formData.guiaServicoFormatada || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, guiaServicoFormatada: e.target.value }))}
                  placeholder="Ex: RC0646/26"
                  className="w-full text-center bg-transparent outline-none font-mono font-black text-slate-900 dark:text-white focus:bg-emerald-50/50 dark:focus:bg-emerald-950/30 rounded py-1"
                />
              </div>
            </div>

            {/* Linha 2: CERTIFICADO RFA */}
            <div className="grid grid-cols-1 sm:grid-cols-12 items-stretch">
              <div className="sm:col-span-4 bg-[#eff4f1] dark:bg-slate-800/90 font-black text-slate-800 dark:text-slate-200 px-4 py-3 flex items-center justify-start sm:justify-center uppercase border-r border-slate-300 dark:border-slate-700">
                CERTIFICADO RFA:
              </div>
              <div className="sm:col-span-8 p-1 flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, certificadoRfaConfirmado: !prev.certificadoRfaConfirmado }))}
                  className={`w-full py-2.5 px-4 font-black text-center text-sm sm:text-base tracking-wider uppercase transition-all cursor-pointer rounded-md shadow-xs active:scale-98 ${
                    formData.certificadoRfaConfirmado
                      ? 'bg-[#15803d] hover:bg-[#166534] text-white ring-2 ring-emerald-500/30'
                      : 'bg-[#991b1b] hover:bg-[#7f1d1d] text-white ring-2 ring-red-500/30'
                  }`}
                  title="Clique para alternar entre SIM e NÃO"
                >
                  {formData.certificadoRfaConfirmado ? 'SIM' : 'NÃO'}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* --- SEÇÃO 2: DADOS PARA O CLASSIFICADOR --- */}
        <div className="border-b border-slate-300 dark:border-slate-700">
          <div className="bg-[#1c3f2e] dark:bg-[#132c20] text-white text-center py-2 px-4 font-black uppercase text-xs sm:text-sm tracking-wider">
            DADOS PARA O CLASSIFICADOR
          </div>
          <div className="overflow-x-auto">
            <div className="grid grid-cols-1 sm:grid-cols-12 divide-y sm:divide-y-0 sm:divide-x divide-slate-300 dark:divide-slate-700 text-xs sm:text-sm min-w-[700px]">
              <div className="sm:col-span-4 bg-[#eff4f1] dark:bg-slate-800/90 font-black text-slate-800 dark:text-slate-200 px-4 py-3 flex items-center justify-start sm:justify-center">
                Peneiras Alvo (Maior Concentração):
              </div>
              <div className="sm:col-span-8 grid grid-cols-7 divide-x divide-slate-300 dark:divide-slate-700 bg-white dark:bg-slate-900">
                {(formData.classificadorPeneirasAlvo || DEFAULT_CLASSIFICADOR_PENEIRAS).map((item, idx) => (
                  <div key={idx} className="p-1.5 flex items-center justify-center">
                    <input
                      type="text"
                      value={item}
                      onChange={(e) => handleClassificadorItemChange(idx, e.target.value)}
                      placeholder="-"
                      className="w-full text-center py-1.5 px-0.5 bg-transparent font-mono font-bold text-xs text-slate-900 dark:text-white outline-none focus:bg-emerald-50 dark:focus:bg-emerald-950/40 rounded transition-colors"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* --- SEÇÃO 3: DADOS PARA A MESA DENSIMÉTRICA --- */}
        <div className="border-b border-slate-300 dark:border-slate-700">
          <div className="bg-[#1c3f2e] dark:bg-[#132c20] text-white text-center py-2 px-4 font-black uppercase text-xs sm:text-sm tracking-wider">
            DADOS PARA A MESA DENSIMÉTRICA
          </div>
          <div className="overflow-x-auto">
            <div className="min-w-[700px] divide-y divide-slate-300 dark:divide-slate-700 text-xs sm:text-sm">
              {/* Linha das Peneiras da Mesa */}
              <div className="grid grid-cols-12 divide-x divide-slate-300 dark:divide-slate-700">
                <div className="col-span-4 bg-[#eff4f1] dark:bg-slate-800/90 font-black text-slate-800 dark:text-slate-200 px-4 py-2.5 flex items-center justify-start sm:justify-center uppercase">
                  PENEIRA:
                </div>
                <div className="col-span-8 grid grid-cols-7 divide-x divide-slate-300 dark:divide-slate-700 bg-[#f8faf9] dark:bg-slate-950/60 font-mono font-black text-slate-800 dark:text-slate-200 text-center">
                  {(formData.mesasEletronicas || DEFAULT_MESAS_ELETRONICAS).map((col, idx) => (
                    <div key={idx} className="py-2.5 px-1">
                      {col.peneira}
                    </div>
                  ))}
                </div>
              </div>

              {/* Linha do Tipo da Mesa: (TIPO X - 1) = */}
              <div className="grid grid-cols-12 divide-x divide-slate-300 dark:divide-slate-700">
                <div className="col-span-4 bg-[#eff4f1] dark:bg-slate-800/90 font-black text-slate-800 dark:text-slate-200 px-4 py-2.5 flex items-center justify-start sm:justify-center">
                  <span>TIPO: <span className="underline decoration-slate-400">(TIPO X - 1)</span> =</span>
                </div>
                <div className="col-span-8 grid grid-cols-7 divide-x divide-slate-300 dark:divide-slate-700 bg-white dark:bg-slate-900 font-mono font-bold text-center">
                  {(formData.mesasEletronicas || DEFAULT_MESAS_ELETRONICAS).map((col, idx) => (
                    <div key={idx} className="p-1 flex items-center justify-center">
                      <input
                        type="text"
                        value={col.tipoMesa}
                        onChange={(e) => handleMesaTipoChange(idx, e.target.value)}
                        placeholder="-"
                        className="w-full text-center py-1 px-0.5 bg-transparent font-mono font-bold text-xs text-slate-900 dark:text-white outline-none focus:bg-emerald-50 dark:focus:bg-emerald-950/40 rounded transition-colors"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* --- SEÇÃO 4: DADOS PARA AS ELETRÔNICAS --- */}
        <div>
          <div className="bg-[#1c3f2e] dark:bg-[#132c20] text-white text-center py-2 px-4 font-black uppercase text-xs sm:text-sm tracking-wider">
            DADOS PARA AS ELETRÔNICAS
          </div>
          <div className="overflow-x-auto">
            <div className="min-w-[700px] divide-y divide-slate-300 dark:divide-slate-700 text-xs sm:text-sm">
              {/* Linha das Peneiras das Eletrônicas */}
              <div className="grid grid-cols-12 divide-x divide-slate-300 dark:divide-slate-700">
                <div className="col-span-4 bg-[#eff4f1] dark:bg-slate-800/90 font-black text-slate-800 dark:text-slate-200 px-4 py-2.5 flex items-center justify-start sm:justify-center uppercase">
                  PENEIRA:
                </div>
                <div className="col-span-8 grid grid-cols-7 divide-x divide-slate-300 dark:divide-slate-700 bg-[#f8faf9] dark:bg-slate-950/60 font-mono font-black text-slate-800 dark:text-slate-200 text-center">
                  {(formData.mesasEletronicas || DEFAULT_MESAS_ELETRONICAS).map((col, idx) => (
                    <div key={idx} className="py-2.5 px-1">
                      {col.peneira}
                    </div>
                  ))}
                </div>
              </div>

              {/* Linha do Tipo das Eletrônicas */}
              <div className="grid grid-cols-12 divide-x divide-slate-300 dark:divide-slate-700">
                <div className="col-span-4 bg-[#eff4f1] dark:bg-slate-800/90 font-black text-slate-800 dark:text-slate-200 px-4 py-2.5 flex items-center justify-start sm:justify-center uppercase">
                  TIPO:
                </div>
                <div className="col-span-8 grid grid-cols-7 divide-x divide-slate-300 dark:divide-slate-700 bg-white dark:bg-slate-900 font-mono font-bold text-center">
                  {(formData.mesasEletronicas || DEFAULT_MESAS_ELETRONICAS).map((col, idx) => (
                    <div key={idx} className="p-1 flex items-center justify-center">
                      <input
                        type="text"
                        value={col.tipoEletronica}
                        onChange={(e) => handleEletronicaTipoChange(idx, e.target.value)}
                        placeholder="-"
                        className="w-full text-center py-1 px-0.5 bg-transparent font-mono font-bold text-xs text-slate-900 dark:text-white outline-none focus:bg-emerald-50 dark:focus:bg-emerald-950/40 rounded transition-colors"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* =========================================================================
          3. PARÂMETROS OPERACIONAIS COMPLEMENTARES DA GUIA
         ========================================================================= */}
      <div className="p-4 sm:p-6 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 shadow-md space-y-5">
        <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <Sliders size={18} className="text-cyan-500" />
          <h4 className="text-sm sm:text-base font-black text-slate-900 dark:text-white uppercase tracking-wider">
            Parâmetros Adicionais e Rastreabilidade
          </h4>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Quantidade Prevista (Sacas) *
            </label>
            <input
              type="number"
              value={formData.quantidadePrevistaSacas || ''}
              onChange={(e) => setFormData(prev => ({ ...prev, quantidadePrevistaSacas: Number(e.target.value) || 0 }))}
              placeholder="Ex: 500"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 font-mono font-bold text-sm focus:border-cyan-500 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Peso de Referência por Saca (kg) *
            </label>
            <div className="relative">
              <input
                type="number"
                step="0.1"
                value={formData.pesoReferenciaSacaKg || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, pesoReferenciaSacaKg: Number(e.target.value) || 60 }))}
                placeholder="60"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 font-mono font-bold text-sm focus:border-cyan-500 outline-none"
              />
              <span className="absolute right-3 top-2.5 text-xs text-slate-400 font-mono">kg/saca</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Tipo do Café / Descrição do Lote
            </label>
            <input
              type="text"
              value={formData.parametrosReferencia?.tipoCafe || ''}
              onChange={(e) => setFormData(prev => ({
                ...prev,
                parametrosReferencia: { ...prev.parametrosReferencia, tipoCafe: e.target.value }
              }))}
              placeholder="Ex: Café Arábica Bica Corrida"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 text-sm focus:border-cyan-500 outline-none"
            />
          </div>
        </div>

        {/* Observações da Guia */}
        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
            Observações Operacionais Adicionais
          </label>
          <textarea
            rows={2}
            value={formData.observacoes || ''}
            onChange={(e) => setFormData(prev => ({ ...prev, observacoes: e.target.value }))}
            placeholder="Instruções de rebenefício, cuidados na maquinação, restrições do cliente..."
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 text-sm focus:border-cyan-500 outline-none"
          />
        </div>

        {/* Mensagem de Orientações */}
        <div className="p-3.5 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-xs text-cyan-800 dark:text-cyan-300 flex items-start gap-2.5">
          <FileText size={16} className="text-cyan-600 dark:text-cyan-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            Ao clicar em <strong>Salvar e Liberar Formulários</strong>, os apontamentos digitais de <strong>Liberação de Linha</strong>, <strong>Pré-Limpeza</strong>, <strong>Classificador</strong>, <strong>Mesa Densimétrica</strong>, <strong>Selecionadoras</strong>, <strong>Produção de Bags</strong> e <strong>Paradas</strong> estarão totalmente ativos para apontamento de chão de fábrica com os parâmetros definidos acima.
          </p>
        </div>
      </div>
    </div>
  );
};

