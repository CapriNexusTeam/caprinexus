import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { FogApplication } from '../src/components/fog/types';
import { MESES_NOMES, normalizarTipoServico } from '../src/components/fog/fogHelpers';

// Teste de regressão para a funcionalidade do Relatório Anual Consolidado de Termonebulização e Dedetização
test('Relatório Anual: Agrupamento mês a mês (1 a 12) e separação de status', () => {
  const mockApplications: FogApplication[] = [
    {
      id: 'app-1',
      ano: 2026,
      mes: 1, // Janeiro
      data: '2026-01-15',
      horaInicio: '08:00',
      horaTermino: '10:00',
      tipoServico: 'Dedetização — Armazém e Portaria',
      metodo: 'Pulverização',
      galpaoSetor: 'Armazém 01',
      status: 'REALIZADO',
      empresaExecutora: 'Dedetizadora Alpha',
      responsavelTecnico: 'Dr. Silva'
    },
    {
      id: 'app-2',
      ano: 2026,
      mes: 1, // Janeiro
      data: '2026-01-20',
      horaInicio: '14:00',
      horaTermino: '16:00',
      tipoServico: 'Dedetização — Escritório',
      metodo: 'Gel',
      galpaoSetor: 'Escritório Central',
      status: 'REALIZADO',
      empresaExecutora: 'Dedetizadora Alpha'
    },
    {
      id: 'app-3',
      ano: 2026,
      mes: 3, // Março
      data: '2026-03-10',
      horaInicio: '09:00',
      tipoServico: 'FOG — Armazém (Termonebulização)',
      metodo: 'Termonebulização',
      galpaoSetor: 'Galpão Principal',
      status: 'CANCELADO'
    },
    {
      id: 'app-4',
      ano: 2026,
      mes: 11, // Novembro
      data: '2026-11-06',
      horaInicio: '14:00',
      tipoServico: 'Dedetização — Armazém e Portaria',
      metodo: 'Pulverização',
      galpaoSetor: 'Portaria e Silos',
      status: 'AGENDADO'
    },
    {
      id: 'app-5',
      ano: 2026,
      mes: 11, // Novembro
      data: '2026-11-20',
      horaInicio: '15:00',
      tipoServico: 'Dedetização — Escritório',
      metodo: 'Gel e Iscas',
      galpaoSetor: 'Administrativo',
      status: 'PENDENTE'
    },
    {
      id: 'app-outra-data',
      ano: 2025,
      mes: 12,
      data: '2025-12-20',
      tipoServico: 'Dedetização — Escritório',
      status: 'REALIZADO'
    }
  ];

  const selectedYear = 2026;

  // 1. Filtragem do ano selecionado
  const appsDoAno = mockApplications.filter(app => {
    if (app.ano === selectedYear) return true;
    if (app.data && app.data.startsWith(`${selectedYear}-`)) return true;
    return false;
  });

  assert.equal(appsDoAno.length, 5, 'Deve conter exatamente 5 aplicações para o ano 2026');

  // 2. Métricas anuais consolidadas
  const total = appsDoAno.length;
  const concluidas = appsDoAno.filter(a => a.status === 'REALIZADO').length;
  const agendadas = appsDoAno.filter(a => a.status === 'AGENDADO').length;
  const pendentes = appsDoAno.filter(a => a.status === 'PENDENTE').length;
  const canceladas = appsDoAno.filter(a => a.status === 'CANCELADO').length;
  const pendentesEFuturas = agendadas + pendentes;
  const percentualConclusao = total > 0 ? Math.round((concluidas / total) * 100) : 0;

  assert.equal(total, 5);
  assert.equal(concluidas, 2);
  assert.equal(agendadas, 1);
  assert.equal(pendentes, 1);
  assert.equal(pendentesEFuturas, 2);
  assert.equal(canceladas, 1);
  assert.equal(percentualConclusao, 40); // 2 de 5 = 40%

  // 3. Agrupamento nos 12 meses
  const mesesDetalhados = MESES_NOMES.map((nomeMes, index) => {
    const mesNum = index + 1;
    const appsDoMes = appsDoAno.filter(app => {
      if (app.mes === mesNum) return true;
      if (app.data) {
        const parts = app.data.split('-');
        return parts.length === 3 && parseInt(parts[1], 10) === mesNum;
      }
      return false;
    });

    return {
      mesNum,
      nomeMes,
      totalMes: appsDoMes.length,
      concluidasMes: appsDoMes.filter(a => a.status === 'REALIZADO').length,
      agendadasMes: appsDoMes.filter(a => a.status === 'AGENDADO').length,
      pendentesMes: appsDoMes.filter(a => a.status === 'PENDENTE').length,
      canceladasMes: appsDoMes.filter(a => a.status === 'CANCELADO').length,
      aplicacoes: appsDoMes
    };
  });

  assert.equal(mesesDetalhados.length, 12, 'Deve conter todos os 12 meses do ano');

  // Janeiro (mês 1)
  const jan = mesesDetalhados[0];
  assert.equal(jan.nomeMes, 'Janeiro');
  assert.equal(jan.totalMes, 2);
  assert.equal(jan.concluidasMes, 2);
  assert.equal(jan.agendadasMes, 0);

  // Fevereiro (mês 2 - sem aplicações)
  const fev = mesesDetalhados[1];
  assert.equal(fev.nomeMes, 'Fevereiro');
  assert.equal(fev.totalMes, 0);

  // Março (mês 3 - cancelada)
  const mar = mesesDetalhados[2];
  assert.equal(mar.nomeMes, 'Março');
  assert.equal(mar.totalMes, 1);
  assert.equal(mar.canceladasMes, 1);

  // Novembro (mês 11 - agendada e pendente)
  const nov = mesesDetalhados[10];
  assert.equal(nov.nomeMes, 'Novembro');
  assert.equal(nov.totalMes, 2);
  assert.equal(nov.concluidasMes, 0);
  assert.equal(nov.agendadasMes, 1);
  assert.equal(nov.pendentesMes, 1);
});

