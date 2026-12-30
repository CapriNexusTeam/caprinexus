import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useAuth } from '../../../context/AuthContext';
import {
  ChecklistLimpezaLinha,
  ChecklistLimpezaStatus,
  ETAPAS_LIMPEZA_CONFIG,
  getEtapasLimpezaConfigPorLinha,
  FotoAnexo,
  LINHAS_ARMAZEM_PRESET,
  LinhaOperacaoArmazem,
  normalizarLinhaOperacao,
  EtapaStatus,
  getFotosEtapa,
  getRegistroEtapa
} from './types';
import { gerarRelatorioLimpezaLinhaPDF } from './checklistLimpezaPdfGenerator';
import {
  ChecklistLimpezaService,
  isUsuarioAutorizadoAprovacaoFilipe,
  formatarDuracaoLimpeza
} from './checklistLimpezaService';
import { otimizarFotoMobile } from './fotoOptimizer';
import { NovaModuloSugestaoModal } from '../../common/moduleExtras/NovaModuloSugestaoModal';
import { ModuloSugestao } from '../../common/moduleExtras/types';
import {
  Sparkles,
  ClipboardCheck,
  CheckCircle2,
  Clock,
  Camera,
  Eye,
  AlertTriangle,
  XCircle,
  Plus,
  ShieldCheck,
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
  Image as ImageIcon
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
  const [isProcessandoFotoEtapa, setIsProcessandoFotoEtapa] = useState<{ checklistId: string; etapa: number } | null>(null);
  const [isConcluindoEtapa, setIsConcluindoEtapa] = useState<number | null>(null);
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
  const [etapaReprovarSelecionada, setEtapaReprovarSelecionada] = useState<number>(6);
  const [erroOperacao, setErroOperacao] = useState<string | null>(null);
  const [sucessoOperacao, setSucessoOperacao] = useState<string | null>(null);

  // File input refs isolados por checklist e etapa para acionamento direto da Câmera do dispositivo
  const cameraInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const galleryInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const selectedChecklistIdRef = useRef<string | null>(selectedChecklistId);
  selectedChecklistIdRef.current = selectedChecklistId;

  // Observações locais editáveis por etapa
  const [observacoesEtapas, setObservacoesEtapas] = useState<Record<number, string>>({});
  const [salvandoObsEtapa, setSalvandoObsEtapa] = useState<number | null>(null);

  // Estados para modais de aprovação final da Etapa 8
  const [modalConfirmarAprovacaoLinha, setModalConfirmarAprovacaoLinha] = useState(false);
  const [modalAlertaPendenciasEtapa7, setModalAlertaPendenciasEtapa7] = useState(false);
  const [pendenciasAprovacaoEtapa7, setPendenciasAprovacaoEtapa7] = useState<string[]>([]);
  const [modalSucessoAprovacaoLinha, setModalSucessoAprovacaoLinha] = useState(false);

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
    } catch (_) { }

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
      } catch (_) { }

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

  const etapasConfig = useMemo(() => {
    return getEtapasLimpezaConfigPorLinha(checklistAtivo?.linha);
  }, [checklistAtivo?.linha]);

  const totalEtapas = etapasConfig.length;

  // Isolamento rigoroso ao alternar ou criar checklists: limpa qualquer estado transiente de fotos/inputs anteriores
  useEffect(() => {
    setFotoVisualizando(null);
    setFotoParaExcluir(null);
    setIsProcessandoFotoEtapa(null);
    setIsConcluindoEtapa(null);
    setErroOperacao(null);
    Object.values(cameraInputRefs.current).forEach(input => {
      if (input) input.value = '';
    });
  }, [selectedChecklistId]);

  // Sincroniza observações das etapas com o checklist selecionado
  useEffect(() => {
    if (checklistAtivo) {
      const mapaObs: Record<number, string> = {};
      etapasConfig.forEach(cfg => {
        const regI = getRegistroEtapa(checklistAtivo.etapas, cfg.numero);
        mapaObs[cfg.numero] = regI?.observacoes || '';
      });
      setObservacoesEtapas(mapaObs);
    } else {
      setObservacoesEtapas({});
    }
  }, [checklistAtivo?.id, checklistAtivo?.atualizadoEm, etapasConfig]);

  const temposChecklistAtivo = useMemo(() => {
    if (!checklistAtivo) return null;
    return ChecklistLimpezaService.calcularTemposChecklist(checklistAtivo);
  }, [checklistAtivo]);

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

    const etapaDef = etapasConfig.find(e => e.numero === numero);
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
      const hasAprovacao = etapasConfig.some(c => c.tipo === 'check_aprovacao');
      const isPenultimaOuUltima = hasAprovacao ? numero === totalEtapas - 1 : numero === totalEtapas;
      if (isPenultimaOuUltima) {
        setSucessoOperacao(`Etapa ${numero} concluída! Linha pronta para conferência e aprovação final.`);
        setTimeout(() => {
          handleAvancarProximaEtapa(numero);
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

  const handleConcluirEtapa = async (numero: number) => {
    if (!checklistAtivo) return;
    const checklistIdAlvo = checklistAtivo.id;
    setErroOperacao(null);

    const etapaDef = etapasConfig.find(e => e.numero === numero);
    const obsDigitada = observacoesEtapas[numero] ?? '';
    const regAtual = getRegistroEtapa(checklistAtivo.etapas, numero);
    const fotos = getFotosEtapa(regAtual, checklistIdAlvo, numero);

    if (etapaDef?.fotoObrigatoria && fotos.length === 0) {
      setErroOperacao(
        `É obrigatório registrar a fotografia da Etapa ${numero} (${etapaDef.titulo}) antes de confirmar e continuar.`
      );
      return;
    }

    setIsConcluindoEtapa(numero);
    try {
      const res = await ChecklistLimpezaService.executarEtapaComConfirmacaoServidor(checklistIdAlvo, numero, {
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
      const hasAprovacao = etapasConfig.some(c => c.tipo === 'check_aprovacao');
      const isPenultimaOuUltima = hasAprovacao ? numero === totalEtapas - 1 : numero === totalEtapas;
      if (isPenultimaOuUltima) {
        setSucessoOperacao(`Etapa ${numero} concluída! Linha pronta para conferência e aprovação final.`);
        setTimeout(() => {
          if (selectedChecklistIdRef.current === checklistIdAlvo) {
            handleAvancarProximaEtapa(numero);
          }
        }, 300);
      } else {
        setSucessoOperacao(`Etapa ${numero} (${etapaDef?.titulo}) concluída com sucesso! Próxima etapa liberada.`);
        setTimeout(() => {
          if (selectedChecklistIdRef.current === checklistIdAlvo) {
            handleAvancarProximaEtapa(numero);
          }
        }, 300);
      }
      setTimeout(() => setSucessoOperacao(null), 4000);
    } finally {
      setIsConcluindoEtapa(null);
    }
  };

  const handleReabrirEtapa = (numero: number) => {
    if (!checklistAtivo) return;
    setErroOperacao(null);

    const etapaDef = etapasConfig.find(e => e.numero === numero);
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
    if (proxima <= totalEtapas) {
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

  const handleRemoverFoto = (numero: number, fotoId: string, url?: string) => {
    setFotoParaExcluir({ etapaNumero: numero, fotoId, url });
  };

  const executarExclusaoFoto = (alvo: {
    etapaNumero: number;
    fotoId: string;
  }) => {
    if (!checklistAtivo) return;
    setErroOperacao(null);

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

  const [ultimoChecklistFinalizado, setUltimoChecklistFinalizado] = useState<ChecklistLimpezaLinha | null>(null);

  const handleAbrirAprovacaoFinalEtapa8 = () => {
    if (!checklistAtivo) return;
    setErroOperacao(null);
    setPendenciasAprovacaoEtapa7([]);
    setModalConfirmarAprovacaoLinha(true);
  };

  const handleConfirmarAprovacaoLinhaSim = () => {
    if (!checklistAtivo) return;
    setErroOperacao(null);

    const checagem = ChecklistLimpezaService.podeSubmeterAprovacao(checklistAtivo);
    setModalConfirmarAprovacaoLinha(false);

    if (!checagem.pode && checagem.pendencias.length > 0) {
      setPendenciasAprovacaoEtapa7(checagem.pendencias);
      setModalAlertaPendenciasEtapa7(true);
      return;
    }

    executarAprovacaoFinalLinha(false);
  };

  const executarAprovacaoFinalLinha = (ignorarPendencias: boolean) => {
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
      parecer: parecerFilipe.trim() || undefined,
      horarioConclusao: horaAgora,
      ignorarPendencias
    });

    setModalAlertaPendenciasEtapa7(false);
    setModalConfirmarAprovacaoLinha(false);

    if (!res.success || !res.checklist) {
      setErroOperacao(res.error || 'Não foi possível aprovar e finalizar o checklist na Etapa 8.');
      return;
    }

    setUltimoChecklistFinalizado(res.checklist);
    setParecerFilipe('');
    carregarDados();
    setSelectedChecklistId(null);
    setModalSucessoAprovacaoLinha(true);
  };

  const handleUploadFotoEtapa = async (checklistIdAlvo: string, numero: number, file: File) => {
    const checklistAlvoInicial = ChecklistLimpezaService.getChecklistById(checklistIdAlvo) || checklists.find(c => c.id === checklistIdAlvo);
    if (!checklistAlvoInicial) return;
    const responsavelFallback = checklistAlvoInicial.responsavelLimpeza;
    setErroOperacao(null);

    const checklistAtualAntesUpload = ChecklistLimpezaService.getChecklistById(checklistIdAlvo) || checklistAlvoInicial;
    const etapaDefAlvo = getEtapasLimpezaConfigPorLinha(checklistAtualAntesUpload.linha).find(e => e.numero === numero);
    const regAtualAntesUpload = getRegistroEtapa(checklistAtualAntesUpload.etapas, numero);
    const fotosAtuaisEtapa = getFotosEtapa(regAtualAntesUpload, checklistIdAlvo, numero);

    if (etapaDefAlvo?.maxFotos && fotosAtuaisEtapa.length >= etapaDefAlvo.maxFotos) {
      setErroOperacao(
        `Limite máximo de ${etapaDefAlvo.maxFotos} fotos atingido na Etapa ${numero} (${etapaDefAlvo.titulo}).`
      );
      return;
    }

    const isImage = file.type
      ? file.type.startsWith('image/')
      : /\.(jpe?g|png|webp|heic|bmp)$/i.test(file.name || '');

    if (!isImage) {
      setErroOperacao('O arquivo selecionado deve ser uma imagem capturada pela câmera (JPG, PNG, WEBP).');
      return;
    }

    setIsProcessandoFotoEtapa({ checklistId: checklistIdAlvo, etapa: numero });
    try {
      // Otimização e compressão específica para câmeras mobile (Android/iOS) e PC
      const dataUrl = await otimizarFotoMobile(file);
      if (!dataUrl || !dataUrl.startsWith('data:image/')) {
        setErroOperacao('Não foi possível processar a imagem selecionada. Tente novamente.');
        return;
      }

      const fotoAnexo: FotoAnexo = {
        id: `FOTO-${checklistIdAlvo}-${numero}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        url: dataUrl,
        nomeArquivo: file.name || `foto_etapa_${numero}.jpg`,
        enviadoEm: new Date().toISOString(),
        tamanhoBytes: Math.round((dataUrl.length * 3) / 4),
        checklistId: checklistIdAlvo,
        etapaNumero: numero,
        etapaId: `${checklistIdAlvo}_etapa_${numero}`,
        salvaNoServidor: false
      };

      const checklistAtual = ChecklistLimpezaService.getChecklistById(checklistIdAlvo) || checklistAlvoInicial;
      const regEtapaAtiva = getRegistroEtapa(checklistAtual.etapas, numero);
      const obsAtual =
        selectedChecklistIdRef.current === checklistIdAlvo
          ? (observacoesEtapas[numero] ?? regEtapaAtiva?.observacoes ?? '')
          : (regEtapaAtiva?.observacoes ?? '');

      const res = await ChecklistLimpezaService.executarEtapaComConfirmacaoServidor(checklistIdAlvo, numero, {
        concluida: true,
        responsavel: nomeUsuarioLogado || responsavelFallback,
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
        setErroOperacao(res.error || 'Falha ao salvar fotografia no servidor. A etapa não foi concluída.');
        return;
      }

      carregarDados();
      const hasAprovacao = etapasConfig.some(c => c.tipo === 'check_aprovacao');
      const isPenultimaOuUltima = hasAprovacao ? numero === totalEtapas - 1 : numero === totalEtapas;
      if (isPenultimaOuUltima) {
        setSucessoOperacao(`Etapa ${numero} concluída! Linha pronta para conferência e aprovação final.`);
        setTimeout(() => {
          if (selectedChecklistIdRef.current === checklistIdAlvo) {
            handleAvancarProximaEtapa(numero);
          }
        }, 300);
      } else {
        setSucessoOperacao(`Foto da Etapa ${numero} salva no servidor e etapa concluída com sucesso! Próxima etapa liberada.`);
        setTimeout(() => {
          if (selectedChecklistIdRef.current === checklistIdAlvo) {
            handleAvancarProximaEtapa(numero);
          }
        }, 300);
      }
      setTimeout(() => setSucessoOperacao(null), 4000);
    } catch (err: any) {
      console.error('Erro ao processar foto:', err);
      setErroOperacao('Falha ao processar e salvar a fotografia no servidor. Tente novamente.');
    } finally {
      setIsProcessandoFotoEtapa(null);
    }
  };

  const handleFinalizarChecklist = (parecerCustom?: string) => {
    if (!checklistAtivo) return;
    if (parecerCustom !== undefined) {
      setParecerFilipe(parecerCustom);
    }
    handleAbrirAprovacaoFinalEtapa8();
  };

  const handleAprovarPorFilipe = () => {
    handleAbrirAprovacaoFinalEtapa8();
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
        <span className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-black bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 max-w-full text-center leading-tight">
          <CheckCircle2 size={13} className="shrink-0" />
          <span>LINHA APTA PARA O RECEBIMENTO</span>
        </span>
      );
    }
    switch (status) {
      case 'APROVADO':
        return (
          <span className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 max-w-full text-center leading-tight">
            <CheckCircle2 size={13} className="shrink-0" />
            <span>Aprovado</span>
          </span>
        );
      case 'AGUARDANDO_APROVACAO':
        return (
          <span className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-300 dark:border-amber-700 animate-pulse max-w-full text-center leading-tight">
            <Clock size={13} className="shrink-0" />
            <span>Aguardando Aprovação</span>
          </span>
        );
      case 'REPROVADO':
        return (
          <span className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-300 dark:border-rose-700 max-w-full text-center leading-tight">
            <XCircle size={13} className="shrink-0" />
            <span>Correção Solicitada</span>
          </span>
        );
      case 'EM_ANDAMENTO':
      default:
        return (
          <span className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold bg-blue-100 text-blue-800 dark:bg-blue-950/80 dark:text-blue-300 border border-blue-300 dark:border-blue-700 max-w-full text-center leading-tight">
            <RefreshCw size={13} className="animate-spin shrink-0" />
            <span>Em Andamento</span>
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
    <div className="w-full max-w-[1600px] mx-auto space-y-4 sm:space-y-5 px-2 sm:px-4 pb-12 overflow-x-hidden">
      {/* 1. TOPO CENTRALIZADO: TÍTULO, IDENTIFICAÇÃO E AÇÃO */}
      <div className="p-3.5 sm:p-5 rounded-2xl border border-teal-200/90 bg-gradient-to-br from-teal-50/90 via-white to-slate-50 dark:border-teal-900/60 dark:from-teal-950/40 dark:via-slate-900 dark:to-slate-900 shadow-xs overflow-hidden">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3.5 sm:gap-4">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="p-2.5 sm:p-3 rounded-2xl bg-teal-600 text-white shadow-md shadow-teal-600/20 shrink-0">
              <Sparkles size={20} className="sm:w-[22px] sm:h-[22px]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <h2 className="text-sm sm:text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight leading-tight">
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
              className="w-full sm:w-auto min-w-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 h-11 px-2.5 sm:px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer shadow-xs active:scale-95 text-center"
              title="Trocar checklist ativo ou consultar histórico"
            >
              <History size={16} className="text-teal-600 shrink-0" />
              <span className="truncate">Registros ({checklists.length})</span>
            </button>

            {/* Botão de Relatório em PDF */}
            {checklistAtivo && (
              <button
                type="button"
                onClick={handleGerarPdf}
                disabled={isGerandoPdf}
                className="w-full sm:w-auto min-w-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 h-11 px-2.5 sm:px-4 rounded-xl border border-teal-600 text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40 text-xs font-bold shadow-xs transition-all cursor-pointer active:scale-95 disabled:opacity-50 text-center"
                title="Gerar e baixar relatório em PDF do checklist atual"
              >
                <FileDown size={16} className="shrink-0" />
                <span className="truncate">{isGerandoPdf ? 'Gerando...' : 'Relatório PDF'}</span>
              </button>
            )}

            {/* Botão de Sugestão */}
            <button
              type="button"
              onClick={() => setIsSugestaoModalOpen(true)}
              className="w-full sm:w-auto min-w-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 h-11 px-2.5 sm:px-4 rounded-xl border border-amber-500/50 bg-amber-50/50 dark:bg-amber-950/20 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/40 text-xs font-bold shadow-xs transition-all cursor-pointer active:scale-95 text-center"
              title="Enviar sugestão de melhoria para o Checklist de Limpeza da Linha"
            >
              <Lightbulb size={16} className="text-amber-500 shrink-0" />
              <span>Sugestão</span>
            </button>

            {/* Botão de Novo Checklist */}
            <button
              type="button"
              onClick={() => setIsNovoModalOpen(true)}
              className={`${!checklistAtivo ? 'col-span-2 sm:col-span-1' : ''
                } w-full sm:w-auto min-w-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 h-11 px-3 sm:px-4 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow-md shadow-teal-600/20 transition-all cursor-pointer active:scale-95 text-center`}
            >
              <Plus size={16} className="shrink-0" />
              <span className="truncate">Novo Checklist</span>
            </button>
          </div>
        </div>
      </div>

      {/* Alertas de Operação (Feedback) */}
      {erroOperacao && (
        <div className="flex items-start sm:items-center gap-2.5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs font-semibold animate-in fade-in">
          <AlertTriangle size={17} className="shrink-0 mt-0.5 sm:mt-0" />
          <span className="flex-1 min-w-0 break-words">{erroOperacao}</span>
          <button type="button" onClick={() => setErroOperacao(null)} className="p-1 hover:bg-rose-100 dark:hover:bg-rose-900/40 rounded-lg shrink-0">
            <X size={14} />
          </button>
        </div>
      )}

      {sucessoOperacao && (
        <div className="flex items-start sm:items-center gap-2.5 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold animate-in fade-in">
          <CheckCircle2 size={17} className="shrink-0 mt-0.5 sm:mt-0" />
          <span className="flex-1 min-w-0 break-words">{sucessoOperacao}</span>
          <button type="button" onClick={() => setSucessoOperacao(null)} className="p-1 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 rounded-lg shrink-0">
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
          className={`w-full sm:w-auto min-w-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 min-h-[44px] py-2 px-2 sm:px-5 rounded-xl text-[11px] sm:text-sm font-bold transition-all cursor-pointer shadow-xs active:scale-95 text-center leading-tight ${abaAtiva === 'EM_ANDAMENTO'
              ? 'bg-teal-600 text-white shadow-md shadow-teal-600/20'
              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 border border-slate-200 dark:border-slate-700'
            }`}
        >
          <Layers size={16} className="shrink-0" />
          <span className="truncate">
            <span className="hidden sm:inline">Linhas e </span>Em Andamento ({checklistsEmAndamento.length})
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setAbaAtiva('FINALIZADOS');
          }}
          className={`w-full sm:w-auto min-w-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 min-h-[44px] py-2 px-2 sm:px-5 rounded-xl text-[11px] sm:text-sm font-bold transition-all cursor-pointer shadow-xs active:scale-95 text-center leading-tight ${abaAtiva === 'FINALIZADOS'
              ? 'bg-teal-600 text-white shadow-md shadow-teal-600/20'
              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 border border-slate-200 dark:border-slate-700'
            }`}
        >
          <CheckCircle2 size={16} className="shrink-0" />
          <span className="truncate">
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

              <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs min-w-0">
                  <span className="font-semibold text-slate-500 shrink-0">Linha:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100 break-words">{checklistAtivo.linha}</span>
                  <span className="text-slate-300 dark:text-slate-600">•</span>
                  <span className="font-semibold text-slate-500 shrink-0">Lote:</span>
                  <span className="font-mono font-bold text-teal-700 dark:text-teal-300 break-all">{checklistAtivo.lote || '—'}</span>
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
            <div className="p-3.5 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs space-y-4 overflow-hidden">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-mono font-bold text-teal-600 dark:text-teal-400 break-all">
                      {checklistAtivo.id}
                    </span>
                    {renderStatusBadge(checklistAtivo.status, checklistAtivo.linhaAptaParaRecebimento)}
                  </div>
                  <h3 className="text-base sm:text-xl font-black text-slate-900 dark:text-slate-100 break-words">
                    {checklistAtivo.linha}
                  </h3>
                </div>

                {/* Informações Resumidas */}
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2.5 sm:gap-4 text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/50 p-2.5 sm:p-3 rounded-xl border border-slate-100 dark:border-slate-800 min-w-0">
                  <div className="min-w-0">
                    <span className="block text-[10px] uppercase font-bold text-slate-400">Lote</span>
                    <strong className="font-mono text-teal-700 dark:text-teal-300 truncate block" title={checklistAtivo.lote || '—'}>
                      {checklistAtivo.lote || '—'}
                    </strong>
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[10px] uppercase font-bold text-slate-400">Data</span>
                    <strong className="font-mono block">{checklistAtivo.dataExecucao.split('-').reverse().join('/')}</strong>
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[10px] uppercase font-bold text-slate-400">Início</span>
                    <strong className="font-mono block">{checklistAtivo.horarioInicio}</strong>
                  </div>
                  {checklistAtivo.horarioConclusao && (
                    <div className="min-w-0">
                      <span className="block text-[10px] uppercase font-bold text-slate-400">Conclusão</span>
                      <strong className="font-mono text-emerald-600 dark:text-emerald-400 block">{checklistAtivo.horarioConclusao}</strong>
                    </div>
                  )}
                  {temposChecklistAtivo?.tempoTotalMs !== undefined && (
                    <div className="col-span-2 sm:col-span-1 min-w-0">
                      <span className="block text-[10px] uppercase font-bold text-slate-400">Tempo Total</span>
                      <strong className="font-mono text-teal-700 dark:text-teal-300 block break-words">
                        {formatarDuracaoLimpeza(temposChecklistAtivo.tempoTotalMs, 'total')}
                      </strong>
                    </div>
                  )}
                  <div className="col-span-2 sm:col-span-1 min-w-0">
                    <span className="block text-[10px] uppercase font-bold text-slate-400">Criado Por</span>
                    <strong className="font-semibold truncate block" title={checklistAtivo.criadoPor || checklistAtivo.responsavelLimpeza}>
                      {checklistAtivo.criadoPor || checklistAtivo.responsavelLimpeza}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Barra de Progresso Visual e Contagem */}
              <div>
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-[11px] sm:text-xs mb-1.5 font-bold">
                  <span className="text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <ClipboardCheck size={15} className="text-teal-600 shrink-0" />
                    <span>Progresso da Limpeza:</span>
                  </span>
                  <span className="font-mono text-teal-700 dark:text-teal-400 text-xs sm:text-sm">
                    {progresso?.concluidas} de {progresso?.total || totalEtapas} concluídas ({progresso?.porcentagem}%)
                  </span>
                </div>

                <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden p-0.5 border border-slate-200 dark:border-slate-700">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${progresso?.porcentagem === 100
                        ? 'bg-emerald-500'
                        : checklistAtivo.status === 'REPROVADO'
                          ? 'bg-amber-500'
                          : 'bg-teal-600'
                      }`}
                    style={{ width: `${progresso?.porcentagem || 0}%` }}
                  />
                </div>
              </div>

              {/* Stepper Visual Centralizado */}
              <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-12 gap-1.5 pt-1">
                {etapasConfig.map(et => {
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
                      className={`min-w-0 min-h-[44px] flex flex-col items-center justify-center p-1.5 sm:p-2 rounded-xl text-center border transition-all cursor-pointer active:scale-95 ${isConcluida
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
                <div className="p-3 sm:p-3.5 rounded-xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 text-amber-900 dark:text-amber-200 text-xs space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertTriangle size={15} className="text-amber-600 shrink-0" />
                    <span>Próxima ação requerida:</span>
                  </div>
                  <p className="text-[11px] font-medium pl-5">
                    Execute e confirme a <strong>Etapa {checklistAtivo.etapaAtualLiberada}</strong> para desbloquear a sequência.
                  </p>
                </div>
              )}
            </div>

            {/* 3. LISTAGEM CENTRALIZADA DAS ETAPAS BLOQUEANTES */}
            <div className="space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 px-1">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Layers size={15} className="shrink-0" />
                  <span>Etapas Operacionais em Sequência (1 a {totalEtapas})</span>
                </h4>
                <span className="text-[11px] text-slate-400">
                  Cada etapa só é liberada após a conclusão da anterior
                </span>
              </div>

              {etapasConfig.map(etapaDef => {
                const reg = getRegistroEtapa(checklistAtivo.etapas, etapaDef.numero);
                const isConcluida = Boolean(reg?.concluida);
                const isReprovada = reg?.statusEtapa === 'REPROVADA';
                const isLiberada =
                  !isConcluida &&
                  (checklistAtivo.etapaAtualLiberada === etapaDef.numero || reg?.statusEtapa === 'EM_ANDAMENTO');
                const isBloqueada = !isConcluida && !isLiberada && !isReprovada;
                const isEtapaFoto = etapaDef.fotoObrigatoria;
                const fotosEtapa = getFotosEtapa(reg, checklistAtivo.id, etapaDef.numero);
                const enviandoFotoEtapaAtual =
                  isProcessandoFotoEtapa?.checklistId === checklistAtivo.id &&
                  isProcessandoFotoEtapa?.etapa === etapaDef.numero;
                const inputCameraId = `camera-input-${checklistAtivo.id}-etapa-${etapaDef.numero}`;
                const refCameraKey = `${checklistAtivo.id}-${etapaDef.numero}`;
                const isLinhaRecebimento = normalizarLinhaOperacao(checklistAtivo.linha) === 'Recebimento';
                const isEtapa5RecebimentoFlag = isLinhaRecebimento && etapaDef.numero === 5 && !etapaDef.fotoObrigatoria;
                const tempoEtapaInfo = temposChecklistAtivo?.etapas.find(t => t.numero === etapaDef.numero);

                return (
                  <React.Fragment key={`${checklistAtivo.id}-etapa-${etapaDef.numero}`}>
                    <div
                      id={`etapa-card-${etapaDef.numero}`}
                      className={`p-3.5 sm:p-5 rounded-2xl border transition-all overflow-hidden min-w-0 ${isConcluida
                          ? 'border-emerald-200 bg-emerald-50/20 dark:border-emerald-900/60 dark:bg-emerald-950/10'
                          : isLiberada
                            ? 'border-2 border-teal-500 bg-teal-50/30 dark:border-teal-500 dark:bg-teal-950/20 shadow-md ring-2 ring-teal-500/20'
                            : isReprovada
                              ? 'border-2 border-rose-400 bg-rose-50/40 dark:border-rose-800 dark:bg-rose-950/30'
                              : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/40 opacity-70'
                        }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3.5 sm:gap-4 min-w-0">
                        {/* Indicador Numérico, Textos e Campos da Etapa */}
                        <div className="flex-1 min-w-0 space-y-2.5">
                          <div className="flex items-start gap-3 sm:gap-3.5 min-w-0">
                            <div
                              className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center font-black text-xs sm:text-sm shrink-0 ${isConcluida
                                  ? 'bg-emerald-600 text-white shadow-xs'
                                  : isLiberada
                                    ? 'bg-teal-600 text-white shadow-md animate-pulse'
                                    : isReprovada
                                      ? 'bg-rose-600 text-white'
                                      : 'bg-slate-200 text-slate-500 dark:bg-slate-800 dark:text-slate-400 border border-slate-300 dark:border-slate-700'
                                }`}
                            >
                              {isConcluida ? (
                                <CheckCircle2 size={17} />
                              ) : isBloqueada ? (
                                <Lock size={15} />
                              ) : (
                                etapaDef.numero
                              )}
                            </div>

                            <div className="space-y-1.5 flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                                <h5 className={`text-sm sm:text-base leading-snug break-words ${etapaDef.destaque
                                    ? 'font-black text-slate-950 dark:text-white underline decoration-teal-500 underline-offset-2'
                                    : 'font-bold text-slate-900 dark:text-slate-100'
                                  }`}>
                                  {`${etapaDef.numero}. ${etapaDef.titulo}`}
                                </h5>

                                {/* Identificação Permanente do Lote da Limpeza */}
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300 border border-teal-200 dark:border-teal-800 max-w-full truncate" title={`Lote vinculado: ${checklistAtivo.lote || '—'}`}>
                                  Lote: {checklistAtivo.lote || '—'}
                                </span>

                                {/* Badges de Estado */}
                                {isConcluida && (
                                  <span className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300">
                                    ✓ Concluída
                                  </span>
                                )}

                                {isConcluida && tempoEtapaInfo?.tempoGastoMs !== undefined && (
                                  <span className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 rounded-full text-[10px] font-bold font-mono bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700">
                                    <Clock size={10} className="text-teal-600 dark:text-teal-400 shrink-0" />
                                    <span>{formatarDuracaoLimpeza(tempoEtapaInfo.tempoGastoMs, 'tabela')}</span>
                                  </span>
                                )}

                                {isLiberada && (
                                  <span className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 rounded-full text-[10px] font-black bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300 border border-teal-300 animate-pulse">
                                    ● Liberada para Execução
                                  </span>
                                )}

                                {isBloqueada && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                                    <Lock size={10} /> Bloqueada
                                  </span>
                                )}

                                {isReprovada && (
                                  <span className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-300">
                                    ✕ Correção Solicitada
                                  </span>
                                )}

                                {reg?.validadaAutomaticamente && (
                                  <span className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300">
                                    <CheckCircle2 size={11} /> Validada por Continuidade
                                  </span>
                                )}

                                {etapaDef.fotoObrigatoria && !reg?.validadaAutomaticamente && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300 border border-teal-300">
                                    <Camera size={11} /> Foto Obrigatória
                                  </span>
                                )}

                                {isEtapa5RecebimentoFlag && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
                                    <CheckCircle2 size={11} className="text-teal-600 dark:text-teal-400" /> Confirmação por Flag
                                  </span>
                                )}

                                {etapaDef.destaque && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200 border border-amber-300 dark:border-amber-700">
                                    Obrigatório
                                  </span>
                                )}

                                {etapaDef.tipo === 'check_aprovacao' && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300 border border-teal-300 dark:border-teal-700">
                                    Aprovação Final
                                  </span>
                                )}
                              </div>

                              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed break-words">
                                {etapaDef.descricao}
                              </p>
                            </div>
                          </div>

                          <div className="sm:pl-[50px] space-y-2.5 min-w-0">
                            {/* Motivo de Reprovação (se houver) */}
                            {isReprovada && reg?.motivoReprovacao && (
                              <div className="p-2.5 rounded-xl bg-rose-100/80 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-900 text-rose-900 dark:text-rose-200 text-xs break-words">
                                <strong>Ressalva da Conferência:</strong> {reg.motivoReprovacao}
                              </div>
                            )}

                            {/* Data/Hora de Início e Conclusão */}
                            {(tempoEtapaInfo?.inicioIso || (isConcluida && reg?.dataHoraConclusao)) && (
                              <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium">
                                {tempoEtapaInfo?.inicioIso && !isConcluida && (
                                  <span className="text-slate-500 dark:text-slate-400 font-mono">
                                    Iniciada em: {new Date(tempoEtapaInfo.inicioIso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                                  </span>
                                )}
                                {isConcluida && reg?.dataHoraConclusao && (
                                  <span className="text-emerald-700 dark:text-emerald-400 break-words">
                                    Concluída por: <strong>{reg.responsavel || checklistAtivo.responsavelLimpeza}</strong> •{' '}
                                    <span className="font-mono">{new Date(reg.dataHoraConclusao).toLocaleString('pt-BR')}</span>
                                  </span>
                                )}
                              </div>
                            )}

                            {/* Indicador de Validação Automática por Continuidade (histórico/legado) */}
                            {reg?.validadaAutomaticamente && (
                              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <CheckCircle2 size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                                  <span className="font-semibold break-words">
                                    Validada automaticamente por continuidade da limpeza anterior
                                  </span>
                                </div>
                                {reg.checklistOrigemId && (
                                  <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300 bg-emerald-100/70 dark:bg-emerald-900/60 px-2 py-0.5 rounded-md break-all">
                                    Ref: {reg.checklistOrigemId}{reg.loteOrigem ? ` • Lote: ${reg.loteOrigem}` : ''}{reg.dataOrigem ? ` • ${reg.dataOrigem}` : ''}
                                  </span>
                                )}
                              </div>
                            )}

                            {/* Campo de Observações Técnicas da Etapa */}
                            {!isBloqueada && etapaDef.tipo !== 'check_aprovacao' && (
                              <div className="pt-2.5 border-t border-slate-200/60 dark:border-slate-800/60">
                                <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1.5">
                                  <label
                                    htmlFor={`obs-etapa-${etapaDef.numero}`}
                                    className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5"
                                  >
                                    <FileText size={13} className="text-teal-600 dark:text-teal-400 shrink-0" />
                                    <span>
                                      {etapaDef.numero === 6
                                        ? 'Observações Técnicas da Limpeza dos Ímãs'
                                        : `Observações da Etapa ${etapaDef.numero}`}
                                    </span>
                                  </label>
                                  {observacoesEtapas[etapaDef.numero]?.trim() !== (reg?.observacoes || '').trim() && (
                                    <button
                                      type="button"
                                      onClick={() => handleSalvarObservacaoEtapa(etapaDef.numero)}
                                      disabled={salvandoObsEtapa === etapaDef.numero}
                                      className="text-[11px] font-bold text-teal-600 dark:text-teal-400 hover:underline flex items-center gap-1 cursor-pointer py-0.5"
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
                                    etapaDef.numero === 6
                                      ? 'Descreva as condições dos ímãs da balança e embegadeira, remoção de partículas ferrosas ou anotações técnicas...'
                                      : `Anotações e observações da etapa ${etapaDef.numero}...`
                                  }
                                  className="w-full text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500 transition"
                                  rows={2}
                                />
                              </div>
                            )}

                            {/* APROVAÇÃO FINAL E LIBERAÇÃO OFICIAL DA LINHA */}
                            {(etapaDef.tipo === 'check_aprovacao' || (etapaDef.numero === totalEtapas && isConcluida)) && (
                              <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-800 space-y-3">
                                {isConcluida && checklistAtivo.status === 'APROVADO' ? (
                                  <div className="p-3.5 sm:p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-2">
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2">
                                      <span className="text-xs font-black uppercase text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                                        <CheckCircle2 size={16} className="shrink-0" />
                                        <span>Linha Aprovada e Liberada Oficialmente</span>
                                      </span>
                                      <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
                                        {reg?.dataHoraConclusao ? new Date(reg.dataHoraConclusao).toLocaleString('pt-BR') : ''}
                                      </span>
                                    </div>
                                    {reg?.observacoes && (
                                      <p className="text-xs text-slate-700 dark:text-slate-300 break-words">{reg.observacoes}</p>
                                    )}
                                  </div>
                                ) : isBloqueada ? (
                                  <div className="p-3 sm:p-3.5 rounded-xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-500 flex items-center gap-2">
                                    <Lock size={15} className="shrink-0 text-slate-400" />
                                    <span>Conclua as etapas anteriores para liberar a aprovação final e encerramento oficial da limpeza.</span>
                                  </div>
                                ) : (
                                  <div className="p-3.5 sm:p-4 rounded-2xl border-2 border-emerald-500/50 bg-emerald-50/40 dark:bg-emerald-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div className="flex items-start sm:items-center gap-3 min-w-0">
                                      <div className="p-2.5 rounded-xl bg-emerald-600 text-white shrink-0 shadow-xs">
                                        <ShieldCheck size={20} />
                                      </div>
                                      <div className="min-w-0 flex-1">
                                        <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100 uppercase tracking-tight">
                                          Pronta para Aprovação Final e Liberação
                                        </h4>
                                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug">
                                          Ao aprovar, o checklist é finalizado automaticamente, os tempos são contabilizados e o relatório PDF fica completo.
                                        </p>
                                      </div>
                                    </div>

                                    <button
                                      type="button"
                                      disabled={!submissaoStatus.pode}
                                      onClick={handleAbrirAprovacaoFinalEtapa8}
                                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] py-2 px-4 sm:px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-black shadow-md shadow-emerald-600/20 cursor-pointer transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 sm:whitespace-nowrap text-center shrink-0"
                                    >
                                      <ShieldCheck size={17} className="shrink-0" />
                                      <span>Aprovar e Liberar Linha</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* AÇÕES DA ETAPA (RESPONSIVIDADE E BOTÕES TÁTEIS) */}
                        <div
                          className={`self-stretch ${
                            etapaDef.tipo === 'check' && !isBloqueada
                              ? 'sm:self-end sm:pb-0.5'
                              : 'sm:self-center'
                          } shrink-0 w-full sm:w-auto pt-3 sm:pt-0 border-t border-slate-200/60 dark:border-slate-800/60 sm:border-t-0`}
                        >
                          {/* ESTADO BLOQUEADO: BOTÃO DESABILITADO */}
                          {isBloqueada && (
                            <div className="inline-flex items-center justify-center gap-1.5 w-full sm:w-auto h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 text-slate-400 text-xs font-bold cursor-not-allowed">
                              <Lock size={14} className="shrink-0" />
                              <span>Bloqueada</span>
                            </div>
                          )}

                          {/* ETAPAS TIPO CHECK: CONFIRMAÇÃO DIRETA VIA BOTÃO (E PRESERVAÇÃO DE FOTOS HISTÓRICAS EM RECEBIMENTO) */}
                          {etapaDef.tipo === 'check' && !isBloqueada && (
                            <div className="flex flex-col gap-2.5 w-full sm:w-auto">
                              {/* Preserva visualização de fotos históricas caso um checklist antigo de Recebimento já possua anexo na Etapa 5 */}
                              {isLinhaRecebimento && fotosEtapa.length > 0 && (
                                <div className="flex flex-wrap items-center gap-2 pt-1">
                                  {fotosEtapa.map((f, idx) => (
                                    <button
                                      key={f.id || idx}
                                      type="button"
                                      onClick={() =>
                                        setFotoVisualizando({
                                          url: f.url,
                                          titulo: `${etapaDef.numero}. ${etapaDef.titulo} (Foto ${idx + 1})`,
                                          dataHora: f.enviadoEm
                                        })
                                      }
                                      className="relative group w-12 h-12 sm:w-14 sm:h-14 aspect-square rounded-xl overflow-hidden border-2 border-teal-500/80 dark:border-teal-400/80 bg-slate-100 dark:bg-slate-800 shadow-2xs shrink-0 cursor-pointer block hover:ring-2 hover:ring-teal-400 transition"
                                      title="Clique para abrir e ampliar a foto registrada"
                                    >
                                      <img
                                        src={f.url}
                                        alt={`${etapaDef.titulo} - Foto ${idx + 1}`}
                                        className="w-full h-full object-cover transition-transform group-hover:scale-105"
                                      />
                                    </button>
                                  ))}
                                </div>
                              )}

                              <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
                                {isConcluida ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleReabrirEtapa(etapaDef.numero)}
                                      className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold cursor-pointer shadow-xs active:scale-95 transition-all sm:whitespace-nowrap"
                                      title={`Reabrir etapa ${etapaDef.numero}`}
                                    >
                                      <RotateCcw size={14} className="shrink-0" />
                                      <span>Reabrir</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleAvancarProximaEtapa(etapaDef.numero)}
                                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-4 sm:px-5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-bold shadow-md shadow-teal-600/20 cursor-pointer transition-all active:scale-95 sm:whitespace-nowrap"
                                      title="Avançar para a próxima etapa"
                                    >
                                      <span>Próxima Etapa</span>
                                      <ChevronRight size={17} className="shrink-0" />
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isConcluindoEtapa === etapaDef.numero}
                                    onClick={() => handleConcluirEtapa(etapaDef.numero)}
                                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-teal-600 text-white shadow-md shadow-teal-600/20 hover:bg-teal-500 text-xs sm:text-sm font-bold transition-all cursor-pointer active:scale-95 text-center sm:whitespace-nowrap disabled:opacity-70"
                                  >
                                    <CheckCircle2 size={16} className="shrink-0" />
                                    <span>{isConcluindoEtapa === etapaDef.numero ? 'Confirmando...' : 'Confirmar e Concluir'}</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          )}

                          {/* ETAPAS COM CAPTURA FOTOGRÁFICA (CÂMERA E GALERIA) E CONCLUSÃO */}
                          {isEtapaFoto && !isBloqueada && (() => {
                            const maxFotosEtapa = etapaDef.maxFotos;
                            const limiteAtingido = Boolean(maxFotosEtapa && fotosEtapa.length >= maxFotosEtapa);
                            const inputGalleryId = `gallery-input-${checklistAtivo.id}-etapa-${etapaDef.numero}`;
                            return (
                            <div className="flex flex-col gap-3 w-full sm:w-auto">
                              {/* Input exclusivo de Câmera direta isolado por checklist e etapa */}
                              <input
                                id={inputCameraId}
                                type="file"
                                accept="image/*"
                                capture="environment"
                                ref={el => {
                                  cameraInputRefs.current[refCameraKey] = el;
                                }}
                                onChange={e => {
                                  const file = e.target.files?.[0];
                                  const idChecklistEvento = checklistAtivo.id;
                                  if (file) handleUploadFotoEtapa(idChecklistEvento, etapaDef.numero, file);
                                  e.target.value = '';
                                }}
                                className="sr-only"
                                aria-label={`Tirar foto da etapa ${etapaDef.numero}`}
                              />

                              {/* Input de Galeria (upload de imagem sem forçar câmera) */}
                              <input
                                id={inputGalleryId}
                                type="file"
                                accept="image/*"
                                multiple={Boolean(maxFotosEtapa && maxFotosEtapa > 1)}
                                ref={el => {
                                  galleryInputRefs.current[refCameraKey] = el;
                                }}
                                onChange={async e => {
                                  const files = Array.from(e.target.files || []);
                                  const idChecklistEvento = checklistAtivo.id;
                                  e.target.value = '';
                                  for (const file of files) {
                                    await handleUploadFotoEtapa(idChecklistEvento, etapaDef.numero, file);
                                  }
                                }}
                                className="sr-only"
                                aria-label={`Selecionar imagem da galeria na etapa ${etapaDef.numero}`}
                              />

                              {maxFotosEtapa && (
                                <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                                  <span className="text-slate-600 dark:text-slate-300">
                                    Registros dos pés de elevadores
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded-full font-mono border ${
                                      limiteAtingido
                                        ? 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700'
                                        : 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
                                    }`}
                                  >
                                    {fotosEtapa.length} / {maxFotosEtapa}
                                  </span>
                                </div>
                              )}

                              {limiteAtingido && (
                                <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                                  Limite máximo de {maxFotosEtapa} fotos atingido nesta etapa. Remova uma foto para adicionar outra.
                                </p>
                              )}

                              {/* Miniaturas das Fotos Anexadas */}
                              {fotosEtapa.length > 0 && (
                                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                                  {fotosEtapa.map((f, idx) => (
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
                                        className="absolute -top-2 -right-2 w-6 h-6 sm:w-5 sm:h-5 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center text-[10px] shadow-md cursor-pointer opacity-95 group-hover:opacity-100 transition z-10"
                                        title="Excluir esta foto"
                                        aria-label="Excluir esta foto"
                                      >
                                        <Trash2 size={11} />
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {/* Aviso claro quando fotografia obrigatória ainda não foi registrada */}
                              {!isConcluida && fotosEtapa.length === 0 && (
                                <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                                  <Camera size={12} className="shrink-0" />
                                  <span>Registre ao menos uma fotografia para liberar e concluir esta etapa.</span>
                                </p>
                              )}

                              {/* Botões Câmera, Galeria e Ação */}
                              <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
                                <label
                                  htmlFor={limiteAtingido ? undefined : inputCameraId}
                                  role="button"
                                  tabIndex={limiteAtingido ? -1 : 0}
                                  aria-disabled={limiteAtingido || enviandoFotoEtapaAtual}
                                  onClick={(e) => {
                                    if (enviandoFotoEtapaAtual || limiteAtingido) {
                                      e.preventDefault();
                                    }
                                  }}
                                  onKeyDown={(e) => {
                                    if ((e.key === 'Enter' || e.key === ' ') && !limiteAtingido && !enviandoFotoEtapaAtual) {
                                      e.preventDefault();
                                      cameraInputRefs.current[refCameraKey]?.click();
                                    }
                                  }}
                                  className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer shadow-xs active:scale-95 select-none sm:whitespace-nowrap transition-all text-center ${
                                    enviandoFotoEtapaAtual || limiteAtingido ? 'opacity-50 pointer-events-none' : ''
                                  }`}
                                  title={limiteAtingido ? `Limite de ${maxFotosEtapa} fotos atingido` : 'Tirar foto diretamente com a câmera do dispositivo'}
                                >
                                  {enviandoFotoEtapaAtual ? (
                                    <RefreshCw size={15} className="animate-spin shrink-0" />
                                  ) : (
                                    <Camera size={15} className="shrink-0 text-teal-600 dark:text-teal-400" />
                                  )}
                                  <span>{enviandoFotoEtapaAtual ? 'Salvando...' : 'Tirar Foto'}</span>
                                </label>

                                <label
                                  htmlFor={limiteAtingido ? undefined : inputGalleryId}
                                  role="button"
                                  tabIndex={limiteAtingido ? -1 : 0}
                                  aria-disabled={limiteAtingido || enviandoFotoEtapaAtual}
                                  onClick={(e) => {
                                    if (enviandoFotoEtapaAtual || limiteAtingido) {
                                      e.preventDefault();
                                    }
                                  }}
                                  onKeyDown={(e) => {
                                    if ((e.key === 'Enter' || e.key === ' ') && !limiteAtingido && !enviandoFotoEtapaAtual) {
                                      e.preventDefault();
                                      galleryInputRefs.current[refCameraKey]?.click();
                                    }
                                  }}
                                  className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer shadow-xs active:scale-95 select-none sm:whitespace-nowrap transition-all text-center ${
                                    enviandoFotoEtapaAtual || limiteAtingido ? 'opacity-50 pointer-events-none' : ''
                                  }`}
                                  title={limiteAtingido ? `Limite de ${maxFotosEtapa} fotos atingido` : 'Enviar imagem da galeria do dispositivo'}
                                >
                                  <ImageIcon size={15} className="shrink-0 text-teal-600 dark:text-teal-400" />
                                  <span>Galeria</span>
                                </label>

                                {isConcluida && fotosEtapa.length > 0 ? (
                                  <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
                                    <button
                                      type="button"
                                      onClick={() => handleReabrirEtapa(etapaDef.numero)}
                                      className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold cursor-pointer shadow-xs active:scale-95 transition-all sm:whitespace-nowrap"
                                      title={`Reabrir etapa ${etapaDef.numero} para edição`}
                                    >
                                      <RotateCcw size={14} className="shrink-0" />
                                      <span>Reabrir</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleAvancarProximaEtapa(etapaDef.numero)}
                                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-4 sm:px-5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-bold shadow-md shadow-teal-600/20 cursor-pointer transition-all active:scale-95 sm:whitespace-nowrap"
                                      title="Avançar para a próxima etapa"
                                    >
                                      <span>Próxima Etapa</span>
                                      <ChevronRight size={17} className="shrink-0" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isConcluindoEtapa === etapaDef.numero || enviandoFotoEtapaAtual}
                                    onClick={() => handleConcluirEtapa(etapaDef.numero)}
                                    className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] py-2 px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-bold shadow-md transition-all active:scale-95 text-center ${fotosEtapa.length === 0
                                        ? 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-300 dark:border-slate-700 shadow-none cursor-not-allowed'
                                        : 'bg-teal-600 hover:bg-teal-500 text-white shadow-teal-600/20 cursor-pointer'
                                      } disabled:opacity-70`}
                                    title={
                                      fotosEtapa.length === 0
                                        ? `Registre a fotografia obrigatória da etapa ${etapaDef.numero} antes de concluir`
                                        : `Confirmar e concluir a etapa ${etapaDef.numero}`
                                    }
                                  >
                                    <CheckCircle2 size={16} className="shrink-0" />
                                    <span>
                                      {isConcluindoEtapa === etapaDef.numero ? (
                                        'Confirmando...'
                                      ) : (
                                        <>
                                          <span className="hidden sm:inline">Confirmar e </span>Concluir Etapa {etapaDef.numero}
                                        </>
                                      )}
                                    </span>
                                  </button>
                                )}
                              </div>
                            </div>
                            );
                          })()}
                        </div>
                      </div>
                    </div>

                    {/* BANNER OFICIAL: LINHA APROVADA E LIBERADA */}
                    {(etapaDef.tipo === 'check_aprovacao' || etapaDef.numero === totalEtapas) && (checklistAtivo.status === 'APROVADO' || checklistAtivo.linhaAptaParaRecebimento) && (
                      <div className="p-3.5 sm:p-5 rounded-2xl border-2 border-emerald-500 bg-gradient-to-r from-emerald-500/15 via-teal-500/10 to-emerald-500/15 dark:from-emerald-950/50 dark:via-teal-950/40 dark:to-emerald-950/50 text-emerald-950 dark:text-emerald-100 shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4 animate-in fade-in my-3">
                        <div className="flex items-start sm:items-center gap-3 sm:gap-3.5 min-w-0">
                          <div className="p-2.5 sm:p-3 rounded-2xl bg-emerald-600 text-white shadow-md shrink-0">
                            <CheckCircle2 size={24} className="sm:w-[26px] sm:h-[26px]" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black tracking-wider uppercase mb-1">
                              Operação Autorizada
                            </div>
                            <h4 className="text-sm sm:text-lg font-black tracking-tight text-emerald-900 dark:text-emerald-100 uppercase break-words">
                              LINHA APROVADA E LIBERADA PARA OPERAÇÃO
                            </h4>
                            <p className="text-xs text-emerald-800 dark:text-emerald-300 break-words">
                              Aprovada por <strong>{checklistAtivo.aprovacaoFinal?.nomeAprovador || checklistAtivo.liberacaoRecebimento?.aprovadoPor || checklistAtivo.responsavelLimpeza}</strong> em{' '}
                              {checklistAtivo.aprovacaoFinal?.dataHora ? new Date(checklistAtivo.aprovacaoFinal.dataHora).toLocaleString('pt-BR') : 'agora'}.
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>

            {/* 4. PAINEL CENTRALIZADO: CONFERÊNCIA E APROVAÇÃO FINAL — ETAPA 8 */}
            <div className="p-3.5 sm:p-6 rounded-2xl border-2 border-teal-400/80 dark:border-teal-700 bg-gradient-to-br from-teal-50/70 via-white to-slate-50 dark:from-teal-950/30 dark:via-slate-900 dark:to-slate-900 shadow-sm space-y-4 overflow-hidden min-w-0">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-teal-100 dark:border-teal-900/60">
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <div className="p-2.5 rounded-xl bg-teal-600 text-white shadow-xs shrink-0">
                    <ShieldCheck size={20} className="sm:w-[22px] sm:h-[22px]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className="text-sm sm:text-base font-black text-slate-900 dark:text-slate-100 uppercase tracking-tight leading-snug">
                      Conferência Técnica e Aprovação Final — {checklistAtivo.linha}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug">
                      Etapa final obrigatória para aprovação oficial da limpeza, liberação da linha e registro do tempo total.
                    </p>
                  </div>
                </div>

                {checklistAtivo.aprovacaoFinal && (
                  <div className="text-left sm:text-right shrink-0 max-w-full">
                    {checklistAtivo.aprovacaoFinal.decisao === 'APROVADO' ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-black bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 max-w-full break-words">
                        <CheckCircle2 size={14} className="shrink-0" />
                        <span>Aprovado por {checklistAtivo.aprovacaoFinal.nomeAprovador}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-black bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-300 max-w-full break-words">
                        <XCircle size={14} className="shrink-0" />
                        <span>Correção Solicitada por {checklistAtivo.aprovacaoFinal.nomeAprovador}</span>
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
                <div className="flex items-start sm:items-center gap-2 p-2.5 rounded-xl bg-teal-100/70 dark:bg-teal-950/60 border border-teal-300 dark:border-teal-800 text-xs">
                  <UserCheck size={16} className="text-teal-700 dark:text-teal-300 shrink-0 mt-0.5 sm:mt-0" />
                  <div className="text-slate-800 dark:text-slate-100 min-w-0 flex-1 break-words">
                    <span className="font-bold">Aprovador Autorizado Reconhecido:</span>{' '}
                    <span className="font-extrabold text-teal-800 dark:text-teal-200">{nomeUsuarioLogado}</span>{' '}
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">(@{usernameLogado || 'sistema'})</span>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300">
                  <ShieldCheck size={18} className="text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1 break-words">
                    <strong className="block font-bold">Conferência Final da Etapa 8</strong>
                    <span>
                      Usuários com a permissão &ldquo;Aprovador Etapa 8 — Limpeza&rdquo; podem emitir parecer técnico e solicitar correções. Conectado como <strong>{nomeUsuarioLogado}</strong>.
                    </span>
                  </div>
                </div>
              )}

              {/* Parecer mais recente */}
              {checklistAtivo.aprovacaoFinal?.parecer && (
                <div className="p-3.5 rounded-xl bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <strong className="text-slate-800 dark:text-slate-200 break-words">
                      Último Parecer Registrado por {checklistAtivo.aprovacaoFinal.nomeAprovador}:
                    </strong>
                    <span className="text-[10px] text-slate-400 shrink-0">
                      Ciclo {checklistAtivo.cicloAprovacao || 1}
                    </span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 whitespace-pre-wrap break-words">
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
                        <div className="flex flex-wrap items-center justify-between gap-1 font-semibold">
                          <span className={ap.decisao === 'APROVADO' ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}>
                            {ap.decisao === 'APROVADO' ? 'Aprovado' : 'Correção Solicitada'} • {ap.nomeAprovador}
                          </span>
                          <span className="text-slate-400 shrink-0">{new Date(ap.dataHora).toLocaleString('pt-BR')}</span>
                        </div>
                        {ap.parecer && <p className="text-slate-600 dark:text-slate-300 mt-0.5 break-words">{ap.parecer}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Formulário de Ação do Aprovador */}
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
                  <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      Parecer Técnico ou Observações (Opcional)
                    </label>
                    <span className="text-[10px] text-slate-400 font-semibold">Opcional</span>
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
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 w-full lg:flex-1 min-w-0">
                    <label htmlFor="select-etapa-reprovar" className="text-xs font-bold text-slate-600 dark:text-slate-400 shrink-0">
                      Se solicitar correção:
                    </label>
                    <select
                      id="select-etapa-reprovar"
                      disabled={!isAutorizadoFilipe}
                      value={etapaReprovarSelecionada}
                      onChange={e => setEtapaReprovarSelecionada(Number(e.target.value))}
                      className="w-full max-w-full min-w-0 sm:max-w-xs text-xs font-bold h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 outline-none disabled:opacity-50"
                    >
                      {etapasConfig.filter(et => et.tipo !== 'check_aprovacao').map(et => (
                        <option key={et.numero} value={et.numero}>{`Etapa ${et.numero} — ${et.titulo}`}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5 w-full lg:w-auto shrink-0">
                    <button
                      type="button"
                      disabled={!isAutorizadoFilipe}
                      onClick={handleSolicitarCorrecaoPorFilipe}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] py-2 px-4 sm:px-5 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/40 text-rose-700 dark:text-rose-300 text-xs sm:text-sm font-bold transition-all shadow-xs cursor-pointer active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 text-center"
                    >
                      <XCircle size={16} className="shrink-0" />
                      <span>Solicitar Correção</span>
                    </button>

                    <button
                      type="button"
                      disabled={!submissaoStatus.pode}
                      onClick={handleAprovarPorFilipe}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] py-2 px-4 sm:px-6 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-black shadow-md shadow-emerald-600/20 transition-all cursor-pointer active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 text-center leading-tight"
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
            <div className="p-3.5 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs space-y-3 overflow-hidden">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <History size={15} className="text-teal-600 shrink-0" />
                <span>Histórico Cronológico e Imutável de Auditoria ({checklistAtivo.historico.length})</span>
              </h4>

              <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                {checklistAtivo.historico.map(evt => (
                  <div
                    key={evt.id}
                    className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 text-xs flex flex-col sm:flex-row sm:items-start justify-between gap-1.5"
                  >
                    <div className="space-y-0.5 min-w-0 flex-1">
                      <div className="font-bold text-slate-800 dark:text-slate-200 break-words">
                        {evt.acao}
                      </div>
                      {evt.detalhes && (
                        <div className="text-[11px] text-slate-600 dark:text-slate-400 break-words">
                          {evt.detalhes}
                        </div>
                      )}
                      <div className="text-[10px] text-slate-400">
                        Por: <strong className="text-slate-600 dark:text-slate-300">{evt.usuario}</strong>
                      </div>
                    </div>

                    <span className="text-[10px] font-mono text-slate-400 self-start sm:self-auto shrink-0">
                      {new Date(evt.dataHora).toLocaleString('pt-BR')}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* 6. AÇÃO DE EXPORTAÇÃO FINAL: GERAR RELATÓRIO EM PDF */}
            <div className="p-4 sm:p-6 rounded-2xl border-2 border-teal-500/40 bg-gradient-to-r from-slate-900 via-slate-900 to-teal-950 text-white shadow-xl flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 overflow-hidden">
              <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                <div className="p-2.5 sm:p-3 rounded-xl bg-teal-500/20 text-teal-300 border border-teal-500/30 shrink-0">
                  <FileDown size={24} className="sm:w-[26px] sm:h-[26px]" />
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="text-sm sm:text-base font-black uppercase tracking-tight text-white">
                    Relatório Oficial em PDF
                  </h4>
                  <p className="text-xs text-slate-300 leading-snug">
                    Gere o documento oficial com todas as informações, situação das etapas cumpridas, parecer de aprovação e todas as fotos anexadas em alta qualidade.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleGerarPdf}
                disabled={isGerandoPdf}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 h-12 px-5 sm:px-6 rounded-xl bg-teal-500 hover:bg-teal-400 active:scale-95 text-slate-950 text-xs sm:text-sm font-black shadow-lg shadow-teal-500/25 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
              >
                {isGerandoPdf ? (
                  <>
                    <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin shrink-0" />
                    <span>Gerando Relatório...</span>
                  </>
                ) : (
                  <>
                    <FileDown size={18} className="shrink-0" />
                    <span>Gerar Relatório em PDF</span>
                  </>
                )}
              </button>
            </div>
          </>
        ) : (
          /* PAINEL OPERACIONAL DAS 3 LINHAS HOMOLOGADAS */
          <div className="space-y-5 sm:space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-black uppercase text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Layers size={18} className="text-teal-600 shrink-0" />
                  <span>Linhas de Operação do Armazém</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 leading-snug">
                  Acompanhe a situação operacional individual de cada uma das três linhas e inicie a limpeza quando necessário.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setNovoLinha(LINHAS_ARMAZEM_PRESET[0]);
                  setIsNovoModalOpen(true);
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow-md shadow-teal-600/20 cursor-pointer transition-all active:scale-95 shrink-0"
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
                        descricao: 'Moega de recebimento e fluxo inicial de grãos.'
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
                    className={`p-4 sm:p-5 rounded-2xl border transition-all duration-300 flex flex-col justify-between ${chkAtivoLinha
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
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[10px] uppercase font-bold text-slate-400 shrink-0">Situação Atual</span>
                            {renderStatusBadge(chkAtivoLinha.status, chkAtivoLinha.linhaAptaParaRecebimento)}
                          </div>

                          <div className="text-xs space-y-1">
                            <div className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-300">
                              <span className="shrink-0">Lote:</span>
                              <strong className="font-mono text-teal-700 dark:text-teal-300 truncate min-w-0 text-right">
                                {chkAtivoLinha.lote || '—'}
                              </strong>
                            </div>
                            <div className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-300">
                              <span className="shrink-0">Iniciado por:</span>
                              <strong className="truncate min-w-0 text-right" title={chkAtivoLinha.criadoPor || chkAtivoLinha.responsavelLimpeza}>
                                {chkAtivoLinha.criadoPor || chkAtivoLinha.responsavelLimpeza}
                              </strong>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-1 text-slate-500 text-[11px]">
                              <span>Data e Início:</span>
                              <span className="font-mono">{chkAtivoLinha.dataExecucao.split('-').reverse().join('/')} ({chkAtivoLinha.horarioInicio})</span>
                            </div>
                          </div>

                          {/* Progresso */}
                          <div className="space-y-1 pt-1">
                            <div className="flex justify-between text-[11px] font-bold text-slate-600 dark:text-slate-400">
                              <span>Progresso:</span>
                              <span className="font-mono">{prog?.concluidas}/{prog?.total || 8} etapas</span>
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
                            <CheckCircle2 size={16} className="shrink-0" />
                            <span>Linha Liberada e Operacional</span>
                          </div>
                          <p className="text-[11px] text-emerald-700 dark:text-emerald-400 leading-snug">
                            Pronta para produção. Nenhum ciclo de limpeza pendente no momento.
                          </p>
                          {ultFinalizadoLinha && (
                            <div className="pt-1.5 text-[10px] text-slate-500 dark:text-slate-400 border-t border-emerald-200/60 dark:border-emerald-900/40 break-words">
                              <span>Última liberação: Lote <strong>{ultFinalizadoLinha.lote}</strong> em {ultFinalizadoLinha.dataExecucao.split('-').reverse().join('/')} ({ultFinalizadoLinha.horarioConclusao || '12:00'}) por {ultFinalizadoLinha.aprovacaoFinal?.nomeAprovador || 'Aprovador'}.</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Botão de Ação do Card */}
                    <div className="pt-4 mt-auto">
                      {chkAtivoLinha ? (
                        <div className="flex items-center gap-2 min-w-0">
                          <button
                            type="button"
                            onClick={() => setSelectedChecklistId(chkAtivoLinha.id)}
                            className="flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 min-h-[44px] py-2 px-3 sm:px-4 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow-md shadow-teal-600/20 transition-all cursor-pointer active:scale-95 text-center leading-tight"
                          >
                            <span className="truncate">
                              {chkAtivoLinha.status === 'AGUARDANDO_APROVACAO'
                                ? 'Aprovar Limpeza'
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
                              className="inline-flex items-center justify-center gap-1.5 w-11 h-11 sm:w-auto sm:px-3.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/40 text-rose-700 dark:text-rose-300 text-xs font-bold transition-all cursor-pointer shadow-2xs shrink-0 active:scale-95"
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
                          className="w-full inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl border border-teal-600/40 bg-teal-50 dark:bg-teal-950/30 text-teal-700 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/40 text-xs font-bold shadow-2xs transition-all cursor-pointer active:scale-95 text-center"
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
              <div className="p-3.5 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs space-y-3 overflow-hidden">
                <h4 className="text-xs font-black uppercase text-slate-700 dark:text-slate-300 flex items-center gap-2">
                  <Clock size={15} className="text-teal-600 shrink-0" />
                  <span>Checklists Ativos em Execução ({checklistsEmAndamento.length})</span>
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {checklistsEmAndamento.map(chk => {
                    const prog = ChecklistLimpezaService.calcularProgresso(chk);
                    return (
                      <div
                        key={chk.id}
                        onClick={() => setSelectedChecklistId(chk.id)}
                        className="p-3.5 sm:p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 hover:bg-teal-50/50 dark:hover:bg-slate-800 transition cursor-pointer flex flex-col justify-between gap-3 shadow-2xs min-w-0"
                      >
                        {/* Topo: Linha, Lote e Status */}
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 min-w-0">
                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100 uppercase">
                                {chk.linha}
                              </span>
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300 border border-teal-300/60 max-w-full truncate">
                                Lote: {chk.lote || '—'}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 break-words">
                              Por {chk.criadoPor || chk.responsavelLimpeza} • {chk.dataExecucao.split('-').reverse().join('/')} às {chk.horarioInicio}
                            </p>
                          </div>

                          <div className="self-start shrink-0 max-w-full">
                            {renderStatusBadge(chk.status, chk.linhaAptaParaRecebimento)}
                          </div>
                        </div>

                        {/* Progresso com barra de 100% de largura */}
                        <div className="space-y-1 pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
                          <div className="flex flex-wrap items-baseline justify-between gap-1 text-[11px] font-bold text-slate-600 dark:text-slate-400">
                            <span>Progresso das Etapas:</span>
                            <span className="font-mono text-teal-700 dark:text-teal-300 font-bold">
                              {prog.concluidas} de {prog.total} concluídas ({prog.porcentagem}%)
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                            <div className="h-full bg-teal-500 rounded-full" style={{ width: `${prog.porcentagem}%` }} />
                          </div>
                        </div>

                        {/* Botões de Ação */}
                        <div className="flex items-center gap-2 pt-1 min-w-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedChecklistId(chk.id);
                            }}
                            className="flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 h-11 px-3 sm:px-4 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow-xs active:scale-95 transition-all text-center"
                          >
                            <span className="truncate">
                              {chk.status === 'AGUARDANDO_APROVACAO'
                                ? 'Aprovar Limpeza'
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
                <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
                <span>Checklists Salvos e Finalizados ({checklistsFinalizados.length})</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 leading-snug">
                Consulte o histórico permanente de checklists aprovados das três linhas com relatórios e fotos arquivados.
              </p>
            </div>
          </div>

          {/* BARRA DE FILTROS DA ABA FINALIZADOS */}
          <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs flex flex-col md:flex-row items-stretch md:items-center gap-3">
            {/* Seletor de Linha */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 w-full md:w-auto">
              <label htmlFor="filtro-linha-finalizados" className="text-xs font-bold text-slate-500 shrink-0">
                Filtrar Linha:
              </label>
              <select
                id="filtro-linha-finalizados"
                value={filtroLinhaFinalizados}
                onChange={e => setFiltroLinhaFinalizados(e.target.value)}
                className="text-xs h-11 md:h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none w-full md:w-48"
              >
                <option value="TODAS">Todas as Linhas</option>
                <option value="Recebimento">Recebimento</option>
                <option value="Rebenefício">Rebenefício</option>
                <option value="Expedição">Expedição</option>
              </select>
            </div>

            {/* Campo de Busca por Texto */}
            <div className="relative flex-1 w-full">
              <Search size={15} className="absolute left-3 top-3.5 md:top-3 text-slate-400" />
              <input
                type="text"
                value={buscaFinalizados}
                onChange={e => setBuscaFinalizados(e.target.value)}
                placeholder="Buscar por lote, responsável, aprovador ou data..."
                className="w-full text-xs h-11 md:h-10 pl-9 pr-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:border-teal-500"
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
                <div className="p-8 sm:p-10 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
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
                {filtrados.map(chk => {
                  const temposItem = ChecklistLimpezaService.calcularTemposChecklist(chk);
                  const tempoTotalLabel =
                    temposItem.tempoTotalMs !== undefined
                      ? formatarDuracaoLimpeza(temposItem.tempoTotalMs, 'total')
                      : 'Não registrado';
                  return (
                    <div
                      key={chk.id}
                      className="p-3.5 sm:p-5 rounded-2xl border border-emerald-200/90 dark:border-emerald-900/60 bg-white dark:bg-slate-900 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-emerald-400 transition overflow-hidden min-w-0"
                    >
                      <div className="space-y-2 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-black uppercase px-2.5 py-0.5 rounded-md bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300 border border-teal-300 dark:border-teal-800">
                            {chk.linha}
                          </span>
                          <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100 break-all">
                            Lote: <strong className="text-teal-700 dark:text-teal-300">{chk.lote || '—'}</strong>
                          </span>
                          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300">
                            <CheckCircle2 size={12} className="shrink-0" />
                            <span>Aprovado e Linha Liberada</span>
                          </span>
                          {temposItem.tempoTotalMs !== undefined && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold font-mono px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                              <Clock size={11} className="shrink-0" />
                              <span>{tempoTotalLabel}</span>
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs text-slate-600 dark:text-slate-400 pt-1">
                          <div className="min-w-0">
                            <span className="block text-[10px] uppercase font-bold text-slate-400">Data</span>
                            <span className="font-semibold text-slate-800 dark:text-slate-200">{chk.dataExecucao.split('-').reverse().join('/')}</span>
                          </div>
                          <div className="min-w-0">
                            <span className="block text-[10px] uppercase font-bold text-slate-400">Início e Conclusão</span>
                            <span className="font-semibold text-slate-800 dark:text-slate-200 font-mono">{chk.horarioInicio} → {chk.horarioConclusao || '—'}</span>
                          </div>
                          <div className="col-span-2 sm:col-span-1 min-w-0">
                            <span className="block text-[10px] uppercase font-bold text-slate-400">Tempo Total</span>
                            <span className="font-bold font-mono text-teal-700 dark:text-teal-300 break-words">{tempoTotalLabel}</span>
                          </div>
                          <div className="min-w-0">
                            <span className="block text-[10px] uppercase font-bold text-slate-400">Criado Por</span>
                            <span className="font-semibold text-slate-800 dark:text-slate-200 truncate block" title={chk.criadoPor || chk.responsavelLimpeza}>
                              {chk.criadoPor || chk.responsavelLimpeza}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <span className="block text-[10px] uppercase font-bold text-slate-400">Aprovador Técnico</span>
                            <span className="font-semibold text-emerald-700 dark:text-emerald-400 truncate block" title={chk.aprovacaoFinal?.nomeAprovador || 'Aprovador'}>
                              {chk.aprovacaoFinal?.nomeAprovador || 'Aprovador'}
                            </span>
                          </div>
                        </div>

                        {chk.aprovacaoFinal?.parecer && (
                          <p className="text-xs text-slate-500 italic bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-lg border border-slate-100 dark:border-slate-800 break-words">
                            &ldquo;{chk.aprovacaoFinal.parecer}&rdquo;
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col sm:flex-row sm:flex-nowrap items-stretch sm:items-center gap-2 shrink-0 w-full md:w-auto">
                        <button
                          type="button"
                          onClick={() => setChecklistModalDetalhes(chk)}
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-bold shadow-xs transition-all cursor-pointer active:scale-95 sm:whitespace-nowrap"
                        >
                          <Eye size={16} className="shrink-0" />
                          <span>Visualizar Detalhes</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => gerarRelatorioLimpezaLinhaPDF(chk)}
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow-md shadow-teal-600/20 transition-all cursor-pointer active:scale-95 sm:whitespace-nowrap"
                        >
                          <FileDown size={16} className="shrink-0" />
                          <span>Relatório PDF</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      )}

      {/* MODAL: SELETOR DE CHECKLISTS E HISTÓRICO */}
      {isSeletorModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in">
          <div className="relative w-full max-w-xl max-h-[92vh] overflow-y-auto flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between gap-2 p-3.5 sm:p-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-black uppercase text-slate-900 dark:text-slate-100 flex items-center gap-2 min-w-0">
                <FileCheck size={18} className="text-teal-600 shrink-0" />
                <span className="truncate">Registros de Limpeza ({checklistsFiltrados.length})</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsSeletorModalOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer shrink-0"
                aria-label="Fechar registros"
              >
                <X size={20} />
              </button>
            </div>

            {/* Filtros no modal */}
            <div className="p-3 sm:p-3.5 bg-slate-50 dark:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800 space-y-2">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-3.5 text-slate-400" />
                <input
                  type="text"
                  value={buscaTexto}
                  onChange={e => setBuscaTexto(e.target.value)}
                  placeholder="Pesquisar por linha ou responsável..."
                  className="w-full text-xs pl-8 pr-3 h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none"
                />
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={filtroStatus}
                  onChange={e => setFiltroStatus(e.target.value)}
                  className="w-full text-xs h-11 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-none"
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
              <div className="mx-3 sm:mx-3.5 mt-3 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-900/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                <div className="flex items-center gap-2 text-amber-800 dark:text-amber-200">
                  <AlertTriangle size={16} className="text-amber-600 shrink-0" />
                  <span>
                    <strong>{testesDetectados.length}</strong> registro(s) de teste identificado(s).
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleLimparTestes}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 h-10 px-3.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold cursor-pointer transition shadow-xs text-xs whitespace-nowrap active:scale-95 shrink-0"
                  title="Excluir apenas registros de teste e manter dados reais intactos"
                >
                  Limpar Testes
                </button>
              </div>
            )}

            {/* Lista dos Checklists */}
            <div className="p-3 sm:p-3.5 space-y-2.5 overflow-y-auto flex-1">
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
                      className={`p-3 sm:p-3.5 rounded-xl border transition-all cursor-pointer text-left min-w-0 ${isSelected
                          ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-950/40 shadow-xs ring-1 ring-teal-500/30'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300'
                        }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center justify-between gap-2 min-w-0">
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
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleExcluirChecklist(chk.id, chk.linha);
                            }}
                            className="sm:hidden p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer shrink-0"
                            title="Excluir este checklist"
                            aria-label="Excluir este checklist"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto max-w-full">
                          {renderStatusBadge(chk.status, chk.linhaAptaParaRecebimento)}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleExcluirChecklist(chk.id, chk.linha);
                            }}
                            className="hidden sm:inline-flex p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                            title="Excluir este checklist"
                            aria-label="Excluir este checklist"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      <div className="mt-1.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] text-slate-500">
                        <span className="break-words">
                          Data: {chk.dataExecucao.split('-').reverse().join('/')} ({chk.horarioInicio}{chk.horarioConclusao ? ` → ${chk.horarioConclusao}` : ''}) • Lote: <strong className="font-mono text-teal-600 dark:text-teal-400">{chk.lote || '—'}</strong>
                          {chk.tempoTotalMs !== undefined && (
                            <> • <strong className="font-mono text-teal-700 dark:text-teal-300">{formatarDuracaoLimpeza(chk.tempoTotalMs, 'tabela')}</strong></>
                          )}
                        </span>
                        <span className="font-semibold text-slate-700 dark:text-slate-300 truncate">Por {chk.criadoPor || chk.responsavelLimpeza}</span>
                      </div>

                      <div className="mt-2 flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-teal-500 rounded-full"
                            style={{ width: `${prog.porcentagem}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-mono font-bold text-slate-400 shrink-0">
                          {prog.concluidas}/{prog.total} etapas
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-excluir-limpeza-titulo"
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-4 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-start gap-3">
              <div className="p-2.5 sm:p-3 rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400 shrink-0">
                <Trash2 size={22} className="sm:w-6 sm:h-6" />
              </div>
              <div className="space-y-1 min-w-0">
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
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 shrink-0">Linha:</span>
                <strong className="text-slate-800 dark:text-slate-100 font-bold truncate text-right">{checklistParaExcluir.linha}</strong>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 shrink-0">Lote:</span>
                <strong className="font-mono text-teal-700 dark:text-teal-300 font-bold truncate text-right">{checklistParaExcluir.lote || '—'}</strong>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 shrink-0">Responsável:</span>
                <span className="text-slate-700 dark:text-slate-300 font-medium truncate text-right">
                  {checklistParaExcluir.criadoPor || checklistParaExcluir.responsavelLimpeza}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 shrink-0">Data e Início:</span>
                <span className="font-mono text-slate-600 dark:text-slate-400 text-right">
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-excluir-foto-titulo"
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-4 sm:p-6 space-y-4 text-center max-h-[92vh] overflow-y-auto"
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
                className="w-full sm:w-auto flex-1 h-11 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black transition-all cursor-pointer active:scale-95 shadow-md shadow-rose-600/20 uppercase sm:whitespace-nowrap"
              >
                SIM, EXCLUIR FOTO
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: NOVO CHECKLIST DE LIMPEZA */}
      {isNovoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in">
          <div className="relative w-full max-w-md p-4 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-black uppercase text-slate-900 dark:text-slate-100 flex items-center gap-2 min-w-0">
                <Sparkles size={18} className="text-teal-600 shrink-0" />
                <span className="truncate">Iniciar Checklist de Limpeza</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsNovoModalOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer shrink-0"
                aria-label="Fechar modal"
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
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 flex flex-wrap items-center justify-between gap-1">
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
                  className={`w-full text-xs h-11 px-3 rounded-xl border bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none transition ${erroLote
                      ? 'border-rose-500 focus:border-rose-600 ring-1 ring-rose-500'
                      : 'border-slate-300 dark:border-slate-700 focus:border-teal-500'
                    }`}
                />
                {erroLote && (
                  <p className="text-[11px] text-rose-500 mt-1 font-semibold flex items-center gap-1">
                    <AlertTriangle size={12} className="shrink-0" />
                    <span>{erroLote}</span>
                  </p>
                )}
              </div>

              {/* IDENTIFICAÇÃO AUTOMÁTICA DO RESPONSÁVEL VIA SESSÃO */}
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 flex flex-wrap items-center justify-between gap-1">
                  <span>Responsável pela Limpeza</span>
                  <span className="text-[10px] text-teal-600 dark:text-teal-400 font-semibold flex items-center gap-1">
                    <UserCheck size={12} className="shrink-0" />
                    <span>Identificado via Login Ativo</span>
                  </span>
                </label>
                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-teal-100 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 shrink-0">
                    <User size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                        {nomeUsuarioLogado}
                      </span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300 border border-teal-300/50 shrink-0">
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="min-w-0">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Data de Execução *
                  </label>
                  <input
                    type="date"
                    required
                    value={novaData}
                    onChange={e => setNovaData(e.target.value)}
                    className="w-full min-w-0 text-xs h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:border-teal-500"
                  />
                </div>

                <div className="min-w-0">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Horário de Início *
                  </label>
                  <input
                    type="time"
                    required
                    value={novoHorario}
                    onChange={e => setNovoHorario(e.target.value)}
                    className="w-full min-w-0 text-xs h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:border-teal-500"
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
          className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/90 backdrop-blur-xs animate-in fade-in cursor-pointer"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="relative w-full max-w-2xl p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-3 cursor-default max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-start sm:items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="min-w-0 flex-1">
                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 break-words">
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
                className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer shrink-0"
                aria-label="Fechar foto"
              >
                <X size={20} />
              </button>
            </div>

            <div className="w-full max-h-[70vh] rounded-xl overflow-hidden bg-slate-950 flex items-center justify-center">
              <img
                src={fotoVisualizando.url}
                alt={fotoVisualizando.titulo}
                className="max-w-full max-h-[70vh] object-contain"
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
            'Etapa 1 — Verificação Inicial da Limpeza',
            'Etapa 2 — Limpeza Externa da Moega (Recebimento)',
            'Etapas 3 a 6 — Limpeza Interna, Elevador, Batedores e Ímãs',
            'Etapa 7 — Organização dos Materiais e Utensílios',
            'Etapa 8 — Aprovação Final e Liberação',
            'Relatório em PDF',
            'Geral do Checklist'
          ]}
          areaName="Limpeza da Linha"
        />
      )}

      {/* MODAL: DETALHES COMPLETOS DO CHECKLIST SALVO / FINALIZADO */}
      {checklistModalDetalhes && (() => {
        const temposDet = ChecklistLimpezaService.calcularTemposChecklist(checklistModalDetalhes);
        const etapasModal = getEtapasLimpezaConfigPorLinha(checklistModalDetalhes.linha);
        const tempoTotalDet =
          temposDet.tempoTotalMs !== undefined
            ? formatarDuracaoLimpeza(temposDet.tempoTotalMs, 'total')
            : 'Não registrado';
        return (
          <div
            onClick={() => setChecklistModalDetalhes(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/75 backdrop-blur-xs animate-in fade-in cursor-pointer"
          >
            <div
              onClick={e => e.stopPropagation()}
              className="relative w-full max-w-3xl max-h-[92vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden cursor-default"
            >
              {/* Header do Modal */}
              <div className="flex items-start sm:items-center justify-between gap-2 p-3.5 sm:p-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-850">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <span className="text-xs font-mono font-bold text-teal-600 dark:text-teal-400 break-all">
                      {checklistModalDetalhes.id}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300">
                      <CheckCircle2 size={12} className="shrink-0" />
                      <span>Finalizado e Aprovado</span>
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-lg font-black text-slate-900 dark:text-slate-100 break-words">
                    {checklistModalDetalhes.linha} • Lote: <strong className="font-mono text-teal-700 dark:text-teal-300">{checklistModalDetalhes.lote || '—'}</strong>
                  </h3>
                </div>

                <button
                  type="button"
                  onClick={() => setChecklistModalDetalhes(null)}
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                  aria-label="Fechar detalhes"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Corpo do Modal */}
              <div className="p-3.5 sm:p-6 overflow-y-auto space-y-4 text-xs">
                {/* Metadados */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3 p-3 sm:p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <div className="min-w-0">
                    <span className="block text-[10px] uppercase font-bold text-slate-400">Lote da Limpeza</span>
                    <strong className="font-mono text-teal-700 dark:text-teal-300 font-bold block truncate" title={checklistModalDetalhes.lote || '—'}>
                      {checklistModalDetalhes.lote || '—'}
                    </strong>
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[10px] uppercase font-bold text-slate-400">Data e Horários</span>
                    <strong className="text-slate-800 dark:text-slate-200 font-semibold font-mono block">
                      {checklistModalDetalhes.dataExecucao.split('-').reverse().join('/')} ({checklistModalDetalhes.horarioInicio} → {checklistModalDetalhes.horarioConclusao || '—'})
                    </strong>
                  </div>
                  <div className="col-span-2 sm:col-span-1 min-w-0">
                    <span className="block text-[10px] uppercase font-bold text-slate-400">Tempo Total</span>
                    <strong className="font-mono font-bold text-teal-700 dark:text-teal-300 break-words block">
                      {tempoTotalDet}
                    </strong>
                  </div>
                  <div className="col-span-2 sm:col-span-1 min-w-0">
                    <span className="block text-[10px] uppercase font-bold text-slate-400">Criado e Executado Por</span>
                    <strong className="text-slate-800 dark:text-slate-200 font-semibold truncate block" title={checklistModalDetalhes.criadoPor || checklistModalDetalhes.responsavelLimpeza}>
                      {checklistModalDetalhes.criadoPor || checklistModalDetalhes.responsavelLimpeza}
                    </strong>
                  </div>
                  <div className="col-span-2 min-w-0">
                    <span className="block text-[10px] uppercase font-bold text-slate-400">Aprovador Técnico</span>
                    <strong className="text-emerald-700 dark:text-emerald-400 font-semibold truncate block" title={checklistModalDetalhes.aprovacaoFinal?.nomeAprovador || 'Aprovador'}>
                      {checklistModalDetalhes.aprovacaoFinal?.nomeAprovador || 'Aprovador'}
                    </strong>
                  </div>
                </div>

                {/* Parecer do Aprovador */}
                {checklistModalDetalhes.aprovacaoFinal?.parecer && (
                  <div className="p-3 sm:p-3.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/40">
                    <span className="block text-[10px] uppercase font-extrabold text-emerald-800 dark:text-emerald-300 mb-1">
                      Parecer Técnico de Liberação
                    </span>
                    <p className="text-xs text-slate-700 dark:text-slate-300 italic break-words">
                      &ldquo;{checklistModalDetalhes.aprovacaoFinal.parecer}&rdquo;
                    </p>
                  </div>
                )}

                {/* Lista das Etapas com Tempo Individual */}
                <div className="space-y-2.5">
                  <h4 className="text-xs font-black uppercase text-slate-700 dark:text-slate-300">
                    Conferência das {etapasModal.length} Etapas e Tempos
                  </h4>
                  {etapasModal.map(et => {
                    const reg = getRegistroEtapa(checklistModalDetalhes.etapas, et.numero);
                    const fotos = getFotosEtapa(reg, checklistModalDetalhes.id, et.numero);
                    const tempoEt = temposDet.etapas.find(t => t.numero === et.numero);
                    return (
                      <div
                        key={`${checklistModalDetalhes.id}-det-etapa-${et.numero}`}
                        className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-850 space-y-2"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2">
                          <div className="flex items-start sm:items-center gap-2 min-w-0">
                            <span className="w-6 h-6 rounded-lg bg-emerald-500 text-white flex items-center justify-center font-bold text-xs shrink-0">
                              <CheckCircle2 size={14} />
                            </span>
                            <span className="font-bold text-slate-800 dark:text-slate-200 break-words leading-snug">
                              {`Etapa ${et.numero}: ${et.titulo}`}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 pl-8 sm:pl-0">
                            {tempoEt?.tempoGastoMs !== undefined && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                <Clock size={10} className="text-teal-600 shrink-0" />
                                <span>{formatarDuracaoLimpeza(tempoEt.tempoGastoMs, 'tabela')}</span>
                              </span>
                            )}
                            <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                              {reg?.concluida
                                ? (normalizarLinhaOperacao(checklistModalDetalhes.linha) === 'Recebimento' && et.numero === 5 && fotos.length === 0
                                    ? 'Concluída (Flag)'
                                    : 'Concluída')
                                : 'Pendente'}
                            </span>
                          </div>
                        </div>

                        {fotos.length > 0 && (
                          <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-slate-100 dark:border-slate-800">
                            {fotos.map(f => (
                              <div
                                key={f.id}
                                onClick={() => setFotoVisualizando({ url: f.url, titulo: `Etapa ${et.numero} — ${et.titulo}`, dataHora: f.enviadoEm })}
                                className="w-14 h-14 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 cursor-pointer hover:ring-2 hover:ring-teal-500 transition shrink-0"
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
              <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5 p-3.5 sm:p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-850">
                <button
                  type="button"
                  onClick={() => setChecklistModalDetalhes(null)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-700 shadow-xs transition-all cursor-pointer active:scale-95"
                >
                  Fechar
                </button>
                <button
                  type="button"
                  onClick={() => gerarRelatorioLimpezaLinhaPDF(checklistModalDetalhes)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow-md shadow-teal-600/20 transition-all cursor-pointer active:scale-95"
                >
                  <FileDown size={16} className="shrink-0" />
                  <span>Baixar Relatório em PDF</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL: CONFIRMAÇÃO DE APROVAÇÃO FINAL E LIBERAÇÃO DA LINHA (ETAPA 8) */}
      {modalConfirmarAprovacaoLinha && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-7 shadow-2xl border-2 border-emerald-500 space-y-5 text-center max-h-[92vh] overflow-y-auto">
            <div className="w-16 h-16 rounded-2xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto shadow-md">
              <ShieldCheck size={36} />
            </div>
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-xs font-black uppercase tracking-wider">
                Aprovação Final — Etapa 8
              </span>
              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100 leading-snug">
                Todas as etapas foram devidamente preenchidas e revisadas?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 break-words">
                Aprovação registrada para o usuário: <strong>{nomeUsuarioLogado}</strong>.
              </p>
            </div>
            <div className="flex flex-col-reverse sm:flex-row items-center gap-2.5 pt-2">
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
                className="w-full sm:flex-1 h-12 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-black shadow-lg shadow-emerald-600/30 transition cursor-pointer active:scale-95 sm:whitespace-nowrap"
              >
                SIM
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: ALERTA DE ETAPAS INCOMPLETAS COM OPÇÃO DE PROSSEGUIR */}
      {modalAlertaPendenciasEtapa7 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-7 shadow-2xl border-2 border-amber-500 space-y-5 max-h-[92vh] overflow-y-auto">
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
                  <span className="break-words min-w-0">{p}</span>
                </div>
              ))}
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setModalAlertaPendenciasEtapa7(false)}
                className="w-full sm:flex-1 min-h-[48px] py-2 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-bold hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer active:scale-95 text-center"
              >
                Voltar para revisar
              </button>
              <button
                type="button"
                onClick={() => executarAprovacaoFinalLinha(true)}
                className="w-full sm:flex-1 min-h-[48px] py-2 px-4 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs sm:text-sm font-black shadow-lg shadow-amber-600/30 transition cursor-pointer active:scale-95 sm:whitespace-nowrap text-center leading-tight"
              >
                Continuar com a aprovação
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: SUCESSO DA APROVAÇÃO FINAL DA ETAPA 8 */}
      {modalSucessoAprovacaoLinha && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-7 shadow-2xl border-2 border-emerald-500 space-y-5 text-center max-h-[92vh] overflow-y-auto">
            <div className="w-16 h-16 rounded-2xl bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-lg shadow-emerald-600/30">
              <CheckCircle2 size={38} />
            </div>
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-xs font-black uppercase tracking-wider">
                Etapa 8 Concluída
              </span>
              <h3 className="text-base sm:text-xl font-black uppercase text-emerald-600 dark:text-emerald-400 tracking-tight">
                CHECKLIST FINALIZADO E LINHA LIBERADA
              </h3>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed font-semibold">
                Aprovação final registrada com sucesso! O checklist foi arquivado em Salvos e Finalizados.
              </p>
              {ultimoChecklistFinalizado && (
                <p className="text-xs font-mono font-bold text-teal-700 dark:text-teal-300">
                  Tempo total: {formatarDuracaoLimpeza(ChecklistLimpezaService.calcularTemposChecklist(ultimoChecklistFinalizado).tempoTotalMs, 'total')}
                </p>
              )}
              <p className="text-[11px] text-slate-400 pt-1 break-words">
                Aprovado por: <strong>{nomeUsuarioLogado}</strong> às {new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-center gap-2.5">
              {ultimoChecklistFinalizado && (
                <button
                  type="button"
                  onClick={() => gerarRelatorioLimpezaLinhaPDF(ultimoChecklistFinalizado)}
                  className="w-full sm:flex-1 h-11 rounded-xl border border-teal-600 text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer active:scale-95"
                >
                  <FileDown size={16} className="shrink-0" />
                  <span>Gerar PDF</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setModalSucessoAprovacaoLinha(false)}
                className="w-full sm:flex-1 h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-black transition cursor-pointer active:scale-95 shadow-md shadow-emerald-600/20"
              >
                Concluir
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
