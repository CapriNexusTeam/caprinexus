import React, { useState, useEffect, useMemo } from 'react';
import { OsStatusGiroflex } from '../../manutencao/OsStatusGiroflex';
import { 
  Wrench, 
  Clock, 
  User, 
  Building2, 
  CheckCircle2, 
  Layers, 
  ShieldAlert, 
  Calendar,
  ChevronDown,
  Flame,
  Settings,
  QrCode,
  Check,
  AlertCircle
} from 'lucide-react';
import { 
  OrdemServico, 
  OsDepartment, 
  OsMaintenanceType,
  OsMaterialItem
} from '../types';
import { useAuth } from '../../../context/AuthContext';
import { useNotify } from '../../../context/NotificationContext';
import { manutencaoService, TIPOS_MANUTENCAO_PADRAO } from '../../../services/manutencaoService';
import { useFirestoreCollection } from '../../../hooks/useFirestoreCollection';
import { AssetRecord, SetorPatrimonial } from '../../inventarioPatrimonial/types';
import { DEFAULT_SETORES_PATRIMONIAIS, DEFAULT_ASSET_RECORDS } from '../../inventarioPatrimonial/mockData';
import { GerenciarTiposManutencaoModal } from '../components/GerenciarTiposManutencaoModal';

interface OsAberturaTabProps {
  initialAtivoTag?: string;
  onSuccessNavigate?: (numeroOs: number) => void;
  isModal?: boolean;
  onClose?: () => void;
}

/**
 * Remove qualquer tag ou código entre colchetes/parênteses (ex: "Administrativo e Escritórios [ADM]" -> "Administrativo e Escritórios")
 */
function formatSectorName(name?: string | null): string {
  if (!name) return '';
  return name.replace(/\s*\[.*?\]\s*/g, '').replace(/\s*\(.*?\)\s*/g, '').trim();
}

/**
 * Normaliza strings removendo acentuações, caracteres especiais e espaços extras
 */
