import { test, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { hasPermission, SYSTEM_MODULES, ROLE_DEFAULT_PERMISSIONS } from '../src/rbac';
import { NAVIGATION_CONFIG } from '../src/constants/navigationConfig';

describe('Validação Técnica da Refatoração: NC Melhorias, Módulos Obsoletos, Telhados e Goteiras e Acessos de Usuário', () => {

  it('1. hasPermission deve respeitar rigorosamente custom allowedModules ignorando padrões de role', () => {
    // Usuário requester com apenas 'nc_ac2' liberado não deve ter 'nuvem_ideias' mesmo que o padrão da role requester o contenha
    const userWithOnlyNcAc2 = {
      role: 'requester',
      allowedModules: ['nc_ac2']
    };

    assert.equal(hasPermission(userWithOnlyNcAc2 as any, 'nc_ac2'), true);
    assert.equal(hasPermission(userWithOnlyNcAc2 as any, 'nuvem_ideias'), false);
    assert.equal(hasPermission(userWithOnlyNcAc2 as any, 'absenteismo'), false);

    // Usuário sem allowedModules definidos deve cair nos padrões da role
    const userDefaultRequester = {
      role: 'requester'
    };
    assert.equal(hasPermission(userDefaultRequester as any, 'nuvem_ideias'), true);
  });

  it('2. Módulos obsoletos nc_ac e plano_acao não devem existir em SYSTEM_MODULES', () => {
    assert.equal(SYSTEM_MODULES.some(m => m.id === 'nc_ac'), false, 'nc_ac não deve constar em SYSTEM_MODULES');
    assert.equal(SYSTEM_MODULES.some(m => m.id === 'plano_acao'), false, 'plano_acao não deve constar em SYSTEM_MODULES');
    assert.equal(SYSTEM_MODULES.some(m => m.id === 'nc_ac2'), true, 'nc_ac2 deve ser o módulo oficial');
  });

  it('3. Módulos obsoletos não devem constar nos defaults de roles em rbac.ts', () => {
    for (const [role, perms] of Object.entries(ROLE_DEFAULT_PERMISSIONS)) {
      assert.equal(perms.includes('nc_ac' as any), false, `Role ${role} não deve ter nc_ac nos defaults`);
      assert.equal(perms.includes('plano_acao' as any), false, `Role ${role} não deve ter plano_acao nos defaults`);
    }
  });

  it('4. NAVIGATION_CONFIG deve conter aliases em nc_ac2 para nc_ac, plano_acao e 5w2h', () => {
    const ncAc2Item = NAVIGATION_CONFIG.find(item => item.id === 'nc_ac2');
    assert.ok(ncAc2Item, 'nc_ac2 deve estar em NAVIGATION_CONFIG');
    assert.ok(ncAc2Item.aliases, 'nc_ac2 deve ter aliases');
    assert.ok(ncAc2Item.aliases.includes('nc_ac'), 'alias nc_ac deve apontar para nc_ac2');
    assert.ok(ncAc2Item.aliases.includes('plano_acao'), 'alias plano_acao deve apontar para nc_ac2');
    assert.ok(ncAc2Item.aliases.includes('5w2h'), 'alias 5w2h deve apontar para nc_ac2');

    const obsoleteNcAc = NAVIGATION_CONFIG.find(item => item.id === 'nc_ac');
    const obsoletePlano = NAVIGATION_CONFIG.find(item => item.id === 'plano_acao');
    assert.equal(obsoleteNcAc, undefined, 'nc_ac não deve existir como item primário');
    assert.equal(obsoletePlano, undefined, 'plano_acao não deve existir como item primário');
  });

  it('5. App.tsx deve redirecionar /nc_ac, /plano_acao e /5w2h para /nc_ac2 sem imports obsoletos', () => {
    const appCode = fs.readFileSync(path.resolve('src/App.tsx'), 'utf-8');
    assert.doesNotMatch(appCode, /import\('\.\/components\/NcAcView'\)/);
    assert.doesNotMatch(appCode, /import\('\.\/components\/planoAcao\/PlanoAcaoModuleView'\)/);
    assert.match(appCode, /<Route path="\/nc_ac" element=\{<Navigate to="\/nc_ac2" replace \/>\} \/>/);
    assert.match(appCode, /<Route path="\/plano_acao" element=\{<Navigate to="\/nc_ac2" replace \/>\} \/>/);
    assert.match(appCode, /<Route path="\/5w2h" element=\{<Navigate to="\/nc_ac2" replace \/>\} \/>/);
  });

  it('6. Arquivos e diretórios obsoletos foram removidos do disco', () => {
    assert.equal(fs.existsSync(path.resolve('src/components/NcAcView.tsx')), false);
    assert.equal(fs.existsSync(path.resolve('src/components/nc_ac')), false);
    assert.equal(fs.existsSync(path.resolve('src/components/planoAcao')), false);
  });

  it('7. Controle de Goteiras possui suporte a fechamento em massa com validação de status', () => {
    const modalPath = path.resolve('src/components/controleGoteiras/components/GoteirasFechamentoEmMassaModal.tsx');
    assert.equal(fs.existsSync(modalPath), true, 'Modal de fechamento em massa deve existir');
    const modalContent = fs.readFileSync(modalPath, 'utf-8');
    assert.match(modalContent, /CONCLUÍDO/);
    assert.match(modalContent, /dataConclusao/);
    assert.match(modalContent, /tecnicos/);
    assert.match(modalContent, /observacoes/);

    const moduleViewPath = path.resolve('src/components/controleGoteiras/ControleGoteirasModuleView.tsx');
    const moduleContent = fs.readFileSync(moduleViewPath, 'utf-8');
    assert.match(moduleContent, /handleBatchCloseLeaks/);
    assert.match(moduleContent, /db\.batch\(\)/);
    assert.match(moduleContent, /controle_goteiras_logs/);
  });

  it('8. firestore.rules declara explicitamente as coleções do controle de goteiras e reuniões', () => {
    const rulesContent = fs.readFileSync(path.resolve('firestore.rules'), 'utf-8');
    assert.match(rulesContent, /match \/controle_goteiras\/\{docId\}/);
    assert.match(rulesContent, /match \/controle_goteiras_logs\/\{docId\}/);
    assert.match(rulesContent, /match \/nc_ac2_reunioes\/\{docId\}/);
    assert.match(rulesContent, /allowedModules/);
  });

  it('9. NcAc2ListaMestreTab possui tratamento explícito para syncState e fallback de erro', () => {
    const listaTabPath = path.resolve('src/components/nc_ac2/tabs/NcAc2ListaMestreTab.tsx');
    const listaContent = fs.readFileSync(listaTabPath, 'utf-8');
    assert.match(listaContent, /syncState/);
    assert.match(listaContent, /syncErrorMessage/);
    assert.match(listaContent, /onRetrySync/);
    assert.match(listaContent, /Carregando ocorrências de NC e Melhorias/);
    assert.match(listaContent, /Não foi possível carregar os registros de NC Melhorias/);
  });
});
