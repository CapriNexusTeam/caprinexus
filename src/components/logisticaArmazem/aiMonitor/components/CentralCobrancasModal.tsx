// src/components/logisticaArmazem/aiMonitor/components/CentralCobrancasModal.tsx
import React, { useState, useEffect } from 'react';
import { 
  X, 
  Send, 
  Mail, 
  MessageSquare, 
  Users, 
  Copy, 
  Check, 
  ExternalLink, 
  AlertTriangle,
  ShieldCheck,
  CheckCircle2,
  Phone,
  Link2,
  FileText,
  RefreshCw
} from 'lucide-react';
import { 
  ContratoLogistico, 
  EtapaPendencia, 
  ConfigMonitorLogistica, 
  ResponsavelEtapa,
  RegistroHistoricoAlerta
} from '../types';
import { NotificacaoCobrancaService } from '../services/notificacaoCobrancaService';
import { MicrosoftGraphService } from '../services/microsoftGraphService';
import { MicrosoftAuthService } from '../services/microsoftAuthService';

interface CentralCobrancasModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: ConfigMonitorLogistica;
  contratos: ContratoLogistico[];
  contratosPreSelecionados?: ContratoLogistico[] | null;
  contratoAlvo?: ContratoLogistico | null;
  etapaAlvo?: EtapaPendencia | null;
  modoInicial?: 'INDIVIDUAL' | 'EMAIL' | 'GRUPO';
  onRegistrarEnvio: (registro: RegistroHistoricoAlerta) => void;
  onUpdateConfigGrupo?: (novoLinkGrupo: string) => void;
}

