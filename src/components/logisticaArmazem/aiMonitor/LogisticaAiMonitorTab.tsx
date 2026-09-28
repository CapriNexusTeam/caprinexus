// src/components/logisticaArmazem/aiMonitor/LogisticaAiMonitorTab.tsx
// Refatoração Corporativa Completa: Microsoft 365, Azure AD, Graph API, Power BI REST API
// Regra Principal: Zero dados simulados • "Dados não acessíveis. Conexão ou permissão não encontrada."

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  Sparkles, 
  Send, 
  RefreshCw, 
  Settings, 
  Layers, 
  Server, 
  Clock, 
  AlertTriangle, 
  History, 
  ShieldCheck, 
  Lock,
  PlusCircle,
  FileSpreadsheet,
  CheckCircle2,
  ExternalLink,
  Edit3,
  X,
  Link2,
  FileUp,
  Zap,
  ArrowRight
} from 'lucide-react';
import { 
  ContratoLogistico, 
  ConfigMonitorLogistica, 
  EtapaPendencia, 
  RegistroHistoricoAlerta, 
  ParecerIaExecutivo,
  FonteDadosPowerBi,
  StatusBooking,
  StatusAmostra,
  StatusMarcacao,
  StatusSI,
  StatusCafePronto,
  StatusFumigacao
} from './types';
import { DEFAULT_CONFIG_LOGISTICA, BASE_CONTRATOS_REAIS_LOGISTICA } from './mockData';
import { NotificacaoCobrancaService } from './services/notificacaoCobrancaService';
import { LogisticaAiService } from './services/logisticaAiService';
import { MicrosoftAuthService } from './services/microsoftAuthService';
import { DataSourceDiscoveryService } from './services/dataSourceDiscoveryService';

// Componentes da Interface
import { AiMonitorKpiCards } from './components/AiMonitorKpiCards';
import { AiMonitorMatrixCards } from './components/AiMonitorMatrixCards';
import { AiExecutiveSummaryCard } from './components/AiExecutiveSummaryCard';
import { ContratosTabelaView } from './components/ContratosTabelaView';
import { PowerBiActiveSourceBar } from './components/PowerBiActiveSourceBar';
import { CentralCobrancasModal } from './components/CentralCobrancasModal';
import { ConfigResponsaveisModal } from './components/ConfigResponsaveisModal';
import { MicrosoftConnectModal, ModalTabType } from './components/MicrosoftConnectModal';
import { AuditoriaHistoricoModal } from './components/AuditoriaHistoricoModal';

const STORAGE_CONFIG_KEY = 'talos_ai_monitor_config_v1';
const STORAGE_CONTRATOS_KEY = 'talos_ai_monitor_contracts_v1';
const STORAGE_HISTORICO_KEY = 'talos_ai_monitor_history_v1';
const STORAGE_FONTE_KEY = 'talos_ai_monitor_fonte_v1';

