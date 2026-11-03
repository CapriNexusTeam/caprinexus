import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ChecklistLimpezaLinha,
  ChecklistLimpezaStatus,
  ETAPAS_LIMPEZA_CONFIG,
  FotoAnexo,
  LINHAS_ARMAZEM_PRESET
} from './types';
import { ChecklistLimpezaService } from './checklistLimpezaService';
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
  UserCheck,
  Calendar,
  Layers,
  ArrowRight,
  Maximize2,
  X,
  History,
  FileCheck,
  RefreshCw,
  Search,
  Filter
} from 'lucide-react';

export const ChecklistLimpezaLinhaTab: React.FC = () => {
  const [checklists, setChecklists] = useState<ChecklistLimpezaLinha[]>([]);
  const [selectedChecklistId, setSelectedChecklistId] = useState<string | null>(null);

  // Modais
  const [isNovoModalOpen, setIsNovoModalOpen] = useState(false);
  const [fotoVisualizando, setFotoVisualizando] = useState<{ url: string; titulo: string; dataHora?: string } | null>(null);

  // Formulário de Novo Checklist
  const [novoLinha, setNovoLinha] = useState(LINHAS_ARMAZEM_PRESET[0]);
  const [novoLinhaCustom, setNovoLinhaCustom] = useState('');
  const [novoResponsavel, setNovoResponsavel] = useState('');
  const [novaData, setNovaData] = useState(() => new Date().toISOString().slice(0, 10));
  const [novoHorario, setNovoHorario] = useState(() => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });

  // Filtros
  const [filtroStatus, setFiltroStatus] = useState<string>('TODOS');
  const [filtroLinha, setFiltroLinha] = useState<string>('TODOS');
  const [buscaTexto, setBuscaTexto] = useState<string>('');

  // Formulário de Parecer de Filipe
  const [parecerFilipe, setParecerFilipe] = useState('');
  const [nomeAprovador, setNomeAprovador] = useState('Filipe');
  const [erroOperacao, setErroOperacao] = useState<string | null>(null);
  const [sucessoOperacao, setSucessoOperacao] = useState<string | null>(null);

  // File input refs por etapa
  const fileInputRefs = useRef<Record<number, HTMLInputElement | null>>({});

  const carregarDados = () => {
    const lista = ChecklistLimpezaService.getChecklists();
    setChecklists(lista);
    if (!selectedChecklistId && lista.length > 0) {
      setSelectedChecklistId(lista[0].id);
    }
  };

  useEffect(() => {
    carregarDados();
  }, []);

  const checklistAtivo = useMemo(() => {
    if (!selectedChecklistId) return checklists[0] || null;
    return checklists.find(c => c.id === selectedChecklistId) || null;
  }, [checklists, selectedChecklistId]);

  const progresso = useMemo(() => {
    if (!checklistAtivo) return null;
    return ChecklistLimpezaService.calcularProgresso(checklistAtivo);
  }, [checklistAtivo]);

  const submissaoStatus = useMemo(() => {
    if (!checklistAtivo) return { pode: false, pendencias: [] };
    return ChecklistLimpezaService.podeSubmeterAprovacao(checklistAtivo);
  }, [checklistAtivo]);

  // Checklists filtrados
  const checklistsFiltrados = useMemo(() => {
    return checklists.filter(c => {
      if (filtroStatus !== 'TODOS' && c.status !== filtroStatus) return false;
      if (filtroLinha !== 'TODOS' && c.linha !== filtroLinha) return false;
      if (buscaTexto.trim()) {
        const termo = buscaTexto.toLowerCase();
        const matchLinha = c.linha.toLowerCase().includes(termo);
        const matchResp = c.responsavelLimpeza.toLowerCase().includes(termo);
        const matchData = c.dataExecucao.includes(termo);
        if (!matchLinha && !matchResp && !matchData) return false;
      }
      return true;
    });
  }, [checklists, filtroStatus, filtroLinha, buscaTexto]);

  const handleCriarNovoChecklist = (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoResponsavel.trim()) {
      setErroOperacao('Por favor, informe o responsável pela limpeza da linha.');
      return;
    }

    const linhaFinal = novoLinha === 'OUTRA' ? novoLinhaCustom.trim() : novoLinha;
    if (!linhaFinal) {
      setErroOperacao('Por favor, especifique a linha correspondente.');
      return;
    }

    const criado = ChecklistLimpezaService.criarNovoChecklist({
      linha: linhaFinal,
      responsavel: novoResponsavel,
      dataExecucao: novaData,
      horarioInicio: novoHorario
    });

    setChecklists(ChecklistLimpezaService.getChecklists());
    setSelectedChecklistId(criado.id);
    setIsNovoModalOpen(false);
    setNovoResponsavel('');
    setNovoLinhaCustom('');
    setSucessoOperacao(`Checklist criado com sucesso para ${linhaFinal}!`);
    setTimeout(() => setSucessoOperacao(null), 4000);
  };

  const handleToggleEtapaCheck = (numero: number, concluidaAtual: boolean) => {
    if (!checklistAtivo) return;
    setErroOperacao(null);

    const etapaDef = ETAPAS_LIMPEZA_CONFIG.find(e => e.numero === numero);
    const novoEstado = !concluidaAtual;

    const res = ChecklistLimpezaService.atualizarEtapa(checklistAtivo.id, numero, {
      concluida: novoEstado,
      responsavel: checklistAtivo.responsavelLimpeza
    });

    if (!res.success) {
      setErroOperacao(res.error || 'Erro ao atualizar etapa.');
      return;
    }

    carregarDados();
    setSucessoOperacao(`Etapa ${numero} (${etapaDef?.titulo}) atualizada com sucesso.`);
    setTimeout(() => setSucessoOperacao(null), 3000);
  };

  const handleUploadFotoEtapa = (numero: number, file: File) => {
    if (!checklistAtivo) return;
    setErroOperacao(null);

    // Validação de tipo de arquivo
    if (!file.type.startsWith('image/')) {
      setErroOperacao('O arquivo selecionado deve ser uma imagem (JPG, PNG, WEBP).');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      if (!dataUrl) return;

      const fotoAnexo: FotoAnexo = {
        id: `FOTO-${Date.now()}-${numero}`,
        url: dataUrl,
        nomeArquivo: file.name,
        enviadoEm: new Date().toISOString(),
        tamanhoBytes: file.size
      };

      // Atualiza a etapa salvando a foto e marcando como concluída
      const res = ChecklistLimpezaService.atualizarEtapa(checklistAtivo.id, numero, {
        concluida: true,
        responsavel: checklistAtivo.responsavelLimpeza,
        foto: fotoAnexo
      });

      if (!res.success) {
        setErroOperacao(res.error || 'Erro ao salvar foto da etapa.');
        return;
      }

      carregarDados();
      setSucessoOperacao(`Foto da etapa ${numero} anexada e validada com sucesso!`);
      setTimeout(() => setSucessoOperacao(null), 3000);
    };

    reader.readAsDataURL(file);
  };

  const handleAprovarPorFilipe = () => {
    if (!checklistAtivo) return;
    setErroOperacao(null);

    const now = new Date();
    const horaAgora = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    const res = ChecklistLimpezaService.avaliarPorFilipe(checklistAtivo.id, {
      decisao: 'APROVADO',
      nomeAprovador,
      parecer: parecerFilipe.trim() || 'Linha inspecionada e aprovada para operação.',
      horarioConclusao: horaAgora
    });

    if (!res.success) {
      setErroOperacao(res.error || 'Não foi possível aprovar o checklist.');
      return;
    }

    carregarDados();
    setParecerFilipe('');
    setSucessoOperacao(`Checklist aprovado com sucesso por ${nomeAprovador}! Linha liberada.`);
    setTimeout(() => setSucessoOperacao(null), 5000);
  };

  const handleSolicitarCorrecaoPorFilipe = () => {
    if (!checklistAtivo) return;
    if (!parecerFilipe.trim()) {
      setErroOperacao('Informe as ressalvas ou pendências na justificativa para que a equipe realize as correções.');
      return;
    }

    const res = ChecklistLimpezaService.avaliarPorFilipe(checklistAtivo.id, {
      decisao: 'SOLICITADA_CORRECAO',
      nomeAprovador,
      parecer: parecerFilipe.trim()
    });

    if (!res.success) {
      setErroOperacao(res.error || 'Não foi possível registrar a solicitação de correção.');
      return;
    }

    carregarDados();
    setParecerFilipe('');
    setSucessoOperacao('Solicitação de correção registrada no histórico. O checklist foi marcado como Reprovado / Em Correção.');
    setTimeout(() => setSucessoOperacao(null), 5000);
  };

  const renderStatusBadge = (status: ChecklistLimpezaStatus) => {
    switch (status) {
      case 'APROVADO':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
            <CheckCircle2 size={13} /> Aprovado por Filipe
          </span>
        );
      case 'AGUARDANDO_APROVACAO':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-300 dark:border-amber-700 animate-pulse">
            <Clock size={13} /> Aguardando Aprovação
          </span>
        );
      case 'REPROVADO':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-300 dark:border-rose-700">
            <XCircle size={13} /> Correção Solicitada
          </span>
        );
      case 'EM_ANDAMENTO':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800 dark:bg-blue-950/80 dark:text-blue-300 border border-blue-300 dark:border-blue-700">
            <RefreshCw size={13} className="animate-spin" /> Em Andamento
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl border border-teal-200/80 bg-gradient-to-r from-teal-50/90 via-slate-50 to-white dark:border-teal-900/60 dark:from-teal-950/30 dark:via-slate-900/80 dark:to-slate-900 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="p-3 rounded-xl bg-teal-600 text-white shadow-md shadow-teal-600/20 shrink-0">
            <Sparkles size={24} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white uppercase tracking-wide">
                Checklist Operacional de Limpeza da Linha
              </h2>
              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300 border border-teal-300 dark:border-teal-800">
                8 Etapas Oficiais
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 max-w-2xl">
              Roteiro operacional de inspeção, higienização de moega, pé de elevador, caixa de batedores, ímãs e liberação técnica final da linha pelo encarregado Filipe.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsNovoModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-bold shadow-md shadow-teal-600/20 transition-all cursor-pointer active:scale-95 shrink-0"
        >
          <Plus size={16} />
          <span>Novo Checklist de Limpeza</span>
        </button>
      </div>

      {/* Alertas de Operação */}
      {erroOperacao && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs font-semibold animate-in fade-in">
          <AlertTriangle size={16} className="shrink-0" />
          <span>{erroOperacao}</span>
        </div>
      )}

      {sucessoOperacao && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold animate-in fade-in">
          <CheckCircle2 size={16} className="shrink-0" />
          <span>{sucessoOperacao}</span>
        </div>
      )}

      {/* Main Grid: Lista de Checklists (Esquerda) + Detalhes do Checklist Ativo (Direita) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Painel Esquerdo: Seleção e Histórico de Checklists */}
        <div className="lg:col-span-4 space-y-4">
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <FileCheck size={15} className="text-teal-600" />
                Registros de Limpeza ({checklistsFiltrados.length})
              </h3>
            </div>

            {/* Filtros de Busca */}
            <div className="space-y-2">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  value={buscaTexto}
                  onChange={e => setBuscaTexto(e.target.value)}
                  placeholder="Pesquisar linha ou responsável..."
                  className="w-full text-xs pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-teal-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={filtroStatus}
                  onChange={e => setFiltroStatus(e.target.value)}
                  className="text-[11px] font-medium px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-none"
                >
                  <option value="TODOS">Todos os Status</option>
                  <option value="EM_ANDAMENTO">Em Andamento</option>
                  <option value="AGUARDANDO_APROVACAO">Aguardando Aprovação</option>
                  <option value="APROVADO">Aprovados</option>
                  <option value="REPROVADO">Com Ressalvas</option>
                </select>

                <select
                  value={filtroLinha}
                  onChange={e => setFiltroLinha(e.target.value)}
                  className="text-[11px] font-medium px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-none"
                >
                  <option value="TODOS">Todas as Linhas</option>
                  {LINHAS_ARMAZEM_PRESET.map(l => (
                    <option key={l} value={l}>{l.split('—')[0].trim()}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Lista dos Checklists */}
            <div className="space-y-2 max-h-[560px] overflow-y-auto pr-1">
              {checklistsFiltrados.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                  Nenhum checklist de limpeza encontrado com os filtros selecionados.
                </div>
              ) : (
                checklistsFiltrados.map(chk => {
                  const prog = ChecklistLimpezaService.calcularProgresso(chk);
                  const isSelected = chk.id === checklistAtivo?.id;

                  return (
                    <div
                      key={chk.id}
                      onClick={() => setSelectedChecklistId(chk.id)}
                      className={`p-3.5 rounded-xl border transition-all cursor-pointer text-left ${
                        isSelected
                          ? 'border-teal-500 bg-teal-50/60 dark:bg-teal-950/40 shadow-xs ring-1 ring-teal-500/30'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                          {chk.linha}
                        </span>
                        {renderStatusBadge(chk.status)}
                      </div>

                      <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="flex items-center gap-1 font-medium">
                          <Calendar size={12} />
                          {chk.dataExecucao.split('-').reverse().join('/')}
                        </span>
                        <span className="flex items-center gap-1 font-medium">
                          <Clock size={12} />
                          {chk.horarioInicio} {chk.horarioConclusao ? `às ${chk.horarioConclusao}` : ''}
                        </span>
                      </div>

                      <div className="mt-1 text-[11px] text-slate-600 dark:text-slate-300 truncate">
                        Resp.: <strong className="font-semibold">{chk.responsavelLimpeza}</strong>
                      </div>

                      {/* Progresso visual */}
                      <div className="mt-2 flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              prog.porcentagem === 100
                                ? 'bg-emerald-500'
                                : chk.status === 'REPROVADO'
                                ? 'bg-rose-500'
                                : 'bg-teal-500'
                            }`}
                            style={{ width: `${prog.porcentagem}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-mono font-bold text-slate-500 dark:text-slate-400">
                          {prog.concluidas}/8
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Painel Direito: Execução e Detalhes do Checklist Ativo */}
        <div className="lg:col-span-8 space-y-5">
          {checklistAtivo ? (
            <>
              {/* Card de Identificação e Progresso Geral */}
              <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold text-teal-600 dark:text-teal-400 uppercase">
                        {checklistAtivo.id}
                      </span>
                      {renderStatusBadge(checklistAtivo.status)}
                    </div>
                    <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100 mt-1">
                      {checklistAtivo.linha}
                    </h3>
                  </div>

                  <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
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
                        <strong className="font-mono">{checklistAtivo.horarioConclusao}</strong>
                      </div>
                    )}
                    <div>
                      <span className="block text-[10px] uppercase font-bold text-slate-400">Responsável</span>
                      <strong className="font-semibold">{checklistAtivo.responsavelLimpeza}</strong>
                    </div>
                  </div>
                </div>

                {/* Barra de Progresso das 8 Etapas */}
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                      <ClipboardCheck size={14} className="text-teal-600" />
                      Progresso Operacional
                    </span>
                    <span className="font-mono font-extrabold text-teal-600 dark:text-teal-400">
                      {progresso?.concluidas} de 8 etapas ({progresso?.porcentagem}%)
                    </span>
                  </div>

                  <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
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

                {/* Alerta de Pendências (quando houver) */}
                {progresso && progresso.pendencias.length > 0 && checklistAtivo.status !== 'APROVADO' && (
                  <div className="p-3.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 text-amber-800 dark:text-amber-200 text-xs space-y-1">
                    <div className="font-bold flex items-center gap-1.5">
                      <AlertTriangle size={14} className="text-amber-600" />
                      Pendências para liberação da linha ({progresso.pendencias.length}):
                    </div>
                    <ul className="list-disc pl-5 space-y-0.5 text-[11px] text-amber-900 dark:text-amber-300 font-medium">
                      {progresso.pendencias.map((pen, idx) => (
                        <li key={idx}>{pen}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* As 8 Etapas do Checklist na Ordem Oficial */}
              <div className="space-y-3">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5 px-1">
                  <Layers size={14} />
                  Etapas do Checklist (1 a 8)
                </h4>

                {ETAPAS_LIMPEZA_CONFIG.map(etapaDef => {
                  const reg = checklistAtivo.etapas[etapaDef.numero];
                  const isConcluida = Boolean(reg?.concluida);
                  const isEtapaFoto = etapaDef.fotoObrigatoria;
                  const temFoto = Boolean(reg?.foto?.url);

                  return (
                    <div
                      key={etapaDef.numero}
                      className={`p-4 rounded-2xl border transition-all ${
                        isConcluida
                          ? 'border-emerald-200/90 dark:border-emerald-900/60 bg-emerald-50/20 dark:bg-emerald-950/10'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        {/* Indicador de Número e Título */}
                        <div className="flex items-start gap-3">
                          <div
                            className={`w-7 h-7 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${
                              isConcluida
                                ? 'bg-emerald-600 text-white shadow-xs'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {isConcluida ? <CheckCircle2 size={16} /> : etapaDef.numero}
                          </div>

                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h5 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                                {etapaDef.numero}. {etapaDef.titulo}
                              </h5>

                              {etapaDef.fotoObrigatoria && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300 border border-teal-300 dark:border-teal-800">
                                  <Camera size={11} /> Foto Obrigatória
                                </span>
                              )}

                              {etapaDef.numero === 8 && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 border border-purple-300 dark:border-purple-800">
                                  <ShieldCheck size={11} /> Aprovação do Filipe
                                </span>
                              )}
                            </div>

                            <p className="text-xs text-slate-600 dark:text-slate-400">
                              {etapaDef.descricao}
                            </p>

                            {/* Informações da Conclusão */}
                            {isConcluida && reg?.dataHoraConclusao && (
                              <div className="flex items-center gap-3 pt-1 text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                                <span>Concluído por: <strong>{reg.responsavel || checklistAtivo.responsavelLimpeza}</strong></span>
                                <span>•</span>
                                <span>{new Date(reg.dataHoraConclusao).toLocaleString('pt-BR')}</span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Ações da Etapa */}
                        <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                          {/* Botão de Check para Etapas sem Foto Obrigatória (1 e 2) */}
                          {!isEtapaFoto && etapaDef.numero !== 8 && (
                            <button
                              type="button"
                              onClick={() => handleToggleEtapaCheck(etapaDef.numero, isConcluida)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                isConcluida
                                  ? 'bg-emerald-600 text-white shadow-xs hover:bg-emerald-700'
                                  : 'border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-750'
                              }`}
                            >
                              <CheckCircle2 size={14} />
                              <span>{isConcluida ? 'Concluído' : 'Marcar Concluído'}</span>
                            </button>
                          )}

                          {/* Seção de Foto Obrigatória (Etapas 3 a 7) */}
                          {isEtapaFoto && (
                            <div className="flex items-center gap-2">
                              {/* Input invisível de arquivo */}
                              <input
                                type="file"
                                accept="image/*"
                                capture="environment"
                                ref={el => {
                                  fileInputRefs.current[etapaDef.numero] = el;
                                }}
                                onChange={e => {
                                  const file = e.target.files?.[0];
                                  if (file) handleUploadFotoEtapa(etapaDef.numero, file);
                                }}
                                className="hidden"
                              />

                              {temFoto && reg?.foto ? (
                                <div className="flex items-center gap-2">
                                  {/* Thumbnail com clique para ampliar */}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setFotoVisualizando({
                                        url: reg.foto!.url,
                                        titulo: `${etapaDef.numero}. ${etapaDef.titulo}`,
                                        dataHora: reg.foto!.enviadoEm
                                      })
                                    }
                                    className="group relative w-11 h-11 rounded-xl overflow-hidden border border-teal-500/50 shadow-xs hover:scale-105 transition-all cursor-pointer"
                                    title="Clique para visualizar a foto em tamanho expandido"
                                  >
                                    <img
                                      src={reg.foto.url}
                                      alt={etapaDef.titulo}
                                      className="w-full h-full object-cover"
                                    />
                                    <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                                      <Eye size={16} className="text-white" />
                                    </div>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => fileInputRefs.current[etapaDef.numero]?.click()}
                                    className="px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer"
                                    title="Substituir foto"
                                  >
                                    Trocar Foto
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => fileInputRefs.current[etapaDef.numero]?.click()}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow-xs transition-all cursor-pointer"
                                >
                                  <Camera size={14} />
                                  <span>Anexar Foto</span>
                                </button>
                              )}
                            </div>
                          )}

                          {/* Etapa 8: Check do Responsável pela Limpeza */}
                          {etapaDef.numero === 8 && (
                            <button
                              type="button"
                              onClick={() => handleToggleEtapaCheck(8, isConcluida)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                isConcluida
                                  ? 'bg-emerald-600 text-white shadow-xs'
                                  : 'border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              <CheckCircle2 size={14} />
                              <span>{isConcluida ? 'Limpeza Concluída' : 'Confirmar Limpeza'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* PAINEL DE CONFERÊNCIA E APROVAÇÃO DO FILIPE */}
              <div className="p-5 rounded-2xl border-2 border-teal-300 dark:border-teal-800 bg-gradient-to-br from-teal-50/70 via-white to-slate-50 dark:from-teal-950/30 dark:via-slate-900/90 dark:to-slate-900 shadow-sm space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2.5 rounded-xl bg-teal-600 text-white shadow-xs">
                      <ShieldCheck size={20} />
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-slate-900 dark:text-slate-100 uppercase tracking-wide">
                        Conferência e Aprovação Final — Filipe
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Inspeção de qualidade e autorização de reinício das operações na linha.
                      </p>
                    </div>
                  </div>

                  {checklistAtivo.aprovacaoFinal && (
                    <div className="text-right">
                      {checklistAtivo.aprovacaoFinal.decisao === 'APROVADO' ? (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300">
                          <CheckCircle2 size={14} /> Aprovado por {checklistAtivo.aprovacaoFinal.nomeAprovador}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-300">
                          <XCircle size={14} /> Correção Solicitada por {checklistAtivo.aprovacaoFinal.nomeAprovador}
                        </span>
                      )}
                      <span className="block text-[10px] text-slate-400 mt-0.5">
                        {new Date(checklistAtivo.aprovacaoFinal.dataHora).toLocaleString('pt-BR')}
                      </span>
                    </div>
                  )}
                </div>

                {/* Exibição do Parecer Existente */}
                {checklistAtivo.aprovacaoFinal?.parecer && (
                  <div className="p-3.5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs">
                    <strong className="block text-slate-700 dark:text-slate-300 mb-1">
                      Parecer Registrado por {checklistAtivo.aprovacaoFinal.nomeAprovador}:
                    </strong>
                    <p className="text-slate-600 dark:text-slate-300 font-medium whitespace-pre-wrap">
                      {checklistAtivo.aprovacaoFinal.parecer}
                    </p>
                  </div>
                )}

                {/* Área de Avaliação (quando não aprovado ou permitindo nova avaliação) */}
                <div className="space-y-3 pt-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Aprovador Responsável
                      </label>
                      <input
                        type="text"
                        value={nomeAprovador}
                        onChange={e => setNomeAprovador(e.target.value)}
                        placeholder="Nome do aprovador"
                        className="w-full text-xs px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:border-teal-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Horário da Conferência
                      </label>
                      <input
                        type="text"
                        disabled
                        value={new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                        className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/60 text-slate-500 font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Parecer de Liberação ou Apontamento de Correções
                    </label>
                    <textarea
                      rows={2}
                      value={parecerFilipe}
                      onChange={e => setParecerFilipe(e.target.value)}
                      placeholder="Descreva o parecer técnico da inspeção ou aponte ressalvas para correção..."
                      className="w-full text-xs px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:border-teal-500"
                    />
                  </div>

                  {/* Ações de Aprovação / Reprovação */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <button
                      type="button"
                      onClick={handleSolicitarCorrecaoPorFilipe}
                      className="px-4 py-2 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/40 text-rose-700 dark:text-rose-300 text-xs font-bold transition-all cursor-pointer"
                    >
                      Solicitar Correção / Apontar Ressalva
                    </button>

                    <button
                      type="button"
                      disabled={!submissaoStatus.pode}
                      onClick={handleAprovarPorFilipe}
                      className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-black shadow-md shadow-emerald-600/20 transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {submissaoStatus.pode
                        ? 'Aprovar e Liberar Linha (Filipe)'
                        : 'Aprovação Bloqueada (Pendências nas Etapas 1 a 7)'}
                    </button>
                  </div>
                </div>
              </div>

              {/* HISTÓRICO COMPLETO DE CONFIRMAÇÕES E RESSALVAS */}
              <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 shadow-xs space-y-3">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <History size={14} className="text-teal-600" />
                  Histórico de Auditoria e Confirmações ({checklistAtivo.historico.length})
                </h4>

                <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                  {checklistAtivo.historico.map(evt => (
                    <div
                      key={evt.id}
                      className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-xs flex items-start justify-between gap-3"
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

                      <span className="text-[10px] font-mono text-slate-400 shrink-0">
                        {new Date(evt.dataHora).toLocaleString('pt-BR')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="p-12 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 space-y-3">
              <ClipboardCheck size={36} className="mx-auto text-teal-600" />
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                Nenhum checklist de limpeza selecionado
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Crie um novo checklist para registrar a limpeza da moega, pé do elevador e batedores ou selecione um registro ao lado.
              </p>
              <button
                type="button"
                onClick={() => setIsNovoModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold cursor-pointer"
              >
                <Plus size={15} /> Novo Checklist
              </button>
            </div>
          )}
        </div>
      </div>

      {/* MODAL: NOVO CHECKLIST DE LIMPEZA */}
      {isNovoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in">
          <div className="relative w-full max-w-md p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl space-y-4">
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
                <X size={18} />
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
                  className="w-full text-xs px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:border-teal-500"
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
                    className="w-full text-xs px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:border-teal-500"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Responsável pela Limpeza *
                </label>
                <input
                  type="text"
                  required
                  value={novoResponsavel}
                  onChange={e => setNovoResponsavel(e.target.value)}
                  placeholder="Nome do colaborador responsável"
                  className="w-full text-xs px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:border-teal-500"
                />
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
                    className="w-full text-xs px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:border-teal-500"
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
                    className="w-full text-xs px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:border-teal-500"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsNovoModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow-md shadow-teal-600/20 cursor-pointer"
                >
                  Iniciar Checklist
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL LIGHTBOX: VISUALIZADOR DE FOTO EM TAMANHO EXPANDIDO */}
      {fotoVisualizando && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs animate-in fade-in">
          <div className="relative w-full max-w-2xl p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-3">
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
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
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
    </div>
  );
};
