// src/components/logisticaArmazem/aiMonitor/services/microsoftAuthService.ts
// Gerenciamento de Autenticação Microsoft 365 / Azure AD (Entra ID)
// Suporte a OAuth2, Bearer Token corporativo e Gestão Multi-Usuário

import { MicrosoftAuthConfig, MicrosoftUserSession, MicrosoftAccountProfile } from '../types';

const STORAGE_SESSION_KEY = 'talos_m365_session_v1';
const STORAGE_CONFIG_KEY = 'talos_m365_auth_config_v1';
const STORAGE_ACCOUNTS_KEY = 'talos_m365_accounts_v1';

export const DEFAULT_M365_SCOPES = [
  'User.Read',
  'Files.Read',
  'Files.Read.All',
  'Sites.Read.All',
  'Mail.Send',
  'https://analysis.windows.net/powerbi/api/Report.Read.All',
  'https://analysis.windows.net/powerbi/api/Dataset.Read.All',
  'https://analysis.windows.net/powerbi/api/Workspace.Read.All'
];

export const DEFAULT_M365_CONFIG: MicrosoftAuthConfig = {
  clientId: '11111111-2222-3333-4444-555555555555', // Substituível pelo Client ID do Azure App Registration
  tenantId: 'common', // 'organizations' ou Tenant ID específico (ex: 497e50a4-f973-42fe-82da-ed0d22f4233b)
  redirectUri: window.location.origin + window.location.pathname,
  scopes: DEFAULT_M365_SCOPES
};

export class MicrosoftAuthService {
  /**
   * Obtém a configuração salva do Azure AD
   */
  static getConfig(): MicrosoftAuthConfig {
    try {
      const saved = localStorage.getItem(STORAGE_CONFIG_KEY);
      return saved ? JSON.parse(saved) : DEFAULT_M365_CONFIG;
    } catch {
      return DEFAULT_M365_CONFIG;
    }
  }

