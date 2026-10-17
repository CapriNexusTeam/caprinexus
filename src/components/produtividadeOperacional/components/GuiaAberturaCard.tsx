// src/components/produtividadeOperacional/components/GuiaAberturaCard.tsx
// Formulário e identificação da abertura do Registro Operacional da Guia
// Inclui modal pop-up com botão "+" para preenchimento de parâmetros e instruções de maquinação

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
  Plus,
  Edit3,
  X,
  Layers,
  Activity,
  Sparkles,
  ArrowRight,
  Info,
  Check,
  Scale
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
  // Verificação pré-definida de certificação a partir do cadastro da guia
  const isRfaOriginal = !!(guia.certificado && /rfa|rainforest/i.test(guia.certificado));

  // Estado dos dados da Abertura
  const [formData, setFormData] = useState<AberturaGuiaData>({
    iniciado: true,
    dataHoraAbertura: registro.abertura.dataHoraAbertura || new Date().toISOString(),
    usuarioAbertura: registro.abertura.usuarioAbertura || currentUser,
    pesoReferenciaSacaKg: registro.abertura.pesoReferenciaSacaKg || 60,
    quantidadePrevistaSacas: registro.abertura.quantidadePrevistaSacas || guia.quantidadeSacas || 0,
    
    // Dados pré-definidos da guia
    guiaServicoFormatada: registro.abertura.guiaServicoFormatada || formatarNumeroGuiaComBarra(guia.numeroGuia),
    certificadoRfaConfirmado: registro.abertura.certificadoRfaConfirmado !== undefined
      ? registro.abertura.certificadoRfaConfirmado
      : isRfaOriginal,
    
    // Instruções de Maquinação e Qualidade
    instrucoesMaquinacao: registro.abertura.instrucoesMaquinacao || (guia.observacoes ? `Observações da fila: ${guia.observacoes}` : 'Processamento padrão de rebenefício. Atentar para corte de peneiras e regulagem das mesas densimétricas conforme instrução técnica.'),
    observacoesQualidade: registro.abertura.observacoesQualidade || 'Classificação oficial de café cru para exportação. Monitorar defeitos críticos e umidade alvo.',
    
    // Peneiras Alvo do Classificador
    classificadorPeneirasAlvo: registro.abertura.classificadorPeneirasAlvo && registro.abertura.classificadorPeneirasAlvo.length > 0
      ? registro.abertura.classificadorPeneirasAlvo
      : [...DEFAULT_CLASSIFICADOR_PENEIRAS],

    // Mesas Densimétricas e Eletrônicas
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

  // Controle do Pop-up Modal de Parâmetros e Instruções
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [modalTab, setModalTab] = useState<'instrucoes' | 'classificador' | 'mesas' | 'identificacao'>('instrucoes');

  // Estado temporário do modal para permitir cancelar ou confirmar
  const [tempData, setTempData] = useState<AberturaGuiaData>(formData);

  const isLiberado = formData.statusAbertura === 'LIBERADO';

  // Abrir o modal sincronizado com os dados atuais
  const handleOpenModal = () => {
    setTempData({ ...formData });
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

  return (
    <div className="space-y-6">
      {/* =========================================================================
          1. BARRA DE AÇÕES PRINCIPAIS DA ABERTURA
          (Elimina a duplicidade de informações que já estão no cabeçalho superior)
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
            Instruções e Parâmetros da Guia {formData.guiaServicoFormatada || guia.numeroGuia}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Configure as instruções de maquinação, corte de peneiras e regulagens das mesas para liberar o fluxo de chão de fábrica.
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
          2. DETALHES PREENCHIDOS EXIBIDOS NA PÁGINA (DESIGN LIMPO E HOMOLOGADO)
         ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        
        {/* Card 1: Instruções de Maquinação e Qualidade (Chão de Fábrica) */}
        <div className="lg:col-span-7 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/90 dark:border-slate-800 p-5 shadow-sm space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400">
                  <FileText size={18} />
                </div>
                <div>
                  <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight">
                    Instruções Operacionais de Maquinação
                  </h4>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">
                    Orientações de Chão de Fábrica e PCP
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleOpenModal}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold transition-all cursor-pointer"
              >
                <Edit3 size={13} />
                <span>Editar</span>
              </button>
            </div>

            {/* Texto das Instruções de Maquinação */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800/80 text-xs leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap font-sans">
              {formData.instrucoesMaquinacao || 'Nenhuma instrução específica informada. Processamento padrão de rebenefício.'}
            </div>

            {/* Parâmetros da Qualidade */}
            <div className="grid grid-cols-3 gap-3 pt-1">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/40 border border-slate-200/60 dark:border-slate-800/60">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Tipo de Café</span>
                <span className="text-xs font-black text-slate-800 dark:text-slate-200 mt-0.5 block truncate">
                  {formData.parametrosReferencia?.tipoCafe || 'Arábica Bica Corrida'}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/40 border border-slate-200/60 dark:border-slate-800/60">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Umidade Alvo</span>
                <span className="text-xs font-black text-cyan-600 dark:text-cyan-400 mt-0.5 block font-mono">
                  {formData.parametrosReferencia?.umidadeAlvo || 11.5}%
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/40 border border-slate-200/60 dark:border-slate-800/60">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Defeitos Máximos</span>
                <span className="text-xs font-black text-amber-600 dark:text-amber-400 mt-0.5 block font-mono">
                  {formData.parametrosReferencia?.defeitosMaximos || 12} defeitos
                </span>
              </div>
            </div>
          </div>

          <div className="text-[11px] text-slate-400 flex items-center justify-between border-t border-slate-100 dark:border-slate-800/80 pt-2.5">
            <span>Responsável pelo Registro: <strong>{formData.usuarioAbertura}</strong></span>
            <span>Data de abertura: <strong>{new Date(formData.dataHoraAbertura).toLocaleDateString('pt-BR')}</strong></span>
          </div>
        </div>

        {/* Card 2: Identificação Geral e Certificação */}
        <div className="lg:col-span-5 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/90 dark:border-slate-800 p-5 shadow-sm space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-600 dark:text-cyan-400">
                  <ShieldCheck size={18} />
                </div>
                <div>
                  <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight">
                    Identificação e Certificação
                  </h4>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">
                    Pré-Definidos da Fila Oficial
                  </span>
                </div>
              </div>

              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border font-mono ${
                formData.certificadoRfaConfirmado
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
              }`}>
                {formData.certificadoRfaConfirmado ? 'Certificado RFA' : 'Convencional'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/40 border border-slate-200/60 dark:border-slate-800/60">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Nº Guia de Serviço</span>
                <span className="text-base font-black text-slate-900 dark:text-white font-mono mt-0.5 block">
                  {formData.guiaServicoFormatada || guia.numeroGuia}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/40 border border-slate-200/60 dark:border-slate-800/60">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Volume da Guia</span>
                <span className="text-base font-black text-cyan-600 dark:text-cyan-400 font-mono mt-0.5 block">
                  {Number(guia.quantidadeSacas).toLocaleString('pt-BR')} scs
                </span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/40 border border-slate-200/60 dark:border-slate-800/60">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Cliente / Depositante</span>
              <span className="text-sm font-bold text-slate-800 dark:text-slate-200 mt-0.5 block truncate">
                {guia.depositante}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/40 border border-slate-200/60 dark:border-slate-800/60">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Observações da Qualidade</span>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
                {formData.observacoesQualidade || 'Classificação padrão.'}
              </p>
            </div>
          </div>

          <div className="pt-2 text-right">
            <button
              type="button"
              onClick={handleOpenModal}
              className="text-xs font-bold text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer"
            >
              Alterar parâmetros gerais no pop-up →
            </button>
          </div>
        </div>
      </div>

      {/* =========================================================================
          3. TABELAS DE PARÂMETROS DO CLASSIFICADOR, MESA DENSIMÉTRICA E ELETRÔNICAS
         ========================================================================= */}
      <div className="rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/90 dark:border-slate-800 p-5 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-600 dark:text-cyan-400">
              <Sliders size={18} />
            </div>
            <div>
              <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight">
                Padrões Regulatórios: Classificador, Mesa Densimétrica e Eletrônicas
              </h4>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">
                Parâmetros definidos para a equipe operacional de linha
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer"
          >
            <Edit3 size={13} />
            <span>Editar Parâmetros</span>
          </button>
        </div>

        {/* 3.1 Peneiras Alvo do Classificador */}
        <div className="space-y-2">
          <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 block font-mono">
            Classificador • Peneiras Alvo (Maior Concentração):
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {(formData.classificadorPeneirasAlvo || DEFAULT_CLASSIFICADOR_PENEIRAS).map((item, idx) => (
              <div 
                key={idx}
                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800/80 text-center space-y-1"
              >
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block font-mono">
                  Posição 0{idx + 1}
                </span>
                <span className="text-sm font-black text-cyan-600 dark:text-cyan-400 font-mono block">
                  {item || '-'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 3.2 Mesas Densimétricas e Eletrônicas */}
        <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 block font-mono">
            Regulagem de Cortes: Mesa Densimétrica e Selecionadoras Eletrônicas:
          </span>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-center border-collapse">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 font-mono">
                  <th className="p-2.5 text-left rounded-l-xl font-black uppercase">Equipamento / Regra</th>
                  {(formData.mesasEletronicas || DEFAULT_MESAS_ELETRONICAS).map((item, idx) => (
                    <th key={idx} className="p-2.5 font-black uppercase text-cyan-600 dark:text-cyan-400">
                      Pen. {item.peneira}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                <tr>
                  <td className="p-2.5 text-left font-bold text-slate-600 dark:text-slate-400">
                    Mesa Densimétrica <span className="text-[10px] text-slate-400">(TIPO X - 1) =</span>
                  </td>
                  {(formData.mesasEletronicas || DEFAULT_MESAS_ELETRONICAS).map((item, idx) => (
                    <td key={idx} className="p-2.5 font-black text-slate-900 dark:text-white">
                      <span className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                        {item.tipoMesa || '-'}
                      </span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-2.5 text-left font-bold text-slate-600 dark:text-slate-400">
                    Selecionadoras Eletrônicas <span className="text-[10px] text-slate-400">(TIPO) =</span>
                  </td>
                  {(formData.mesasEletronicas || DEFAULT_MESAS_ELETRONICAS).map((item, idx) => (
                    <td key={idx} className="p-2.5 font-black text-slate-900 dark:text-white">
                      <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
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
          4. BANNER DE LIBERAÇÃO PARA A PRÓXIMA ETAPA (LIBERAÇÃO DE LINHA)
         ========================================================================= */}
      <div className={`p-5 rounded-2xl border transition-all ${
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
                  ? 'Os parâmetros da guia estão homologados. A aba "Liberação de Linha" está desbloqueada para inspeção.'
                  : 'Após conferir as instruções e parâmetros, clique no botão ao lado para liberar a aba "Liberação de Linha".'}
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
          5. POP-UP MODAL ("ABA POP UP QUE O USUÁRIO PREENCHE")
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
                    Preencha as diretrizes operacionais de maquinação e os padrões de peneira e mesa.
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

            {/* Abas internas do Modal */}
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
                2. Classificador (Peneiras Alvo)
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
                3. Mesas e Eletrônicas
              </button>
              <button
                type="button"
                onClick={() => setModalTab('identificacao')}
                className={`px-3.5 py-2 rounded-t-xl text-xs font-bold transition-all border-b-2 cursor-pointer ${
                  modalTab === 'identificacao'
                    ? 'border-cyan-500 text-cyan-600 dark:text-cyan-400 bg-cyan-50/50 dark:bg-cyan-950/20'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                4. Identificação e RFA
              </button>
            </div>

            {/* Conteúdo rolável do Modal */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1">
              {/* TAB 1: INSTRUÇÕES DE MAQUINAÇÃO E QUALIDADE */}
              {modalTab === 'instrucoes' && (
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 block mb-1">
                      Instruções de Maquinação (Como Maquinar o Lote):
                    </label>
                    <textarea
                      rows={4}
                      value={tempData.instrucoesMaquinacao || ''}
                      onChange={(e) => setTempData(prev => ({ ...prev, instrucoesMaquinacao: e.target.value }))}
                      placeholder="Descreva aqui instruções operacionais para o chão de fábrica (ex: velocidade de corte, peneira de corte, atenção a impurezas, ensaque...)"
                      className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-cyan-500/30"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 block mb-1">
                        Tipo de Café
                      </label>
                      <input
                        type="text"
                        value={tempData.parametrosReferencia?.tipoCafe || ''}
                        onChange={(e) => setTempData(prev => ({
                          ...prev,
                          parametrosReferencia: { ...prev.parametrosReferencia, tipoCafe: e.target.value }
                        }))}
                        className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-cyan-500/30 font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 block mb-1">
                        Umidade Alvo (%)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={tempData.parametrosReferencia?.umidadeAlvo ?? 11.5}
                        onChange={(e) => setTempData(prev => ({
                          ...prev,
                          parametrosReferencia: { ...prev.parametrosReferencia, umidadeAlvo: parseFloat(e.target.value) || 0 }
                        }))}
                        className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-cyan-500/30 font-bold font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 block mb-1">
                        Defeitos Máximos Permitidos
                      </label>
                      <input
                        type="number"
                        value={tempData.parametrosReferencia?.defeitosMaximos ?? 12}
                        onChange={(e) => setTempData(prev => ({
                          ...prev,
                          parametrosReferencia: { ...prev.parametrosReferencia, defeitosMaximos: parseInt(e.target.value) || 0 }
                        }))}
                        className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-cyan-500/30 font-bold font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 block mb-1">
                      Observações da Qualidade e PCP:
                    </label>
                    <textarea
                      rows={2}
                      value={tempData.observacoesQualidade || ''}
                      onChange={(e) => setTempData(prev => ({ ...prev, observacoesQualidade: e.target.value }))}
                      placeholder="Observações complementares da classificação ou do lote..."
                      className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-cyan-500/30"
                    />
                  </div>
                </div>
              )}

              {/* TAB 2: CLASSIFICADOR */}
              {modalTab === 'classificador' && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-500">
                    Defina as 7 concentrações de peneiras alvo de maior concentração:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {(tempData.classificadorPeneirasAlvo || DEFAULT_CLASSIFICADOR_PENEIRAS).map((val, idx) => (
                      <div key={idx} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                        <label className="text-[10px] font-black uppercase text-slate-400 block mb-1 font-mono">
                          Posição 0{idx + 1}
                        </label>
                        <input
                          type="text"
                          value={val}
                          onChange={(e) => {
                            const list = [...(tempData.classificadorPeneirasAlvo || DEFAULT_CLASSIFICADOR_PENEIRAS)];
                            list[idx] = e.target.value;
                            setTempData(prev => ({ ...prev, classificadorPeneirasAlvo: list }));
                          }}
                          placeholder="Ex: 15 - 23%"
                          className="w-full p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-black font-mono text-cyan-600 dark:text-cyan-400 outline-none"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 3: MESAS E ELETRÔNICAS */}
              {modalTab === 'mesas' && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-500">
                    Configure os tipos esperados para cada peneira na Mesa Densimétrica e Selecionadoras Eletrônicas:
                  </p>
                  <div className="space-y-2">
                    {(tempData.mesasEletronicas || DEFAULT_MESAS_ELETRONICAS).map((item, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 items-center">
                        <div className="col-span-3 sm:col-span-2 font-mono font-black text-xs text-cyan-600 dark:text-cyan-400">
                          Pen. {item.peneira}
                        </div>
                        <div className="col-span-4 sm:col-span-5">
                          <label className="text-[9px] font-bold text-slate-400 uppercase block">Tipo Mesa Densimétrica</label>
                          <input
                            type="text"
                            value={item.tipoMesa}
                            onChange={(e) => {
                              const list = [...(tempData.mesasEletronicas || DEFAULT_MESAS_ELETRONICAS)];
                              list[idx] = { ...list[idx], tipoMesa: e.target.value };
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
                            value={item.tipoEletronica}
                            onChange={(e) => {
                              const list = [...(tempData.mesasEletronicas || DEFAULT_MESAS_ELETRONICAS)];
                              list[idx] = { ...list[idx], tipoEletronica: e.target.value };
                              setTempData(prev => ({ ...prev, mesasEletronicas: list }));
                            }}
                            placeholder="Ex: 2, 3, 3/4"
                            className="w-full p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold outline-none"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 4: IDENTIFICAÇÃO E RFA */}
              {modalTab === 'identificacao' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 block mb-1">
                        Nº da Guia de Serviço Formatada:
                      </label>
                      <input
                        type="text"
                        value={tempData.guiaServicoFormatada || ''}
                        onChange={(e) => setTempData(prev => ({ ...prev, guiaServicoFormatada: e.target.value }))}
                        placeholder="Ex: RC0646/26"
                        className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm font-black font-mono text-slate-900 dark:text-white outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 block mb-1">
                        Certificação RFA:
                      </label>
                      <button
                        type="button"
                        onClick={() => setTempData(prev => ({ ...prev, certificadoRfaConfirmado: !prev.certificadoRfaConfirmado }))}
                        className={`w-full py-3 px-4 rounded-xl font-black text-sm tracking-wider uppercase transition-all cursor-pointer shadow-xs ${
                          tempData.certificadoRfaConfirmado
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white ring-2 ring-emerald-500/30'
                            : 'bg-red-700 hover:bg-red-600 text-white ring-2 ring-red-500/30'
                        }`}
                      >
                        {tempData.certificadoRfaConfirmado ? 'SIM (RFA Certificado)' : 'NÃO (Convencional)'}
                      </button>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1 text-xs">
                    <span className="font-bold text-slate-600 dark:text-slate-300">Cliente / Depositante:</span>
                    <p className="font-black text-slate-900 dark:text-white">{guia.depositante}</p>
                    <span className="font-bold text-slate-600 dark:text-slate-300 block pt-1">Volume Programado:</span>
                    <p className="font-mono font-black text-cyan-600 dark:text-cyan-400">{Number(guia.quantidadeSacas).toLocaleString('pt-BR')} sacas</p>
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
