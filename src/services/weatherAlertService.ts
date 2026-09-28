// src/services/weatherAlertService.ts
// Serviço de Alertas Meteorológicos Preventivos via WhatsApp estilo Defesa Civil para o Armazém TALOS

import { PrevisaoClimaAtual, PrevisaoClimaDia } from '../components/controleGoteiras/types';
import { LocalizacaoUnidade } from './weatherService';

export type NivelSeveridadeAlerta = 'NORMAL' | 'ATENCAO' | 'ALERTA_PREVENTIVO' | 'ALERTA_MAXIMO';

export interface WeatherWhatsAppConfig {
  ativo: boolean;
  nomeGrupo: string;
  grupoIdOuNumero: string;
  webhookUrl?: string;
  webhookToken?: string;
  limiarChuvaMm: number; // Ex: 15mm
  limiarProbabilidadeChuva: number; // Ex: 60%
  alertaTempestades: boolean;
  alertaVentosFortes: boolean;
  alertaFimDeSemana: boolean; // Monitoramento especial sexta/quinta p/ sábado e domingo
  incluirChecklistArmazem: boolean;
  incluirLinkRadarWindy: boolean;
  ultimaNotificacaoIso?: string;
}

export interface AlertaRiscoMeteorologico {
  nivel: NivelSeveridadeAlerta;
  titulo: string;
  periodoRotulo: string; // Ex: "Amanhã", "Final de Semana (Sábado e Domingo)", "Hoje"
  diasAfetados: PrevisaoClimaDia[];
  volumeTotalMm: number;
  probabilidadeMaxima: number;
  possuiTempestade: boolean;
  possuiVentoForte: boolean;
  descricaoCondicao: string;
  motivosRisco: string[];
  recomendacoesOperacionais: string[];
  linkRadarWindy: string;
}

const STORAGE_KEY_WHATSAPP_CONFIG = 'talos_weather_whatsapp_config_v1';

export const DEFAULT_WHATSAPP_CONFIG: WeatherWhatsAppConfig = {
  ativo: true,
  nomeGrupo: 'Operação Armazém Capri Nexus',
  grupoIdOuNumero: '',
  webhookUrl: '',
  webhookToken: '',
  limiarChuvaMm: 15,
  limiarProbabilidadeChuva: 60,
  alertaTempestades: true,
  alertaVentosFortes: true,
  alertaFimDeSemana: true,
  incluirChecklistArmazem: true,
  incluirLinkRadarWindy: true
};