test('Relatório Anual: Distribuição por tipo de serviço e normalização', () => {
  const apps: FogApplication[] = [
    { id: '1', tipoServico: 'Dedetização — Armazém e Portaria', status: 'REALIZADO' },
    { id: '2', tipoServico: 'Dedetização — Armazém e Portaria', status: 'AGENDADO' },
    { id: '3', tipoServico: 'Dedetização — Escritório', status: 'REALIZADO' },
    { id: '4', tipoServico: 'FOG — Armazém (Termonebulização)', status: 'REALIZADO' }
  ];

  const porServico = {
    armazemPortaria: { total: 0, realizados: 0, pendentes: 0 },
    escritorio: { total: 0, realizados: 0, pendentes: 0 },
    fogArmazem: { total: 0, realizados: 0, pendentes: 0 }
  };

  apps.forEach(app => {
    const norm = normalizarTipoServico(app);
    const isConcluido = app.status === 'REALIZADO';
    if (norm === 'Dedetização — Armazém e Portaria') {
      porServico.armazemPortaria.total++;
      if (isConcluido) porServico.armazemPortaria.realizados++;
      else porServico.armazemPortaria.pendentes++;
    } else if (norm === 'Dedetização — Escritório') {
      porServico.escritorio.total++;
      if (isConcluido) porServico.escritorio.realizados++;
      else porServico.escritorio.pendentes++;
    } else {
      porServico.fogArmazem.total++;
      if (isConcluido) porServico.fogArmazem.realizados++;
      else porServico.fogArmazem.pendentes++;
    }
  });

  assert.equal(porServico.armazemPortaria.total, 2);
  assert.equal(porServico.armazemPortaria.realizados, 1);
  assert.equal(porServico.armazemPortaria.pendentes, 1);

  assert.equal(porServico.escritorio.total, 1);
  assert.equal(porServico.escritorio.realizados, 1);

  assert.equal(porServico.fogArmazem.total, 1);
  assert.equal(porServico.fogArmazem.realizados, 1);
});

test('Relatório Anual: Prevenção de erro React #310 por consistência na contagem de hooks', () => {
  const modalCode = fs.readFileSync(path.join(process.cwd(), 'src/components/fog/FogRelatorioAnualModal.tsx'), 'utf8');

  // Verifica que todos os useMemo estão antes de if (!isOpen) return null
  const idxIsOpenReturn = modalCode.indexOf('if (!isOpen) return null');
  const idxUseMemoData = modalCode.indexOf('const dataEmissaoFormatada = useMemo');
  const idxUseMemoApps = modalCode.indexOf('const appsDoAno = useMemo');
  const idxUseMemoStats = modalCode.indexOf('const estatisticasAnuais = useMemo');
  const idxUseMemoMeses = modalCode.indexOf('const mesesDetalhados = useMemo');

  assert.ok(idxIsOpenReturn > -1, 'Modal deve conter cláusula de fechamento if (!isOpen) return null');
  assert.ok(idxUseMemoData < idxIsOpenReturn, 'dataEmissaoFormatada hook deve ser executado antes de if (!isOpen) return null');
  assert.ok(idxUseMemoApps < idxIsOpenReturn, 'appsDoAno hook deve ser executado antes de if (!isOpen) return null');
  assert.ok(idxUseMemoStats < idxIsOpenReturn, 'estatisticasAnuais hook deve ser executado antes de if (!isOpen) return null');
  assert.ok(idxUseMemoMeses < idxIsOpenReturn, 'mesesDetalhados hook deve ser executado antes de if (!isOpen) return null');
});