export const CentralCobrancasModal: React.FC<CentralCobrancasModalProps> = ({
  isOpen,
  onClose,
  config,
  contratos,
  contratosPreSelecionados,
  contratoAlvo,
  etapaAlvo = 'booking',
  modoInicial = 'INDIVIDUAL',
  onRegistrarEnvio,
  onUpdateConfigGrupo
}) => {
  const [tab, setTab] = useState<'WHATSAPP_INDIVIDUAL' | 'EMAIL_INDIVIDUAL' | 'WHATSAPP_GRUPO'>(
    modoInicial === 'GRUPO' 
      ? 'WHATSAPP_GRUPO' 
      : modoInicial === 'EMAIL' 
      ? 'EMAIL_INDIVIDUAL' 
      : 'WHATSAPP_INDIVIDUAL'
  );

  const [etapaSelecionada, setEtapaSelecionada] = useState<EtapaPendencia>(etapaAlvo || 'booking');
  const [copiado, setCopiado] = useState(false);

  // Seleção dinâmica de quais contratos cobrar
  const [contratosSelecionadosIds, setContratosSelecionadosIds] = useState<Set<string>>(new Set());

  // Campos editáveis de envio
  const [whatsappNumero, setWhatsappNumero] = useState<string>('');
  const [whatsappMensagem, setWhatsappMensagem] = useState<string>('');

  const [emailDestinatario, setEmailDestinatario] = useState<string>('');
  const [emailCC, setEmailCC] = useState<string>('');
  const [emailAssunto, setEmailAssunto] = useState<string>('');
  const [emailCorpo, setEmailCorpo] = useState<string>('');
  const [isEnviandoM365, setIsEnviandoM365] = useState<boolean>(false);

  const [linkGrupo, setLinkGrupo] = useState<string>(config.grupoWhatsappNumero || '');
  const [mensagemGrupo, setMensagemGrupo] = useState<string>('');

  // Atualização inicial ao abrir ou mudar parâmetros
  useEffect(() => {
    if (etapaAlvo) setEtapaSelecionada(etapaAlvo);
    if (modoInicial === 'GRUPO') setTab('WHATSAPP_GRUPO');
    else if (modoInicial === 'EMAIL') setTab('EMAIL_INDIVIDUAL');
    else setTab('WHATSAPP_INDIVIDUAL');

    setLinkGrupo(config.grupoWhatsappNumero || 'https://chat.whatsapp.com/ExemploGrupoLogistica');
  }, [etapaAlvo, modoInicial, config.grupoWhatsappNumero, isOpen]);

  // Inicializa a seleção de contratos
  useEffect(() => {
    if (!isOpen) return;

    if (contratoAlvo) {
      setContratosSelecionadosIds(new Set([contratoAlvo.id]));
    } else if (contratosPreSelecionados && contratosPreSelecionados.length > 0) {
      setContratosSelecionadosIds(new Set(contratosPreSelecionados.map(c => c.id)));
    } else {
      // Padrão: contratos que possuem pendência na etapa atual
      const pendentesNestaEtapa = contratos
        .filter(c => c.pendenciasAtivas.some(p => p.etapa === etapaSelecionada))
        .map(c => c.id);
      setContratosSelecionadosIds(new Set(pendentesNestaEtapa));
    }
  }, [etapaSelecionada, contratoAlvo, contratosPreSelecionados, contratos, isOpen]);

  // Responsável da etapa atual
  const responsavel: ResponsavelEtapa = config.responsaveis[etapaSelecionada] || config.responsaveis.booking;

  // Lista de contratos elegíveis para seleção
  const contratosElegiveis = contratos.filter(c => 
    contratoAlvo ? c.id === contratoAlvo.id : true
  );

  // Lista de números de contratos selecionados para a mensagem
  const contratosMarcados = contratos.filter(c => contratosSelecionadosIds.has(c.id));
  const numerosContratos = contratosMarcados.map(c => c.numeroContrato);

  // Atualiza campos de formulário quando muda a etapa, os contratos selecionados ou o responsável
  useEffect(() => {
    if (!isOpen) return;

    // 1. WhatsApp
    setWhatsappNumero(responsavel.whatsapp || '');
    const msgZap = NotificacaoCobrancaService.gerarMensagemWhatsappIndividual(
      responsavel.nome,
      responsavel.tituloEtapa,
      numerosContratos.length > 0 ? numerosContratos : ['(Nenhum contrato marcado)']
    );
    setWhatsappMensagem(msgZap);

    // 2. E-mail
    setEmailDestinatario(responsavel.email || '');
    setEmailCC(responsavel.supervisorEmail ? `${responsavel.supervisorEmail}, ${config.gerenteGeralEmail || ''}` : '');
    setEmailAssunto(`⚠️ [ALERTA LOGÍSTICO] Cobrança de Pendências - ${responsavel.tituloEtapa} (${numerosContratos.length} Contratos)`);

    const listaDetalhada = contratosMarcados.map(c => 
      `• Contrato #${c.numeroContrato} (Venda: ${c.numeroVenda || 'S/N'}) | Cliente: ${c.cliente} | Destino: ${c.destino} | ETD: ${c.etd} (${c.diasAteEtd} dias restantes)`
    ).join('\n');

    const corpoEmailPadrao = `Prezado(a) ${responsavel.nome},

Identificamos ${numerosContratos.length} pendência(s) ativa(s) na etapa de ${responsavel.tituloEtapa} sob sua responsabilidade operacional:

${listaDetalhada || 'Nenhum contrato marcado no momento.'}

Favor providenciar a regularização imediata ou atualização de status no sistema para evitar atrasos no cronograma de embarque.

Atenciosamente,
Coordenação de Logística & Exportação • TALOS CAPRI NEXUS`;

    setEmailCorpo(corpoEmailPadrao);

    // 3. Grupo
    const msgGrp = NotificacaoCobrancaService.gerarMensagemWhatsappGrupo(
      contratosMarcados.length > 0 ? contratosMarcados : contratos, 
      config
    );
    setMensagemGrupo(msgGrp);

  }, [etapaSelecionada, contratosSelecionadosIds, responsavel, isOpen]);

  if (!isOpen) return null;

  // Toggle de seleção de contrato
  const toggleContrato = (id: string) => {
    setContratosSelecionadosIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selecionarTodosDestaEtapa = () => {
    const pendentes = contratos
      .filter(c => c.pendenciasAtivas.some(p => p.etapa === etapaSelecionada))
      .map(c => c.id);
    setContratosSelecionadosIds(new Set(pendentes));
  };

  const selecionarTodosGerais = () => {
    setContratosSelecionadosIds(new Set(contratos.map(c => c.id)));
  };

  const desmarcarTodos = () => {
    setContratosSelecionadosIds(new Set());
  };

  const handleCopiar = (texto: string) => {
    navigator.clipboard.writeText(texto);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  };

  // Disparo WhatsApp Individual via wa.me oficial
  const handleDispararWhatsappIndividual = () => {
    const numeroLimpo = whatsappNumero.replace(/\D/g, '');
    const url = `https://wa.me/${numeroLimpo}?text=${encodeURIComponent(whatsappMensagem)}`;

    // Registra na auditoria
    const escalonamento = NotificacaoCobrancaService.getEscalonamentoDescricao(1);
    contratosMarcados.forEach(c => {
      NotificacaoCobrancaService.registrarEventoAuditoria({
        timestamp: new Date().toISOString(),
        contratoNumero: c.numeroContrato,
        cliente: c.cliente,
        etapa: etapaSelecionada,
        descricaoPendencia: `Cobrança de ${responsavel.tituloEtapa} via WhatsApp`,
        responsavelNome: responsavel.nome,
        responsavelEmail: responsavel.email,
        responsavelWhatsapp: whatsappNumero,
        canal: 'WHATSAPP_DIRETO',
        statusEntrega: 'ENVIADO',
        nivelEscalonamento: escalonamento.nivelEnum,
        statusResolucao: 'PENDENTE'
      });
    });

    onRegistrarEnvio({
      id: `alert-${Date.now()}`,
      dataHora: new Date().toISOString(),
      tipoCanal: 'WHATSAPP',
      destinatario: responsavel.nome,
      contato: whatsappNumero,
      assuntoOuResumo: `Cobrança de ${responsavel.tituloEtapa} (${numerosContratos.length} contratos)`,
      contratosCitados: numerosContratos,
      enviadoPor: 'Operador Logístico TALOS',
      status: 'ENVIADO'
    });

    window.open(url, '_blank');
  };

  // Envio Direto via Microsoft 365 Graph API (Mail.Send)
  const handleEnviarEmailM365 = async () => {
    if (!MicrosoftAuthService.isAuthenticated()) {
      alert('Sessão Microsoft 365 não encontrada ou expirada. Faça login pela barra superior ou utilize a opção "Abrir no Outlook/Gmail".');
      return;
    }

    if (!emailDestinatario.trim()) {
      alert('Por favor, informe o e-mail do destinatário.');
      return;
    }

    setIsEnviandoM365(true);
    try {
      const escalonamento = NotificacaoCobrancaService.getEscalonamentoDescricao(1);
      const htmlBody = NotificacaoCobrancaService.gerarHtmlEmailM365(
        responsavel.nome,
        responsavel.tituloEtapa,
        contratosMarcados,
        escalonamento.nivel
      );

      const ccList = emailCC ? emailCC.split(',').map(s => s.trim()).filter(Boolean) : [];

      await MicrosoftGraphService.sendMail({
        toRecipients: [emailDestinatario.trim()],
        ccRecipients: ccList,
        subject: emailAssunto,
        htmlBody: htmlBody
      });

      // Registra na trilha de auditoria para cada contrato
      contratosMarcados.forEach(c => {
        NotificacaoCobrancaService.registrarEventoAuditoria({
          timestamp: new Date().toISOString(),
          contratoNumero: c.numeroContrato,
          cliente: c.cliente,
          etapa: etapaSelecionada,
          descricaoPendencia: `Cobrança oficial de ${responsavel.tituloEtapa} via Microsoft Graph API`,
          responsavelNome: responsavel.nome,
          responsavelEmail: emailDestinatario,
          responsavelWhatsapp: responsavel.whatsapp,
          canal: 'M365_GRAPH_EMAIL',
          statusEntrega: 'ENVIADO',
          nivelEscalonamento: escalonamento.nivelEnum,
          statusResolucao: 'PENDENTE'
        });
      });

      onRegistrarEnvio({
        id: `alert-${Date.now()}`,
        dataHora: new Date().toISOString(),
        tipoCanal: 'EMAIL',
        destinatario: emailDestinatario,
        contato: emailDestinatario,
        assuntoOuResumo: `${emailAssunto} (Enviado via Microsoft Graph)`,
        contratosCitados: numerosContratos,
        enviadoPor: 'Operador Logístico TALOS (M365 Mail.Send)',
        status: 'ENVIADO'
      });

      alert(`E-mail corporativo enviado com sucesso via Microsoft 365 para ${emailDestinatario}!`);
      onClose();
    } catch (err: any) {
      alert(`Falha ao enviar via Microsoft Graph Mail.Send: ${err.message}\nVocê pode utilizar o botão "Abrir no Outlook/Gmail" como alternativa.`);
    } finally {
      setIsEnviandoM365(false);
    }
  };

  // Disparo E-mail Individual via mailto (Cliente Local)
  const handleDispararEmail = () => {
    const ccParam = emailCC.trim() ? `&cc=${encodeURIComponent(emailCC.trim())}` : '';
    const mailtoUrl = `mailto:${encodeURIComponent(emailDestinatario.trim())}?subject=${encodeURIComponent(emailAssunto)}${ccParam}&body=${encodeURIComponent(emailCorpo)}`;

    const escalonamento = NotificacaoCobrancaService.getEscalonamentoDescricao(1);
    contratosMarcados.forEach(c => {
      NotificacaoCobrancaService.registrarEventoAuditoria({
        timestamp: new Date().toISOString(),
        contratoNumero: c.numeroContrato,
        cliente: c.cliente,
        etapa: etapaSelecionada,
        descricaoPendencia: `Cobrança de ${responsavel.tituloEtapa} via Cliente de E-mail`,
        responsavelNome: responsavel.nome,
        responsavelEmail: emailDestinatario,
        responsavelWhatsapp: responsavel.whatsapp,
        canal: 'M365_GRAPH_EMAIL',
        statusEntrega: 'ENVIADO',
        nivelEscalonamento: escalonamento.nivelEnum,
        statusResolucao: 'PENDENTE'
      });
    });

    onRegistrarEnvio({
      id: `alert-${Date.now()}`,
      dataHora: new Date().toISOString(),
      tipoCanal: 'EMAIL',
      destinatario: emailDestinatario,
      contato: emailDestinatario,
      assuntoOuResumo: emailAssunto,
      contratosCitados: numerosContratos,
      enviadoPor: 'Operador Logístico TALOS',
      status: 'ENVIADO'
    });

    window.location.href = mailtoUrl;
  };

  // Abertura do Link do Grupo de WhatsApp
  const handleAbrirLinkGrupo = () => {
    if (onUpdateConfigGrupo && linkGrupo !== config.grupoWhatsappNumero) {
      onUpdateConfigGrupo(linkGrupo);
    }
    if (linkGrupo.startsWith('http')) {
      window.open(linkGrupo, '_blank');
    } else {
      alert('Por favor, informe uma URL válida de convite do grupo de WhatsApp.');
    }
  };

  // Disparo para WhatsApp com texto do grupo
  const handleDispararTextoGrupo = () => {
    const escalonamento = NotificacaoCobrancaService.getEscalonamentoDescricao(1);
    const citados = numerosContratos.length > 0 ? numerosContratos : contratos.map(c => c.numeroContrato);

    contratosMarcados.forEach(c => {
      NotificacaoCobrancaService.registrarEventoAuditoria({
        timestamp: new Date().toISOString(),
        contratoNumero: c.numeroContrato,
        cliente: c.cliente,
        etapa: etapaSelecionada,
        descricaoPendencia: 'Alerta consolidado no Grupo de Logística',
        responsavelNome: config.grupoWhatsappNome,
        responsavelEmail: config.gerenteGeralEmail || 'grupo@empresa.com',
        canal: 'WHATSAPP_GRUPO',
        statusEntrega: 'ENVIADO',
        nivelEscalonamento: escalonamento.nivelEnum,
        statusResolucao: 'PENDENTE'
      });
    });

    onRegistrarEnvio({
      id: `alert-${Date.now()}`,
      dataHora: new Date().toISOString(),
      tipoCanal: 'GRUPO_WHATSAPP',
      destinatario: config.grupoWhatsappNome,
      contato: linkGrupo,
      assuntoOuResumo: 'Alerta Consolidado de Pendências Gerais',
      contratosCitados: citados,
      enviadoPor: 'Operador Logístico TALOS',
      status: 'ENVIADO'
    });

    const url = `https://wa.me/?text=${encodeURIComponent(mensagemGrupo)}`;
    window.open(url, '_blank');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-fadeIn">
      <div className="bg-white dark:bg-slate-900 w-full max-w-3xl rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[94vh]">
        
        {/* Cabeçalho do Modal */}
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40">
              <Send size={20} />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base">
                Central de Cobranças & Disparos Personalizados
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Selecione os contratos que deseja cobrar e dispare via WhatsApp direto (wa.me), E-mail com CC ou Link do Grupo.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Seletor de Abas de Disparo */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-950/40 p-1.5 gap-1.5">
          <button
            onClick={() => setTab('WHATSAPP_INDIVIDUAL')}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer ${
              tab === 'WHATSAPP_INDIVIDUAL'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800'
            }`}
          >
            <MessageSquare size={14} />
            <span>WhatsApp Direto (wa.me)</span>
          </button>

          <button
            onClick={() => setTab('EMAIL_INDIVIDUAL')}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer ${
              tab === 'EMAIL_INDIVIDUAL'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800'
            }`}
          >
            <Mail size={14} />
            <span>E-mail Individual (com CC)</span>
          </button>

          <button
            onClick={() => setTab('WHATSAPP_GRUPO')}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer ${
              tab === 'WHATSAPP_GRUPO'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800'
            }`}
          >
            <Users size={14} />
            <span>Link & Mensagem no Grupo</span>
          </button>
        </div>

        {/* Conteúdo do Modal com Scroll */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1 custom-scroll">

          {/* 1. SELETOR DE ETAPA & FILTROS DE CONTRATO */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                1. Selecione a Etapa da Pendência:
              </label>

              <select
                value={etapaSelecionada}
                onChange={(e) => setEtapaSelecionada(e.target.value as EtapaPendencia)}
                className="text-xs p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
              >
                <option value="booking">⚓ Booking & Armador (Resp: {config.responsaveis.booking.nome})</option>
                <option value="amostra">🧪 Amostras de Embarque (Resp: {config.responsaveis.amostra.nome})</option>
                <option value="marcacao">🏷️ Marcação de Sacaria (Resp: {config.responsaveis.marcacao.nome})</option>
                <option value="si">📄 Instruções de Embarque - SI (Resp: {config.responsaveis.si.nome})</option>
                <option value="cafe_pronto">☕ Café Pronto no Armazém (Resp: {config.responsaveis.cafe_pronto.nome})</option>
                <option value="fumigacao">☣️ Fumigação Fitossanitária (Resp: {config.responsaveis.fumigacao.nome})</option>
                <option value="estufagem">📦 Estufagem & Ovação (Resp: {config.responsaveis.estufagem.nome})</option>
              </select>
            </div>

            {/* 2. MULTI-SELEÇÃO DE CONTRATOS */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  2. Selecione os Contratos a Cobrar ({numerosContratos.length} marcados):
                </span>

                <div className="flex items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={selecionarTodosDestaEtapa}
                    className="text-emerald-600 dark:text-emerald-400 font-bold hover:underline cursor-pointer"
                  >
                    Marcar Pendentes de {responsavel.tituloEtapa}
                  </button>
                  <span className="text-slate-300 dark:text-slate-700">|</span>
                  <button
                    type="button"
                    onClick={selecionarTodosGerais}
                    className="text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 cursor-pointer"
                  >
                    Marcar Todos
                  </button>
                  <span className="text-slate-300 dark:text-slate-700">|</span>
                  <button
                    type="button"
                    onClick={desmarcarTodos}
                    className="text-rose-500 hover:text-rose-700 cursor-pointer"
                  >
                    Limpar
                  </button>
                </div>
              </div>

              {/* Grid de Checkboxes de Contratos */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-36 overflow-y-auto p-2 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
                {contratosElegiveis.map(contrato => {
                  const isChecked = contratosSelecionadosIds.has(contrato.id);
                  const temPendenciaNestaEtapa = contrato.pendenciasAtivas.some(p => p.etapa === etapaSelecionada);

                  return (
                    <label 
                      key={contrato.id}
                      className={`flex items-center gap-2 p-2 rounded-lg text-xs cursor-pointer transition-colors border ${
                        isChecked 
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100 font-bold' 
                          : 'border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleContrato(contrato.id)}
                        className="rounded text-emerald-600 focus:ring-emerald-500"
                      />
                      <div className="truncate flex-1">
                        <span className="font-mono">#{contrato.numeroContrato}</span>
                        <span className="text-[10px] text-slate-400 block truncate">{contrato.cliente}</span>
                      </div>
                      {temPendenciaNestaEtapa && (
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" title="Pendência ativa nesta etapa" />
                      )}
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ABA 1: WHATSAPP DIRETO (wa.me) */}
          {tab === 'WHATSAPP_INDIVIDUAL' && (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1 flex items-center gap-1.5">
                  <Phone size={13} className="text-emerald-500" />
                  Número do WhatsApp do Destinatário (apenas de quem vai receber):
                </label>
                <input
                  type="text"
                  value={whatsappNumero}
                  onChange={(e) => setWhatsappNumero(e.target.value)}
                  placeholder="+5514999999999"
                  className="w-full p-2.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
                <span className="text-[10px] text-slate-400 mt-1 block">
                  Responsável cadastrado: <strong>{responsavel.nome}</strong> ({responsavel.tituloEtapa}). Você pode editar o número livremente antes de abrir.
                </span>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Mensagem que será enviada pelo WhatsApp:
                  </label>
                  <button
                    type="button"
                    onClick={() => handleCopiar(whatsappMensagem)}
                    className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    {copiado ? <Check size={12} /> : <Copy size={12} />}
                    <span>{copiado ? 'Copiado!' : 'Copiar Mensagem'}</span>
                  </button>
                </div>
                <textarea
                  rows={6}
                  value={whatsappMensagem}
                  onChange={(e) => setWhatsappMensagem(e.target.value)}
                  className="w-full p-3 rounded-xl bg-slate-900 text-slate-100 font-mono text-xs leading-relaxed border border-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>
            </div>
          )}

          {/* ABA 2: E-MAIL INDIVIDUAL COM CC */}
          {tab === 'EMAIL_INDIVIDUAL' && (
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Para (Destinatário Principal):
                  </label>
                  <input
                    type="email"
                    value={emailDestinatario}
                    onChange={(e) => setEmailDestinatario(e.target.value)}
                    placeholder="responsavel@empresa.com"
                    className="w-full p-2.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Com Cópia (CC - supervisores e remetentes adicionais):
                  </label>
                  <input
                    type="text"
                    value={emailCC}
                    onChange={(e) => setEmailCC(e.target.value)}
                    placeholder="supervisor@empresa.com, gerente@empresa.com"
                    className="w-full p-2.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Título / Assunto do E-mail:
                </label>
                <input
                  type="text"
                  value={emailAssunto}
                  onChange={(e) => setEmailAssunto(e.target.value)}
                  className="w-full p-2.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-bold focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Corpo do E-mail:
                  </label>
                  <button
                    type="button"
                    onClick={() => handleCopiar(emailCorpo)}
                    className="text-[11px] text-blue-600 dark:text-blue-400 font-bold hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    {copiado ? <Check size={12} /> : <Copy size={12} />}
                    <span>{copiado ? 'Copiado!' : 'Copiar Texto'}</span>
                  </button>
                </div>
                <textarea
                  rows={6}
                  value={emailCorpo}
                  onChange={(e) => setEmailCorpo(e.target.value)}
                  className="w-full p-3 rounded-xl bg-slate-900 text-slate-100 font-mono text-xs leading-relaxed border border-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>
          )}

          {/* ABA 3: LINK & MENSAGEM NO GRUPO */}
          {tab === 'WHATSAPP_GRUPO' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-purple-500/10 border border-purple-500/20">
                <label className="text-xs font-bold text-purple-700 dark:text-purple-300 block mb-1.5 flex items-center gap-1.5">
                  <Link2 size={14} />
                  Link de Convite / Acesso ao Grupo de WhatsApp:
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    value={linkGrupo}
                    onChange={(e) => setLinkGrupo(e.target.value)}
                    placeholder="https://chat.whatsapp.com/..."
                    className="flex-1 p-2.5 rounded-xl text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono focus:outline-none focus:ring-1 focus:ring-purple-500"
                  />
                  <button
                    type="button"
                    onClick={handleAbrirLinkGrupo}
                    className="px-4 py-2.5 bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <ExternalLink size={13} />
                    <span>Abrir Link do Grupo</span>
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                  Clique no botão acima para abrir o grupo diretamente no seu WhatsApp ou WhatsApp Web.
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Mensagem de Alerta Consolidada para o Grupo:
                  </label>
                  <button
                    type="button"
                    onClick={() => handleCopiar(mensagemGrupo)}
                    className="text-[11px] text-purple-600 dark:text-purple-400 font-bold hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    {copiado ? <Check size={12} /> : <Copy size={12} />}
                    <span>{copiado ? 'Copiado!' : 'Copiar Texto do Grupo'}</span>
                  </button>
                </div>
                <textarea
                  rows={7}
                  value={mensagemGrupo}
                  onChange={(e) => setMensagemGrupo(e.target.value)}
                  className="w-full p-3 rounded-xl bg-slate-900 text-slate-100 font-mono text-xs leading-relaxed border border-slate-800 focus:outline-none focus:ring-1 focus:ring-purple-500"
                />
              </div>
            </div>
          )}

        </div>

        {/* Rodapé de Ações com Disparadores */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <CheckCircle2 size={14} className="text-emerald-500" />
            <span>{numerosContratos.length} {numerosContratos.length === 1 ? 'contrato incluído' : 'contratos incluídos'} na notificação</span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              Cancelar
            </button>

            {tab === 'WHATSAPP_INDIVIDUAL' && (
              <button
                type="button"
                onClick={handleDispararWhatsappIndividual}
                className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 shadow-md flex items-center gap-2 transition cursor-pointer"
              >
                <Send size={14} />
                <span>Abrir WhatsApp Direto (wa.me)</span>
                <ExternalLink size={12} />
              </button>
            )}

            {tab === 'EMAIL_INDIVIDUAL' && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDispararEmail}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 flex items-center gap-1.5 transition cursor-pointer"
                  title="Abrir no cliente de e-mail padrão (Outlook / Thunderbird / Gmail)"
                >
                  <Mail size={13} />
                  <span>Abrir no Cliente Local</span>
                  <ExternalLink size={11} />
                </button>

                <button
                  type="button"
                  disabled={isEnviandoM365}
                  onClick={handleEnviarEmailM365}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 shadow-md flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
                  title="Enviar oficialmente através da Microsoft Graph API usando sua conta M365 autenticada"
                >
                  {isEnviandoM365 ? <RefreshCw size={14} className="animate-spin" /> : <Send size={14} />}
                  <span>Enviar Oficialmente via M365</span>
                </button>
              </div>
            )}

            {tab === 'WHATSAPP_GRUPO' && (
              <button
                type="button"
                onClick={handleDispararTextoGrupo}
                className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-500 shadow-md flex items-center gap-2 transition cursor-pointer"
              >
                <Users size={14} />
                <span>Disparar Mensagem para WhatsApp</span>
                <ExternalLink size={12} />
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};
