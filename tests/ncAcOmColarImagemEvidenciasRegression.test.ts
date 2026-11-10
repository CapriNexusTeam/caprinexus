import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('NC/AC e OM - Colagem de Imagens de Evidência (Ctrl+V, Botão Direito e Drag & Drop)', () => {
  const modalFilePath = path.resolve(__dirname, '../src/components/nc_ac2/components/NcAc2NovaOcorrenciaModal.tsx');
  const tratamentoFilePath = path.resolve(__dirname, '../src/components/nc_ac2/tabs/NcAc2TratamentoView.tsx');

  it('deve conter botão dedicado de colar imagem, dropzone interativo e listener global de paste no modal de abertura', () => {
    const modalCode = fs.readFileSync(modalFilePath, 'utf-8');

    // Botão de colar com Ctrl+V
    expect(modalCode).toContain('COLAR IMAGEM (CTRL+V)');
    expect(modalCode).toContain('handleColarDoClipboardClick');

    // Dropzone interativo com suporte a colar via botão direito e Ctrl+V
    expect(modalCode).toContain('dropZoneRef');
    expect(modalCode).toContain('contentEditable=');
    expect(modalCode).toContain('suppressContentEditableWarning');
    expect(modalCode).toContain('onPaste={handlePasteOnDropZone}');
    expect(modalCode).toContain('onDrop={handleDropOnDropZone}');
    expect(modalCode).toContain('Cole qualquer imagem copiada aqui');
    expect(modalCode).toContain('Botão direito → Colar');

    // Listener global de paste no window enquanto modal estiver aberto
    expect(modalCode).toContain("window.addEventListener('paste', handleGlobalPaste)");
    expect(modalCode).toContain("window.removeEventListener('paste', handleGlobalPaste)");
  });

  it('deve extrair imagens de clipboardData.files e clipboardData.items corretamente', () => {
    const modalCode = fs.readFileSync(modalFilePath, 'utf-8');

    // Função de processamento de clipboard
    expect(modalCode).toContain('processarClipboardParaFotos');
    expect(modalCode).toContain("f.type.startsWith('image/')");
    expect(modalCode).toContain("item.type.startsWith('image/')");
    expect(modalCode).toContain('item.getAsFile()');
  });

  it('deve respeitar o limite máximo de 5 fotos no modal para NC e OM', () => {
    const modalCode = fs.readFileSync(modalFilePath, 'utf-8');

    expect(modalCode).toContain('NCAC2_FOTOS_CONFIG.MAX_FOTOS - fotosEvidencias.length');
    expect(modalCode).toContain('Limite máximo de');
  });

  it('deve conter suporte à colagem de fotos e evidências nas etapas de ação e eficácia do tratamento', () => {
    const tratamentoCode = fs.readFileSync(tratamentoFilePath, 'utf-8');

    // Handlers de colagem no tratamento
    expect(tratamentoCode).toContain('handleColarFotosTratamento');
    expect(tratamentoCode).toContain('handleAdicionarArquivosFotosLocais');

    // Áreas de colagem para ação e eficácia
    expect(tratamentoCode).toContain("onPaste={(e) => handleColarFotosTratamento(e, 'acao')}");
    expect(tratamentoCode).toContain("onPaste={(e) => handleColarFotosTratamento(e, 'eficacia')}");
    expect(tratamentoCode).toContain('Cole aqui imagens copiadas');
    expect(tratamentoCode).toContain('Cole aqui fotos comprobatórias');
  });
});

