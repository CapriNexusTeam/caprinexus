// src/components/logisticaArmazem/aiMonitor/services/schemaAutoMapperService.ts
// Mapeador Inteligente e Resiliente de Schemas e Colunas para Logística e Embarques
// Converte tabelas heterogêneas (Excel, SharePoint, Power BI DAX) para o formato padrão oficial

import { ContratoLogistico, StatusBooking, StatusAmostra, StatusMarcacao, StatusSI, StatusCafePronto, StatusFumigacao } from '../types';

export class SchemaAutoMapperService {
  /**
   * Normaliza um nome de coluna removendo espaços, acentos e caracteres especiais
   */
  private static normalizeKey(key: string): string {
    return (key || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '');
  }

  /**
   * Busca no objeto uma chave que corresponda a qualquer um dos aliases fornecidos
   */
  private static findValue(obj: Record<string, any>, aliases: string[]): any {
    const keys = Object.keys(obj);
    const normalizedMap: Record<string, string> = {};
    keys.forEach(k => {
      normalizedMap[this.normalizeKey(k)] = k;
    });

    for (const alias of aliases) {
      const normAlias = this.normalizeKey(alias);
      if (normalizedMap[normAlias] !== undefined) {
        const originalKey = normalizedMap[normAlias];
        const val = obj[originalKey];
        if (val !== undefined && val !== null && val !== '') {
          return val;
        }
      }
    }
    return undefined;
  }

  /**
   * Normaliza valores para o status de Booking
   */
  private static normalizeBooking(val: any): StatusBooking {
    if (!val) return 'Pendente';
    const s = String(val).toLowerCase().trim();
    if (s.includes('confirm') || s.includes('aprov') || s.includes('ok') || s.includes('emitid')) return 'Confirmado';
    if (s.includes('cancel')) return 'Cancelado';
    return 'Pendente';
  }

  /**
   * Normaliza valores para o status de Amostra
   */
  private static normalizeAmostra(val: any): StatusAmostra {
    if (!val) return 'Pendente';
    const s = String(val).toLowerCase().trim();
    if (s.includes('aprov') || s.includes('ok') || s.includes('liber')) return 'Aprovada';
    if (s.includes('reprov') || s.includes('rejeit')) return 'Reprovada';
    if (s.includes('analis') || s.includes('andamento') || s.includes('lab')) return 'Em Análise';
    return 'Pendente';
  }

  /**
   * Normaliza valores para o status de Marcação
   */
  private static normalizeMarcacao(val: any): StatusMarcacao {
    if (!val) return 'Pendente';
    const s = String(val).toLowerCase().trim();
    if (s.includes('aprov') || s.includes('concl') || s.includes('ok') || s.includes('finaliz')) return 'Aprovado';
    if (s.includes('andamento') || s.includes('iniciad') || s.includes('parcial')) return 'Em Andamento';
    if (s.includes('rejeit') || s.includes('reprov')) return 'Rejeitado';
    return 'Pendente';
  }

  /**
   * Normaliza valores para o status de SI (Instruções de Embarque)
   */
  private static normalizeSI(val: any): StatusSI {
    if (!val) return 'Aguardando';
    const s = String(val).toLowerCase().trim();
    if (s.includes('recebid') || s.includes('ok')) return 'Recebida';
    if (s.includes('emitid')) return 'Emitida';
    if (s.includes('valid')) return 'Validada';
    return 'Aguardando';
  }

  /**
   * Normaliza valores para o status de Café Pronto
   */
  private static normalizeCafePronto(val: any): StatusCafePronto {
    if (!val) return 'Não';
    const s = String(val).toLowerCase().trim();
    if (s === 'sim' || s === 's' || s.includes('pronto') || s.includes('concl') || s.includes('ok') || s === 'true' || s === '1') return 'Sim';
    if (s.includes('parcial')) return 'Parcial';
    return 'Não';
  }

  /**
   * Normaliza valores para o status de Fumigação
   */
  private static normalizeFumigacao(val: any): StatusFumigacao {
    if (!val) return 'Pendente';
    const s = String(val).toLowerCase().trim();
    if (s.includes('realiz') || s.includes('feita') || s.includes('concl') || s.includes('ok')) return 'Realizada';
    if (s.includes('agend') || s.includes('marcad')) return 'Agendada';
    if (s.includes('dispens') || s.includes('nao se aplica') || s.includes('isento')) return 'Dispensada';
    return 'Pendente';
  }