class WeatherAlertService {
  /**
   * Obtém a configuração de WhatsApp persistida
   */
  public getConfig(): WeatherWhatsAppConfig {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_WHATSAPP_CONFIG);
      if (stored) {
        return { ...DEFAULT_WHATSAPP_CONFIG, ...JSON.parse(stored) };
      }
    } catch (e) {
      console.warn('Erro ao carregar configuração de alertas de WhatsApp:', e);
    }
    return DEFAULT_WHATSAPP_CONFIG;
  }

  /**
   * Salva a configuração de WhatsApp no localStorage
   */
  public saveConfig(config: Partial<WeatherWhatsAppConfig>): WeatherWhatsAppConfig {
    const current = this.getConfig();
    const updated = { ...current, ...config };
    try {
      localStorage.setItem(STORAGE_KEY_WHATSAPP_CONFIG, JSON.stringify(updated));
    } catch (e) {
      console.warn('Erro ao salvar configuração de alertas de WhatsApp:', e);
    }
    return updated;
  }

  /**
   * Gera o link direto oficial do Radar Windy interativo centrado na localização da unidade
   */
  public getRadarWindyUrl(loc: LocalizacaoUnidade): string {
    const lat = loc.latitude.toFixed(4);
    const lon = loc.longitude.toFixed(4);
    return `https://www.windy.com/?${lat},${lon},9,radar`;
  }

  /**
   * Avalia a previsão do tempo e detecta alertas preventivos para Hoje, Amanhã ou Fim de Semana
   */
  public avaliarRisco(
    previsao: PrevisaoClimaAtual,
    loc: LocalizacaoUnidade,
    configOverride?: WeatherWhatsAppConfig
  ): {
    alertaHoje: AlertaRiscoMeteorologico | null;
    alertaAmanha: AlertaRiscoMeteorologico | null;
    alertaFimDeSemana: AlertaRiscoMeteorologico | null;
    alertaGeralAtivo: AlertaRiscoMeteorologico | null;
  } {
    const config = configOverride || this.getConfig();
    const dias = previsao.dias || [];
    const linkRadar = this.getRadarWindyUrl(loc);

    if (dias.length === 0) {
      return {
        alertaHoje: null,
        alertaAmanha: null,
        alertaFimDeSemana: null,
        alertaGeralAtivo: null
      };
    }

    const diaHoje = dias[0];
    const diaAmanha = dias[1];

    // Avalia o dia de Hoje
    const alertaHoje = this.analisarDias([diaHoje], 'Hoje', linkRadar, config);

    // Avalia o dia de Amanhã
    const alertaAmanha = diaAmanha ? this.analisarDias([diaAmanha], 'Amanhã', linkRadar, config) : null;

    // Avalia Fim de Semana (sábado e domingo nos próximos 7 dias)
    const diasFimDeSemana = dias.filter(d => {
      try {
        const [ano, mes, dia] = d.data.split('-').map(Number);
        const dt = new Date(ano, mes - 1, dia);
        const dayOfWeek = dt.getDay(); // 0 = Dom, 6 = Sáb
        return dayOfWeek === 0 || dayOfWeek === 6;
      } catch {
        return false;
      }
    });

    const alertaFimDeSemana = diasFimDeSemana.length > 0 
      ? this.analisarDias(diasFimDeSemana, 'Final de Semana (Sábado & Domingo)', linkRadar, config, true)
      : null;

    // Seleciona o alerta geral mais severo para exibição em destaque
    const todosAlertas = [alertaFimDeSemana, alertaAmanha, alertaHoje].filter(Boolean) as AlertaRiscoMeteorologico[];
    const alertaGeralAtivo = todosAlertas.find(a => a.nivel === 'ALERTA_MAXIMO') ||
                             todosAlertas.find(a => a.nivel === 'ALERTA_PREVENTIVO') ||
                             todosAlertas.find(a => a.nivel === 'ATENCAO') ||
                             null;

    return {
      alertaHoje,
      alertaAmanha,
      alertaFimDeSemana,
      alertaGeralAtivo
    };
  }

  /**
   * Analisa um conjunto de dias e determina o nível de severidade e motivos de risco
   */
  private analisarDias(
    diasAlvo: PrevisaoClimaDia[],
    rotuloPeriodo: string,
    linkRadar: string,
    config: WeatherWhatsAppConfig,
    isFimDeSemana: boolean = false
  ): AlertaRiscoMeteorologico | null {
    if (diasAlvo.length === 0) return null;

    let volumeTotalMm = 0;
    let probabilidadeMaxima = 0;
    let possuiTempestade = false;
    let possuiChuvaForte = false;
    const descricoes: string[] = [];

    diasAlvo.forEach(d => {
      const mm = Number(d.precipitacaoMm) || 0;
      volumeTotalMm += mm;
      if (d.probabilidadeChuvaPercent > probabilidadeMaxima) {
        probabilidadeMaxima = d.probabilidadeChuvaPercent;
      }

      // Códigos WMO de tempestade: 95, 96, 99
      if ([95, 96, 99].includes(d.codigoClima)) {
        possuiTempestade = true;
      }
      if (mm >= config.limiarChuvaMm) {
        possuiChuvaForte = true;
      }
      if (d.descricaoClima && !descricoes.includes(d.descricaoClima)) {
        descricoes.push(d.descricaoClima);
      }
    });

    volumeTotalMm = Number(volumeTotalMm.toFixed(1));

    // Define nível de severidade
    let nivel: NivelSeveridadeAlerta = 'NORMAL';
    const motivos: string[] = [];
    const recomendacoes: string[] = [];

    if (possuiTempestade || volumeTotalMm >= 30) {
      nivel = 'ALERTA_MAXIMO';
      if (possuiTempestade) motivos.push('Previsão de tempestade severa com incidência de descargas elétricas (raios)');
      if (volumeTotalMm >= 30) motivos.push(`Volume acumulado de precipitação volumosa (${volumeTotalMm} mm)`);
    } else if (possuiChuvaForte || (volumeTotalMm >= config.limiarChuvaMm && probabilidadeMaxima >= config.limiarProbabilidadeChuva)) {
      nivel = 'ALERTA_PREVENTIVO';
      motivos.push(`Chuva forte prevista acumulando ${volumeTotalMm} mm (${probabilidadeMaxima}% de probabilidade)`);
      motivos.push('Risco direto de goteiras no telhado e infiltração em sacarias');
    } else if (volumeTotalMm >= 5 || probabilidadeMaxima >= 45) {
      nivel = 'ATENCAO';
      motivos.push(`Instabilidade climática com precipitação de ${volumeTotalMm} mm (${probabilidadeMaxima}%)`);
    }

    // Se for fim de semana e tiver previsão de chuva, eleva o cuidado operacional pois o armazém fica sem equipe
    if (isFimDeSemana && volumeTotalMm >= 8 && nivel === 'ATENCAO') {
      nivel = 'ALERTA_PREVENTIVO';
      motivos.push('🚨 FIM DE SEMANA COM ARMAZÉM DESOCUPADO / OPERAÇÃO REDUZIDA');
    }

    if (nivel === 'NORMAL') {
      return null;
    }

    // Recomendações operacionais preventivas para o Armazém
    if (isFimDeSemana) {
      recomendacoes.push('Garantir fechamento completo e travamento de todos os portões de docas e claraboias antes do fechamento na sexta-feira.');
      recomendacoes.push('Cobrir com lonas plásticas as pilhas de sacarias localizadas sob as linhas de terças, calhas e rufos críticos.');
      recomendacoes.push('Realizar limpeza preventiva e desobstrução imediata de calhas, bocais e ralos externos.');
      recomendacoes.push('Designar ronda preventiva no sábado/domingo para verificação visual das calhas.');
    } else {
      recomendacoes.push('Inspecionar pontos de goteiras mapeados antes do início da precipitação.');
      recomendacoes.push('Interromper qualquer manutenção em altura sobre o telhado.');
      recomendacoes.push('Manter lonas plásticas de prontidão nas proximidades dos blocos de sacaria.');
      recomendacoes.push('Verificar escoamento livre das calhas periféricas das docas.');
    }

    const descricaoCondicao = descricoes.join(', ') || 'Chuva e Instabilidade';

    return {
      nivel,
      titulo: nivel === 'ALERTA_MAXIMO' 
        ? '🚨 ALERTA MÁXIMO DE TEMPESTADE — ARMAZÉM'
        : nivel === 'ALERTA_PREVENTIVO'
          ? '⚠️ ALERTA METEOROLÓGICO PREVENTIVO — ARMAZÉM'
          : '⚡ AVISO DE ATENÇÃO METEOROLÓGICA — ARMAZÉM',
      periodoRotulo: rotuloPeriodo,
      diasAfetados: diasAlvo,
      volumeTotalMm,
      probabilidadeMaxima,
      possuiTempestade,
      possuiVentoForte: possuiTempestade,
      descricaoCondicao,
      motivosRisco: motivos,
      recomendacoesOperacionais: recomendacoes,
      linkRadarWindy: linkRadar
    };
  }

  /**
   * Verifica se o alerta atinge os critérios estritos de severidade da Defesa Civil / Operação
   */
  public isAlertaSevero(alerta: AlertaRiscoMeteorologico | null): boolean {
    if (!alerta) return false;
    return (
      alerta.nivel === 'ALERTA_MAXIMO' ||
      alerta.nivel === 'ALERTA_PREVENTIVO' ||
      alerta.volumeTotalMm >= 15 ||
      alerta.possuiTempestade ||
      alerta.probabilidadeMaxima >= 70
    );
  }

  /**
   * Gera o texto da mensagem formatada oficial para envio no WhatsApp estilo Defesa Civil (Resumido e Direto)
   */
  public gerarTextoWhatsApp(
    alerta: AlertaRiscoMeteorologico,
    previsao: PrevisaoClimaAtual,
    loc: LocalizacaoUnidade,
    config: WeatherWhatsAppConfig
  ): string {
    const severidadeBadge = alerta.nivel === 'ALERTA_MAXIMO'
      ? '🔴 ALERTA MÁXIMO (DEFESA CIVIL)'
      : '🟠 ALERTA PREVENTIVO (DEFESA CIVIL / CHUVA FORTE)';

    const primeiroDia = alerta.diasAfetados[0];
    const janelaTexto = primeiroDia?.janelaHorariaChuva && primeiroDia.janelaHorariaChuva !== 'Sem chuva prevista'
      ? `\n⏱️ *Janela Provável:* ${primeiroDia.janelaHorariaChuva}`
      : '';

    const linhas: string[] = [
      `🚨 *ALERTA METEOROLÓGICO SEVERO — CAPRICORNIO*`,
      `*${severidadeBadge}*`,
      `📍 *Local:* ${loc.cidade} - ${loc.estado}`,
      `📅 *Período:* ${alerta.periodoRotulo}`,
      `🌧️ *Previsão:* ${alerta.volumeTotalMm} mm (${alerta.probabilidadeMaxima}% prob.)${janelaTexto}`,
      alerta.possuiTempestade ? `⚡ *Atenção:* Risco de rajadas e descargas elétricas` : '',
      `🛡️ *Ação:* Inspecionar calhas, fechar docas e proteger sacarias.`,
      `🔗 *Radar Ao Vivo (Windy):* ${alerta.linkRadarWindy}`,
      `_CAPRI NEXUS • Monitoramento Pluviométrico_`
    ].filter(Boolean);

    return linhas.join('\n');
  }

  /**
   * Abre o WhatsApp Web / Desktop ou app mobile com a mensagem pré-formatada pronta para envio
   */
  public abrirWhatsAppComMensagem(mensagem: string, destinatario?: string): void {
    const limpo = destinatario ? destinatario.replace(/\D/g, '') : '';
    let url = '';

    if (limpo && limpo.length >= 10) {
      url = `https://api.whatsapp.com/send?phone=${limpo}&text=${encodeURIComponent(mensagem)}`;
    } else {
      url = `https://api.whatsapp.com/send?text=${encodeURIComponent(mensagem)}`;
    }

    window.open(url, '_blank', 'noopener,noreferrer');
  }

  /**
   * Dispara o alerta via Webhook HTTP POST se uma URL de Webhook estiver configurada
   */
  public async dispararViaWebhook(
    mensagem: string,
    alerta: AlertaRiscoMeteorologico,
    config: WeatherWhatsAppConfig
  ): Promise<{ sucesso: boolean; mensagem: string }> {
    if (!config.webhookUrl || !config.webhookUrl.trim().startsWith('http')) {
      return { sucesso: false, mensagem: 'URL de Webhook não configurada ou inválida.' };
    }

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json'
      };

      if (config.webhookToken) {
        headers['Authorization'] = `Bearer ${config.webhookToken}`;
        headers['apikey'] = config.webhookToken;
      }

      const payload = {
        message: mensagem,
        text: mensagem,
        chatId: config.grupoIdOuNumero,
        remoteJid: config.grupoIdOuNumero,
        alerta: {
          nivel: alerta.nivel,
          titulo: alerta.titulo,
          periodo: alerta.periodoRotulo,
          volumeMm: alerta.volumeTotalMm,
          probabilidade: alerta.probabilidadeMaxima,
          radarUrl: alerta.linkRadarWindy
        },
        origem: 'CAPRI_CLIMA_DEFESA_CIVIL',
        timestamp: new Date().toISOString()
      };

      const res = await fetch(config.webhookUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        throw new Error(`Erro na resposta do webhook (${res.status} ${res.statusText})`);
      }

      return { sucesso: true, mensagem: 'Alerta enviado com sucesso para o Webhook do WhatsApp!' };
    } catch (err: any) {
      console.error('Falha ao disparar webhook de alerta:', err);
      return { sucesso: false, mensagem: `Falha ao enviar webhook: ${err.message || 'Erro desconhecido'}` };
    }
  }
}

export const weatherAlertService = new WeatherAlertService();