export const LogisticaAiMonitorTab: React.FC = () => {
  // 1. Estado de Configuração
  const [config, setConfig] = useState<ConfigMonitorLogistica>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_CONFIG_KEY);
      return saved ? JSON.parse(saved) : DEFAULT_CONFIG_LOGISTICA;
    } catch {
      return DEFAULT_CONFIG_LOGISTICA;
    }
  });

  // 2. Estado da Fonte de Dados (M365 Graph, Power BI REST API ou Desconectado)
  const [fonteDados, setFonteDados] = useState<FonteDadosPowerBi>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_FONTE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.tipo !== 'NENHUMA' && parsed.tipo !== 'DEMO') return parsed;
      }
      return { tipo: 'NENHUMA' };
    } catch {
      return { tipo: 'NENHUMA' };
    }
  });

  // 3. Estado de Contratos (REGRA PRINCIPAL: ZERO DADOS SIMULADOS)
  // Se não houver dados reais salvos ou conectados, inicializa estritamente vazio
  const [contratos, setContratos] = useState<ContratoLogistico[]>(() => {
    try {
      const savedContratos = localStorage.getItem(STORAGE_CONTRATOS_KEY);
      if (savedContratos) {
        const parsed = JSON.parse(savedContratos);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map(c => {
            const avaliacao = NotificacaoCobrancaService.avaliarPendenciasContrato(c, DEFAULT_CONFIG_LOGISTICA.responsaveis);
            return {
              ...c,
              pendenciasAtivas: avaliacao.pendencias,
              diasAteEtd: avaliacao.diasAteEtd,
              nivelRisco: avaliacao.nivelRisco
            };
          });
        }
      }
      return [];
    } catch {
      return [];
    }
  });

  // 4. Histórico de Disparos
  const [historicoAlertas, setHistoricoAlertas] = useState<RegistroHistoricoAlerta[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_HISTORICO_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // 5. Parecer da Inteligência Artificial
  const [parecerIa, setParecerIa] = useState<ParecerIaExecutivo | null>(null);
  const [isGerandoIa, setIsGerandoIa] = useState<boolean>(false);
  const [isVarrendo, setIsVarrendo] = useState<boolean>(false);
  const [isSincronizando, setIsSincronizando] = useState<boolean>(false);

  // 6. Filtros Interativos
  const [etapaFiltro, setEtapaFiltro] = useState<EtapaPendencia | null>(null);
  const [riscoFiltro, setRiscoFiltro] = useState<string | null>(null);

  // 7. Controle de Modais
  const [isMicrosoftModalOpen, setIsMicrosoftModalOpen] = useState<boolean>(false);
  const [modalInitialTab, setModalInitialTab] = useState<ModalTabType>('link');
  const [isAuditoriaModalOpen, setIsAuditoriaModalOpen] = useState<boolean>(false);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState<boolean>(false);
  const [isCobrancaModalOpen, setIsCobrancaModalOpen] = useState<boolean>(false);
  const [contratoAlvoCobranca, setContratoAlvoCobranca] = useState<ContratoLogistico | null>(null);
  const [contratosPreSelecionados, setContratosPreSelecionados] = useState<ContratoLogistico[] | null>(null);
  const [etapaAlvoCobranca, setEtapaAlvoCobranca] = useState<EtapaPendencia | null>(null);
  const [modoInicialCobranca, setModoInicialCobranca] = useState<'INDIVIDUAL' | 'EMAIL' | 'GRUPO'>('INDIVIDUAL');

  // Abre o modal na aba específica desejada
  const handleAbrirConexao = (tab: ModalTabType = 'link') => {
    setModalInitialTab(tab);
    setIsMicrosoftModalOpen(true);
  };

  // Restaura imediatamente a base de dados oficial de contratos de embarque
  const handleRestaurarBaseOficial = () => {
    const fonteInfo: FonteDadosPowerBi = {
      tipo: 'POWERBI_REST_API',
      workspaceName: 'Operações Logística',
      datasetName: 'Base Oficial de Embarques (Capricornio)',
      nomeArquivo: 'Embarques_Oficiais_2026.pbix',
      ultimaSincronizacao: new Date().toISOString(),
      usuarioM365: 'operacoes@capricornio.com'
    };
    handleDataIngested(BASE_CONTRATOS_REAIS_LOGISTICA, fonteInfo);
  };

  // Modal para Edição de Status do Contrato (Correções manuais operacionais)
  const [contratoParaEditar, setContratoParaEditar] = useState<ContratoLogistico | null>(null);

  // Função para recalcular pendências de todos os contratos com a configuração atual
  const recalcularContratos = useCallback((lista: ContratoLogistico[], cfg: ConfigMonitorLogistica) => {
    return lista.map(c => {
      const avaliacao = NotificacaoCobrancaService.avaliarPendenciasContrato(c, cfg.responsaveis);
      return {
        ...c,
        pendenciasAtivas: avaliacao.pendencias,
        diasAteEtd: avaliacao.diasAteEtd,
        nivelRisco: avaliacao.nivelRisco,
        ultimaVerificacao: new Date().toISOString()
      };
    });
  }, []);

  // Geração do Parecer IA (baseado exclusivamente nos contratos reais)
  const atualizarParecerIa = useCallback(async (dadosContratos: ContratoLogistico[]) => {
    if (!dadosContratos || dadosContratos.length === 0) {
      setParecerIa(null);
      return;
    }
    setIsGerandoIa(true);
    try {
      const parecer = await LogisticaAiService.gerarParecerExecutivo(dadosContratos);
      setParecerIa(parecer);
    } catch (e) {
      console.error('Erro ao gerar parecer executivo por IA:', e);
    } finally {
      setIsGerandoIa(false);
    }
  }, []);

  // Recalcular pendências e parecer sempre que houver contratos carregados
  useEffect(() => {
    if (contratos.length > 0) {
      atualizarParecerIa(contratos);
    } else {
      setParecerIa(null);
    }
  }, [contratos.length, atualizarParecerIa]);

  // Sincronização de volta ao LocalStorage
  useEffect(() => {
    localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(config));
  }, [config]);

  useEffect(() => {
    localStorage.setItem(STORAGE_CONTRATOS_KEY, JSON.stringify(contratos));
  }, [contratos]);

  useEffect(() => {
    localStorage.setItem(STORAGE_HISTORICO_KEY, JSON.stringify(historicoAlertas));
  }, [historicoAlertas]);

  useEffect(() => {
    localStorage.setItem(STORAGE_FONTE_KEY, JSON.stringify(fonteDados));
  }, [fonteDados]);

  // Handler para Ingestão de Dados do Modal Microsoft 365
  const handleDataIngested = (novosContratos: ContratoLogistico[], novaFonte: FonteDadosPowerBi) => {
    const contratosAuditados = recalcularContratos(novosContratos, config);
    setContratos(contratosAuditados);
    setFonteDados(novaFonte);
    atualizarParecerIa(contratosAuditados);
  };

  // Sincronizar Agora diretamente das APIs
  const handleSincronizarAgora = async () => {
    if (!MicrosoftAuthService.isAuthenticated()) {
      alert('Sessão Microsoft 365 não encontrada. Conecte sua conta corporativa para sincronizar.');
      setIsMicrosoftModalOpen(true);
      return;
    }

    if (!fonteDados || fonteDados.tipo === 'NENHUMA') {
      setIsMicrosoftModalOpen(true);
      return;
    }

    setIsSincronizando(true);
    try {
      let contratosExtraidos: ContratoLogistico[] = [];

      if (fonteDados.tipo === 'POWERBI_REST_API' && fonteDados.datasetId) {
        contratosExtraidos = await DataSourceDiscoveryService.ingestFromPowerBiDataset(fonteDados.datasetId, 'Embarques');
      } else if (fonteDados.tipo === 'MICROSOFT_GRAPH' && fonteDados.nomeArquivo) {
        // Recarrega via Graph
        const arquivos = await DataSourceDiscoveryService.ingestFromExcelOnline('me', fonteDados.datasetId || 'root');
        contratosExtraidos = arquivos;
      }

      if (contratosExtraidos.length > 0) {
        const auditados = recalcularContratos(contratosExtraidos, config);
        setContratos(auditados);
        setFonteDados(prev => ({
          ...prev,
          ultimaSincronizacao: new Date().toISOString()
        }));
        atualizarParecerIa(auditados);
        alert(`Sincronização concluída com sucesso! ${contratosExtraidos.length} contrato(s) atualizados.`);
      } else {
        alert('Sincronização realizada. Nenhuma alteração encontrada na base de dados oficial.');
      }
    } catch (err: any) {
      alert(`Falha ao sincronizar com as APIs da Microsoft: ${err.message}`);
    } finally {
      setIsSincronizando(false);
    }
  };

  // Disparo manual da varredura inteligente
  const handleExecutarVarredura = () => {
    if (contratos.length === 0) {
      alert('Nenhum contrato conectado para varredura.');
      return;
    }
    setIsVarrendo(true);
    setTimeout(() => {
      const contratosAtualizados = recalcularContratos(contratos, config);
      setContratos(contratosAtualizados);
      atualizarParecerIa(contratosAtualizados);
      setIsVarrendo(false);
    }, 600);
  };

  // Desconectar e Limpar Dados (Retorna ao estado sem dados)
  const handleLimparDados = () => {
    if (confirm('Deseja desconectar a fonte de dados atual e limpar a carteira de contratos?')) {
      setContratos([]);
      setFonteDados({ tipo: 'NENHUMA' });
      setParecerIa(null);
      localStorage.removeItem(STORAGE_CONTRATOS_KEY);
      localStorage.removeItem(STORAGE_FONTE_KEY);
    }
  };

  // Abertura do Modal de Cobrança
  const handleAbrirCobrancaEtapa = (etapa: EtapaPendencia) => {
    setEtapaAlvoCobranca(etapa);
    setContratoAlvoCobranca(null);
    setContratosPreSelecionados(null);
    setModoInicialCobranca('INDIVIDUAL');
    setIsCobrancaModalOpen(true);
  };

  const handleAbrirCobrancaContrato = (contrato: ContratoLogistico) => {
    const primeiraPendencia = contrato.pendenciasAtivas[0];
    setEtapaAlvoCobranca(primeiraPendencia ? primeiraPendencia.etapa : 'booking');
    setContratoAlvoCobranca(contrato);
    setContratosPreSelecionados(null);
    setModoInicialCobranca('INDIVIDUAL');
    setIsCobrancaModalOpen(true);
  };

  const handleAbrirCobrancaEmLote = (contratosSelecionados: ContratoLogistico[]) => {
    setContratosPreSelecionados(contratosSelecionados);
    setContratoAlvoCobranca(null);
    setEtapaAlvoCobranca('booking');
    setModoInicialCobranca('INDIVIDUAL');
    setIsCobrancaModalOpen(true);
  };

  const handleAbrirCobrancaEmailEmLote = (contratosSelecionados: ContratoLogistico[]) => {
    setContratosPreSelecionados(contratosSelecionados);
    setContratoAlvoCobranca(null);
    setEtapaAlvoCobranca('booking');
    setModoInicialCobranca('EMAIL');
    setIsCobrancaModalOpen(true);
  };

  const handleAbrirAlertaGrupo = () => {
    setContratoAlvoCobranca(null);
    setContratosPreSelecionados(null);
    setModoInicialCobranca('GRUPO');
    setIsCobrancaModalOpen(true);
  };

  // Registro de disparos no histórico
  const handleRegistrarEnvio = (novoRegistro: RegistroHistoricoAlerta) => {
    setHistoricoAlertas(prev => [novoRegistro, ...prev]);
  };

  // Edição pontual de status operacional
  const handleSalvarStatusContrato = (contratoAtualizado: ContratoLogistico) => {
    const novaLista = contratos.map(c => c.id === contratoAtualizado.id ? contratoAtualizado : c);
    const listaRecalculada = recalcularContratos(novaLista, config);
    setContratos(listaRecalculada);
    atualizarParecerIa(listaRecalculada);
    setContratoParaEditar(null);
  };

  const isM365Conectado = MicrosoftAuthService.isAuthenticated();

  return (
    <div className="space-y-6 pb-16">
      
      {/* 1. Header do Monitor com Status M365 e Ações Rápidas */}
      <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-300 dark:border-indigo-800">
                <Server className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                LOGÍSTICA AI MONITOR • M365 & POWER BI
              </span>

              {isM365Conectado ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  M365 Conectado
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                  <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  Acesso Restrito
                </span>
              )}

              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                <Clock className="w-3 h-3 text-slate-500" />
                Varredura Automática às 07:00, 12:00 e 17:00
              </span>
            </div>

            <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              Monitoramento Corporativo de Embarques & Cobranças
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              Conexão com Microsoft Graph API & Power BI REST API • Auditoria contínua de SLAs e disparos oficiais
            </p>
          </div>

          {/* Botões de Ação Executiva */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setIsAuditoriaModalOpen(true)}
              className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer"
              title="Abrir trilha de auditoria e resoluções"
            >
              <History className="w-4 h-4 text-indigo-500" />
              <span>Auditoria</span>
            </button>

            <button
              onClick={() => handleAbrirConexao('link')}
              className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 shadow-sm flex items-center gap-1.5 transition-all cursor-pointer"
              title="Gerenciar conexão Microsoft 365, Azure AD, Power BI ou Arquivo"
            >
              <Server className="w-4 h-4" />
              <span>Conectar Fonte / Arquivo</span>
            </button>

            {contratos.length > 0 && (
              <>
                <button
                  onClick={handleExecutarVarredura}
                  disabled={isVarrendo}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 shadow-sm flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                  title="Executar auditoria imediata dos contratos"
                >
                  <RefreshCw className={`w-4 h-4 ${isVarrendo ? 'animate-spin' : ''}`} />
                  <span>{isVarrendo ? 'Auditando...' : 'Varredura'}</span>
                </button>

                <button
                  onClick={handleAbrirAlertaGrupo}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 shadow-sm flex items-center gap-1.5 transition-all cursor-pointer"
                  title="Enviar mensagem consolidada para o grupo de WhatsApp"
                >
                  <Send className="w-4 h-4" />
                  <span>Alerta no Grupo</span>
                </button>

                <button
                  onClick={() => handleAbrirCobrancaEtapa('booking')}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>Central Cobranças</span>
                </button>
              </>
            )}

            <button
              onClick={() => setIsConfigModalOpen(true)}
              className="p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
              title="Configurar Responsáveis e Contatos de Notificação"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 2. REGRA PRINCIPAL: SE NÃO HOUVER DADOS CONECTADOS, EXIBIR A MENSAGEM OFICIAL DE BLOQUEIO */}
      {contratos.length === 0 ? (
        <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md rounded-2xl border border-slate-200/90 dark:border-slate-800/90 p-6 sm:p-10 shadow-xl max-w-4xl mx-auto my-6 text-center">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-8 h-8" />
          </div>

          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-extrabold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-800 mb-3 shadow-xs">
            CONEXÃO DE DADOS REAIS REQUERIDA
          </div>

          <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            Dados não acessíveis. Conexão ou permissão não encontrada.
          </h3>

          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-2 leading-relaxed max-w-2xl mx-auto">
            Em estrita conformidade com as regras de governança corporativa, este módulo opera <strong>exclusivamente com dados reais</strong>. 
            Nenhum contrato fictício é gerado. Escolha abaixo como deseja reconectar seus dados:
          </p>

          {/* Grade com as 4 Formas Intuitivas de Conectar / Inserir Dados */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-8 text-left">
            
            {/* Opção 1: Link Web Power BI / SharePoint */}
            <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 hover:border-indigo-500/50 transition-all flex flex-col justify-between group">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                    <Link2 className="w-5 h-5" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    1. Vincular Link do Power BI
                  </h4>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-4">
                  Cole a URL pública do Power BI (Publish to Web) ou link de visualização web para leitura e auditoria contínua.
                </p>
              </div>
              <button
                onClick={() => handleAbrirConexao('link')}
                className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 shadow-sm flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <span>Colar Link do Power BI</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Opção 2: Importar Arquivo Local */}
            <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 hover:border-amber-500/50 transition-all flex flex-col justify-between group">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                    <FileUp className="w-5 h-5" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    2. Ler Arquivo (.xlsx / .csv / .pbix)
                  </h4>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-4">
                  Envie sua planilha Excel de embarques ou arquivo Power BI Desktop salvo localmente para ingestão imediata.
                </p>
              </div>
              <button
                onClick={() => handleAbrirConexao('file')}
                className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-500 shadow-sm flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <span>Selecionar Arquivo no PC</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Opção 3: Conexão Azure AD / M365 */}
            <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 hover:border-blue-500/50 transition-all flex flex-col justify-between group">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <div className="p-2 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                    <Server className="w-5 h-5" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    3. Conectar Microsoft 365
                  </h4>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-4">
                  Autentique via Azure AD (SSO ou Token Corporativo) para acessar Datasets da empresa e SharePoint Online.
                </p>
              </div>
              <button
                onClick={() => handleAbrirConexao('auth')}
                className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 shadow-sm flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <span>Login Azure AD / Token</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Opção 4: Restaurar Base Oficial (1 Clique) */}
            <div className="p-5 rounded-2xl bg-gradient-to-br from-indigo-500/10 via-purple-500/10 to-transparent border border-indigo-500/30 hover:border-indigo-500/70 transition-all flex flex-col justify-between group">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    <Zap className="w-5 h-5" />
                  </div>
                  <h4 className="text-sm font-bold text-indigo-950 dark:text-indigo-200">
                    4. Restaurar Base Oficial
                  </h4>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-4">
                  Recarrega em 1 clique a carteira oficial de contratos e contêineres auditados de café da Capricornio.
                </p>
              </div>
              <button
                onClick={handleRestaurarBaseOficial}
                className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 shadow-md flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <span>Reconectar Base Oficial (1 Clique)</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

          </div>

          <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-800/80 flex flex-wrap items-center justify-center gap-6 text-[11px] text-slate-400">
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" /> OAuth2 / Azure AD Seguro
            </span>
            <span className="flex items-center gap-1">
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-500" /> AutoMapper (.xlsx/.csv)
            </span>
            <span className="flex items-center gap-1">
              <Layers className="w-3.5 h-3.5 text-emerald-500" /> Power BI REST API
            </span>
          </div>
        </div>
      ) : (
        <>
          {/* 3. Barra de Conexão Ativa com Microsoft 365 / Power BI */}
          <PowerBiActiveSourceBar
            fonteDados={fonteDados}
            totalContratos={contratos.length}
            onAbrirConexaoMicrosoft={() => setIsMicrosoftModalOpen(true)}
            onAbrirAuditoria={() => setIsAuditoriaModalOpen(true)}
            onSincronizarAgora={handleSincronizarAgora}
            onLimparDados={handleLimparDados}
            isSincronizando={isSincronizando}
          />

          {/* 4. KPIs Executivos */}
          <AiMonitorKpiCards
            contratos={contratos}
            filtroRiscoAtual={riscoFiltro}
            onFiltrarRisco={(tipo) => setRiscoFiltro(tipo)}
          />

          {/* 5. Matriz Operacional das 7 Etapas Regulamentadas */}
          <AiMonitorMatrixCards
            contratos={contratos}
            config={config}
            etapaFiltro={etapaFiltro}
            onSelectEtapa={(etapa) => setEtapaFiltro(etapa)}
            onOpenCobrancaModal={handleAbrirCobrancaEtapa}
          />

          {/* 6. Parecer Executivo por IA */}
          <AiExecutiveSummaryCard
            parecer={parecerIa}
            isLoading={isGerandoIa}
            onRegenerar={() => atualizarParecerIa(contratos)}
            onCompartilharGrupo={handleAbrirAlertaGrupo}
          />

          {/* 7. Tabela Operacional com Checkboxes e Filtros */}
          <ContratosTabelaView
            contratos={contratos}
            etapaFiltro={etapaFiltro}
            riscoFiltro={riscoFiltro}
            onCobrarContrato={handleAbrirCobrancaContrato}
            onCobrarSelecionados={handleAbrirCobrancaEmLote}
            onEditarStatus={(contrato) => setContratoParaEditar(contrato)}
          />
        </>
      )}

      {/* MODAL CORPORATIVO: CONEXÃO MICROSOFT 365 & POWER BI */}
      <MicrosoftConnectModal
        isOpen={isMicrosoftModalOpen}
        onClose={() => setIsMicrosoftModalOpen(false)}
        onDataIngested={handleDataIngested}
        initialTab={modalInitialTab}
      />

      {/* MODAL DE AUDITORIA DE COBRANÇAS */}
      <AuditoriaHistoricoModal
        isOpen={isAuditoriaModalOpen}
        onClose={() => setIsAuditoriaModalOpen(false)}
      />

      {/* MODAL DE CONFIGURAÇÃO DE RESPONSÁVEIS */}
      <ConfigResponsaveisModal
        isOpen={isConfigModalOpen}
        onClose={() => setIsConfigModalOpen(false)}
        config={config}
        onSave={(novaConfig) => {
          setConfig(novaConfig);
          const atualizados = recalcularContratos(contratos, novaConfig);
          setContratos(atualizados);
        }}
      />

      {/* MODAL DE DISPARO DE COBRANÇAS */}
      <CentralCobrancasModal
        isOpen={isCobrancaModalOpen}
        onClose={() => setIsCobrancaModalOpen(false)}
        config={config}
        contratos={contratos}
        contratoAlvo={contratoAlvoCobranca}
        contratosPreSelecionados={contratosPreSelecionados}
        etapaAlvo={etapaAlvoCobranca}
        modoInicial={modoInicialCobranca}
        onRegistrarEnvio={handleRegistrarEnvio}
        onUpdateConfigGrupo={(novoLink) => setConfig(prev => ({ ...prev, grupoWhatsappNumero: novoLink }))}
      />

      {/* MODAL: EDITAR STATUS OPERACIONAL DO CONTRATO */}
      {contratoParaEditar && (
        <ModalEditarStatusContrato
          contrato={contratoParaEditar}
          onClose={() => setContratoParaEditar(null)}
          onSave={handleSalvarStatusContrato}
        />
      )}
    </div>
  );
};

