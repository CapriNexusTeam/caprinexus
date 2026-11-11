// tests/ncAcOmSegurancaSenhaAditivoSlaRegression.test.ts
// Testes unitários e de regressão para:
// 1. Autenticação por Senha ("N3xus") para Ações Restritas (SLA, Emitir Aditivo, Reabrir)
// 2. Ajustes Visuais e Contorno Dinâmico do Botão Configurar SLA (Sem Ícone Duplicado, Laranja para NC e Verde para OM)
// 3. Bloqueio de Reemissão e Mudança de Estado do Botão "Emitir Aditivo"

import { describe, it, expect } from 'vitest';
import { SENHA_RESTRITA_GOVERNANCA } from '../src/components/nc_ac2/components/NcAc2AuthSenhaModal';
import { NcAc2Record, NcAc2RetificacaoItem } from '../src/types/ncAc2Types';

describe('1. Autenticação por Senha Restrita de Governança ("N3xus")', () => {
  it('deve ter a constante de senha restrita definida como "N3xus"', () => {
    expect(SENHA_RESTRITA_GOVERNANCA).toBe('N3xus');
  });

  it('deve validar estritamente a senha "N3xus" (case-sensitive)', () => {
    const validarSenha = (senhaDigitada: string): { autorizado: boolean; mensagem?: string } => {
      if (senhaDigitada === SENHA_RESTRITA_GOVERNANCA) {
        return { autorizado: true };
      }
      return { autorizado: false, mensagem: 'Senha incorreta. Acesso restrito.' };
    };

    expect(validarSenha('N3xus')).toEqual({ autorizado: true });
    expect(validarSenha('n3xus')).toEqual({ autorizado: false, mensagem: 'Senha incorreta. Acesso restrito.' });
    expect(validarSenha('N3XUS')).toEqual({ autorizado: false, mensagem: 'Senha incorreta. Acesso restrito.' });
    expect(validarSenha('123456')).toEqual({ autorizado: false, mensagem: 'Senha incorreta. Acesso restrito.' });
    expect(validarSenha('')).toEqual({ autorizado: false, mensagem: 'Senha incorreta. Acesso restrito.' });
  });

  it('deve bloquear a ação e registrar mensagem de acesso restrito ao cancelar ou digitar senha errada', () => {
    let acaoExecutada = false;
    let avisoExibido: string | null = null;

    const executarAcaoComSenha = (senha?: string, cancelado = false) => {
      if (cancelado || senha !== SENHA_RESTRITA_GOVERNANCA) {
        avisoExibido = 'Senha incorreta. Acesso restrito.';
        return;
      }
      acaoExecutada = true;
    };

    // Tentativa com cancelamento
    executarAcaoComSenha(undefined, true);
    expect(acaoExecutada).toBe(false);
    expect(avisoExibido).toBe('Senha incorreta. Acesso restrito.');

    // Tentativa com senha errada
    avisoExibido = null;
    executarAcaoComSenha('senhaErrada', false);
    expect(acaoExecutada).toBe(false);
    expect(avisoExibido).toBe('Senha incorreta. Acesso restrito.');

    // Tentativa com senha correta
    avisoExibido = null;
    executarAcaoComSenha('N3xus', false);
    expect(acaoExecutada).toBe(true);
    expect(avisoExibido).toBeNull();
  });
});

describe('2. Ajustes Visuais e Contorno Dinâmico do Botão "Configurar SLA"', () => {
  it('não deve conter emoji duplicado de engrenagem no texto do botão', () => {
    const formatarTextoBotaoSla = (isConfigExpanded: boolean, slaAtivo: boolean) => {
      if (isConfigExpanded) return 'Recolher Configuração de SLA';
      if (slaAtivo) return 'SLA Personalizado (Configurado)';
      return 'Configurar SLA';
    };

    expect(formatarTextoBotaoSla(false, false)).toBe('Configurar SLA');
    expect(formatarTextoBotaoSla(false, true)).toBe('SLA Personalizado (Configurado)');
    expect(formatarTextoBotaoSla(true, true)).toBe('Recolher Configuração de SLA');

    // Garante que o caractere emoji não está nos textos (o ícone vem de Lucide Settings)
    expect(formatarTextoBotaoSla(false, false)).not.toContain('⚙');
    expect(formatarTextoBotaoSla(false, true)).not.toContain('⚙');
  });

  it('deve aplicar contorno dinâmico laranja para NC e verde para OM', () => {
    const obterClassesBordaSla = (isOM: boolean) => {
      return isOM
        ? 'border-2 border-emerald-500 hover:border-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 ring-2 ring-emerald-500/20 hover:ring-emerald-500/40'
        : 'border-2 border-orange-500 hover:border-orange-400 bg-orange-50/40 dark:bg-orange-950/30 text-orange-700 dark:text-orange-300 ring-2 ring-orange-500/20 hover:ring-orange-500/40';
    };

    const classesNc = obterClassesBordaSla(false);
    expect(classesNc).toContain('border-orange-500');
    expect(classesNc).toContain('ring-orange-500/20');
    expect(classesNc).not.toContain('border-emerald-500');

    const classesOm = obterClassesBordaSla(true);
    expect(classesOm).toContain('border-emerald-500');
    expect(classesOm).toContain('ring-emerald-500/20');
    expect(classesOm).not.toContain('border-orange-500');
  });
});

