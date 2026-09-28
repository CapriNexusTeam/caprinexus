// src/components/controleGoteiras/components/GoteirasAlertasWhatsAppModal.tsx
// Central de Alertas Meteorológicos Preventivos via WhatsApp estilo Defesa Civil do Armazém TALOS

import React, { useState, useMemo } from 'react';
import { 
  X, 
  Send, 
  Copy, 
  Check, 
  Settings, 
  AlertTriangle, 
  ShieldAlert, 
  Calendar, 
  Wind, 
  CloudRain, 
  CloudLightning, 
  ExternalLink,
  MessageSquare,
  Sparkles,
  RefreshCw,
  BellRing,
  Info
} from 'lucide-react';
import { PrevisaoClimaAtual } from '../types';
import { LocalizacaoUnidade } from '../../../services/weatherService';
import { 
  weatherAlertService, 
  WeatherWhatsAppConfig, 
  AlertaRiscoMeteorologico 
} from '../../../services/weatherAlertService';
import { useNotify } from '../../../context/NotificationContext';

interface GoteirasAlertasWhatsAppModalProps {
  isOpen: boolean;
  onClose: () => void;
  previsao: PrevisaoClimaAtual | null;
  localizacao: LocalizacaoUnidade;
}

type TabModal = 'disparar' | 'configuracoes' | 'radar';
type PeriodoSelecionado = 'hoje' | 'amanha' | 'fimDeSemana';