  /**
   * Converte formatos arbitrários de data para o padrão YYYY-MM-DD
   */
  private static normalizeDate(val: any): string {
    if (!val) return '';
    if (typeof val === 'number') {
      // Data serial do Excel (número de dias desde 1900-01-01)
      const excelEpoch = new Date(1899, 11, 30);
      const date = new Date(excelEpoch.getTime() + val * 86400000);
      return date.toISOString().split('T')[0];
    }
    const s = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
      return s.substring(0, 10);
    }
    // Formato DD/MM/YYYY
    const brMatch = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
    if (brMatch) {
      const dia = brMatch[1].padStart(2, '0');
      const mes = brMatch[2].padStart(2, '0');
      const ano = brMatch[3];
      return `${ano}-${mes}-${dia}`;
    }
    const d = new Date(s);
    if (!isNaN(d.getTime())) {
      return d.toISOString().split('T')[0];
    }
    return '';
  }

  /**
   * Mapeia um lote de registros brutos (raw JSON/records) para a lista padrão de ContratoLogistico
   */
  static mapToContratos(rawRecords: Record<string, any>[]): ContratoLogistico[] {
    if (!rawRecords || !Array.isArray(rawRecords) || rawRecords.length === 0) {
      return [];
    }

    return rawRecords.map((row, index) => {
      // 1. Identificação do Contrato / Venda
      const numeroContrato = String(
        this.findValue(row, [
          'contrato', 'numerocontrato', 'ncontrato', 'contract', 'contractnumber', 
          'idcontrato', 'venda', 'numerovenda', 'salesorder', 'ov'
        ]) || `CNT-${1000 + index}`
      ).trim();

      const numeroVenda = String(
        this.findValue(row, ['venda', 'numerovenda', 'nvenda', 'salesorder', 'ov', 'ordemvenda']) || 
        numeroContrato
      ).trim();

      // 2. Cliente e Destino
      const cliente = String(
        this.findValue(row, [
          'cliente', 'customer', 'comprador', 'client', 'importador', 
          'razaosocial', 'nomecliente', 'empresa'
        ]) || 'Cliente Internacional'
      ).trim();

      const destino = String(
        this.findValue(row, [
          'destino', 'portodestino', 'pod', 'destination', 'paisdestino', 'pais'
        ]) || 'Destino a Confirmar'
      ).trim();

      const portoEmbarque = String(
        this.findValue(row, [
          'portoembarque', 'pol', 'porto', 'portodeembarque', 'terminal'
        ]) || 'Porto de Santos'
      ).trim();

      // 3. Quantidade e Produto
      const rawSacas = this.findValue(row, [
        'sacas', 'quantidade', 'qtd', 'bags', 'volume', 'pesoliquido', 'volumesacas'
      ]);
      const quantidadeSacas = Number(rawSacas) || 320;

      const tipoCafe = String(
        this.findValue(row, [
          'tipocafe', 'produto', 'descricao', 'padrao', 'commodity', 'cafe', 'qualidade'
        ]) || 'Café Arábica Especial'
      ).trim();

      // 4. Datas Operacionais
      const hoje = new Date().toISOString().split('T')[0];
      const dataCriacao = this.normalizeDate(
        this.findValue(row, ['datacriacao', 'datapedido', 'dataabertura', 'creationdate'])
      ) || hoje;

      const etd = this.normalizeDate(
        this.findValue(row, ['etd', 'dataetd', 'dataembarque', 'previsaosaida', 'departure', 'departuredate'])
      ) || '';

      const eta = this.normalizeDate(
        this.findValue(row, ['eta', 'dataeta', 'previsaochegada', 'arrival', 'arrivaldate'])
      );

      const dataEstufagemPrevista = this.normalizeDate(
        this.findValue(row, [
          'dataestufagem', 'estufagem', 'stuffingdate', 'previsaoestufagem', 
          'dataestufagemprevista', 'ovacao', 'dataovacao'
        ])
      ) || etd;

      // 5. Documentos
      const bl = this.findValue(row, ['bl', 'numerobl', 'billoflading', 'conhecimento', 'blnumber']);
      const invoice = this.findValue(row, ['invoice', 'fatura', 'nf', 'notafiscal', 'commercialinvoice']);
      const proforma = this.findValue(row, ['proforma', 'pi', 'faturaproforma']);

      // 6. Status das 7 Etapas Regulamentadas
      const statusBooking = this.normalizeBooking(
        this.findValue(row, ['statusbooking', 'booking', 'bookingstatus', 'situacaobooking', 'stbooking', 'reserva'])
      );

      const statusAmostra = this.normalizeAmostra(
        this.findValue(row, ['statusamostra', 'amostra', 'samplestatus', 'amostratipo', 'aprovacaoamostra', 'sample'])
      );

      const statusMarcacao = this.normalizeMarcacao(
        this.findValue(row, ['statusmarcacao', 'marcacao', 'marcacaosacaria', 'marking', 'markingstatus'])
      );

      const statusSI = this.normalizeSI(
        this.findValue(row, ['statussi', 'si', 'instrucoesembarque', 'shippinginstructions', 'instrucaoembarque'])
      );

      const statusCafePronto = this.normalizeCafePronto(
        this.findValue(row, ['statuscafepronto', 'cafepronto', 'lotepronto', 'preparado', 'beneficiado'])
      );

      const statusFumigacao = this.normalizeFumigacao(
        this.findValue(row, ['statusfumigacao', 'fumigacao', 'fumigation', 'fumigationstatus', 'laudofumigacao'])
      );

      return {
        id: `cnt-${numeroContrato}-${index}`,
        numeroContrato,
        numeroVenda: numeroVenda ? `V${numeroVenda.replace(/^V/i, '')}` : undefined,
        cliente,
        destino,
        portoEmbarque,
        quantidadeSacas,
        tipoCafe,
        dataCriacao,
        dataEstufagemPrevista,
        etd,
        eta,
        bl,
        invoice,
        proforma,
        statusBooking,
        statusAmostra,
        statusMarcacao,
        statusSI,
        statusCafePronto,
        statusFumigacao,
        diasAteEtd: 999,
        nivelRisco: 'BAIXO',
        pendenciasAtivas: [],
        ultimaVerificacao: new Date().toISOString()
      };
    });
  }
}
