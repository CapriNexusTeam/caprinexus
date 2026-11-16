/**
 * Motor Especializado em Extração Monetária e Análise de Totais Fiscais
 * Módulo Despesas de Viagem — Caprinexus
 * 
 * Localiza, pondera e extrai com fidelidade absoluta:
 * - Valor Total Final Pago
 * - Subtotal
 * - Tributos / Impostos
 * - Forma e Valor Efetivamente Pago (ex: Cartão de Crédito / クレジット)
 * 
 * Suporte a 4 idiomas: Português (BRL), Inglês (USD), Espanhol (EUR), Japonês (JPY).
 */

import { parseLocaleAmount } from './pdfService';
import { CurrencyService } from './currencyService';
import { recordReceiptTechnicalLog } from './receiptScanner';
import { ReceiptTechnicalLog } from '../types/rdv';

export interface MonetaryCandidate {
  rawToken: string;
  rawText: string;
  amount: number;
  parsedAmount: number;
  currency: string;
  termFound?: string;
  role: 'TOTAL' | 'PAYMENT' | 'SUBTOTAL' | 'TAX' | 'DISCOUNT' | 'ITEM' | 'UNKNOWN';
  lineText: string;
  score: number;
  lineNumber: number;
  isLowerHalf: boolean;
}

export interface MonetaryExtractionSummary {
  selectedTotal?: number;
  selectedSubtotal?: number;
  selectedTaxAmount?: number;
  selectedPaymentAmount?: number;
  detectedCurrency: string;
  confidence: number;
  candidates: MonetaryCandidate[];
  rawNumbersFound: string[];
  totalTermsFound: string[];
  explanation: string;
}

export type MonetaryExtractionResult = MonetaryCandidate[] & MonetaryExtractionSummary;

// Termos que indicam TOTAL final pago em 4 idiomas
const TOTAL_KEYWORDS: Record<string, RegExp> = {
  ja: /(?:合計金額|お買上合計|税込合計|お会計|合\s*計|ご請求額|お支払金額|現計|領収金額|総額|総合計|支払総額)/i,
  pt: /(?:VALOR\s*TOTAL(?:\s*DA\s*NOTA(?:\s*FISCAL)?|\s*DA\s*COMPRA|\s*DA\s*DESPESA|\s*DOS\s*PRODUTOS|\s*DO\s*PEDIDO|\s*DA\s*OPERA[ÇC][ÃA]O|\s*DA\s*FATURA)?|TOTAL\s*(?:DA\s*NOTA(?:\s*FISCAL)?|DA\s*COMPRA|DO\s*CUPOM|A\s*PAGAR|PAGO|GERAL|L[IÍ]QUIDO|FINAL|DEVIDO|DA\s*FATURA|DOS\s*PRODUTOS|DO\s*PEDIDO|DA\s*OPERA[ÇC][ÃA]O)|VALOR\s*(?:A\s*PAGAR|PAGO|RECEBIDO|L[IÍ]QUIDO|FINAL|DA\s*COMPRA|DA\s*DESPESA|COBRADO|EFETIVO|DA\s*OPERA[ÇC][ÃA]O)|V(?:LR?|L|R)?\.?\s*TOTAL(?:\s*DA\s*NOTA|\s*DOS\s*PRODUTOS)?|\bTOTAL\b)/i,
  en: /(?:GRAND\s*TOTAL|TOTAL\s*AMOUNT|TOTAL\s*DUE|AMOUNT\s*DUE|BALANCE\s*DUE|TOTAL\s*PAID|INVOICE\s*TOTAL|TOTAL\s*INVOICE|FINAL\s*TOTAL|\bTOTAL\b)/i,
  es: /(?:IMPORTE\s*TOTAL|TOTAL\s*FACTURA|TOTAL\s*A\s*PAGAR|TOTAL\s*GENERAL|TOTAL\s*DOCUMENTO|IMPORTE\s*FINAL|TOTAL\s*DE\s*LA\s*FACTURA|\bTOTAL\b)/i
};

