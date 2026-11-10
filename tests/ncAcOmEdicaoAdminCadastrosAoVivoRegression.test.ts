import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('NC/AC E OM — Edição por Administrador, Cadastros ao Vivo e Ações 5W2H', () => {
  const tratamentoViewPath = path.resolve(__dirname, '../src/components/nc_ac2/tabs/NcAc2TratamentoView.tsx');
  const moduleViewPath = path.resolve(__dirname, '../src/components/nc_ac2/NcAc2ModuleView.tsx');

  const tratamentoSource = fs.readFileSync(tratamentoViewPath, 'utf-8');
  const moduleSource = fs.readFileSync(moduleViewPath, 'utf-8');

  it('deve repassar setores, locais e origens dinâmicos de NcAc2ModuleView para NcAc2TratamentoView', () => {
    expect(moduleSource).toMatch(/<NcAc2TratamentoView[\s\S]*?setores=\{setores\}[\s\S]*?locais=\{locais\}[\s\S]*?origens=\{origens\}/);
  });

  it('deve aceitar as props de cadastros dinâmicos em NcAc2TratamentoViewProps', () => {
    expect(tratamentoSource).toContain('setores?: NcAc2Setor[];');
    expect(tratamentoSource).toContain('locais?: NcAc2Local[];');
    expect(tratamentoSource).toContain('origens?: NcAc2OrigemItem[];');
  });

  it('deve escutar o evento capri_ncac2_cadastros_updated para sincronização ao vivo', () => {
    expect(tratamentoSource).toContain('capri_ncac2_cadastros_updated');
    expect(tratamentoSource).toMatch(/window\.addEventListener\(['"]capri_ncac2_cadastros_updated['"]/);
  });

  it('deve derivar Origens, Locais e Setores das listas dinâmicas de Cadastros', () => {
    expect(tratamentoSource).toContain('liveOrigens');
    expect(tratamentoSource).toContain('liveLocais');
    expect(tratamentoSource).toContain('liveSetores');
    expect(tratamentoSource).toContain('etapa1OrigensLista');
    expect(tratamentoSource).toContain('etapa1LocaisLista');
    expect(tratamentoSource).toContain('setoresDisponiveisLista');
  });

  it('deve renderizar Local Específico como lista suspensa (select) consumindo locais ao vivo', () => {
    expect(tratamentoSource).toMatch(/Local Específico[\s\S]*?etapa1LocaisLista\.map/);
  });

  it('deve permitir que o Administrador edite o Setor Emitente enquanto a ocorrência estiver aberta', () => {
    expect(tratamentoSource).toMatch(/isAdmin\s*&&\s*statusAtual\s*!==\s*['"]ENCERRADA['"][\s\S]*?setorEmitenteTemp/);
    expect(tratamentoSource).toMatch(/setoresDisponiveisLista\.map/);
  });

  it('deve consumir setores ao vivo no Setor Destinatário e não depender do array estático hardcoded', () => {
    // Setor Destinatário deve mapear sobre setoresDisponiveisLista
    expect(tratamentoSource).toMatch(/Setor Destinatário[\s\S]*?setoresDisponiveisLista\.map/);
  });

  it('deve exibir campos como estáticos quando a ocorrência estiver ENCERRADA', () => {
    expect(tratamentoSource).toMatch(/statusAtual\s*===\s*['"]ENCERRADA['"]/);
    // Setor Destinatário estático após encerramento
    expect(tratamentoSource).toMatch(/statusAtual\s*!==\s*['"]ENCERRADA['"][\s\S]*?<select[\s\S]*?setorDestinoTemp[\s\S]*?:[\s\S]*?<div[^>]*>[\s\S]*?record\.setorDestino/);
  });

  it('deve incluir botão de edição com ícone Pencil nos cards de ação 5W2H', () => {
    expect(tratamentoSource).toContain('handleAbrirEditarAcao');
    expect(tratamentoSource).toMatch(/<Pencil\s+className=["']w-4 h-4["']/);
  });

  it('deve permitir edição completa de ações 5W2H através do modal com suporte a prioridade e status', () => {
    expect(tratamentoSource).toContain('acaoEditandoId');
    expect(tratamentoSource).toContain('acaoStatusTemp');
    expect(tratamentoSource).toContain('acaoPriority');
    expect(tratamentoSource).toMatch(/Editar Ação 5W2H/);
  });
});

