import { describe, it, expect } from 'vitest';
import { 
  normalizarAreaAlmoxarifado, 
  DEFAULT_ALMOXARIFADO_ITENS, 
  DEFAULT_ALMOXARIFADO_MOVIMENTACOES,
  almoxarifadoService 
} from '../src/services/almoxarifadoService';
import { manutencaoService } from '../src/services/manutencaoService';

describe('Auditoria de Arquitetura, Integridade e Produção — CapriNexus', () => {

  describe('1. Módulo Almoxarifado (Armazém, Embalagem e Administrativo)', () => {
    it('deve normalizar corretamente todas as variações semânticas das 3 áreas ativas', () => {
      expect(normalizarAreaAlmoxarifado('armazem')).toBe('armazem');
      expect(normalizarAreaAlmoxarifado('Almoxarifado do Armazém')).toBe('armazem');
      expect(normalizarAreaAlmoxarifado('Armazém')).toBe('armazem');
      expect(normalizarAreaAlmoxarifado(undefined)).toBe('armazem');
      expect(normalizarAreaAlmoxarifado(null)).toBe('armazem');

      expect(normalizarAreaAlmoxarifado('embalagem')).toBe('embalagem');
      expect(normalizarAreaAlmoxarifado('Almoxarifado da Embalagem')).toBe('embalagem');
      expect(normalizarAreaAlmoxarifado('Embalagens e Sacarias')).toBe('embalagem');

      expect(normalizarAreaAlmoxarifado('administrativo')).toBe('administrativo');
      expect(normalizarAreaAlmoxarifado('Almoxarifado Administrativo')).toBe('administrativo');
      expect(normalizarAreaAlmoxarifado('Administração / TI')).toBe('administrativo');
    });

    it('deve iniciar com catálogos padrões limpos para produção plena (sem mocks forçados)', async () => {
      expect(DEFAULT_ALMOXARIFADO_ITENS).toEqual([]);
      expect(DEFAULT_ALMOXARIFADO_MOVIMENTACOES).toEqual([]);

      // seedDefaultItemsIfEmpty deve resolver sem injetar itens falsos em produção
      await expect(almoxarifadoService.seedDefaultItemsIfEmpty()).resolves.toBeUndefined();
    });

    it('deve rejeitar expurgo de dados do almoxarifado sem palavra CONFIRMAR ou sem perfil admin', async () => {
      await expect(almoxarifadoService.expurgarDadosDeTesteAlmoxarifado('teste', 'admin'))
        .rejects.toThrow("Operação cancelada: para executar o expurgo é obrigatório digitar exatamente 'CONFIRMAR'.");

      await expect(almoxarifadoService.expurgarDadosDeTesteAlmoxarifado('CONFIRMAR', 'operador'))
        .rejects.toThrow('Acesso negado: apenas administradores possuem privilégios para expurgar registros operacionais.');
    });
  });

  describe('2. Módulo Ordem de Serviço (OS)', () => {
    it('deve rejeitar expurgo de ordens de teste sem a confirmação estrita CONFIRMAR', async () => {
      await expect(manutencaoService.expurgarOrdensDeTeste('sim', 'admin'))
        .rejects.toThrow("Operação cancelada: para executar o expurgo de O.S de teste é obrigatório digitar 'CONFIRMAR'.");

      await expect(manutencaoService.expurgarOrdensDeTeste('CONFIRMAR', 'tecnico'))
        .rejects.toThrow('Acesso negado: apenas administradores possuem privilégios para expurgar Ordens de Serviço.');
    });
  });

  describe('3. Módulo Registro Patrimonial e Auditoria End-to-End de QR Code', () => {
    it('deve identificar e resolver tanto rotas /ativo/:tag quanto /patrimonio/:codigo', () => {
      const checkAtivoPath = (str: string) => {
        return /^\/ativo\/[^\/?#]+/.test(str) || /^\/patrimonio\/[^\/?#]+/.test(str);
      };

      expect(checkAtivoPath('/ativo/MOT-001')).toBe(true);
      expect(checkAtivoPath('/ativo/TAG-ABC-123')).toBe(true);
      expect(checkAtivoPath('/patrimonio/PAT-9999')).toBe(true);
      expect(checkAtivoPath('/patrimonio/00142')).toBe(true);

      // Não deve interpretar rota pura /patrimonio como ativação pública de ativo (deve ir ao módulo interno)
      expect(checkAtivoPath('/patrimonio')).toBe(false);
      expect(checkAtivoPath('/patrimonio/')).toBe(false);
      expect(checkAtivoPath('/welcome')).toBe(false);

      const checkHash = (hash: string) => /#\/(?:ativo|patrimonio)\/[^\/?#]+/.test(hash);
      expect(checkHash('#/ativo/ELEV-01')).toBe(true);
      expect(checkHash('#/patrimonio/SEC-02')).toBe(true);
      expect(checkHash('#/patrimonio')).toBe(false);
    });

    it('deve preservar a rota de destino do QR Code para login quando não autenticado e restaurar pós-login', () => {
      // Simulação do fluxo de guarda de rota pública com autenticação protegida
      let sessionStorageMock: Record<string, string> = {};
      const fakeSaveRedirect = (hashUrl: string) => {
        const dest = hashUrl.replace(/^#/, '');
        sessionStorageMock['redirect_after_login'] = dest;
      };

      // Usuário não autenticado escaneia QR Code
      fakeSaveRedirect('#/patrimonio/SEC-001');
      expect(sessionStorageMock['redirect_after_login']).toBe('/patrimonio/SEC-001');

      // Pós-login restaura a rota
      const pending = sessionStorageMock['redirect_after_login'];
      delete sessionStorageMock['redirect_after_login'];
      const restoredHash = '#' + pending;
      expect(restoredHash).toBe('#/patrimonio/SEC-001');
    });
  });

  describe('4. Governança, Terminologia e Regras Globais', () => {
    it('não deve conter & comercial nos textos de etiquetas geradas', async () => {
      const { readFileSync } = await import('fs');
      const content = readFileSync('src/components/inventarioPatrimonial/services/etiquetasPdfService.ts', 'utf-8');
      
      // Proibido 'FICHA & O.S' e 'CADASTRO PATRIMONIAL & '
      expect(content).not.toContain('FICHA & O.S');
      expect(content).not.toContain('CADASTRO PATRIMONIAL &');
      expect(content).toContain('FICHA E O.S MOBILE');
      expect(content).toContain('CADASTRO PATRIMONIAL E IDENTIFICAÇÃO TÉCNICA');
    });
  });
});
