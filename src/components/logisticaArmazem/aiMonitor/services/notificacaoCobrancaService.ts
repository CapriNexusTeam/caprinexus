// src/components/logisticaArmazem/aiMonitor/services/notificacaoCobrancaService.ts
// Motor de Auditoria Operacional, Cálculo de Risco, Escalonamento e Central de Disparos M365 & WhatsApp

import { 
  ContratoLogistico, 
  PendenciaContrato, 
  ResponsavelEtapa, 
  ConfigMonitorLogistica,
  EtapaPendencia,
  AuditoriaCobrancaEvento 
} from '../types';

const STORAGE_AUDITORIA_KEY = 'talos_ai_monitor_auditoria_v1';

export class NotificacaoCobrancaService {
  /**
   * Avalia todas as regras de negócio de um contrato e retorna suas pendências ativas
   */
  static avaliarPendenciasContrato(
    contrato: ContratoLogistico, 
    responsaveis: Record<EtapaPendencia, ResponsavelEtapa>,
    dataReferenciaStr: string = new Date().toISOString().split('T')[0]
  ): { pendencias: PendenciaContrato[]; diasAteEtd: number; nivelRisco: 'BAIXO' | 'MEDIO' | 'ALTO' } {
    const pendencias: PendenciaContrato[] = [];
    const hoje = new Date(dataReferenciaStr);

    // Cálculo dos dias até o ETD
    let diasAteEtd = 999;
    if (contrato.etd) {
      const etdDate = new Date(contrato.etd);
      const diffTime = etdDate.getTime() - hoje.getTime();
      diasAteEtd = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    }

    // Regra 1: Booking (Status Booking = Pendente)
    if (contrato.statusBooking === 'Pendente') {
      const resp = responsaveis.booking;
      pendencias.push({
        etapa: 'booking',
        descricao: 'Booking pendente de confirmação com armador',
        dataIdentificacao: contrato.dataCriacao || dataReferenciaStr,
        diasAberto: Math.max(1, Math.ceil((hoje.getTime() - new Date(contrato.dataCriacao || dataReferenciaStr).getTime()) / (1000 * 60 * 60 * 24))),
        criticidade: diasAteEtd <= 7 ? 'CRITICA' : 'NORMAL',
        responsavelNome: resp.nome,
        responsavelEmail: resp.email,
        responsavelWhatsapp: resp.whatsapp
      });
    }

    // Regra 2: Amostras (Status Amostra != Aprovada)
    if (contrato.statusAmostra !== 'Aprovada') {
      const resp = responsaveis.amostra;
      pendencias.push({
        etapa: 'amostra',
        descricao: `Amostra de embarque não aprovada (Status: ${contrato.statusAmostra})`,
        dataIdentificacao: contrato.dataCriacao || dataReferenciaStr,
        diasAberto: Math.max(1, Math.ceil((hoje.getTime() - new Date(contrato.dataCriacao || dataReferenciaStr).getTime()) / (1000 * 60 * 60 * 24))),
        criticidade: diasAteEtd <= 7 ? 'CRITICA' : 'NORMAL',
        responsavelNome: resp.nome,
        responsavelEmail: resp.email,
        responsavelWhatsapp: resp.whatsapp
      });
    }

    // Regra 3: Marcação (Status Marcação != Aprovado)
    if (contrato.statusMarcacao !== 'Aprovado') {
      const resp = responsaveis.marcacao;
      pendencias.push({
        etapa: 'marcacao',
        descricao: `Marcação de sacaria não aprovada (Status: ${contrato.statusMarcacao})`,
        dataIdentificacao: contrato.dataCriacao || dataReferenciaStr,
        diasAberto: Math.max(1, Math.ceil((hoje.getTime() - new Date(contrato.dataCriacao || dataReferenciaStr).getTime()) / (1000 * 60 * 60 * 24))),
        criticidade: diasAteEtd <= 7 ? 'CRITICA' : 'NORMAL',
        responsavelNome: resp.nome,
        responsavelEmail: resp.email,
        responsavelWhatsapp: resp.whatsapp
      });
    }

    // Regra 4: SI (SI = Aguardando)
    if (contrato.statusSI === 'Aguardando') {
      const resp = responsaveis.si;
      pendencias.push({
        etapa: 'si',
        descricao: 'Instruções de Embarque (SI) aguardando emissão/validação',
        dataIdentificacao: contrato.dataCriacao || dataReferenciaStr,
        diasAberto: Math.max(1, Math.ceil((hoje.getTime() - new Date(contrato.dataCriacao || dataReferenciaStr).getTime()) / (1000 * 60 * 60 * 24))),
        criticidade: diasAteEtd <= 7 ? 'CRITICA' : 'NORMAL',
        responsavelNome: resp.nome,
        responsavelEmail: resp.email,
        responsavelWhatsapp: resp.whatsapp
      });
    }

    // Regra 5: Café Pronto (Cafe Pronto = Não ou Parcial)
    if (contrato.statusCafePronto === 'Não' || contrato.statusCafePronto === 'Parcial') {
      const resp = responsaveis.cafe_pronto;
      pendencias.push({
        etapa: 'cafe_pronto',
        descricao: `Lote de café não pronto (Status: ${contrato.statusCafePronto})`,
        dataIdentificacao: contrato.dataCriacao || dataReferenciaStr,
        diasAberto: Math.max(1, Math.ceil((hoje.getTime() - new Date(contrato.dataCriacao || dataReferenciaStr).getTime()) / (1000 * 60 * 60 * 24))),
        criticidade: diasAteEtd <= 7 ? 'CRITICA' : 'NORMAL',
        responsavelNome: resp.nome,
        responsavelEmail: resp.email,
        responsavelWhatsapp: resp.whatsapp
      });
    }

    // Regra 6: Fumigação (Fumigação = Pendente)
    if (contrato.statusFumigacao === 'Pendente') {
      const resp = responsaveis.fumigacao;
      pendencias.push({
        etapa: 'fumigacao',
        descricao: 'Fumigação do lote pendente de aplicação e laudo',
        dataIdentificacao: contrato.dataCriacao || dataReferenciaStr,
        diasAberto: Math.max(1, Math.ceil((hoje.getTime() - new Date(contrato.dataCriacao || dataReferenciaStr).getTime()) / (1000 * 60 * 60 * 24))),
        criticidade: diasAteEtd <= 7 ? 'CRITICA' : 'NORMAL',
        responsavelNome: resp.nome,
        responsavelEmail: resp.email,
        responsavelWhatsapp: resp.whatsapp
      });
    }

    // Regra 7: Estufagem (Data Estufagem vencida e não realizada)
    if (contrato.dataEstufagemPrevista && !contrato.dataEstufagemRealizada) {
      const estufagemDate = new Date(contrato.dataEstufagemPrevista);
      if (estufagemDate < hoje) {
        const resp = responsaveis.estufagem;
        const diasAtraso = Math.ceil((hoje.getTime() - estufagemDate.getTime()) / (1000 * 60 * 60 * 24));
        pendencias.push({
          etapa: 'estufagem',
          descricao: `Data limite de estufagem vencida há ${diasAtraso} dia(s)`,
          dataIdentificacao: contrato.dataEstufagemPrevista,
          diasAberto: diasAtraso,
          criticidade: 'CRITICA',
          responsavelNome: resp.nome,
          responsavelEmail: resp.email,
          responsavelWhatsapp: resp.whatsapp
        });
      }
    }

    // CLASSIFICAÇÃO DE RISCO HOMOLOGADA:
    // ETD <= 7 dias + qualquer pendência aberta = RISCO ALTO
    // ETD <= 15 dias com pendência aberta = RISCO MÉDIO
    // Sem pendências = OK / BAIXO
    let nivelRisco: 'BAIXO' | 'MEDIO' | 'ALTO' = 'BAIXO';
    if (pendencias.length > 0) {
      if (diasAteEtd <= 7) {
        nivelRisco = 'ALTO';
      } else if (diasAteEtd <= 15) {
        nivelRisco = 'MEDIO';
      } else {
        nivelRisco = 'MEDIO';
      }
    } else {
      nivelRisco = 'BAIXO';
    }

    return { pendencias, diasAteEtd, nivelRisco };
  }

