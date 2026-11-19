import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NcAc2Record, NcAc2EvidenciaItem } from '../src/types/ncAc2Types';
import { generateNcAc2DossiePdf } from '../src/services/ncAc2PdfGenerator';
import { uploadNcAc2ArquivoEvidencia, deleteNcAc2ArquivoEvidencia } from '../src/services/ncAc2Data';

test('1. Tipagem e Modelo de Dados: Suporte a Evidências Internas e Externas (Prova e Contraprova)', () => {
  const evidInterna: NcAc2EvidenciaItem = {
    id: 'evid-int-1',
    etapa: 'investigacao',
    autor: 'Auditor Qualidade',
    dataHora: '2026-11-19T10:00:00Z',
    finalidade: 'Evidência Interna (cumprimento e protocolos)',
    urlOuDescricao: 'https://storage.googleapis.com/test/evid1.jpg',
    nomeArquivo: 'protocolo_interno.jpg',
    tipoArquivo: 'image/jpeg',
    tipoEvidencia: 'interna',
    formato: 'imagem'
  };

  const evidExterna: NcAc2EvidenciaItem = {
    id: 'evid-ext-1',
    etapa: 'investigacao',
    autor: 'Transportadora Parceira',
    dataHora: '2026-11-19T11:00:00Z',
    finalidade: 'Evidência Externa (justificativa e contraprova)',
    urlOuDescricao: 'https://storage.googleapis.com/test/laudo_externo.pdf',
    nomeArquivo: 'laudo_contraprova.pdf',
    tipoArquivo: 'application/pdf',
    tipoEvidencia: 'externa',
    formato: 'pdf'
  };

  const mockRecord: NcAc2Record = {
    id: 'NC-2026-999',
    numRegistro: 'NC-2026-999',
    tipo: 'NC',
    dataAbertura: '2026-11-19',
    emitente: 'João Operador',
    departamento: 'Qualidade',
    origem: 'Interno',
    gravidade: 'Média',
    descricaoDesvio: 'Desvio teste de embalagem',
    acaoImediataContencao: 'Segregar lote',
    workflowStage: 'investigacao',
    statusGeral: 'Em Andamento',
    status: 'EM INVESTIGAÇÃO',
    ishikawa: {
      metodo: [],
      maquina: [],
      maoDeObra: [],
      material: [],
      medicao: [],
      meioAmbiente: [],
      causaRaizConclusiva: 'Falha no processo'
    },
    fmea: [],
    planos5W2H: [],
    eficacia: { status: 'Pendente' },
    evidencias: [evidInterna, evidExterna],
    evidenciasInternas: [evidInterna],
    evidenciasExternas: [evidExterna],
    evidencias_internas: [evidInterna],
    evidencias_externas: [evidExterna]
  };

  assert.strictEqual(mockRecord.evidenciasInternas?.length, 1);
  assert.strictEqual(mockRecord.evidenciasExternas?.length, 1);
  assert.strictEqual(mockRecord.evidenciasInternas?.[0].formato, 'imagem');
  assert.strictEqual(mockRecord.evidenciasExternas?.[0].formato, 'pdf');
  assert.strictEqual(mockRecord.evidencias_internas?.[0].tipoEvidencia, 'interna');
  assert.strictEqual(mockRecord.evidencias_externas?.[0].tipoEvidencia, 'externa');
});

test('2. Funções de Upload e Remoção de Evidências exportadas corretamente', () => {
  assert.strictEqual(typeof uploadNcAc2ArquivoEvidencia, 'function');
  assert.strictEqual(typeof deleteNcAc2ArquivoEvidencia, 'function');
});

