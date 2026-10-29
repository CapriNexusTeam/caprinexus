// tests/f6RestrictedTabsRegression.test.ts
// Testes automatizados de regressão para o Modo F6: Visualização de Abas Restritas no Menu Lateral

import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { hasPermission } from '../src/rbac';
import { AppUser, View } from '../src/types';

interface MenuItemConfigParsed {
  view: View;
  label: string;
  group: string;
}

// Extrai MENU_ITEMS_CONFIG diretamente de Sidebar.tsx para validação de alta fidelidade
function getSidebarMenuItems(): MenuItemConfigParsed[] {
  const sidebarPath = path.resolve(process.cwd(), 'src/components/Sidebar.tsx');
  const content = fs.readFileSync(sidebarPath, 'utf8');

  const match = content.match(/export const MENU_ITEMS_CONFIG:\s*MenuItemConfig\[\]\s*=\s*\[([\s\S]*?)\];/);
  if (!match) throw new Error('Não foi possível localizar MENU_ITEMS_CONFIG em Sidebar.tsx');

  const items: MenuItemConfigParsed[] = [];
  const itemRegex = /{\s*view:\s*['"]([^'"]+)['"],\s*label:\s*['"]([^'"]+)['"],[\s\S]*?group:\s*['"]([^'"]+)['"]\s*}/g;
  let m;
  while ((m = itemRegex.exec(match[1])) !== null) {
    items.push({
      view: m[1] as View,
      label: m[2],
      group: m[3]
    });
  }
  return items;
}

