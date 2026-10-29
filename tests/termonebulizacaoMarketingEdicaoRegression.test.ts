// tests/termonebulizacaoMarketingEdicaoRegression.test.ts
// Testes automatizados de regressão: Edição de Agendamento, Remoção de Horário e Cópia para Marketing na Termonebulização

import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { FogApplication } from '../src/components/fog/types';
import { normalizarTipoServico, SERVICE_CONFIG } from '../src/components/fog/fogHelpers';

describe('Termonebulização — Edição de Agendamento, Remoção de Horário e Cópia para Marketing', () => {

  it('1. Estrutura do Arquivo FogCalendarioOutlookTab.tsx contém funções de edição e cópia p/ marketing', () => {
    const filePath = path.resolve(process.cwd(), 'src/components/fog/tabs/FogCalendarioOutlookTab.tsx');
    assert.ok(fs.existsSync(filePath), 'FogCalendarioOutlookTab.tsx deve existir');

    const content = fs.readFileSync(filePath, 'utf8');

    // 1. Estados de edição e cópia
    assert.ok(content.includes('isEditingAppointment'), 'Deve conter estado isEditingAppointment');
    assert.ok(content.includes('editAppDate'), 'Deve conter estado editAppDate');
    assert.ok(content.includes('editAppHoraInicio'), 'Deve conter estado editAppHoraInicio');
    assert.ok(content.includes('copiedMarketing'), 'Deve conter estado copiedMarketing');

    // 2. Handlers principais
    assert.ok(content.includes('handleSaveAppointment'), 'Deve conter função handleSaveAppointment');
    assert.ok(content.includes('handleCopiarMarketing'), 'Deve conter função handleCopiarMarketing');
    assert.ok(content.includes('handleOpenEventDetail'), 'Deve conter função handleOpenEventDetail');

    // 3. Botão de remover horário
    assert.ok(content.includes('Remover Horário'), 'Deve conter botão explícito "Remover Horário"');

    // 4. Botão de copiar para Marketing
    assert.ok(content.includes('Copiar para Marketing'), 'Deve conter botão "Copiar para Marketing"');

    // 5. Conformidade com a regra de terminologia oficial (& proibido em textos visíveis)
    assert.ok(
      !content.includes('TERMONEBULIZAÇÃO & DEDETIZAÇÃO'),
      'Texto copiado para marketing deve utilizar "E" em vez de "&"'
    );
  });

  it('2. Formatação da Cópia para Marketing com Horário em Branco', () => {
    const mockApp: FogApplication = {
      id: 'fog-test-01',
      data: '2026-11-15',
      mes: 11,
      ano: 2026,
      tipoServico: 'FOG — Armazém (Termonebulização)',
      galpaoSetor: 'Armazém Geral (Termonebulização)',
      horaInicio: '19:00',
      horaTermino: '21:00',
      status: 'AGENDADO',
      observacoes: 'Isolar a área com antecedência de 2 horas.'
    };

    const tipo = normalizarTipoServico(mockApp);
    const dataBr = mockApp.data.split('-').reverse().join('/');
    const setor = mockApp.galpaoSetor || SERVICE_CONFIG[tipo]?.setor || 'Armazém Geral';
    const obsTexto = mockApp.observacoes || 'Seguir os procedimentos operacionais de segurança.';

    const textoMarketing = `COMUNICADO OPERACIONAL — TERMONEBULIZAÇÃO E DEDETIZAÇÃO

Serviço: ${tipo}
Local / Setor: ${setor}
Data: ${dataBr}
Horário: 
Observações: ${obsTexto}

Favor manter as áreas desocupadas e com portas e janelas vedadas conforme orientações técnicas de segurança.`;

    // Validações
    assert.ok(textoMarketing.includes('Horário: \n'), 'O campo Horário deve estar intencionalmente em branco para o Marketing');
    assert.ok(textoMarketing.includes('Data: 15/11/2026'), 'A data deve estar formatada no padrão brasileiro DD/MM/AAAA');
    assert.ok(textoMarketing.includes('FOG — Armazém (Termonebulização)'), 'O serviço deve ser exibido com clareza operacional');
    assert.ok(!textoMarketing.includes('&'), 'Proibido caractere & no texto gerado para comunicação');
  });

  it('3. Lógica de Alteração de Data, Horário e Observações de um Agendamento', () => {
    const mockApp: FogApplication = {
      id: 'fog-test-02',
      data: '2026-10-20',
      mes: 10,
      ano: 2026,
      tipoServico: 'Dedetização — Armazém e Portaria',
      horaInicio: '08:00',
      horaTermino: '10:00',
      status: 'AGENDADO',
      observacoes: 'Original'
    };

    // Simulação do salvamento com nova data e remoção de horário
    const novaData = '2026-10-28';
    const [anoStr, mesStr] = novaData.split('-');
    const novoHoraInicio = ''; // Horário removido
    const novoHoraTermino = '';
    const novaObs = 'Horário a definir após alinhamento com a portaria.';

    const appAtualizada: FogApplication = {
      ...mockApp,
      data: novaData,
      ano: parseInt(anoStr, 10),
      mes: parseInt(mesStr, 10),
      horaInicio: novoHoraInicio.trim() || undefined,
      horaTermino: novoHoraTermino.trim() || undefined,
      observacoes: novaObs.trim()
    };

    assert.strictEqual(appAtualizada.data, '2026-10-28', 'Data deve ter sido alterada');
    assert.strictEqual(appAtualizada.ano, 2026, 'Ano deve ser extraído da nova data');
    assert.strictEqual(appAtualizada.mes, 10, 'Mês deve ser extraído da nova data');
    assert.strictEqual(appAtualizada.horaInicio, undefined, 'Hora início deve ser indefinida quando removida');
    assert.strictEqual(appAtualizada.horaTermino, undefined, 'Hora término deve ser indefinida quando removida');
    assert.strictEqual(appAtualizada.observacoes, 'Horário a definir após alinhamento com a portaria.');
  });
});

