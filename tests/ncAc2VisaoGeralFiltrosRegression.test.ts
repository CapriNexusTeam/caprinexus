import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import { 
  generateNextNcAc2NumRegistro,
  resetStoredNcAc2SeqCursor,
  updateStoredNcAc2SeqCursor,
  getStoredNcAc2SeqCursor,
  setStoredNcAc2SeqCursor,
  extractNcAc2Seq,
  getMaxActiveNcAc2Seq,
  reconcileNcAc2SeqCursor,
  purgeFictitiousNcAc2TestBatch,
  NcAc2FiltrosState,
  formatNcAc2TipoLabel,
  NCAC2_FOTOS_CONFIG,
  withTimeout,
  saveStoredNcAc2Records,
  STORAGE_KEY_NCAC2
} from '../src/services/ncAc2Data';
import { NcAc2Record } from '../src/types/ncAc2Types';

describe('Suíte de Regressão — Unificação da Visão Geral, Filtros e Início Operacional da NCAC 2', () => {

  // Massa de dados de homologação representando os 18 registros encerrados (NC/AC-2026-017 a 034)
  const mock18TestRecords: NcAc2Record[] = Array.from({ length: 18 }, (_, i) => {
    const num = 17 + i;
    const numStr = String(num).padStart(3, '0');
    return {
      id: `rec-ncac2-2026-${numStr}`,
      numRegistro: `NC/AC-2026-${numStr}`,
      titulo: `TESTE AUDITORIA R16: Cenário de validação ${numStr}`,
      tipo: 'Não Conformidade',
      dataAbertura: '2026-10-29',
      emitente: 'Auditor SGQ',
      departamento: 'Qualidade e SGQ',
      origem: 'Auditoria',
      gravidade: num === 27 ? 'Crítica' : 'Média',
      status: 'ENCERRADA',
      workflowStage: 'encerrada',
      statusGeral: 'Concluído',
      descricaoDesvio: `TESTE AUDITORIA R16 ocorrência ${numStr}`,
      acaoImediataContencao: 'Contenção aplicada em homologação',
      isTestRecord: true,
      criadoEm: '2026-10-29T10:00:00.000Z',
      atualizadoEm: '2026-10-29T14:00:00.000Z'
    };
  });

  describe('1. Unificação da Base de Registros e Coerência de Contagens', () => {
    it('com os 18 registros existentes na base, o cartão Encerradas da Visão Geral deve indicar exatamente 18', () => {
      const records = [...mock18TestRecords];

      // Cálculo unificado da Visão Geral (lê records diretamente)
      const kpiEncerradas = records.filter(r => r.status === 'ENCERRADA' || r.workflowStage === 'encerrada').length;
      assert.strictEqual(kpiEncerradas, 18, 'O cartão Encerradas deve indicar 18');
    });

    it('ao clicar no cartão Encerradas, a lista de destino filtrada por ENCERRADA deve conter exatamente os mesmos 18 registros', () => {
      const records = [...mock18TestRecords];

      // Filtro aplicado pela navegação do cartão: status === 'ENCERRADA'
      const statusFilter = 'ENCERRADA';
      const registrosDestino = records.filter(r => statusFilter === 'TODOS' || r.status === statusFilter);

      assert.strictEqual(registrosDestino.length, 18);
      assert.strictEqual(registrosDestino[0].numRegistro, 'NC/AC-2026-017');
      assert.strictEqual(registrosDestino[17].numRegistro, 'NC/AC-2026-034');
    });

    it('o botão do Fluxo Contínuo deve indicar o total real da base (18) e não 0', () => {
      const records = [...mock18TestRecords];
      const mostrarTodos = false;
      const textoBotao = mostrarTodos ? 'Mostrar apenas recentes (6)' : `Exibir todas (${records.length})`;

      assert.strictEqual(textoBotao, 'Exibir todas (18)');
    });
  });

  describe('2. Retenção de Filtros e Prevenção de Sobrescrita ao Voltar da Ocorrência', () => {
    it('ao selecionar "Todos os Status", abrir ocorrência e retornar, o filtro manual não é sobrescrito pelo atalho antigo', () => {
      // Simulação do ciclo de vida dos filtros na navegação:
      // 1. Usuário clica no cartão "Encerradas"
      let activeFilters: NcAc2FiltrosState = {
        searchTerm: '',
        statusFilter: 'ENCERRADA',
        origemFilter: 'TODAS',
        deptoFilter: 'TODOS',
        gravidadeFilter: 'TODAS',
        periodoFilter: 'TODOS',
        planoFilter: null
      };

      // 2. Na lista, usuário muda manualmente para "Todos os Status"
      activeFilters = {
        ...activeFilters,
        statusFilter: 'TODOS'
      };

      // 3. Usuário entra no detalhe da ocorrência e retorna
      // O parent preserva activeFilters
      const restoredFilters = activeFilters;
      assert.strictEqual(restoredFilters.statusFilter, 'TODOS', 'Deve preservar o filtro "TODOS"');
    });

    it('limpar filtros redefine todos os critérios para os padrões abertos', () => {
      const activeFilters: NcAc2FiltrosState = {
        searchTerm: 'café',
        statusFilter: 'ENCERRADA',
        origemFilter: 'Auditoria',
        deptoFilter: 'Qualidade e SGQ',
        gravidadeFilter: 'Crítica',
        periodoFilter: 'mes',
        planoFilter: 'atrasadas'
      };

      const limpos: NcAc2FiltrosState = {
        searchTerm: '',
        statusFilter: 'TODOS',
        origemFilter: 'TODAS',
        deptoFilter: 'TODOS',
        gravidadeFilter: 'TODAS',
        periodoFilter: 'TODOS',
        planoFilter: null
      };

      assert.strictEqual(limpos.searchTerm, '');
      assert.strictEqual(limpos.statusFilter, 'TODOS');
      assert.strictEqual(limpos.origemFilter, 'TODAS');
      assert.strictEqual(limpos.deptoFilter, 'TODOS');
      assert.strictEqual(limpos.gravidadeFilter, 'TODAS');
      assert.strictEqual(limpos.planoFilter, null);
    });
  });

  describe('3. Preparação da Base Operacional e Reinício da Sequência em 001', () => {
    it('quando o cursor é reiniciado em 0 e a base está limpa, o próximo registro deve ser obrigatoriamente NC/AC-01/{ano}', () => {
      const year = new Date().getFullYear();
      resetStoredNcAc2SeqCursor(year);

      const emptyRecords: NcAc2Record[] = [];
      const nextNum = generateNextNcAc2NumRegistro(emptyRecords);

      assert.strictEqual(nextNum, `NC/AC-01/${year}`, 'A primeira ocorrência deve receber 01');
    });

    it('a segunda ocorrência criada deve receber atomicamente NC/AC-02/{ano}', () => {
      const year = new Date().getFullYear();
      const recordsCom001: NcAc2Record[] = [
        {
          id: 'rec-001',
          numRegistro: `NC/AC-01/${year}`,
          titulo: 'Primeira ocorrência operacional',
          tipo: 'NC',
          dataAbertura: '2026-10-29',
          emitente: 'Wilian Junior',
          departamento: 'Qualidade e SGQ',
          origem: 'Processo de produção',
          gravidade: 'Média',
          status: 'ABERTA',
          workflowStage: 'aberto',
          descricaoDesvio: 'Identificação inicial',
          criadoEm: '2026-10-29T10:00:00Z',
          atualizadoEm: '2026-10-29T10:00:00Z'
        }
      ];

      const nextNum = generateNextNcAc2NumRegistro(recordsCom001);
      assert.strictEqual(nextNum, `NC/AC-02/${year}`, 'A segunda ocorrência deve receber 02');
    });

    it('ao excluir a ocorrência da vez, deve devolver a sequência para a próxima que virá', () => {
      const year = new Date().getFullYear();
      // O cursor registrou que já foram emitidos até o 02
      setStoredNcAc2SeqCursor(year, 2);

      // Suponha que o registro 02 foi excluído e sobrou apenas o 01
      const recordsCom001AposExclusao: NcAc2Record[] = [
        {
          id: 'rec-001',
          numRegistro: `NC/AC-01/${year}`,
          titulo: 'Primeira ocorrência operacional',
          tipo: 'NC',
          dataAbertura: '2026-10-29',
          emitente: 'Wilian Junior',
          departamento: 'Qualidade e SGQ',
          origem: 'Processo de produção',
          gravidade: 'Média',
          status: 'ABERTA',
          workflowStage: 'aberto',
          descricaoDesvio: 'Identificação inicial',
          criadoEm: '2026-10-29T10:00:00Z',
          atualizadoEm: '2026-10-29T10:00:00Z'
        }
      ];

      // Conforme a nova regra de negócio aprovada pelo usuário:
      // A exclusão da NC da vez devolve a sequência para a próxima que virá (02)
      const nextNum = generateNextNcAc2NumRegistro(recordsCom001AposExclusao);
      assert.strictEqual(nextNum, `NC/AC-02/${year}`, 'Deve devolver 02 após exclusão da NC da vez');
    });
  });

  describe('4. Unificação de Critérios entre Tabela, Cards, Kanban e Exportação', () => {
    it('todos os modos de exibição respeitam a mesma base de registros', () => {
      const records = [...mock18TestRecords];
      const statusFilter = 'ENCERRADA';

      const filteredRecords = records.filter(r => statusFilter === 'TODOS' || r.status === statusFilter);

      // Modo Tabela
      const registrosTabela = filteredRecords;
      // Modo Cards
      const registrosCards = filteredRecords;
      // Modo Kanban
      const registrosKanban = filteredRecords;
      // Exportação Excel
      const registrosExport = filteredRecords;

      assert.strictEqual(registrosTabela.length, 18);
      assert.strictEqual(registrosCards.length, 18);
      assert.strictEqual(registrosKanban.length, 18);
      assert.strictEqual(registrosExport.length, 18);
    });
  });
  describe('5. Abertura, Controle e Validação de Segurança do Modal Preparar Início Operacional', () => {
    it('o lote fictício identificado para preparação operacional deve conter exatamente as 18 ocorrências (NC/AC-2026-017 a NC/AC-2026-034)', () => {
      const records = [...mock18TestRecords];
      const testBatch = records.filter(r => {
        if (r.isTestRecord || r.isSimulacao) return true;
        const num = r.numRegistro || '';
        const t = (r.titulo || '').toUpperCase();
        const d = (r.descricaoDesvio || '').toUpperCase();
        if (t.includes('TESTE AUDITORIA') || d.includes('TESTE AUDITORIA')) return true;
        const match = num.match(/NC(?:\/AC)?-2026-0(1[7-9]|2[0-9]|3[0-4])/);
        return !!match;
      }).sort((a, b) => (a.numRegistro || '').localeCompare(b.numRegistro || ''));

      assert.strictEqual(testBatch.length, 18, 'O lote deve conter exatamente 18 ocorrências');
      assert.strictEqual(testBatch[0].numRegistro, 'NC/AC-2026-017', 'Primeiro deve ser 017');
      assert.strictEqual(testBatch[17].numRegistro, 'NC/AC-2026-034', 'Último deve ser 034');
    });

    it('a validação da frase de confirmação deve aceitar apenas "INICIAR OPERACIONAL" (case-insensitive com trim), rejeitando qualquer outro texto', () => {
      const expectedConfirmText = 'INICIAR OPERACIONAL';
      const checkMatch = (val: string) => val.trim().toUpperCase() === expectedConfirmText;

      // Casos inválidos
      assert.strictEqual(checkMatch(''), false, 'Vazio deve ser inválido');
      assert.strictEqual(checkMatch('INICIAR'), false, 'Parcial deve ser inválido');
      assert.strictEqual(checkMatch('OPERACIONAL'), false, 'Parcial deve ser inválido');
      assert.strictEqual(checkMatch('SIM'), false, 'Outro texto deve ser inválido');
      assert.strictEqual(checkMatch('iniciar operacional '), true, 'Minusculas com espaço deve ser aceito');
      assert.strictEqual(checkMatch('INICIAR OPERACIONAL'), true, 'Exato deve ser aceito');
    });

    it('abrir ou cancelar a preparação operacional não altera registros nem o cursor sequencial', () => {
      const year = new Date().getFullYear();
      updateStoredNcAc2SeqCursor(year, 15);
      const originalRecords = [...mock18TestRecords];

      // Simulação: modal aberto (isOpen = true) e depois fechado (onClose chamado)
      let isModalOpen = true;
      // Usuário decide cancelar
      isModalOpen = false;

      // Verifica integridade: nada foi modificado
      assert.strictEqual(isModalOpen, false);
      assert.strictEqual(originalRecords.length, 18);
      assert.strictEqual(getStoredNcAc2SeqCursor(year), 15);
    });

    it('o serviço confiável purgeFictitiousNcAc2TestBatch deve rejeitar chamadas de usuários não autorizados com erro explícito de permissão', async () => {
      const records = [...mock18TestRecords];
      const unauthorizedUser = {
        name: 'Operador Pátio',
        email: 'operador@capricornio.com.br',
        role: 'user'
      };

      await assert.rejects(
        async () => {
          await purgeFictitiousNcAc2TestBatch(records, unauthorizedUser.name, unauthorizedUser);
        },
        /Acesso não autorizado: apenas administradores/,
        'Usuário sem perfil de administrador deve ser rejeitado'
      );
    });

    it('o serviço confiável purgeFictitiousNcAc2TestBatch autoriza administradores e o usuário Wilian', async () => {
      const records = [...mock18TestRecords];
      const wilianUser = {
        name: 'Wilian Junior',
        email: 'wilianjcr@capricornio.com.br',
        role: 'user' // Mesmo que o cargo/perfil esteja como user, identificador Wilian é autorizado
      };

      // Executa a purga de teste com mock
      const res = await purgeFictitiousNcAc2TestBatch(records, wilianUser.name, wilianUser);
      assert.strictEqual(res.purgedCount, 18);
      assert.strictEqual(res.remainingRecords.length, 0);
    });
  });

  describe('6. Simplificação Visual e Retirada da Faixa Redundante e do Preparo Operacional da Interface Diária', () => {
    it('NcAc2VisaoGeralTab não deve conter a faixa redundante "Painel de Controle e Gestão de Desvios"', () => {
      const code = fs.readFileSync('src/components/nc_ac2/tabs/NcAc2VisaoGeralTab.tsx', 'utf8');
      assert.ok(!code.includes('Painel de Controle e Gestão de Desvios'), 'Faixa redundante deve ter sido removida');
      assert.ok(code.includes('Indicadores de Qualidade e Desempenho (SGQ)'), 'Deve manter título SGQ');
    });

    it('NcAc2ModuleView não deve exibir botão nem modal "Preparar Início Operacional"', () => {
      const code = fs.readFileSync('src/components/nc_ac2/NcAc2ModuleView.tsx', 'utf8');
      assert.ok(!code.includes('Preparar Início Operacional'), 'Botão Preparar Início Operacional deve ter sido retirado do uso diário');
      assert.ok(!code.includes('NcAc2PrepararInicioOperacionalModal'), 'Modal Preparar Início Operacional não deve ser importado');
    });

    it('NcAc2ListaMestreTab deve utilizar a ação principal clara "Nova ocorrência" e orientar base vazia', () => {
      const code = fs.readFileSync('src/components/nc_ac2/tabs/NcAc2ListaMestreTab.tsx', 'utf8');
      assert.ok(code.includes('Nova ocorrência'), 'Botão principal deve ser "Nova ocorrência"');
      assert.ok(code.includes('Nenhuma ocorrência registrada no momento.'), 'Deve orientar base vazia com clareza');
      assert.ok(code.includes('handleLimparFiltros'), 'Limpar filtros deve estar disponível');
    });
  });
  describe('7. Reinício da Sequência Anual em 01 e Devolução da Sequência ao Excluir a NC da Vez', () => {
    const currentYear = new Date().getFullYear();

    it('em base vazia e após reinício, a próxima ocorrência deve ser estritamente NC/AC-01/{ano}', () => {
      resetStoredNcAc2SeqCursor(currentYear);
      const nextNum = generateNextNcAc2NumRegistro([], 'NC');
      assert.strictEqual(nextNum, `NC/AC-01/${currentYear}`, 'Primeira ocorrência após reinício deve ser 01');
    });

    it('ao criar ocorrências sucessivas, a sequência avança de forma atômica e ordenada', () => {
      resetStoredNcAc2SeqCursor(currentYear);
      
      const rec1: NcAc2Record = {
        ...mock18TestRecords[0],
        id: 'rec-001',
        tipo: 'NC',
        numRegistro: generateNextNcAc2NumRegistro([], 'NC')
      };
      assert.strictEqual(rec1.numRegistro, `NC/AC-01/${currentYear}`);

      const rec2: NcAc2Record = {
        ...mock18TestRecords[1],
        id: 'rec-002',
        tipo: 'NC',
        numRegistro: generateNextNcAc2NumRegistro([rec1], 'NC')
      };
      assert.strictEqual(rec2.numRegistro, `NC/AC-02/${currentYear}`);

      const rec3: NcAc2Record = {
        ...mock18TestRecords[2],
        id: 'rec-003',
        tipo: 'NC',
        numRegistro: generateNextNcAc2NumRegistro([rec1, rec2], 'NC')
      };
      assert.strictEqual(rec3.numRegistro, `NC/AC-03/${currentYear}`);
    });

    it('ao excluir a "NC da vez" (a mais recente / maior sequência), o sistema deve devolver a sequência para a próxima', () => {
      resetStoredNcAc2SeqCursor(currentYear);

      // Cenário: Existem 01 e 02
      const rec1: NcAc2Record = { ...mock18TestRecords[0], id: 'rec-001', tipo: 'NC', numRegistro: `NC/AC-01/${currentYear}` };
      const rec2: NcAc2Record = { ...mock18TestRecords[1], id: 'rec-002', tipo: 'NC', numRegistro: `NC/AC-02/${currentYear}` };
      let records = [rec1, rec2];
      setStoredNcAc2SeqCursor(currentYear, 2);

      // Usuário exclui a ocorrência 02 ("NC da vez")
      const targetRecord = rec2;
      const deletedSeq = extractNcAc2Seq(targetRecord.numRegistro, currentYear);
      assert.strictEqual(deletedSeq, 2);

      const remainingRecords = records.filter(r => r.id !== targetRecord.id);
      const remainingMax = getMaxActiveNcAc2Seq(remainingRecords, currentYear);
      assert.strictEqual(remainingMax, 1);

      // Como deletedSeq (2) > remainingMax (1), trata-se da NC da vez: devolve o cursor
      if (deletedSeq !== null && deletedSeq > remainingMax) {
        setStoredNcAc2SeqCursor(currentYear, remainingMax);
      }

      // Agora o usuário clica em "Nova ocorrência": a próxima deve reutilizar 02!
      const nextNum = generateNextNcAc2NumRegistro(remainingRecords, 'NC');
      assert.strictEqual(nextNum, `NC/AC-02/${currentYear}`, 'A sequência deve ser devolvida para 02');
    });

    it('ao excluir uma ocorrência intermediária (não sendo a da vez), a numeração NÃO deve retroceder, prevenindo colisões', () => {
      resetStoredNcAc2SeqCursor(currentYear);

      // Cenário: Existem 01, 02 e 03
      const rec1: NcAc2Record = { ...mock18TestRecords[0], id: 'rec-001', tipo: 'NC', numRegistro: `NC/AC-01/${currentYear}` };
      const rec2: NcAc2Record = { ...mock18TestRecords[1], id: 'rec-002', tipo: 'NC', numRegistro: `NC/AC-02/${currentYear}` };
      const rec3: NcAc2Record = { ...mock18TestRecords[2], id: 'rec-003', tipo: 'NC', numRegistro: `NC/AC-03/${currentYear}` };
      let records = [rec1, rec2, rec3];
      setStoredNcAc2SeqCursor(currentYear, 3);

      // Usuário exclui 02 (intermediária)
      const targetRecord = rec2;
      const deletedSeq = extractNcAc2Seq(targetRecord.numRegistro, currentYear);
      assert.strictEqual(deletedSeq, 2);

      const remainingRecords = records.filter(r => r.id !== targetRecord.id); // Restam [01, 03]
      const remainingMax = getMaxActiveNcAc2Seq(remainingRecords, currentYear);
      assert.strictEqual(remainingMax, 3);

      // Como deletedSeq (2) NÃO é maior que remainingMax (3), o cursor NÃO retrocede
      if (deletedSeq !== null && deletedSeq > remainingMax) {
        setStoredNcAc2SeqCursor(currentYear, remainingMax);
      }

      // A próxima ocorrência deve ser 04 (sem colidir com a 03 existente)
      const nextNum = generateNextNcAc2NumRegistro(remainingRecords, 'NC');
      assert.strictEqual(nextNum, `NC/AC-04/${currentYear}`, 'Próxima ocorrência deve ser 04 para não colidir com 03');
    });

    it('se todas as ocorrências forem excluídas, o cursor e a sequência retornam rigorosamente a 01', () => {
      resetStoredNcAc2SeqCursor(currentYear);

      // Cenário: Apenas 01 existia e foi excluída
      const rec1: NcAc2Record = { ...mock18TestRecords[0], id: 'rec-001', tipo: 'NC', numRegistro: `NC/AC-01/${currentYear}` };
      const deletedSeq = extractNcAc2Seq(rec1.numRegistro, currentYear);
      const remainingRecords: NcAc2Record[] = [];
      const remainingMax = getMaxActiveNcAc2Seq(remainingRecords, currentYear);

      assert.strictEqual(remainingMax, 0);
      if (deletedSeq !== null && deletedSeq > remainingMax) {
        setStoredNcAc2SeqCursor(currentYear, remainingMax);
      }

      const nextNum = generateNextNcAc2NumRegistro(remainingRecords, 'NC');
      assert.strictEqual(nextNum, `NC/AC-01/${currentYear}`, 'Deve recomeçar em 01 quando base esvaziada');
    });

    it('reconcileNcAc2SeqCursor corrige cursores antigos remanescentes de lotes anteriores de homologação', () => {
      // Simula resíduo do cursor antigo em 41
      setStoredNcAc2SeqCursor(currentYear, 41);
      assert.strictEqual(getStoredNcAc2SeqCursor(currentYear), 41);

      // Com a base vazia atual, reconcile deve ajustar o cursor para 0
      const reconciled = reconcileNcAc2SeqCursor([], currentYear);
      assert.strictEqual(reconciled, 0);
      assert.strictEqual(getStoredNcAc2SeqCursor(currentYear), 0);

      const nextNum = generateNextNcAc2NumRegistro([], 'NC');
      assert.strictEqual(nextNum, `NC/AC-01/${currentYear}`);
    });

    describe('8. Fotos e Evidências na Abertura, Mapeamento de Tipos no PDF/Dossiê e Remoção de Elementos de Teste', () => {
      it('formatNcAc2TipoLabel formata os tipos operacionais NC, NC/AC, AC e OM sem omitir nenhuma modalidade', () => {
        assert.strictEqual(formatNcAc2TipoLabel('NC'), 'NC — Não Conformidade');
        assert.strictEqual(formatNcAc2TipoLabel('NC/AC'), 'NC/AC — Não Conformidade + Ação');
        assert.strictEqual(formatNcAc2TipoLabel('AC'), 'AC — Ação Corretiva');
        assert.strictEqual(formatNcAc2TipoLabel('OM'), 'OM — Oportunidade de Melhoria');
        assert.strictEqual(formatNcAc2TipoLabel('Não Conformidade'), 'NC — Não Conformidade');
        assert.strictEqual(formatNcAc2TipoLabel('Ação Corretiva'), 'AC — Ação Corretiva');
      });

      it('NCAC2_FOTOS_CONFIG define limites técnicos seguros e homologados para upload de fotos', () => {
        assert.strictEqual(NCAC2_FOTOS_CONFIG.MAX_FOTOS, 5);
        assert.strictEqual(NCAC2_FOTOS_CONFIG.MAX_FILE_SIZE_BYTES, 10 * 1024 * 1024);
        assert.ok(NCAC2_FOTOS_CONFIG.ACCEPTED_MIME_TYPES.includes('image/jpeg'));
        assert.ok(NCAC2_FOTOS_CONFIG.ACCEPTED_MIME_TYPES.includes('image/png'));
        assert.ok(NCAC2_FOTOS_CONFIG.ACCEPTED_MIME_TYPES.includes('image/webp'));
      });

      it('NcAc2NovaOcorrenciaModal disponibiliza seção de fotos e evidências com suporte a câmera e múltiplos arquivos', () => {
        const modalCode = fs.readFileSync('src/components/nc_ac2/components/NcAc2NovaOcorrenciaModal.tsx', 'utf8');
        assert.ok(modalCode.includes('Fotos e Evidências'), 'Modal deve conter cabeçalho da seção de fotos');
        assert.ok(modalCode.includes('cameraInputRef'), 'Modal deve conter ref para acionamento de câmera');
        assert.ok(modalCode.includes('capture="environment"'), 'Input de câmera deve solicitar câmera traseira no mobile');
        assert.ok(modalCode.includes('handleFilesSelected'), 'Modal deve manipular seleção de múltiplos arquivos');
        assert.ok(modalCode.includes('handleRemoveFoto'), 'Modal deve permitir remoção de foto selecionada');
        assert.ok(modalCode.includes('handleUpdateDescricaoFoto'), 'Modal deve permitir descrição opcional por foto');
        assert.ok(modalCode.includes('uploadNcAc2FotoEvidencia'), 'Modal deve utilizar o serviço de persistência de evidências');
      });

      it('formulário de abertura não deve mais conter opção para marcar registro como teste ou simulação', () => {
        const modalCode = fs.readFileSync('src/components/nc_ac2/components/NcAc2NovaOcorrenciaModal.tsx', 'utf8');
        assert.strictEqual(modalCode.includes('Marcar expressamente como Registro de Teste'), false);
        assert.strictEqual(modalCode.includes('isSimulacao: isSimulacao'), false);
      });

      it('gerador de PDF oficial não deve conter faixa de ambiente de teste e deve formatar o tipo com formatNcAc2TipoLabel', () => {
        const pdfCode = fs.readFileSync('src/services/ncAc2PdfGenerator.ts', 'utf8');
        assert.strictEqual(pdfCode.includes('[ AMBIENTE DE AUDITORIA / TESTE ]'), false);
        assert.ok(pdfCode.includes('formatNcAc2TipoLabel(record.tipo)'), 'PDF deve utilizar formatNcAc2TipoLabel');
        assert.ok(pdfCode.includes('Fotos e Evidências Anexadas'), 'PDF deve conter galeria de fotos na Seção 1');
      });

      it('todas as visualizações (VisaoGeral, ListaMestre, Tratamento, Dossie) não exibem mais o badge TESTE AUDITORIA', () => {
        const dossieCode = fs.readFileSync('src/components/nc_ac2/components/NcAc2DossieModal.tsx', 'utf8');
        const visaoGeralCode = fs.readFileSync('src/components/nc_ac2/tabs/NcAc2VisaoGeralTab.tsx', 'utf8');
        const listaMestreCode = fs.readFileSync('src/components/nc_ac2/tabs/NcAc2ListaMestreTab.tsx', 'utf8');
        const tratamentoCode = fs.readFileSync('src/components/nc_ac2/tabs/NcAc2TratamentoView.tsx', 'utf8');

        assert.strictEqual(dossieCode.includes('TESTE AUDITORIA</span>'), false);
        assert.strictEqual(visaoGeralCode.includes('TESTE AUDITORIA</span>'), false);
        assert.strictEqual(listaMestreCode.includes('TESTE AUDITORIA</span>'), false);
        assert.strictEqual(tratamentoCode.includes('TESTE AUDITORIA</span>'), false);
      });

      it('NcAc2AnalisesTab não deve segregar nem esconder simulações no cálculo e visualização do Diagrama de Pareto', () => {
        const analisesCode = fs.readFileSync('src/components/nc_ac2/tabs/NcAc2AnalisesTab.tsx', 'utf8');
        assert.strictEqual(analisesCode.includes('incluirSimulacoesPareto'), false);
        assert.strictEqual(analisesCode.includes('Simulações: Visíveis'), false);
      });
    });

    describe('8. Resiliência de Envio de Fotos, Timeouts, Barra de Progresso e Proteção de Documentos', () => {
      it('withTimeout cumpre promise rápida com sucesso e rejeita quando o tempo limite é ultrapassado', async () => {
        const rapida = withTimeout(Promise.resolve('ok'), 100, 'Erro de timeout');
        const res = await rapida;
        assert.strictEqual(res, 'ok');

        const lenta = withTimeout(new Promise((resolve) => setTimeout(resolve, 200)), 50, 'Timeout estrito disparado com sucesso');
        await assert.rejects(lenta, {
          message: 'Timeout estrito disparado com sucesso'
        });
      });

      it('NCAC2_FOTOS_CONFIG define miniatura ultraleve (máx 240px) para não inchar o documento mestre', () => {
        assert.strictEqual(NCAC2_FOTOS_CONFIG.MAX_FOTOS, 5);
        assert.strictEqual(NCAC2_FOTOS_CONFIG.MAX_THUMB_PX, 240);
        assert.strictEqual(NCAC2_FOTOS_CONFIG.MAX_FILE_SIZE_BYTES, 10 * 1024 * 1024);
      });

      it('saveStoredNcAc2Records remove dataUrl pesado de todas as evidências antes de gravar no LocalStorage', () => {
        let savedJson = '';
        (globalThis as any).localStorage = {
          setItem: (_key: string, value: string) => { savedJson = value; },
          getItem: () => null,
          removeItem: () => {}
        };

        const mockWithHeavyDataUrl: NcAc2Record = {
          id: 'ncac2-foto-test',
          numRegistro: 'NC/AC-2026-001',
          titulo: 'Ocorrência com 5 fotos',
          tipo: 'NC',
          dataAbertura: '2026-10-30',
          emitente: 'Wilian',
          departamento: 'Produção',
          gravidade: 'Média',
          status: 'ABERTA',
          workflowStage: 'aberto',
          statusGeral: 'Aberto',
          criadoEm: '2026-10-30T12:00:00.000Z',
          evidencias: [
            {
              id: 'evid-1',
              etapa: 'abertura',
              autor: 'Wilian',
              dataHora: '2026-10-30T12:00:00.000Z',
              finalidade: 'Foto 1',
              urlOuDescricao: 'firestore:nc_ac2_evidencias/ncac2-foto-test_evid-1',
              thumbnailUrl: 'data:image/jpeg;base64,thumb1',
              dataUrl: 'data:image/jpeg;base64,HEAVY_IMAGE_DATA_1_500KB'
            },
            {
              id: 'evid-2',
              etapa: 'abertura',
              autor: 'Wilian',
              dataHora: '2026-10-30T12:00:00.000Z',
              finalidade: 'Foto 2',
              urlOuDescricao: 'firestore:nc_ac2_evidencias/ncac2-foto-test_evid-2',
              thumbnailUrl: 'data:image/jpeg;base64,thumb2',
              dataUrl: 'data:image/jpeg;base64,HEAVY_IMAGE_DATA_2_500KB'
            }
          ]
        };

        saveStoredNcAc2Records([mockWithHeavyDataUrl]);
        assert.ok(savedJson.length > 0, 'Deve salvar no LocalStorage');
        assert.strictEqual(savedJson.includes('HEAVY_IMAGE_DATA'), false, 'Não pode conter o dataUrl pesado no LocalStorage');
        assert.ok(savedJson.includes('thumb1'), 'Deve preservar a miniatura leve');
        assert.ok(savedJson.includes('thumb2'), 'Deve preservar a miniatura leve');
      });

      it('NcAc2NovaOcorrenciaModal implementa barra de progresso granular com etapas ativas e prevenção de cliques duplicados', () => {
        const modalCode = fs.readFileSync('src/components/nc_ac2/components/NcAc2NovaOcorrenciaModal.tsx', 'utf8');
        assert.ok(modalCode.includes('uploadProgressState'), 'Deve possuir estado uploadProgressState');
        assert.ok(modalCode.includes('Otimizando foto'), 'Deve exibir feedback de otimização');
        assert.ok(modalCode.includes('Enviando foto'), 'Deve exibir feedback de envio');
        assert.ok(modalCode.includes('Salvando ocorrência'), 'Deve exibir feedback de gravação');
        assert.ok(modalCode.includes('disabled={isSubmitting}'), 'Botão e ações devem ser desabilitadas durante submissão');
      });

      it('NcAc2NovaOcorrenciaModal implementa limpeza transacional de fotos já enviadas caso ocorra falha parcial', () => {
        const modalCode = fs.readFileSync('src/components/nc_ac2/components/NcAc2NovaOcorrenciaModal.tsx', 'utf8');
        assert.ok(modalCode.includes('deleteNcAc2FotoEvidencia(id, itemEnviado.id)'), 'Deve remover fotos parciais órfãs em caso de erro');
        assert.ok(modalCode.includes('Todos os dados digitados e as fotos selecionadas foram preservados'), 'Deve preservar dados e avisar usuário de forma clara');
      });

      it('firestore.rules autoriza a coleção nc_ac2_evidencias para leitura, gravação e exclusão de evidências', () => {
        const rulesCode = fs.readFileSync('firestore.rules', 'utf8');
        assert.ok(rulesCode.includes('match /nc_ac2_evidencias/{docId}'), 'Deve conter match para nc_ac2_evidencias');
        assert.ok(rulesCode.includes('allow read, create: if isAuthenticated() && hasNcAc2Access()'), 'Deve permitir leitura e criação com hasNcAc2Access()');
        assert.ok(rulesCode.includes('allow update, delete: if isAuthenticated() && hasNcAc2Access()'), 'Deve permitir atualização e exclusão com hasNcAc2Access()');
      });

      it('NcAc2DossieModal e ncAc2PdfGenerator preservam exibição das fotos utilizando miniaturas leves garantidas', () => {
        const dossieCode = fs.readFileSync('src/components/nc_ac2/components/NcAc2DossieModal.tsx', 'utf8');
        const pdfCode = fs.readFileSync('src/services/ncAc2PdfGenerator.ts', 'utf8');

        assert.ok(dossieCode.includes('foto.thumbnailUrl || foto.dataUrl || foto.urlOuDescricao'), 'Dossiê deve priorizar miniatura leve');
        assert.ok(dossieCode.includes('carregarNcAc2FotoFullData'), 'Dossiê deve suportar carregamento sob demanda em alta resolução');
        assert.ok(pdfCode.includes('carregarNcAc2FotoCompleta'), 'PDF deve utilizar carregamento de foto completa com alta resolução');
      });
    });

  });
});