export const GoteirasAlertasWhatsAppModal: React.FC<GoteirasAlertasWhatsAppModalProps> = ({
  isOpen,
  onClose,
  previsao,
  localizacao
}) => {
  const { notify } = useNotify();

  const [activeTab, setActiveTab] = useState<TabModal>('disparar');
  const [periodoSelecionado, setPeriodoSelecionado] = useState<PeriodoSelecionado>('amanha');
  const [copied, setCopied] = useState(false);
  const [isDisparandoWebhook, setIsDisparandoWebhook] = useState(false);

  // Configurações salvas no localStorage
  const [config, setConfig] = useState<WeatherWhatsAppConfig>(() => weatherAlertService.getConfig());

  // Análise dos alertas calculados para a previsão atual
  const avaliacaoRiscos = useMemo(() => {
    if (!previsao) return null;
    return weatherAlertService.avaliarRisco(previsao, localizacao, config);
  }, [previsao, localizacao, config]);

  // Alerta atualmente exibido baseado no período selecionado
  const alertaAtual: AlertaRiscoMeteorologico | null = useMemo(() => {
    if (!avaliacaoRiscos) return null;
    if (periodoSelecionado === 'hoje') return avaliacaoRiscos.alertaHoje;
    if (periodoSelecionado === 'amanha') return avaliacaoRiscos.alertaAmanha;
    return avaliacaoRiscos.alertaFimDeSemana;
  }, [avaliacaoRiscos, periodoSelecionado]);

  // Determina se o alerta é severo/crítico para autorizar o disparo de WhatsApp (Padrão Defesa Civil)
  const isSevero = useMemo(() => {
    return weatherAlertService.isAlertaSevero(alertaAtual);
  }, [alertaAtual]);

  // Texto gerado da mensagem formatada para WhatsApp (resumido e direto)
  const mensagemFormatada = useMemo(() => {
    if (!previsao) return '';
    if (alertaAtual && isSevero) {
      return weatherAlertService.gerarTextoWhatsApp(alertaAtual, previsao, localizacao, config);
    }
    const rotulo = periodoSelecionado === 'hoje' ? 'Hoje' : periodoSelecionado === 'amanha' ? 'Amanhã' : 'o Fim de Semana';
    return `ℹ️ SEM ALERTA CRÍTICO PARA ${rotulo.toUpperCase()}\nCondições meteorológicas estáveis/seguras.\nDisparo via WhatsApp restrito a eventos severos/críticos para não sobrecarregar o grupo.`;
  }, [alertaAtual, isSevero, previsao, localizacao, config, periodoSelecionado]);

  if (!isOpen) return null;

  // Ação de Copiar Texto
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(mensagemFormatada);
      setCopied(true);
      notify.success('Mensagem do alerta copiada para a área de transferência!');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      notify.error('Não foi possível copiar automaticamente o texto.');
    }
  };

  // Ação de Abrir WhatsApp Web/Desktop com mensagem pré-carregada
  const handleEnviarWhatsApp = () => {
    if (!isSevero) {
      notify.warning('O envio de WhatsApp está condicionado exclusivamente a alertas meteorológicos severos/críticos.');
      return;
    }
    weatherAlertService.abrirWhatsAppComMensagem(mensagemFormatada, config.grupoIdOuNumero);
    notify.info('WhatsApp aberto com o alerta severo pré-carregado. Basta confirmar o envio!');
  };

  // Ação de Disparo via Webhook
  const handleDispararWebhook = async () => {
    if (!alertaAtual || !isSevero) {
      notify.warning('Nenhum risco severo ativo para o período selecionado.');
      return;
    }
    setIsDisparandoWebhook(true);
    const res = await weatherAlertService.dispararViaWebhook(mensagemFormatada, alertaAtual, config);
    setIsDisparandoWebhook(false);

    if (res.sucesso) {
      notify.success(res.mensagem);
    } else {
      notify.error(res.mensagem);
    }
  };

  // Salvar Configurações
  const handleSalvarConfig = (e: React.FormEvent) => {
    e.preventDefault();
    weatherAlertService.saveConfig(config);
    notify.success('Configurações de alerta do WhatsApp salvas com sucesso!');
    setActiveTab('disparar');
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-5 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div 
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-4xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[92vh] animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header do Modal */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-emerald-600/10 via-teal-500/10 to-blue-600/10 dark:from-emerald-950/40 dark:via-slate-850 dark:to-blue-950/30 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-600 text-white shadow-sm flex items-center justify-center">
              <BellRing size={22} className="animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                  Central de Alertas Meteorológicos WhatsApp
                </h3>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  Estilo Defesa Civil
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Avisos preventivos de tempestade, vendaval e chuva forte para proteção de sacarias e telhado do armazém ({localizacao.cidade} - {localizacao.estado})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 transition cursor-pointer"
            title="Fechar Modal"
          >
            <X size={20} />
          </button>
        </div>

        {/* Abas de Navegação */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-850 px-4 sm:px-6 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('disparar')}
            className={`py-3 px-3 text-xs sm:text-sm font-bold border-b-2 transition-all flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'disparar'
                ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Send size={15} />
            <span>Disparar Alerta Agora</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('configuracoes')}
            className={`py-3 px-3 text-xs sm:text-sm font-bold border-b-2 transition-all flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'configuracoes'
                ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Settings size={15} />
            <span>Configurações do WhatsApp</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('radar')}
            className={`py-3 px-3 text-xs sm:text-sm font-bold border-b-2 transition-all flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'radar'
                ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Wind size={15} />
            <span>Radar Windy ao Vivo</span>
          </button>
        </div>

        {/* Conteúdo Principal com Scroll */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {activeTab === 'disparar' && (
            <>
              {/* Seleção do Período do Alerta */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800">
                <div className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                  <Calendar size={16} className="text-blue-500" />
                  <span>Selecione a Antecedência do Alerta:</span>
                </div>

                <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs">
                  <button
                    type="button"
                    onClick={() => setPeriodoSelecionado('hoje')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                      periodoSelecionado === 'hoje'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    Hoje
                  </button>
                  <button
                    type="button"
                    onClick={() => setPeriodoSelecionado('amanha')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                      periodoSelecionado === 'amanha'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    Amanhã
                  </button>
                  <button
                    type="button"
                    onClick={() => setPeriodoSelecionado('fimDeSemana')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1 ${
                      periodoSelecionado === 'fimDeSemana'
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>Fim de Semana</span>
                    <span className="text-[10px] bg-white/20 px-1 rounded-full">Sáb/Dom</span>
                  </button>
                </div>
              </div>

              {/* Card de Diagnóstico do Risco para o Período */}
              {isSevero && alertaAtual ? (
                <div className={`p-4 rounded-2xl border transition-all ${
                  alertaAtual.nivel === 'ALERTA_MAXIMO'
                    ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-200'
                    : 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                }`}>
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-xl bg-white/80 dark:bg-slate-900/80 shadow-xs shrink-0 mt-0.5">
                      {alertaAtual.possuiTempestade ? (
                        <CloudLightning className="w-5 h-5 text-rose-600 animate-bounce" />
                      ) : (
                        <AlertTriangle className="w-5 h-5 text-amber-600" />
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-sm font-black tracking-tight">{alertaAtual.titulo}</h4>
                        <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-white/90 dark:bg-slate-900/90 shadow-2xs">
                          {alertaAtual.periodoRotulo}
                        </span>
                      </div>

                      <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                        <div className="bg-white/60 dark:bg-slate-900/60 p-2 rounded-xl">
                          <span className="text-[10px] uppercase text-slate-500 dark:text-slate-400 block font-bold">Chuva Prevista</span>
                          <span className="font-black text-sm">{alertaAtual.volumeTotalMm} mm</span>
                        </div>
                        <div className="bg-white/60 dark:bg-slate-900/60 p-2 rounded-xl">
                          <span className="text-[10px] uppercase text-slate-500 dark:text-slate-400 block font-bold">Probabilidade</span>
                          <span className="font-black text-sm">{alertaAtual.probabilidadeMaxima}%</span>
                        </div>
                        <div className="bg-white/60 dark:bg-slate-900/60 p-2 rounded-xl">
                          <span className="text-[10px] uppercase text-slate-500 dark:text-slate-400 block font-bold">Condição</span>
                          <span className="font-black text-xs truncate block" title={alertaAtual.descricaoCondicao}>
                            {alertaAtual.descricaoCondicao}
                          </span>
                        </div>
                        <div className="bg-white/60 dark:bg-slate-900/60 p-2 rounded-xl">
                          <span className="text-[10px] uppercase text-slate-500 dark:text-slate-400 block font-bold">Raios / Vento</span>
                          <span className="font-black text-xs text-rose-600 dark:text-rose-400 block">
                            {alertaAtual.possuiTempestade ? '⚡ Risco Alto' : 'Normal'}
                          </span>
                        </div>
                      </div>

                      {alertaAtual.motivosRisco.length > 0 && (
                        <div className="mt-2.5 text-xs">
                          <span className="font-bold block mb-1">Motivo do Alerta:</span>
                          <ul className="list-disc list-inside space-y-0.5 opacity-90">
                            {alertaAtual.motivosRisco.map((m, idx) => (
                              <li key={idx}>{m}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 flex items-start gap-3">
                  <div className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-900/50 mt-0.5 shrink-0">
                    <CloudRain className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div className="flex-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-black text-sm">Tempo Seguro / Sem Eventos Severos Detectados</p>
                      <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300">
                        {periodoSelecionado === 'hoje' ? 'Hoje' : periodoSelecionado === 'amanha' ? 'Amanhã' : 'Fim de Semana'}
                      </span>
                    </div>
                    <p className="opacity-90 mt-1">
                      A previsão meteorológica para {localizacao.cidade} indica condições regulares sem precipitação volumosa ou tempestades. O envio via WhatsApp fica desabilitado para este período por padrão operacional (disparo exclusivo para eventos severos/críticos).
                    </p>
                  </div>
                </div>
              )}

              {/* Prévia da Mensagem Formatada para o WhatsApp */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <MessageSquare size={14} className="text-emerald-500" />
                    <span>Prévia da Mensagem (Formato WhatsApp com Emojis):</span>
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {config.nomeGrupo ? `Destino: ${config.nomeGrupo}` : 'Destino: Grupo do WhatsApp'}
                  </span>
                </div>

                <div className="relative bg-slate-950 text-slate-100 p-4 rounded-2xl font-mono text-xs leading-relaxed border border-slate-800 max-h-64 overflow-y-auto whitespace-pre-wrap select-text shadow-inner">
                  {mensagemFormatada}
                </div>
              </div>

              {/* Barra de Ações Rápidas */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <Info size={14} className="text-blue-500 shrink-0" />
                  <span>O link do Radar Windy ao vivo é gerado automaticamente focado em Pirajuí/SP.</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                    <span>{copied ? 'Copiado!' : 'Copiar Texto'}</span>
                  </button>

                  {config.webhookUrl && (
                    <button
                      type="button"
                      onClick={handleDispararWebhook}
                      disabled={isDisparandoWebhook}
                      className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
                      title="Disparar via Webhook REST configurado"
                    >
                      <RefreshCw size={14} className={isDisparandoWebhook ? 'animate-spin' : ''} />
                      <span>{isDisparandoWebhook ? 'Enviando...' : 'Enviar via Webhook'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleEnviarWhatsApp}
                    disabled={!isSevero}
                    className={`px-5 py-2.5 rounded-xl text-xs font-black transition flex items-center gap-2 ${
                      isSevero
                        ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white cursor-pointer shadow-md hover:shadow-lg'
                        : 'bg-slate-300 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-not-allowed opacity-60 shadow-none'
                    }`}
                    title={isSevero ? "Abrir WhatsApp com o alerta severo pronto para envio" : "Disparo desabilitado: permitido apenas em eventos severos/críticos"}
                  >
                    <Send size={15} />
                    <span>{isSevero ? 'Disparar Alerta Severo no WhatsApp' : 'Disparo Desabilitado (Tempo Seguro)'}</span>
                  </button>
                </div>
              </div>
            </>
          )}

          {activeTab === 'configuracoes' && (
            <form onSubmit={handleSalvarConfig} className="space-y-4">
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
                <h4 className="text-sm font-black text-slate-800 dark:text-white flex items-center gap-2">
                  <Settings size={16} className="text-emerald-500" />
                  <span>Configurações do Grupo & Gatilhos de Disparo</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Nome do Grupo / Identificação:
                    </label>
                    <input
                      type="text"
                      value={config.nomeGrupo}
                      onChange={(e) => setConfig({ ...config, nomeGrupo: e.target.value })}
                      placeholder="Ex: Operação Armazém TALOS"
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Número de WhatsApp ou Link do Grupo:
                    </label>
                    <input
                      type="text"
                      value={config.grupoIdOuNumero}
                      onChange={(e) => setConfig({ ...config, grupoIdOuNumero: e.target.value })}
                      placeholder="Ex: +5514999999999 ou link do grupo"
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    <span className="text-[10px] text-slate-400 mt-1 block">
                      Se deixar em branco, o WhatsApp abre para você escolher o grupo na hora do envio.
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-700/60">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Limiar de Chuva Forte para Alerta (mm):
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={config.limiarChuvaMm}
                        onChange={(e) => setConfig({ ...config, limiarChuvaMm: Number(e.target.value) || 15 })}
                        className="w-24 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                      <span className="text-xs text-slate-500">milímetros acumulados no dia</span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Probabilidade Mínima de Chuva (%):
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={10}
                        max={100}
                        value={config.limiarProbabilidadeChuva}
                        onChange={(e) => setConfig({ ...config, limiarProbabilidadeChuva: Number(e.target.value) || 60 })}
                        className="w-24 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                      <span className="text-xs text-slate-500">% de chance de chuva</span>
                    </div>
                  </div>
                </div>

                {/* Toggles de Opções */}
                <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-700/60">
                  <label className="flex items-center gap-2.5 cursor-pointer text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={config.alertaFimDeSemana}
                      onChange={(e) => setConfig({ ...config, alertaFimDeSemana: e.target.checked })}
                      className="rounded text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>Ativar Monitoramento Especial com Antecedência para Finais de Semana (Sexta p/ Sáb e Dom)</span>
                  </label>

                  <label className="flex items-center gap-2.5 cursor-pointer text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={config.alertaTempestades}
                      onChange={(e) => setConfig({ ...config, alertaTempestades: e.target.checked })}
                      className="rounded text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>Disparar Alerta Máximo para Tempestades com Raios e Vendavais (Códigos WMO 95-99)</span>
                  </label>

                  <label className="flex items-center gap-2.5 cursor-pointer text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={config.incluirChecklistArmazem}
                      onChange={(e) => setConfig({ ...config, incluirChecklistArmazem: e.target.checked })}
                      className="rounded text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>Incluir Checklist Preventivo do Armazém na Mensagem (Portões, Lonas nas Sacarias e Calhas)</span>
                  </label>

                  <label className="flex items-center gap-2.5 cursor-pointer text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={config.incluirLinkRadarWindy}
                      onChange={(e) => setConfig({ ...config, incluirLinkRadarWindy: e.target.checked })}
                      className="rounded text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>Incluir Link Direto do Radar Interativo Windy nas Coordenadas da Unidade</span>
                  </label>
                </div>

                {/* Configuração Avançada de Webhook (Opcional) */}
                <div className="pt-3 border-t border-slate-200 dark:border-slate-700/60 space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black uppercase text-slate-600 dark:text-slate-400">
                      Disparo Automático via Webhook (Opcional - Evolution API / Z-API / Baileys)
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        URL do Webhook (POST):
                      </label>
                      <input
                        type="url"
                        value={config.webhookUrl || ''}
                        onChange={(e) => setConfig({ ...config, webhookUrl: e.target.value })}
                        placeholder="https://api.seuzap.com/message/sendText"
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Token de Autorização / ApiKey (Opcional):
                      </label>
                      <input
                        type="password"
                        value={config.webhookToken || ''}
                        onChange={(e) => setConfig({ ...config, webhookToken: e.target.value })}
                        placeholder="Bearer token ou apikey..."
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('disparar')}
                  className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold transition cursor-pointer"
                >
                  Voltar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black transition cursor-pointer shadow-md"
                >
                  Salvar Configurações
                </button>
              </div>
            </form>
          )}

          {activeTab === 'radar' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800">
                <div>
                  <h4 className="text-sm font-black text-slate-800 dark:text-white flex items-center gap-2">
                    <Wind size={16} className="text-orange-500" />
                    <span>Radar Meteorológico ao Vivo (Windy - Coordenadas da Unidade)</span>
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Visualização em tempo real das manchas de chuva, nuvens e frentes frias em torno de {localizacao.cidade} - {localizacao.estado}.
                  </p>
                </div>

                <a
                  href={weatherAlertService.getRadarWindyUrl(localizacao)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs self-start sm:self-auto shrink-0"
                >
                  <ExternalLink size={14} />
                  <span>Abrir em Tela Cheia</span>
                </a>
              </div>

              <div className="h-[420px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950">
                <iframe
                  title="Radar Windy Modal Alerta"
                  width="100%"
                  height="100%"
                  src={`https://embed.windy.com/embed.html?type=map&location=coordinates&metricRain=mm&metricTemp=°C&metricWind=km%2Fh&zoom=9&overlay=rain&product=ecmwf&level=surface&lat=${localizacao.latitude}&lon=${localizacao.longitude}`}
                  frameBorder="0"
                  className="w-full h-full"
                  loading="lazy"
                />
              </div>
            </div>
          )}
        </div>

        {/* Rodapé do Modal */}
        <div className="p-3.5 sm:p-4 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <Sparkles size={14} className="text-emerald-500" />
            <span className="hidden sm:inline">
              Previsão de alta precisão calibrada para o armazém ({previsao?.providerNome || 'Meteoblue & Windy'}).
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 text-white text-xs font-bold transition cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