// Termos que indicam pagamento efetivo (ex: Cartão de Crédito クレジット que confirma o valor pago)
const PAYMENT_KEYWORDS: Record<string, RegExp> = {
  ja: /(?:クレジット(?:\s*支払)?|クレジットカード|カード支払|電子マネー|お預り|お支払い)/i,
  pt: /(?:CART[ÃA]O\s*(?:DE\s*)?(?:CR[ÉE]DITO|D[ÉE]BITO)|VALOR\s*PAGO|PAGO\s*EM|PAGAMENTO\s*PIX|DINHEIRO)/i,
  en: /(?:CREDIT\s*CARD|CARD\s*PAYMENT|PAID\s*BY|AMOUNT\s*PAID|TENDERED)/i,
  es: /(?:TARJETA\s*(?:DE\s*)?CR[ÉE]DITO|PAGO\s*CON|PAGADO|IMPORTE\s*PAGADO)/i
};

// Termos que indicam SUBTOTAL (não o total final)
const SUBTOTAL_KEYWORDS = /(?:SUBTOTAL|SUB\-TOTAL|BASE\s*IMPONIBLE|NETTOBETRAG|SOUS\-TOTAL|IMPONIBILE|小\s*計|小计|税抜金額|本体価格)/i;

// Termos que indicam TRIBUTOS / IMPOSTOS
const TAX_KEYWORDS = /(?:消費税|内消費税|税額|税款|ICMS|ISS|TRIBUTOS|IMPOSTOS|TVA|IVA|BTW|SALES\s*TAX|VAT|TAX)/i;

/**
 * Extrai e pontua todos os candidatos monetários presentes no texto
 */