test('3. Regras de Permissão e Bloqueio de Edição por Responsabilidade e Status', () => {
  // Simulação da lógica de governança
  function avaliarPermissoes(record: Partial<NcAc2Record>, usuario: { nome: string; id?: string; email?: string; isAdmin?: boolean }) {
    const isAdmin = Boolean(usuario.isAdmin);
    const currentUserName = usuario.nome;

    const isEmitente = Boolean(
      (record.opened_by_user_id && usuario.id && String(record.opened_by_user_id) === String(usuario.id)) ||
      (record.opened_by_name && currentUserName && record.opened_by_name.trim().toLowerCase() === currentUserName.trim().toLowerCase()) ||
      (record.emitente && currentUserName && record.emitente.trim().toLowerCase() === currentUserName.trim().toLowerCase())
    );

    const isResponsavelTratamento = Boolean(
      (record.responsavelTratamento && currentUserName && record.responsavelTratamento.trim().toLowerCase() === currentUserName.trim().toLowerCase()) ||
      (record.assigned_user_name && currentUserName && record.assigned_user_name.trim().toLowerCase() === currentUserName.trim().toLowerCase()) ||
      (record.assigned_user_id && usuario.id && String(record.assigned_user_id) === String(usuario.id)) ||
      (record.responsavelEtapaAtual && currentUserName && record.responsavelEtapaAtual.trim().toLowerCase() === currentUserName.trim().toLowerCase())
    );

    const isEncerrada = record.status === 'ENCERRADA' || record.workflowStage === 'encerrada';
    const podeEditarAbertura = !isEncerrada && (isAdmin || isEmitente);
    const semResponsavelAtribuido = !record.responsavelTratamento && !record.assigned_user_id && !record.assigned_user_name;
    const podeEditarTratamento = !isEncerrada && (isAdmin || isResponsavelTratamento || semResponsavelAtribuido);

    return { isEncerrada, podeEditarAbertura, podeEditarTratamento, isEmitente, isResponsavelTratamento };
  }

  const ncAberta: Partial<NcAc2Record> = {
    status: 'EM INVESTIGAÇÃO',
    workflowStage: 'investigacao',
    emitente: 'Alice Criadora',
    opened_by_name: 'Alice Criadora',
    responsavelTratamento: 'Bob Tratador'
  };

  // Alice (criadora da NC)
  const permAlice = avaliarPermissoes(ncAberta, { nome: 'Alice Criadora' });
  assert.strictEqual(permAlice.podeEditarAbertura, true, 'Criador pode editar abertura');
  assert.strictEqual(permAlice.podeEditarTratamento, false, 'Criador não pode editar tratamento se não for o tratador');

  // Bob (tratador da NC)
  const permBob = avaliarPermissoes(ncAberta, { nome: 'Bob Tratador' });
  assert.strictEqual(permBob.podeEditarAbertura, false, 'Tratador não pode editar dados de abertura se não for o criador');
  assert.strictEqual(permBob.podeEditarTratamento, true, 'Tratador pode editar tratamento');

  // Charlie (terceiro usuário sem papel de abertura ou tratamento)
  const permCharlie = avaliarPermissoes(ncAberta, { nome: 'Charlie Visitante' });
  assert.strictEqual(permCharlie.podeEditarAbertura, false, 'Usuário comum não pode editar abertura');
  assert.strictEqual(permCharlie.podeEditarTratamento, false, 'Usuário comum não pode editar tratamento');

  // Admin
  const permAdmin = avaliarPermissoes(ncAberta, { nome: 'Wilian Admin', isAdmin: true });
  assert.strictEqual(permAdmin.podeEditarAbertura, true, 'Admin pode editar abertura');
  assert.strictEqual(permAdmin.podeEditarTratamento, true, 'Admin pode editar tratamento');

  // NC Encerrada / Fechada: NINGUÉM pode editar
  const ncEncerrada: Partial<NcAc2Record> = {
    ...ncAberta,
    status: 'ENCERRADA',
    workflowStage: 'encerrada'
  };
  const permAliceEncerrada = avaliarPermissoes(ncEncerrada, { nome: 'Alice Criadora' });
  assert.strictEqual(permAliceEncerrada.podeEditarAbertura, false, 'Ninguém pode editar abertura quando encerrada');
  assert.strictEqual(permAliceEncerrada.podeEditarTratamento, false, 'Ninguém pode editar tratamento quando encerrada');

  const permBobEncerrada = avaliarPermissoes(ncEncerrada, { nome: 'Bob Tratador' });
  assert.strictEqual(permBobEncerrada.podeEditarTratamento, false, 'Tratador bloqueado quando encerrada');

  const permAdminEncerrada = avaliarPermissoes(ncEncerrada, { nome: 'Wilian Admin', isAdmin: true });
  assert.strictEqual(permAdminEncerrada.podeEditarAbertura, false, 'Admin bloqueado para edição direta em NC encerrada');
  assert.strictEqual(permAdminEncerrada.podeEditarTratamento, false, 'Admin bloqueado para edição direta em NC encerrada');
});