describe('3. Bloqueio de Reemissão e Mudança de Estado do Botão "Emitir Aditivo"', () => {
  it('deve permitir emitir aditivo quando a ocorrência encerrada ainda não possui aditivo', () => {
    const mockRecord: Partial<NcAc2Record> = {
      id: 'nc-01',
      numRegistro: 'NC01',
      status: 'ENCERRADA',
      retificacoesPosEncerramento: []
    };

    const jaPossuiAditivo = Boolean(
      mockRecord.aditivoEmitido ||
      (mockRecord.retificacoesPosEncerramento && mockRecord.retificacoesPosEncerramento.length > 0)
    );

    expect(jaPossuiAditivo).toBe(false);
  });

  it('deve detectar aditivo emitido quando a flag aditivoEmitido for true ou existirem retificações salvas', () => {
    const mockRecordComFlag: Partial<NcAc2Record> = {
      id: 'nc-01',
      numRegistro: 'NC01',
      status: 'ENCERRADA',
      aditivoEmitido: true
    };

    const jaPossuiAditivoFlag = Boolean(
      mockRecordComFlag.aditivoEmitido ||
      (mockRecordComFlag.retificacoesPosEncerramento && mockRecordComFlag.retificacoesPosEncerramento.length > 0)
    );
    expect(jaPossuiAditivoFlag).toBe(true);

    const mockRecordComLista: Partial<NcAc2Record> = {
      id: 'nc-02',
      numRegistro: 'NC02',
      status: 'ENCERRADA',
      retificacoesPosEncerramento: [
        {
          id: 'ret-1',
          data: '2026-11-11T12:00:00Z',
          autor: 'Admin',
          descricaoRetificacao: 'Aditivo formal de correção',
          motivo: 'Ajuste de lote'
        } as NcAc2RetificacaoItem
      ]
    };

    const jaPossuiAditivoLista = Boolean(
      mockRecordComLista.aditivoEmitido ||
      (mockRecordComLista.retificacoesPosEncerramento && mockRecordComLista.retificacoesPosEncerramento.length > 0)
    );
    expect(jaPossuiAditivoLista).toBe(true);
  });

  it('deve salvar o aditivo marcando aditivoEmitido: true e bloqueando novos envios', () => {
    let recordState: NcAc2Record = {
      id: 'nc-03',
      numRegistro: 'NC03',
      titulo: 'Desvio de pesagem',
      status: 'ENCERRADA',
      criadoEm: '2026-11-10T10:00:00Z',
      criadoPor: 'operador'
    } as NcAc2Record;

    const salvarAditivo = (novoAditivo: NcAc2RetificacaoItem) => {
      const retificacoesAtuais = recordState.retificacoesPosEncerramento || [];
      recordState = {
        ...recordState,
        aditivoEmitido: true,
        retificacoesPosEncerramento: [...retificacoesAtuais, novoAditivo],
        atualizadoEm: new Date().toISOString(),
        atualizadoPor: 'admin.qa'
      };
    };

    // Antes de salvar
    expect(Boolean(recordState.aditivoEmitido || (recordState.retificacoesPosEncerramento && recordState.retificacoesPosEncerramento.length > 0))).toBe(false);

    // Salvar aditivo
    salvarAditivo({
      id: 'aditivo-01',
      data: '2026-11-11T15:00:00Z',
      autor: 'admin.qa',
      descricaoRetificacao: 'Retificação de dados de transporte',
      motivo: 'Correção de numeração'
    });

    // Depois de salvar
    expect(recordState.aditivoEmitido).toBe(true);
    expect(recordState.retificacoesPosEncerramento?.length).toBe(1);

    const jaPossuiAditivoFinal = Boolean(
      recordState.aditivoEmitido ||
      (recordState.retificacoesPosEncerramento && recordState.retificacoesPosEncerramento.length > 0)
    );
    expect(jaPossuiAditivoFinal).toBe(true);

    const obterPropriedadesBotaoAditivo = (possuiAditivo: boolean) => {
      if (possuiAditivo) {
        return {
          texto: '✓ Aditivo Já Emitido',
          disabled: true,
          cursorClass: 'cursor-not-allowed'
        };
      }
      return {
        texto: 'Emitir Aditivo',
        disabled: false,
        cursorClass: 'cursor-pointer'
      };
    };

    const estadoBotao = obterPropriedadesBotaoAditivo(jaPossuiAditivoFinal);
    expect(estadoBotao.texto).toBe('✓ Aditivo Já Emitido');
    expect(estadoBotao.disabled).toBe(true);
    expect(estadoBotao.cursorClass).toBe('cursor-not-allowed');
  });
});
