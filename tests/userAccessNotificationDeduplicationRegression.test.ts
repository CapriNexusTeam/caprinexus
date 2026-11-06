import { test, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { notificationService } from '../src/services/notificationService';

describe('Auditoria Técnica: Eliminação de Notificações Duplicadas (Regra: 1 Ação = 1 Notificação)', () => {

  it('1. UserManagementTab não deve conter addNotification duplicado nos callbacks onSaved, onCreated e onUpdated', () => {
    const tabContent = fs.readFileSync(path.resolve('src/components/admin/tabs/UserManagementTab.tsx'), 'utf-8');
    
    // onSaved não deve conter addNotification('Acessos atualizados com sucesso!')
    assert.doesNotMatch(tabContent, /onSaved=\{updated => \{\s*setSelectedUser\(updated\);\s*addNotification/);
    
    // onCreated não deve conter addNotification redundante
    assert.doesNotMatch(tabContent, /onCreated=\{newUser => \{\s*setActiveSubTab\('solicitacoes'\);\s*addNotification/);

    // onUpdated não deve conter addNotification redundante
    assert.doesNotMatch(tabContent, /onUpdated=\{updated => \{\s*addNotification/);
  });

  it('2. UserAccessModal deve formatar a mensagem conforme o padrão oficial e conter eventId determinístico', () => {
    const modalContent = fs.readFileSync(path.resolve('src/components/admin/components/UserAccessModal.tsx'), 'utf-8');
    
    // Mensagem padronizada oficial
    assert.match(modalContent, /Acessos de \$\{user\.username \|\| user\.name \|\| 'usuário'\} atualizados com sucesso\./);
    
    // Deve incluir eventId determinístico baseado no userId
    assert.match(modalContent, /`user-access-update:\$\{user\.id\}`/);
    
    // Deve conter proteção por ref contra duplo clique síncrono
    assert.match(modalContent, /isSavingRef\.current/);

    // Deve conter verificação hasChanges para evitar mutation sem alteração
    assert.match(modalContent, /if \(!hasChanges\)/);
    assert.match(modalContent, /Nenhuma alteração foi realizada nos acessos\./);
  });

  it('3. UserCreateModal e UserEditDataModal devem conter proteção contra duplo clique e mensagens padronizadas', () => {
    const createModalContent = fs.readFileSync(path.resolve('src/components/admin/components/UserCreateModal.tsx'), 'utf-8');
    assert.match(createModalContent, /isSavingRef\.current/);
    assert.match(createModalContent, /Usuário \$\{cleanLogin\} criado com sucesso\./);
    assert.match(createModalContent, /`user-create:\$\{cleanLogin\}`/);

    const editModalContent = fs.readFileSync(path.resolve('src/components/admin/components/UserEditDataModal.tsx'), 'utf-8');
    assert.match(editModalContent, /isSavingRef\.current/);
    assert.match(editModalContent, /Dados de \$\{cleanLogin\} atualizados com sucesso\./);
    assert.match(editModalContent, /`user-edit:\$\{user\.id\}`/);
  });

  it('4. NotificationService deve deduplicar eventos com o mesmo eventId dentro da janela de tolerância', () => {
    const eventId = `test-dedup-${Date.now()}`;
    const id1 = notificationService.emit('success', { message: 'Acessos atualizados.', eventId });
    const id2 = notificationService.emit('success', { message: 'Acessos atualizados segunda vez.', eventId });

    assert.ok(id1 !== null, 'Primeira notificação com eventId deve ser emitida');
    assert.equal(id2, null, 'Segunda notificação com o mesmo eventId deve ser bloqueada na fonte');
  });

  it('5. NotificationService deve deduplicar mensagens idênticas mesmo com pontuações diferentes (ex: ! vs .)', () => {
    const uniqueToken = `token_${Date.now()}`;
    const id1 = notificationService.emit('success', `Operação realizada com sucesso para ${uniqueToken}!`);
    const id2 = notificationService.emit('success', `Operação realizada com sucesso para ${uniqueToken}.`);

    assert.ok(id1 !== null, 'Primeira emissão deve passar');
    assert.equal(id2, null, 'Segunda emissão com mensagem semanticamente idêntica deve ser suprimida');
  });

  it('6. NotificationContext deve conter filtro ativo no setNotifications impedindo toasts simultâneos idênticos', () => {
    const contextContent = fs.readFileSync(path.resolve('src/context/NotificationContext.tsx'), 'utf-8');
    assert.match(contextContent, /isDuplicateVisible/);
    assert.match(contextContent, /n\.eventId && newNotif\.eventId/);
  });
});