test('4. Geração de Relatório PDF com Evidências da Investigação (Internas e Externas)', async () => {
  const mockRecord: NcAc2Record = {
    id: 'NC-2026-PDF-01',
    numRegistro: 'NC-2026-001',
    tipo: 'NC',
    dataAbertura: '2026-11-19',
    emitente: 'Auditoria Qualidade',
    departamento: 'Qualidade',
    origem: 'Interno',
    gravidade: 'Alta',
    descricaoDesvio: 'Identificado desvio de umidade no lote de café.',
    acaoImediataContencao: 'Segregação do lote no armazém.',
    workflowStage: 'investigacao',
    statusGeral: 'Em Andamento',
    status: 'EM INVESTIGAÇÃO',
    ishikawa: {
      metodo: ['Procedimento desatualizado'],
      maquina: [],
      maoDeObra: [],
      material: ['Sacas sem barreira de vapor'],
      medicao: [],
      meioAmbiente: [],
      causaRaizConclusiva: 'Infiltração de umidade por embalagem inadequada'
    },
    fmea: [],
    planos5W2H: [
      {
        id: 'acao-1',
        what: 'Substituição das sacarias por embalagens herméticas',
        why: 'Evitar ganho de umidade',
        where: 'Armazém 02',
        whenStart: '2026-11-20',
        whenDeadline: '2026-11-25',
        who: 'Encarregado Armazém',
        how: 'Trocar lote para Big Bags com liner',
        howMuch: 1200,
        priority: 'Alta',
        status: 'Em Andamento'
      }
    ],
    eficacia: { status: 'Pendente' },
    evidenciasInternas: [
      {
        id: 'evid-int-pdf-1',
        etapa: 'investigacao',
        autor: 'Qualidade Interna',
        dataHora: '2026-11-19T08:00:00Z',
        finalidade: 'Evidência Interna (cumprimento e protocolos)',
        urlOuDescricao: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
        nomeArquivo: 'medicao_umidade.png',
        tipoArquivo: 'image/png',
        tipoEvidencia: 'interna',
        formato: 'imagem'
      }
    ],
    evidenciasExternas: [
      {
        id: 'evid-ext-pdf-1',
        etapa: 'investigacao',
        autor: 'Laboratório Externo',
        dataHora: '2026-11-19T09:30:00Z',
        finalidade: 'Evidência Externa (justificativa e contraprova)',
        urlOuDescricao: 'https://caprinexus.app/docs/contraprova_lab.pdf',
        nomeArquivo: 'contraprova_laudo_lab.pdf',
        tipoArquivo: 'application/pdf',
        tamanhoBytes: 45000,
        tipoEvidencia: 'externa',
        formato: 'pdf'
      }
    ]
  };

  const pdf = await generateNcAc2DossiePdf(mockRecord);
  assert.ok(pdf, 'O PDF deve ser gerado com sucesso');
  const pageCount = pdf.internal.pages.length - 1;
  assert.ok(pageCount >= 1, `O PDF deve conter pelo menos 1 página (gerou ${pageCount})`);
});

test('5. Sanitização de Evidências no Firestore para evitar estouro do limite de 1MB', () => {
  // Simulação da lógica de sanitização aplicada em syncNcAc2ToFirestore
  const largeBase64 = 'data:image/png;base64,' + 'A'.repeat(80000);
  const itemInterno: NcAc2EvidenciaItem = {
    id: 'evid-1',
    nomeArquivo: 'foto_pesada.png',
    urlOuDescricao: largeBase64,
    dataUrl: largeBase64,
    tipoEvidencia: 'interna',
    formato: 'imagem'
  };

  const sanitizeEvidencias = (list?: NcAc2EvidenciaItem[]) => {
    if (!Array.isArray(list)) return [];
    return list.map(item => {
      const copy = { ...item };
      delete (copy as any).dataUrl;
      if (typeof copy.urlOuDescricao === 'string' && copy.urlOuDescricao.startsWith('data:') && copy.urlOuDescricao.length > 50000) {
        copy.urlOuDescricao = copy.storagePath || `firestore:nc_ac2_evidencias/mock_${copy.id}`;
      }
      return copy;
    });
  };

  const sanitized = sanitizeEvidencias([itemInterno]);
  assert.strictEqual(sanitized.length, 1);
  assert.strictEqual((sanitized[0] as any).dataUrl, undefined, 'dataUrl grande deve ser removido');
  assert.ok(!sanitized[0].urlOuDescricao?.startsWith('data:'), 'urlOuDescricao não pode reter base64 gigante que estoure o limite de 1MB do Firestore');
});

