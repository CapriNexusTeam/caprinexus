import {
  ChecklistLimpezaLinha,
  ChecklistLimpezaStatus,
  ETAPAS_LIMPEZA_CONFIG,
  FotoAnexo,
  HistoricoEventoLimpeza,
  RegistroEtapaLimpeza
} from './types';

const STORAGE_KEY = 'capricornio_armazem_checklist_limpeza_v1';

export class ChecklistLimpezaService {
  /**
   * Retorna todos os checklists armazenados localmente, ordenados pelo mais recente.
   */
  static getChecklists(): ChecklistLimpezaLinha[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch (e) {
      console.error('Erro ao ler checklists de limpeza do Armazém:', e);
    }
    return [];
  }

  /**
   * Salva a lista completa no Storage.
   */
  static salvarChecklists(lista: ChecklistLimpezaLinha[]): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lista));
    } catch (e) {
      console.error('Erro ao salvar checklists de limpeza do Armazém:', e);
    }
  }

  /**
   * Obtém um checklist por ID.
   */
  static getChecklistById(id: string): ChecklistLimpezaLinha | undefined {
    const todos = this.getChecklists();
    return todos.find(c => c.id === id);
  }

  /**
   * Inicia um novo checklist de limpeza com as 8 etapas inicializadas em ordem.
   */
  static criarNovoChecklist(params: {
    linha: string;
    responsavel: string;
    dataExecucao?: string;
    horarioInicio?: string;
  }): ChecklistLimpezaLinha {
    const now = new Date();
    const dataPadrao = params.dataExecucao || now.toISOString().slice(0, 10);
    const horaPadrao =
      params.horarioInicio ||
      `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    const etapasIniciais: Record<number, RegistroEtapaLimpeza> = {};
    ETAPAS_LIMPEZA_CONFIG.forEach(cfg => {
      etapasIniciais[cfg.numero] = {
        numero: cfg.numero,
        concluida: false
      };
    });

    const novoId = `CHK-LIMP-${Date.now()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

    const historicoInicial: HistoricoEventoLimpeza = {
      id: `EVT-${Date.now()}-1`,
      dataHora: now.toISOString(),
      usuario: params.responsavel.trim(),
      acao: 'Checklist de limpeza da linha iniciado',
      detalhes: `Iniciado para a ${params.linha} às ${horaPadrao}.`,
      statusNovo: 'EM_ANDAMENTO'
    };

    const novoChecklist: ChecklistLimpezaLinha = {
      id: novoId,
      dataExecucao: dataPadrao,
      linha: params.linha.trim(),
      responsavelLimpeza: params.responsavel.trim(),
      horarioInicio: horaPadrao,
      status: 'EM_ANDAMENTO',
      etapas: etapasIniciais,
      historico: [historicoInicial],
      criadoEm: now.toISOString(),
      atualizadoEm: now.toISOString()
    };

    const existentes = this.getChecklists();
    const atualizados = [novoChecklist, ...existentes];
    this.salvarChecklists(atualizados);

    return novoChecklist;
  }

  /**
   * Calcula o progresso das 8 etapas e lista as pendências remanescentes.
   */
  static calcularProgresso(checklist: ChecklistLimpezaLinha): {
    concluidas: number;
    total: number;
    porcentagem: number;
    pendencias: string[];
  } {
    const total = 8;
    const pendencias: string[] = [];
    let concluidas = 0;

    for (let num = 1; num <= 8; num++) {
      const etapaConfig = ETAPAS_LIMPEZA_CONFIG.find(c => c.numero === num)!;
      const registro = checklist.etapas[num];

      if (!registro || !registro.concluida) {
        pendencias.push(`Etapa ${num}: ${etapaConfig.titulo}`);
      } else if (etapaConfig.fotoObrigatoria && (!registro.foto || !registro.foto.url)) {
        pendencias.push(`Etapa ${num}: Foto obrigatória ausente`);
      } else {
        concluidas++;
      }
    }

    const porcentagem = Math.round((concluidas / total) * 100);

    return {
      concluidas,
      total,
      porcentagem,
      pendencias
    };
  }

  /**
   * Verifica se o checklist pode ser submetido à aprovação final de Filipe.
   * Não permite submissão se houver etapas 1 a 7 incompletas ou sem foto obrigatória.
   */
  static podeSubmeterAprovacao(checklist: ChecklistLimpezaLinha): {
    pode: boolean;
    motivo?: string;
    pendencias: string[];
  } {
    const pendencias: string[] = [];

    // Etapas 1 a 7 devem estar rigorosamente concluídas e com fotos válidas
    for (let num = 1; num <= 7; num++) {
      const etapaConfig = ETAPAS_LIMPEZA_CONFIG.find(c => c.numero === num)!;
      const reg = checklist.etapas[num];

      if (!reg || !reg.concluida) {
        pendencias.push(`Etapa ${num} (${etapaConfig.titulo}) não foi confirmada.`);
      } else if (etapaConfig.fotoObrigatoria && (!reg.foto || !reg.foto.url)) {
        pendencias.push(`Etapa ${num} (${etapaConfig.titulo}) exige foto comprobatória.`);
      }
    }

    if (pendencias.length > 0) {
      return {
        pode: false,
        motivo: 'Existem pendências operacionais nas etapas de 1 a 7 que impedem a aprovação.',
        pendencias
      };
    }

    return {
      pode: true,
      pendencias: []
    };
  }

  /**
   * Atualiza o estado de uma etapa individual.
   * Se a etapa exigir foto obrigatória e não tiver foto, rejeita a conclusão com erro explícito.
   */
  static atualizarEtapa(
    checklistId: string,
    etapaNumero: number,
    dados: {
      concluida: boolean;
      responsavel: string;
      foto?: FotoAnexo;
      observacoes?: string;
    }
  ): { success: boolean; checklist?: ChecklistLimpezaLinha; error?: string } {
    const todos = this.getChecklists();
    const idx = todos.findIndex(c => c.id === checklistId);
    if (idx === -1) {
      return { success: false, error: 'Checklist não encontrado.' };
    }

    const checklist = { ...todos[idx] };
    const etapaDef = ETAPAS_LIMPEZA_CONFIG.find(e => e.numero === etapaNumero);
    if (!etapaDef) {
      return { success: false, error: 'Número de etapa inválido.' };
    }

    // Regra rígida: Não permitir concluir etapas com fotos obrigatórias sem anexos
    if (dados.concluida && etapaDef.fotoObrigatoria) {
      const fotoExistente = checklist.etapas[etapaNumero]?.foto;
      const fotoNova = dados.foto;
      const temFoto = (fotoNova && fotoNova.url) || (fotoExistente && fotoExistente.url);

      if (!temFoto) {
        return {
          success: false,
          error: `A ${etapaDef.titulo} exige foto comprobatória obrigatória para ser concluída.`
        };
      }
    }

    const now = new Date();
    const etapaAtualizada: RegistroEtapaLimpeza = {
      numero: etapaNumero,
      concluida: dados.concluida,
      responsavel: dados.responsavel.trim(),
      dataHoraConclusao: dados.concluida ? now.toISOString() : undefined,
      foto: dados.foto !== undefined ? dados.foto : checklist.etapas[etapaNumero]?.foto,
      observacoes: dados.observacoes !== undefined ? dados.observacoes.trim() : checklist.etapas[etapaNumero]?.observacoes
    };

    checklist.etapas = {
      ...checklist.etapas,
      [etapaNumero]: etapaAtualizada
    };

    checklist.atualizadoEm = now.toISOString();

    // Se estiver reabrindo uma etapa após reprovação, volta para EM_ANDAMENTO
    if (!dados.concluida && (checklist.status === 'REPROVADO' || checklist.status === 'AGUARDANDO_APROVACAO')) {
      checklist.status = 'EM_ANDAMENTO';
    }

    // Histórico detalhado
    const historicoEvento: HistoricoEventoLimpeza = {
      id: `EVT-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
      dataHora: now.toISOString(),
      usuario: dados.responsavel.trim(),
      acao: dados.concluida
        ? `Etapa ${etapaNumero} concluída: ${etapaDef.titulo}`
        : `Etapa ${etapaNumero} reaberta / desmarcada: ${etapaDef.titulo}`,
      detalhes: dados.foto ? `Foto anexada (${dados.foto.nomeArquivo}).` : dados.observacoes,
      etapaNumero
    };

    checklist.historico = [historicoEvento, ...checklist.historico];

    // Atualiza status se todas as 7 primeiras etapas foram cumpridas e o responsável confirma a etapa 8
    if (etapaNumero === 8 && dados.concluida) {
      const validacao7 = this.podeSubmeterAprovacao(checklist);
      if (validacao7.pode && checklist.status === 'EM_ANDAMENTO') {
        checklist.status = 'AGUARDANDO_APROVACAO';
        checklist.historico.unshift({
          id: `EVT-${Date.now()}-sub`,
          dataHora: now.toISOString(),
          usuario: dados.responsavel.trim(),
          acao: 'Checklist enviado para aprovação do Filipe',
          detalhes: 'Todas as etapas foram concluídas pelo responsável e aguardam parecer final de Filipe.'
        });
      }
    }

    todos[idx] = checklist;
    this.salvarChecklists(todos);

    return { success: true, checklist };
  }

  /**
   * Avaliação final realizada por Filipe.
   * Não permite aprovação final enquanto houver qualquer pendência nas etapas 1 a 7.
   * Permite solicitar correções (reprovar/apontar ressalva) mantendo todo o histórico preservado.
   */
  static avaliarPorFilipe(
    checklistId: string,
    params: {
      decisao: 'APROVADO' | 'SOLICITADA_CORRECAO';
      nomeAprovador?: string; // Padrão "Filipe"
      parecer?: string;
      horarioConclusao?: string;
    }
  ): { success: boolean; checklist?: ChecklistLimpezaLinha; error?: string } {
    const todos = this.getChecklists();
    const idx = todos.findIndex(c => c.id === checklistId);
    if (idx === -1) {
      return { success: false, error: 'Checklist não encontrado.' };
    }

    const checklist = { ...todos[idx] };
    const nomeAprovador = (params.nomeAprovador || 'Filipe').trim();
    const now = new Date();

    if (params.decisao === 'APROVADO') {
      // Regra de segurança: Não permitir finalizar enquanto houver pendências
      const checagem = this.podeSubmeterAprovacao(checklist);
      if (!checagem.pode) {
        return {
          success: false,
          error: `Não é permitido aprovar o checklist enquanto houver pendências: ${checagem.pendencias.join('; ')}`
        };
      }

      const horaConclusao =
        params.horarioConclusao ||
        `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

      checklist.status = 'APROVADO';
      checklist.horarioConclusao = horaConclusao;

      // Marca etapa 8 como concluída
      checklist.etapas[8] = {
        numero: 8,
        concluida: true,
        responsavel: checklist.responsavelLimpeza,
        dataHoraConclusao: now.toISOString(),
        observacoes: params.parecer
      };

      checklist.aprovacaoFinal = {
        conferidoPorFilipe: true,
        nomeAprovador,
        dataHora: now.toISOString(),
        parecer: params.parecer,
        decisao: 'APROVADO'
      };

      checklist.historico.unshift({
        id: `EVT-${Date.now()}-aprov`,
        dataHora: now.toISOString(),
        usuario: nomeAprovador,
        acao: `Checklist de Limpeza Aprovado por ${nomeAprovador}`,
        detalhes: params.parecer || 'Conferência final aprovada sem ressalvas.',
        statusAnterior: checklist.status,
        statusNovo: 'APROVADO'
      });
    } else {
      // Solicitação de correções / Ressalvas sem apagar histórico
      checklist.status = 'REPROVADO';
      checklist.aprovacaoFinal = {
        conferidoPorFilipe: true,
        nomeAprovador,
        dataHora: now.toISOString(),
        parecer: params.parecer || 'Correções solicitadas na linha de limpeza.',
        decisao: 'SOLICITADA_CORRECAO'
      };

      checklist.historico.unshift({
        id: `EVT-${Date.now()}-corr`,
        dataHora: now.toISOString(),
        usuario: nomeAprovador,
        acao: `Correção solicitada por ${nomeAprovador}`,
        detalhes: params.parecer || 'Foram apontadas divergências ou necessidade de nova limpeza antes da liberação.',
        statusAnterior: checklist.status,
        statusNovo: 'REPROVADO'
      });
    }

    checklist.atualizadoEm = now.toISOString();
    todos[idx] = checklist;
    this.salvarChecklists(todos);

    return { success: true, checklist };
  }
}
