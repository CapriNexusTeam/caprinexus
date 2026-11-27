// src/components/patioLogistica/components/PortariaSequentialChecklist.tsx
import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Camera,
  Truck,
  Plus,
  Lock,
  ChevronRight,
  ChevronLeft,
  RotateCcw,
  Edit3,
  Sparkles,
  Droplet,
  Trash2,
  ZoomIn,
  BookOpen,
  Check,
  Info,
  AlertCircle,
  FileText
} from 'lucide-react';
import {
  VeiculoPatio,
  FotoEvidencia,
  RespostaChecklist,
  ItemChecklistConfig,
  CategoriaFotoPortaria,
  isOperacaoContainer
} from '../types';

export interface PortariaSequentialChecklistProps {
  veiculos: VeiculoPatio[];
  veiculoId: string;
  placaManual: string;
  motoristaManual: string;
  responsavel: string;
  respostas: Record<string, RespostaChecklist>;
  fotosLocais: FotoEvidencia[];
  observacaoGeral: string;
  checklistEmEdicaoId: string | null;
  onSelecionarVeiculo: (veiculoId: string) => void;
  onAtualizarPlaca: (placa: string) => void;
  onAtualizarMotorista: (motorista: string) => void;
  onAtualizarResponsavel: (resp: string) => void;
  onToggleRespostaBoolean: (item: ItemChecklistConfig, aprovado: boolean) => void;
  onSelectResposta: (item: ItemChecklistConfig, valor: string) => void;
  onTextResposta: (item: ItemChecklistConfig, texto: string) => void;
  onAtualizarObservacaoGeral: (obs: string) => void;
  onSalvarChecklist: (e: React.FormEvent) => void;
  onAbrirNovaEntrada: () => void;
  onAbrirManual: () => void;
  onAbrirCamera: (categoria?: string) => void;
  onRemoverFoto: (fotoId: string) => void;
  onZoomFoto: (foto: FotoEvidencia) => void;
  fileInputRef: React.RefObject<HTMLInputElement>;
  nativeCameraInputRef: React.RefObject<HTMLInputElement>;
  setItemUploadAlvo: (itemAlvo: string | null) => void;
  onCancelarEdicao: () => void;
}

export type EtapaPortariaId = 1 | 2 | 3 | 4 | 5;

const STORAGE_DRAFT_KEY = 'capri_checklist_portaria_draft_v2';

export const CATEGORIAS_FOTO_PORTARIA: Array<{ id: CategoriaFotoPortaria; label: string; descricao: string }> = [
  { id: 'frente', label: 'Frente e Placa', descricao: 'Foto frontal nítida com placa legível' },
  { id: 'traseira', label: 'Traseira e Lanternas', descricao: 'Traseira do veículo e estado de lanternas' },
  { id: 'lateral_direita', label: 'Lateral Direita', descricao: 'Carroceria e pneus do lado direito' },
  { id: 'lateral_esquerda', label: 'Lateral Esquerda', descricao: 'Carroceria e pneus do lado esquerdo' },
  { id: 'tanque', label: 'Tanque de Combustível', descricao: 'Tampa e ausência de vazamentos' },
  { id: 'outros', label: 'Outras Evidências', descricao: 'Detalhes adicionais de inspeção' }
];