  /**
   * Determina o nível de escalonamento conforme a idade da pendência (Dias 1, 3, 5, 7+)
   */
  static getEscalonamentoDescricao(diasAberto: number): {
    nivel: string;
    nivelEnum: AuditoriaCobrancaEvento['nivelEscalonamento'];
    destinatariosDescricao: string;
    cor: string;
  } {
    if (diasAberto >= 7) {
      return {
        nivel: '7º+ Dia (CRÍTICA)',
        nivelEnum: 'DIA_7_CRITICO',
        destinatariosDescricao: 'Responsável + Supervisor + Gerência + Alerta Diretoria',
        cor: 'rose'
      };
    }
    if (diasAberto >= 5) {
      return {
        nivel: '5º Dia (Gerência)',
        nivelEnum: 'DIA_5_GERENCIA',
        destinatariosDescricao: 'Responsável + Supervisor + Gerente de Logística',
        cor: 'amber'
      };
    }
    if (diasAberto >= 3) {
      return {
        nivel: '3º Dia (Supervisão)',
        nivelEnum: 'DIA_3_SUPERVISAO',
        destinatariosDescricao: 'Responsável + Supervisor da Área',
        cor: 'indigo'
      };
    }
    return {
      nivel: '1º Dia (Operacional)',
      nivelEnum: 'DIA_1_RESPONSAVEL',
      destinatariosDescricao: 'Responsável Operacional Direto',
      cor: 'blue'
    };
  }

