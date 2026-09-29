// src/services/sessionRestoreService.ts
// Gerenciador de detecção e recuperação de dados NÃO SALVOS em formulários

export interface UnsavedFormDraft {
  view: string;
  path: string;
  moduleTitle: string;
  fields: Record<string, string>;
  fieldCount: number;
  timestamp: number;
}

const STORAGE_KEY = 'talos_unsaved_form_draft';
const LEGACY_SESSION_KEY = 'talos_saved_session';

// Limpeza imediata de chaves legadas obsoletas
try {
  localStorage.removeItem(LEGACY_SESSION_KEY);
} catch {}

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
  backup: 'Backup e Restauração do Sistema',
  user_management: 'Usuários e Permissões',
  recycle_bin: 'Lixeira do Sistema',
  notifications: 'Central de Notificações'
};

class DraftRecoveryManager {
  private activeFields: Record<string, string> = {};
  private currentView: string = '';
  private debounceTimer: any = null;

  constructor() {
    this.initWatcher();
  }

  private initWatcher() {
    if (typeof window === 'undefined') return;

    // Escuta digitação em tempo real em campos de formulários
    window.addEventListener('input', (e) => this.handleInput(e as any), true);
    window.addEventListener('change', (e) => this.handleInput(e as any), true);

    // Escuta cliques em botões de salvar/confirmar/cancelar para expurgar rascunhos salvos
    window.addEventListener('click', (e) => this.handleClick(e), true);
    window.addEventListener('submit', () => this.clearUnsavedDraft(), true);
  }

  private handleInput(e: { target: HTMLElement | null }) {
    if (!e || !e.target) return;
    const el = e.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

    // Ignora elementos que não sejam inputs editáveis
    const tag = el.tagName?.toLowerCase();
    if (tag !== 'input' && tag !== 'textarea' && tag !== 'select') return;

    // Ignora inputs de senha, checkbox simples, rádio ou campos de busca/pesquisa/filtro
    const type = (el.getAttribute('type') || '').toLowerCase();
    if (type === 'password' || type === 'hidden' || type === 'file') return;

    const nameOrId = (el.name || el.id || el.getAttribute('placeholder') || '').toLowerCase();
    if (
      nameOrId.includes('search') ||
      nameOrId.includes('busca') ||
      nameOrId.includes('pesquisa') ||
      nameOrId.includes('filtro') ||
      nameOrId.includes('filter')
    ) {
      return;
    }

    const value = el.value?.trim() || '';
    const fieldIdentifier = el.name || el.id || el.getAttribute('placeholder') || `field_${Object.keys(this.activeFields).length}`;

    if (value.length > 0) {
      this.activeFields[fieldIdentifier] = value;
    } else {
      delete this.activeFields[fieldIdentifier];
    }

    // Identifica o módulo ativo atual pela rota hash
    const hash = window.location.hash.replace(/^#\/?/, '').trim();
    const view = hash.split('/')[0] || 'welcome';
    this.currentView = view;

    // Debounce para gravar em localStorage
    clearTimeout(this.debounceTimer);
    this.debounceTimer = setTimeout(() => {
      this.persistDraftIfDirty();
    }, 600);
  }

  private persistDraftIfDirty() {
    const keys = Object.keys(this.activeFields);
    if (keys.length === 0 || !this.currentView || this.currentView === 'welcome') {
      this.clearUnsavedDraft();
      return;
    }

    const draft: UnsavedFormDraft = {
      view: this.currentView,
      path: `/${this.currentView}`,
      moduleTitle: MODULE_FRIENDLY_NAMES[this.currentView] || this.currentView,
      fields: { ...this.activeFields },
      fieldCount: keys.length,
      timestamp: Date.now()
    };

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
    } catch {}
  }

  private handleClick(e: MouseEvent) {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    const btn = target.closest('button');
    if (!btn) return;

    const text = (btn.innerText || btn.textContent || btn.getAttribute('aria-label') || '').toLowerCase().trim();

    // Se o usuário clicou para salvar, cadastrar, confirmar, cancelar ou descartar
    const isSaveAction = 
      text.includes('salvar') || 
      text.includes('cadastrar') || 
      text.includes('confirmar') || 
      text.includes('gravar') || 
      text.includes('adicionar') || 
      text.includes('enviar');

    const isCancelAction = 
      text.includes('cancelar') || 
      text.includes('descartar') || 
      text.includes('fechar') || 
      text.includes('voltar');

    if (isSaveAction || isCancelAction) {
      this.clearUnsavedDraft();
    }
  }

  /**
   * Retorna os dados não salvos se (e somente se) o usuário estava preenchendo algo
   */
  public getUnsavedDraft(): UnsavedFormDraft | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed: UnsavedFormDraft = JSON.parse(raw);
      if (!parsed || !parsed.fields || Object.keys(parsed.fields).length === 0) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  /**
   * Limpa integralmente o rascunho de dados não salvos
   */
  public clearUnsavedDraft(): void {
    this.activeFields = {};
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(LEGACY_SESSION_KEY);
      window.dispatchEvent(new CustomEvent('talos_unsaved_draft_cleared'));
    } catch {}
  }
}

export const sessionRestoreService = new DraftRecoveryManager();
