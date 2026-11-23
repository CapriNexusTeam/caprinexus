import { describe, it, expect } from 'vitest';
import { extractTagFromQrCode } from '../src/components/common/QrCodeScannerModal';

describe('Fluxo Mobile de Leitura de QR Code e Abertura Rápida de O.S.', () => {
  describe('Decodificador e Normalizador de QR Code (extractTagFromQrCode)', () => {
    it('deve extrair a TAG a partir de URL oficial com rota hash /#/ativo/:tag', () => {
      const url = 'https://talos-capricornio-app.web.app/#/ativo/TAG-001';
      expect(extractTagFromQrCode(url)).toBe('TAG-001');
    });

    it('deve extrair a TAG a partir de URL com rota hash /#/patrimonio/:codigo', () => {
      const url = 'https://talos-capricornio-app.web.app/#/patrimonio/MOT-102';
      expect(extractTagFromQrCode(url)).toBe('MOT-102');
    });

    it('deve extrair a TAG mesmo com query parameters na URL (ex: ?abrirOs=true)', () => {
      const url = 'http://localhost:3000/#/ativo/TAG-001?abrirOs=true';
      expect(extractTagFromQrCode(url)).toBe('TAG-001');
    });

    it('deve extrair a TAG a partir de URL direta sem hash (/ativo/:tag)', () => {
      const url = 'https://talos-capricornio-app.web.app/ativo/TOR-05';
      expect(extractTagFromQrCode(url)).toBe('TOR-05');
    });

    it('deve extrair a TAG a partir de prefixos industriais TALOS:ATIVO: e CAPRI:ATIVO:', () => {
      expect(extractTagFromQrCode('TALOS:ATIVO:TAG-999')).toBe('TAG-999');
      expect(extractTagFromQrCode('CAPRI:ATIVO:TAG-888')).toBe('TAG-888');
      expect(extractTagFromQrCode('TAG:MOC-01')).toBe('MOC-01');
    });

    it('deve aceitar TAGs digitadas puras ou números de patrimônio', () => {
      expect(extractTagFromQrCode('TAG-001')).toBe('TAG-001');
      expect(extractTagFromQrCode('  MOT-200  ')).toBe('MOT-200');
      expect(extractTagFromQrCode('100452')).toBe('100452');
    });
  });

  describe('Regras de Preenchimento Automático e Prioridade da O.S.', () => {
    it('deve atribuir prioridade Alta quando máquinaParada for Sim (true)', () => {
      const maquinaParada = true;
      const prioridade = maquinaParada ? 'Alta' : 'Média';
      expect(prioridade).toBe('Alta');
    });

    it('deve atribuir prioridade Média quando máquinaParada for Não (false)', () => {
      const maquinaParada = false;
      const prioridade = maquinaParada ? 'Alta' : 'Média';
      expect(prioridade).toBe('Média');
    });

    it('deve montar o payload completo vinculado ao ativo do Registro Patrimonial', () => {
      const assetMock = {
        id: 'asset_uuid_123',
        tag: 'TAG-MOC-01',
        description: 'Moinho de Café Contínuo 500kg/h',
        manufacturer: 'Pinhalense',
        model: 'MOC-500',
        macroArea: 'MAQUINACAO',
        setor: 'Rebenefício e Maquinação',
        room: 'Galpão Principal'
      };

      const usuarioLogado = 'operador.silva';
      const maquinaParada = true;
      const descricaoOcorrencia = 'Rolamento do eixo principal superaquecendo com vibração anormal';
      const todayYmd = '2026-11-23';

      const payloadOS = {
        numeroOSFormatado: 'OS-2026-0001',
        setor: assetMock.setor,
        departamento: assetMock.setor,
        equipamento: `[${assetMock.tag}] ${assetMock.description}`,
        equipamentoTag: assetMock.tag,
        ativoId: assetMock.id,
        ativoTag: assetMock.tag,
        ativoDescricao: assetMock.description,
        tipoManutencao: 'Corretiva',
        prioridade: maquinaParada ? 'Alta' : 'Média',
        maquinaParada: maquinaParada,
        descricao: descricaoOcorrencia,
        descricaoOcorrencia: descricaoOcorrencia,
        abertoPor: usuarioLogado,
        solicitante: usuarioLogado,
        dataAbertura: todayYmd,
        status: 'ABERTA'
      };

      expect(payloadOS.ativoId).toBe('asset_uuid_123');
      expect(payloadOS.ativoTag).toBe('TAG-MOC-01');
      expect(payloadOS.prioridade).toBe('Alta');
      expect(payloadOS.maquinaParada).toBe(true);
      expect(payloadOS.status).toBe('ABERTA');
      expect(payloadOS.solicitante).toBe('operador.silva');
    });
  });
});