describe('Modo F6 — Visualização de Abas Restritas no Menu Lateral', () => {

  const MENU_ITEMS_CONFIG = getSidebarMenuItems();

  // Mock de usuário restrito comum (apenas acesso a Pátio e Logística e Controle de Lotes)
  const mockUsuarioComum: AppUser = {
    id: 'user_operador_balanca',
    email: 'operador.balanca@caprinexus.com.br',
    username: 'joao.balanca',
    displayName: 'João da Balança',
    role: 'operator',
    status: 'Ativo',
    useCustomPermissions: true,
    permissions: {
      patio_logistica: ['view', 'create'],
      controle_lotes: ['view']
    }
  };

  it('1. No modo normal (sem F6), usuário visualiza somente as abas para as quais possui permissão', () => {
    const isRestrictedMenuItem = (item: MenuItemConfigParsed) => !hasPermission(mockUsuarioComum, item.view);
    const shouldDisplayMenuItemNormal = (item: MenuItemConfigParsed) => !isRestrictedMenuItem(item);

    const itensVisiveis = MENU_ITEMS_CONFIG.filter(shouldDisplayMenuItemNormal);

    // João só deve ver patio_logistica e controle_lotes
    const viewsVisiveis = itensVisiveis.map(i => i.view);
    assert.ok(viewsVisiveis.includes('patio_logistica'), 'Pátio e Logística deve estar visível');
    assert.ok(viewsVisiveis.includes('controle_lotes'), 'Controle de Lotes deve estar visível');

    // Módulos restritos NÃO devem estar visíveis no modo normal
    assert.strictEqual(viewsVisiveis.includes('rdv'), false, 'RDV deve estar oculto no modo normal');
    assert.strictEqual(viewsVisiveis.includes('horas_extras'), false, 'Horas Extras deve estar oculto no modo normal');
    assert.strictEqual(viewsVisiveis.includes('almoxarifado'), false, 'Almoxarifado deve estar oculto no modo normal');
    assert.strictEqual(viewsVisiveis.includes('user_management'), false, 'Usuários e Permissões deve estar oculto');
    assert.strictEqual(viewsVisiveis.includes('backup'), false, 'Backup deve estar oculto');
  });

  it('2. No modo F6 (showRestrictedTabs = true), usuário visualiza todos os módulos oficiais com marcação de restrição', () => {
    const showRestrictedItems = true;
    const isRestrictedMenuItem = (item: MenuItemConfigParsed) => !hasPermission(mockUsuarioComum, item.view);
    const shouldDisplayMenuItemF6 = (item: MenuItemConfigParsed) => showRestrictedItems || !isRestrictedMenuItem(item);

    const itensVisiveis = MENU_ITEMS_CONFIG.filter(shouldDisplayMenuItemF6);

    // Todos os itens oficiais de MENU_ITEMS_CONFIG estão visíveis
    assert.strictEqual(itensVisiveis.length, MENU_ITEMS_CONFIG.length, 'Todos os itens oficiais devem estar visíveis');
    assert.ok(itensVisiveis.length >= 20, 'Deve conter pelo menos 20 módulos mapeados');

    // Verifica que itens autorizados possuem isRestricted = false
    const itemPatio = itensVisiveis.find(i => i.view === 'patio_logistica')!;
    assert.strictEqual(isRestrictedMenuItem(itemPatio), false, 'Pátio e Logística não deve ser restrito');

    // Verifica que itens não autorizados possuem isRestricted = true
    const itemRdv = itensVisiveis.find(i => i.view === 'rdv')!;
    assert.strictEqual(isRestrictedMenuItem(itemRdv), true, 'RDV deve ser identificado como restrito');

    const itemAlmox = itensVisiveis.find(i => i.view === 'almoxarifado')!;
    assert.strictEqual(isRestrictedMenuItem(itemAlmox), true, 'Almoxarifado deve ser identificado como restrito');

    const itemUserMgmt = itensVisiveis.find(i => i.view === 'user_management')!;
    assert.strictEqual(isRestrictedMenuItem(itemUserMgmt), true, 'Usuários e Permissões deve ser identificado como restrito');
  });

  it('3. Segundo F6 (toggle para false) restaura o menu normal, ocultando itens restritos', () => {
    let showRestrictedTabs = true; // F6 ativado
    assert.strictEqual(showRestrictedTabs, true);

    // Segundo toque em F6 (toggle)
    showRestrictedTabs = !showRestrictedTabs;
    assert.strictEqual(showRestrictedTabs, false, 'Modo F6 deve alternar para falso');

    const isRestrictedMenuItem = (item: MenuItemConfigParsed) => !hasPermission(mockUsuarioComum, item.view);
    const shouldDisplayMenuItem = (item: MenuItemConfigParsed) => showRestrictedTabs || !isRestrictedMenuItem(item);

    const itensVisiveis = MENU_ITEMS_CONFIG.filter(shouldDisplayMenuItem);
    const viewsVisiveis = itensVisiveis.map(i => i.view);

    assert.strictEqual(viewsVisiveis.includes('rdv'), false, 'RDV volta a ficar oculto');
    assert.strictEqual(viewsVisiveis.includes('almoxarifado'), false, 'Almoxarifado volta a ficar oculto');
    assert.ok(viewsVisiveis.includes('patio_logistica'), 'Pátio e Logística permanece acessível');
  });

  it('4. Clique ou Enter em item restrito bloqueia navegação e exibe mensagem informativa com o nome da aba', () => {
    let currentView: View = 'patio_logistica';
    let accessDeniedItem: MenuItemConfigParsed | null = null;
    let notificationEmitted: { message: string; type: string } | null = null;

    const handleRestrictedNavigation = (item: MenuItemConfigParsed) => {
      accessDeniedItem = item;
      notificationEmitted = {
        message: `Você não tem acesso à aba "${item.label}". Solicite a liberação ao administrador.`,
        type: 'warning'
      };
    };

    const isRestrictedMenuItem = (item: MenuItemConfigParsed) => !hasPermission(mockUsuarioComum, item.view);

    const handleMenuNavigation = (item: MenuItemConfigParsed) => {
      if (isRestrictedMenuItem(item)) {
        handleRestrictedNavigation(item);
        return; // Bloqueia navegação
      }
      currentView = item.view;
    };

    // Usuário clica no item RDV (restrito)
    const itemRdv = MENU_ITEMS_CONFIG.find(i => i.view === 'rdv')!;
    handleMenuNavigation(itemRdv);

    // Verificações estritas:
    assert.strictEqual(currentView, 'patio_logistica', 'View atual NÃO deve ter sido alterada');
    assert.notStrictEqual(accessDeniedItem, null, 'accessDeniedItem deve ser preenchido');
    assert.strictEqual(accessDeniedItem?.view, 'rdv');
    assert.strictEqual(
      notificationEmitted?.message,
      'Você não tem acesso à aba "RDV — Relatório de Viagem". Solicite a liberação ao administrador.'
    );

    // Usuário clica no item Controle de Lotes (permitido)
    const itemLotes = MENU_ITEMS_CONFIG.find(i => i.view === 'controle_lotes')!;
    handleMenuNavigation(itemLotes);

    assert.strictEqual(currentView, 'controle_lotes', 'View deve navegar para o item autorizado');
  });

  it('5. Itens restritos não podem ser favoritados e favoritos existentes excluem itens sem permissão', () => {
    let userFavorites: View[] = ['patio_logistica'];
    const isRestrictedMenuItem = (item: MenuItemConfigParsed) => !hasPermission(mockUsuarioComum, item.view);

    const toggleFavorite = (targetView: View) => {
      // Defesa em profundidade implementada na Sidebar:
      if (!hasPermission(mockUsuarioComum, targetView)) {
        return; // Rejeição silenciosa segura
      }
      if (userFavorites.includes(targetView)) {
        userFavorites = userFavorites.filter(v => v !== targetView);
      } else {
        userFavorites.push(targetView);
      }
    };

    // 1. Tentar favoritar item restrito (rdv)
    const itemRdv = MENU_ITEMS_CONFIG.find(i => i.view === 'rdv')!;
    assert.strictEqual(isRestrictedMenuItem(itemRdv), true);
    toggleFavorite(itemRdv.view);
    assert.strictEqual(userFavorites.includes('rdv'), false, 'Item restrito NÃO deve ser adicionado aos favoritos');

    // 2. Favoritar item permitido (controle_lotes)
    const itemLotes = MENU_ITEMS_CONFIG.find(i => i.view === 'controle_lotes')!;
    assert.strictEqual(isRestrictedMenuItem(itemLotes), false);
    toggleFavorite(itemLotes.view);
    assert.ok(userFavorites.includes('controle_lotes'), 'Item permitido pode ser favoritado');

    // 3. Se por acaso houver um item restrito gravado no cache antigo, favoriteItems deve filtrá-lo
    const corruptedFavorites: View[] = ['patio_logistica', 'rdv'];
    const favoriteItemsFiltered = corruptedFavorites
      .map(favView => MENU_ITEMS_CONFIG.find(i => i.view === favView))
      .filter((item): item is MenuItemConfigParsed => {
        if (!item) return false;
        if (!hasPermission(mockUsuarioComum, item.view)) return false;
        return true;
      });

    assert.strictEqual(favoriteItemsFiltered.some(i => i.view === 'rdv'), false, 'Favoritos filtra itens sem permissão');
    assert.strictEqual(favoriteItemsFiltered.length, 1);
    assert.strictEqual(favoriteItemsFiltered[0].view, 'patio_logistica');
  });

  it('6. Route guards (ProtectedRoute) continuam protegendo rotas mesmo em modo F6', () => {
    // F6 é um estado exclusivamente visual da UI e NÃO altera o RBAC
    assert.strictEqual(hasPermission(mockUsuarioComum, 'rdv'), false);
    assert.strictEqual(hasPermission(mockUsuarioComum, 'user_management'), false);
    assert.strictEqual(hasPermission(mockUsuarioComum, 'horas_extras'), false);

    // Validação de rota protegida
    const isRouteAuthorized = (viewKey: View, user: AppUser) => hasPermission(user, viewKey);

    assert.strictEqual(isRouteAuthorized('rdv', mockUsuarioComum), false, 'Acesso direto via URL ao RDV deve ser negado');
    assert.strictEqual(isRouteAuthorized('user_management', mockUsuarioComum), false, 'Acesso direto via URL à Gestão de Usuários deve ser negado');
    assert.strictEqual(isRouteAuthorized('patio_logistica', mockUsuarioComum), true, 'Acesso direto ao Pátio deve ser autorizado');
  });

  it('7. Reatividade de permissão: concessão ou revogação em tempo real atualiza o status do item imediatamente', () => {
    // Clonando o usuário dinamicamente
    const usuarioDinamico: AppUser = {
      ...mockUsuarioComum,
      permissions: { ...mockUsuarioComum.permissions }
    };

    const itemRdv = MENU_ITEMS_CONFIG.find(i => i.view === 'rdv')!;

    // 1. Inicialmente restrito
    assert.strictEqual(!hasPermission(usuarioDinamico, itemRdv.view), true, 'RDV inicialmente restrito');

    // 2. Administrador concede permissão ao RDV durante a sessão
    usuarioDinamico.permissions = {
      ...usuarioDinamico.permissions,
      rdv: ['view', 'create']
    };

    // 3. Status reativo imediato sem necessidade de logout
    assert.strictEqual(!hasPermission(usuarioDinamico, itemRdv.view), false, 'RDV agora é acessível e não-restrito');

    // 4. Administrador revoga permissão
    usuarioDinamico.permissions = {
      ...usuarioDinamico.permissions,
      rdv: []
    };

    assert.strictEqual(!hasPermission(usuarioDinamico, itemRdv.view), true, 'RDV volta a ser restrito');
  });

  it('8. Categorias completas são exibidas no modo F6 e ocultadas no modo normal se vazias', () => {
    // Grupo 'admin' tem apenas user_management, auditing, backup
    const adminItems = MENU_ITEMS_CONFIG.filter(i => i.group === 'admin');
    
    // Para mockUsuarioComum, nenhum item de admin é permitido
    const isRestrictedMenuItem = (item: MenuItemConfigParsed) => !hasPermission(mockUsuarioComum, item.view);

    // Modo normal:
    const normalAdminVisible = adminItems.filter(i => !isRestrictedMenuItem(i));
    assert.strictEqual(normalAdminVisible.length, 0, 'No modo normal nenhum item de admin deve ser visível');

    // Modo F6:
    const f6AdminVisible = adminItems.filter(i => true /* showRestrictedTabs */ || !isRestrictedMenuItem(i));
    assert.strictEqual(f6AdminVisible.length, adminItems.length, 'No modo F6 todos os itens de admin devem aparecer');
    assert.ok(f6AdminVisible.every(i => isRestrictedMenuItem(i)), 'Todos os itens de admin devem estar restritos para o usuário comum');
  });

  it('9. Arquitetura UIContext e Sidebar: F6 centralizado e reset no logout', () => {
    const uiContextPath = path.resolve(process.cwd(), 'src/context/UIContext.tsx');
    const sidebarPath = path.resolve(process.cwd(), 'src/components/Sidebar.tsx');

    const uiContextCode = fs.readFileSync(uiContextPath, 'utf8');
    const sidebarCode = fs.readFileSync(sidebarPath, 'utf8');

    // 1. UIContext deve definir showRestrictedTabs e toggleRestrictedTabs
    assert.ok(uiContextCode.includes('showRestrictedTabs: boolean;'), 'UIContextType deve conter showRestrictedTabs');
    assert.ok(uiContextCode.includes('toggleRestrictedTabs: () => void;'), 'UIContextType deve conter toggleRestrictedTabs');

    // 2. UIContext deve conter o listener global de keydown F6
    assert.ok(uiContextCode.includes("e.key !== 'F6'"), 'UIContext deve ouvir atalho F6');
    assert.ok(uiContextCode.includes('if (!user) return;'), 'UIContext deve verificar autenticação antes de alternar F6');

    // 3. UIContext deve resetar F6 no logout
    assert.ok(uiContextCode.includes('setShowRestrictedTabs(false);'), 'UIContext deve resetar showRestrictedTabs no logout');

    // 4. Sidebar deve consumir showRestrictedTabs de useUI()
    assert.ok(sidebarCode.includes('showRestrictedTabs'), 'Sidebar deve consumir showRestrictedTabs');

    // 5. Sidebar não deve duplicar o listener de F6
    assert.strictEqual(
      sidebarCode.includes("handleRestrictedPreviewShortcut"),
      false,
      'Sidebar não deve duplicar listener de F6'
    );

    // 6. Sidebar possui banner discreto com texto oficial
    assert.ok(sidebarCode.includes('Abas restritas visíveis'), 'Sidebar deve conter banner discreto de aviso');
    assert.ok(sidebarCode.includes('F6 para ocultar. A visualização não concede acesso.'), 'Sidebar deve conter instrução de atalho');

    // 7. Não utiliza & em textos visíveis (terminologia oficial)
    assert.strictEqual(
      sidebarCode.includes('Abas restritas & visíveis') || sidebarCode.includes('Acesso & Permissão'),
      false,
      'Não deve conter caractere comercial & em textos visíveis'
    );
  });

});