function normalizeText(str?: string | null): string {
  if (!str) return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[_\-\/\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

/**
 * Função utilitária para verificar se um ativo do inventário pertence ao setor selecionado
 * com suporte completo a normalização sem acentos e busca flexível por código/ID/nome/ambiente
 */
function matchesSector(asset: AssetRecord, setor: SetorPatrimonial): boolean {
  const sId = normalizeText(setor.id);
  const sNome = normalizeText(setor.nome);
  const sNomeClean = normalizeText(formatSectorName(setor.nome));
  const sCod = normalizeText(setor.codigo);

  const aMacro = normalizeText(asset.macroArea);
  const aSetor = normalizeText(asset.setor);
  const aRoom = normalizeText(asset.room);
  const aDesc = normalizeText(asset.description);

  // 1. Correspondência direta de ID, Código ou Nome
  if (sId && (aMacro === sId || aSetor === sId)) return true;
  if (sCod && (aMacro === sCod || aSetor === sCod)) return true;
  if (sNome && (aSetor === sNome || aMacro === sNome)) return true;
  if (sNomeClean && (aSetor === sNomeClean || aMacro === sNomeClean)) return true;

  // 2. Correspondência cruzada por substring
  if (sNomeClean) {
    if (aMacro && (aMacro.includes(sNomeClean) || sNomeClean.includes(aMacro))) return true;
    if (aSetor && (aSetor.includes(sNomeClean) || sNomeClean.includes(aSetor))) return true;
  }
  if (sNome) {
    if (aMacro && (aMacro.includes(sNome) || sNome.includes(aMacro))) return true;
    if (aSetor && (aSetor.includes(sNome) || sNome.includes(aSetor))) return true;
  }
  if (sId) {
    if (aMacro && (aMacro.includes(sId) || sId.includes(aMacro))) return true;
    if (aSetor && (aSetor.includes(sId) || sId.includes(aSetor))) return true;
  }

  // 3. Correspondência por palavras-chave relevantes
  const stopWords = ['PARA', 'COM', 'DAS', 'DOS', 'SALA', 'AREA', 'SETOR', 'MATRIZ', 'CAPRICORNIO'];
  const sectorKeywords = [sId, sNomeClean, sNome]
    .join(' ')
    .split(' ')
    .filter(w => w.length >= 4 && !stopWords.includes(w));

  for (const kw of sectorKeywords) {
    if (aMacro.includes(kw) || aSetor.includes(kw)) {
      return true;
    }
  }

  // 4. Correspondência com a lista de ambientes/salas do setor
  if (setor.ambientes && Array.isArray(setor.ambientes)) {
    for (const amb of setor.ambientes) {
      const normAmb = normalizeText(amb);
      if (!normAmb) continue;
      if (aRoom && (aRoom.includes(normAmb) || normAmb.includes(aRoom))) return true;

      const ambKeywords = normAmb.split(' ').filter(w => w.length >= 5 && !stopWords.includes(w));
      for (const ak of ambKeywords) {
        if (aRoom.includes(ak) || aDesc.includes(ak)) return true;
      }
    }
  }

  return false;
}

export const OsAberturaTab: React.FC<OsAberturaTabProps> = ({
  initialAtivoTag,
  onSuccessNavigate,
  isModal = false,
  onClose
}) => {
  const { user } = useAuth();
  const { notify } = useNotify();

  // Verifica se o usuário logado possui privilégios de administrador
  const isAdmin = user?.role === 'admin';

  // 1. Busca oficial dos Setores cadastrados no Registro Patrimonial (sincronizado em tempo real com fallback)
  const { data: rawSetores, loading: setoresLoading } = useFirestoreCollection<SetorPatrimonial>('setores_patrimoniais', {
    orderByField: 'nome',
    orderDirection: 'asc',
    initialData: DEFAULT_SETORES_PATRIMONIAIS
  });

  const setores = useMemo(() => {
    let deletedSectorIds: string[] = [];
    try {
      const raw = typeof window !== 'undefined' ? localStorage.getItem('talos_patrimonio_deleted_setores') : null;
      if (raw) deletedSectorIds = JSON.parse(raw);
    } catch {}

    const isCleared = typeof window !== 'undefined' && localStorage.getItem('talos_cleared_setores_patrimoniais') === 'true';
    if (isCleared) return [];

    const baseList = (rawSetores && rawSetores.length > 0)
      ? rawSetores
      : DEFAULT_SETORES_PATRIMONIAIS;

    return baseList.filter(s => !deletedSectorIds.includes(s.id));
  }, [rawSetores]);

  // 2. Busca oficial dos Ativos cadastrados no Registro Patrimonial
  const { data: rawAtivos, loading: ativosLoading } = useFirestoreCollection<AssetRecord>('inventario_patrimonial', {
    orderByField: 'tag',
    orderDirection: 'asc',
    initialData: []
  });

  const ativos = useMemo(() => {
    return rawAtivos || [];
  }, [rawAtivos]);

  // 3. Número sequencial automático da O.S (mantido internamente sem exibição visual obrigatória)
  const [proximoNumero, setProximoNumero] = useState<number>(() => manutencaoService.getProximoNumeroOs());

  useEffect(() => {
    manutencaoService.fetchUltimoNumeroOsFirestore().then(nextNum => {
      setProximoNumero(nextNum);
    });
  }, []);

  const numeroFormatado = useMemo(() => {
    return manutencaoService.formatarNumeroOs(proximoNumero);
  }, [proximoNumero]);

  // 4. Estados dos Campos do Formulário
  const [selectedSetorId, setSelectedSetorId] = useState<string>('');
  const [selectedAtivo, setSelectedAtivo] = useState<AssetRecord | null>(null);
  const [equipamento, setEquipamento] = useState<string>('');
  
  // Tipos de Manutenção (Carregados do Firestore com fallback aos 7 padrões oficiais)
  const [tiposManutencao, setTiposManutencao] = useState<string[]>(TIPOS_MANUTENCAO_PADRAO);
  const [tipoManutencao, setTipoManutencao] = useState<string>('Corretiva');
  const [isGerenciarTiposOpen, setIsGerenciarTiposOpen] = useState<boolean>(false);

  useEffect(() => {
    manutencaoService.fetchTiposManutencao().then(list => {
      if (list && list.length > 0) {
        setTiposManutencao(list);
      }
    });
  }, []);

  // Máquina Parada & Descrição da Ocorrência
  const [maquinaParada, setMaquinaParada] = useState<boolean>(false);
  const [descricao, setDescricao] = useState<string>('');
  const [isQrLocked, setIsQrLocked] = useState<boolean>(false);

  // Controle de Interface e Submissão
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [touched, setTouched] = useState<boolean>(false);

  // Data e hora atual para o cabeçalho
  const [dataHoraAtual, setDataHoraAtual] = useState<string>('');
  useEffect(() => {
    const now = new Date();
    setDataHoraAtual(
      now.toLocaleDateString('pt-BR') + ' às ' + now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    );
  }, []);

  const usuarioLogado = user?.username || user?.email?.split('@')[0] || 'Operador TALOS';

  // Objeto do Setor atualmente selecionado
  const currentSetorObj = useMemo(() => {
    if (!selectedSetorId) return null;
    return setores.find(s => (s.id && s.id === selectedSetorId) || (s.nome && s.nome === selectedSetorId)) || null;
  }, [setores, selectedSetorId]);

  // Lista de Ativos filtrados única e exclusivamente pelo setor selecionado
  const ativosDoSetor = useMemo(() => {
    if (!currentSetorObj) return [];
    return ativos.filter(a => matchesSector(a, currentSetorObj));
  }, [ativos, currentSetorObj]);

  // Pré-seleção de ativo via QR Code ou TAG inicial (Fluxo Mobile Ágil)
  useEffect(() => {
    if (initialAtivoTag && ativos.length > 0) {
      const cleanTag = initialAtivoTag.trim().toLowerCase();
      const match = ativos.find(a => 
        (a.tag || '').trim().toLowerCase() === cleanTag ||
        (a.id || '').trim().toLowerCase() === cleanTag ||
        ((a as any).codigo && String((a as any).codigo).trim().toLowerCase() === cleanTag)
      );
      if (match) {
        setSelectedAtivo(match);
        setEquipamento(`[${match.tag}] ${match.description}`);
        setIsQrLocked(true);
        
        // Localiza e seleciona automaticamente o setor correspondente
        let foundSectorId = '';
        if (setores.length > 0) {
          const found = setores.find(s => matchesSector(match, s));
          if (found) {
            foundSectorId = found.id || found.nome;
          }
        }
        if (!foundSectorId) {
          foundSectorId = match.macroArea || match.setor || (setores[0]?.id || 'GERAL');
        }
        setSelectedSetorId(foundSectorId);
      }
    }
  }, [initialAtivoTag, ativos, setores]);

  // Handler de alteração do Setor
  const handleSetorChange = (newSetorIdOrNome: string) => {
    setSelectedSetorId(newSetorIdOrNome);
    setSelectedAtivo(null);
    setEquipamento('');
  };

  // Handler de seleção de Ativo no dropdown
  const handleSelectAtivo = (assetTagOrId: string) => {
    if (!assetTagOrId) {
      setSelectedAtivo(null);
      setEquipamento('');
      return;
    }

    const match = ativos.find(a => a.tag === assetTagOrId || a.id === assetTagOrId);
    if (match) {
      setSelectedAtivo(match);
      setEquipamento(`[${match.tag}] ${match.description}`);
    } else {
      setSelectedAtivo(null);
      setEquipamento('');
    }
  };

  // Limpeza Completa dos Campos
  const handleResetForm = () => {
    setSelectedSetorId('');
    setSelectedAtivo(null);
    setEquipamento('');
    setTipoManutencao('Corretiva');
    setMaquinaParada(false);
    setDescricao('');
    setIsQrLocked(false);
    setTouched(false);
    notify.info({ title: 'Formulário Limpo', message: 'Todos os campos foram resetados.' });
  };

  // Submissão da Abertura de O.S
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);

    if (!selectedSetorId) {
      notify.warning({ title: 'Campo Obrigatório', message: 'Selecione o Departamento ou Setor.' });
      return;
    }

    if (!selectedAtivo || !equipamento.trim()) {
      notify.warning({ title: 'Campo Obrigatório', message: 'Selecione o Equipamento / Máquina cadastrado neste setor.' });
      return;
    }

    if (!descricao.trim()) {
      notify.warning({ title: 'Campo Obrigatório', message: 'Descreva a ocorrência observada.' });
      return;
    }

    setIsSubmitting(true);
    try {
      const todayYmd = new Date().toISOString().split('T')[0];
      const setorNome = currentSetorObj?.nome ? formatSectorName(currentSetorObj.nome) : formatSectorName(selectedSetorId);

      const novaOS = await manutencaoService.criarOrdem({
        numeroOSFormatado: numeroFormatado,
        setor: setorNome,
        departamento: setorNome as OsDepartment,
        equipamento: equipamento.trim(),
        equipamentoTag: selectedAtivo?.tag || undefined,
        ativoId: selectedAtivo?.id || undefined,
        ativoTag: selectedAtivo?.tag || undefined,
        ativoDescricao: selectedAtivo?.description || undefined,
        tipoManutencao: tipoManutencao as OsMaintenanceType,
        prioridade: maquinaParada ? 'Alta' : 'Média',
        maquinaParada: maquinaParada,
        descricao: descricao.trim(),
        descricaoOcorrencia: descricao.trim(),
        abertoPor: usuarioLogado,
        solicitante: usuarioLogado,
        dataAbertura: todayYmd,
        status: 'ABERTA',
        custo: 0,
        custoPecas: 0,
        custoMaoDeObra: 0,
        custoTerceiros: 0,
        tempoParadaHoras: 0,
        pecasRequisitadas: [],
        pecasUtilizadas: []
      });

      notify.success({
        title: 'O.S Aberta com Sucesso!',
        message: `A Ordem de Serviço ${novaOS.numeroOSFormatado || numeroFormatado} foi registrada com sucesso.`
      });

      setProximoNumero(prev => prev + 1);

      if (onSuccessNavigate) {
        onSuccessNavigate(novaOS.numeroOs);
      } else if (onClose) {
        onClose();
      } else {
        handleResetForm();
      }
    } catch (err: any) {
      console.error('Erro ao abrir O.S:', err);
      notify.error({
        title: 'Falha ao Abrir O.S',
        message: err?.message || 'Não foi possível gravar a O.S no banco de dados.'
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={`w-full max-w-4xl lg:max-w-5xl mx-auto ${isModal ? '' : 'p-3 sm:p-5'}`}>
      
      {/* FORMULÁRIO PRINCIPAL EXPANDIDO */}
      <form 
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-7 md:p-8 shadow-2xl space-y-6"
      >
        
        {/* CABEÇALHO UNIFICADO EM LINHA ÚNICA (SEM F_13) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-600/10 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 rounded-2xl border border-blue-500/20 shrink-0">
              <Wrench size={22} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight">
                  Abertura de Ordem de Serviço
                </h2>
                <OsStatusGiroflex
                  status="ABERTA"
                  maquinaParada={maquinaParada}
                  labelOverride={maquinaParada ? 'Abertura Crítica (Parada de Máquina)' : 'Nova Abertura (ABERTA)'}
                />
                <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">•</span>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Registro oficial para manutenção corretiva, preventiva e predial
                </p>
              </div>
            </div>
          </div>

          {/* Data e Operador Logado */}
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 shrink-0 self-end sm:self-center">
            <span className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-xl font-medium text-slate-700 dark:text-slate-300">
              <Calendar size={13} className="text-blue-500" />
              {dataHoraAtual ? dataHoraAtual.split(' às ')[0] : 'Hoje'}
            </span>
            <span className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-xl font-bold text-slate-700 dark:text-slate-300">
              <User size={13} className="text-blue-500" />
              {usuarioLogado}
            </span>
          </div>
        </div>

        {/* 1. SEÇÃO DE ATIVO / EQUIPAMENTO (MODO QR CODE TRAVADO OU SELEÇÃO MANUAL) */}
        {isQrLocked && selectedAtivo ? (
          <div className="p-4 sm:p-5 rounded-2xl bg-blue-50/70 dark:bg-slate-800/90 border border-blue-200 dark:border-slate-700 space-y-3 animate-fade-in shadow-sm">
            <div className="flex items-center justify-between border-b border-blue-200/80 dark:border-slate-700/80 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <QrCode size={18} />
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-blue-700 dark:text-blue-400 block">
                    Ativo Identificado via QR Code (Preenchimento Automático)
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Dados técnicos vinculados diretamente ao Registro Patrimonial
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsQrLocked(false)}
                className="text-[11px] font-bold text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 underline cursor-pointer"
              >
                Trocar equipamento
              </button>
            </div>

            {/* Informações Estruturadas do Ativo e da Solicitação */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              <div className="bg-white dark:bg-slate-900/90 p-3 rounded-xl border border-slate-200 dark:border-slate-750">
                <span className="text-[9px] font-bold uppercase text-slate-400 block mb-0.5">TAG do Ativo</span>
                <span className="font-mono font-black text-blue-600 dark:text-blue-400 text-sm">
                  {selectedAtivo.tag}
                </span>
              </div>

              <div className="bg-white dark:bg-slate-900/90 p-3 rounded-xl border border-slate-200 dark:border-slate-750">
                <span className="text-[9px] font-bold uppercase text-slate-400 block mb-0.5">Nome do Equipamento</span>
                <span className="font-bold text-slate-900 dark:text-slate-100 truncate block">
                  {selectedAtivo.description}
                </span>
              </div>

              <div className="bg-white dark:bg-slate-900/90 p-3 rounded-xl border border-slate-200 dark:border-slate-750">
                <span className="text-[9px] font-bold uppercase text-slate-400 block mb-0.5">Marca e Modelo</span>
                <span className="font-semibold text-slate-700 dark:text-slate-300 truncate block">
                  {selectedAtivo.manufacturer || 'N/A'} {selectedAtivo.model ? `• ${selectedAtivo.model}` : ''}
                </span>
              </div>

              <div className="bg-white dark:bg-slate-900/90 p-3 rounded-xl border border-slate-200 dark:border-slate-750">
                <span className="text-[9px] font-bold uppercase text-slate-400 block mb-0.5">Setor e Localização</span>
                <span className="font-semibold text-slate-700 dark:text-slate-300 truncate block">
                  {formatSectorName(currentSetorObj?.nome || selectedSetorId || selectedAtivo.macroArea || selectedAtivo.setor)} {selectedAtivo.room ? `• ${selectedAtivo.room}` : ''}
                </span>
              </div>
            </div>
          </div>
        ) : (
          /* 1. SEÇÃO DE LOCALIZAÇÃO E ATIVO: 2 COLUNAS LADO A LADO */
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            
            {/* COLUNA 1: DEPARTAMENTO OU SETOR */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                Departamento ou Setor <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Building2 className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4 pointer-events-none" />
                <select
                  value={selectedSetorId}
                  onChange={(e) => handleSetorChange(e.target.value)}
                  className={`w-full pl-10 pr-9 py-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none transition-colors appearance-none cursor-pointer ${
                    touched && !selectedSetorId ? 'border-rose-500 ring-2 ring-rose-500/20' : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <option value="">
                    {setoresLoading ? 'Carregando setores...' : 'Selecione o Departamento ou Setor...'}
                  </option>
                  {setores.map((s) => (
                    <option key={s.id || s.nome} value={s.id || s.nome}>
                      {formatSectorName(s.nome)}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4 pointer-events-none" />
              </div>
              <span className="text-[10px] text-slate-400 mt-1 block">
                {setores.length > 0 
                  ? `${setores.length} setores oficiais cadastrados no Registro Patrimonial.`
                  : 'Nenhum setor cadastrado no Registro Patrimonial.'}
              </span>
            </div>

            {/* COLUNA 2: EQUIPAMENTO / MÁQUINA (APENAS ATIVOS DO SETOR SELECIONADO - DIGITAÇÃO LIVRE REMOVIDA) */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                Equipamento / Máquina <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Layers className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4 pointer-events-none" />
                <select
                  value={selectedAtivo?.tag || selectedAtivo?.id || ''}
                  onChange={(e) => handleSelectAtivo(e.target.value)}
                  disabled={!selectedSetorId}
                  className={`w-full pl-10 pr-9 py-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none transition-colors appearance-none cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                    touched && !selectedAtivo ? 'border-rose-500 ring-2 ring-rose-500/20' : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {!selectedSetorId ? (
                    <option value="">Selecione o setor primeiro...</option>
                  ) : ativosDoSetor.length === 0 ? (
                    <option value="">Nenhum equipamento cadastrado neste setor</option>
                  ) : (
                    <>
                      <option value="">Selecione o equipamento deste setor...</option>
                      {ativosDoSetor.map((a) => (
                        <option key={a.id || a.tag} value={a.tag || a.id}>
                          [{a.tag || 'S/TAG'}] {a.description} {a.model ? `• ${a.model}` : ''}
                        </option>
                      ))}
                    </>
                  )}
                </select>
                <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4 pointer-events-none" />
              </div>

              {/* Badge de Ativo Selecionado */}
              {selectedAtivo ? (
                <div className="mt-2 p-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 flex items-center justify-between text-xs animate-fade-in">
                  <div className="flex items-center gap-2 text-slate-800 dark:text-slate-200 truncate">
                    <span className="font-mono font-black bg-blue-600 text-white px-2 py-0.5 rounded text-[10px] shrink-0">
                      {selectedAtivo.tag}
                    </span>
                    <span className="font-semibold truncate">
                      {selectedAtivo.description}
                    </span>
                  </div>
                  <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 shrink-0 ml-2">
                    {selectedAtivo.status || 'ATIVO'}
                  </span>
                </div>
              ) : (
                <span className="text-[10px] text-slate-400 mt-1 block">
                  {selectedSetorId 
                    ? `${ativosDoSetor.length} máquinas/equipamentos disponíveis neste setor.`
                    : 'Selecione o departamento para carregar os equipamentos.'}
                </span>
              )}
            </div>
          </div>
        )}

        {/* 2. TIPO DE MANUTENÇÃO (7 TIPOS OFICIAIS + GESTÃO ADMINISTRATIVA) */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Wrench size={14} className="text-blue-500" />
              <span>Tipo de Manutenção</span> <span className="text-rose-500">*</span>
            </label>

            {/* Botão exclusivo para Administradores gerenciarem e adicionarem novos tipos */}
            {isAdmin && (
              <button
                type="button"
                onClick={() => setIsGerenciarTiposOpen(true)}
                className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:text-blue-700 hover:underline flex items-center gap-1 cursor-pointer"
                title="Adicionar ou editar tipos de manutenção (exclusivo para administradores)"
              >
                <Settings size={12} />
                <span>Gerenciar Tipos</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {tiposManutencao.map((t) => {
              const isSelected = tipoManutencao === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTipoManutencao(t)}
                  className={`py-2 px-3.5 rounded-xl border text-xs font-bold transition-all cursor-pointer text-center flex items-center justify-center gap-1.5 whitespace-nowrap shadow-xs ${
                    isSelected
                      ? 'bg-blue-600 text-white border-blue-600 shadow-md font-black ring-2 ring-blue-500/25'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-750 hover:border-blue-300'
                  }`}
                >
                  <span>{t}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. STATUS DO EQUIPAMENTO (MÁQUINA PARADA VS OPERANDO COM RESTRIÇÃO) */}
        <div className={`p-4 rounded-2xl border transition-all ${
          maquinaParada 
            ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-900/80 shadow-md shadow-rose-500/10' 
            : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/60'
        }`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                maquinaParada 
                  ? 'bg-rose-500 text-white shadow-md shadow-rose-500/30' 
                  : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
              }`}>
                <ShieldAlert size={20} />
              </div>
              <div>
                <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                  Status do Equipamento: A máquina está parada? <span className="text-rose-500">*</span>
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {maquinaParada
                    ? 'Classificação Crítica: Alta Prioridade / Intervenção Imediata.'
                    : 'Classificação Operacional: Prioridade Média / Manutenção sem parada total.'}
                </p>
              </div>
            </div>

            {/* Toggle Rápido: Sim — Máquina Parada vs Não — Operando com Restrição */}
            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center bg-white dark:bg-slate-900 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-700 shrink-0">
              <button
                type="button"
                onClick={() => setMaquinaParada(false)}
                className={`px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  !maquinaParada 
                    ? 'bg-blue-600 text-white shadow-sm font-black' 
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {!maquinaParada && <Check size={14} />}
                <span>Não — Operando com Restrição</span>
              </button>
              <button
                type="button"
                onClick={() => setMaquinaParada(true)}
                className={`px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  maquinaParada 
                    ? 'bg-rose-600 text-white shadow-sm font-black ring-2 ring-rose-500/30' 
                    : 'text-slate-500 dark:text-slate-400 hover:text-rose-600'
                }`}
              >
                {maquinaParada && <Flame size={14} className="animate-bounce" />}
                <span>Sim — Máquina Parada</span>
              </button>
            </div>
          </div>

          {maquinaParada && (
            <div className="mt-3 pt-2.5 border-t border-rose-200 dark:border-rose-900/40 flex items-center gap-2 text-rose-700 dark:text-rose-300 text-xs font-bold animate-fade-in">
              <Flame size={15} className="animate-bounce shrink-0 text-rose-500" />
              <span>ALERTA DE PRIORIDADE ALTA: Esta O.S será classificada para intervenção imediata da equipe técnica!</span>
            </div>
          )}
        </div>

        {/* 4. DESCRIÇÃO DA OCORRÊNCIA */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
            Descrição da Ocorrência <span className="text-rose-500">*</span>
          </label>
          <textarea
            rows={3}
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            placeholder="Descreva detalhadamente a ocorrência, anomalia observada ou sintomas do problema..."
            className={`w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none transition-colors ${
              touched && !descricao.trim() ? 'border-rose-500 ring-2 ring-rose-500/20' : 'border-slate-200 dark:border-slate-700'
            }`}
            required
          />
          <span className="text-[10px] text-slate-400 mt-1 block">
            Quanto mais detalhes você fornecer, mais rápido o diagnóstico e a separação de peças para o atendimento.
          </span>
        </div>

        {/* RODAPÉ COM AÇÕES PROFISSIONAIS (SEM FOGUETINHO) */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={isModal && onClose ? onClose : handleResetForm}
            className="px-4 py-2.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            {isModal ? 'Cancelar' : 'Limpar Formulário'}
          </button>

          <button
            type="submit"
            disabled={isSubmitting}
            className="px-6 py-2.5 text-xs sm:text-sm font-black text-white bg-blue-600 hover:bg-blue-700 active:scale-95 rounded-xl shadow-lg shadow-blue-500/20 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <Clock className="w-4 h-4 animate-spin" />
                <span>Gravando O.S...</span>
              </>
            ) : (
              <>
                <Wrench className="w-4 h-4" />
                <span>Abrir Ordem de Serviço</span>
              </>
            )}
          </button>
        </div>

      </form>

      {/* MODAL DE GESTÃO DE TIPOS DE MANUTENÇÃO (ADMINISTRATIVO) */}
      <GerenciarTiposManutencaoModal
        isOpen={isGerenciarTiposOpen}
        onClose={() => setIsGerenciarTiposOpen(false)}
        tiposAtuais={tiposManutencao}
        onTiposUpdated={(novos) => {
          setTiposManutencao(novos);
          if (!novos.includes(tipoManutencao) && novos.length > 0) {
            setTipoManutencao(novos[0]);
          }
        }}
      />
    </div>
  );
};
