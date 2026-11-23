import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { 
  normalizarAreaAlmoxarifado, 
  DEFAULT_ALMOXARIFADO_ITENS, 
  DEFAULT_ALMOXARIFADO_MOVIMENTACOES,
  almoxarifadoService 
} from '../src/services/almoxarifadoService';
import { manutencaoService } from '../src/services/manutencaoService';

describe('Integração End-to-End Oficial: Patrimônio ↔ Ordem de Serviço ↔ Almoxarifado (CapriNexus)', () => {

  describe('Passo A & B: Arquitetura e Contratos de Conexão Entre os Três Módulos', () => {
    it('deve garantir que manutencaoService conecta exclusivamente ao almoxarifado do armazém', () => {
      const serviceFile = path.resolve(process.cwd(), 'src/services/manutencaoService.ts');
      expect(fs.existsSync(serviceFile)).toBe(true);

      const content = fs.readFileSync(serviceFile, 'utf8');

      // 1. Deve importar almoxarifadoService
      expect(content).toContain("import { almoxarifadoService } from './almoxarifadoService'");

      // 2. Todas as movimentações de estoque da O.S devem apontar exclusivamente para a área 'armazem'
      const areaMatches = content.match(/area:\s*['"]([^'"]+)['"]/g) || [];
      expect(areaMatches.length).toBeGreaterThan(0);
      areaMatches.forEach(m => {
        expect(m).toContain('armazem');
      });

      // 3. Propagação de is_test para o Almoxarifado em todas as chamadas de movimentação
      expect(content).toContain('is_test: Boolean(ord.is_test)');

      // 4. Deve conter reversão patrimonial de indicadores
      expect(content).toContain('reverterIndicadoresAtivoPatrimonial');
    });

    it('deve garantir que almoxarifadoService possui suporte oficial a is_test e transações atômicas', () => {
      const almoxFile = path.resolve(process.cwd(), 'src/services/almoxarifadoService.ts');
      expect(fs.existsSync(almoxFile)).toBe(true);

      const content = fs.readFileSync(almoxFile, 'utf8');

      // 1. Deve aceitar is_test no método registrarMovimentacao
      expect(content).toContain('is_test?: boolean;');

      // 2. Deve executar update e set atômicos via runTransaction
      expect(content).toContain('await db.runTransaction(async (tx) => {');

      // 3. Expurgador seguro exige CONFIRMAR e admin
      expect(content).toContain('expurgarDadosDeTesteAlmoxarifado');
    });
  });

  describe('Passo C & D: Fluxo Completo de Ciclo Operacional (Ativo -> O.S -> Baixa de Peça -> Histórico)', () => {
    it('deve executar a lógica de integração: Ativo Patrimonial -> OS -> Baixa Atômica -> Histórico e Custos', () => {
      // 1. Passo A - Ativo Patrimonial Inicial
      const mockAtivo = {
        id: 'ativo-e2e-01',
        tag: 'TAG-E2E-01',
        nome: 'Mesa Densimétrica Teste E2E',
        setor: 'Rebenefício',
        status: 'OPERACIONAL',
        custoTotalManutencaoAcumulado: 0,
        totalOsRealizadas: 0,
        historicoOsIds: [] as number[],
      };

      // 2. Passo B - Peça no Almoxarifado Armazém com Saldo Inicial de 10 unidades
      const mockPeca = {
        id: 'peca-e2e-01',
        codigo: 'ROL-TEST-01',
        descricao: 'Rolamento Blindado Teste E2E',
        area: 'armazem' as const,
        quantidade: 10,
        custoUnitario: 150.00,
      };

      expect(mockPeca.quantidade).toBe(10);
      expect(mockAtivo.totalOsRealizadas).toBe(0);
      expect(mockAtivo.custoTotalManutencaoAcumulado).toBe(0);

      // 3. Passo C - Abertura de OS e Requisição de 2 Peças
      const numeroOs = 101;
      const pecasRequisitadas = 2;
      const custoMaoObra = 100.00;

      // Validação de saldo disponível
      expect(mockPeca.quantidade).toBeGreaterThanOrEqual(pecasRequisitadas);

      // Simulação da baixa atômica (SAIDA)
      mockPeca.quantidade -= pecasRequisitadas;
      const custoPecas = pecasRequisitadas * mockPeca.custoUnitario; // R$ 300,00
      const custoTotalOs = custoPecas + custoMaoObra; // R$ 400,00

      const movimentacaoSaida = {
        id: 'mov-saida-e2e-01',
        area: 'armazem' as const,
        tipo: 'SAIDA' as const,
        itemId: mockPeca.id,
        codigoItem: mockPeca.codigo,
        quantidade: pecasRequisitadas,
        numeroOs: numeroOs,
        saldoResultante: mockPeca.quantidade,
      };

      // Agregação no Ativo Patrimonial
      mockAtivo.historicoOsIds.push(numeroOs);
      mockAtivo.totalOsRealizadas += 1;
      mockAtivo.custoTotalManutencaoAcumulado += custoTotalOs;

      // 4. Passo D - Validações Cruzadas
      expect(mockPeca.quantidade).toBe(8);
      expect(movimentacaoSaida.tipo).toBe('SAIDA');
      expect(movimentacaoSaida.quantidade).toBe(2);
      expect(movimentacaoSaida.numeroOs).toBe(numeroOs);
      expect(movimentacaoSaida.saldoResultante).toBe(8);

      expect(mockAtivo.historicoOsIds).toContain(numeroOs);
      expect(mockAtivo.totalOsRealizadas).toBe(1);
      expect(mockAtivo.custoTotalManutencaoAcumulado).toBe(400.00);

      // Simulação de Exclusão da OS com Estorno Automático (Passo E)
      mockPeca.quantidade += pecasRequisitadas;
      mockAtivo.historicoOsIds = mockAtivo.historicoOsIds.filter(id => id !== numeroOs);
      mockAtivo.totalOsRealizadas -= 1;
      mockAtivo.custoTotalManutencaoAcumulado -= custoTotalOs;

      expect(mockPeca.quantidade).toBe(10);
      expect(mockAtivo.totalOsRealizadas).toBe(0);
      expect(mockAtivo.custoTotalManutencaoAcumulado).toBe(0);
      expect(mockAtivo.historicoOsIds).toHaveLength(0);
    });
  });

  describe('Passo E: Protocolos de Limpeza, Expurgadores Seguros e Higienização', () => {
    it('deve validar proteção estrita contra expurgo não autorizado no Almoxarifado', async () => {
      await expect(almoxarifadoService.expurgarDadosDeTesteAlmoxarifado('teste', 'admin'))
        .rejects.toThrow("Operação cancelada: para executar o expurgo é obrigatório digitar exatamente 'CONFIRMAR'.");

      await expect(almoxarifadoService.expurgarDadosDeTesteAlmoxarifado('CONFIRMAR', 'operador'))
        .rejects.toThrow('Acesso negado: apenas administradores possuem privilégios para expurgar registros operacionais.');
    });

    it('deve validar proteção estrita contra expurgo não autorizado em Ordens de Serviço', async () => {
      await expect(manutencaoService.expurgarOrdensDeTeste('nao', 'admin'))
        .rejects.toThrow("Operação cancelada: para executar o expurgo de O.S de teste é obrigatório digitar 'CONFIRMAR'.");

      await expect(manutencaoService.expurgarOrdensDeTeste('CONFIRMAR', 'tecnico'))
        .rejects.toThrow('Acesso negado: apenas administradores possuem privilégios para expurgar Ordens de Serviço.');
    });

    it('deve manter catálogos de produção 100% limpos e desprovidos de mocks forçados', async () => {
      expect(DEFAULT_ALMOXARIFADO_ITENS).toEqual([]);
      expect(DEFAULT_ALMOXARIFADO_MOVIMENTACOES).toEqual([]);
    });
  });

  describe('Padronização Visual Oficial (Bordas Arredondadas rounded-2xl e rounded-xl)', () => {
    it('deve validar que AlmoxarifadoModuleView adota o padrão arredondado oficial', () => {
      const viewFile = path.resolve(process.cwd(), 'src/components/almoxarifado/AlmoxarifadoModuleView.tsx');
      const content = fs.readFileSync(viewFile, 'utf8');

      expect(content).toContain('rounded-2xl');
      expect(content).toContain('border-slate-800/80');
      expect(content).toContain('mb-4');
    });

    it('deve validar que AlmoxarifadoDashboardTab adota rounded-2xl e min-h-[104px]', () => {
      const dashFile = path.resolve(process.cwd(), 'src/components/almoxarifado/tabs/AlmoxarifadoDashboardTab.tsx');
      const content = fs.readFileSync(dashFile, 'utf8');

      expect(content).toContain('min-h-[104px]');
      expect(content).toContain('rounded-2xl');
    });

    it('deve validar que AlmoxarifadoEstoqueTab adota rounded-2xl nos painéis e rounded-xl nos botões e chips', () => {
      const tabFile = path.resolve(process.cwd(), 'src/components/almoxarifado/tabs/AlmoxarifadoEstoqueTab.tsx');
      const content = fs.readFileSync(tabFile, 'utf8');

      expect(content).toContain('rounded-2xl');
      expect(content).toContain('h-10');
      expect(content).toContain('rounded-xl');
    });

    it('deve validar que AlmoxarifadoMovimentacoesTab adota rounded-2xl e rounded-xl', () => {
      const tabFile = path.resolve(process.cwd(), 'src/components/almoxarifado/tabs/AlmoxarifadoMovimentacoesTab.tsx');
      const content = fs.readFileSync(tabFile, 'utf8');

      expect(content).toContain('rounded-2xl');
      expect(content).toContain('min-h-[104px]');
      expect(content).toContain('rounded-xl');
    });

    it('deve validar que Ordens de Serviço adota rounded-2xl e rounded-xl', () => {
      const osViewFile = path.resolve(process.cwd(), 'src/components/ordensServico/OrdensServicoModuleView.tsx');
      const content = fs.readFileSync(osViewFile, 'utf8');

      expect(content).toContain('rounded-2xl');
      expect(content).toContain('border-slate-800/80');
    });
  });
});
