// src/components/patioLogistica/signatureService.ts
// Gerenciamento de Assinaturas Digitais & Integração de E-mail Outlook para CapriNexus

const SIGNATURES_STORAGE_KEY = 'caprinexus_user_signatures_v1';
const TEMPLATE_STORAGE_KEY = 'caprinexus_email_template_v1';
export const DEFAULT_OFFICIAL_SIGNATURE = '/signatures/luis-henrique.png';

export interface EmailTemplateConfig {
  subject: string;
  body: string;
}

export const DEFAULT_EMAIL_TEMPLATE: EmailTemplateConfig = {
  subject: 'CapriFlow - Checklist [referencia]',
  body: `Olá,

Segue em anexo o checklist referente à operação abaixo:

Referência: [referencia]
Booking: [reserva]
Contêiner: [conteiner]
Destino: [destino]
Navio: [navio]
Motorista: [motorista] (Cavalo: [cavalo])

Permanecemos à disposição para quaisquer esclarecimentos.

Atenciosamente,`
};

export interface UserSignatureRecord {
  username: string;
  fullName: string;
  roleDescription?: string;
  signatureUrl: string; // pode ser path ou base64 data URL
  updatedAt: string;
}

/**
 * Retorna o mapa de assinaturas salvas localmente
 */
export function getAllSignatures(): Record<string, UserSignatureRecord> {
  try {
    const raw = localStorage.getItem(SIGNATURES_STORAGE_KEY);
    if (!raw) return getDefaultSignaturesMap();
    const parsed = JSON.parse(raw);
    return { ...getDefaultSignaturesMap(), ...parsed };
  } catch (err) {
    console.warn('Erro ao carregar assinaturas:', err);
    return getDefaultSignaturesMap();
  }
}

function getDefaultSignaturesMap(): Record<string, UserSignatureRecord> {
  return {
    'luis.santos@capricorniocoffees.com.br': {
      username: 'luis.santos@capricorniocoffees.com.br',
      fullName: 'Luis Henrique',
      roleDescription: 'Logistics & Export | Logística & Exportação',
      signatureUrl: DEFAULT_OFFICIAL_SIGNATURE,
      updatedAt: new Date().toISOString()
    },
    'luis': {
      username: 'luis',
      fullName: 'Luis Henrique',
      roleDescription: 'Logistics & Export | Logística & Exportação',
      signatureUrl: DEFAULT_OFFICIAL_SIGNATURE,
      updatedAt: new Date().toISOString()
    },
    'default': {
      username: 'default',
      fullName: 'Luis Henrique (Padrão Oficial)',
      roleDescription: 'Logistics & Export | Logística & Exportação',
      signatureUrl: DEFAULT_OFFICIAL_SIGNATURE,
      updatedAt: new Date().toISOString()
    }
  };
}

/**
 * Retorna a assinatura de um usuário específico ou a padrão
 */
export function getUserSignature(userIdentifier?: string): UserSignatureRecord {
  const map = getAllSignatures();
  const normalized = (userIdentifier || '').trim().toLowerCase();
  
  if (normalized && map[normalized]) {
    return map[normalized];
  }
  
  // Tentar encontrar por match parcial (email ou username)
  if (normalized) {
    const match = Object.values(map).find(
      s => s.username.toLowerCase() === normalized || 
           s.fullName.toLowerCase().includes(normalized) ||
           normalized.includes(s.username.toLowerCase())
    );
    if (match) return match;
  }

  return map['default'] || {
    username: 'default',
    fullName: 'Luis Henrique',
    roleDescription: 'Logistics & Export | Logística & Exportação',
    signatureUrl: DEFAULT_OFFICIAL_SIGNATURE,
    updatedAt: new Date().toISOString()
  };
}

/**
 * Salva ou atualiza a assinatura de um usuário
 */
export function saveUserSignature(
  username: string, 
  signatureUrl: string, 
  fullName: string = '', 
  roleDescription: string = ''
): void {
  try {
    const map = getAllSignatures();
    const key = username.trim().toLowerCase();
    map[key] = {
      username: key,
      fullName: fullName || username,
      roleDescription,
      signatureUrl,
      updatedAt: new Date().toISOString()
    };
    // Se for default ou a única, atualiza também a chave default
    if (key === 'default' || Object.keys(map).length === 1) {
      map['default'] = { ...map[key], username: 'default' };
    }
    localStorage.setItem(SIGNATURES_STORAGE_KEY, JSON.stringify(map));
  } catch (err) {
    console.error('Erro ao salvar assinatura:', err);
  }
}

/**
 * Remove assinatura personalizada e restaura o padrão
 */
