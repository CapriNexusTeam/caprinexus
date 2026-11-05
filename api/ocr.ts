// Vercel Serverless Function — OCR e Reconhecimento Fiscal com Visão Computacional
// Suporta Gemini Vision API e OpenAI Vision como acelerador serverless, com fallback automático para cliente.

export const config = {
  maxDuration: 30
};

interface OcrRequestBody {
  imageBase64?: string;
  mimeType?: string;
  fileName?: string;
}

export default async function handler(req: any, res: any) {
  // CORS Headers
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body: OcrRequestBody = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const { imageBase64, mimeType = 'image/jpeg', fileName } = body;

    if (!imageBase64 || typeof imageBase64 !== 'string') {
      return res.status(400).json({ error: 'imageBase64 é obrigatório' });
    }

    // Limpa prefixo data:image/...;base64, se presente
    const base64Data = imageBase64.replace(/^data:[^;]+;base64,/, '');

    const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
    const openaiKey = process.env.OPENAI_API_KEY;

    // Se nenhuma chave estiver configurada no servidor Vercel, solicita fallback imediato para o motor cliente
    if (!geminiKey && !openaiKey) {
      return res.status(200).json({
        success: false,
        fallbackToClient: true,
        reason: 'NO_SERVER_KEY',
        message: 'Nenhuma chave de Vision API configurada no ambiente serverless; acionando motor WebAssembly no cliente.'
      });
    }

    const systemPrompt = `Você é um perito em extração de comprovantes fiscais, recibos, cupons (NFC-e, SAT, ECF, DANFE) e invoices internacionais (USD, EUR, CNY, JPY, GBP, etc.).
Analise a imagem da nota fiscal com máxima precisão.
Oriente o documento se estiver rotacionado ou virado de lado (0°, 90°, 180° ou 270°).
Extraia os seguintes campos com fidelidade absoluta (não invente dados fictícios):
- establishment: Razão Social ou Nome Fantasia completo do emissor/estabelecimento
- cnpj: CNPJ formatado XX.XXX.XXX/XXXX-XX (Brasil) se houver
- taxId: Identificador fiscal (CNPJ, US EIN, European VAT, USCC chinês, etc.)
- receiptNumber: Número do comprovante/nota fiscal (ex: 000108762)
- series: Série do documento se houver (ex: 007)
- date: Data de emissão no formato YYYY-MM-DD
- time: Hora de emissão no formato HH:mm (24h)
- totalAmount: Valor numérico total final pago (ex: 195.36)
- originalAmount: Valor numérico na moeda original do documento
- currency: Código ISO da moeda (BRL, USD, EUR, CNY, JPY, GBP, etc.)
- paymentMethod: 'Cartão Corporativo', 'Cartão Pessoal', 'PIX', 'Dinheiro', 'Faturado pela Empresa' ou 'Outro'
- fiscalKey: Chave de acesso de 44 dígitos (NFC-e / NF-e) se presente
- taxesAmount: Valor aproximado de tributos/impostos se especificado
- items: Lista de itens discriminados: [ { description, quantity, unitPrice, totalPrice } ]
- rawText: Transcrição textual completa do documento.

Responda SOMENTE um objeto JSON válido, sem formatação markdown ou blocos de código adicionais.`;

    // 1. Processamento via Gemini API
    if (geminiKey) {
      try {
        const cleanMime = mimeType.includes('pdf') ? 'application/pdf' : mimeType.includes('png') ? 'image/png' : 'image/jpeg';
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiKey}`;

        const payload = {
          contents: [
            {
              parts: [
                { text: systemPrompt },
                {
                  inline_data: {
                    mime_type: cleanMime,
                    data: base64Data
                  }
                }
              ]
            }
          ],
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
            return res.status(200).json({
              success: true,
              source: 'VISION_API_GEMINI',
              data: parsed
            });
          }
        }
      } catch (geminiErr: any) {
        console.warn('[Serverless OCR] Erro na chamada Gemini Vision:', geminiErr?.message);
      }
    }

    // 2. Processamento via OpenAI Vision API (fallback serverless)
    if (openaiKey) {
      try {
        const cleanMime = mimeType.includes('png') ? 'image/png' : 'image/jpeg';
        const dataUri = `data:${cleanMime};base64,${base64Data}`;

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
                content: [
                  { type: 'text', text: 'Extraia os dados fiscais deste comprovante:' },
                  { type: 'image_url', image_url: { url: dataUri } }
                ]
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
            return res.status(200).json({
              success: true,
              source: 'VISION_API_OPENAI',
              data: parsed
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
