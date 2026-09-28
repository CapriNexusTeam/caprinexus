// src/services/sessionRestoreService.ts
// Gerenciador de restauração de abas e sessão de trabalho (similar à restauração de abas do navegador)

export interface SavedSession {
  view: string;
  path: string;
  hash: string;
  title: string;
  timestamp: number;
  userEmail?: string;
}

const STORAGE_KEY = 'talos_saved_session';

export const MODULE_FRIENDLY_NAMES: Record<string, string> = {
  welcome: 'Tela Inicial (CAPRI NEXUS)',
  dashboard: 'Painel Gerencial',
  plano_acao: 'Plano de Ação (5W2H)',
  nc_ac: 'NC/AC (Não Conformidades e Ações Corretivas)',
  ordens_servico: 'Ordens de Serviço (Manutenção)',
  almoxarifado: 'Almoxarifado',
  inventario_patrimonial: 'Registro Patrimonial',
  fog: 'Termonebulização',
  controle_goteiras: 'Pluviometria e Goteiras',
  boletim_producao: 'Registro Operacional (Armazém)',
  movimentacao_carga: 'Movimentação de Carga',
  cafe_terceiros: 'Café de Terceiros',
  logistica_armazem: 'Logística Armazém',
  logistica_balanca: 'Logística Balança',
  consumo_glp: 'Consumo de Gás GLP',
  absenteismo: 'Absenteísmo e RH',
  horas_extras: 'Horas Extras',
  nuvem_ideias: 'Nuvem de Ideias',
  avaliacao_desempenho: 'Avaliação de Desempenho',
  classificacao_registro: 'Registro Operacional (Classificação)',
  classificacao_fila: 'Fila de Maquinação (Rebenefício)',
  auditing: 'Log do Sistema',
  backup: 'Backup e Restauração',
  user_management: 'Usuários e Permissões',
  recycle_bin: 'Lixeira do Sistema',
  notifications: 'Central de Notificações'
};

export const sessionRestoreService = {
  /**
   * Salva a sessão ativa atual no localStorage sempre que o usuário navega
   */
  saveSession(view: string, path?: string, userEmail?: string): void {
    if (!view || view === 'welcome' || view === 'login') return;

    const friendlyTitle = MODULE_FRIENDLY_NAMES[view] || view;
    const currentHash = window.location.hash || `#/${view}`;
    const cleanPath = path || `/${view}`;

    const sessionData: SavedSession = {
      view,
      path: cleanPath,
      hash: currentHash,
      title: friendlyTitle,
      timestamp: Date.now(),
      userEmail
    };

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sessionData));
      localStorage.setItem('talos_current_view', view);
      window.dispatchEvent(new CustomEvent('talos_session_updated', { detail: sessionData }));
    } catch (e) {
      console.warn('[SessionRestore] Falha ao persistir sessão:', e);
    }
  },

  /**
   * Obtém a última sessão salva no navegador
   */
  getSavedSession(): SavedSession | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        // Fallback para talos_current_view caso STORAGE_KEY ainda não esteja preenchido
        const legacyView = localStorage.getItem('talos_current_view');
        if (legacyView && legacyView !== 'welcome') {
          return {
            view: legacyView,
            path: `/${legacyView}`,
            hash: `#/${legacyView}`,
            title: MODULE_FRIENDLY_NAMES[legacyView] || legacyView,
            timestamp: Date.now()
          };
        }
        return null;
      }
      const data: SavedSession = JSON.parse(raw);
      if (!data.view || data.view === 'welcome') return null;
      return data;
    } catch {
      return null;
    }
  },

  /**
   * Limpa a sessão anterior salva (ex: quando o usuário expressamente não quer restaurar)
   */
  clearSession(): void {
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem('talos_current_view');
      window.dispatchEvent(new CustomEvent('talos_session_updated', { detail: null }));
    } catch {}
  }
};
