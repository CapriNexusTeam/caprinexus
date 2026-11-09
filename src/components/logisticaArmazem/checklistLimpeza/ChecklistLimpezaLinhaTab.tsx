import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useAuth } from '../../../context/AuthContext';
import {
  ChecklistLimpezaLinha,
  ChecklistLimpezaStatus,
  ETAPAS_LIMPEZA_CONFIG,
  FotoAnexo,
  LINHAS_ARMAZEM_PRESET,
  LinhaOperacaoArmazem,
  normalizarLinhaOperacao,
  EtapaStatus,
  getFotosEtapa,
  getRegistroEtapa,
  ITENS_LIMPEZA_COMPLETA_ETAPA8,
  ItemLimpezaCompletaEtapa8
} from './types';
import { gerarRelatorioLimpezaLinhaPDF } from './checklistLimpezaPdfGenerator';
import { ChecklistLimpezaService, isUsuarioAutorizadoAprovacaoFilipe } from './checklistLimpezaService';
import { otimizarFotoMobile } from './fotoOptimizer';
import { NovaModuloSugestaoModal } from '../../common/moduleExtras/NovaModuloSugestaoModal';
import { ModuloSugestao } from '../../common/moduleExtras/types';
import {
  Sparkles,
  ClipboardCheck,
  CheckCircle2,
  Clock,
  Camera,
  Image as ImageIcon,
  Eye,
  AlertTriangle,
  XCircle,
  Plus,
  ShieldCheck,
  ShieldAlert,
  Calendar,
  Layers,
  Lock,
  X,
  History,
  FileCheck,
  RefreshCw,
  Search,
  ChevronRight,
  User,
  UserCheck,
  SlidersHorizontal,
  ChevronDown,
  FileDown,
  Trash2,
  Lightbulb,
  ArrowLeft,
  Truck,
  Cpu,
  Send,
  Check,
  RotateCcw,
  FileText,
  Upload
} from 'lucide-react';

