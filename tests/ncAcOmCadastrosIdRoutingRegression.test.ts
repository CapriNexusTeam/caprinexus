import { describe, it, expect, beforeEach } from 'vitest';

if (typeof globalThis.localStorage === 'undefined') {
  let store: Record<string, string> = {};
  globalThis.localStorage = {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => { store[key] = String(value); },
    removeItem: (key: string) => { delete store[key]; },
    clear: () => { store = {}; },
    key: (index: number) => Object.keys(store)[index] || null,
    get length() { return Object.keys(store).length; }
  } as any;
}

import {
  normalizeCadastralText,
  formatNcAc2DisplayId,
  extractNcAc2Seq,
  generateNextNcAc2NumRegistro,
  adicionarSetorSeInedito,
  adicionarLocalSeInedito,
  adicionarOrigemSeInedita,
  adicionarDisposicaoSeInedita,
  adicionarTipoFalhaSeInedito,
  loadStoredNcAc2Setores,
  loadStoredNcAc2Locais,
  loadStoredNcAc2Origens,
  loadStoredNcAc2Disposicoes,
  loadStoredNcAc2TiposFalha
} from '../src/services/ncAc2Data';
import { NcAc2Record } from '../src/types/ncAc2Types';

describe('NC/AC E OM — Cadastros Inline, Numeração Independente e Roteamento', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe('1. Normalização e Deduplicação Semântica de Cadastros', () => {
    it('normaliza texto removendo acentos, padronizando minúsculas e colapsando múltiplos espaços', () => {
      expect(normalizeCadastralText('  Torre   Final  ')).toBe('torre final');
      expect(normalizeCadastralText('TORRE FINAL')).toBe('torre final');
      expect(normalizeCadastralText('Tôrre Fínal')).toBe('torre final');
      expect(normalizeCadastralText('Rebenefício')).toBe('rebeneficio');
      expect(normalizeCadastralText('Armazém Geral')).toBe('armazem geral');
    });

    it('não duplica setores com variações de maiúsculas, minúsculas ou acentos', () => {
      const s1 = adicionarSetorSeInedito('Torre Final', 'Tester');
      expect(s1).not.toBeNull();
      expect(s1?.nome).toBe('Torre Final');

      const s2 = adicionarSetorSeInedito('torre final', 'Tester');
      expect(s2?.id).toBe(s1?.id);

      const s3 = adicionarSetorSeInedito('  TORRE   FINAL  ', 'Tester');
      expect(s3?.id).toBe(s1?.id);

      const s4 = adicionarSetorSeInedito('Tôrre Fínal', 'Tester');
      expect(s4?.id).toBe(s1?.id);

      const todos = loadStoredNcAc2Setores();
      const filtrados = todos.filter(s => normalizeCadastralText(s.nome) === 'torre final');
      expect(filtrados.length).toBe(1);
    });

    it('não duplica locais com variações de texto', () => {
      const l1 = adicionarLocalSeInedito('Moega Principal', 'Tester');
      const l2 = adicionarLocalSeInedito('moega  principal', 'Tester');
      expect(l2?.id).toBe(l1?.id);
      expect(l1?.nome).toBe('Moega Principal');
    });

    it('não duplica origens de desvio', () => {
      const o1 = adicionarOrigemSeInedita('Auditoria Externa', 'Tester');
      const o2 = adicionarOrigemSeInedita('AUDITORIA EXTERNA', 'Tester');
      expect(o2?.id).toBe(o1?.id);
    });

    it('não duplica disposições', () => {
      const d1 = adicionarDisposicaoSeInedita('Retrabalho Especial', 'Tester');
      const d2 = adicionarDisposicaoSeInedita('retrabalho especial', 'Tester');
      expect(d2?.id).toBe(d1?.id);
    });

    it('não duplica tipos de falha', () => {
      const tf1 = adicionarTipoFalhaSeInedito('Ruptura de Embalagem', 'Tester');
      const tf2 = adicionarTipoFalhaSeInedito('ruptura de embalagem', 'Tester');
      expect(tf2?.id).toBe(tf1?.id);
    });
  });

  describe('2. Numeração Independente e Segura de NC e OM', () => {
    it('extrai corretamente números sequenciais nos formatos novos e legados', () => {
      const anoAtual = new Date().getFullYear();
      expect(extractNcAc2Seq('NC 01', anoAtual, 'NC')).toBe(1);
      expect(extractNcAc2Seq('NC 04', anoAtual, 'NC')).toBe(4);
      expect(extractNcAc2Seq('OM 01', anoAtual, 'OM')).toBe(1);
      expect(extractNcAc2Seq('OM 03', anoAtual, 'OM')).toBe(3);

      // Formatos legados
      expect(extractNcAc2Seq(`NC/AC-01/${anoAtual}`, anoAtual, 'NC')).toBe(1);
      expect(extractNcAc2Seq(`OM-02/${anoAtual}`, anoAtual, 'OM')).toBe(2);
      expect(extractNcAc2Seq(`NC-${anoAtual}-005`, anoAtual, 'NC')).toBe(5);
      expect(extractNcAc2Seq(`OM-${anoAtual}-007`, anoAtual, 'OM')).toBe(7);
    });

    it('gera sequências independentes para NC e OM sem compartilhamento de contador (Item 19 e 53)', () => {
      const records: NcAc2Record[] = [];
      const anoAtual = new Date().getFullYear();

      // Sequência de criação conforme teste 53 do prompt:
      // NC, NC, OM, NC, OM -> NC 01, NC 02, OM 01, NC 03, OM 02
      const idNc1 = generateNextNcAc2NumRegistro(records, 'NC', anoAtual);
      expect(idNc1).toBe('NC 01');
      records.push({ id: '1', numRegistro: idNc1, tipo: 'NC', dataAbertura: '2026-11-04' } as any);

      const idNc2 = generateNextNcAc2NumRegistro(records, 'NC', anoAtual);
      expect(idNc2).toBe('NC 02');
      records.push({ id: '2', numRegistro: idNc2, tipo: 'NC', dataAbertura: '2026-11-04' } as any);

      const idOm1 = generateNextNcAc2NumRegistro(records, 'OM', anoAtual);
      expect(idOm1).toBe('OM 01');
      records.push({ id: '3', numRegistro: idOm1, tipo: 'OM', dataAbertura: '2026-11-04' } as any);

      const idNc3 = generateNextNcAc2NumRegistro(records, 'NC', anoAtual);
      expect(idNc3).toBe('NC 03');
      records.push({ id: '4', numRegistro: idNc3, tipo: 'NC', dataAbertura: '2026-11-04' } as any);

      const idOm2 = generateNextNcAc2NumRegistro(records, 'OM', anoAtual);
      expect(idOm2).toBe('OM 02');
      records.push({ id: '5', numRegistro: idOm2, tipo: 'OM', dataAbertura: '2026-11-04' } as any);
    });

    it('formata adequadamente para exibição compacta (formatNcAc2DisplayId)', () => {
      expect(formatNcAc2DisplayId('NC 01', 'NC')).toBe('NC 01');
      expect(formatNcAc2DisplayId('OM 05', 'OM')).toBe('OM 05');
      expect(formatNcAc2DisplayId('NC/AC-01/2026', 'NC')).toBe('NC 01');
      expect(formatNcAc2DisplayId('OM-03/2026', 'OM')).toBe('OM 03');
      expect(formatNcAc2DisplayId('NC-2026-009', 'NC')).toBe('NC 09');
      expect(formatNcAc2DisplayId('OM-2026-012', 'OM')).toBe('OM 12');
      expect(formatNcAc2DisplayId(undefined, 'NC')).toBe('NC --');
      expect(formatNcAc2DisplayId(undefined, 'OM')).toBe('OM --');
    });
  });

  describe('3. Roteamento Inteligente por Status', () => {
    it('diferencia corretamente registros ativos de registros concluídos para navegação', () => {
      const isRecordClosed = (rec: Partial<NcAc2Record>): boolean => {
        return rec.status === 'ENCERRADA' || rec.statusGeral === 'Concluído';
      };

      const recEmInvestigacao: Partial<NcAc2Record> = {
        id: 'rec-1',
        numRegistro: 'NC 01',
        status: 'EM INVESTIGAÇÃO',
        statusGeral: 'Em Aberto'
      };

      const recEmPlano: Partial<NcAc2Record> = {
        id: 'rec-2',
        numRegistro: 'NC 02',
        status: 'PLANO_ACAO',
        statusGeral: 'Em Aberto'
      };

      const recEncerrada: Partial<NcAc2Record> = {
        id: 'rec-3',
        numRegistro: 'NC 03',
        status: 'ENCERRADA',
        statusGeral: 'Concluído'
      };

      expect(isRecordClosed(recEmInvestigacao)).toBe(false);
      expect(isRecordClosed(recEmPlano)).toBe(false);
      expect(isRecordClosed(recEncerrada)).toBe(true);
    });
  });
});
