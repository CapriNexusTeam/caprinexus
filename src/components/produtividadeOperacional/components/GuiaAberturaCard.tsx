// src/components/produtividadeOperacional/components/GuiaAberturaCard.tsx
// Formulário e identificação da abertura do Registro Operacional da Guia

import React, { useState } from 'react';
import { 
  FileCheck2, 
  Save, 
  CheckCircle2, 
  Clock, 
  User, 
  ShieldCheck, 
  Scale, 
  Layers, 
  Sliders, 
  AlertCircle,
  FileText
} from 'lucide-react';
import { GuiaRebeneficio } from '../../classificacao/types';
import { RegistroOperacionalGuia, AberturaGuiaData } from '../types';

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
  const [formData, setFormData] = useState<AberturaGuiaData>({
    iniciado: true,
    dataHoraAbertura: registro.abertura.dataHoraAbertura || new Date().toISOString(),
    usuarioAbertura: registro.abertura.usuarioAbertura || currentUser,
    pesoReferenciaSacaKg: registro.abertura.pesoReferenciaSacaKg || 60,
    quantidadePrevistaSacas: registro.abertura.quantidadePrevistaSacas || guia.quantidadeSacas || 0,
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

  const handlePercentChange = (peneira: string, val: number) => {
    setFormData(prev => ({
      ...prev,
      distribuicaoPercentualPrevista: {
        ...prev.distribuicaoPercentualPrevista,
        [peneira]: val
      }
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

  // Soma dos percentuais previstos
  const totalPercent = Object.values(formData.distribuicaoPercentualPrevista).reduce((acc, curr) => acc + (Number(curr) || 0), 0);

  return (
    <div className="space-y-6">
      {/* =========================================================================
          1. CARD DE IDENTIFICAÇÃO AUTOMÁTICA DA GUIA (DA FILA REAL)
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
              {guia.quantidadeSacas?.toLocaleString('pt-BR') || 0} sacas
            </span>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800/80">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Certificação RFA</span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <ShieldCheck size={14} className={registro.certificacaoRfa ? 'text-emerald-500' : 'text-slate-400'} />
              <span className={`text-xs font-black uppercase ${registro.certificacaoRfa ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}>
                {registro.certificacaoRfa ? 'Sim (RFA Certificado)' : 'Não'}
              </span>
            </div>
          </div>
        </div>

        {/* Rastreabilidade de Usuário e Horário da Abertura */}
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200/60 dark:border-slate-800/60">
          <div className="flex items-center gap-1.5">
            <User size={13} className="text-cyan-500" />
            <span>Responsável pela abertura: <strong>{formData.usuarioAbertura}</strong></span>
          </div>
          <div className="flex items-center gap-1.5">
            <Clock size={13} className="text-cyan-500" />
            <span>Data e hora: <strong>{new Date(formData.dataHoraAbertura).toLocaleString('pt-BR')}</strong></span>
          </div>
          {guia.necessarioLimparLinha && (
            <div className="flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-bold text-[11px]">
              <AlertCircle size={12} />
              <span>Necessário limpar a linha antes do processamento</span>
            </div>
          )}
        </div>
      </div>

      {/* =========================================================================
          2. INFORMAÇÕES COMPLEMENTARES E PARÂMETROS DA OPERAÇÃO
         ========================================================================= */}
      <div className="p-4 sm:p-6 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 shadow-md space-y-5">
        <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <Sliders size={18} className="text-cyan-500" />
          <h4 className="text-sm sm:text-base font-black text-slate-900 dark:text-white uppercase tracking-wider">
            Parâmetros e Configuração da Guia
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

        {/* Peneiras Alvo e Distribuição Percentual Prevista */}
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800/80 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers size={16} className="text-cyan-500" />
              <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Peneiras-Alvo e Distribuição Prevista (%)
              </span>
            </div>
            <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded ${
              totalPercent === 100 
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20' 
                : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
            }`}>
              Total Previsto: {totalPercent}% {totalPercent === 100 ? '✓' : '(Ideal: 100%)'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {formData.peneirasAlvo.map(pen => (
              <div key={pen} className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block mb-1">
                  Peneira {pen}
                </span>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={formData.distribuicaoPercentualPrevista[pen] ?? ''}
                    onChange={(e) => handlePercentChange(pen, Number(e.target.value) || 0)}
                    placeholder="0"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 font-mono font-bold text-xs outline-none focus:border-cyan-500"
                  />
                  <span className="absolute right-2.5 top-2 text-[10px] text-slate-400">%</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Parâmetros Físicos e Químicos de Referência */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Limite de Defeitos de Referência (Contagem)
            </label>
            <input
              type="number"
              value={formData.parametrosReferencia?.defeitosMaximos ?? ''}
              onChange={(e) => setFormData(prev => ({
                ...prev,
                parametrosReferencia: { ...prev.parametrosReferencia, defeitosMaximos: Number(e.target.value) || 0 }
              }))}
              placeholder="Ex: 12"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 font-mono text-sm focus:border-cyan-500 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Umidade Alvo de Referência (%)
            </label>
            <div className="relative">
              <input
                type="number"
                step="0.1"
                value={formData.parametrosReferencia?.umidadeAlvo ?? ''}
                onChange={(e) => setFormData(prev => ({
                  ...prev,
                  parametrosReferencia: { ...prev.parametrosReferencia, umidadeAlvo: Number(e.target.value) || 0 }
                }))}
                placeholder="Ex: 11.5"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 font-mono text-sm focus:border-cyan-500 outline-none"
              />
              <span className="absolute right-3 top-2.5 text-xs text-slate-400 font-mono">%</span>
            </div>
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
            Ao clicar em <strong>Salvar e Liberar Formulários</strong>, os apontamentos digitais de <strong>Liberação de Linha</strong>, <strong>Pré-Limpeza</strong>, <strong>Classificador</strong>, <strong>Mesa Densimétrica</strong>, <strong>Selecionadoras</strong>, <strong>Produção de Bags</strong> e <strong>Paradas</strong> estarão totalmente ativos para apontamento de chão de fábrica.
          </p>
        </div>
      </div>
    </div>
  );
};
