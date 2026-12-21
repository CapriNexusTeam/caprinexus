// Vercel Serverless Function — OCR e Reconhecimento Fiscal com Visão Computacional
// Suporta Gemini Vision API e OpenAI Vision como acelerador serverless, com fallback automático para cliente.

import { applyCorsHeaders, authenticateAndLoadUser, getSharedTursoClient, parseRequestJsonBody, verifySignedSessionToken } from './_lib/authMiddleware.js';

export const config = {
  maxDuration: 30
};

interface OcrRequestBody {
  imageBase64?: string;
  mimeType?: string;
  fileName?: string;
  extractedText?: string;
}

export default async function handler(req: any, res: any) {
  applyCorsHeaders(req, res, 'GET,OPTIONS,POST');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const bodyResult = parseRequestJsonBody(req.body);
    if (!bodyResult.ok) {
      return res.status(400).json({ error: bodyResult.error });
    }
    const body: OcrRequestBody = bodyResult.data as OcrRequestBody;

    const sharedClient = getSharedTursoClient();
    if (sharedClient) {
      const authed = await authenticateAndLoadUser(req, sharedClient, body);
      if (!authed) {
        return res.status(401).json({ error: 'Sessão não autenticada para usar OCR.' });
      }
    } else {
      const authHeader = String(req.headers?.authorization || req.headers?.Authorization || '').trim();
      const token = authHeader.replace(/^Bearer\s+/i, '').trim();
      if (!token || !verifySignedSessionToken(token)) {
        return res.status(401).json({ error: 'Token de sessão inválido para OCR.' });
      }
    }
    const { imageBase64, mimeType = 'image/jpeg', fileName, extractedText } = body;

    if ((!imageBase64 || typeof imageBase64 !== 'string') && (!extractedText || typeof extractedText !== 'string')) {
      return res.status(400).json({ error: 'imageBase64 ou extractedText é obrigatório' });
    }

    const MAX_IMAGE_BYTES = 6 * 1024 * 1024; // 6 MB
    const MAX_BASE64_LENGTH = Math.ceil((MAX_IMAGE_BYTES * 4) / 3) + 1024;
    if (typeof imageBase64 === 'string' && imageBase64.length > MAX_BASE64_LENGTH) {
      return res.status(413).json({
        success: false,
        error: 'Arquivo excede o limite máximo permitido de 6 MB para processamento OCR.'
      });
    }
    if (typeof extractedText === 'string' && extractedText.length > 200_000) {
      return res.status(413).json({
        success: false,
        error: 'Texto extraído excede o limite máximo permitido para processamento OCR.'
      });
    }

    const dataUriMimeMatch = typeof imageBase64 === 'string' ? imageBase64.match(/^data:([^;]+);base64,/) : null;
    const resolvedMime = String(dataUriMimeMatch?.[1] || mimeType || 'image/jpeg').toLowerCase().trim();
    const ALLOWED_OCR_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf']);
    if (imageBase64 && !ALLOWED_OCR_MIMES.has(resolvedMime)) {
      return res.status(400).json({
        success: false,
        error: `Tipo de arquivo não suportado para OCR (${resolvedMime}). Utilize JPEG, PNG, WEBP ou PDF.`
      });
    }
    const base64Data = typeof imageBase64 === 'string' ? imageBase64.replace(/^data:[^;]+;base64,/, '') : '';

    const headerGeminiKey = req.headers?.['x-gemini-key'] || req.headers?.['x-api-key'];
    const headerOpenaiKey = req.headers?.['x-openai-key'];
    const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || headerGeminiKey;
    const openaiKey = process.env.OPENAI_API_KEY || headerOpenaiKey;

    // Se nenhuma chave estiver configurada no servidor Vercel, solicita fallback imediato para o motor cliente
    if (!geminiKey && !openaiKey) {
      return res.status(200).json({
        success: false,
        fallbackToClient: true,
        reason: 'NO_SERVER_KEY',
        message: 'Nenhuma chave de Vision API configurada no ambiente serverless; acionando motor WebAssembly no cliente.'
      });
    }

    const systemPrompt = `Você é um perito em extração de comprovantes fiscais, recibos, cupons (NF-e, NFC-e, NFS-e, SAT, ECF, DANFE), facturas espanholas, receipts americanos e 領収書/請求書 japoneses.
Analise a imagem/documento da nota fiscal com máxima precisão.
Oriente o documento se estiver rotacionado ou virado de lado (0°, 90°, 180° ou 270°).
Suporte obrigatório a 4 idiomas principais (Português/BR, Inglês/US, Espanhol/ES, Japonês/JP com Hiragana, Katakana, Kanji e algarismos arábicos), além de outros idiomas se presentes.
Diferencie rigorosamente subtotal, impostos, troco e valor total final pago; não confunda data de emissão com vencimento, nem número da nota com pedido.
Identifique o país e a moeda combinando estabelecimento, endereço, telefone, identificador fiscal (CNPJ, EIN, NIF/CIF, 登録番号), símbolo monetário e formato numérico (não confunda $ de USD com outras moedas).
Extraia os seguintes campos com fidelidade absoluta (NUNCA invente dados ausentes; deixe null/vazio se não identificável):
- country: País de origem por extenso em português ('Brasil', 'Estados Unidos', 'Espanha', 'Japão', etc.)
- countryCode: Código ISO-2 do país ('BR', 'US', 'ES', 'JP', etc.)
- language: Código do idioma identificado ('pt', 'en', 'es', 'ja', etc.)
- establishment: Razão Social ou Nome Fantasia completo do emissor/estabelecimento
- address: Endereço completo do estabelecimento se disponível
- cnpj: CNPJ formatado XX.XXX.XXX/XXXX-XX (Brasil) se houver
- taxId: Identificador fiscal (CNPJ, US EIN, NIF/CIF espanhol, 登録番号 T+13 dígitos japonês, etc.)
- receiptNumber: Número do comprovante/nota fiscal (ex: 000108762)
- series: Série do documento se houver (ex: 007)
- date: Data de emissão no formato YYYY-MM-DD
- time: Hora de emissão no formato HH:mm (24h)
- totalAmount: Valor numérico TOTAL FINAL DA NOTA/COMPRA (PRIORIDADE MÁXIMA). Exemplo: se houver "VALOR TOTAL: R$ 1.587,90" ou "TOTAL DA NOTA: 1587,90", preencha 1587.90. Não deixe zerado se houver total identificável.
- subtotal: Valor numérico do subtotal antes de impostos/descontos se disponível
- originalAmount: Valor numérico na moeda original do documento (igual a totalAmount na moeda do país)
- receiptCurrency: Código ISO da moeda impressa na nota fiscal ('BRL', 'USD', 'EUR', 'JPY', 'GBP', 'AED', 'CNY', 'QAR', 'KES', 'PEN')
- receiptAmount: Valor numérico total impresso no comprovante fiscal
- currency: Código ISO da moeda ('BRL', 'USD', 'EUR', 'JPY', 'GBP', 'AED', 'CNY', 'QAR', 'KES', 'PEN', etc.) SOMENTE quando comprovado com evidência inequívoca no documento (ex: R$, US$, €, ¥ acompanhado de contexto japonês, JPY, USD, EUR, BRL). Se o símbolo for ambíguo (como $ isolado) ou se não houver identificador monetário claro, retorne string vazia "". NUNCA atribua moeda por suposição ou padrão.
- category: Exatamente uma entre: 'Alimentação', 'Hospedagem', 'Transporte', 'Combustível', 'Pedágio', 'Estacionamento' ou 'Outros'
- paymentMethod: 'Cartão Corporativo — VISA final 5945', 'Cartão Corporativo — AMEX final 69', 'Cartão Pessoal', 'PIX', 'Dinheiro', 'Faturado pela Empresa' ou 'Outro'
- fiscalKey: Chave de acesso de 44 dígitos (NFC-e / NF-e) se presente
- taxesAmount: Valor numérico de tributos/impostos (ICMS, ISS, Sales Tax, IVA, 消費税) se especificado
- items: Lista de itens discriminados: [ { description, quantity, unitPrice, totalPrice } ]
- confidence: Objeto opcional { overall, supplier, total, currency } entre 0 e 1
- rawText: Transcrição textual completa do documento.

Responda SOMENTE um objeto JSON válido, sem formatação markdown ou blocos de código adicionais.`;

    // 1. Processamento via Gemini API (com fallback de modelo)
    if (geminiKey) {
      const cleanMime = resolvedMime.includes('pdf')
        ? 'application/pdf'
        : resolvedMime.includes('png')
        ? 'image/png'
        : resolvedMime.includes('webp')
        ? 'image/webp'
        : 'image/jpeg';

      const parts: any[] = [
        {
          text: extractedText
            ? `${systemPrompt}\n\nTexto extraído da camada digital do documento (${fileName || 'anexo'}):\n${extractedText.slice(0, 12000)}`
            : systemPrompt
        }
      ];
      if (base64Data) {
        parts.push({
          inline_data: {
            mime_type: cleanMime,
            data: base64Data
          }
        });
      }

      const geminiModels = ['gemini-2.0-flash', 'gemini-1.5-flash', 'gemini-1.5-pro'];
      for (const modelName of geminiModels) {
        try {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${geminiKey}`;
          const payload = {
            contents: [{ parts }],
            generationConfig: {
              response_mime_type: 'application/json',
              temperature: 0.1
            }
          };

          const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });

          if (response.ok) {
            const apiJson = await response.json();
            const candidateText = apiJson.candidates?.[0]?.content?.parts?.[0]?.text;
            if (candidateText) {
              const parsed = JSON.parse(candidateText.replace(/```json\n?|\n?```/g, '').trim());
              const formatted = formatStandardizedPayload(parsed);
              return res.status(200).json({
                success: true,
                source: `VISION_API_GEMINI_${modelName}`,
                data: formatted,
                ...formatted
              });
            }
          }
        } catch (geminiErr: any) {
          console.warn(`[Serverless OCR] Erro na chamada Gemini (${modelName}):`, geminiErr?.message);
        }
      }
    }

    // 2. Processamento via OpenAI Vision API (fallback serverless)
    if (openaiKey) {
      try {
        const cleanMime = resolvedMime.includes('png') ? 'image/png' : resolvedMime.includes('webp') ? 'image/webp' : 'image/jpeg';
        const dataUri = base64Data ? `data:${cleanMime};base64,${base64Data}` : '';
        const userContent: any[] = [
          {
            type: 'text',
            text: extractedText
              ? `Extraia os dados fiscais deste comprovante. Texto extraído:\n${extractedText.slice(0, 12000)}`
              : 'Extraia os dados fiscais deste comprovante:'
          }
        ];
        if (dataUri && !resolvedMime.includes('pdf')) {
          userContent.push({ type: 'image_url', image_url: { url: dataUri } });
        }

        const response = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${openaiKey}`
          },
          body: JSON.stringify({
            model: 'gpt-4o-mini',
            response_format: { type: 'json_object' },
            messages: [
              { role: 'system', content: systemPrompt },
              {
                role: 'user',
                content: userContent
              }
            ],
            temperature: 0.1
          })
        });

        if (response.ok) {
          const apiJson = await response.json();
          const content = apiJson.choices?.[0]?.message?.content;
          if (content) {
            const parsed = JSON.parse(content);
            const formatted = formatStandardizedPayload(parsed);
            return res.status(200).json({
              success: true,
              source: 'VISION_API_OPENAI',
              data: formatted,
              ...formatted
            });
          }
        }
      } catch (openaiErr: any) {
        console.warn('[Serverless OCR] Erro na chamada OpenAI Vision:', openaiErr?.message);
      }
    }

    // Se as chamadas de API falharem, retorna sinal de fallback para o cliente
    return res.status(200).json({
      success: false,
      fallbackToClient: true,
      reason: 'UPSTREAM_API_UNAVAILABLE',
      message: 'APIs externas indisponíveis; acionando motor cliente nativo.'
    });
  } catch (err: any) {
    console.error('[Serverless OCR] Erro geral:', err);
    return res.status(200).json({
      success: false,
      fallbackToClient: true,
      reason: 'SERVERLESS_EXCEPTION',
      error: err?.message || String(err)
    });
  }
}

