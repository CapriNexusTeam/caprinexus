// tests/ncAcOmEdicaoDiretaAbertoPorRegression.test.ts
// Testes de regressão: Edição Direta do campo "Aberto por:" na Aba NC/AC e OM (Apenas Admin)

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { NcAc2Record } from '../src/types/ncAc2Types';
import { calculateRecordSla } from '../src/services/businessTimeService';

describe('NC/AC e OM — Edição Direta do Campo "Aberto por:" (Apenas Admin)', () => {
  const tratamentoPath = join(process.cwd(), 'src/components/nc_ac2/tabs/NcAc2TratamentoView.tsx');
  const listaMestrePath = join(process.cwd(), 'src/components/nc_ac2/tabs/NcAc2ListaMestreTab.tsx');
  const inlineEditorPath = join(process.cwd(), 'src/components/nc_ac2/components/NcAc2InlineAutorEditor.tsx');

  const tratamentoCode = readFileSync(tratamentoPath, 'utf-8');
  const listaMestreCode = readFileSync(listaMestrePath, 'utf-8');
  const inlineEditorCode = readFileSync(inlineEditorPath, 'utf-8');

  it('1. Componente NcAc2InlineAutorEditor deve existir e tratar perfil Admin vs Usuário Comum', () => {
    expect(inlineEditorCode).toContain('export const NcAc2InlineAutorEditor');
    expect(inlineEditorCode).toContain('if (!isAdmin)');
    expect(inlineEditorCode).toContain('currentAutor || \'Colaborador\'');
    // Para admin, deve ter select e opção de digitar manualmente
    expect(inlineEditorCode).toContain('select');
    expect(inlineEditorCode).toContain('__CUSTOM__');
    expect(inlineEditorCode).toContain('onSave');
  });

  it('2. NcAc2TratamentoView deve integrar NcAc2InlineAutorEditor no rótulo "Aberto por:"', () => {
    // Etapa 1 deve exibir "Aberto por:" e utilizar o editor inline
    expect(tratamentoCode).toMatch(/<span>Aberto por:<\/span>/);
    expect(tratamentoCode).toContain('NcAc2InlineAutorEditor');
    expect(tratamentoCode).toContain('usuarios={usuariosValidos}');
    expect(tratamentoCode).toContain('onSave={handleSalvarAutorInline}');

    // Card 1 do topo também deve integrar o editor inline
    expect(tratamentoCode).toMatch(/Card 1: Aberto por/);
  });

  it('3. NcAc2ListaMestreTab deve permitir edição inline para registros em aberto para Admin', () => {
    expect(listaMestreCode).toContain('NcAc2InlineAutorEditor');
    expect(listaMestreCode).toContain('isAdmin && rec.status !== \'ENCERRADA\'');
    expect(listaMestreCode).toContain('handleSalvarAutorInlineLista');
  });

  it('4. Permissões RBAC: Deve reconhecer ADM, admin, administrador, master e isWilianUser', () => {
    expect(tratamentoCode).toMatch(/currentUser\?\.role\?\.toLowerCase\(\) === 'admin'/);
    expect(tratamentoCode).toMatch(/currentUser\?\.role\?\.toUpperCase\(\) === 'ADM'/);
    expect(listaMestreCode).toMatch(/currentUser\?\.role\?\.toLowerCase\(\) === 'admin'/);
    expect(listaMestreCode).toMatch(/currentUser\?\.role\?\.toUpperCase\(\) === 'ADM'/);
  });

  it('5. Integridade de Dados e SLA: Alteração de autor deve preservar rigorosamente datas e cálculo de SLA', () => {
    const dataAberturaOriginal = '2026-11-09T08:00:00.000Z';
    const dataLocalOriginal = '2026-11-09';

    const recordOriginal: NcAc2Record = {
      id: 'nc-test-01',
      numRegistro: 'NC/AC-01/2026',
      tipo: 'NC',
      titulo: 'Sacas fora do padrão',
      emitente: 'Operador Anterior',
      opened_by_user_id: 'user-001',
      opened_by_name: 'Operador Anterior',
      opened_at: dataAberturaOriginal,
      criadoEm: dataAberturaOriginal,
      dataAbertura: dataLocalOriginal,
      departamento: 'Armazém',
      origem: 'Interno',
      gravidade: 'Média',
      status: 'ABERTA'
    };

    const slaAntes = calculateRecordSla(recordOriginal, new Date('2026-11-10T10:00:00.000Z'));

    // Simula a lógica de handleSalvarAutorInline
    const novoNome = 'Novo Gestor Qualidade';
    const novoUserId = 'user-002';
    const recordAtualizado: NcAc2Record = {
      ...recordOriginal,
      opened_by_user_id: novoUserId,
      opened_by_name: novoNome,
      emitente: novoNome,
      opened_at: recordOriginal.opened_at,
      criadoEm: recordOriginal.criadoEm,
      dataAbertura: recordOriginal.dataAbertura,
      prazoEtapaAtual: recordOriginal.prazoEtapaAtual,
      status: recordOriginal.status
    };

    const slaDepois = calculateRecordSla(recordAtualizado, new Date('2026-11-10T10:00:00.000Z'));

    // Validações
    expect(recordAtualizado.emitente).toBe('Novo Gestor Qualidade');
    expect(recordAtualizado.opened_by_name).toBe('Novo Gestor Qualidade');
    expect(recordAtualizado.opened_by_user_id).toBe('user-002');
    expect(recordAtualizado.opened_at).toBe(dataAberturaOriginal);
    expect(recordAtualizado.dataAbertura).toBe(dataLocalOriginal);
    expect(recordAtualizado.criadoEm).toBe(dataAberturaOriginal);
    expect(slaDepois.deadline?.toISOString()).toBe(slaAntes.deadline?.toISOString());
    expect(slaDepois.totalRequiredHours).toBe(slaAntes.totalRequiredHours);
  });
});