export const ChecklistLimpezaLinhaTab: React.FC = () => {
  const { user } = useAuth();
  const [checklists, setChecklists] = useState<ChecklistLimpezaLinha[]>([]);
  const [selectedChecklistId, setSelectedChecklistId] = useState<string | null>(null);

  // Sub-abas principais: 'EM_ANDAMENTO' (Linhas ativas e execução) ou 'FINALIZADOS' (Salvos e Finalizados)
  const [abaAtiva, setAbaAtiva] = useState<'EM_ANDAMENTO' | 'FINALIZADOS'>('EM_ANDAMENTO');

  // Filtros da aba Salvos e Finalizados
  const [filtroLinhaFinalizados, setFiltroLinhaFinalizados] = useState<string>('TODAS');
  const [buscaFinalizados, setBuscaFinalizados] = useState<string>('');
  const [checklistModalDetalhes, setChecklistModalDetalhes] = useState<ChecklistLimpezaLinha | null>(null);

  // Usuário autenticado
  const nomeUsuarioLogado = useMemo(() => {
    if (!user) return '';
    if (user.name && user.name.trim()) return user.name.trim();
    if (user.displayName && user.displayName.trim()) return user.displayName.trim();
    if (user.username && user.username.trim()) return user.username.trim();
    return '';
  }, [user]);
  const idUsuarioLogado = user?.id || '';
  const usernameLogado = user?.username || '';
  const isAutorizadoFilipe = useMemo(() => isUsuarioAutorizadoAprovacaoFilipe(user), [user]);

  // Validação de permissão oficial de acesso ao módulo/subaba
  const temPermissaoAcesso = useMemo(() => {
    return ChecklistLimpezaService.canUserAccessChecklistModule(user);
  }, [user]);

  // Modais
  const [isNovoModalOpen, setIsNovoModalOpen] = useState(false);
  const [isHistoricoModalOpen, setIsHistoricoModalOpen] = useState(false);
  const [isSeletorModalOpen, setIsSeletorModalOpen] = useState(false);
  const [fotoVisualizando, setFotoVisualizando] = useState<{ url: string; titulo: string; dataHora?: string } | null>(null);
  const [isSugestaoModalOpen, setIsSugestaoModalOpen] = useState(false);
  const [isGerandoPdf, setIsGerandoPdf] = useState(false);
  const [isProcessandoFotoEtapa, setIsProcessandoFotoEtapa] = useState<number | null>(null);
  const [checklistParaExcluir, setChecklistParaExcluir] = useState<ChecklistLimpezaLinha | null>(null);
  const [fotoParaExcluir, setFotoParaExcluir] = useState<{
    etapaNumero: number;
    fotoId: string;
    itemKeyEtapa8?: string;
    url?: string;
  } | null>(null);

  // Formulário de Novo Checklist
  const [novoLinha, setNovoLinha] = useState<string>(LINHAS_ARMAZEM_PRESET[0]);
  const [novoLinhaCustom, setNovoLinhaCustom] = useState('');
  const [novoLote, setNovoLote] = useState('');
  const [erroLote, setErroLote] = useState<string | null>(null);
  const [novaData, setNovaData] = useState(() => new Date().toISOString().slice(0, 10));
  const [novoHorario, setNovoHorario] = useState(() => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });

  // Filtros
  const [filtroStatus, setFiltroStatus] = useState<string>('TODOS');
  const [buscaTexto, setBuscaTexto] = useState<string>('');

  // Formulário de Parecer Técnico
  const [parecerFilipe, setParecerFilipe] = useState('');
  const [etapaReprovarSelecionada, setEtapaReprovarSelecionada] = useState<number>(7);
  const [erroOperacao, setErroOperacao] = useState<string | null>(null);
  const [sucessoOperacao, setSucessoOperacao] = useState<string | null>(null);

  // File input refs por etapa para acionamento direto da Câmera e Galeria/Arquivo
  const cameraInputRefs = useRef<Record<number, HTMLInputElement | null>>({});
  const arquivoInputRefs = useRef<Record<number, HTMLInputElement | null>>({});

  // Observações locais editáveis por etapa
  const [observacoesEtapas, setObservacoesEtapas] = useState<Record<number, string>>({});
  const [salvandoObsEtapa, setSalvandoObsEtapa] = useState<number | null>(null);

  // Estados para as Reformulações das Etapas 2, 7 e 8
  const [modalNaoAutorizadoEtapa2, setModalNaoAutorizadoEtapa2] = useState<string | null>(null);
  const [modalConfirmarNaoEtapa2, setModalConfirmarNaoEtapa2] = useState(false);
  const [modalConfirmarAprovacaoLinha, setModalConfirmarAprovacaoLinha] = useState(false);
  const [modalAlertaPendenciasEtapa7, setModalAlertaPendenciasEtapa7] = useState(false);
  const [pendenciasAprovacaoEtapa7, setPendenciasAprovacaoEtapa7] = useState<string[]>([]);
  const [modalSucessoAprovacaoLinha, setModalSucessoAprovacaoLinha] = useState(false);

  // Etapa 8: Limpeza Pós-Recebimento
  const [tipoLimpezaEtapa8, setTipoLimpezaEtapa8] = useState<'SUPERFICIAL' | 'COMPLETA'>('SUPERFICIAL');
  const [itensLimpezaCompletaDraft, setItensLimpezaCompletaDraft] = useState<Record<string, ItemLimpezaCompletaEtapa8>>({});
  const [isProcessandoFotoItem8, setIsProcessandoFotoItem8] = useState<string | null>(null);
  const cameraInputRefsItem8 = useRef<Record<string, HTMLInputElement | null>>({});
  const arquivoInputRefsItem8 = useRef<Record<string, HTMLInputElement | null>>({});

  const carregarDados = () => {
    const lista = ChecklistLimpezaService.getChecklists();
    setChecklists(lista);

    // Suporte a abertura direta via notificação do sistema
    let targetChecklistId: string | null = null;
    try {
      targetChecklistId = sessionStorage.getItem('capri_target_checklist_id');
      if (targetChecklistId) {
        sessionStorage.removeItem('capri_target_checklist_id');
      }
    } catch (_) {}

    if (targetChecklistId && lista.some(c => c.id === targetChecklistId)) {
      setSelectedChecklistId(targetChecklistId);
    }
  };

  // Sincronização em tempo real com o banco de dados central (Firestore)
  useEffect(() => {
    if (!temPermissaoAcesso) return;

    ChecklistLimpezaService.limparRegistrosDeTeste();

    const unsub = ChecklistLimpezaService.subscribeToChecklists((listaAtualizada) => {
      setChecklists(listaAtualizada);

      // Suporte a abertura direta via notificação do sistema
      let targetChecklistId: string | null = null;
      try {
        targetChecklistId = sessionStorage.getItem('capri_target_checklist_id');
        if (targetChecklistId) {
          sessionStorage.removeItem('capri_target_checklist_id');
        }
      } catch (_) {}

      if (targetChecklistId && listaAtualizada.some(c => c.id === targetChecklistId)) {
        setSelectedChecklistId(targetChecklistId);
      } else {
        setSelectedChecklistId(prev => {
          if (prev) {
            const chk = listaAtualizada.find(c => c.id === prev);
            // Se o checklist estiver em andamento, mantém selecionado; se foi finalizado (APROVADO), retorna à tela inicial
            if (chk && chk.status !== 'APROVADO') {
              return prev;
            }
          }
          return null;
        });
      }
    });

    return () => {
      unsub();
    };
  }, [temPermissaoAcesso]);

  const checklistAtivo = useMemo(() => {
    if (!selectedChecklistId) return null;
    return checklists.find(c => c.id === selectedChecklistId) || null;
  }, [checklists, selectedChecklistId]);

  // Sincroniza observações e dados da etapa com o checklist selecionado
  useEffect(() => {
    if (checklistAtivo) {
      const mapaObs: Record<number, string> = {};
      for (let i = 1; i <= 8; i++) {
        const regI = getRegistroEtapa(checklistAtivo.etapas, i);
        mapaObs[i] = regI?.observacoes || '';
      }
      setObservacoesEtapas(mapaObs);

      const reg8 = getRegistroEtapa(checklistAtivo.etapas, 8);
      if (reg8?.tipoLimpeza) {
        setTipoLimpezaEtapa8(reg8.tipoLimpeza);
      }
      if (reg8?.itensLimpezaCompleta && Object.keys(reg8.itensLimpezaCompleta).length > 0) {
        setItensLimpezaCompletaDraft(reg8.itensLimpezaCompleta);
      } else {
        // Inicializa draft das 5 atividades verticais da Limpeza Completa
        const draft: Record<string, ItemLimpezaCompletaEtapa8> = {};
        ITENS_LIMPEZA_COMPLETA_ETAPA8.forEach(it => {
          draft[it.id] = {
            id: it.id,
            numeroItem: it.numeroItem,
            titulo: it.titulo,
            orientacaoFoto: it.orientacaoFoto,
            concluido: false
          };
        });
        setItensLimpezaCompletaDraft(draft);
      }
    }
  }, [checklistAtivo?.id, checklistAtivo?.atualizadoEm]);

  const checklistsFinalizados = useMemo(() => {
    return checklists.filter(c => c.status === 'APROVADO');
  }, [checklists]);

  const checklistsEmAndamento = useMemo(() => {
    return checklists.filter(c => c.status !== 'APROVADO');
  }, [checklists]);

  const statusLinhas = useMemo(() => {
    return ChecklistLimpezaService.getStatusLinhasOperacao();
  }, [checklists]);

  const progresso = useMemo(() => {
    if (!checklistAtivo) return null;
    return ChecklistLimpezaService.calcularProgresso(checklistAtivo);
  }, [checklistAtivo]);

  const submissaoStatus = useMemo(() => {
    if (!checklistAtivo) return { pode: false, pendencias: [] };
    return ChecklistLimpezaService.podeSubmeterAprovacao(checklistAtivo);
  }, [checklistAtivo]);

  // Detecção de registros de teste para limpeza
  const testesDetectados = useMemo(() => {
    return checklists.filter(c => ChecklistLimpezaService.isRegistroDeTeste(c).ehTeste);
  }, [checklists]);

  // Checklists filtrados
  const checklistsFiltrados = useMemo(() => {
    return checklists.filter(c => {
      if (filtroStatus !== 'TODOS' && c.status !== filtroStatus) return false;
      if (buscaTexto.trim()) {
        const termo = buscaTexto.toLowerCase();
        const matchLinha = c.linha.toLowerCase().includes(termo);
        const matchResp = c.responsavelLimpeza.toLowerCase().includes(termo);
        const matchData = c.dataExecucao.includes(termo);
        if (!matchLinha && !matchResp && !matchData) return false;
      }
      return true;
    });
  }, [checklists, filtroStatus, buscaTexto]);

  const handleCriarNovoChecklist = (e: React.FormEvent) => {
    e.preventDefault();

    const linhaFinal = novoLinha === 'OUTRA' ? novoLinhaCustom.trim() : novoLinha;
    if (!linhaFinal) {
      setErroOperacao('Por favor, especifique a linha correspondente.');
      return;
    }

    const loteFinal = novoLote.trim();
    if (!loteFinal) {
      setErroLote('O preenchimento do campo Lote é obrigatório.');
      setErroOperacao('O preenchimento do campo Lote é obrigatório para iniciar o checklist.');
      return;
    }

    const criado = ChecklistLimpezaService.criarNovoChecklist({
      linha: linhaFinal,
      lote: loteFinal,
      responsavel: nomeUsuarioLogado || usernameLogado || user?.email?.split('@')[0] || 'Operador',
      responsavelId: idUsuarioLogado,
      responsavelUsername: usernameLogado,
      dataExecucao: novaData,
      horarioInicio: novoHorario
    });

    setChecklists(ChecklistLimpezaService.getChecklists());
    setSelectedChecklistId(criado.id);
    setIsNovoModalOpen(false);
    setNovoLinhaCustom('');
    setNovoLote('');
    setErroLote(null);
    setSucessoOperacao(`Checklist iniciado com sucesso por ${nomeUsuarioLogado} para a ${linhaFinal} (Lote: ${loteFinal})! Etapa 1 liberada.`);
    setTimeout(() => setSucessoOperacao(null), 4000);
  };

  const handleToggleEtapaCheck = (numero: number, concluidaAtual: boolean) => {
    if (!checklistAtivo) return;
    setErroOperacao(null);

    const etapaDef = ETAPAS_LIMPEZA_CONFIG.find(e => e.numero === numero);
    const novoEstado = !concluidaAtual;
    const obsDigitada = observacoesEtapas[numero] ?? '';

    const res = ChecklistLimpezaService.atualizarEtapa(checklistAtivo.id, numero, {
      concluida: novoEstado,
      responsavel: nomeUsuarioLogado,
      observacoes: obsDigitada,
      usuarioAtivo: {
        id: idUsuarioLogado,
        username: usernameLogado,
        name: nomeUsuarioLogado,
        role: user?.role
      }
    });

    if (!res.success) {
      setErroOperacao(res.error || 'Erro ao atualizar etapa.');
      return;
    }

    carregarDados();
    if (novoEstado) {
      if (numero === 7) {
        setSucessoOperacao(`Etapa 7 concluída! Etapa 8 liberada e notificação enviada automaticamente para o encarregado.`);
        setTimeout(() => {
          handleAvancarProximaEtapa(7);
        }, 300);
      } else {
        setSucessoOperacao(`Etapa ${numero} (${etapaDef?.titulo}) concluída com sucesso! Próxima etapa liberada.`);
        setTimeout(() => {
          handleAvancarProximaEtapa(numero);
        }, 300);
      }
    } else {
      setSucessoOperacao(`Etapa ${numero} reaberta.`);
    }
    setTimeout(() => setSucessoOperacao(null), 4000);
  };

  const handleConcluirEtapa = (numero: number) => {
    if (!checklistAtivo) return;
    setErroOperacao(null);

    const etapaDef = ETAPAS_LIMPEZA_CONFIG.find(e => e.numero === numero);
    const obsDigitada = observacoesEtapas[numero] ?? '';
    const regAtual = getRegistroEtapa(checklistAtivo.etapas, numero);
    const fotos = getFotosEtapa(regAtual);

    const res = ChecklistLimpezaService.atualizarEtapa(checklistAtivo.id, numero, {
      concluida: true,
      responsavel: nomeUsuarioLogado,
      observacoes: obsDigitada,
      usuarioAtivo: {
        id: idUsuarioLogado,
        username: usernameLogado,
        name: nomeUsuarioLogado,
        role: user?.role
      },
      foto: fotos.length > 0 ? fotos[0] : undefined
    });

    if (!res.success) {
      setErroOperacao(res.error || 'Erro ao concluir etapa.');
      return;
    }

    carregarDados();
    if (numero === 7) {
      setSucessoOperacao(`Etapa 7 concluída! Etapa 8 liberada e notificação enviada automaticamente para o encarregado.`);
      setTimeout(() => {
        handleAvancarProximaEtapa(7);
      }, 300);
    } else {
      setSucessoOperacao(`Etapa ${numero} (${etapaDef?.titulo}) concluída com sucesso! Próxima etapa liberada.`);
      setTimeout(() => {
        handleAvancarProximaEtapa(numero);
      }, 300);
    }
    setTimeout(() => setSucessoOperacao(null), 4000);
  };

  const handleReabrirEtapa = (numero: number) => {
    if (!checklistAtivo) return;
    setErroOperacao(null);

    const etapaDef = ETAPAS_LIMPEZA_CONFIG.find(e => e.numero === numero);
    const obsDigitada = observacoesEtapas[numero] ?? '';

    const res = ChecklistLimpezaService.atualizarEtapa(checklistAtivo.id, numero, {
      concluida: false,
      responsavel: nomeUsuarioLogado,
      observacoes: obsDigitada,
      usuarioAtivo: {
        id: idUsuarioLogado,
        username: usernameLogado,
        name: nomeUsuarioLogado,
        role: user?.role
      }
    });

    if (!res.success) {
      setErroOperacao(res.error || 'Erro ao reabrir etapa.');
      return;
    }

    carregarDados();
    setSucessoOperacao(`Etapa ${numero} (${etapaDef?.titulo}) reaberta para edição.`);
    setTimeout(() => setSucessoOperacao(null), 3000);
  };

  const handleSalvarObservacaoEtapa = (numero: number) => {
    if (!checklistAtivo) return;
    setErroOperacao(null);
    setSalvandoObsEtapa(numero);

    const obsDigitada = observacoesEtapas[numero] ?? '';
    const regAtual = checklistAtivo.etapas[numero];

    const res = ChecklistLimpezaService.atualizarEtapa(checklistAtivo.id, numero, {
      concluida: regAtual?.concluida || false,
      responsavel: nomeUsuarioLogado,
      observacoes: obsDigitada,
      usuarioAtivo: {
        id: idUsuarioLogado,
        username: usernameLogado,
        name: nomeUsuarioLogado,
        role: user?.role
      }
    });

    setSalvandoObsEtapa(null);
    if (!res.success) {
      setErroOperacao(res.error || 'Erro ao salvar anotação da etapa.');
      return;
    }

    carregarDados();
    setSucessoOperacao(`Observações da Etapa ${numero} salvas com sucesso!`);
    setTimeout(() => setSucessoOperacao(null), 3000);
  };

  
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && fotoVisualizando) {
        setFotoVisualizando(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [fotoVisualizando]);

  const handleGerarPdf = async () => {
    if (!checklistAtivo) return;
    setIsGerandoPdf(true);
    setErroOperacao(null);
    try {
      await gerarRelatorioLimpezaLinhaPDF(checklistAtivo);
      setSucessoOperacao('Relatório em PDF gerado com sucesso!');
      setTimeout(() => setSucessoOperacao(null), 4000);
    } catch (err: any) {
      console.error('Erro ao gerar relatório PDF:', err);
      setErroOperacao('Não foi possível gerar o PDF. Verifique os dados e tente novamente.');
    } finally {
      setIsGerandoPdf(false);
    }
  };



  const handleAvancarProximaEtapa = (etapaNumeroAtual: number) => {
    const proxima = etapaNumeroAtual + 1;
    if (proxima <= 8) {
      const el = document.getElementById(`etapa-card-${proxima}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  };

  const handleExcluirChecklist = (id: string, linha?: string) => {
    const chk = checklists.find(c => c.id === id);
    if (!chk) return;
    setChecklistParaExcluir(chk);
  };

  const executarExclusaoChecklist = (id: string, linha: string) => {
    setErroOperacao(null);
    const res = ChecklistLimpezaService.excluirChecklist(id, {
      usuario: user ? {
        id: user.id,
        username: user.username,
        role: user.role,
        isMaster: user.isMaster,
        permissions: (user as any).permissions
      } : null,
      permitirAprovados: true
    });

    if (!res.success) {
      setErroOperacao(res.error || 'Erro ao excluir checklist.');
      return;
    }

    carregarDados();
    if (selectedChecklistId === id) {
      setSelectedChecklistId(null);
    }
    setSucessoOperacao(`Checklist da linha ${linha} excluído com sucesso.`);
    setTimeout(() => setSucessoOperacao(null), 4000);
  };

  const handleLimparTestes = () => {
    if (!window.confirm(`Confirma a limpeza de ${testesDetectados.length} registro(s) de teste? Todos os registros reais serão mantidos intactos.`)) {
      return;
    }
    const res = ChecklistLimpezaService.limparRegistrosDeTeste();
    carregarDados();
    const restantes = ChecklistLimpezaService.getChecklists();
    setSelectedChecklistId(restantes[0]?.id || null);
    setSucessoOperacao(`${res.removidos.length} registro(s) de teste removido(s) com sucesso. Registros reais preservados.`);
    setTimeout(() => setSucessoOperacao(null), 4000);
  };

  const handleRemoverFoto = (numero: number, fotoId: string, url?: string, itemKeyEtapa8?: string) => {
    setFotoParaExcluir({ etapaNumero: numero, fotoId, url, itemKeyEtapa8 });
  };

  const executarExclusaoFoto = (alvo: {
    etapaNumero: number;
    fotoId: string;
    itemKeyEtapa8?: string;
  }) => {
    if (!checklistAtivo) return;
    setErroOperacao(null);

    if (alvo.itemKeyEtapa8) {
      const res = ChecklistLimpezaService.removerFotoItemLimpezaCompletaEtapa8(
        checklistAtivo.id,
        alvo.itemKeyEtapa8
      );
      if (!res.success) {
        setErroOperacao(res.error || 'Erro ao remover foto do item da Etapa 8.');
        return;
      }
      setItensLimpezaCompletaDraft(prev => {
        const copy = { ...prev };
        if (copy[alvo.itemKeyEtapa8!]) {
          copy[alvo.itemKeyEtapa8!] = {
            ...copy[alvo.itemKeyEtapa8!],
            foto: undefined,
            concluido: false
          };
        }
        return copy;
      });
      carregarDados();
      setSucessoOperacao('Foto do item excluída com sucesso. Evidência pendente.');
      setTimeout(() => setSucessoOperacao(null), 3000);
      return;
    }

    const res = ChecklistLimpezaService.removerFotoEtapa(checklistAtivo.id, alvo.etapaNumero, alvo.fotoId);
    if (!res.success) {
      setErroOperacao(res.error || 'Erro ao remover foto da etapa.');
      return;
    }
    carregarDados();
    setSucessoOperacao('Foto excluída com sucesso. Situação da etapa atualizada.');
    setTimeout(() => setSucessoOperacao(null), 3000);
  };

  const handleSalvarSugestao = async (novaSug: Omit<ModuloSugestao, 'id'> & { id?: string }) => {
    try {
      const key = 'capri_limpeza_linha_sugestoes_v1';
      const salvas = JSON.parse(localStorage.getItem(key) || '[]');
      const itemCompleto: ModuloSugestao = {
        ...novaSug,
        id: novaSug.id || ('sug-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6))
      };
      salvas.unshift(itemCompleto);
      localStorage.setItem(key, JSON.stringify(salvas));
      setSucessoOperacao('Sugestão enviada com sucesso! Agradecemos sua colaboração.');
      setTimeout(() => setSucessoOperacao(null), 4000);
    } catch (e) {
      console.error('Erro ao salvar sugestão:', e);
      setErroOperacao('Erro ao gravar sugestão. Tente novamente.');
    }
  };

  const handleIniciarEtapa2Sim = () => {
    if (!checklistAtivo) return;
    setErroOperacao(null);

    const res = ChecklistLimpezaService.responderEtapa2DiaAnterior(checklistAtivo.id, {
      resposta: 'SIM',
      usuario: {
        id: idUsuarioLogado,
        username: usernameLogado,
        name: nomeUsuarioLogado,
        role: user?.role
      }
    });

    if (!res.success) {
      setModalNaoAutorizadoEtapa2(
        res.error ||
          'AÇÃO NÃO AUTORIZADA: A etapa 8 da última limpeza do dia anterior não foi devidamente preenchida ou não possui as evidências comprobatórias necessárias.'
      );
      return;
    }

    carregarDados();
    setSucessoOperacao(
      'Limpeza anterior validada com sucesso! Etapas 2 a 6 preenchidas automaticamente por continuidade. Etapa 7 liberada para conferência e aprovação manual.'
    );
    setTimeout(() => {
      handleAvancarProximaEtapa(7);
    }, 400);
    setTimeout(() => setSucessoOperacao(null), 4000);
  };

  const handleConfirmarEtapa2Nao = () => {
    if (!checklistAtivo) return;
    setErroOperacao(null);
    const res = ChecklistLimpezaService.responderEtapa2DiaAnterior(checklistAtivo.id, {
      resposta: 'NAO',
      usuario: {
        id: idUsuarioLogado,
        username: usernameLogado,
        name: nomeUsuarioLogado,
        role: user?.role
      }
    });
    setModalConfirmarNaoEtapa2(false);
    if (!res.success) {
      setErroOperacao(res.error || 'Erro ao registrar resposta.');
      return;
    }
    carregarDados();
    setSucessoOperacao(
      'Resposta NÃO registrada como pendência. Limpeza não realizada ontem. Etapa 3 liberada para limpeza manual.'
    );
    setTimeout(() => {
      handleAvancarProximaEtapa(3);
    }, 400);
    setTimeout(() => setSucessoOperacao(null), 4000);
  };

  const handleAbrirAprovacaoLinhaEtapa7 = () => {
    if (!checklistAtivo) return;
    setErroOperacao(null);
    setPendenciasAprovacaoEtapa7([]);
    setModalConfirmarAprovacaoLinha(true);
  };

  const handleConfirmarAprovacaoLinhaSim = () => {
    if (!checklistAtivo) return;
    setErroOperacao(null);

    // 1. Verifica as etapas preenchidas de 1 a 6
    const pendencias: string[] = [];
    for (let num = 1; num <= 6; num++) {
      const reg = getRegistroEtapa(checklistAtivo.etapas, num);
      const cfg = ETAPAS_LIMPEZA_CONFIG.find(e => e.numero === num)!;
      if (num === 2 && reg?.respostaDiaAnterior === 'NAO') {
        pendencias.push('Etapa 2 (Limpeza do dia anterior não realizada — resposta NÃO)');
      } else if (!reg || !reg.concluida) {
        pendencias.push(`Etapa ${num} (${cfg.titulo}) não concluída`);
      } else if (cfg.fotoObrigatoria && !reg.validadaAutomaticamente && getFotosEtapa(reg).length === 0 && !reg.observacoes?.trim()) {
        pendencias.push(`Etapa ${num} (${cfg.titulo}) sem foto comprobatória`);
      }
    }

    setModalConfirmarAprovacaoLinha(false);

    // 2. Se houver pendências, apresenta o alerta ao responsável
    if (pendencias.length > 0) {
      setPendenciasAprovacaoEtapa7(pendencias);
      setModalAlertaPendenciasEtapa7(true);
      return;
    }

    // Se todas estiverem preenchidas, executa a aprovação diretamente
    executarAprovacaoFinalLinha(false);
  };

  const executarAprovacaoFinalLinha = (ignorarPendencias: boolean) => {
    if (!checklistAtivo) return;
    setErroOperacao(null);

    const currentUser = user || {
      id: idUsuarioLogado,
      username: usernameLogado,
      name: nomeUsuarioLogado,
      displayName: nomeUsuarioLogado,
      role: 'operator'
    };

    const res = ChecklistLimpezaService.aprovarLiberacaoLinhaEtapa7(checklistAtivo.id, {
      usuario: {
        id: currentUser.id,
        username: currentUser.username,
        name: nomeUsuarioLogado || currentUser.name || currentUser.username,
        displayName: currentUser.displayName || nomeUsuarioLogado,
        role: currentUser.role,
        cargo: (currentUser as any)?.cargo,
        isMaster: (currentUser as any)?.isMaster
      },
      parecer: parecerFilipe.trim() || undefined,
      ignorarPendencias
    });

    setModalAlertaPendenciasEtapa7(false);
    setModalConfirmarAprovacaoLinha(false);

    if (!res.success) {
      setErroOperacao(res.error || 'Não foi possível aprovar a liberação da linha.');
      return;
    }

    carregarDados();
    setModalSucessoAprovacaoLinha(true);
  };

  const handleUploadFotoItemEtapa8 = async (itemId: string, file: File) => {
    if (!checklistAtivo) return;
    setErroOperacao(null);

    if (!file.type.startsWith('image/')) {
      setErroOperacao('O arquivo selecionado deve ser uma imagem (JPG, PNG, WEBP).');
      return;
    }

    setIsProcessandoFotoItem8(itemId);
    try {
      const dataUrl = await otimizarFotoMobile(file);
      if (!dataUrl) {
        setErroOperacao('Não foi possível processar a imagem. Tente novamente.');
        return;
      }

      const fotoAnexo: FotoAnexo = {
        id: `FOTO-ETP8-${itemId}-${Date.now()}`,
        url: dataUrl,
        nomeArquivo: file.name || `foto_etapa8_${itemId}.jpg`,
        enviadoEm: new Date().toISOString(),
        tamanhoBytes: Math.round((dataUrl.length * 3) / 4)
      };

      const itemConfig = ITENS_LIMPEZA_COMPLETA_ETAPA8.find(it => it.id === itemId);
      const res = ChecklistLimpezaService.salvarFotoItemEtapa8(
        checklistAtivo.id,
        itemId,
        fotoAnexo,
        {
          id: idUsuarioLogado,
          username: usernameLogado,
          name: nomeUsuarioLogado,
          role: user?.role
        }
      );

      if (!res.success || !res.checklist) {
        setErroOperacao(res.error || 'Erro ao registrar e salvar foto da atividade da Etapa 8.');
        return;
      }

      const reg8Atualizado = getRegistroEtapa(res.checklist.etapas, 8);
      if (reg8Atualizado?.itensLimpezaCompleta) {
        setItensLimpezaCompletaDraft(reg8Atualizado.itensLimpezaCompleta);
      }

      carregarDados();
      setSucessoOperacao(
        `Foto da atividade "${itemConfig?.titulo || itemId}" registrada e salva com sucesso!`
      );
      setTimeout(() => setSucessoOperacao(null), 3500);
    } catch (err: any) {
      console.error('Erro ao processar foto do item da Etapa 8:', err);
      setErroOperacao('Falha ao processar e salvar a imagem.');
    } finally {
      setIsProcessandoFotoItem8(null);
    }
  };

  const handleFinalizarLimpezaSuperficial = () => {
    if (!checklistAtivo) return;
    setErroOperacao(null);

    const currentUser = user || {
      id: idUsuarioLogado,
      username: usernameLogado,
      name: nomeUsuarioLogado,
      displayName: nomeUsuarioLogado,
      role: 'operator'
    };

    const res = ChecklistLimpezaService.finalizarChecklistEtapa8(checklistAtivo.id, {
      tipoLimpeza: 'SUPERFICIAL',
      usuario: {
        id: currentUser.id,
        username: currentUser.username,
        name: nomeUsuarioLogado || currentUser.name || currentUser.username,
        displayName: currentUser.displayName || nomeUsuarioLogado,
        role: currentUser.role
      },
      parecer:
        'Limpeza superficial da linha concluída (área externa da moega e chão da balança de bag).'
    });

    if (!res.success) {
      setErroOperacao(res.error || 'Erro ao finalizar limpeza superficial.');
      return;
    }

    const linhaFinalizada = checklistAtivo.linha;
    carregarDados();
    setSelectedChecklistId(null);
    setSucessoOperacao(
      `Limpeza superficial da ${linhaFinalizada} finalizada com sucesso por ${
        nomeUsuarioLogado || currentUser.username
      }! Checklist concluído e arquivado.`
    );
    setTimeout(() => setSucessoOperacao(null), 5000);
  };

  const handleFinalizarLimpezaCompleta = () => {
    if (!checklistAtivo) return;
    setErroOperacao(null);

    const chavesObrigatorias = [
      'moega',
      'interna_moega',
      'pe_elevador',
      'caixa_batedores',
      'imas_balanca'
    ];
    const pendentes = chavesObrigatorias.filter(c => !itensLimpezaCompletaDraft[c]?.foto?.url);

    if (pendentes.length > 0) {
      const nomesPendentes = pendentes
        .map(c => ITENS_LIMPEZA_COMPLETA_ETAPA8.find(it => it.id === c)?.titulo || c)
        .join('; ');
      setErroOperacao(
        `A limpeza completa exige o envio de todas as 5 fotos obrigatórias. Pendente(s): ${nomesPendentes}.`
      );
      return;
    }

    const currentUser = user || {
      id: idUsuarioLogado,
      username: usernameLogado,
      name: nomeUsuarioLogado,
      displayName: nomeUsuarioLogado,
      role: 'operator'
    };

    const res = ChecklistLimpezaService.finalizarChecklistEtapa8(checklistAtivo.id, {
      tipoLimpeza: 'COMPLETA',
      itensLimpezaCompleta: itensLimpezaCompletaDraft,
      usuario: {
        id: currentUser.id,
        username: currentUser.username,
        name: nomeUsuarioLogado || currentUser.name || currentUser.username,
        displayName: currentUser.displayName || nomeUsuarioLogado,
        role: currentUser.role
      },
      parecer: 'Limpeza completa da linha concluída com todas as 5 fotos anexadas.'
    });

    if (!res.success) {
      setErroOperacao(res.error || 'Erro ao finalizar limpeza completa.');
      return;
    }

    const linhaFinalizada = checklistAtivo.linha;
    carregarDados();
    setSelectedChecklistId(null);
    setSucessoOperacao(
      `Limpeza completa da ${linhaFinalizada} finalizada com sucesso com todas as 5 evidências por ${
        nomeUsuarioLogado || currentUser.username
      }! Checklist concluído.`
    );
    setTimeout(() => setSucessoOperacao(null), 5000);
  };

  const handleUploadFotoEtapa = async (numero: number, file: File) => {
    if (!checklistAtivo) return;
    setErroOperacao(null);

    const isImage = file.type
      ? file.type.startsWith('image/')
      : /\.(jpe?g|png|webp|heic|bmp)$/i.test(file.name || '');

    if (!isImage) {
      setErroOperacao('O arquivo selecionado deve ser uma imagem (JPG, PNG, WEBP).');
      return;
    }

    setIsProcessandoFotoEtapa(numero);
    try {
      // Otimização e compressão específica para câmeras mobile (Android/iOS)
      // Evita o estouro de cota do localStorage (~5MB) reduzindo imagens de 10MB para ~70KB em alta fidelidade
      const dataUrl = await otimizarFotoMobile(file);
      if (!dataUrl) {
        setErroOperacao('Não foi possível processar a imagem da câmera. Tente novamente.');
        return;
      }

      const fotoAnexo: FotoAnexo = {
        id: `FOTO-${Date.now()}-${numero}`,
        url: dataUrl,
        nomeArquivo: file.name || `foto_etapa_${numero}.jpg`,
        enviadoEm: new Date().toISOString(),
        tamanhoBytes: Math.round((dataUrl.length * 3) / 4)
      };

      const regEtapaAtiva = getRegistroEtapa(checklistAtivo.etapas, numero);
      const obsAtual = observacoesEtapas[numero] ?? regEtapaAtiva?.observacoes ?? '';

      // Tratamento específico para a Etapa 2: validação automática ao enviar foto de comprovação
      if (numero === 2) {
        const res2 = ChecklistLimpezaService.responderEtapa2DiaAnterior(checklistAtivo.id, {
          resposta: 'SIM',
          foto: fotoAnexo,
          usuario: {
            id: idUsuarioLogado,
            username: usernameLogado,
            name: nomeUsuarioLogado,
            role: user?.role
          },
          observacoes: obsAtual
        });

        if (!res2.success) {
          setModalNaoAutorizadoEtapa2(res2.error || 'Ação não autorizada na Etapa 2.');
          return;
        }

        carregarDados();
        setSucessoOperacao(
          'Etapa 2 validada com sucesso! Limpeza do dia anterior comprovada com foto. Etapas 3 a 6 validadas automaticamente e Etapa 7 liberada para conferência.'
        );
        setTimeout(() => {
          handleAvancarProximaEtapa(7);
        }, 400);
        setTimeout(() => setSucessoOperacao(null), 4000);
        return;
      }

      // Tratamento específico para a Etapa 4: anexa a foto de evidência, exibe a miniatura e habilita conclusão
      if (numero === 4) {
        const res4 = ChecklistLimpezaService.anexarFotoEtapa(checklistAtivo.id, 4, fotoAnexo, {
          id: idUsuarioLogado,
          username: usernameLogado,
          name: nomeUsuarioLogado,
          role: user?.role
        });

        if (!res4.success) {
          setErroOperacao(res4.error || 'Erro ao anexar foto da etapa 4.');
          return;
        }

        carregarDados();
        setSucessoOperacao(
          'Foto da Etapa 4 anexada com sucesso como evidência! Clique em "Confirmar e Concluir Etapa 4" para salvar e liberar a próxima etapa.'
        );
        setTimeout(() => setSucessoOperacao(null), 5000);
        return;
      }

      const res = ChecklistLimpezaService.atualizarEtapa(checklistAtivo.id, numero, {
        concluida: true,
        responsavel: nomeUsuarioLogado,
        observacoes: obsAtual,
        usuarioAtivo: {
          id: idUsuarioLogado,
          username: usernameLogado,
          name: nomeUsuarioLogado,
          role: user?.role
        },
        foto: fotoAnexo
      });

      if (!res.success) {
        setErroOperacao(res.error || 'Erro ao salvar foto da etapa.');
        return;
      }

      carregarDados();
      if (numero === 6) {
        setSucessoOperacao('Foto da Etapa 6 registrada com sucesso! Etapa 7 liberada para execução.');
        setTimeout(() => {
          handleAvancarProximaEtapa(6);
        }, 300);
      } else if (numero === 7) {
        setSucessoOperacao('Etapa 7 concluída! Etapa 8 liberada e alerta enviado ao encarregado.');
        setTimeout(() => {
          handleAvancarProximaEtapa(7);
        }, 300);
      } else {
        setSucessoOperacao(`Foto da Etapa ${numero} registrada com sucesso! Clique em "Próxima Etapa" para avançar.`);
        setTimeout(() => {
          handleAvancarProximaEtapa(numero);
        }, 300);
      }
      setTimeout(() => setSucessoOperacao(null), 4000);
    } catch (err: any) {
      console.error('Erro ao processar foto:', err);
      setErroOperacao('Falha ao processar e salvar a imagem da câmera.');
    } finally {
      setIsProcessandoFotoEtapa(null);
    }
  };

  const handleFinalizarChecklist = (parecerCustom?: string) => {
    if (!checklistAtivo) return;
    setErroOperacao(null);

    const currentUser = user || {
      id: idUsuarioLogado || 'usr-sessao',
      username: usernameLogado || 'usuario',
      name: nomeUsuarioLogado || usernameLogado || 'Responsável Conectado',
      displayName: nomeUsuarioLogado || usernameLogado || 'Responsável Conectado',
      role: 'operator'
    };

    const now = new Date();
    const horaAgora = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const parecer = (parecerCustom !== undefined ? parecerCustom : parecerFilipe).trim();

    const res = ChecklistLimpezaService.finalizarChecklistEtapa8(checklistAtivo.id, {
      usuario: {
        id: currentUser.id,
        username: currentUser.username,
        name: nomeUsuarioLogado || currentUser.name || currentUser.username,
        displayName: currentUser.displayName || nomeUsuarioLogado,
        role: currentUser.role,
        cargo: (currentUser as any)?.cargo,
        isMaster: (currentUser as any)?.isMaster
      },
      parecer: parecer || undefined,
      horarioConclusao: horaAgora
    });

    if (!res.success) {
      setErroOperacao(res.error || 'Não foi possível finalizar o checklist.');
      return;
    }

    const linhaFinalizada = checklistAtivo.linha;
    const loteFinalizado = checklistAtivo.lote;

    carregarDados();
    setParecerFilipe('');
    // Retorno automático para a tela inicial da Limpeza da Linha e liberação da linha
    setSelectedChecklistId(null);
    setSucessoOperacao(`Checklist da linha ${linhaFinalizada} (Lote: ${loteFinalizado}) finalizado com sucesso por ${nomeUsuarioLogado || currentUser.username}! Linha liberada para nova operação e registro movido para Salvos e Finalizados.`);
    setTimeout(() => setSucessoOperacao(null), 6000);
  };

  const handleAprovarPorFilipe = () => {
    handleFinalizarChecklist(parecerFilipe);
  };

  const handleSolicitarCorrecaoPorFilipe = () => {
    if (!checklistAtivo) return;
    if (!user) {
      setErroOperacao('É necessário estar autenticado para solicitar correção.');
      return;
    }

    if (!parecerFilipe.trim()) {
      setErroOperacao('Informe as ressalvas ou pendências na justificativa para que a equipe realize as correções.');
      return;
    }

    const res = ChecklistLimpezaService.avaliarPorFilipe(checklistAtivo.id, {
      decisao: 'SOLICITADA_CORRECAO',
      usuarioAprovador: {
        id: user.id,
        username: user.username,
        name: nomeUsuarioLogado || user.name || user.displayName || user.username || 'Aprovador Autorizado',
        displayName: user.displayName || nomeUsuarioLogado || user.username,
        email: user.email,
        role: user.role,
        isMaster: user.isMaster,
        cargo: user.cargo
      },
      parecer: parecerFilipe.trim(),
      etapaReprovadaNumero: etapaReprovarSelecionada
    });

    if (!res.success) {
      setErroOperacao(res.error || 'Não foi possível registrar a solicitação de correção.');
      return;
    }

    carregarDados();
    setParecerFilipe('');
    setSucessoOperacao(`Correção solicitada para a Etapa ${etapaReprovarSelecionada}. O checklist retornou para essa etapa e preservou o histórico.`);
    setTimeout(() => setSucessoOperacao(null), 5000);
  };

  const renderStatusBadge = (status: ChecklistLimpezaStatus, linhaApta?: boolean) => {
    if (linhaApta || status === 'LINHA_APTA_RECEBIMENTO') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
          <CheckCircle2 size={13} /> LINHA APTA PARA O RECEBIMENTO
        </span>
      );
    }
    switch (status) {
      case 'APROVADO':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
            <CheckCircle2 size={13} /> Aprovado
          </span>
        );
      case 'AGUARDANDO_APROVACAO':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-300 dark:border-amber-700 animate-pulse">
            <Clock size={13} /> Aguardando Aprovação
          </span>
        );
      case 'REPROVADO':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-300 dark:border-rose-700">
            <XCircle size={13} /> Correção Solicitada
          </span>
        );
      case 'EM_ANDAMENTO':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800 dark:bg-blue-950/80 dark:text-blue-300 border border-blue-300 dark:border-blue-700">
            <RefreshCw size={13} className="animate-spin" /> Em Andamento
          </span>
        );
    }
  };

  if (!temPermissaoAcesso) {
    return (
      <div className="w-full max-w-[1600px] mx-auto p-4 sm:p-8 space-y-4">
        <div className="p-6 sm:p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm max-w-lg mx-auto text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center mx-auto">
            <Lock size={24} />
          </div>
          <h3 className="text-base font-black text-slate-800 dark:text-slate-100 uppercase tracking-tight">
            Acesso Restrito ao Módulo
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Seu usuário não possui permissão para visualizar ou preencher o Checklist de Limpeza da Linha. Solicite autorização ao administrador do sistema.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[1600px] mx-auto space-y-5 px-2 sm:px-4 pb-12">
      {/* 1. TOPO CENTRALIZADO: TÍTULO, IDENTIFICAÇÃO E AÇÃO */}
      <div className="p-4 sm:p-5 rounded-2xl border border-teal-200/90 bg-gradient-to-br from-teal-50/90 via-white to-slate-50 dark:border-teal-900/60 dark:from-teal-950/40 dark:via-slate-900 dark:to-slate-900 shadow-xs overflow-hidden">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-3 rounded-2xl bg-teal-600 text-white shadow-md shadow-teal-600/20 shrink-0">
              <Sparkles size={22} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">
                  Checklist de Limpeza da Linha
                </h2>
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300 border border-teal-300 dark:border-teal-800 shrink-0">
                  Fluxo Sequencial (8 Etapas)
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 leading-snug">
                Moega, pé de elevador, batedores, ímãs e conferência técnica final da Etapa 8.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full xl:w-auto justify-start xl:justify-end">
            {/* Botão de Histórico / Alternar Checklist */}
            <button
              type="button"
              onClick={() => setIsSeletorModalOpen(true)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-3 sm:px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer shadow-xs active:scale-95"
              title="Trocar checklist ativo ou consultar histórico"
            >
              <History size={16} className="text-teal-600 shrink-0" />
              <span>Registros ({checklists.length})</span>
            </button>

            {/* Botão de Relatório em PDF */}
            {checklistAtivo && (
              <button
                type="button"
                onClick={handleGerarPdf}
                disabled={isGerandoPdf}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-3 sm:px-4 rounded-xl border border-teal-600 text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40 text-xs font-bold shadow-xs transition-all cursor-pointer active:scale-95 disabled:opacity-50"
                title="Gerar e baixar relatório em PDF do checklist atual"
              >
                <FileDown size={16} className="shrink-0" />
                <span>{isGerandoPdf ? 'Gerando...' : 'Relatório PDF'}</span>
              </button>
            )}

            {/* Botão de Sugestão */}
            <button
              type="button"
              onClick={() => setIsSugestaoModalOpen(true)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-3 sm:px-4 rounded-xl border border-amber-500/50 bg-amber-50/50 dark:bg-amber-950/20 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/40 text-xs font-bold shadow-xs transition-all cursor-pointer active:scale-95"
              title="Enviar sugestão de melhoria para o Checklist de Limpeza da Linha"
            >
              <Lightbulb size={16} className="text-amber-500 shrink-0" />
              <span>Sugestão</span>
            </button>

            {/* Botão de Novo Checklist */}
            <button
              type="button"
              onClick={() => setIsNovoModalOpen(true)}
              className={`${
                checklistAtivo ? 'col-span-2 sm:col-span-1' : ''
              } w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow-md shadow-teal-600/20 transition-all cursor-pointer active:scale-95`}
            >
              <Plus size={16} className="shrink-0" />
              <span>Novo Checklist</span>
            </button>
          </div>
        </div>
      </div>

      {/* Alertas de Operação (Feedback) */}
      {erroOperacao && (
        <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs font-semibold animate-in fade-in">
          <AlertTriangle size={17} className="shrink-0" />
          <span className="flex-1">{erroOperacao}</span>
          <button type="button" onClick={() => setErroOperacao(null)} className="p-1 hover:bg-rose-100 dark:hover:bg-rose-900/40 rounded-lg">
            <X size={14} />
          </button>
        </div>
      )}

      {sucessoOperacao && (
        <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold animate-in fade-in">
          <CheckCircle2 size={17} className="shrink-0" />
          <span className="flex-1">{sucessoOperacao}</span>
          <button type="button" onClick={() => setSucessoOperacao(null)} className="p-1 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 rounded-lg">
            <X size={14} />
          </button>
        </div>
      )}

      {/* NAVEGAÇÃO ENTRE SUB-ABAS: LINHAS E EM ANDAMENTO VS SALVOS E FINALIZADOS */}
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        <button
          type="button"
          onClick={() => {
            setAbaAtiva('EM_ANDAMENTO');
          }}
          className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-3 sm:px-5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer shadow-xs active:scale-95 ${
            abaAtiva === 'EM_ANDAMENTO'
              ? 'bg-teal-600 text-white shadow-md shadow-teal-600/20'
              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 border border-slate-200 dark:border-slate-700'
          }`}
        >
          <Layers size={17} className="shrink-0" />
          <span>
            <span className="hidden sm:inline">Linhas e </span>Em Andamento ({checklistsEmAndamento.length})
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setAbaAtiva('FINALIZADOS');
          }}
          className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-3 sm:px-5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer shadow-xs active:scale-95 ${
            abaAtiva === 'FINALIZADOS'
              ? 'bg-teal-600 text-white shadow-md shadow-teal-600/20'
              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 border border-slate-200 dark:border-slate-700'
          }`}
        >
          <CheckCircle2 size={17} className="shrink-0" />
          <span>
            <span className="hidden sm:inline">Salvos e </span>Finalizados ({checklistsFinalizados.length})
          </span>
        </button>
      </div>

      {abaAtiva === 'EM_ANDAMENTO' ? (
        checklistAtivo ? (
          <>
            {/* BARRA DE NAVEGAÇÃO: VOLTAR PARA O PAINEL DAS LINHAS */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 sm:p-3.5 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 shadow-2xs">
              <div className="flex items-center justify-between gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setSelectedChecklistId(null)}
                  className="inline-flex items-center justify-center gap-1.5 h-11 px-3.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-750 text-xs font-bold shadow-xs transition-all cursor-pointer active:scale-95"
                >
                  <ArrowLeft size={16} className="text-teal-600 shrink-0" />
                  <span>Painel de Linhas</span>
                </button>

                <button
                  type="button"
                  onClick={() => setChecklistParaExcluir(checklistAtivo)}
                  className="sm:hidden inline-flex items-center justify-center gap-1.5 h-11 px-3 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-bold transition-all cursor-pointer shadow-xs active:scale-95 shrink-0"
                  title="Excluir este checklist"
                  aria-label="Excluir este checklist"
                >
                  <Trash2 size={15} className="shrink-0" />
                  <span>Excluir</span>
                </button>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold text-slate-500">Linha:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100">{checklistAtivo.linha}</span>
                  <span className="text-slate-300 dark:text-slate-600">•</span>
                  <span className="font-semibold text-slate-500">Lote:</span>
                  <span className="font-mono font-bold text-teal-700 dark:text-teal-300">{checklistAtivo.lote || '—'}</span>
                </div>

                <button
                  type="button"
                  onClick={() => setChecklistParaExcluir(checklistAtivo)}
                  className="hidden sm:inline-flex items-center justify-center gap-2 h-10 px-3.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 text-xs font-bold transition-all cursor-pointer shadow-xs active:scale-95 shrink-0"
                  title="Excluir este checklist"
                >
                  <Trash2 size={15} className="shrink-0" />
                  <span>Excluir Checklist</span>
                </button>
              </div>
            </div>

            {/* 2. CARD PRINCIPAL CENTRALIZADO: IDENTIFICAÇÃO E PROGRESSO DAS 8 ETAPAS */}
          <div className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-mono font-bold text-teal-600 dark:text-teal-400">
                    {checklistAtivo.id}
                  </span>
                  {renderStatusBadge(checklistAtivo.status, checklistAtivo.linhaAptaParaRecebimento)}
                </div>
                <h3 className="text-base sm:text-xl font-black text-slate-900 dark:text-slate-100">
                  {checklistAtivo.linha}
                </h3>
              </div>

              {/* Informações Resumidas */}
              <div className="grid grid-cols-2 sm:flex sm:items-center gap-3 sm:gap-4 text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/50 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800">
                <div>
                  <span className="block text-[10px] uppercase font-bold text-slate-400">Lote</span>
                  <strong className="font-mono text-teal-700 dark:text-teal-300 truncate block max-w-[130px]" title={checklistAtivo.lote || '—'}>
                    {checklistAtivo.lote || '—'}
                  </strong>
                </div>
                <div>
                  <span className="block text-[10px] uppercase font-bold text-slate-400">Data</span>
                  <strong className="font-mono">{checklistAtivo.dataExecucao.split('-').reverse().join('/')}</strong>
                </div>
                <div>
                  <span className="block text-[10px] uppercase font-bold text-slate-400">Início</span>
                  <strong className="font-mono">{checklistAtivo.horarioInicio}</strong>
                </div>
                {checklistAtivo.horarioConclusao && (
                  <div>
                    <span className="block text-[10px] uppercase font-bold text-slate-400">Conclusão</span>
                    <strong className="font-mono text-emerald-600 dark:text-emerald-400">{checklistAtivo.horarioConclusao}</strong>
                  </div>
                )}
                <div className="col-span-2 sm:col-span-1">
                  <span className="block text-[10px] uppercase font-bold text-slate-400">Criado Por</span>
                  <strong className="font-semibold truncate block max-w-[150px]" title={checklistAtivo.criadoPor || checklistAtivo.responsavelLimpeza}>
                    {checklistAtivo.criadoPor || checklistAtivo.responsavelLimpeza}
                  </strong>
                </div>
              </div>
            </div>

            {/* Barra de Progresso Visual e Contagem */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5 font-bold">
                <span className="text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <ClipboardCheck size={15} className="text-teal-600" />
                  Progresso da Limpeza:
                </span>
                <span className="font-mono text-teal-700 dark:text-teal-400 text-sm">
                  {progresso?.concluidas} de 8 concluídas ({progresso?.porcentagem}%)
                </span>
              </div>

              <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden p-0.5 border border-slate-200 dark:border-slate-700">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    progresso?.porcentagem === 100
                      ? 'bg-emerald-500'
                      : checklistAtivo.status === 'REPROVADO'
                      ? 'bg-amber-500'
                      : 'bg-teal-600'
                  }`}
                  style={{ width: `${progresso?.porcentagem || 0}%` }}
                />
              </div>
            </div>

            {/* Stepper Visual Centralizado (8 passos) */}
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 pt-1">
              {ETAPAS_LIMPEZA_CONFIG.map(et => {
                const reg = checklistAtivo.etapas[et.numero];
                const isConcluida = Boolean(reg?.concluida);
                const isLiberada = reg?.statusEtapa === 'EM_ANDAMENTO' || (!isConcluida && checklistAtivo.etapaAtualLiberada === et.numero);
                const isReprovada = reg?.statusEtapa === 'REPROVADA';
                const isBloqueada = !isConcluida && !isLiberada && !isReprovada;

                return (
                  <button
                    key={et.numero}
                    type="button"
                    onClick={() => {
                      const el = document.getElementById(`etapa-card-${et.numero}`);
                      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    title={`Ir para a Etapa ${et.numero}`}
                    className={`flex flex-col items-center justify-center p-2 rounded-xl text-center border transition-all cursor-pointer active:scale-95 ${
                      isConcluida
                        ? 'border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                        : isLiberada
                        ? 'border-teal-500 bg-teal-50 dark:border-teal-600 dark:bg-teal-950/50 text-teal-800 dark:text-teal-200 ring-2 ring-teal-500/30'
                        : isReprovada
                        ? 'border-rose-300 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300'
                        : 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/40 text-slate-400 opacity-60'
                    }`}
                  >
                    <span className="text-xs font-black">
                      {isConcluida ? '✓' : isBloqueada ? <Lock size={12} className="inline" /> : et.numero}
                    </span>
                    <span className="text-[9px] font-bold uppercase truncate max-w-full">
                      Etapa {et.numero}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Pendências de liberação */}
            {progresso && progresso.pendencias.length > 0 && checklistAtivo.status !== 'APROVADO' && (
              <div className="p-3.5 rounded-xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 text-amber-900 dark:text-amber-200 text-xs space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <AlertTriangle size={15} className="text-amber-600 shrink-0" />
                  Próxima ação requerida:
                </div>
                <p className="text-[11px] font-medium pl-5">
                  Execute e confirme a <strong>Etapa {checklistAtivo.etapaAtualLiberada}</strong> para desbloquear a sequência.
                </p>
              </div>
            )}
          </div>

          {/* 3. LISTAGEM CENTRALIZADA DAS 8 ETAPAS BLOQUEANTES */}
          <div className="space-y-3.5">
            <div className="flex items-center justify-between px-1">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Layers size={15} />
                Etapas Operacionais em Sequência (1 a 8)
              </h4>
              <span className="text-[11px] text-slate-400">
                Cada etapa só é liberada após a conclusão da anterior
              </span>
            </div>

            {ETAPAS_LIMPEZA_CONFIG.map(etapaDef => {
              const reg = getRegistroEtapa(checklistAtivo.etapas, etapaDef.numero);
              const isConcluida = Boolean(reg?.concluida);
              const isReprovada = reg?.statusEtapa === 'REPROVADA';
              const isLiberada =
                !isConcluida &&
                (checklistAtivo.etapaAtualLiberada === etapaDef.numero || reg?.statusEtapa === 'EM_ANDAMENTO');
              const isBloqueada = !isConcluida && !isLiberada && !isReprovada;
              const isEtapaFoto = etapaDef.fotoObrigatoria;
              const fotosEtapa = getFotosEtapa(reg);
              const temFoto = fotosEtapa.length > 0;

              return (
                <React.Fragment key={etapaDef.numero}>
                  <div
                    id={`etapa-card-${etapaDef.numero}`}
                    className={`p-4 sm:p-5 rounded-2xl border transition-all ${
                    isConcluida
                      ? 'border-emerald-200 bg-emerald-50/20 dark:border-emerald-900/60 dark:bg-emerald-950/10'
                      : isLiberada
                      ? 'border-2 border-teal-500 bg-teal-50/30 dark:border-teal-500 dark:bg-teal-950/20 shadow-md ring-2 ring-teal-500/20'
                      : isReprovada
                      ? 'border-2 border-rose-400 bg-rose-50/40 dark:border-rose-800 dark:bg-rose-950/30'
                      : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/40 opacity-70'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    {/* Indicador Numérico e Textos da Etapa */}
                    <div className="flex items-start gap-3.5 flex-1 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm shrink-0 ${
                          isConcluida
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : isLiberada
                            ? 'bg-teal-600 text-white shadow-md animate-pulse'
                            : isReprovada
                            ? 'bg-rose-600 text-white'
                            : 'bg-slate-200 text-slate-500 dark:bg-slate-800 dark:text-slate-400 border border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {isConcluida ? (
                          <CheckCircle2 size={18} />
                        ) : isBloqueada ? (
                          <Lock size={16} />
                        ) : (
                          etapaDef.numero
                        )}
                      </div>

                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h5 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 break-words">
                            {etapaDef.numero === 7
                              ? 'Etapa 7 – Aprovação e liberação da linha para recebimento de grãos.'
                              : etapaDef.numero === 8
                              ? 'Etapa 8'
                              : `${etapaDef.numero}. ${etapaDef.titulo}`}
                          </h5>

                          {/* Identificação Permanente do Lote da Limpeza */}
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300 border border-teal-200 dark:border-teal-800 shrink-0" title={`Lote vinculado: ${checklistAtivo.lote || '—'}`}>
                            Lote: {checklistAtivo.lote || '—'}
                          </span>

                          {/* Badges de Estado */}
                          {isConcluida && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300">
                              ✓ Concluída
                            </span>
                          )}

                          {isLiberada && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300 border border-teal-300 animate-pulse">
                              ● Liberada para Execução
                            </span>
                          )}

                          {isBloqueada && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                              <Lock size={10} /> Bloqueada
                            </span>
                          )}

                          {isReprovada && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-300">
                              ✕ Correção Solicitada
                            </span>
                          )}

                          {reg?.validadaAutomaticamente && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300">
                              <CheckCircle2 size={11} /> Validada por Continuidade
                            </span>
                          )}

                          {etapaDef.fotoObrigatoria && !reg?.validadaAutomaticamente && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300 border border-teal-300">
                              <Camera size={11} /> Foto Obrigatória
                            </span>
                          )}

                          {etapaDef.numero === 8 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-300 dark:border-slate-700">
                              Opcional
                            </span>
                          )}
                        </div>

                        {etapaDef.numero !== 7 && (
                          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                            {etapaDef.descricao}
                          </p>
                        )}

                        {/* Motivo de Reprovação (se houver) */}
                        {isReprovada && reg?.motivoReprovacao && (
                          <div className="p-2.5 rounded-xl bg-rose-100/80 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-900 text-rose-900 dark:text-rose-200 text-xs">
                            <strong>Ressalva da Conferência:</strong> {reg.motivoReprovacao}
                          </div>
                        )}

                        {/* Data/Hora de Conclusão */}
                        {isConcluida && reg?.dataHoraConclusao && (
                          <div className="flex items-center gap-2 pt-1 text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                            <span>Concluída por: <strong>{reg.responsavel || checklistAtivo.responsavelLimpeza}</strong></span>
                            <span>•</span>
                            <span className="font-mono">{new Date(reg.dataHoraConclusao).toLocaleString('pt-BR')}</span>
                          </div>
                        )}

                        {/* Indicador de Validação Automática por Continuidade da Limpeza Anterior */}
                        {reg?.validadaAutomaticamente && (
                          <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 mt-2">
                            <div className="flex items-center gap-2">
                              <CheckCircle2 size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                              <span className="font-semibold">
                                Validada automaticamente por continuidade da limpeza anterior
                              </span>
                            </div>
                            {reg.checklistOrigemId && (
                              <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300 bg-emerald-100/70 dark:bg-emerald-900/60 px-2 py-0.5 rounded-md shrink-0">
                                Ref: {reg.checklistOrigemId}{reg.loteOrigem ? ` • Lote: ${reg.loteOrigem}` : ''}{reg.dataOrigem ? ` • ${reg.dataOrigem}` : ''}
                              </span>
                            )}
                          </div>
                        )}

                        {/* ETAPA 2: FORMULÁRIO OBRIGATÓRIO DE LIMPEZA DO DIA ANTERIOR */}
                        {etapaDef.numero === 2 && (
                          <div className="mt-3.5 pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
                            {/* Inputs ocultos de câmera e arquivo exclusivos para a Etapa 2 */}
                            <input
                              id="camera-input-etapa-2"
                              type="file"
                              accept="image/*"
                              capture="environment"
                              ref={el => {
                                cameraInputRefs.current[2] = el;
                              }}
                              onChange={e => {
                                const file = e.target.files?.[0];
                                if (file) handleUploadFotoEtapa(2, file);
                                e.target.value = '';
                              }}
                              className="sr-only"
                              aria-label="Tirar foto da limpeza do dia anterior"
                            />
                            <input
                              id="arquivo-input-etapa-2"
                              type="file"
                              accept="image/*"
                              ref={el => {
                                arquivoInputRefs.current[2] = el;
                              }}
                              onChange={e => {
                                const file = e.target.files?.[0];
                                if (file) handleUploadFotoEtapa(2, file);
                                e.target.value = '';
                              }}
                              className="sr-only"
                              aria-label="Anexar arquivo de foto da limpeza do dia anterior"
                            />

                            <div className="p-4 rounded-2xl border-2 border-teal-500/50 bg-teal-50/50 dark:bg-teal-950/30 space-y-3.5 shadow-xs">
                              <div className="flex items-start gap-3">
                                <div className="p-2 rounded-xl bg-teal-600 text-white shrink-0 mt-0.5 shadow-xs">
                                  <Clock size={18} />
                                </div>
                                <div>
                                  <h4 className="text-sm sm:text-base font-black text-slate-900 dark:text-slate-100">
                                    A limpeza foi realizada após o último recebimento do dia anterior?
                                  </h4>
                                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                                    Selecione SIM ou NÃO. A opção SIM verifica as evidências da limpeza anterior e valida automaticamente as etapas 2 a 6 por continuidade.
                                  </p>
                                </div>
                              </div>

                              {/* Checkboxes interativos táteis com visual de destaque */}
                              <div className="flex flex-wrap items-center gap-3 pt-1">
                                <button
                                  type="button"
                                  disabled={isBloqueada}
                                  onClick={handleIniciarEtapa2Sim}
                                  className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2.5 h-12 px-6 rounded-xl border-2 text-xs sm:text-sm font-black transition-all cursor-pointer shadow-xs active:scale-95 ${
                                    reg?.respostaDiaAnterior === 'SIM'
                                      ? 'border-emerald-600 bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200 ring-2 ring-emerald-500/40'
                                      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-850 text-slate-700 dark:text-slate-200 hover:border-teal-500'
                                  }`}
                                >
                                  <span className={`w-5 h-5 rounded-md border flex items-center justify-center ${
                                    reg?.respostaDiaAnterior === 'SIM' ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-400'
                                  }`}>
                                    {reg?.respostaDiaAnterior === 'SIM' && <Check size={14} />}
                                  </span>
                                  <span>SIM</span>
                                </button>

                                <button
                                  type="button"
                                  disabled={isBloqueada}
                                  onClick={() => setModalConfirmarNaoEtapa2(true)}
                                  className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2.5 h-12 px-6 rounded-xl border-2 text-xs sm:text-sm font-black transition-all cursor-pointer shadow-xs active:scale-95 ${
                                    reg?.respostaDiaAnterior === 'NAO'
                                      ? 'border-amber-600 bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200 ring-2 ring-amber-500/40'
                                      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-850 text-slate-700 dark:text-slate-200 hover:border-amber-400'
                                  }`}
                                >
                                  <span className={`w-5 h-5 rounded-md border flex items-center justify-center ${
                                    reg?.respostaDiaAnterior === 'NAO' ? 'border-amber-600 bg-amber-600 text-white' : 'border-slate-400'
                                  }`}>
                                    {reg?.respostaDiaAnterior === 'NAO' && <Check size={14} />}
                                  </span>
                                  <span>NÃO</span>
                                </button>
                              </div>

                              {/* Se SIM selecionado: área de foto obrigatória */}
                              {reg?.respostaDiaAnterior === 'SIM' && (
                                <div className="pt-3 border-t border-teal-200/80 dark:border-teal-900 space-y-3 animate-in fade-in">
                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                                      <Camera size={15} className="text-teal-600 dark:text-teal-400" />
                                      <span>Foto Comprobatória da Limpeza do Dia Anterior (Obrigatória)</span>
                                    </span>
                                    {getFotosEtapa(reg).length > 0 && (
                                      <span className="text-xs font-black text-emerald-600 dark:text-emerald-400">
                                        ✓ Comprovação fotográfica registrada
                                      </span>
                                    )}
                                  </div>

                                  {/* Miniatura da foto anexada com clique para ampliação */}
                                  {getFotosEtapa(reg).length > 0 && (
                                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                                      {getFotosEtapa(reg).map((f, idx) => (
                                        <div key={f.id || idx} className="relative group shrink-0">
                                          <button
                                            type="button"
                                            onClick={() => setFotoVisualizando({
                                              url: f.url,
                                              titulo: `Etapa 2 — Limpeza do Dia Anterior (Foto ${idx + 1})`,
                                              dataHora: f.enviadoEm
                                            })}
                                            className="w-16 h-16 rounded-xl overflow-hidden border-2 border-emerald-500 bg-slate-100 dark:bg-slate-800 shrink-0 cursor-pointer hover:ring-2 hover:ring-teal-400 transition"
                                            title="Clique para ampliar a foto"
                                          >
                                            <img src={f.url} alt="Comprovante Etapa 2" className="w-full h-full object-cover" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleRemoverFoto(2, f.id, f.url);
                                            }}
                                            className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center text-[10px] shadow-md cursor-pointer opacity-90 group-hover:opacity-100 transition z-10"
                                            title="Excluir esta foto"
                                          >
                                            <Trash2 size={11} />
                                          </button>
                                        </div>
                                      ))}
                                    </div>
                                  )}

                                  {/* Botões para Tirar Foto com Câmera ou Anexar Arquivo */}
                                  <div className="flex flex-wrap items-center gap-2 pt-1">
                                    <label
                                      htmlFor="camera-input-etapa-2"
                                      role="button"
                                      tabIndex={0}
                                      className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer shadow-xs active:scale-95 transition-all"
                                    >
                                      <Camera size={16} className="text-teal-600 dark:text-teal-400" />
                                      <span>Tirar Foto</span>
                                    </label>
                                    <label
                                      htmlFor="arquivo-input-etapa-2"
                                      role="button"
                                      tabIndex={0}
                                      className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer shadow-xs active:scale-95 transition-all"
                                    >
                                      <Upload size={16} className="text-teal-600 dark:text-teal-400" />
                                      <span>Anexar Arquivo</span>
                                    </label>
                                  </div>
                                </div>
                              )}

                              {/* Alerta se respondeu NÃO */}
                              {reg?.respostaDiaAnterior === 'NAO' && (
                                <div className="p-3 rounded-xl bg-amber-100/90 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-900 text-amber-900 dark:text-amber-200 text-xs space-y-1">
                                  <strong className="block font-bold">Restrição Operacional Ativa</strong>
                                  <span>A limpeza após o último recebimento do dia anterior não foi realizada. As etapas seguintes continuam bloqueadas.</span>
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {/* ETAPA 7: LIBERAÇÃO DA LINHA PARA RECEBIMENTO */}
                        {etapaDef.numero === 7 && (
                          <div className="mt-3.5 pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
                            <div className="p-4 rounded-2xl border-2 border-emerald-500/50 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-3">
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="flex items-center gap-3">
                                  <div className="p-2.5 rounded-xl bg-emerald-600 text-white shrink-0 shadow-xs">
                                    <ShieldCheck size={22} />
                                  </div>
                                  <div>
                                    <h4 className="text-sm sm:text-base font-black text-slate-900 dark:text-slate-100 uppercase tracking-tight">
                                      Aprovação e Liberação da Linha para Recebimento
                                    </h4>
                                    <p className="text-xs text-slate-600 dark:text-slate-300">
                                      A Etapa 7 é responsável pela aprovação e liberação oficial da linha para o recebimento de grãos. Não depende da Etapa 8.
                                    </p>
                                  </div>
                                </div>

                                {checklistAtivo.linhaAptaParaRecebimento ? (
                                  <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-black bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200 border-2 border-emerald-400 shadow-xs">
                                    <CheckCircle2 size={18} className="text-emerald-600 dark:text-emerald-400" />
                                    <span>LINHA APROVADA E LIBERADA</span>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={!submissaoStatus.pode}
                                    onClick={handleAbrirAprovacaoLinhaEtapa7}
                                    className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-black shadow-lg shadow-emerald-600/30 cursor-pointer transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
                                    title={submissaoStatus.pode ? "Aprovar liberação da linha para recebimento" : "Conclua as etapas de 1 a 6 e anexe a foto da etapa 7 para aprovar a liberação"}
                                  >
                                    <ShieldCheck size={18} className="shrink-0" />
                                    <span>Aprovar Liberação da Linha</span>
                                  </button>
                                )}
                              </div>

                              {checklistAtivo.liberacaoRecebimento?.aprovada && (
                                <div className="p-3 rounded-xl bg-white dark:bg-slate-850 border border-emerald-300 dark:border-emerald-800 text-xs text-slate-700 dark:text-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                                  <div>
                                    <span>Liberada por: <strong>{checklistAtivo.liberacaoRecebimento.aprovadoPor}</strong></span>
                                    {checklistAtivo.liberacaoRecebimento.parecer && (
                                      <span className="block text-[11px] text-slate-500 italic mt-0.5">
                                        &ldquo;{checklistAtivo.liberacaoRecebimento.parecer}&rdquo;
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-[11px] font-mono text-slate-400">
                                    {new Date(checklistAtivo.liberacaoRecebimento.dataHora).toLocaleString('pt-BR')}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Campo de Observações Técnicas da Etapa (Etapas 1 a 7) */}
                        {!isBloqueada && etapaDef.numero !== 8 && (
                          <div className="mt-3 pt-2.5 border-t border-slate-200/60 dark:border-slate-800/60">
                            <div className="flex items-center justify-between mb-1.5">
                              <label
                                htmlFor={`obs-etapa-${etapaDef.numero}`}
                                className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5"
                              >
                                <FileText size={13} className="text-teal-600 dark:text-teal-400" />
                                <span>
                                  {etapaDef.numero === 7
                                    ? 'Observações Técnicas da Limpeza dos Ímãs'
                                    : `Observações da Etapa ${etapaDef.numero}`}
                                </span>
                              </label>
                              {observacoesEtapas[etapaDef.numero]?.trim() !== (reg?.observacoes || '').trim() && (
                                <button
                                  type="button"
                                  onClick={() => handleSalvarObservacaoEtapa(etapaDef.numero)}
                                  disabled={salvandoObsEtapa === etapaDef.numero}
                                  className="text-[11px] font-bold text-teal-600 dark:text-teal-400 hover:underline flex items-center gap-1 cursor-pointer"
                                  title="Salvar apenas o texto digitado"
                                >
                                  {salvandoObsEtapa === etapaDef.numero ? (
                                    <>
                                      <RefreshCw size={11} className="animate-spin" />
                                      <span>Salvando...</span>
                                    </>
                                  ) : (
                                    <>
                                      <Check size={11} />
                                      <span>Salvar Anotação</span>
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                            <textarea
                              id={`obs-etapa-${etapaDef.numero}`}
                              value={observacoesEtapas[etapaDef.numero] ?? ''}
                              onChange={e => {
                                const val = e.target.value;
                                setObservacoesEtapas(prev => ({ ...prev, [etapaDef.numero]: val }));
                              }}
                              placeholder={
                                etapaDef.numero === 7
                                  ? 'Descreva as condições dos ímãs de segurança, desimpregnação de partículas ferrosas ou anotações técnicas...'
                                  : `Anotações e observações da etapa ${etapaDef.numero}...`
                              }
                              className="w-full text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500 transition"
                              rows={2}
                            />
                          </div>
                        )}

                        {/* ETAPA 8: FORMULÁRIO COMPLETO — LIMPEZA PÓS-RECEBIMENTO (SUPERFICIAL OU COMPLETA) */}
                        {etapaDef.numero === 8 && (
                          <div className="mt-4 pt-3 border-t border-slate-200/80 dark:border-slate-800 space-y-4">
                            {isConcluida ? (
                              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-3">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                  <span className="text-xs font-black uppercase text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                                    <CheckCircle2 size={16} />
                                    Modalidade Realizada: {reg?.tipoLimpeza === 'SUPERFICIAL' ? 'Limpeza Superficial' : 'Limpeza Completa'}
                                  </span>
                                  <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
                                    {reg?.dataHoraConclusao ? new Date(reg.dataHoraConclusao).toLocaleString('pt-BR') : ''}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-700 dark:text-slate-300">
                                  {reg?.tipoLimpeza === 'SUPERFICIAL'
                                    ? 'Limpeza da área externa da moega e do chão da balança de bag concluída com sucesso.'
                                    : 'Limpeza completa realizada com comprovação fotográfica dos 5 pontos operacionais obrigatórios.'}
                                </p>
                                {reg?.tipoLimpeza === 'COMPLETA' && reg?.itensLimpezaCompleta && (
                                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-emerald-200/60 dark:border-emerald-800/60">
                                    {ITENS_LIMPEZA_COMPLETA_ETAPA8.map(itemCfg => {
                                      const itemSalvo = reg.itensLimpezaCompleta?.[itemCfg.id];
                                      return (
                                        <div key={itemCfg.id} className="p-2 rounded-lg bg-white dark:bg-slate-850 border border-emerald-200 dark:border-emerald-800 text-[11px] space-y-1">
                                          <span className="font-bold block truncate text-slate-800 dark:text-slate-200" title={itemCfg.titulo}>
                                            {itemCfg.numeroItem}. {itemCfg.titulo.split('—')[0]}
                                          </span>
                                          {itemSalvo?.foto?.url && (
                                            <button
                                              type="button"
                                              onClick={() => setFotoVisualizando({
                                                url: itemSalvo.foto!.url,
                                                titulo: itemCfg.titulo,
                                                dataHora: itemSalvo.dataHora
                                              })}
                                              className="w-full h-16 rounded overflow-hidden border border-emerald-300 dark:border-emerald-700 block cursor-pointer hover:ring-2 hover:ring-teal-500"
                                            >
                                              <img src={itemSalvo.foto.url} alt={itemCfg.titulo} className="w-full h-full object-cover" />
                                            </button>
                                          )}
                                          <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold block">✓ Concluído</span>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            ) : isBloqueada ? (
                              <div className="p-3.5 rounded-xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-500 flex items-center gap-2">
                                <Lock size={15} className="shrink-0 text-slate-400" />
                                <span>Esta etapa fica disponível para preenchimento após a aprovação da linha (Etapa 7) e conclusão do recebimento.</span>
                              </div>
                            ) : (
                              <div className="space-y-4">
                                {/* Pergunta Obrigatória */}
                                <div className="space-y-2">
                                  <label className="block text-xs sm:text-sm font-black text-slate-800 dark:text-slate-100">
                                    Qual tipo de limpeza foi realizada?
                                  </label>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    <button
                                      type="button"
                                      onClick={() => setTipoLimpezaEtapa8('SUPERFICIAL')}
                                      className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                                        tipoLimpezaEtapa8 === 'SUPERFICIAL'
                                          ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/50 ring-2 ring-teal-500/30'
                                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300'
                                      }`}
                                    >
                                      <div className="flex items-center justify-between mb-1">
                                        <strong className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                                          Opção A — Limpeza Superficial
                                        </strong>
                                        <span className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                                          tipoLimpezaEtapa8 === 'SUPERFICIAL' ? 'border-teal-600 bg-teal-600' : 'border-slate-300'
                                        }`}>
                                          {tipoLimpezaEtapa8 === 'SUPERFICIAL' && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                                        </span>
                                      </div>
                                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                        Limpeza da área externa da moega e do chão da balança de bag. Não exige as 5 fotos.
                                      </p>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => setTipoLimpezaEtapa8('COMPLETA')}
                                      className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                                        tipoLimpezaEtapa8 === 'COMPLETA'
                                          ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/50 ring-2 ring-teal-500/30'
                                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300'
                                      }`}
                                    >
                                      <div className="flex items-center justify-between mb-1">
                                        <strong className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                                          Opção B — Limpeza Completa
                                        </strong>
                                        <span className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                                          tipoLimpezaEtapa8 === 'COMPLETA' ? 'border-teal-600 bg-teal-600' : 'border-slate-300'
                                        }`}>
                                          {tipoLimpezaEtapa8 === 'COMPLETA' && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                                        </span>
                                      </div>
                                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                        Exige o cumprimento dos 5 itens obrigatórios com comprovação fotográfica individual.
                                      </p>
                                    </button>
                                  </div>
                                </div>

                                {/* Conteúdo da Limpeza Superficial */}
                                {tipoLimpezaEtapa8 === 'SUPERFICIAL' && (
                                  <div className="p-3.5 rounded-xl border border-teal-200 dark:border-teal-900 bg-teal-50/50 dark:bg-teal-950/30 text-xs space-y-3">
                                    <div className="flex items-start gap-2.5">
                                      <CheckCircle2 size={18} className="text-teal-600 shrink-0 mt-0.5" />
                                      <div>
                                        <strong className="text-slate-800 dark:text-slate-100 block">
                                          Procedimento de Limpeza Superficial
                                        </strong>
                                        <span className="text-slate-600 dark:text-slate-300 text-[11px]">
                                          Varrição e higienização da área externa da moega e do chão ao redor da balança de bag. A finalização deste procedimento não exige o envio de fotos dos 5 pontos internos.
                                        </span>
                                      </div>
                                    </div>

                                    <div className="flex justify-end pt-1">
                                      <button
                                        type="button"
                                        onClick={handleFinalizarLimpezaSuperficial}
                                        className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-black shadow-md shadow-teal-600/20 transition-all cursor-pointer active:scale-95 whitespace-nowrap"
                                      >
                                        <CheckCircle2 size={16} />
                                        <span>Confirmar e Finalizar Limpeza Superficial</span>
                                      </button>
                                    </div>
                                  </div>
                                )}

                                {/* Conteúdo da Limpeza Completa (Lista Vertical de 5 Itens) */}
                                {tipoLimpezaEtapa8 === 'COMPLETA' && (
                                  <div className="space-y-3 pt-1">
                                    <div className="flex items-center justify-between pb-1">
                                      <span className="text-xs font-black uppercase text-slate-700 dark:text-slate-300 tracking-wider">
                                        5 Itens Obrigatórios com Comprovação Fotográfica
                                      </span>
                                      <span className="text-xs font-bold text-teal-700 dark:text-teal-300">
                                        {Object.values(itensLimpezaCompletaDraft).filter(it => it.foto?.url).length} de 5 concluídos
                                      </span>
                                    </div>

                                    <div className="space-y-2.5">
                                      {ITENS_LIMPEZA_COMPLETA_ETAPA8.map(itemCfg => {
                                        const itemDraft = itensLimpezaCompletaDraft[itemCfg.id];
                                        const temFotoItem = Boolean(itemDraft?.foto?.url);
                                        const isProcessando = isProcessandoFotoItem8 === itemCfg.id;

                                        return (
                                          <div
                                            key={itemCfg.id}
                                            className={`p-3 sm:p-3.5 rounded-xl border transition-all ${
                                              temFotoItem
                                                ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/30 dark:bg-emerald-950/20'
                                                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-850'
                                            }`}
                                          >
                                            {/* Inputs ocultos de câmera e arquivo para cada item */}
                                            <input
                                              type="file"
                                              accept="image/*"
                                              capture="environment"
                                              ref={el => { cameraInputRefsItem8.current[itemCfg.id] = el; }}
                                              onChange={e => {
                                                const file = e.target.files?.[0];
                                                if (file) handleUploadFotoItemEtapa8(itemCfg.id, file);
                                                e.target.value = '';
                                              }}
                                              className="sr-only"
                                            />
                                            <input
                                              type="file"
                                              accept="image/*"
                                              ref={el => { arquivoInputRefsItem8.current[itemCfg.id] = el; }}
                                              onChange={e => {
                                                const file = e.target.files?.[0];
                                                if (file) handleUploadFotoItemEtapa8(itemCfg.id, file);
                                                e.target.value = '';
                                              }}
                                              className="sr-only"
                                            />

                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                                                <span className={`w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                                                  temFotoItem
                                                    ? 'bg-emerald-600 text-white'
                                                    : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                                                }`}>
                                                  {itemCfg.numeroItem}
                                                </span>
                                                <div className="min-w-0">
                                                  <div className="flex flex-wrap items-center gap-2">
                                                    <strong className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                                                      {itemCfg.titulo}
                                                    </strong>
                                                    {temFotoItem ? (
                                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300">
                                                        ✓ Concluído
                                                      </span>
                                                    ) : (
                                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300">
                                                        ● Pendente
                                                      </span>
                                                    )}
                                                  </div>
                                                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                                    {itemCfg.orientacaoFoto}
                                                  </p>
                                                </div>
                                              </div>

                                              <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                                                {/* Miniatura se já possuir foto */}
                                                {temFotoItem && itemDraft?.foto?.url && (
                                                  <div className="relative group shrink-0">
                                                    <button
                                                      type="button"
                                                      onClick={() => setFotoVisualizando({
                                                        url: itemDraft.foto!.url,
                                                        titulo: itemCfg.titulo,
                                                        dataHora: itemDraft.dataHora
                                                      })}
                                                      className="w-11 h-11 rounded-lg overflow-hidden border-2 border-emerald-500 bg-slate-100 dark:bg-slate-800 shrink-0 cursor-pointer hover:ring-2 hover:ring-teal-400 transition"
                                                      title="Visualizar foto ampliada"
                                                    >
                                                      <img src={itemDraft.foto.url} alt={itemCfg.titulo} className="w-full h-full object-cover" />
                                                    </button>
                                                    <button
                                                      type="button"
                                                      onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleRemoverFoto(8, itemDraft.foto!.id, itemDraft.foto!.url, itemCfg.id);
                                                      }}
                                                      className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center text-[10px] shadow-md cursor-pointer opacity-90 group-hover:opacity-100 transition z-10"
                                                      title="Excluir esta foto"
                                                    >
                                                      <Trash2 size={11} />
                                                    </button>
                                                  </div>
                                                )}

                                                {/* Botões de foto para o item */}
                                                <button
                                                  type="button"
                                                  disabled={isProcessando}
                                                  onClick={() => cameraInputRefsItem8.current[itemCfg.id]?.click()}
                                                  className="inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer shadow-xs active:scale-95 transition-all"
                                                  title="Tirar foto com a câmera"
                                                >
                                                  {isProcessando ? (
                                                    <RefreshCw size={14} className="animate-spin text-teal-600" />
                                                  ) : (
                                                    <Camera size={14} className="text-teal-600 dark:text-teal-400" />
                                                  )}
                                                  <span>Foto</span>
                                                </button>

                                                <button
                                                  type="button"
                                                  disabled={isProcessando}
                                                  onClick={() => arquivoInputRefsItem8.current[itemCfg.id]?.click()}
                                                  className="inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer shadow-xs active:scale-95 transition-all"
                                                  title="Anexar arquivo de foto"
                                                >
                                                  <Upload size={14} className="text-teal-600 dark:text-teal-400" />
                                                  <span>Anexar</span>
                                                </button>
                                              </div>
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>

                                    {/* Ação de Finalização da Limpeza Completa */}
                                    <div className="flex justify-end pt-2">
                                      <button
                                        type="button"
                                        onClick={handleFinalizarLimpezaCompleta}
                                        className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-black shadow-md shadow-teal-600/20 transition-all cursor-pointer active:scale-95 whitespace-nowrap"
                                      >
                                        <CheckCircle2 size={17} />
                                        <span>Finalizar Limpeza Completa ({Object.values(itensLimpezaCompletaDraft).filter(it => it.foto?.url).length}/5 Fotos)</span>
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* AÇÕES DA ETAPA (RESPONSIVIDADE E BOTÕES TÁTEIS) */}
                    <div className="self-stretch sm:self-center shrink-0 pt-2 sm:pt-0">
                      {/* ESTADO BLOQUEADO: BOTÃO DESABILITADO */}
                      {isBloqueada && (
                        <div className="inline-flex items-center justify-center gap-1.5 w-full sm:w-auto h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 text-slate-400 text-xs font-bold cursor-not-allowed">
                          <Lock size={14} />
                          <span>Bloqueada</span>
                        </div>
                      )}

                      {/* ETAPA 1: CHECK SIMPLES COM NAVEGAÇÃO */}
                      {etapaDef.numero === 1 && !isBloqueada && (
                        <div className="flex items-center gap-2 w-full sm:w-auto">
                          {isConcluida ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleReabrirEtapa(1)}
                                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold cursor-pointer shadow-xs active:scale-95 transition-all whitespace-nowrap"
                                title="Reabrir etapa 1"
                              >
                                <RotateCcw size={14} className="shrink-0" />
                                <span>Reabrir</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAvancarProximaEtapa(1)}
                                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 h-11 px-4 sm:px-5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-bold shadow-md shadow-teal-600/20 cursor-pointer transition-all active:scale-95 whitespace-nowrap"
                                title="Avançar para a próxima etapa"
                              >
                                <span>Próxima Etapa</span>
                                <ChevronRight size={17} className="shrink-0" />
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleConcluirEtapa(1)}
                              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 h-11 px-4 sm:px-5 rounded-xl bg-teal-600 text-white shadow-md shadow-teal-600/20 hover:bg-teal-500 text-xs sm:text-sm font-bold transition-all cursor-pointer active:scale-95"
                            >
                              <CheckCircle2 size={16} className="shrink-0" />
                              <span>Confirmar e Concluir</span>
                            </button>
                          )}
                        </div>
                      )}

                      {/* ETAPA 2: NAVEGAÇÃO CONDICIONAL (VALIDAÇÃO AUTOMÁTICA VIA FOTO) */}
                      {etapaDef.numero === 2 && !isBloqueada && (
                        <div className="flex items-center gap-2 w-full sm:w-auto">
                          {isConcluida ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleReabrirEtapa(2)}
                                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold cursor-pointer shadow-xs active:scale-95 transition-all whitespace-nowrap"
                                title="Reabrir etapa 2"
                              >
                                <RotateCcw size={14} className="shrink-0" />
                                <span>Reabrir</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAvancarProximaEtapa(2)}
                                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 h-11 px-4 sm:px-5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-bold shadow-md shadow-teal-600/20 cursor-pointer transition-all active:scale-95 whitespace-nowrap"
                                title="Avançar para a próxima etapa"
                              >
                                <span>Próxima Etapa</span>
                                <ChevronRight size={17} className="shrink-0" />
                              </button>
                            </>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700">
                              <Clock size={14} /> Aguardando SIM ou NÃO
                            </span>
                          )}
                        </div>
                      )}

                      {/* ETAPAS 3 A 7: FOTOS COMPROBATÓRIAS E CONCLUSÃO / LIBERAÇÃO DA LINHA */}
                      {isEtapaFoto && !isBloqueada && (
                        <div className="flex flex-col gap-3 w-full sm:w-auto">
                          {/* Inputs de Câmera direta e Galeria / Arquivo */}
                          <input
                            id={`camera-input-etapa-${etapaDef.numero}`}
                            type="file"
                            accept="image/*"
                            capture="environment"
                            ref={el => {
                              cameraInputRefs.current[etapaDef.numero] = el;
                            }}
                            onChange={e => {
                              const file = e.target.files?.[0];
                              if (file) handleUploadFotoEtapa(etapaDef.numero, file);
                              e.target.value = '';
                            }}
                            className="sr-only"
                            aria-label={`Tirar foto da etapa ${etapaDef.numero}`}
                          />
                          <input
                            id={`arquivo-input-etapa-${etapaDef.numero}`}
                            type="file"
                            accept="image/*"
                            ref={el => {
                              arquivoInputRefs.current[etapaDef.numero] = el;
                            }}
                            onChange={e => {
                              const file = e.target.files?.[0];
                              if (file) handleUploadFotoEtapa(etapaDef.numero, file);
                              e.target.value = '';
                            }}
                            className="sr-only"
                            aria-label={`Anexar imagem da etapa ${etapaDef.numero}`}
                          />

                          {/* Miniaturas das Fotos Anexadas */}
                          {getFotosEtapa(reg).length > 0 && (
                            <div className="flex flex-wrap items-center gap-2">
                              {getFotosEtapa(reg).map((f, idx) => (
                                <div key={f.id || idx} className="relative group shrink-0">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setFotoVisualizando({
                                        url: f.url,
                                        titulo: `${etapaDef.numero}. ${etapaDef.titulo} (Foto ${idx + 1})`,
                                        dataHora: f.enviadoEm
                                      })
                                    }
                                    className="w-12 h-12 sm:w-14 sm:h-14 min-w-[48px] min-h-[48px] max-w-[48px] max-h-[48px] sm:min-w-[56px] sm:min-h-[56px] sm:max-w-[56px] sm:max-h-[56px] aspect-square rounded-xl overflow-hidden border-2 border-teal-500/80 dark:border-teal-400/80 bg-slate-100 dark:bg-slate-800 shadow-2xs shrink-0 cursor-pointer block hover:ring-2 hover:ring-teal-400 transition"
                                    title="Clique para abrir e ampliar a foto em tamanho maior"
                                  >
                                    <img
                                      src={f.url}
                                      alt={`${etapaDef.titulo} - Foto ${idx + 1}`}
                                      className="w-full h-full object-cover transition-transform group-hover:scale-105"
                                    />
                                    <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                                      <Eye size={14} className="text-white" />
                                    </div>
                                  </button>

                                  {/* Botão de Excluir Foto individual */}
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleRemoverFoto(etapaDef.numero, f.id, f.url);
                                    }}
                                    className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center text-[10px] shadow-md cursor-pointer opacity-90 group-hover:opacity-100 transition z-10"
                                    title="Excluir esta foto"
                                  >
                                    <Trash2 size={11} />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Botões de Inserção de Foto e Botão de Ação */}
                          <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
                            {/* Inputs de Câmera e Arquivo em 2 colunas no mobile */}
                            <div className="grid grid-cols-2 gap-2 w-full sm:w-auto">
                              {/* Botão Tirar Foto (Câmera) */}
                              <label
                                htmlFor={`camera-input-etapa-${etapaDef.numero}`}
                                role="button"
                                tabIndex={0}
                                onClick={(e) => {
                                  if (isProcessandoFotoEtapa === etapaDef.numero) {
                                    e.preventDefault();
                                  }
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    cameraInputRefs.current[etapaDef.numero]?.click();
                                  }
                                }}
                                className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer shadow-xs active:scale-95 select-none whitespace-nowrap transition-all ${
                                  isProcessandoFotoEtapa === etapaDef.numero ? 'opacity-50 pointer-events-none' : ''
                                }`}
                                title="Tirar foto diretamente com a câmera"
                              >
                                {isProcessandoFotoEtapa === etapaDef.numero ? (
                                  <RefreshCw size={15} className="animate-spin shrink-0" />
                                ) : (
                                  <Camera size={15} className="shrink-0 text-teal-600 dark:text-teal-400" />
                                )}
                                <span>Tirar Foto</span>
                              </label>

                              {/* Botão Anexar Arquivo */}
                              <label
                                htmlFor={`arquivo-input-etapa-${etapaDef.numero}`}
                                role="button"
                                tabIndex={0}
                                onClick={(e) => {
                                  if (isProcessandoFotoEtapa === etapaDef.numero) {
                                    e.preventDefault();
                                  }
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    arquivoInputRefs.current[etapaDef.numero]?.click();
                                  }
                                }}
                                className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer shadow-xs active:scale-95 select-none whitespace-nowrap transition-all ${
                                  isProcessandoFotoEtapa === etapaDef.numero ? 'opacity-50 pointer-events-none' : ''
                                }`}
                                title="Anexar foto salva no computador ou dispositivo"
                              >
                                <Upload size={15} className="shrink-0 text-teal-600 dark:text-teal-400" />
                                <span>Anexar Arquivo</span>
                              </label>
                            </div>

                            {/* Ações Específicas: Etapa 7 possui ação de Aprovação para Liberação da Linha */}
                            {etapaDef.numero === 7 ? (
                              <div className="flex flex-col sm:flex-row items-center gap-2 w-full sm:w-auto">
                                {!isConcluida && (
                                  <button
                                    type="button"
                                    onClick={() => handleConcluirEtapa(7)}
                                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl border border-teal-500/80 bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200 text-xs font-bold hover:bg-teal-100 dark:hover:bg-teal-900 shadow-xs cursor-pointer active:scale-95 transition-all whitespace-nowrap"
                                    title="Confirmar a higienização dos ímãs"
                                  >
                                    <CheckCircle2 size={15} className="shrink-0" />
                                    <span>Concluir Ímãs</span>
                                  </button>
                                )}

                                {checklistAtivo.linhaAptaParaRecebimento ? (
                                  <span className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-black bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 shadow-xs">
                                    <CheckCircle2 size={16} /> Linha Aprovada e Liberada
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={!submissaoStatus.pode}
                                    onClick={handleAbrirAprovacaoLinhaEtapa7}
                                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-black shadow-md shadow-emerald-600/20 cursor-pointer transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
                                    title={submissaoStatus.pode ? "Aprovar e liberar a linha para recebimento" : "Conclua as etapas anteriores de 1 a 6 e anexe a foto da etapa 7 para aprovar a liberação"}
                                  >
                                    <ShieldCheck size={17} className="shrink-0" />
                                    <span>Aprovar Liberação da Linha</span>
                                  </button>
                                )}
                              </div>
                            ) : (
                              /* Ação de Conclusão / Reabertura para Etapas 3 a 6 */
                              isConcluida ? (
                                <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto">
                                  <button
                                    type="button"
                                    onClick={() => handleReabrirEtapa(etapaDef.numero)}
                                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold cursor-pointer shadow-xs active:scale-95 transition-all whitespace-nowrap"
                                    title={`Reabrir etapa ${etapaDef.numero} para edição`}
                                  >
                                    <RotateCcw size={14} className="shrink-0" />
                                    <span>Reabrir</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleAvancarProximaEtapa(etapaDef.numero)}
                                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-4 sm:px-5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-bold shadow-md shadow-teal-600/20 cursor-pointer transition-all active:scale-95 whitespace-nowrap"
                                    title="Avançar para a próxima etapa"
                                  >
                                    <span>Próxima Etapa</span>
                                    <ChevronRight size={17} className="shrink-0" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleConcluirEtapa(etapaDef.numero)}
                                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-4 sm:px-5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-bold shadow-md shadow-teal-600/20 cursor-pointer transition-all active:scale-95"
                                  title={`Confirmar e concluir a etapa ${etapaDef.numero}`}
                                >
                                  <CheckCircle2 size={16} className="shrink-0" />
                                  <span>
                                    <span className="hidden sm:inline">Confirmar e </span>Concluir Etapa {etapaDef.numero}
                                  </span>
                                </button>
                              )
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* BANNER OFICIAL DESTACADO ENTRE ETAPA 7 E ETAPA 8: LINHA APTA PARA O RECEBIMENTO */}
                {etapaDef.numero === 7 && checklistAtivo.linhaAptaParaRecebimento && (
                  <div className="p-4 sm:p-5 rounded-2xl border-2 border-emerald-500 bg-gradient-to-r from-emerald-500/15 via-teal-500/10 to-emerald-500/15 dark:from-emerald-950/50 dark:via-teal-950/40 dark:to-emerald-950/50 text-emerald-950 dark:text-emerald-100 shadow-md flex flex-col sm:flex-row items-center justify-between gap-4 animate-in fade-in my-3">
                    <div className="flex items-center gap-3.5">
                      <div className="p-3 rounded-2xl bg-emerald-600 text-white shadow-md shrink-0">
                        <CheckCircle2 size={26} />
                      </div>
                      <div>
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black tracking-wider uppercase mb-1">
                          Operação Autorizada
                        </div>
                        <h4 className="text-base sm:text-lg font-black tracking-tight text-emerald-900 dark:text-emerald-100 uppercase">
                          LINHA APTA PARA O RECEBIMENTO
                        </h4>
                        <p className="text-xs text-emerald-800 dark:text-emerald-300">
                          Aprovada por <strong>{checklistAtivo.liberacaoRecebimento?.aprovadoPor || checklistAtivo.responsavelLimpeza}</strong> em{' '}
                          {checklistAtivo.liberacaoRecebimento?.dataHora ? new Date(checklistAtivo.liberacaoRecebimento.dataHora).toLocaleString('pt-BR') : 'agora'}.
                          A linha está liberada para o descarregamento e recebimento de grãos. O preenchimento da Etapa 8 pode ser realizado após a conclusão do recebimento.
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </React.Fragment>
              );
            })}
          </div>

          {/* 4. PAINEL CENTRALIZADO: CONFERÊNCIA E APROVAÇÃO FINAL DO FILIPE */}
          <div className="p-4 sm:p-6 rounded-2xl border-2 border-teal-400/80 dark:border-teal-700 bg-gradient-to-br from-teal-50/70 via-white to-slate-50 dark:from-teal-950/30 dark:via-slate-900 dark:to-slate-900 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-teal-100 dark:border-teal-900/60">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-teal-600 text-white shadow-xs shrink-0">
                  <ShieldCheck size={22} />
                </div>
                <div>
                  <h4 className="text-sm sm:text-base font-black text-slate-900 dark:text-slate-100 uppercase tracking-tight">
                    Conferência Técnica e Aprovação Final — Etapa 8 (Opcional)
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Inspeção presencial dos pontos críticos e parecer técnico (seção opcional para liberação da linha).
                  </p>
                </div>
              </div>

              {checklistAtivo.aprovacaoFinal && (
                <div className="text-left sm:text-right">
                  {checklistAtivo.aprovacaoFinal.decisao === 'APROVADO' ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300">
                      <CheckCircle2 size={14} /> Aprovado por {checklistAtivo.aprovacaoFinal.nomeAprovador}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-300">
                      <XCircle size={14} /> Correção Solicitada por {checklistAtivo.aprovacaoFinal.nomeAprovador}
                    </span>
                  )}
                  <span className="block text-[10px] text-slate-400 mt-0.5">
                    {new Date(checklistAtivo.aprovacaoFinal.dataHora).toLocaleString('pt-BR')}
                  </span>
                </div>
              )}
            </div>

            {/* Alerta de Autorização de Usuário */}
            {isAutorizadoFilipe ? (
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-teal-100/70 dark:bg-teal-950/60 border border-teal-300 dark:border-teal-800 text-xs">
                <UserCheck size={16} className="text-teal-700 dark:text-teal-300 shrink-0" />
                <div className="text-slate-800 dark:text-slate-100">
                  <span className="font-bold">Aprovador Autorizado Reconhecido:</span>{' '}
                  <span className="font-extrabold text-teal-800 dark:text-teal-200">{nomeUsuarioLogado}</span>{' '}
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">(@{usernameLogado || 'sistema'})</span>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300">
                <ShieldCheck size={18} className="text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="block font-bold">Conferência Técnica Restrita ao Encarregado (Opcional)</strong>
                  <span>
                    O preenchimento desta seção não é obrigatório para concluir o checklist e liberar a linha. Usuários com a permissão "Aprovador Etapa 8 — Limpeza" podem emitir parecer técnico ou solicitar correções. Conectado como <strong>{nomeUsuarioLogado}</strong>.
                  </span>
                </div>
              </div>
            )}

            {/* Parecer mais recente */}
            {checklistAtivo.aprovacaoFinal?.parecer && (
              <div className="p-3.5 rounded-xl bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <strong className="text-slate-800 dark:text-slate-200">
                    Último Parecer Registrado por {checklistAtivo.aprovacaoFinal.nomeAprovador}:
                  </strong>
                  <span className="text-[10px] text-slate-400">
                    Ciclo {checklistAtivo.cicloAprovacao || 1}
                  </span>
                </div>
                <p className="text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                  {checklistAtivo.aprovacaoFinal.parecer}
                </p>
              </div>
            )}

            {/* Histórico completo de aprovações/reprovações do checklist */}
            {checklistAtivo.historicoAprovacoes && checklistAtivo.historicoAprovacoes.length > 1 && (
              <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 text-xs space-y-2">
                <span className="font-bold text-slate-700 dark:text-slate-300 block text-[11px] uppercase tracking-wider">
                  Histórico de Pareceres Anteriores ({checklistAtivo.historicoAprovacoes.length})
                </span>
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {checklistAtivo.historicoAprovacoes.map((ap, i) => (
                    <div key={i} className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px]">
                      <div className="flex items-center justify-between font-semibold">
                        <span className={ap.decisao === 'APROVADO' ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}>
                          {ap.decisao === 'APROVADO' ? 'Aprovado' : 'Correção Solicitada'} • {ap.nomeAprovador}
                        </span>
                        <span className="text-slate-400">{new Date(ap.dataHora).toLocaleString('pt-BR')}</span>
                      </div>
                      {ap.parecer && <p className="text-slate-600 dark:text-slate-300 mt-0.5">{ap.parecer}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Formulário de Ação do Filipe */}
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Encarregado e Aprovador
                  </label>
                  <input
                    type="text"
                    disabled
                    value={nomeUsuarioLogado}
                    className="w-full text-xs h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-bold outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Horário da Inspeção
                  </label>
                  <input
                    type="text"
                    disabled
                    value={new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                    className="w-full text-xs h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/60 text-slate-500 font-mono"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Parecer Técnico ou Observações (Opcional)
                  </label>
                  <span className="text-[10px] text-slate-400 font-semibold">Não obrigatório</span>
                </div>
                <textarea
                  rows={2}
                  value={parecerFilipe}
                  onChange={e => setParecerFilipe(e.target.value)}
                  placeholder="Observações ou parecer técnico da avaliação presencial (opcional)..."
                  className="w-full text-xs p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:border-teal-500"
                />
              </div>

              {/* Seção de Reprovação de Etapa Específica */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-400">
                    Se solicitar correção, apontar etapa:
                  </span>
                  <select
                    disabled={!isAutorizadoFilipe}
                    value={etapaReprovarSelecionada}
                    onChange={e => setEtapaReprovarSelecionada(Number(e.target.value))}
                    className="text-xs font-bold px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 outline-none disabled:opacity-50"
                  >
                    {ETAPAS_LIMPEZA_CONFIG.map(et => (
                      <option key={et.numero} value={et.numero}>{et.numero === 8 ? 'Etapa 8' : `Etapa ${et.numero} — ${et.titulo}`}</option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-2.5 w-full sm:w-auto">
                  <button
                    type="button"
                    disabled={!isAutorizadoFilipe}
                    onClick={handleSolicitarCorrecaoPorFilipe}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/40 text-rose-700 dark:text-rose-300 text-xs sm:text-sm font-bold transition-all shadow-xs cursor-pointer active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <XCircle size={16} className="shrink-0" />
                    <span>Solicitar Correção</span>
                  </button>

                  <button
                    type="button"
                    disabled={!submissaoStatus.pode}
                    onClick={handleAprovarPorFilipe}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-black shadow-md shadow-emerald-600/20 transition-all cursor-pointer active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <CheckCircle2 size={17} className="shrink-0" />
                    <span>
                      {submissaoStatus.pode
                        ? 'Aprovar e Liberar Linha'
                        : 'Aprovação Bloqueada (Pendências 1 a 7)'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* 5. HISTÓRICO DE AUDITORIA CENTRALIZADO */}
          <div className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <History size={15} className="text-teal-600" />
              Histórico Cronológico e Imutável de Auditoria ({checklistAtivo.historico.length})
            </h4>

            <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
              {checklistAtivo.historico.map(evt => (
                <div
                  key={evt.id}
                  className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 text-xs flex flex-col sm:flex-row sm:items-start justify-between gap-1.5"
                >
                  <div className="space-y-0.5">
                    <div className="font-bold text-slate-800 dark:text-slate-200">
                      {evt.acao}
                    </div>
                    {evt.detalhes && (
                      <div className="text-[11px] text-slate-600 dark:text-slate-400">
                        {evt.detalhes}
                      </div>
                    )}
                    <div className="text-[10px] text-slate-400">
                      Por: <strong className="text-slate-600 dark:text-slate-300">{evt.usuario}</strong>
                    </div>
                  </div>

                  <span className="text-[10px] font-mono text-slate-400 self-end sm:self-auto shrink-0">
                    {new Date(evt.dataHora).toLocaleString('pt-BR')}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* 6. AÇÃO DE EXPORTAÇÃO FINAL: GERAR RELATÓRIO EM PDF */}
          <div className="p-4 sm:p-6 rounded-2xl border-2 border-teal-500/40 bg-gradient-to-r from-slate-900 via-slate-900 to-teal-950 text-white shadow-xl flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="p-3 rounded-xl bg-teal-500/20 text-teal-300 border border-teal-500/30 shrink-0">
                <FileDown size={26} />
              </div>
              <div className="min-w-0">
                <h4 className="text-sm sm:text-base font-black uppercase tracking-tight text-white">
                  Relatório Oficial em PDF
                </h4>
                <p className="text-xs text-slate-300 leading-snug">
                  Gere o documento oficial com todas as informações, situação das 8 etapas, parecer de aprovação e todas as fotos anexadas em alta qualidade.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGerarPdf}
              disabled={isGerandoPdf}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 h-12 px-6 rounded-xl bg-teal-500 hover:bg-teal-400 active:scale-95 text-slate-950 text-xs sm:text-sm font-black shadow-lg shadow-teal-500/25 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
            >
              {isGerandoPdf ? (
                <>
                  <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                  <span>Gerando Relatório...</span>
                </>
              ) : (
                <>
                  <FileDown size={18} />
                  <span>Gerar Relatório em PDF</span>
                </>
              )}
            </button>
          </div>
        </>
      ) : (
        /* PAINEL OPERACIONAL DAS 3 LINHAS HOMOLOGADAS */
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm sm:text-base font-black uppercase text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Layers size={18} className="text-teal-600" />
                Linhas de Operação do Armazém
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Acompanhe a situação operacional individual de cada uma das três linhas e inicie a limpeza quando necessário.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setNovoLinha(LINHAS_ARMAZEM_PRESET[0]);
                setIsNovoModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow-md shadow-teal-600/20 cursor-pointer self-start sm:self-auto transition-all active:scale-95"
            >
              <Plus size={16} className="shrink-0" />
              <span>Iniciar Novo Checklist</span>
            </button>
          </div>

          {/* CARDS DAS 3 LINHAS HOMOLOGADAS: RECEBIMENTO, REBENEFÍCIO, EXPEDIÇÃO */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(['Recebimento', 'Rebenefício', 'Expedição'] as LinhaOperacaoArmazem[]).map(linhaKey => {
              const infoLinha = statusLinhas[linhaKey];
              const chkAtivoLinha = infoLinha?.checklistAtivo;
              const ultFinalizadoLinha = infoLinha?.ultimoFinalizado;
              const prog = chkAtivoLinha ? ChecklistLimpezaService.calcularProgresso(chkAtivoLinha) : null;

              const getLinhaMeta = () => {
                switch (linhaKey) {
                  case 'Recebimento':
                    return {
                      icone: <Truck size={22} className="text-blue-500" />,
                      fundoIcone: 'bg-blue-100 dark:bg-blue-950/60',
                      descricao: 'Moega de recebimento, descarga e fluxo inicial de grãos.'
                    };
                  case 'Rebenefício':
                    return {
                      icone: <Cpu size={22} className="text-teal-500" />,
                      fundoIcone: 'bg-teal-100 dark:bg-teal-950/60',
                      descricao: 'Pré-limpeza, peneiras, descascador, catador e maquinação.'
                    };
                  case 'Expedição':
                  default:
                    return {
                      icone: <Send size={22} className="text-emerald-500" />,
                      fundoIcone: 'bg-emerald-100 dark:bg-emerald-950/60',
                      descricao: 'Balança de precisão, embegadeira e esteiras de carregamento.'
                    };
                }
              };

              const meta = getLinhaMeta();

              return (
                <div
                  key={linhaKey}
                  className={`p-4 sm:p-5 rounded-2xl border transition-all duration-300 flex flex-col justify-between ${
                    chkAtivoLinha
                      ? chkAtivoLinha.status === 'AGUARDANDO_APROVACAO'
                        ? 'border-amber-300 dark:border-amber-800 bg-amber-50/30 dark:bg-amber-950/20 shadow-sm'
                        : chkAtivoLinha.status === 'REPROVADO'
                        ? 'border-rose-300 dark:border-rose-800 bg-rose-50/30 dark:bg-rose-950/20 shadow-sm'
                        : 'border-blue-300 dark:border-blue-800 bg-blue-50/30 dark:bg-blue-950/20 shadow-sm'
                      : 'border-emerald-200 dark:border-emerald-900/60 bg-white dark:bg-slate-900 shadow-xs hover:border-teal-300'
                  }`}
                >
                  <div className="space-y-3.5">
                    {/* Topo do Card com Ícone e Status */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <div className={`p-2.5 rounded-xl ${meta.fundoIcone} shrink-0`}>
                          {meta.icone}
                        </div>
                        <div>
                          <h4 className="text-base font-black text-slate-900 dark:text-slate-100 uppercase tracking-tight">
                            {linhaKey}
                          </h4>
                          <p className="text-[11px] text-slate-500 leading-tight">
                            {meta.descricao}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Status da Linha */}
                    {chkAtivoLinha ? (
                      <div className="space-y-2.5 p-3 rounded-xl bg-white/80 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] uppercase font-bold text-slate-400">Situação Atual</span>
                          {renderStatusBadge(chkAtivoLinha.status, chkAtivoLinha.linhaAptaParaRecebimento)}
                        </div>

                        <div className="text-xs space-y-1">
                          <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                            <span>Lote:</span>
                            <strong className="font-mono text-teal-700 dark:text-teal-300">
                              {chkAtivoLinha.lote || '—'}
                            </strong>
                          </div>
                          <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                            <span>Iniciado por:</span>
                            <strong className="truncate max-w-[140px]" title={chkAtivoLinha.criadoPor || chkAtivoLinha.responsavelLimpeza}>
                              {chkAtivoLinha.criadoPor || chkAtivoLinha.responsavelLimpeza}
                            </strong>
                          </div>
                          <div className="flex items-center justify-between text-slate-500 text-[11px]">
                            <span>Data / Início:</span>
                            <span>{chkAtivoLinha.dataExecucao.split('-').reverse().join('/')} ({chkAtivoLinha.horarioInicio})</span>
                          </div>
                        </div>

                        {/* Progresso */}
                        <div className="space-y-1 pt-1">
                          <div className="flex justify-between text-[11px] font-bold text-slate-600 dark:text-slate-400">
                            <span>Progresso:</span>
                            <span className="font-mono">{prog?.concluidas}/8 etapas</span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                            <div
                              className="h-full bg-teal-500 rounded-full"
                              style={{ width: `${prog?.porcentagem || 0}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2 p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/40">
                        <div className="flex items-center gap-1.5 text-xs font-black text-emerald-800 dark:text-emerald-300">
                          <CheckCircle2 size={16} />
                          <span>Linha Liberada e Operacional</span>
                        </div>
                        <p className="text-[11px] text-emerald-700 dark:text-emerald-400 leading-snug">
                          Pronta para produção. Nenhum ciclo de limpeza pendente no momento.
                        </p>
                        {ultFinalizadoLinha && (
                          <div className="pt-1.5 text-[10px] text-slate-500 dark:text-slate-400 border-t border-emerald-200/60 dark:border-emerald-900/40">
                            <span>Última liberação: Lote <strong>{ultFinalizadoLinha.lote}</strong> em {ultFinalizadoLinha.dataExecucao.split('-').reverse().join('/')} ({ultFinalizadoLinha.horarioConclusao || '12:00'}) por {ultFinalizadoLinha.aprovacaoFinal?.nomeAprovador || 'Aprovador'}.</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Botão de Ação do Card */}
                  <div className="pt-4 mt-auto">
                    {chkAtivoLinha ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedChecklistId(chkAtivoLinha.id)}
                          className="flex-1 inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow-md shadow-teal-600/20 transition-all cursor-pointer active:scale-95"
                        >
                          <span>
                            {chkAtivoLinha.linhaAptaParaRecebimento
                              ? 'Acessar Etapa 8 — Limpeza Final'
                              : chkAtivoLinha.status === 'AGUARDANDO_APROVACAO'
                              ? 'Conferir e Liberar Linha'
                              : 'Continuar Limpeza'}
                          </span>
                          <ChevronRight size={16} className="shrink-0" />
                        </button>

                        {chkAtivoLinha.status !== 'APROVADO' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setChecklistParaExcluir(chkAtivoLinha);
                            }}
                            className="inline-flex items-center justify-center gap-1.5 h-11 px-3.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/40 text-rose-700 dark:text-rose-300 text-xs font-bold transition-all cursor-pointer shadow-2xs shrink-0 active:scale-95"
                            title={`Excluir limpeza em andamento da ${linhaKey}`}
                            aria-label={`Excluir limpeza em andamento da ${linhaKey}`}
                          >
                            <Trash2 size={15} className="shrink-0" />
                            <span className="hidden sm:inline">Excluir</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setNovoLinha(linhaKey);
                          setIsNovoModalOpen(true);
                        }}
                        className="w-full inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl border border-teal-600/40 bg-teal-50 dark:bg-teal-950/30 text-teal-700 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/40 text-xs font-bold shadow-2xs transition-all cursor-pointer active:scale-95"
                      >
                        <Plus size={16} className="shrink-0" />
                        <span>Iniciar Limpeza nesta Linha</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* LISTAGEM DE CHECKLISTS ATIVOS EM ANDAMENTO (SE HOUVER) */}
          {checklistsEmAndamento.length > 0 && (
            <div className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs space-y-3">
              <h4 className="text-xs font-black uppercase text-slate-700 dark:text-slate-300 flex items-center gap-2">
                <Clock size={15} className="text-teal-600" />
                Checklists Ativos em Execução ({checklistsEmAndamento.length})
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {checklistsEmAndamento.map(chk => {
                  const prog = ChecklistLimpezaService.calcularProgresso(chk);
                  return (
                    <div
                      key={chk.id}
                      onClick={() => setSelectedChecklistId(chk.id)}
                      className="p-3.5 sm:p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 hover:bg-teal-50/50 dark:hover:bg-slate-800 transition cursor-pointer flex flex-col justify-between gap-3 shadow-2xs"
                    >
                      {/* Topo: Linha, Lote e Status */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100 uppercase">
                              {chk.linha}
                            </span>
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300 border border-teal-300/60">
                              Lote: {chk.lote || '—'}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Por {chk.criadoPor || chk.responsavelLimpeza} • {chk.dataExecucao.split('-').reverse().join('/')} às {chk.horarioInicio}
                          </p>
                        </div>

                        <div className="shrink-0">
                          {renderStatusBadge(chk.status, chk.linhaAptaParaRecebimento)}
                        </div>
                      </div>

                      {/* Progresso com barra de 100% de largura */}
                      <div className="space-y-1 pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
                        <div className="flex justify-between text-[11px] font-bold text-slate-600 dark:text-slate-400">
                          <span>Progresso das Etapas:</span>
                          <span className="font-mono text-teal-700 dark:text-teal-300 font-bold">
                            {prog.concluidas} de 8 concluídas ({prog.porcentagem}%)
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                          <div className="h-full bg-teal-500 rounded-full" style={{ width: `${prog.porcentagem}%` }} />
                        </div>
                      </div>

                      {/* Botões de Ação */}
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedChecklistId(chk.id);
                          }}
                          className="flex-1 inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow-xs active:scale-95 transition-all"
                        >
                          <span>
                            {chk.linhaAptaParaRecebimento
                              ? 'Acessar Etapa 8'
                              : chk.status === 'AGUARDANDO_APROVACAO'
                              ? 'Conferir e Liberar'
                              : 'Continuar Limpeza'}
                          </span>
                          <ChevronRight size={16} className="shrink-0" />
                        </button>

                        {chk.status !== 'APROVADO' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setChecklistParaExcluir(chk);
                            }}
                            className="inline-flex items-center justify-center w-11 h-11 rounded-xl text-rose-600 dark:text-rose-400 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 transition-all cursor-pointer active:scale-95 shrink-0"
                            title={`Excluir limpeza da ${chk.linha}`}
                            aria-label={`Excluir limpeza da ${chk.linha}`}
                          >
                            <Trash2 size={16} className="shrink-0" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )
    ) : (
      /* ABA SALVOS E FINALIZADOS */
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-black uppercase text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <CheckCircle2 size={18} className="text-emerald-600" />
              Checklists Salvos e Finalizados ({checklistsFinalizados.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Consulte o histórico permanente de checklists aprovados das três linhas com relatórios e fotos arquivados.
            </p>
          </div>
        </div>

        {/* BARRA DE FILTROS DA ABA FINALIZADOS */}
        <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs flex flex-col md:flex-row items-center gap-3">
          {/* Seletor de Linha */}
          <div className="flex items-center gap-2 w-full md:w-auto">
            <span className="text-xs font-bold text-slate-500 shrink-0">Filtrar Linha:</span>
            <select
              value={filtroLinhaFinalizados}
              onChange={e => setFiltroLinhaFinalizados(e.target.value)}
              className="text-xs h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none w-full md:w-48"
            >
              <option value="TODAS">Todas as Linhas</option>
              <option value="Recebimento">Recebimento</option>
              <option value="Rebenefício">Rebenefício</option>
              <option value="Expedição">Expedição</option>
            </select>
          </div>

          {/* Campo de Busca por Texto */}
          <div className="relative flex-1 w-full">
            <Search size={15} className="absolute left-3 top-3 text-slate-400" />
            <input
              type="text"
              value={buscaFinalizados}
              onChange={e => setBuscaFinalizados(e.target.value)}
              placeholder="Buscar por lote, responsável, aprovador ou data..."
              className="w-full text-xs h-10 pl-9 pr-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:border-teal-500"
            />
          </div>
        </div>

        {/* LISTA DE FINALIZADOS */}
        {(() => {
          const filtrados = checklistsFinalizados.filter(c => {
            if (filtroLinhaFinalizados !== 'TODAS') {
              if (normalizarLinhaOperacao(c.linha) !== filtroLinhaFinalizados) return false;
            }
            if (buscaFinalizados.trim()) {
              const termo = buscaFinalizados.toLowerCase();
              const matchLinha = c.linha.toLowerCase().includes(termo);
              const matchLote = (c.lote || '').toLowerCase().includes(termo);
              const matchResp = (c.responsavelLimpeza || '').toLowerCase().includes(termo) || (c.criadoPor || '').toLowerCase().includes(termo);
              const matchAprov = (c.aprovacaoFinal?.nomeAprovador || '').toLowerCase().includes(termo);
              const matchData = (c.dataExecucao || '').includes(termo);
              if (!matchLinha && !matchLote && !matchResp && !matchAprov && !matchData) return false;
            }
            return true;
          });

          if (filtrados.length === 0) {
            return (
              <div className="p-10 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
                <CheckCircle2 size={36} className="mx-auto text-slate-400" />
                <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                  Nenhum checklist finalizado encontrado
                </h4>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Os checklists aprovados das linhas Recebimento, Rebenefício e Expedição ficarão arquivados permanentemente nesta aba.
                </p>
              </div>
            );
          }

          return (
            <div className="grid grid-cols-1 gap-3.5">
              {filtrados.map(chk => (
                <div
                  key={chk.id}
                  className="p-4 sm:p-5 rounded-2xl border border-emerald-200/90 dark:border-emerald-900/60 bg-white dark:bg-slate-900 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-emerald-400 transition"
                >
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-xs font-black uppercase px-2.5 py-0.5 rounded-md bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300 border border-teal-300 dark:border-teal-800">
                        {chk.linha}
                      </span>
                      <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
                        Lote: <strong className="text-teal-700 dark:text-teal-300">{chk.lote || '—'}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300">
                        <CheckCircle2 size={12} /> Aprovado e Linha Liberada
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-slate-600 dark:text-slate-400 pt-1">
                      <div>
                        <span className="block text-[10px] uppercase font-bold text-slate-400">Data</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{chk.dataExecucao.split('-').reverse().join('/')}</span>
                      </div>
                      <div>
                        <span className="block text-[10px] uppercase font-bold text-slate-400">Início / Conclusão</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{chk.horarioInicio} → {chk.horarioConclusao || '12:00'}</span>
                      </div>
                      <div>
                        <span className="block text-[10px] uppercase font-bold text-slate-400">Criado Por</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200 truncate block" title={chk.criadoPor || chk.responsavelLimpeza}>
                          {chk.criadoPor || chk.responsavelLimpeza}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] uppercase font-bold text-slate-400">Aprovador Técnico</span>
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400 truncate block" title={chk.aprovacaoFinal?.nomeAprovador || 'Aprovador'}>
                          {chk.aprovacaoFinal?.nomeAprovador || 'Aprovador'}
                        </span>
                      </div>
                    </div>

                    {chk.aprovacaoFinal?.parecer && (
                      <p className="text-xs text-slate-500 italic bg-slate-50 dark:bg-slate-800/60 p-2 rounded-lg border border-slate-100 dark:border-slate-800">
                        &ldquo;{chk.aprovacaoFinal.parecer}&rdquo;
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:flex sm:flex-nowrap items-center gap-2.5 shrink-0 w-full md:w-auto">
                    <button
                      type="button"
                      onClick={() => setChecklistModalDetalhes(chk)}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-3 sm:px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-bold shadow-xs transition-all cursor-pointer active:scale-95 whitespace-nowrap"
                    >
                      <Eye size={16} className="shrink-0" />
                      <span>
                        <span className="hidden sm:inline">Visualizar </span>Detalhes
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => gerarRelatorioLimpezaLinhaPDF(chk)}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-3 sm:px-4 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow-md shadow-teal-600/20 transition-all cursor-pointer active:scale-95 whitespace-nowrap"
                    >
                      <FileDown size={16} className="shrink-0" />
                      <span>Relatório PDF</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          );
        })()}
      </div>
    )}

      {/* MODAL: SELETOR DE CHECKLISTS E HISTÓRICO */}
      {isSeletorModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in">
          <div className="relative w-full max-w-xl max-h-[85vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-black uppercase text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <FileCheck size={18} className="text-teal-600" />
                Registros de Limpeza ({checklistsFiltrados.length})
              </h3>
              <button
                type="button"
                onClick={() => setIsSeletorModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            {/* Filtros no modal */}
            <div className="p-3.5 bg-slate-50 dark:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800 space-y-2">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-3 text-slate-400" />
                <input
                  type="text"
                  value={buscaTexto}
                  onChange={e => setBuscaTexto(e.target.value)}
                  placeholder="Pesquisar por linha ou responsável..."
                  className="w-full text-xs pl-8 pr-3 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none"
                />
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={filtroStatus}
                  onChange={e => setFiltroStatus(e.target.value)}
                  className="flex-1 text-xs h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-none"
                >
                  <option value="TODOS">Todos os Status</option>
                  <option value="EM_ANDAMENTO">Em Andamento</option>
                  <option value="AGUARDANDO_APROVACAO">Aguardando Aprovação</option>
                  <option value="APROVADO">Aprovados</option>
                  <option value="REPROVADO">Com Ressalvas</option>
                </select>
              </div>
            </div>

            {/* Aviso e Ação de Limpeza de Registros de Teste */}
            {testesDetectados.length > 0 && (
              <div className="mx-3.5 mt-3 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-900/60 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 text-amber-800 dark:text-amber-200">
                  <AlertTriangle size={16} className="text-amber-600 shrink-0" />
                  <span>
                    <strong>{testesDetectados.length}</strong> registro(s) de teste identificado(s).
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleLimparTestes}
                  className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold cursor-pointer transition shadow-xs text-xs whitespace-nowrap active:scale-95"
                  title="Excluir apenas registros de teste e manter dados reais intactos"
                >
                  Limpar Testes
                </button>
              </div>
            )}

            {/* Lista dos Checklists */}
            <div className="p-3.5 space-y-2.5 overflow-y-auto flex-1">
              {checklistsFiltrados.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  Nenhum checklist encontrado com os filtros informados.
                </div>
              ) : (
                checklistsFiltrados.map(chk => {
                  const prog = ChecklistLimpezaService.calcularProgresso(chk);
                  const isSelected = chk.id === checklistAtivo?.id;

                  return (
                    <div
                      key={chk.id}
                      onClick={() => {
                        setSelectedChecklistId(chk.id);
                        setIsSeletorModalOpen(false);
                      }}
                      className={`p-3.5 rounded-xl border transition-all cursor-pointer text-left ${
                        isSelected
                          ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-950/40 shadow-xs ring-1 ring-teal-500/30'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                            {chk.linha}
                          </span>
                          {ChecklistLimpezaService.isRegistroDeTeste(chk).ehTeste && (
                            <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300 shrink-0">
                              Teste
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {renderStatusBadge(chk.status, chk.linhaAptaParaRecebimento)}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleExcluirChecklist(chk.id, chk.linha);
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                            title="Excluir este checklist"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      <div className="mt-1.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] text-slate-500">
                        <span>Data: {chk.dataExecucao.split('-').reverse().join('/')} ({chk.horarioInicio}) • Lote: <strong className="font-mono text-teal-600 dark:text-teal-400">{chk.lote || '—'}</strong></span>
                        <span className="font-semibold text-slate-700 dark:text-slate-300">Por {chk.criadoPor || chk.responsavelLimpeza}</span>
                      </div>

                      <div className="mt-2 flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-teal-500 rounded-full"
                            style={{ width: `${prog.porcentagem}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-mono font-bold text-slate-400">
                          {prog.concluidas}/8 etapas
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE CONFIRMAÇÃO DE EXCLUSÃO DE LIMPEZA EM ANDAMENTO */}
      {checklistParaExcluir && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-excluir-limpeza-titulo"
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-start gap-3.5">
              <div className="p-3 rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400 shrink-0">
                <Trash2 size={24} />
              </div>
              <div className="space-y-1">
                <h3 id="modal-excluir-limpeza-titulo" className="text-base font-black text-slate-900 dark:text-slate-100">
                  Excluir Checklist
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-semibold">
                  Tem certeza de que deseja excluir este checklist? Essa ação não poderá ser desfeita.
                </p>
              </div>
            </div>

            {/* Detalhes da Linha e Lote */}
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Linha:</span>
                <strong className="text-slate-800 dark:text-slate-100 font-bold">{checklistParaExcluir.linha}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Lote:</span>
                <strong className="font-mono text-teal-700 dark:text-teal-300 font-bold">{checklistParaExcluir.lote || '—'}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Responsável:</span>
                <span className="text-slate-700 dark:text-slate-300 font-medium">
                  {checklistParaExcluir.criadoPor || checklistParaExcluir.responsavelLimpeza}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Data e Início:</span>
                <span className="font-mono text-slate-600 dark:text-slate-400">
                  {checklistParaExcluir.dataExecucao.split('-').reverse().join('/')} ({checklistParaExcluir.horarioInicio})
                </span>
              </div>
            </div>

            {/* Ações: Cancelar e Confirmar Exclusão */}
            <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setChecklistParaExcluir(null)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold shadow-xs transition-all cursor-pointer active:scale-95 uppercase"
              >
                CANCELAR
              </button>

              <button
                type="button"
                onClick={() => {
                  const alvo = checklistParaExcluir;
                  setChecklistParaExcluir(null);
                  executarExclusaoChecklist(alvo.id, alvo.linha);
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black shadow-md shadow-rose-600/20 transition-all cursor-pointer active:scale-95 uppercase"
              >
                <Trash2 size={16} className="shrink-0" />
                <span>CONFIRMAR EXCLUSÃO</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: EXCLUIR FOTO INDIVIDUAL */}
      {fotoParaExcluir && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-excluir-foto-titulo"
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-6 space-y-4 text-center"
          >
            <div className="w-14 h-14 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto shadow-xs">
              <Trash2 size={26} />
            </div>

            <div className="space-y-1.5">
              <h3 id="modal-excluir-foto-titulo" className="text-base font-black text-slate-900 dark:text-slate-100">
                Excluir Foto
              </h3>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 font-semibold leading-relaxed">
                Tem certeza de que deseja excluir esta foto?
              </p>
            </div>

            {fotoParaExcluir.url && (
              <div className="w-24 h-24 mx-auto rounded-xl overflow-hidden border-2 border-slate-200 dark:border-slate-700 shadow-xs">
                <img src={fotoParaExcluir.url} alt="Foto a excluir" className="w-full h-full object-cover" />
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setFotoParaExcluir(null)}
                className="w-full sm:w-auto flex-1 h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer active:scale-95 shadow-xs uppercase"
              >
                CANCELAR
              </button>

              <button
                type="button"
                onClick={() => {
                  const alvo = fotoParaExcluir;
                  setFotoParaExcluir(null);
                  executarExclusaoFoto(alvo);
                }}
                className="w-full sm:w-auto flex-1 h-11 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black transition-all cursor-pointer active:scale-95 shadow-md shadow-rose-600/20 uppercase whitespace-nowrap"
              >
                SIM, EXCLUIR FOTO
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: NOVO CHECKLIST DE LIMPEZA */}
      {isNovoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in">
          <div className="relative w-full max-w-md p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-black uppercase text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Sparkles size={18} className="text-teal-600" />
                Iniciar Checklist de Limpeza
              </h3>
              <button
                type="button"
                onClick={() => setIsNovoModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCriarNovoChecklist} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Linha do Armazém *
                </label>
                <select
                  value={novoLinha}
                  onChange={e => setNovoLinha(e.target.value)}
                  className="w-full text-xs h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:border-teal-500"
                >
                  {LINHAS_ARMAZEM_PRESET.map(l => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                  <option value="OUTRA">Outra Linha / Setor Personalizado...</option>
                </select>
              </div>

              {novoLinha === 'OUTRA' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Nome da Linha Personalizada *
                  </label>
                  <input
                    type="text"
                    required
                    value={novoLinhaCustom}
                    onChange={e => setNovoLinhaCustom(e.target.value)}
                    placeholder="Ex: Linha Especial de Descasque"
                    className="w-full text-xs h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:border-teal-500"
                  />
                </div>
              )}

              {/* CAMPO DE LOTE OBRIGATÓRIO */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center justify-between">
                  <span>Lote da Limpeza *</span>
                  <span className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold">
                    Obrigatório
                  </span>
                </label>
                <input
                  type="text"
                  required
                  value={novoLote}
                  onChange={e => {
                    setNovoLote(e.target.value);
                    if (erroLote) setErroLote(null);
                  }}
                  placeholder="Ex: LOTE-2026-089 ou Lote 45"
                  className={`w-full text-xs h-11 px-3 rounded-xl border bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none transition ${
                    erroLote
                      ? 'border-rose-500 focus:border-rose-600 ring-1 ring-rose-500'
                      : 'border-slate-300 dark:border-slate-700 focus:border-teal-500'
                  }`}
                />
                {erroLote && (
                  <p className="text-[11px] text-rose-500 mt-1 font-semibold flex items-center gap-1">
                    <AlertTriangle size={12} /> {erroLote}
                  </p>
                )}
              </div>

              {/* IDENTIFICAÇÃO AUTOMÁTICA DO RESPONSÁVEL VIA SESSÃO */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center justify-between">
                  <span>Responsável pela Limpeza</span>
                  <span className="text-[10px] text-teal-600 dark:text-teal-400 font-semibold flex items-center gap-1">
                    <UserCheck size={12} /> Identificado via Login Ativo
                  </span>
                </label>
                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-teal-100 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 shrink-0">
                    <User size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                        {nomeUsuarioLogado}
                      </span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300 border border-teal-300/50">
                        {user?.role ? user.role.toUpperCase() : 'USUÁRIO'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      Login: @{usernameLogado || 'sistema'} {idUsuarioLogado ? `• ID: ${idUsuarioLogado}` : ''}
                    </p>
                  </div>
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  O responsável é preenchido automaticamente pela sua sessão e ficará vinculado permanentemente a este checklist.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Data de Execução *
                  </label>
                  <input
                    type="date"
                    required
                    value={novaData}
                    onChange={e => setNovaData(e.target.value)}
                    className="w-full text-xs h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:border-teal-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Horário de Início *
                  </label>
                  <input
                    type="time"
                    required
                    value={novoHorario}
                    onChange={e => setNovoHorario(e.target.value)}
                    className="w-full text-xs h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:border-teal-500"
                  />
                </div>
              </div>

              <div className="pt-2 flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsNovoModalOpen(false)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold shadow-xs transition-all cursor-pointer active:scale-95"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow-md shadow-teal-600/20 transition-all cursor-pointer active:scale-95"
                >
                  <Plus size={16} className="shrink-0" />
                  <span>Iniciar Checklist</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL LIGHTBOX: VISUALIZADOR DE FOTO EM TAMANHO EXPANDIDO */}
      {fotoVisualizando && (
        <div 
          onClick={() => setFotoVisualizando(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/90 backdrop-blur-xs animate-in fade-in cursor-pointer"
        >
          <div 
            onClick={e => e.stopPropagation()}
            className="relative w-full max-w-2xl p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-3 cursor-default"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {fotoVisualizando.titulo}
                </h4>
                {fotoVisualizando.dataHora && (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Anexada em {new Date(fotoVisualizando.dataHora).toLocaleString('pt-BR')}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setFotoVisualizando(null)}
                className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <div className="w-full max-h-[75vh] rounded-xl overflow-hidden bg-slate-950 flex items-center justify-center">
              <img
                src={fotoVisualizando.url}
                alt={fotoVisualizando.titulo}
                className="max-w-full max-h-[75vh] object-contain"
              />
            </div>
          </div>
        </div>
      )}
    
      {/* MODAL DE NOVA SUGESTÃO */}
      {isSugestaoModalOpen && (
        <NovaModuloSugestaoModal
          isOpen={isSugestaoModalOpen}
          onClose={() => setIsSugestaoModalOpen(false)}
          onSave={handleSalvarSugestao}
          ondeSeAplicaPresets={[
            'Etapa 1 — Organização dos Utensílios',
            'Etapa 2 — Verificação Inicial e Moega',
            'Etapas 3 a 7 — Limpeza e Fotos',
            'Etapa 8 — Aprovação Técnica',
            'Relatório em PDF',
            'Geral do Checklist'
          ]}
          areaName="Limpeza da Linha"
        />
      )}

      {/* MODAL: DETALHES COMPLETOS DO CHECKLIST SALVO / FINALIZADO */}
      {checklistModalDetalhes && (
        <div
          onClick={() => setChecklistModalDetalhes(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-xs animate-in fade-in cursor-pointer"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="relative w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden cursor-default"
          >
            {/* Header do Modal */}
            <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-850">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-mono font-bold text-teal-600 dark:text-teal-400">
                    {checklistModalDetalhes.id}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300">
                    <CheckCircle2 size={12} /> Finalizado e Aprovado
                  </span>
                </div>
                <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100">
                  {checklistModalDetalhes.linha} • Lote: <strong className="font-mono text-teal-700 dark:text-teal-300">{checklistModalDetalhes.lote || '—'}</strong>
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setChecklistModalDetalhes(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            {/* Corpo do Modal */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-4 text-xs">
              {/* Metadados */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <div>
                  <span className="block text-[10px] uppercase font-bold text-slate-400">Lote da Limpeza</span>
                  <strong className="font-mono text-teal-700 dark:text-teal-300 font-bold block truncate" title={checklistModalDetalhes.lote || '—'}>
                    {checklistModalDetalhes.lote || '—'}
                  </strong>
                </div>
                <div>
                  <span className="block text-[10px] uppercase font-bold text-slate-400">Data</span>
                  <strong className="text-slate-800 dark:text-slate-200 font-semibold">{checklistModalDetalhes.dataExecucao.split('-').reverse().join('/')}</strong>
                </div>
                <div>
                  <span className="block text-[10px] uppercase font-bold text-slate-400">Início / Conclusão</span>
                  <strong className="text-slate-800 dark:text-slate-200 font-semibold">{checklistModalDetalhes.horarioInicio} → {checklistModalDetalhes.horarioConclusao || '12:00'}</strong>
                </div>
                <div>
                  <span className="block text-[10px] uppercase font-bold text-slate-400">Criado / Executado Por</span>
                  <strong className="text-slate-800 dark:text-slate-200 font-semibold truncate block" title={checklistModalDetalhes.criadoPor || checklistModalDetalhes.responsavelLimpeza}>
                    {checklistModalDetalhes.criadoPor || checklistModalDetalhes.responsavelLimpeza}
                  </strong>
                </div>
                <div>
                  <span className="block text-[10px] uppercase font-bold text-slate-400">Aprovador Técnico</span>
                  <strong className="text-emerald-700 dark:text-emerald-400 font-semibold truncate block" title={checklistModalDetalhes.aprovacaoFinal?.nomeAprovador || 'Aprovador'}>
                    {checklistModalDetalhes.aprovacaoFinal?.nomeAprovador || 'Aprovador'}
                  </strong>
                </div>
              </div>

              {/* Parecer do Aprovador */}
              {checklistModalDetalhes.aprovacaoFinal?.parecer && (
                <div className="p-3.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/40">
                  <span className="block text-[10px] uppercase font-extrabold text-emerald-800 dark:text-emerald-300 mb-1">
                    Parecer Técnico de Liberação
                  </span>
                  <p className="text-xs text-slate-700 dark:text-slate-300 italic">
                    &ldquo;{checklistModalDetalhes.aprovacaoFinal.parecer}&rdquo;
                  </p>
                </div>
              )}

              {/* Lista das 8 Etapas */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-black uppercase text-slate-700 dark:text-slate-300">
                  Conferência das 8 Etapas
                </h4>
                {ETAPAS_LIMPEZA_CONFIG.map(et => {
                  const reg = checklistModalDetalhes.etapas[et.numero];
                  const fotos = getFotosEtapa(reg);
                  return (
                    <div
                      key={et.numero}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-850 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-lg bg-emerald-500 text-white flex items-center justify-center font-bold text-xs">
                            <CheckCircle2 size={14} />
                          </span>
                          <span className="font-bold text-slate-800 dark:text-slate-200">
                            {et.numero === 8 ? 'Etapa 8' : `Etapa ${et.numero}: ${et.titulo}`}
                          </span>
                        </div>
                        <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                          Concluída
                        </span>
                      </div>

                      {fotos.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                          {fotos.map(f => (
                            <div
                              key={f.id}
                              onClick={() => setFotoVisualizando({ url: f.url, titulo: `Etapa ${et.numero} — ${et.titulo}`, dataHora: f.enviadoEm })}
                              className="w-14 h-14 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 cursor-pointer hover:ring-2 hover:ring-teal-500 transition"
                            >
                              <img src={f.url} alt={f.nomeArquivo} className="w-full h-full object-cover" />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Rodapé do Modal */}
            <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5 p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-850">
              <button
                type="button"
                onClick={() => setChecklistModalDetalhes(null)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-700 shadow-xs transition-all cursor-pointer active:scale-95"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={() => gerarRelatorioLimpezaLinhaPDF(checklistModalDetalhes)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow-md shadow-teal-600/20 transition-all cursor-pointer active:scale-95"
              >
                <FileDown size={16} className="shrink-0" />
                <span>Baixar Relatório em PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: ALERTA DE AÇÃO NÃO AUTORIZADA (ETAPA 2) */}
      {modalNaoAutorizadoEtapa2 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border-2 border-rose-500/80 space-y-4 text-center max-h-[92vh] overflow-y-auto">
            <div className="w-14 h-14 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto shadow-xs">
              <ShieldAlert size={32} />
            </div>
            <div className="space-y-2">
              <h3 className="text-base sm:text-lg font-black uppercase text-rose-600 dark:text-rose-400 tracking-tight">
                Ação Não Autorizada
              </h3>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed font-semibold">
                {modalNaoAutorizadoEtapa2}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setModalNaoAutorizadoEtapa2(null)}
              className="w-full h-11 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs sm:text-sm font-bold transition-all cursor-pointer active:scale-95 shadow-md"
            >
              OK, Entendido
            </button>
          </div>
        </div>
      )}

      {/* MODAL 2: CONFIRMAÇÃO DE RESPOSTA NÃO (ETAPA 2) */}
      {modalConfirmarNaoEtapa2 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 text-center max-h-[92vh] overflow-y-auto">
            <div className="w-14 h-14 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto shadow-xs">
              <AlertTriangle size={32} />
            </div>
            <div className="space-y-2">
              <h3 className="text-base sm:text-lg font-black uppercase text-slate-900 dark:text-slate-100 tracking-tight">
                Confirmar Resposta: NÃO
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Confirma que a limpeza após o último recebimento do dia anterior <strong>NÃO</strong> foi realizada? A limpeza não será considerada como concluída e a linha permanecerá com restrições operacionais, mantendo as etapas seguintes bloqueadas.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setModalConfirmarNaoEtapa2(false)}
                className="w-full sm:flex-1 h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer active:scale-95"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={handleConfirmarEtapa2Nao}
                className="w-full sm:flex-1 h-11 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-black shadow-md shadow-amber-600/20 transition cursor-pointer active:scale-95"
              >
                Sim, Confirmar NÃO
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: CONFIRMAÇÃO DE APROVAÇÃO E LIBERAÇÃO DA LINHA (ETAPA 7) */}
      {modalConfirmarAprovacaoLinha && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-7 shadow-2xl border-2 border-emerald-500 space-y-5 text-center max-h-[92vh] overflow-y-auto">
            <div className="w-16 h-16 rounded-2xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto shadow-md">
              <ShieldCheck size={36} />
            </div>
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-xs font-black uppercase tracking-wider">
                Aprovação e Liberação da Linha
              </span>
              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100 leading-snug">
                Todas as etapas foram devidamente preenchidas e revisadas?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Aprovação registrada para o usuário: <strong>{nomeUsuarioLogado}</strong>.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setModalConfirmarAprovacaoLinha(false)}
                className="w-full sm:flex-1 h-12 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-bold hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer active:scale-95"
              >
                NÃO
              </button>
              <button
                type="button"
                onClick={handleConfirmarAprovacaoLinhaSim}
                className="w-full sm:flex-1 h-12 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-black shadow-lg shadow-emerald-600/30 transition cursor-pointer active:scale-95 whitespace-nowrap"
              >
                SIM
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3.1: ALERTA DE ETAPAS INCOMPLETAS COM OPÇÃO DE PROSSEGUIR */}
      {modalAlertaPendenciasEtapa7 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-7 shadow-2xl border-2 border-amber-500 space-y-5 max-h-[92vh] overflow-y-auto">
            <div className="w-14 h-14 rounded-2xl bg-amber-100 dark:bg-amber-950 text-amber-600 flex items-center justify-center mx-auto shadow-md">
              <AlertTriangle size={32} />
            </div>
            <div className="space-y-1.5 text-center">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 text-xs font-black uppercase tracking-wider">
                Alerta de Etapas Incompletas
              </span>
              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100 leading-snug">
                Foram identificadas pendências operacionais nas etapas:
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Você pode optar por retornar para revisar ou continuar com a aprovação e liberação da linha.
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs space-y-1.5 max-h-48 overflow-y-auto">
              {pendenciasAprovacaoEtapa7.map((p, idx) => (
                <div key={idx} className="flex items-start gap-2 text-amber-900 dark:text-amber-200 font-semibold">
                  <span className="text-amber-600 shrink-0">•</span>
                  <span>{p}</span>
                </div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setModalAlertaPendenciasEtapa7(false)}
                className="w-full sm:flex-1 h-12 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-bold hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer active:scale-95"
              >
                Voltar para revisar
              </button>
              <button
                type="button"
                onClick={() => executarAprovacaoFinalLinha(true)}
                className="w-full sm:flex-1 h-12 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs sm:text-sm font-black shadow-lg shadow-amber-600/30 transition cursor-pointer active:scale-95 whitespace-nowrap"
              >
                Continuar com a aprovação
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: SUCESSO DA APROVAÇÃO DA LINHA (ETAPA 7) */}
      {modalSucessoAprovacaoLinha && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-7 shadow-2xl border-2 border-emerald-500 space-y-5 text-center max-h-[92vh] overflow-y-auto">
            <div className="w-16 h-16 rounded-2xl bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-lg shadow-emerald-600/30">
              <CheckCircle2 size={38} />
            </div>
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-xs font-black uppercase tracking-wider">
                Aprovação Confirmada
              </span>
              <h3 className="text-lg sm:text-xl font-black uppercase text-emerald-600 dark:text-emerald-400 tracking-tight">
                LINHA APTA PARA O RECEBIMENTO
              </h3>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed font-semibold">
                Linha aprovada e liberada para recebimento com sucesso!
              </p>
              <p className="text-[11px] text-slate-400 pt-1">
                Aprovado por: <strong>{nomeUsuarioLogado}</strong> às {new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setModalSucessoAprovacaoLinha(false)}
              className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-black transition cursor-pointer active:scale-95 shadow-md shadow-emerald-600/20"
            >
              Continuar Operação
            </button>
          </div>
        </div>
      )}

    </div>
  );
};