/**
 * Converte com segurança qualquer valor monetário (número ou string como '157,90', 'R$ 157,90', '1.587,90') em número float
 */
function parseSafeMonetary(val: any): number {
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  if (!val) return 0;
  const str = String(val).trim().replace(/[^\d.,]/g, '');
  if (!str) return 0;

  // Se possui vírgula e ponto (ex: 1.587,90 ou 1,587.90)
  if (str.includes(',') && str.includes('.')) {
    if (str.lastIndexOf(',') > str.lastIndexOf('.')) {
      // Formato brasileiro / europeu: 1.587,90
      return parseFloat(str.replace(/\./g, '').replace(',', '.')) || 0;
    } else {
      // Formato americano: 1,587.90
      return parseFloat(str.replace(/,/g, '')) || 0;
    }
  }

  // Se possui apenas vírgula (ex: 157,90)
  if (str.includes(',')) {
    return parseFloat(str.replace(',', '.')) || 0;
  }

  return parseFloat(str) || 0;
}

/**
 * Normaliza os campos extraídos no formato JSON padronizado requisitado pelo sistema
 */
export function formatStandardizedPayload(raw: any) {
  const safeRaw = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const est = safeRaw.establishment || safeRaw.supplier?.value || safeRaw.supplier || '';
  const rawCandidate = safeRaw.originalAmount ?? safeRaw.original_amount?.value ?? safeRaw.totalAmount ?? safeRaw.total ?? safeRaw.total_amount ?? safeRaw.valorTotal;
  const origAmt = parseSafeMonetary(rawCandidate);
  const cur = safeRaw.currency ? String(safeRaw.currency).trim().toUpperCase() : '';
  const recCur = safeRaw.receiptCurrency ? String(safeRaw.receiptCurrency).trim().toUpperCase() : cur;
  const recAmt = safeRaw.receiptAmount ? parseSafeMonetary(safeRaw.receiptAmount) : origAmt;
  const ctry = safeRaw.countryCode || safeRaw.country_code || (cur === 'JPY' ? 'JP' : cur === 'USD' ? 'US' : cur === 'EUR' ? 'ES' : cur === 'BRL' ? 'BR' : '');
  const lang = safeRaw.language || (cur === 'JPY' ? 'ja' : cur === 'USD' ? 'en' : cur === 'EUR' ? 'es' : cur === 'BRL' ? 'pt' : '');
  const invNum = String(safeRaw.receiptNumber || safeRaw.invoice_number || safeRaw.invoiceNumber || '').trim();

  return {
    ...safeRaw,
    totalAmount: origAmt > 0 ? origAmt : parseSafeMonetary(safeRaw.totalAmount),
    originalAmount: origAmt > 0 ? origAmt : parseSafeMonetary(safeRaw.totalAmount),
    receiptCurrency: recCur,
    receiptAmount: recAmt,
    success: true,
    supplier: {
      value: est,
      confidence: safeRaw.confidence?.supplier ?? (est ? 0.95 : 0)
    },
    currency: cur,
    original_amount: {
      value: origAmt,
      confidence: safeRaw.confidence?.total ?? (origAmt > 0 ? 0.98 : 0)
    },
    country: ctry,
    language: lang,
    invoice_number: invNum
  };
}