export const PortariaSequentialChecklist: React.FC<PortariaSequentialChecklistProps> = ({
  veiculos,
  veiculoId,
  placaManual,
  motoristaManual,
  responsavel,
  respostas,
  fotosLocais,
  observacaoGeral,
  checklistEmEdicaoId,
  onSelecionarVeiculo,
  onAtualizarPlaca,
  onAtualizarMotorista,
  onAtualizarResponsavel,
  onToggleRespostaBoolean,
  onTextResposta,
  onAtualizarObservacaoGeral,
  onSalvarChecklist,
  onAbrirNovaEntrada,
  onAbrirManual,
  onAbrirCamera,
  onRemoverFoto,
  onZoomFoto,
  fileInputRef,
  setItemUploadAlvo,
  onCancelarEdicao
}) => {
  // Etapa ativa no fluxo sequencial (1 a 5)
  const [etapaAtiva, setEtapaAtiva] = useState<EtapaPortariaId>(1);
  const [etapaAtingidaMax, setEtapaAtingidaMax] = useState<EtapaPortariaId>(1);
  const [categoriaFotoAtiva, setCategoriaFotoAtiva] = useState<CategoriaFotoPortaria>('frente');
  const [alertaValidacao, setAlertaValidacao] = useState<string | null>(null);

  // Identifica veículo vinculado
  const veiculoVinculado = useMemo(() => {
    return veiculos.find(v => v.id === veiculoId || (placaManual && v.placa === placaManual));
  }, [veiculos, veiculoId, placaManual]);

  const operacaoAtual = veiculoVinculado?.operacao || 'Recebimento e Expedição';
  const isContainer = isOperacaoContainer(operacaoAtual);

  // Status de respostas
  const respVazamento = respostas['vazamento_oleo'];
  const respLimpeza = respostas['precisa_limpeza'];

  const vazamentoRespondido = respVazamento && typeof respVazamento.aprovado === 'boolean';
  const temVazamentoAtivo = respVazamento?.aprovado === false;

  const limpezaRespondida = respLimpeza && typeof respLimpeza.aprovado === 'boolean';

  // Validação estrita por etapa para avanço bloqueante
  const isEtapa1Valida = Boolean(placaManual.trim() && responsavel.trim());
  const isEtapa2Valida = Boolean(
    vazamentoRespondido && (!temVazamentoAtivo || (respVazamento?.observacao && respVazamento.observacao.trim().length > 3))
  );
  const isEtapa3Valida = Boolean(limpezaRespondida);
  const isEtapa4Valida = true; // No container é dispensado; em carga geral fotos são recomendadas na portaria

  // Cálculo da maior etapa que o usuário tem permissão para acessar
  useEffect(() => {
    if (checklistEmEdicaoId) {
      setEtapaAtingidaMax(5);
      return;
    }
    let maxPermitido: EtapaPortariaId = 1;
    if (isEtapa1Valida) maxPermitido = 2;
    if (isEtapa1Valida && isEtapa2Valida) maxPermitido = 3;
    if (isEtapa1Valida && isEtapa2Valida && isEtapa3Valida) maxPermitido = 4;
    if (isEtapa1Valida && isEtapa2Valida && isEtapa3Valida && isEtapa4Valida) maxPermitido = 5;

    setEtapaAtingidaMax(prev => Math.max(prev, maxPermitido) as EtapaPortariaId);
  }, [checklistEmEdicaoId, isEtapa1Valida, isEtapa2Valida, isEtapa3Valida, isEtapa4Valida]);

  // Persistência de rascunho em localStorage
  useEffect(() => {
    try {
      if (placaManual.trim() || veiculoId) {
        const draft = {
          placaManual,
          motoristaManual,
          responsavel,
          respostas,
          observacaoGeral,
          etapaAtiva,
          timestamp: Date.now()
        };
        localStorage.setItem(STORAGE_DRAFT_KEY, JSON.stringify(draft));
      }
    } catch (_) {}
  }, [placaManual, motoristaManual, responsavel, respostas, observacaoGeral, etapaAtiva, veiculoId]);

  // Recupera rascunho ao inicializar se campos estiverem vazios e não for edição
  useEffect(() => {
    if (!checklistEmEdicaoId && !placaManual && !veiculoId) {
      try {
        const saved = localStorage.getItem(STORAGE_DRAFT_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && Date.now() - (parsed.timestamp || 0) < 12 * 60 * 60 * 1000) {
            if (parsed.placaManual && !placaManual) onAtualizarPlaca(parsed.placaManual);
            if (parsed.motoristaManual && !motoristaManual) onAtualizarMotorista(parsed.motoristaManual);
            if (parsed.responsavel && responsavel === 'Operador Local') onAtualizarResponsavel(parsed.responsavel);
            if (parsed.etapaAtiva && parsed.etapaAtiva <= 5) setEtapaAtiva(parsed.etapaAtiva);
          }
        }
      } catch (_) {}
    }
  }, [checklistEmEdicaoId]);

  // Limpa rascunho após salvar com sucesso
  const handleFinalSubmit = (e: React.FormEvent) => {
    try {
      localStorage.removeItem(STORAGE_DRAFT_KEY);
    } catch (_) {}
    onSalvarChecklist(e);
  };

  // Cálculo de progresso percentual geral
  const progressoPercent = useMemo(() => {
    let pontos = 0;
    if (isEtapa1Valida) pontos += 20;
    if (isEtapa2Valida) pontos += 25;
    if (isEtapa3Valida) pontos += 25;
    if (fotosLocais.length > 0 || isContainer) pontos += 15;
    if (etapaAtiva === 5) pontos += 15;
    return Math.min(100, pontos);
  }, [isEtapa1Valida, isEtapa2Valida, isEtapa3Valida, fotosLocais.length, isContainer, etapaAtiva]);

  // Navega para etapa com validação bloqueante estrita e feedback claro
  const tentarNavegarEtapa = (destino: EtapaPortariaId) => {
    if (destino === etapaAtiva) return;

    if (destino > etapaAtiva) {
      if (etapaAtiva === 1 && !isEtapa1Valida) {
        setAlertaValidacao('Atenção: A identificação da Placa do veículo e do Responsável pelo checklist é obrigatória para avançar.');
        return;
      }
      if (etapaAtiva === 2 && !isEtapa2Valida) {
        if (!vazamentoRespondido) {
          setAlertaValidacao('Atenção: A verificação de vazamento de óleo ou combustível é obrigatória. Selecione Conforme ou Não Conforme.');
        } else if (temVazamentoAtivo) {
          setAlertaValidacao('Atenção: Quando houver vazamento detectado, a justificativa e o local da ocorrência devem ser descritos.');
        }
        return;
      }
      if (etapaAtiva === 3 && !isEtapa3Valida) {
        setAlertaValidacao('Atenção: A avaliação da limpeza e asseio da carroceria é obrigatória. Selecione Conforme ou Não Conforme.');
        return;
      }

      // Validação acumulada caso clique direto em etapas futuras no stepper
      if (destino > 1 && !isEtapa1Valida) {
        setAlertaValidacao('Atenção: Conclua a Etapa 1 (Identificação do Veículo) antes de prosseguir.');
        return;
      }
      if (destino > 2 && !isEtapa2Valida) {
        setAlertaValidacao('Atenção: Conclua a Etapa 2 (Vazamento de Óleo) antes de prosseguir.');
        return;
      }
      if (destino > 3 && !isEtapa3Valida) {
        setAlertaValidacao('Atenção: Conclua a Etapa 3 (Limpeza da Carroceria) antes de prosseguir.');
        return;
      }
    }

    setAlertaValidacao(null);
    setEtapaAtiva(destino);
    window.scrollTo({ top: 120, behavior: 'smooth' });
  };

  const ETAPAS_CONFIG: Array<{
    id: EtapaPortariaId;
    titulo: string;
    subtitulo: string;
    valida: boolean;
    acaoNecessaria: string;
  }> = [
    {
      id: 1,
      titulo: 'Veículo e Motorista',
      subtitulo: 'Identificação na Portaria',
      valida: isEtapa1Valida,
      acaoNecessaria: isEtapa1Valida
        ? 'Identificação concluída. Avance para a Verificação 2.'
        : 'Informe a placa do veículo e o nome do responsável pelo checklist.'
    },
    {
      id: 2,
      titulo: 'Vazamento de Óleo',
      subtitulo: 'Item Bloqueante',
      valida: isEtapa2Valida,
      acaoNecessaria: !vazamentoRespondido
        ? 'Inspecione o motor, cárter e tanque e selecione Conforme ou Não Conforme.'
        : temVazamentoAtivo && (!respVazamento?.observacao || respVazamento.observacao.trim().length <= 3)
        ? 'Descreva a ocorrência do vazamento detectado para justificar a retenção.'
        : 'Inspeção de vazamento avaliada. Avance para a Etapa 3.'
    },
    {
      id: 3,
      titulo: 'Limpeza da Carroceria',
      subtitulo: 'Varrição e Asseio',
      valida: isEtapa3Valida,
      acaoNecessaria: !limpezaRespondida
        ? 'Avalie se a carroceria está limpa e seca ou se necessita varrição/limpeza.'
        : 'Condição da carroceria avaliada. Avance para o Registro de Fotos.'
    },
    {
      id: 4,
      titulo: 'Fotos e Evidências',
      subtitulo: isContainer ? 'Dispensado (Container)' : 'Registro Fotográfico',
      valida: true,
      acaoNecessaria: isContainer
        ? 'Fotos dispensadas na Portaria para contêiner. Avance para a Liberação Final.'
        : 'Capture ou anexe fotos dos ângulos do veículo ou avance para a Liberação Final.'
    },
    {
      id: 5,
      titulo: 'Liberação e Destino',
      subtitulo: 'Encaminhamento Final',
      valida: isEtapa1Valida && isEtapa2Valida && isEtapa3Valida,
      acaoNecessaria: 'Revise os dados e confirme a liberação para direcionar o caminhão.'
    }
  ];

  return (
    <div className="space-y-6 animate-fade-in select-none">
      {/* =========================================================================
          CABEÇALHO PROFISSIONAL E MODERNO DA PORTARIA
          ========================================================================= */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-900 to-teal-950/80 border border-teal-500/30 rounded-3xl p-5 sm:p-6 shadow-xl relative overflow-hidden">
        {/* Glow de fundo suave */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-teal-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-teal-500/20 text-teal-300 border border-teal-500/40">
                Checklist Oficial da Portaria
              </span>
              <span className="text-xs text-slate-400 font-medium">
                Triagem primária e liberação de entrada no pátio
              </span>
            </div>

            <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
              <ShieldCheck className="w-6 h-6 text-teal-400 shrink-0" />
              <span>Conferência de Entrada e Triagem</span>
            </h2>

            <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
              Verificações sequenciais obrigatórias na chegada do veículo. Complete cada etapa para liberar o avanço e emitir o direcionamento para a Balança ou Armazém.
            </p>
          </div>

          {/* Ações Rápidas: Manual e Botão Pulsante Nova Entrada */}
          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            <button
              type="button"
              onClick={onAbrirManual}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 transition cursor-pointer min-h-[44px]"
              title="Consultar instruções operacionais da Portaria"
            >
              <BookOpen size={16} className="text-teal-400" />
              <span>Manual</span>
            </button>

            {/* BOTÃO NOVA ENTRADA NO PÁTIO — PULSAÇÃO SUAVE E MODERNA DE ALTO CONTRASTE */}
            <button
              type="button"
              onClick={onAbrirNovaEntrada}
              className="animate-portaria-pulse inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-teal-500 via-emerald-600 to-teal-600 hover:from-teal-400 hover:to-emerald-500 text-slate-950 font-black text-xs sm:text-sm shadow-lg shadow-teal-500/30 ring-2 ring-teal-400/80 transition-all cursor-pointer select-none active:scale-95 border border-teal-300/60 min-h-[44px]"
              title="Registrar Nova Entrada de Veículo no Pátio"
              aria-label="Registrar Nova Entrada de Veículo no Pátio"
            >
              <div className="w-5 h-5 rounded-full bg-slate-950/20 text-slate-950 flex items-center justify-center font-black">
                <Plus size={14} strokeWidth={3} />
              </div>
              <span>Nova Entrada no Pátio</span>
            </button>
          </div>
        </div>

        {/* =========================================================================
            BARRA DE PROGRESSO GERAL DO CHECKLIST
            ========================================================================= */}
        <div className="mt-5 pt-4 border-t border-slate-800/80 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-300 flex items-center gap-1.5">
              <span>Etapa {etapaAtiva} de 5:</span>
              <strong className="text-teal-400">{ETAPAS_CONFIG[etapaAtiva - 1].titulo}</strong>
            </span>
            <span className="font-mono font-black text-teal-300 bg-teal-950/60 px-2 py-0.5 rounded border border-teal-800/60 text-[11px]">
              {progressoPercent}% Concluído
            </span>
          </div>

          {/* Trilho da Barra */}
          <div className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden border border-slate-700/60">
            <div
              className="h-full bg-gradient-to-r from-teal-500 via-emerald-400 to-teal-300 transition-all duration-300 shadow-sm"
              style={{ width: `${progressoPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* =========================================================================
          STEPPER SEQUENCIAL DE NAVEGAÇÃO ENTRE AS 5 ETAPAS (DESKTOP E MOBILE)
          ========================================================================= */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-3">
        {ETAPAS_CONFIG.map((et) => {
          const isAtiva = etapaAtiva === et.id;
          const isConcluida = et.valida && et.id < etapaAtiva;
          const isBloqueada = et.id > etapaAtingidaMax && !et.valida;

          return (
            <button
              key={et.id}
              type="button"
              disabled={isBloqueada}
              onClick={() => tentarNavegarEtapa(et.id)}
              className={`p-3 rounded-2xl border text-left transition-all flex flex-col justify-between cursor-pointer select-none relative overflow-hidden min-h-[74px] ${
                isAtiva
                  ? 'border-teal-400 bg-teal-500/15 dark:bg-teal-950/50 shadow-md ring-2 ring-teal-500/40 text-white'
                  : isConcluida
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-slate-200 hover:bg-emerald-500/20'
                  : isBloqueada
                  ? 'border-slate-800 bg-slate-900/40 text-slate-500 opacity-60 cursor-not-allowed'
                  : 'border-slate-800 bg-slate-900/80 text-slate-300 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span
                  className={`w-6 h-6 rounded-full text-xs font-black flex items-center justify-center leading-none ${
                    isConcluida
                      ? 'bg-emerald-500 text-slate-950 font-black'
                      : isAtiva
                      ? 'bg-teal-500 text-slate-950 font-black ring-2 ring-teal-400/60'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {isConcluida ? <Check size={13} strokeWidth={3} /> : et.id}
                </span>

                {isBloqueada ? (
                  <span className="flex items-center gap-1 text-[10px] text-slate-500 font-bold">
                    <Lock size={12} />
                    Bloqueada
                  </span>
                ) : isConcluida ? (
                  <span className="flex items-center gap-1 text-[10px] text-emerald-400 font-bold">
                    <CheckCircle2 size={13} />
                    Concluída
                  </span>
                ) : isAtiva ? (
                  <span className="flex items-center gap-1 text-[10px] text-teal-300 font-bold">
                    <span className="w-2 h-2 rounded-full bg-teal-400 animate-pulse" />
                    Etapa Atual
                  </span>
                ) : (
                  <span className="text-[10px] text-slate-400 font-bold">Disponível</span>
                )}
              </div>

              <div>
                <h4 className={`text-xs font-black truncate ${isAtiva ? 'text-teal-300' : 'text-slate-100'}`}>
                  {et.titulo}
                </h4>
                <p className="text-[10px] text-slate-400 truncate mt-0.5">
                  {et.subtitulo}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Card Informativo com a Próxima Ação Necessária */}
      <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div className="flex items-start sm:items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-teal-500/15 text-teal-400 flex items-center justify-center shrink-0 border border-teal-500/20">
            <Info size={16} />
          </div>
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-teal-400 block">
              Instrução Operacional · Etapa {etapaAtiva} de 5
            </span>
            <span className="text-xs text-slate-200 font-bold block mt-0.5">
              {ETAPAS_CONFIG[etapaAtiva - 1].acaoNecessaria}
            </span>
          </div>
        </div>

        {/* Resumo Rápido da Identificação se preenchido e etapa > 1 */}
        {etapaAtiva > 1 && placaManual.trim() && (
          <div className="flex items-center gap-2 bg-slate-950 px-3 py-1.5 rounded-xl border border-slate-800 text-xs shrink-0">
            <Truck size={14} className="text-teal-400 shrink-0" />
            <span className="font-mono font-black text-white">{placaManual}</span>
            <span className="text-slate-500">|</span>
            <span className="text-slate-300 truncate max-w-[150px]">{motoristaManual || 'Motorista'}</span>
            <button
              type="button"
              onClick={() => tentarNavegarEtapa(1)}
              className="text-[11px] text-teal-400 hover:text-teal-300 underline ml-1 cursor-pointer"
              title="Editar identificação do veículo"
            >
              Editar
            </button>
          </div>
        )}
      </div>

      {/* Mensagem de Alerta Bloqueante */}
      {alertaValidacao && (
        <div className="p-4 rounded-2xl bg-rose-950/70 border border-rose-500/80 text-rose-200 text-xs font-bold flex items-start gap-3 shadow-md animate-fade-in">
          <AlertCircle size={18} className="text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1">
            <span className="block text-sm font-black text-white">Item Obrigatório Pendente</span>
            <span className="block text-xs text-rose-200 mt-0.5">{alertaValidacao}</span>
          </div>
          <button
            type="button"
            onClick={() => setAlertaValidacao(null)}
            className="text-rose-300 hover:text-white text-xs font-bold p-1 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Alerta de Modo de Atualização se for edição */}
      {checklistEmEdicaoId && (
        <div className="p-3.5 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-amber-200 text-xs font-bold flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2">
            <Edit3 size={16} className="text-amber-400 shrink-0" />
            <span>Modo de Atualização: alterando dados do veículo <strong className="font-mono text-sm text-white">{placaManual}</strong></span>
          </div>
          <button
            type="button"
            onClick={onCancelarEdicao}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition cursor-pointer self-start sm:self-auto min-h-[40px]"
          >
            <RotateCcw size={13} />
            Cancelar Atualização
          </button>
        </div>
      )}

      {/* =========================================================================
          FORMULÁRIO PRINCIPAL COM CHECKS BLOQUEANTES SEQUENCIAIS
          ========================================================================= */}
      <form onSubmit={handleFinalSubmit} className="space-y-6">
        {/* =====================================================================
            ETAPA 1: IDENTIFICAÇÃO DO VEÍCULO E MOTORISTA
            ===================================================================== */}
        {etapaAtiva === 1 && (
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 space-y-5 shadow-lg animate-fade-in">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-teal-500/15 text-teal-400 flex items-center justify-center border border-teal-500/30 shrink-0">
                  <Truck size={20} />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">
                    Etapa 1 — Identificação do Veículo e Entrada
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Selecione um caminhão que já esteja na fila da Portaria ou informe os dados diretamente.
                  </p>
                </div>
              </div>

              <span className={`text-[11px] font-black px-3 py-1 rounded-full border ${isEtapa1Valida ? 'bg-emerald-950/70 text-emerald-300 border-emerald-700/60' : 'bg-amber-950/70 text-amber-300 border-amber-700/60'}`}>
                {isEtapa1Valida ? 'Preenchido' : 'Obrigatório'}
              </span>
            </div>

            {/* Fila Rápida de Caminhões na Portaria */}
            {veiculos.filter(v => v.status === 'Portaria' && !v.bloqueado).length > 0 && (
              <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-2">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                  Caminhões aguardando na Portaria (Clique para vincular):
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                  {veiculos
                    .filter(v => v.status === 'Portaria' && !v.bloqueado)
                    .map(v => {
                      const isSel = veiculoId === v.id || placaManual === v.placa;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => {
                            onSelecionarVeiculo(v.id);
                            setAlertaValidacao(null);
                          }}
                          className={`p-3 rounded-xl border text-left transition cursor-pointer flex items-center justify-between min-h-[48px] ${
                            isSel
                              ? 'border-teal-500 bg-teal-500/20 text-white shadow-xs ring-1 ring-teal-500/40'
                              : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-teal-500/40'
                          }`}
                        >
                          <div>
                            <span className="font-mono font-black text-xs block text-white">
                              {v.placa}
                            </span>
                            <span className="text-[10px] text-slate-400 block truncate">
                              {v.motorista} · {v.operacao}
                            </span>
                          </div>
                          {isSel && <CheckCircle2 size={16} className="text-teal-400" />}
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            {/* Campos Manuais de Placa e Responsável */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Vincular da Fila do Pátio
                </label>
                <select
                  value={veiculoId}
                  onChange={e => {
                    onSelecionarVeiculo(e.target.value);
                    setAlertaValidacao(null);
                  }}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-700 bg-slate-950 text-white text-xs font-semibold focus:border-teal-500 focus:outline-none min-h-[44px]"
                >
                  <option value="">Selecione ou digite abaixo</option>
                  {veiculos.map(v => (
                    <option key={v.id} value={v.id}>
                      {v.placa} · {v.motorista} ({v.operacao})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Placa do Veículo *
                </label>
                <input
                  type="text"
                  required
                  placeholder="ABC1D23"
                  value={placaManual}
                  onChange={e => {
                    onAtualizarPlaca(e.target.value.toUpperCase());
                    setAlertaValidacao(null);
                  }}
                  className={`w-full px-3 py-2.5 rounded-xl border bg-slate-950 text-white text-sm font-mono font-bold uppercase focus:outline-none min-h-[44px] ${
                    alertaValidacao && !placaManual.trim()
                      ? 'border-rose-500 ring-2 ring-rose-500/30'
                      : 'border-slate-700 focus:border-teal-500'
                  }`}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Responsável pelo Checklist *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Nome do conferente / operador"
                  value={responsavel}
                  onChange={e => {
                    onAtualizarResponsavel(e.target.value);
                    setAlertaValidacao(null);
                  }}
                  className={`w-full px-3 py-2.5 rounded-xl border bg-slate-950 text-white text-sm focus:outline-none min-h-[44px] ${
                    alertaValidacao && !responsavel.trim()
                      ? 'border-rose-500 ring-2 ring-rose-500/30'
                      : 'border-slate-700 focus:border-teal-500'
                  }`}
                />
              </div>
            </div>

            {/* Nome do Motorista Opcional */}
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                Nome do Motorista (Opcional)
              </label>
              <input
                type="text"
                placeholder="Nome do motorista transportador"
                value={motoristaManual}
                onChange={e => onAtualizarMotorista(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-700 bg-slate-950 text-white text-xs focus:outline-none focus:border-teal-500 min-h-[44px]"
              />
            </div>

            {/* Botão de Avanço Bloqueante da Etapa 1 */}
            <div className="pt-4 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
              <span className="text-xs text-slate-400">
                {!isEtapa1Valida && (
                  <span className="text-amber-400 font-bold flex items-center gap-1.5">
                    <Info size={15} />
                    Informe a placa do veículo e o responsável para liberar a verificação 2.
                  </span>
                )}
                {isEtapa1Valida && (
                  <span className="text-emerald-400 font-bold flex items-center gap-1.5">
                    <CheckCircle2 size={15} />
                    Veículo e conferente identificados com sucesso.
                  </span>
                )}
              </span>

              <button
                type="button"
                onClick={() => tentarNavegarEtapa(2)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-teal-600 hover:bg-teal-500 text-slate-950 font-black text-xs sm:text-sm shadow-md transition cursor-pointer min-h-[48px]"
              >
                <span>Confirmar e Avançar para Verificação 2</span>
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}

        {/* =====================================================================
            ETAPA 2: INSPEÇÃO DE VAZAMENTO DE ÓLEO E COMBUSTÍVEL (BLOQUEANTE)
            ===================================================================== */}
        {etapaAtiva === 2 && (
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 space-y-5 shadow-lg animate-fade-in">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-400 flex items-center justify-center border border-amber-500/30 shrink-0">
                  <Droplet size={20} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-rose-500/20 text-rose-300 border border-rose-500/40">
                      Check Bloqueante
                    </span>
                    <h3 className="text-base font-black text-white">
                      Etapa 2 — Vazamento de Óleo ou Combustível
                    </h3>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Veículos com vazamento ativo não podem circular no pátio interno sem contenção.
                  </p>
                </div>
              </div>

              <span className="font-mono text-xs text-teal-400 font-bold bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800">
                {placaManual}
              </span>
            </div>

            {/* Pergunta Operacional com Destaque */}
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-4">
              <div className="space-y-1">
                <h4 className="text-sm sm:text-base font-black text-white">
                  Há vazamento de óleo ou combustível visível no veículo?
                </h4>
                <p className="text-xs text-slate-400">
                  Inspecione o motor, cárter, mangueiras e tanque de combustível.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {/* Opção Conforme: Sem Vazamento */}
                <button
                  type="button"
                  onClick={() => {
                    onToggleRespostaBoolean(
                      {
                        id: 'vazamento_oleo',
                        texto: 'Há vazamento de óleo ou combustível no veículo?',
                        bloqueante: true,
                        obrigatorio: true,
                        tipoResposta: 'boolean'
                      },
                      true
                    );
                    setAlertaValidacao(null);
                  }}
                  className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between min-h-[64px] ${
                    respVazamento?.aprovado === true
                      ? 'border-emerald-500 bg-emerald-500/20 text-white shadow-md ring-2 ring-emerald-500/30'
                      : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-emerald-500/40'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                      <CheckCircle2 size={20} />
                    </div>
                    <div>
                      <span className="text-sm font-black block">Conforme · Sem Vazamento</span>
                      <span className="text-[11px] text-slate-400 block">Veículo limpo e estanque</span>
                    </div>
                  </div>
                  {respVazamento?.aprovado === true && <Check size={20} className="text-emerald-400 font-black" />}
                </button>

                {/* Opção Não Conforme: Vazamento Detectado (Bloqueante) */}
                <button
                  type="button"
                  onClick={() => {
                    onToggleRespostaBoolean(
                      {
                        id: 'vazamento_oleo',
                        texto: 'Há vazamento de óleo ou combustível no veículo?',
                        bloqueante: true,
                        obrigatorio: true,
                        tipoResposta: 'boolean'
                      },
                      false
                    );
                    setAlertaValidacao(null);
                  }}
                  className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between min-h-[64px] ${
                    temVazamentoAtivo
                      ? 'border-rose-500 bg-rose-500/25 text-white shadow-md ring-2 ring-rose-500/40'
                      : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-rose-500/40'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center shrink-0">
                      <XCircle size={20} />
                    </div>
                    <div>
                      <span className="text-sm font-black block">Não Conforme · Há Vazamento</span>
                      <span className="text-[11px] text-rose-300 block">Exige justificativa e bloqueia entrada</span>
                    </div>
                  </div>
                  {temVazamentoAtivo && <AlertTriangle size={20} className="text-rose-400 font-black" />}
                </button>
              </div>

              {/* Justificativa Obrigatória se Reprovado */}
              {temVazamentoAtivo && (
                <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-800/80 space-y-2 animate-fade-in">
                  <div className="flex items-center gap-2 text-rose-300 text-xs font-bold">
                    <ShieldAlert size={16} />
                    <span>Atenção: Vazamento é item bloqueante. Descreva o local e ação tomada:</span>
                  </div>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Vazamento no retentor do cárter, veículo retido no pátio externo..."
                    value={respVazamento?.observacao || ''}
                    onChange={e => {
                      onTextResposta(
                        {
                          id: 'vazamento_oleo',
                          texto: 'Há vazamento de óleo ou combustível no veículo?',
                          bloqueante: true,
                          obrigatorio: true,
                          tipoResposta: 'boolean'
                        },
                        e.target.value
                      );
                      setAlertaValidacao(null);
                    }}
                    className="w-full px-3 py-2.5 rounded-xl border border-rose-700 bg-slate-950 text-white text-xs focus:outline-none focus:ring-1 focus:ring-rose-500 min-h-[44px]"
                  />
                </div>
              )}
            </div>

            {/* Botões de Navegação */}
            <div className="pt-4 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => tentarNavegarEtapa(1)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition cursor-pointer min-h-[44px]"
              >
                <ChevronLeft size={16} />
                <span>Voltar para Etapa 1</span>
              </button>

              <button
                type="button"
                onClick={() => tentarNavegarEtapa(3)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-teal-600 hover:bg-teal-500 text-slate-950 font-black text-xs sm:text-sm shadow-md transition cursor-pointer min-h-[48px]"
              >
                <span>Confirmar e Avançar para Etapa 3</span>
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}

        {/* =====================================================================
            ETAPA 3: CONDIÇÃO DE LIMPEZA DA CARROCERIA
            ===================================================================== */}
        {etapaAtiva === 3 && (
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 space-y-5 shadow-lg animate-fade-in">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-teal-500/15 text-teal-400 flex items-center justify-center border border-teal-500/30 shrink-0">
                  <Sparkles size={20} />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">
                    Etapa 3 — Limpeza e Varrição da Carroceria
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Avalie se a carroceria está limpa e seca para o café ou se necessita de limpeza.
                  </p>
                </div>
              </div>

              <span className="font-mono text-xs text-teal-400 font-bold bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800">
                {placaManual}
              </span>
            </div>

            {/* Pergunta de Limpeza */}
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-4">
              <div className="space-y-1">
                <h4 className="text-sm sm:text-base font-black text-white">
                  O veículo precisa de limpeza ou varrição na carroceria?
                </h4>
                <p className="text-xs text-slate-400">
                  Verifique presença de poeira excessiva, restos de carga anterior, água ou odores.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {/* Conforme: Limpo */}
                <button
                  type="button"
                  onClick={() => {
                    onToggleRespostaBoolean(
                      {
                        id: 'precisa_limpeza',
                        texto: 'O veículo precisa de limpeza ou varrição na carroceria?',
                        bloqueante: false,
                        obrigatorio: true,
                        tipoResposta: 'boolean'
                      },
                      true
                    );
                    setAlertaValidacao(null);
                  }}
                  className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between min-h-[64px] ${
                    respLimpeza?.aprovado === true
                      ? 'border-emerald-500 bg-emerald-500/20 text-white shadow-md ring-2 ring-emerald-500/30'
                      : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-emerald-500/40'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                      <CheckCircle2 size={20} />
                    </div>
                    <div>
                      <span className="text-sm font-black block">Conforme · Carroceria Limpa</span>
                      <span className="text-[11px] text-slate-400 block">Sem resíduos ou necessidade de limpeza</span>
                    </div>
                  </div>
                  {respLimpeza?.aprovado === true && <Check size={20} className="text-emerald-400 font-black" />}
                </button>

                {/* Não Conforme: Precisa de Limpeza */}
                <button
                  type="button"
                  onClick={() => {
                    onToggleRespostaBoolean(
                      {
                        id: 'precisa_limpeza',
                        texto: 'O veículo precisa de limpeza ou varrição na carroceria?',
                        bloqueante: false,
                        obrigatorio: true,
                        tipoResposta: 'boolean'
                      },
                      false
                    );
                    setAlertaValidacao(null);
                  }}
                  className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between min-h-[64px] ${
                    respLimpeza?.aprovado === false
                      ? 'border-amber-500 bg-amber-500/20 text-white shadow-md ring-2 ring-amber-500/30'
                      : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-amber-500/40'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                      <AlertTriangle size={20} />
                    </div>
                    <div>
                      <span className="text-sm font-black block">Não Conforme · Precisa Limpeza</span>
                      <span className="text-[11px] text-amber-300 block">Direcionar para varrição ou limpeza</span>
                    </div>
                  </div>
                  {respLimpeza?.aprovado === false && <Check size={20} className="text-amber-400 font-black" />}
                </button>
              </div>
            </div>

            {/* Botões de Navegação */}
            <div className="pt-4 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => tentarNavegarEtapa(2)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition cursor-pointer min-h-[44px]"
              >
                <ChevronLeft size={16} />
                <span>Voltar para Etapa 2</span>
              </button>

              <button
                type="button"
                onClick={() => tentarNavegarEtapa(4)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-teal-600 hover:bg-teal-500 text-slate-950 font-black text-xs sm:text-sm shadow-md transition cursor-pointer min-h-[48px]"
              >
                <span>Confirmar e Avançar para Fotos</span>
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}

        {/* =====================================================================
            ETAPA 4: FOTOGRAFIAS E EVIDÊNCIAS OPERACIONAIS
            ===================================================================== */}
        {etapaAtiva === 4 && (
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 space-y-5 shadow-lg animate-fade-in">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-teal-500/15 text-teal-400 flex items-center justify-center border border-teal-500/30 shrink-0">
                  <Camera size={20} />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">
                    Etapa 4 — Registro de Fotografias e Evidências
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {isContainer
                      ? 'Operação de contêiner com dispensa de fotos na Portaria.'
                      : 'Capture ou anexe evidências das categorias operacionais da Portaria.'}
                  </p>
                </div>
              </div>

              <span className="font-mono text-xs text-teal-400 font-bold bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800">
                {placaManual}
              </span>
            </div>

            {/* Caso 1: Expedição de Container -> Dispensa Oficial */}
            {isContainer ? (
              <div className="p-5 rounded-2xl border border-teal-500/40 bg-teal-950/30 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-teal-500/20 text-teal-300 flex items-center justify-center shrink-0">
                    <CheckCircle2 size={24} />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-white">
                      Expedição de Container — Fotos Dispensadas na Portaria
                    </h4>
                    <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                      Conforme protocolo oficial, a inspeção estrutural completa, fotos do interior e da estufagem são de responsabilidade do Armazém.
                    </p>
                  </div>
                </div>
                <div className="p-3 bg-slate-950/80 rounded-xl border border-slate-800 text-xs text-teal-300 font-semibold flex items-center gap-2">
                  <Check size={16} />
                  <span>Requisito atendido automaticamente. Pode prosseguir para a Liberação Final.</span>
                </div>
              </div>
            ) : (
              /* Caso 2: Recebimento / Mercado Interno -> Fotos Organizadas por Categoria */
              <div className="space-y-4">
                {/* Seletor de Categoria Ativa */}
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                  {CATEGORIAS_FOTO_PORTARIA.map(cat => {
                    const count = fotosLocais.filter(f => f.categoria === cat.id || f.tipo === cat.id).length;
                    const isSel = categoriaFotoAtiva === cat.id;

                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategoriaFotoAtiva(cat.id)}
                        className={`p-2.5 rounded-xl border text-center transition cursor-pointer flex flex-col items-center justify-between min-h-[58px] ${
                          isSel
                            ? 'border-teal-400 bg-teal-500/20 text-white shadow-xs'
                            : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700'
                        }`}
                      >
                        <span className="text-[11px] font-bold block truncate">{cat.label}</span>
                        <span className={`text-[10px] font-mono mt-1 px-1.5 py-0.2 rounded-full ${count > 0 ? 'bg-teal-500 text-slate-950 font-bold' : 'bg-slate-800 text-slate-500'}`}>
                          {count} foto{count !== 1 ? 's' : ''}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Ações de Captura para a Categoria Selecionada */}
                <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="text-xs font-black text-white block">
                      Fotos da Categoria: {CATEGORIAS_FOTO_PORTARIA.find(c => c.id === categoriaFotoAtiva)?.label}
                    </span>
                    <span className="text-[11px] text-slate-400 block mt-0.5">
                      {CATEGORIAS_FOTO_PORTARIA.find(c => c.id === categoriaFotoAtiva)?.descricao}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => onAbrirCamera(categoriaFotoAtiva)}
                      className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer min-h-[40px]"
                    >
                      <Camera size={15} />
                      <span>Câmera</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setItemUploadAlvo(`portaria_cat_${categoriaFotoAtiva}`);
                        if (fileInputRef.current) fileInputRef.current.click();
                      }}
                      className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center gap-1.5 border border-slate-700 transition cursor-pointer min-h-[40px]"
                    >
                      <FileText size={15} />
                      <span>Galeria / Arquivo</span>
                    </button>
                  </div>
                </div>

                {/* Galeria de Fotos */}
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                  {fotosLocais
                    .filter(f => f.categoria === categoriaFotoAtiva || f.tipo === categoriaFotoAtiva)
                    .map(foto => (
                      <div
                        key={foto.id}
                        className="relative group rounded-xl overflow-hidden border border-slate-700 bg-slate-950 aspect-video shadow-xs"
                      >
                        <img
                          src={foto.url}
                          alt={foto.descricao || 'Evidência'}
                          className="w-full h-full object-cover cursor-pointer"
                          onClick={() => onZoomFoto(foto)}
                        />
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => onZoomFoto(foto)}
                            className="p-1 rounded bg-white/20 hover:bg-white/40 text-white"
                            title="Visualizar"
                          >
                            <ZoomIn size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoverFoto(foto.id)}
                            className="p-1 rounded bg-rose-600 hover:bg-rose-500 text-white"
                            title="Remover fotografia"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* Botões de Navegação */}
            <div className="pt-4 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => tentarNavegarEtapa(3)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition cursor-pointer min-h-[44px]"
              >
                <ChevronLeft size={16} />
                <span>Voltar para Etapa 3</span>
              </button>

              <button
                type="button"
                onClick={() => tentarNavegarEtapa(5)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-teal-600 hover:bg-teal-500 text-slate-950 font-black text-xs sm:text-sm shadow-md transition cursor-pointer min-h-[48px]"
              >
                <span>Avançar para Liberação Final</span>
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}

        {/* =====================================================================
            ETAPA 5: RESUMO, OCORRÊNCIAS E LIBERAÇÃO FINAL
            ===================================================================== */}
        {etapaAtiva === 5 && (
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 space-y-5 shadow-lg animate-fade-in">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-teal-500/15 text-teal-400 flex items-center justify-center border border-teal-500/30 shrink-0">
                  <CheckCircle2 size={20} />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">
                    Etapa 5 — Resumo e Liberação Operacional da Portaria
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Revise os checks confirmados antes de concluir e emitir o direcionamento do veículo.
                  </p>
                </div>
              </div>

              <span className="font-mono text-xs text-teal-400 font-bold bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800">
                {placaManual}
              </span>
            </div>

            {/* Card Resumo com os Checks da Portaria */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Identificação do Veículo
                </span>
                <span className="font-mono font-black text-sm text-white block">
                  {placaManual || 'Não informado'}
                </span>
                <span className="text-xs text-slate-400 block truncate">
                  Motorista: {motoristaManual || 'Identificado na entrada'}
                </span>
                <span className="text-xs text-slate-400 block truncate">
                  Conferente: {responsavel || 'Não informado'}
                </span>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Vazamento de Óleo (Bloqueante)
                </span>
                {temVazamentoAtivo ? (
                  <span className="text-xs font-black text-rose-400 flex items-center gap-1.5">
                    <XCircle size={15} />
                    Não Conforme · Vazamento Detectado
                  </span>
                ) : (
                  <span className="text-xs font-black text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 size={15} />
                    Conforme · Sem Vazamento
                  </span>
                )}
                {respVazamento?.observacao && (
                  <span className="text-[11px] text-slate-400 block italic truncate">
                    "{respVazamento.observacao}"
                  </span>
                )}
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Limpeza da Carroceria
                </span>
                {respLimpeza?.aprovado === false ? (
                  <span className="text-xs font-black text-amber-400 flex items-center gap-1.5">
                    <AlertTriangle size={15} />
                    Não Conforme · Precisa Limpeza
                  </span>
                ) : (
                  <span className="text-xs font-black text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 size={15} />
                    Conforme · Carroceria Limpa
                  </span>
                )}
                <span className="text-[11px] text-slate-400 block mt-1">
                  Fotos anexadas: {isContainer ? 'Dispensadas (Container)' : `${fotosLocais.length} arquivo(s)`}
                </span>
              </div>
            </div>

            {/* Campo de Observações Gerais */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-300">
                Observações e Ocorrências Gerais da Portaria
              </label>
              <textarea
                rows={2}
                placeholder="Descreva desvios encontrados, justificativas ou detalhes da inspeção..."
                value={observacaoGeral}
                onChange={e => onAtualizarObservacaoGeral(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-700 bg-slate-950 text-white text-xs focus:outline-none focus:border-teal-500"
              />
            </div>

            {/* Botão de Finalização Bloqueante */}
            <div className="pt-4 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => tentarNavegarEtapa(4)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition cursor-pointer min-h-[44px]"
              >
                <ChevronLeft size={16} />
                <span>Voltar para Etapa 4</span>
              </button>

              <div className="w-full sm:w-auto">
                {temVazamentoAtivo ? (
                  <button
                    type="submit"
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs sm:text-sm font-black shadow-lg shadow-rose-600/30 transition cursor-pointer min-h-[48px]"
                  >
                    <AlertTriangle size={16} />
                    <span>Bloquear Entrada / Manter no Pátio Externo</span>
                  </button>
                ) : (
                  <button
                    type="submit"
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-slate-950 text-xs sm:text-sm font-black shadow-lg shadow-emerald-500/25 transition cursor-pointer min-h-[48px]"
                  >
                    <CheckCircle2 size={16} />
                    <span>
                      {checklistEmEdicaoId
                        ? 'Atualizar Checklist da Portaria'
                        : isContainer
                        ? 'Liberar Entrada e Encaminhar para o Armazém ➔'
                        : 'Liberar Entrada e Encaminhar para Balança ➔'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </form>
    </div>
  );
};