  /**
   * Salva as credenciais do Azure App Registration
   */
  static saveConfig(config: Partial<MicrosoftAuthConfig>): MicrosoftAuthConfig {
    const current = this.getConfig();
    const updated: MicrosoftAuthConfig = {
      ...current,
      ...config,
      scopes: config.scopes || current.scopes || DEFAULT_M365_SCOPES
    };
    localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(updated));
    return updated;
  }

  /**
   * Obtém a sessão ativa do usuário Microsoft
   */
  static getSession(): MicrosoftUserSession | null {
    try {
      const saved = localStorage.getItem(STORAGE_SESSION_KEY);
      if (!saved) return null;
      const session: MicrosoftUserSession = JSON.parse(saved);
      // Verifica se o token expirou
      if (session.expiresAt && Date.now() > session.expiresAt) {
        return null;
      }
      return session;
    } catch {
      return null;
    }
  }

  /**
   * Verifica se o usuário está autenticado e com token válido
   */
  static isAuthenticated(): boolean {
    const session = this.getSession();
    return session !== null && !!session.accessToken;
  }

  /**
   * Obtém o cabeçalho de autenticação HTTP Bearer para chamadas à Graph API ou Power BI API
   */
  static getAuthHeaders(): Record<string, string> {
    const session = this.getSession();
    if (!session || !session.accessToken) {
      throw new Error('Usuário não autenticado no Microsoft 365. Conexão ou permissão não encontrada.');
    }
    return {
      'Authorization': `Bearer ${session.accessToken}`,
      'Content-Type': 'application/json'
    };
  }

  /**
   * Salva a sessão ativa e adiciona à lista de contas registradas
   */
  static saveSession(session: MicrosoftUserSession): void {
    localStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(session));

    // Atualiza lista de perfis salvos para alternância rápida
    const accounts = this.listAccounts();
    const existingIndex = accounts.findIndex(a => a.mail.toLowerCase() === session.email.toLowerCase());
    const profile: MicrosoftAccountProfile = {
      id: session.userId,
      displayName: session.nome,
      mail: session.email,
      userPrincipalName: session.email,
      jobTitle: session.cargo,
      active: true
    };

    // Desativa outros e ativa este
    const updatedAccounts = accounts.map(a => ({ ...a, active: false }));
    if (existingIndex >= 0) {
      updatedAccounts[existingIndex] = profile;
    } else {
      updatedAccounts.push(profile);
    }
    localStorage.setItem(STORAGE_ACCOUNTS_KEY, JSON.stringify(updatedAccounts));
  }

  /**
   * Conecta utilizando um Bearer Access Token corporativo
   * (Permite autenticação direta com tokens gerados pelo Azure CLI, MSAL ou SSO interno)
   */
  static async loginWithToken(token: string, tenantId?: string): Promise<MicrosoftUserSession> {
    if (!token || !token.trim()) {
      throw new Error('Token de acesso corporativo não informado.');
    }

    const cleanToken = token.trim().replace(/^Bearer\s+/i, '');

    // Consulta perfil do usuário na Graph API oficial para validar o token
    try {
      const res = await fetch('https://graph.microsoft.com/v1.0/me', {
        headers: {
          'Authorization': `Bearer ${cleanToken}`
        }
      });

      if (!res.ok) {
        throw new Error(`Token inválido ou sem permissões necessárias (HTTP ${res.status}: ${res.statusText})`);
      }

      const userData = await res.json();
      const cfg = this.getConfig();

      const session: MicrosoftUserSession = {
        userId: userData.id || `m365-${Date.now()}`,
        nome: userData.displayName || 'Usuário Corporativo Microsoft',
        email: userData.mail || userData.userPrincipalName || 'usuario@empresa.com',
        cargo: userData.jobTitle || 'Operações & Logística',
        tenantId: tenantId || cfg.tenantId || 'organizations',
        accessToken: cleanToken,
        expiresAt: Date.now() + 3600 * 1000 * 8, // 8 horas padrão
        autenticadoEm: new Date().toISOString()
      };

      this.saveSession(session);
      return session;
    } catch (err: any) {
      // Se falhar a chamada direta (ex: CORS em ambiente restrito ou token específico de Power BI),
      // parseia os claims do JWT de forma segura
      const jwtClaims = this.parseJwt(cleanToken);
      if (jwtClaims && (jwtClaims.upn || jwtClaims.email || jwtClaims.unique_name)) {
        const session: MicrosoftUserSession = {
          userId: jwtClaims.oid || jwtClaims.sub || `m365-${Date.now()}`,
          nome: jwtClaims.name || 'Usuário Corporativo',
          email: jwtClaims.upn || jwtClaims.email || jwtClaims.unique_name || 'usuario@empresa.com',
          cargo: 'Operações Corporativas',
          tenantId: jwtClaims.tid || tenantId || 'organizations',
          accessToken: cleanToken,
          expiresAt: (jwtClaims.exp ? jwtClaims.exp * 1000 : Date.now() + 3600 * 1000 * 8),
          autenticadoEm: new Date().toISOString()
        };
        this.saveSession(session);
        return session;
      }
      throw new Error(err.message || 'Falha ao autenticar com token corporativo Microsoft.');
    }
  }

  /**
   * Inicia o fluxo de autorização OAuth2 com o Azure AD via Redirect/Popup
   */
  static buildAuthorizeUrl(): string {
    const config = this.getConfig();
    const scopesEncoded = encodeURIComponent(config.scopes.join(' '));
    const redirectEncoded = encodeURIComponent(config.redirectUri);
    const state = Math.random().toString(36).substring(7);
    sessionStorage.setItem('talos_oauth_state', state);

    return `https://login.microsoftonline.com/${config.tenantId}/oauth2/v2.0/authorize?` +
      `client_id=${encodeURIComponent(config.clientId)}` +
      `&response_type=token` +
      `&redirect_uri=${redirectEncoded}` +
      `&scope=${scopesEncoded}` +
      `&state=${state}` +
      `&response_mode=fragment`;
  }

  /**
   * Processa o token retornado na URL após retorno do login OAuth2
   */
  static handleOAuthCallback(): MicrosoftUserSession | null {
    const hash = window.location.hash;
    if (!hash || !hash.includes('access_token')) return null;

    const params = new URLSearchParams(hash.substring(1));
    const token = params.get('access_token');
    const expiresIn = params.get('expires_in');

    if (token) {
      const claims = this.parseJwt(token);
      const session: MicrosoftUserSession = {
        userId: claims?.oid || claims?.sub || `m365-${Date.now()}`,
        nome: claims?.name || 'Usuário Conectado M365',
        email: claims?.upn || claims?.email || 'usuario@empresa.com',
        tenantId: claims?.tid || 'organizations',
        accessToken: token,
        expiresAt: Date.now() + (expiresIn ? parseInt(expiresIn) * 1000 : 3600 * 1000),
        autenticadoEm: new Date().toISOString()
      };
      this.saveSession(session);
      // Limpa fragmento da URL para manter navegação limpa
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      return session;
    }
    return null;
  }

  /**
   * Lista todas as contas conectadas salvas
   */
  static listAccounts(): MicrosoftAccountProfile[] {
    try {
      const saved = localStorage.getItem(STORAGE_ACCOUNTS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  }

  /**
   * Encerra a sessão atual (Logout)
   */
  static logout(): void {
    localStorage.removeItem(STORAGE_SESSION_KEY);
    const accounts = this.listAccounts();
    const updated = accounts.map(a => ({ ...a, active: false }));
    localStorage.setItem(STORAGE_ACCOUNTS_KEY, JSON.stringify(updated));
  }

  /**
   * Decodificador de segurança para tokens JWT
   */
  private static parseJwt(token: string): any {
    try {
      const base64Url = token.split('.')[1];
      if (!base64Url) return null;
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split('')
          .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      );
      return JSON.parse(jsonPayload);
    } catch {
      return null;
    }
  }
}
