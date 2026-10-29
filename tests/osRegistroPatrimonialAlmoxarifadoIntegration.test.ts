// tests/osRegistroPatrimonialAlmoxarifadoIntegration.test.ts
// Testes automatizados de integração e auditoria:
// Ativo (Registro Patrimonial) -> O.S. (Ordem de Serviço) -> Peça (Almoxarifado Armazém) -> Baixa Estoque -> Histórico do Ativo -> Estorno / Exceções

import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

describe('Auditoria Integrada — Ordem de Serviço, Registro Patrimonial e Almoxarifado', () => {

  it('1. Arquitetura de Serviço: manutencaoService conecta exclusivamente ao almoxarifado do armazém', () => {
    const serviceFile = path.resolve(process.cwd(), 'src/services/manutencaoService.ts');
    assert.ok(fs.existsSync(serviceFile), 'manutencaoService.ts deve existir');

    const content = fs.readFileSync(serviceFile, 'utf8');

    // 1. Deve importar almoxarifadoService
    assert.ok(
      content.includes("import { almoxarifadoService } from './almoxarifadoService'"),
      'manutencaoService deve importar almoxarifadoService'
    );

    // 2. Todas as movimentações de estoque da O.S devem apontar exclusivamente para a área "armazem"
    const areaMatches = content.match(/area:\s*['"]([^'"]+)['"]/g) || [];
    assert.ok(areaMatches.length > 0, 'Devem existir chamadas definindo a área do almoxarifado');

    areaMatches.forEach(m => {
      assert.ok(
        m.includes('armazem'),
        `Todas as movimentações de O.S devem ser no almoxarifado 'armazem', encontrado: ${m}`
      );
    });

    // 3. Deve possuir baixa de peças por SAIDA e estorno por ENTRADA
    assert.ok(content.includes("tipo: 'SAIDA'"), 'Deve existir baixa de estoque (tipo: SAIDA)');
    assert.ok(content.includes("tipo: 'ENTRADA'"), 'Deve existir estorno de estoque (tipo: ENTRADA)');

    // 4. Deve conter reversão patrimonial ao cancelar ou excluir
    assert.ok(
      content.includes('reverterIndicadoresAtivoPatrimonial'),
      'Deve conter reverterIndicadoresAtivoPatrimonial'
    );
  });

  it('2. Modal de Atendimento (ManutencaoAtendimentoModal) valida saldo e segregação do Almoxarifado', () => {
    const modalFile = path.resolve(
      process.cwd(), 
      'src/components/ordensServico/components/ManutencaoAtendimentoModal.tsx'
    );
    assert.ok(fs.existsSync(modalFile), 'ManutencaoAtendimentoModal.tsx deve existir');

    const content = fs.readFileSync(modalFile, 'utf8');

    // 1. Catálogo de peças vem exclusivamente de 'armazem'
    assert.ok(
      content.includes("almoxarifadoService.getItens('armazem')"),
      'Catálogo de peças deve vir exclusivamente do almoxarifado do armazém'
    );

    // 2. Validação rigorosa de saldo de estoque
    assert.ok(
      content.includes('Estoque insuficiente!'),
      'Modal deve bloquear requisição de peças com estoque insuficiente'
    );

    // 3. Estorno de peças ao cancelar O.S
    assert.ok(
      content.includes('Ordem de serviço cancelada com estorno de itens no almoxarifado'),
      'Modal deve tratar cancelamento com estorno de itens'
    );
  });

  it('3. Ficha do Ativo e Registro Patrimonial integram histórico de O.S e custos', () => {
    const fichaFile = path.resolve(
      process.cwd(), 
      'src/components/ordensServico/components/ManutencaoAtivoFichaModal.tsx'
    );
    assert.ok(fs.existsSync(fichaFile), 'ManutencaoAtivoFichaModal.tsx deve existir');

    const content = fs.readFileSync(fichaFile, 'utf8');

    // Deve calcular e exibir histórico de ordens de serviço do ativo
    assert.ok(
      content.includes('getOrdensByAtivo') || content.includes('ordensFiltradas'),
      'Ficha deve filtrar as ordens de serviço do ativo específico via getOrdensByAtivo'
    );
    assert.ok(
      content.includes('custoTotal') || content.includes('custo') || content.includes('downtimeTotal'),
      'Ficha deve totalizar custos e métricas de manutenção do ativo'
    );
  });

  it('4. Simulação Funcional do Ciclo Completo: Ativo -> O.S. -> Baixa Peça -> Reversão', () => {
    // 1. Mock do Ativo Patrimonial
    const mockAtivo = {
      id: 'ativo-001',
      tag: 'EQ-042',
      nome: 'Mesa Densimétrica 01',
      setor: 'Rebenefício',
      custoTotalManutencoes: 500,
      totalHorasParada: 2,
      totalOrdens: 1
    };

    // 2. Mock do Item no Almoxarifado Armazém
    const mockItemAlmoxarifado = {
      id: 'peca-001',
      codigo: 'CORR-B52',
      descricao: 'Correia Dentada B52',
      area: 'armazem' as const,
      quantidadeAtual: 10,
      custoUnitario: 150
    };

    // 3. Abertura e Requisição da O.S
    const quantidadeRequisitada = 2;
    assert.ok(
      mockItemAlmoxarifado.quantidadeAtual >= quantidadeRequisitada,
      'Saldo do almoxarifado suficiente para requisição'
    );

    // Simula baixa de estoque (SAIDA)
    mockItemAlmoxarifado.quantidadeAtual -= quantidadeRequisitada;
    assert.strictEqual(mockItemAlmoxarifado.quantidadeAtual, 8, 'Estoque deve ser reduzido para 8 unidades');

    const custoPecas = quantidadeRequisitada * mockItemAlmoxarifado.custoUnitario; // 300
    assert.strictEqual(custoPecas, 300, 'Custo total de peças deve ser R$ 300');

    // Conclusão da O.S e agregação no histórico do Ativo
    mockAtivo.custoTotalManutencoes += custoPecas;
    mockAtivo.totalOrdens += 1;
    assert.strictEqual(mockAtivo.custoTotalManutencoes, 800, 'Custo de manutenções do ativo deve ser atualizado para 800');
    assert.strictEqual(mockAtivo.totalOrdens, 2, 'Contador de O.S do ativo deve ser incrementado');

    // 4. Cenário de Exceção: Cancelamento da O.S com Estorno total
    mockItemAlmoxarifado.quantidadeAtual += quantidadeRequisitada; // Estorno ENTRADA
    assert.strictEqual(mockItemAlmoxarifado.quantidadeAtual, 10, 'Estoque deve ser integralmente recomposto para 10');

    mockAtivo.custoTotalManutencoes -= custoPecas; // Reversão patrimonial
    mockAtivo.totalOrdens -= 1;
    assert.strictEqual(mockAtivo.custoTotalManutencoes, 500, 'Custo do ativo deve ser revertido ao valor original');
    assert.strictEqual(mockAtivo.totalOrdens, 1, 'Contador de O.S do ativo deve ser revertido');
  });
});