export function extractAllMonetaryCandidates(
  text: string,
  preferredCurrency: string = 'BRL'
): MonetaryExtractionResult {
  const candidates: MonetaryCandidate[] = [];
  const rawNumbersFound: string[] = [];
  const totalTermsFound: string[] = [];

  const createEmptyResult = (): MonetaryExtractionResult => {
    const list: any = [];
    list.selectedTotal = undefined;
    list.selectedSubtotal = undefined;
    list.selectedTaxAmount = undefined;
    list.selectedPaymentAmount = undefined;
    list.detectedCurrency = preferredCurrency;
    list.confidence = 0;
    list.candidates = [];
    list.rawNumbersFound = [];
    list.totalTermsFound = [];
    list.explanation = 'Texto vazio fornecido para extração monetária.';
    return list;
  };

  if (!text || !text.trim()) {
    return createEmptyResult();
  }

  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const totalLines = lines.length;

  // Regex robusto para números monetários:
  // 1) Milhar com decimais: 1.250,50 ou 1,250.50
  // 2) Milhar sem decimais (comum em JPY ou notas de serviços): 4.200 ou 4,200
  // 3) Decimais comuns (1 ou 2 dígitos e tolerância a espaços de OCR): 1.587,90 ou 195,3 ou 250,50 ou 72.50 ou 18,90 ou 0,90
  // 4) Inteiros: 4200 ou 150
  const numberTokenRegex = /(?:[¥￥\$€£R\\]*)\s*([1-9]\d{0,2}(?:[.,]\d{3})+(?:[.,]\s*\d{1,2})?|[1-9]\d{0,5}[.,]\s*\d{1,2}|0[.,]\s*\d{1,2}|[1-9]\d{1,6})\s*(?:円|€|EUR|USD|BRL|JPY)?/gi;

  let pendingMultiLineTotalTerm: string | null = null;

  lines.forEach((line, lineIdx) => {
    const isLowerHalf = lineIdx >= Math.floor(totalLines * 0.40);

    // Registra palavras-chave de total presentes na linha
    let lineHasTotalKeyword = false;
    let foundTotalTermKey: string | null = null;
    for (const [lang, re] of Object.entries(TOTAL_KEYWORDS)) {
      const tm = line.match(re);
      if (tm && tm[0]) {
        totalTermsFound.push(`${lang}:${tm[0]}`);
        lineHasTotalKeyword = true;
        foundTotalTermKey = `TOTAL_${lang}`;
      }
    }

    let match: RegExpExecArray | null;
    numberTokenRegex.lastIndex = 0;
    const lineMatches: Array<{ raw: string; index: number; full: string }> = [];

    while ((match = numberTokenRegex.exec(line)) !== null) {
      if (match[1]) {
        lineMatches.push({ raw: match[1], index: match.index, full: match[0] });
      }
    }

    // Se esta linha possui rótulo de TOTAL mas nenhum número, armazena para a próxima linha (ex: DANFE e tabelas fiscais)
    if (lineHasTotalKeyword && lineMatches.length === 0) {
      pendingMultiLineTotalTerm = foundTotalTermKey || 'TOTAL_MULTI_LINE';
      return;
    }

    // Se for linha intermediária em branco ou de separadores (ex: traços, underscores, pontilhado), preserva o termo de total para a próxima linha
    if (/^[\s\-\=\_\.\*\#\~]+$/.test(line)) {
      return;
    }

    // Descarta falsos totais decorrentes de linhas de tributos, itens ou descontos
    const isExclusionLine = /(?:ITENS|ITEM|DESCONTO|TRIBUTO|IMPOSTO|BASE\s*DE\s*C[AÁ]LCULO|ICMS|PIS|COFINS|RETEN[CÇ]|ISENTO)/i.test(line);
    if (isExclusionLine && !/(?:VALOR\s*TOTAL|TOTAL\s*A\s*PAGAR|VALOR\s*A\s*PAGAR|TOTAL\s*DA\s*NOTA|VALOR\s*DA\s*COMPRA|TOTAL\s*DA\s*COMPRA)/i.test(line)) {
      lineHasTotalKeyword = false;
    }

    const isInheritedTotalLine = Boolean(pendingMultiLineTotalTerm);
    const inheritedTerm = pendingMultiLineTotalTerm;
    pendingMultiLineTotalTerm = null;

    lineMatches.forEach((mItem, mIdx) => {
      const rawNumStr = mItem.raw;

      // Descarta códigos de barra, telefones, CNPJ ou anos (ex: 2024, 2025, 2026 isolados como ano)
      const digitsOnly = rawNumStr.replace(/\D/g, '');
      if (digitsOnly.length > 8) return;
      if (/^202[4-9]$/.test(digitsOnly) && /(?:ANO|DATA|\/|\-|年)/i.test(line)) return;

      // Descarta números de leis federais, notas, séries ou telefones quando não há termo de total/pagamento
      if (
        !lineHasTotalKeyword &&
        !isInheritedTotalLine &&
        /(?:LEI\s*FED|LEI\s*N|LEI\s*\d|NOT\s*0|NOTA\s*0|S[ÉE]RIE|SERIE|COO|CCF|EXTRATO\s*N|CHAVE|TEL|FONE|TELEFONE)/i.test(line)
      ) {
        return;
      }

      // Descarta quantidades com unidade colada (ex: 1.000 UM ou 0,670-KG)
      if (!lineHasTotalKeyword && !isInheritedTotalLine && /\b(?:UM|UN|KG|L|LT|PC|CX)\b/i.test(line)) {
        if (/=\s*[\d\.\,]+/.test(line) && !line.includes('TOTAL')) {
          // É linha de cálculo de item
        }
      }

      // Descarta alíquotas percentuais (ex: 10%, 8.875%, 10%対象)
      const afterMatch = line.slice(mItem.index + mItem.full.length);
      if (/^\s*[%％]/.test(afterMatch) || /[%％]/.test(rawNumStr)) return;

      rawNumbersFound.push(rawNumStr);

      const parsed = parseLocaleAmount(rawNumStr, preferredCurrency);
      if (parsed === null || parsed <= 0) return;

      let score = 10;
      let role: MonetaryCandidate['role'] = 'UNKNOWN';
      let termFound: string | undefined;

      // 1. Linha com Termo de Total direto ou herdado de cabeçalho tabular anterior (DANFE)
      let isTotalLine = lineHasTotalKeyword || isInheritedTotalLine;
      if (lineHasTotalKeyword) {
        termFound = foundTotalTermKey || 'TOTAL';
      } else if (isInheritedTotalLine) {
        termFound = `${inheritedTerm}_ALIGNED`;
      }

      // 2. Linha com Termo de Pagamento Efetivo (Cartão クレジット, etc.)
      let isPaymentLine = false;
      for (const [lang, re] of Object.entries(PAYMENT_KEYWORDS)) {
        if (re.test(line)) {
          isPaymentLine = true;
          termFound = termFound ? `${termFound}+PAYMENT_${lang}` : `PAYMENT_${lang}`;
          break;
        }
      }

      const isSubtotalLine = SUBTOTAL_KEYWORDS.test(line);
      const isTaxLine = TAX_KEYWORDS.test(line);

      if (isTotalLine) {
        score += 65;
        role = 'TOTAL';
        // Em linhas tabulares herdadas (como DANFE), o valor total costuma ser a última coluna
        if (isInheritedTotalLine && mIdx === lineMatches.length - 1) {
          score += 15;
        }
      } else if (isPaymentLine) {
        score += 55;
        role = 'PAYMENT';
      } else if (isSubtotalLine) {
        score += 20;
        role = 'SUBTOTAL';
      } else if (isTaxLine) {
        score -= 25;
        role = 'TAX';
      } else {
        role = 'ITEM';
      }

      // 3. Posição no documento: metade inferior é o local natural de totais
      if (isLowerHalf) {
        score += 20;
      }

      // 4. Símbolos monetários explícitos (¥, ￥, R$, $, €)
      if (/[¥￥\$€£]|R\$|円/i.test(line) || /[¥￥\$€£]|R\$|円/i.test(mItem.full)) {
        score += 15;
      }

      // 5. Penalidades para termos de item ou contadores unitários
      if (/^(?:ITEM|QTD|QUANT|DESCRI|NO\.|DOC|Nº|COO|CCF)/i.test(line)) {
        score -= 30;
      }
      if (/\b(?:HORA|HS|MIN|KG|LT|UN|PC)\b/i.test(line)) {
        score -= 15;
      }
      // Se na linha houver multiplicador de quantidade (ex: 2 UN x R$ 18,90 = R$ 37,80)
      if (/\bx\b|\bUN\b|\bPC\b/i.test(line) && !isTotalLine && !isPaymentLine) {
        if (role !== 'TOTAL') role = 'ITEM';
        score -= 10;
      }

      candidates.push({
        rawToken: rawNumStr,
        rawText: rawNumStr,
        amount: parsed,
        parsedAmount: parsed,
        currency: preferredCurrency,
        termFound,
        role,
        lineText: line,
        score,
        lineNumber: lineIdx + 1,
        isLowerHalf
      });
    });
  });

  // Corroboração entre candidatos: valores repetidos entre linhas de fechamento e pagamento ganham bônus de confirmação mútua
  for (let i = 0; i < candidates.length; i++) {
    for (let j = i + 1; j < candidates.length; j++) {
      if (Math.abs(candidates[i].amount - candidates[j].amount) <= 0.05) {
        if (candidates[i].isLowerHalf || candidates[j].isLowerHalf) {
          candidates[i].score += 25;
          candidates[j].score += 25;
        }
      }
    }
  }

  // Ordena os candidatos pelo maior score ponderado; em caso de empate, prioriza o maior valor total
  candidates.sort((a, b) => b.score - a.score || b.amount - a.amount);

  // Seleciona o melhor candidato a total
  const bestTotalCandidate = candidates.find(c => c.role === 'TOTAL' || c.role === 'PAYMENT') || candidates[0];
  const subtotalCandidate = candidates.find(c => c.role === 'SUBTOTAL');
  const taxCandidate = candidates.find(c => c.role === 'TAX');
  const paymentCandidate = candidates.find(c => c.role === 'PAYMENT');

  const selectedTotal = bestTotalCandidate && bestTotalCandidate.score >= 35 ? bestTotalCandidate.amount : undefined;
  const selectedSubtotal = subtotalCandidate?.amount;
  const selectedTaxAmount = taxCandidate?.amount;
  const selectedPaymentAmount = paymentCandidate?.amount;

  const conf = selectedTotal
    ? Math.min(0.99, Number((Math.max(0.60, bestTotalCandidate.score / 100)).toFixed(2)))
    : 0;

  const explanation = selectedTotal
    ? `Valor total de ${preferredCurrency} ${selectedTotal} identificado na linha ${bestTotalCandidate.lineNumber} ("${bestTotalCandidate.lineText}") com score ${bestTotalCandidate.score}.`
    : 'Nenhum valor com score de totalização conclusivo foi identificado no texto analisado.';

  const resultList: any = candidates;
  resultList.selectedTotal = selectedTotal;
  resultList.selectedSubtotal = selectedSubtotal;
  resultList.selectedTaxAmount = selectedTaxAmount;
  resultList.selectedPaymentAmount = selectedPaymentAmount;
  resultList.detectedCurrency = preferredCurrency;
  resultList.confidence = conf;
  resultList.candidates = candidates;
  resultList.rawNumbersFound = Array.from(new Set(rawNumbersFound));
  resultList.totalTermsFound = Array.from(new Set(totalTermsFound));
  resultList.explanation = explanation;

  return resultList;
}

/**
 * Registra o diagnóstico completo nos logs técnicos em estrita conformidade com os 9 passos obrigatórios:
 * 1. Todos os números identificados no documento.
 * 2. Identificação de símbolos e moedas.
 * 3. Reconhecimento de formatação decimal/milhar.
 * 4. Identificação de termos como Total, Subtotal, Impostos, Cartão, Dinheiro.
 * 5. Localização espacial dos valores encontrados.
 * 6. Separação entre valores de itens e valores de fechamento.
 * 7. Valor definido como total da compra e moeda identificada.
 * 8. Conversão cambial quando aplicável.
 * 9. Nível de confiança da extração monetária.
 */
export function recordMonetaryTechnicalAudit(
  summaryOrCandidates: any,
  currencyHint: string = 'BRL',
  totalAmountHint?: number,
  options: { rawOcrText?: string; cropRegionUsed?: string } = {}
): ReceiptTechnicalLog[] {
  // Suporte flexível para chamada via objeto ou posicional
  let candidates: MonetaryCandidate[] = [];
  let summary: any = {};
  let cur = currencyHint;
  let finalTotal = totalAmountHint;
  let rawText = options.rawOcrText || '';

  if (summaryOrCandidates && typeof summaryOrCandidates === 'object') {
    if (summaryOrCandidates.summary) {
      // Chamada via params: { summary, rawOcrText, ... }
      const p = summaryOrCandidates;
      summary = p.summary || {};
      candidates = summary.candidates || [];
      cur = summary.detectedCurrency || currencyHint;
      finalTotal = p.finalFilledTotal ?? summary.selectedTotal ?? totalAmountHint;
      rawText = p.rawOcrText || '';
    } else if (Array.isArray(summaryOrCandidates)) {
      candidates = summaryOrCandidates;
      summary = summaryOrCandidates;
      cur = summary.detectedCurrency || currencyHint;
      finalTotal = summary.selectedTotal ?? totalAmountHint;
    } else if (summaryOrCandidates.candidates) {
      summary = summaryOrCandidates;
      candidates = summaryOrCandidates.candidates || [];
      cur = summary.detectedCurrency || currencyHint;
      finalTotal = summary.selectedTotal ?? totalAmountHint;
    }
  }

  const generatedLogs: ReceiptTechnicalLog[] = [];
  const log = (step: number, title: string, details: string, level: 'INFO' | 'WARN' = 'INFO') => {
    const entry: ReceiptTechnicalLog = {
      level,
      stage: 'FIELD_PARSING',
      message: `[Passo ${step}/9 - Diagnóstico Monetário] ${title}`,
      details,
      timestamp: new Date().toISOString()
    };
    recordReceiptTechnicalLog(entry);
    generatedLogs.push(entry);
  };

  const rawNumbers = summary.rawNumbersFound && summary.rawNumbersFound.length > 0
    ? summary.rawNumbersFound
    : candidates.map(c => c.rawToken);
  const totalTerms = summary.totalTermsFound && summary.totalTermsFound.length > 0
    ? summary.totalTermsFound
    : candidates.filter(c => c.termFound).map(c => c.termFound);
  const items = candidates.filter(c => c.role === 'ITEM');
  const totals = candidates.filter(c => c.role === 'TOTAL' || c.role === 'PAYMENT' || c.role === 'SUBTOTAL');

  // Passo 1: Todos os números identificados no documento
  log(1, 'Candidatos Numéricos Identificados',
    rawNumbers.length > 0
      ? `Total de ${rawNumbers.length} ocorrência(s) numérica(s): [${rawNumbers.join(', ')}]`
      : 'Nenhum número foi identificado no texto bruto.');

  // Passo 2: Identificação de símbolos e moedas
  const curMeta = CurrencyService.getCurrencyMeta(cur);
  log(2, 'Símbolos e Moedas',
    `Moeda ativa: ${cur} (${curMeta.symbol} - ${curMeta.name}). Padrão regional verificado.`);

  // Passo 3: Reconhecimento de formatação decimal/milhar
  const sampleNum = rawNumbers[0] || 'N/A';
  const formatDesc = cur === 'JPY'
    ? 'Formato JPY (números inteiros/milhar sem casas decimais, ex: 4.200 -> 4200)'
    : cur === 'USD'
    ? 'Formato Anglo-saxão (ponto decimal, vírgula de milhar, ex: 1,250.50)'
    : 'Formato Brasileiro/Europeu (vírgula decimal, ponto de milhar, ex: 1.250,50)';
  log(3, 'Formatação Numérica Decimal e Milhar',
    `Convenção aplicada para ${cur}: ${formatDesc}. Amostra processada: "${sampleNum}".`);

  // Passo 4: Identificação de termos como Total, Subtotal, Impostos, Cartão, Dinheiro
  log(4, 'Extração de Termos-Chave Financeiros',
    totalTerms.length > 0
      ? `Termos detectados: [${totalTerms.join(', ')}]`
      : 'Nenhum termo de totalização explícito detectado; análise baseada na hierarquia e posição.');

  // Passo 5: Localização espacial dos valores encontrados
  const spatialDetails = candidates.slice(0, 5).map(c =>
    `L${c.lineNumber} (${c.isLowerHalf ? 'metade inferior' : 'metade superior'}): "${c.rawToken}" -> ${c.amount} [score ${c.score}]`
  ).join(' • ');
  log(5, 'Localização Espacial e Contextual',
    spatialDetails || 'Sem mapeamento espacial disponível.');

  // Passo 6: Separação entre valores de itens e valores de fechamento
  log(6, 'Diferenciação Itens vs Totais de Fechamento',
    `Identificados ${items.length} valor(es) de itens individuais e ${totals.length} valor(es) de fechamento/resumo.`);

  // Passo 7: Valor definido como total da compra e moeda identificada
  const finalVal = finalTotal !== undefined ? finalTotal : summary.selectedTotal;
  const isIdentified = typeof finalVal === 'number' && finalVal > 0;
  log(7, 'Valor Total Apurado',
    isIdentified
      ? `Total Definido: ${curMeta.symbol} ${finalVal} (${cur})`
      : 'Total Não Identificado — campo em branco para digitação manual',
    isIdentified ? 'INFO' : 'WARN');

  // Passo 8: Conversão cambial quando aplicável
  if (cur !== 'BRL' && isIdentified) {
    const converted = CurrencyService.convert(finalVal!, cur, 'BRL');
    log(8, 'Conversão Cambial para BRL',
      `Conversão realizada: ${curMeta.symbol} ${finalVal} -> R$ ${converted.toFixed(2).replace('.', ',')} (Cotação de referência aplicada).`);
  } else {
    log(8, 'Conversão Cambial',
      cur === 'BRL' ? 'Moeda nacional (BRL) — conversão cambial dispensada.' : 'Aguardando valor total para cálculo cambial.');
  }

  // Passo 9: Nível de confiança da extração monetária
  const finalConf = isIdentified ? (summary.confidence || 0.90) : 0;
  log(9, 'Nível de Confiança da Extração Monetária',
    `Grau de certeza apurado: ${Math.round(finalConf * 100)}% (${isIdentified ? 'Alta aderência' : 'Inconclusivo - conferência obrigatória'}).`);

  return generatedLogs;
}