export function removeUserSignature(username: string): void {
  try {
    const map = getAllSignatures();
    const key = username.trim().toLowerCase();
    delete map[key];
    localStorage.setItem(SIGNATURES_STORAGE_KEY, JSON.stringify(map));
  } catch (err) {
    console.error('Erro ao remover assinatura:', err);
  }
}

/**
 * Recupera o modelo de e-mail atual
 */
export function getEmailTemplate(): EmailTemplateConfig {
  try {
    const raw = localStorage.getItem(TEMPLATE_STORAGE_KEY);
    if (!raw) return DEFAULT_EMAIL_TEMPLATE;
    const parsed = JSON.parse(raw);
    return {
      subject: parsed.subject || DEFAULT_EMAIL_TEMPLATE.subject,
      body: parsed.body || DEFAULT_EMAIL_TEMPLATE.body
    };
  } catch {
    return DEFAULT_EMAIL_TEMPLATE;
  }
}

/**
 * Salva modelo de e-mail customizado
 */
export function saveEmailTemplate(template: EmailTemplateConfig): void {
  try {
    localStorage.setItem(TEMPLATE_STORAGE_KEY, JSON.stringify(template));
  } catch (err) {
    console.error('Erro ao salvar modelo de e-mail:', err);
  }
}

/**
 * Redimensiona e converte uma imagem em Blob PNG pronto para Clipboard
 */
export async function createPngBlobFromUrl(imageUrl: string, maxWidth: number = 600): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const scale = Math.min(1, maxWidth / (img.naturalWidth || img.width || 600));
      const width = Math.round((img.naturalWidth || img.width) * scale);
      const height = Math.round((img.naturalHeight || img.height) * scale);
      
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas 2D context não disponível'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Falha ao gerar blob PNG da assinatura'));
      }, 'image/png');
    };
    img.onerror = (err) => reject(new Error(`Erro ao carregar imagem para assinatura: ${err}`));
    img.src = imageUrl;
  });
}

/**
 * Copia a assinatura de imagem para a área de transferência do sistema
 * Permitindo que o usuário dê Ctrl+V direto no corpo do Outlook!
 */
export async function copySignatureToClipboard(signatureUrl: string): Promise<boolean> {
  try {
    if (!navigator.clipboard || !window.ClipboardItem) {
      console.warn('ClipboardItem API não suportada neste navegador.');
      return false;
    }
    const blob = await createPngBlobFromUrl(signatureUrl, 600);
    await navigator.clipboard.write([
      new ClipboardItem({ 'image/png': blob })
    ]);
    return true;
  } catch (err) {
    console.warn('Falha ao copiar assinatura para área de transferência:', err);
    return false;
  }
}

/**
 * Monta os textos e URLs para envio no Outlook Web e Desktop
 */
export function prepareOutlookEmail(params: {
  recipient: string;
  reference: string;
  booking: string;
  container: string;
  destination: string;
  vessel?: string;
  driver?: string;
  truck?: string;
  senderName?: string;
  senderEmail?: string;
}) {
  const template = getEmailTemplate();
  
  const replacements: Record<string, string> = {
    '[referencia]': params.reference || params.container || 'Checklist',
    '[referência]': params.reference || params.container || 'Checklist',
    '[reserva]': params.booking || '—',
    '[booking]': params.booking || '—',
    '[conteiner]': params.container || '—',
    '[contêiner]': params.container || '—',
    '[destino]': params.destination || '—',
    '[navio]': params.vessel || '—',
    '[motorista]': params.driver || '—',
    '[cavalo]': params.truck || '—',
    '[remetente]': params.senderName || 'CapriFlow Export',
    '[email_remetente]': params.senderEmail || ''
  };

  const fillTemplate = (text: string) => {
    return Object.entries(replacements).reduce((acc, [key, val]) => {
      return acc.split(key).join(val);
    }, text);
  };

  const subject = fillTemplate(template.subject);
  let body = fillTemplate(template.body);

  if (params.senderName && !body.includes(params.senderName)) {
    body += `\n\n${params.senderName}${params.senderEmail ? `\n${params.senderEmail}` : ''}`;
  }

  const encodedTo = encodeURIComponent(params.recipient || '');
  const encodedSubject = encodeURIComponent(subject);
  const encodedBody = encodeURIComponent(body);

  const outlookWebUrl = `https://outlook.office.com/mail/deeplink/compose?to=${encodedTo}&subject=${encodedSubject}&body=${encodedBody}`;
  const mailtoUrl = `mailto:${params.recipient || ''}?subject=${encodedSubject}&body=${encodedBody}`;

  return {
    subject,
    body,
    outlookWebUrl,
    mailtoUrl
  };
}