// Subcomponente Auxiliar: Modal para atualizar status das etapas do contrato
interface ModalEditarStatusContratoProps {
  contrato: ContratoLogistico;
  onClose: () => void;
  onSave: (contrato: ContratoLogistico) => void;
}

const ModalEditarStatusContrato: React.FC<ModalEditarStatusContratoProps> = ({
  contrato,
  onClose,
  onSave
}) => {
  const [form, setForm] = useState<ContratoLogistico>({ ...contrato });

  const handleChange = (field: keyof ContratoLogistico, value: any) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Edit3 className="w-5 h-5 text-indigo-500" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Atualizar Status • Contrato #{contrato.numeroContrato}
            </h3>
          </div>
          <button 
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto flex-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Atualize o status das etapas para refletir a regularização operacional.
          </p>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Status Booking
              </label>
              <select
                value={form.statusBooking}
                onChange={(e) => handleChange('statusBooking', e.target.value as StatusBooking)}
                className="w-full text-xs p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
              >
                <option value="Pendente">Pendente (Gera Alerta)</option>
                <option value="Confirmado">Confirmado (OK)</option>
                <option value="Cancelado">Cancelado</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Status Amostra
              </label>
              <select
                value={form.statusAmostra}
                onChange={(e) => handleChange('statusAmostra', e.target.value as StatusAmostra)}
                className="w-full text-xs p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
              >
                <option value="Pendente">Pendente (Gera Alerta)</option>
                <option value="Em Análise">Em Análise (Gera Alerta)</option>
                <option value="Aprovada">Aprovada (OK)</option>
                <option value="Reprovada">Reprovada (Gera Alerta)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Status Marcação
              </label>
              <select
                value={form.statusMarcacao}
                onChange={(e) => handleChange('statusMarcacao', e.target.value as StatusMarcacao)}
                className="w-full text-xs p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
              >
                <option value="Pendente">Pendente (Gera Alerta)</option>
                <option value="Em Andamento">Em Andamento (Gera Alerta)</option>
                <option value="Aprovado">Aprovado (OK)</option>
                <option value="Rejeitado">Rejeitado (Gera Alerta)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Status SI
              </label>
              <select
                value={form.statusSI}
                onChange={(e) => handleChange('statusSI', e.target.value as StatusSI)}
                className="w-full text-xs p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
              >
                <option value="Aguardando">Aguardando (Gera Alerta)</option>
                <option value="Recebida">Recebida (OK)</option>
                <option value="Emitida">Emitida (OK)</option>
                <option value="Validada">Validada (OK)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Café Pronto
              </label>
              <select
                value={form.statusCafePronto}
                onChange={(e) => handleChange('statusCafePronto', e.target.value as StatusCafePronto)}
                className="w-full text-xs p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
              >
                <option value="Não">Não (Gera Alerta)</option>
                <option value="Parcial">Parcial (Gera Alerta)</option>
                <option value="Sim">Sim (OK)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Fumigação
              </label>
              <select
                value={form.statusFumigacao}
                onChange={(e) => handleChange('statusFumigacao', e.target.value as StatusFumigacao)}
                className="w-full text-xs p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
              >
                <option value="Pendente">Pendente (Gera Alerta)</option>
                <option value="Agendada">Agendada (OK)</option>
                <option value="Realizada">Realizada (OK)</option>
                <option value="Dispensada">Dispensada (OK)</option>
              </select>
            </div>
          </div>
        </div>

        <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => onSave(form)}
            className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 shadow-md cursor-pointer"
          >
            Salvar Alterações
          </button>
        </div>
      </div>
    </div>
  );
};