  // ----------------------------------------------------
  // TRILHA DE AUDITORIA DE COBRANÇAS
  // ----------------------------------------------------

  static getHistoricoAuditoria(): AuditoriaCobrancaEvento[] {
    try {
      const saved = localStorage.getItem(STORAGE_AUDITORIA_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  }

  static registrarEventoAuditoria(evento: Omit<AuditoriaCobrancaEvento, 'id'>): AuditoriaCobrancaEvento {
    const novoEvento: AuditoriaCobrancaEvento = {
      ...evento,
      id: `aud-${Date.now()}-${Math.random().toString(36).substring(7)}`
    };
    const historico = this.getHistoricoAuditoria();
    historico.unshift(novoEvento);
    localStorage.setItem(STORAGE_AUDITORIA_KEY, JSON.stringify(historico.slice(0, 500)));
    return novoEvento;
  }

  static marcarPendenciaResolvida(eventoId: string, observacoes?: string): void {
    const historico = this.getHistoricoAuditoria();
    const item = historico.find(h => h.id === eventoId);
    if (item) {
      item.statusResolucao = 'RESOLVIDA';
      item.dataResolucao = new Date().toISOString();
      const horas = Math.max(1, Math.round((new Date().getTime() - new Date(item.timestamp).getTime()) / (1000 * 60 * 60)));
      item.tempoAteResolucaoHoras = horas;
      if (observacoes) item.observacoes = observacoes;
      localStorage.setItem(STORAGE_AUDITORIA_KEY, JSON.stringify(historico));
    }
  }

  // ----------------------------------------------------
  // GERADORES DE MENSAGENS E TEMPLATES
  // ----------------------------------------------------

  /**
   * Gera a mensagem personalizada de WhatsApp Individual para uma etapa
   */
  static gerarMensagemWhatsappIndividual(
    responsavelNome: string,
    etapaTitulo: string,
    contratosNumeros: string[]
  ): string {
    const lista = contratosNumeros.map(n => `• Contrato / Venda ${n}`).join('\n');
    return `Olá ${responsavelNome}.

Existem ${contratosNumeros.length} ${contratosNumeros.length === 1 ? 'processo pendente' : 'processos pendentes'} sob sua responsabilidade na etapa de *${etapaTitulo}*:

${lista}

Favor verificar e atualizar os status no sistema para evitar atrasos no embarque.

_Logística AI Monitor • Capricornio Coffees_`;
  }

  /**
   * Gera a mensagem consolidada para envio no Grupo de WhatsApp da Logística
   */
  static gerarMensagemWhatsappGrupo(
    contratos: ContratoLogistico[],
    config: ConfigMonitorLogistica
  ): string {
    const pendentesBooking = contratos.filter(c => c.statusBooking === 'Pendente').length;
    const pendentesAmostra = contratos.filter(c => c.statusAmostra !== 'Aprovada').length;
    const pendentesMarcacao = contratos.filter(c => c.statusMarcacao !== 'Aprovado').length;
    const pendentesSI = contratos.filter(c => c.statusSI === 'Aguardando').length;
    const pendentesCafe = contratos.filter(c => c.statusCafePronto === 'Não' || c.statusCafePronto === 'Parcial').length;
    const pendentesFumigacao = contratos.filter(c => c.statusFumigacao === 'Pendente').length;

    const contratosEmRisco = contratos
      .filter(c => c.nivelRisco === 'ALTO')
      .map(c => `${c.numeroContrato} (${c.diasAteEtd}d p/ ETD - ${c.destino})`);

    const totalPendenciasGerais = pendentesBooking + pendentesAmostra + pendentesMarcacao + pendentesSI + pendentesCafe + pendentesFumigacao;
    const dataHoraStr = new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

    return `🚨 *ALERTA OPERACIONAL DE EMBARQUES - LOGÍSTICA CAPRICORNIO*

*Total de Processos Monitorados:* ${contratos.length}
*Total de Pendências:* ${totalPendenciasGerais}

📦 *Bookings Pendentes:* ${pendentesBooking}
🔬 *Amostras Pendentes:* ${pendentesAmostra}
🏷️ *Marcações Pendentes:* ${pendentesMarcacao}
📄 *SI (Instruções):* ${pendentesSI}
☕ *Café Não Pronto:* ${pendentesCafe}
💨 *Fumigações Pendentes:* ${pendentesFumigacao}

⚠️ *Contratos Críticos (ETD ≤ 7 dias):*
${contratosEmRisco.length > 0 ? contratosEmRisco.map(c => `• Contrato ${c}`).join('\n') : 'Nenhum contrato em risco crítico no momento.'}

_Varredura em ${dataHoraStr} via Microsoft 365 & Power BI APIs._
_Sistema TALOS / CAPRI NEXUS - Logística AI Monitor_`;
  }

  /**
   * Gera o corpo HTML formal para envio via Microsoft Graph API (`Mail.Send`)
   */
  static gerarHtmlEmailM365(
    responsavelNome: string,
    etapaTitulo: string,
    contratos: ContratoLogistico[],
    escalonamento: string
  ): string {
    const rowsHtml = contratos.map(c => `
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 10px; font-weight: bold; color: #1e293b;">#${c.numeroContrato}</td>
        <td style="padding: 10px; color: #475569;">${c.cliente}</td>
        <td style="padding: 10px; color: #475569;">${c.destino}</td>
        <td style="padding: 10px; color: #475569;">${c.etd || 'A definir'} (${c.diasAteEtd}d)</td>
        <td style="padding: 10px; font-weight: bold; color: ${c.nivelRisco === 'ALTO' ? '#e11d48' : '#d97706'};">
          ${c.nivelRisco}
        </td>
      </tr>
    `).join('');

    return `
      <div style="font-family: Arial, sans-serif; color: #1e293b; max-width: 650px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden;">
        <div style="background-color: #1e1b4b; color: white; padding: 20px;">
          <h2 style="margin: 0; font-size: 20px;">CAPRICORNIO COFFEES • LOGÍSTICA AI MONITOR</h2>
          <p style="margin: 5px 0 0 0; font-size: 13px; opacity: 0.85;">Notificação Operacional de Embarque - Nível: ${escalonamento}</p>
        </div>
        <div style="padding: 24px; background-color: #ffffff;">
          <p style="font-size: 15px; margin-top: 0;">Prezado(a) <strong>${responsavelNome}</strong>,</p>
          <p style="font-size: 14px; color: #334155; line-height: 1.5;">
            Identificamos <strong>${contratos.length}</strong> contrato(s) com pendências operacionais na etapa de <strong>${etapaTitulo}</strong> que exigem sua ação imediata para cumprimento do SLA de exportação.
          </p>
          <table style="width: 100%; border-collapse: collapse; margin: 20px 0; font-size: 13px;">
            <thead>
              <tr style="background-color: #f1f5f9; text-align: left;">
                <th style="padding: 10px;">Contrato</th>
                <th style="padding: 10px;">Cliente</th>
                <th style="padding: 10px;">Destino</th>
                <th style="padding: 10px;">ETD / Dias</th>
                <th style="padding: 10px;">Risco</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>
          <p style="font-size: 13px; color: #64748b;">
            Por gentileza, efetue a regularização e atualização no sistema ou responda a este e-mail caso haja algum impedimento externo.
          </p>
          <div style="margin-top: 30px; padding-top: 15px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #94a3b8;">
            E-mail corporativo expedido automaticamente via <strong>Microsoft 365 Graph API</strong> pelo Sistema TALOS / CAPRI NEXUS.
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Gera o link direto wa.me com a mensagem codificada em URL
   */
  static getLinkWhatsapp(numeroTelefone: string, textoMensagem: string): string {
    const limpo = numeroTelefone.replace(/\D/g, '');
    return `https://wa.me/${limpo}?text=${encodeURIComponent(textoMensagem)}`;
  }
}
