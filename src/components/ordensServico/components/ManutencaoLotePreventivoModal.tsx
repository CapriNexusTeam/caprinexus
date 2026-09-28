// src/components/ordensServico/components/ManutencaoLotePreventivoModal.tsx
// Modal Oficial de Abertura de Preventivas em Lote (Pacotes Pré-Definidos de Equipamentos)

import React, { useState, useMemo } from 'react';
import { 
  X, 
  Layers, 
  Check, 
  Search, 
  Calendar, 
  Wrench, 
  Plus, 
  Trash2, 
  CheckSquare, 
  Square,
  Sparkles,
  ArrowRight,
  PackageCheck
} from 'lucide-react';
import { OrdemServico, PacotePreventiva, OsPriority } from '../types';
import { AssetRecord } from '../../inventarioPatrimonial/types';
import { INITIAL_EQUIPMENTS } from '../mockData';
import { manutencaoService } from '../../../services/manutencaoService';
import { useNotify } from '../../../context/NotificationContext';
import { useAuth } from '../../../context/AuthContext';

interface ManutencaoLotePreventivoModalProps {
  isOpen: boolean;
  onClose: () => void;
  ativosPatrimonio?: AssetRecord[];
  onSuccess?: (novasOrdens: OrdemServico[]) => void;
}

// Pacotes Padrão Homologados TALOS
const PACOTES_PADRAO: PacotePreventiva[] = [
  {
    id: 'pacote-compressores',
    nome: 'Compressores & Utilidades (Mensal)',
    descricao: 'Revisão e lubrificação mensal de compressores de ar e secador',
    setor: 'SALA_COMPRESSORES',
    ativoTags: ['CMP-01', 'CMP-02', 'SEC-01'],
    tituloRotina: 'Revisão Mensal da Central de Ar Comprimido',
    descricaoRotina: 'Verificação do nível de óleo lubrificante, limpeza dos filtros de ar, inspeção de purgas automáticas e teste de pressão do secador.',
    isCustom: false
  },
  {
    id: 'pacote-rebeneficio',
    nome: 'Linha de Rebenefício (Mensal)',
    descricao: 'Revisão mecânica das máquinas de rebenefício e seleção',
    setor: 'REBENEFICIO',
    ativoTags: ['PAD-01', 'DEN-01', 'DEN-02', 'CP-01'],
    tituloRotina: 'Revisão Preventiva da Linha de Rebenefício',
    descricaoRotina: 'Inspeção de correias, lubrificação de mancais e rolamentos, reaperto de contra-porcas e teste de rotação sob carga.',
    isCustom: false
  },
  {
    id: 'pacote-elevadores',
    nome: 'Elevadores de Canecas (Mensal)',
    descricao: 'Inspeção de canecas, correias transportadoras e motores de tração',
    setor: 'REBENEFICIO',
    ativoTags: ['ELE-01', 'ELE-02', 'ELE-03', 'ELE-04'],
    tituloRotina: 'Inspeção e Tencionamento de Elevadores',
    descricaoRotina: 'Verificação de alinhamento das correias, reaperto de canecas frouxas, lubrificação das caixas de rolamento e checagem de freio de contra-recuo.',
    isCustom: false
  },
  {
    id: 'pacote-balancas',
    nome: 'Balanças & Pesagem (Mensal)',
    descricao: 'Aferição de peso padrão e limpeza das células de carga',
    setor: 'RECEBIMENTO',
    ativoTags: ['BAL-01', 'BAL-02', 'BAL-03', 'BAL-04'],
    tituloRotina: 'Aferição e Calibração Mensal de Balanças',
    descricaoRotina: 'Checagem de aterramento, limpeza sob plataformas, aferição de linearidade com pesos-padrão e teste de repetibilidade.',
    isCustom: false
  },
  {
    id: 'pacote-ar-cond',
    nome: 'Climatizadores e Ares-Condicionados (Semestral)',
    descricao: 'Higienização e revisão química dos splits do complexo',
    setor: 'ADMINISTRATIVO',
    ativoTags: ['AC-01', 'AC-02', 'AC-03', 'AC-04', 'AC-05', 'AC-06', 'AC-07', 'AC-08'],
    tituloRotina: 'Revisão Preventiva de Climatização',
    descricaoRotina: 'Higienização química das serpentinas evaporadoras e condensadoras, teste de drenagem e medição da corrente nominal dos compressores.',
    isCustom: false
  }
];

const LOCAL_STORAGE_KEY_CUSTOM_PACKAGES = 'talos_preventivas_pacotes_custom_v1';

export const ManutencaoLotePreventivoModal: React.FC<ManutencaoLotePreventivoModalProps> = ({
  isOpen,
  onClose,
  ativosPatrimonio = [],
  onSuccess
}) => {
  const { notify } = useNotify();
  const { user } = useAuth();

  // Pacotes Disponíveis (Padrão + Customizados)
  const [customPacotes, setCustomPacotes] = useState<PacotePreventiva[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY_CUSTOM_PACKAGES);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const todosPacotes = useMemo(() => {
    return [...PACOTES_PADRAO, ...customPacotes];
  }, [customPacotes]);

  const [selectedPacoteId, setSelectedPacoteId] = useState<string | null>(null);

  // Lista unificada de equipamentos disponíveis (Patrimônio real ou catálogo padrão)
  const availableEquipments = useMemo(() => {
    if (ativosPatrimonio && ativosPatrimonio.length > 0) {
      return ativosPatrimonio.map(a => ({
        id: a.id,
        tag: a.tag || a.id,
        nome: a.description || `Ativo ${a.tag}`,
        setor: a.macroArea || a.setor || 'Geral',
        macroArea: a.macroArea,
        room: a.room,
        status: a.status || 'ATIVO'
      }));
    }
    // Fallback amigável de demonstração caso o banco de patrimônio esteja zerado
    return INITIAL_EQUIPMENTS.map(e => ({
      id: e.id,
      tag: e.tag,
      nome: e.nome,
      setor: e.departamento || e.setor || 'Geral',
      macroArea: e.setor,
      room: e.setor,
      status: 'ATIVO'
    }));
  }, [ativosPatrimonio]);

  // Filtros de seleção de equipamentos
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSectorFilter, setSelectedSectorFilter] = useState<string>('TODOS');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);

  // Parâmetros da O.S Preventiva
  const todayYmd = new Date().toISOString().split('T')[0];
  const [tituloRotina, setTituloRotina] = useState('Revisão Preventiva Periódica');
  const [descricaoRotina, setDescricaoRotina] = useState('Executar inspeção geral, limpeza técnica, lubrificação e checagem de fixações.');
  const [dataAbertura, setDataAbertura] = useState(todayYmd);
  const [responsavel, setResponsavel] = useState('Equipe Interna de Manutenção');
  const [prioridade, setPrioridade] = useState<OsPriority>('Média');

  // Estado de Criação de Novo Pacote Customizado
  const [isCreatingNewPackage, setIsCreatingNewPackage] = useState(false);
  const [novoPacoteNome, setNovoPacoteNome] = useState('');

  // Estado de Submissão
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resultadoLote, setResultadoLote] = useState<{
    total: number;
    primeiraOs: string;
    ultimaOs: string;
    ordens: OrdemServico[];
  } | null>(null);

  // Setores únicos para o filtro
  const setoresUnicos = useMemo(() => {
    const s = new Set<string>();
    availableEquipments.forEach(e => {
      if (e.setor) s.add(e.setor);
    });
    return Array.from(s).sort();
  }, [availableEquipments]);

  // Equipamentos filtrados para exibição
  const filteredEquipments = useMemo(() => {
    return availableEquipments.filter(e => {
      const matchSearch = !searchTerm.trim() || 
        e.tag.toLowerCase().includes(searchTerm.toLowerCase()) ||
        e.nome.toLowerCase().includes(searchTerm.toLowerCase());
      const matchSector = selectedSectorFilter === 'TODOS' || e.setor === selectedSectorFilter;
      return matchSearch && matchSector;
    });
  }, [availableEquipments, searchTerm, selectedSectorFilter]);

  // Aplicar Pacote Selecionado
  const handleSelectPacote = (pacote: PacotePreventiva) => {
    setSelectedPacoteId(pacote.id);
    if (pacote.tituloRotina) setTituloRotina(pacote.tituloRotina);
    if (pacote.descricaoRotina) setDescricaoRotina(pacote.descricaoRotina);
    
    // Seleciona as tags do pacote
    setSelectedTags(pacote.ativoTags);
  };

  // Toggle individual de tag
  const handleToggleTag = (tag: string) => {
    setSelectedTags(prev => 
      prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
    );
  };

  // Selecionar todos os visíveis
  const handleSelectAllVisible = () => {
    const visibleTags = filteredEquipments.map(e => e.tag);
    setSelectedTags(prev => Array.from(new Set([...prev, ...visibleTags])));
  };

  // Desmarcar todos os visíveis
  const handleDeselectAllVisible = () => {
    const visibleTagsSet = new Set(filteredEquipments.map(e => e.tag));
    setSelectedTags(prev => prev.filter(t => !visibleTagsSet.has(t)));
  };

  // Salvar Seleção Atual como Novo Pacote
  const handleSalvarNovoPacote = () => {
    if (!novoPacoteNome.trim()) {
      notify.warning('Informe um nome para o pacote.', 'Nome Obrigatório');
      return;
    }
    if (selectedTags.length === 0) {
      notify.warning('Selecione ao menos 1 equipamento para compor o pacote.', 'Nenhum Equipamento');
      return;
    }

    const novoPacote: PacotePreventiva = {
      id: `custom-pacote-${Date.now()}`,
      nome: novoPacoteNome.trim(),
      descricao: `${selectedTags.length} equipamentos selecionados`,
      ativoTags: [...selectedTags],
      tituloRotina,
      descricaoRotina,
      isCustom: true
    };

    const atualizados = [...customPacotes, novoPacote];
    setCustomPacotes(atualizados);
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY_CUSTOM_PACKAGES, JSON.stringify(atualizados));
    } catch (_) {}

    setSelectedPacoteId(novoPacote.id);
    setIsCreatingNewPackage(false);
    setNovoPacoteNome('');
    notify.success(`Pacote "${novoPacote.nome}" salvo com sucesso!`, 'Pacote Salvo');
  };

  // Excluir Pacote Customizado
  const handleDeleteCustomPacote = (e: React.MouseEvent, pacoteId: string) => {
    e.stopPropagation();
    const atualizados = customPacotes.filter(p => p.id !== pacoteId);
    setCustomPacotes(atualizados);
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY_CUSTOM_PACKAGES, JSON.stringify(atualizados));
    } catch (_) {}
    if (selectedPacoteId === pacoteId) {
      setSelectedPacoteId(null);
    }
    notify.info('Pacote customizado removido.', 'Excluído');
  };

  // Submissão e Disparo em Lote
  const handleDispararLote = async () => {
    if (selectedTags.length === 0) {
      notify.warning('Selecione pelo menos um equipamento para abrir preventivas.', 'Seleção Vazia');
      return;
    }

    if (!tituloRotina.trim()) {
      notify.warning('Informe o título da rotina preventiva.', 'Título Obrigatório');
      return;
    }

    // Identifica os objetos completos dos ativos selecionados
    const ativosSelecionados = availableEquipments.filter(e => selectedTags.includes(e.tag));

    setIsSubmitting(true);
    try {
      const ordensCriadas = await manutencaoService.criarOrdensPreventivasEmLote({
        ativos: ativosSelecionados,
        tituloPadrao: tituloRotina.trim(),
        descricaoPadrao: descricaoRotina.trim(),
        dataAbertura,
        prioridade,
        responsavel: responsavel.trim(),
        abertoPor: user?.username || user?.email || 'Operador TALOS'
      });

      const total = ordensCriadas.length;
      const primeira = ordensCriadas[0]?.numeroOSFormatado || `OS-${ordensCriadas[0]?.numeroOs}`;
      const ultima = ordensCriadas[total - 1]?.numeroOSFormatado || `OS-${ordensCriadas[total - 1]?.numeroOs}`;

      setResultadoLote({
        total,
        primeiraOs: primeira,
        ultimaOs: ultima,
        ordens: ordensCriadas
      });

      notify.success(
        `Foram abertas ${total} Ordens de Serviço Preventivas (${primeira} a ${ultima}) com sucesso!`,
        'Lote Gerado com Sucesso!'
      );

      if (onSuccess) {
        onSuccess(ordensCriadas);
      }
    } catch (err: any) {
      console.error('Erro ao gerar lote preventivo:', err);
      notify.error(err?.message || 'Falha ao processar a abertura em lote.', 'Erro no Lote');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden text-slate-900 dark:text-white my-auto animate-in fade-in zoom-in-95 duration-200">
        
        {/* Modal Header */}
        <div className="p-5 sm:p-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-gradient-to-r from-emerald-500/10 via-slate-500/5 to-transparent shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/30 shrink-0">
              <Layers size={24} />
            </div>
            <div>
              <h3 className="text-lg sm:text-xl font-black uppercase tracking-tight flex items-center gap-2">
                Abertura de Preventivas em Lote
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                  Pacotes de Equipamentos
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Selecione um pacote pré-definido ou monte uma rotina em lote para múltiplos equipamentos de uma só vez.
              </p>
            </div>
          </div>
          <button 
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <X size={20} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-6">
          
          {/* Tela de Sucesso após geração */}
          {resultadoLote ? (
            <div className="py-8 px-4 text-center space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto border border-emerald-300 dark:border-emerald-800">
                <PackageCheck size={36} />
              </div>
              <div>
                <h4 className="text-xl font-black text-slate-900 dark:text-white">
                  {resultadoLote.total} Ordens de Serviço Preventivas Geradas!
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                  As ordens foram criadas sequencialmente de <strong className="text-emerald-600 dark:text-emerald-400">{resultadoLote.primeiraOs}</strong> até <strong className="text-emerald-600 dark:text-emerald-400">{resultadoLote.ultimaOs}</strong> e já estão atribuídas e sincronizadas no banco de dados.
                </p>
              </div>

              <div className="max-h-60 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl p-3 bg-slate-50 dark:bg-slate-950/50 text-left space-y-2 max-w-lg mx-auto">
                {resultadoLote.ordens.map(o => (
                  <div key={o.id} className="text-xs flex items-center justify-between p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">{o.numeroOSFormatado}</span>
                      <span className="truncate font-medium text-slate-700 dark:text-slate-300">{o.equipamento}</span>
                    </div>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 shrink-0">
                      {o.setor}
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-4 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setResultadoLote(null);
                    setSelectedTags([]);
                    setSelectedPacoteId(null);
                  }}
                  className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition"
                >
                  Lançar Novo Lote
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md transition"
                >
                  Concluir e Ver Ordens
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* 1. SELEÇÃO DE PACOTES PRÉ-DEFINIDOS */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                    <Sparkles size={14} className="text-emerald-600 dark:text-emerald-400" />
                    1. Escolha um Pacote Pré-Definido (ou monte sua seleção abaixo):
                  </label>
                  {!isCreatingNewPackage && (
                    <button
                      type="button"
                      onClick={() => setIsCreatingNewPackage(true)}
                      className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Plus size={13} />
                      Salvar seleção como novo pacote
                    </button>
                  )}
                </div>

                {/* Form de salvar novo pacote */}
                {isCreatingNewPackage && (
                  <div className="p-3.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/80 flex flex-col sm:flex-row items-center gap-3 animate-in fade-in">
                    <div className="flex-1 w-full">
                      <input
                        type="text"
                        value={novoPacoteNome}
                        onChange={e => setNovoPacoteNome(e.target.value)}
                        placeholder="Nome do pacote (ex: Rotina Mensal da Moega)..."
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={handleSalvarNovoPacote}
                        className="px-3 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition"
                      >
                        Salvar Pacote
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsCreatingNewPackage(false)}
                        className="px-3 py-2 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-lg transition"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                )}

                {/* Grid de Pacotes */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {todosPacotes.map(pacote => {
                    const isSelected = selectedPacoteId === pacote.id;
                    return (
                      <div
                        key={pacote.id}
                        onClick={() => handleSelectPacote(pacote)}
                        className={`p-3 rounded-xl border text-left cursor-pointer transition relative group ${
                          isSelected 
                            ? 'bg-emerald-50/90 dark:bg-emerald-950/60 border-emerald-500 ring-2 ring-emerald-500/20' 
                            : 'bg-slate-50/70 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="font-bold text-xs text-slate-900 dark:text-white leading-tight">
                            {pacote.nome}
                          </div>
                          {pacote.isCustom && (
                            <button
                              type="button"
                              onClick={(e) => handleDeleteCustomPacote(e, pacote.id)}
                              className="text-slate-400 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition shrink-0"
                              title="Excluir pacote customizado"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-center justify-between">
                          <span>{pacote.ativoTags.length} equipamentos</span>
                          {isSelected && (
                            <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-0.5">
                              <Check size={12} /> Selecionado
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 2. SELEÇÃO DE EQUIPAMENTOS DA LISTA */}
              <div className="space-y-3 pt-2">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                    <Wrench size={14} className="text-emerald-600 dark:text-emerald-400" />
                    2. Equipamentos a Incluir no Lote:
                    <span className="text-emerald-600 dark:text-emerald-400 font-black">
                      ({selectedTags.length} selecionados)
                    </span>
                  </label>

                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={handleSelectAllVisible}
                      className="px-2.5 py-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold transition"
                    >
                      Marcar Todos
                    </button>
                    <span className="text-slate-300 dark:text-slate-700">|</span>
                    <button
                      type="button"
                      onClick={handleDeselectAllVisible}
                      className="px-2.5 py-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold transition"
                    >
                      Desmarcar Todos
                    </button>
                  </div>
                </div>

                {/* Filtros de Busca e Setor */}
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-2.5 text-slate-400" size={14} />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={e => setSearchTerm(e.target.value)}
                      placeholder="Pesquisar por Tag ou Nome do equipamento..."
                      className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                    />
                  </div>

                  <div className="sm:w-60">
                    <select
                      value={selectedSectorFilter}
                      onChange={e => setSelectedSectorFilter(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                    >
                      <option value="TODOS">Todos os Setores ({setoresUnicos.length})</option>
                      {setoresUnicos.map(s => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Lista de Equipamentos com Checkbox */}
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60 bg-slate-50/50 dark:bg-slate-950/30">
                  {filteredEquipments.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-500">
                      Nenhum equipamento encontrado com os filtros aplicados.
                    </div>
                  ) : (
                    filteredEquipments.map(eq => {
                      const isChecked = selectedTags.includes(eq.tag);
                      return (
                        <div
                          key={eq.id || eq.tag}
                          onClick={() => handleToggleTag(eq.tag)}
                          className={`p-2.5 px-3 flex items-center justify-between gap-3 text-xs cursor-pointer transition ${
                            isChecked 
                              ? 'bg-emerald-500/10 dark:bg-emerald-500/15' 
                              : 'hover:bg-slate-100/80 dark:hover:bg-slate-900/60'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="text-emerald-600 dark:text-emerald-400 shrink-0">
                              {isChecked ? <CheckSquare size={16} /> : <Square size={16} className="text-slate-400" />}
                            </div>
                            <div className="font-mono font-bold text-slate-900 dark:text-white shrink-0">
                              {eq.tag}
                            </div>
                            <div className="truncate font-medium text-slate-700 dark:text-slate-300">
                              {eq.nome}
                            </div>
                          </div>
                          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                            {eq.setor}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* 3. PARÂMETROS DA ROTINA PREVENTIVA */}
              <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                  <Calendar size={14} className="text-emerald-600 dark:text-emerald-400" />
                  3. Parâmetros da Ordem de Serviço Preventiva:
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Título / Escopo Principal da Rotina *</label>
                    <input
                      type="text"
                      value={tituloRotina}
                      onChange={e => setTituloRotina(e.target.value)}
                      placeholder="Ex: Revisão Preventiva Mensal: Lubrificação e Reaperto..."
                      className="w-full mt-1 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Descrição Detalhada dos Trabalhos *</label>
                    <textarea
                      rows={2}
                      value={descricaoRotina}
                      onChange={e => setDescricaoRotina(e.target.value)}
                      placeholder="Descreva o checklist técnico ou as tarefas a serem executadas em cada equipamento..."
                      className="w-full mt-1 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Data de Abertura / Previsão</label>
                    <input
                      type="date"
                      value={dataAbertura}
                      onChange={e => setDataAbertura(e.target.value)}
                      className="w-full mt-1 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Técnico / Responsável Atribuído</label>
                    <input
                      type="text"
                      value={responsavel}
                      onChange={e => setResponsavel(e.target.value)}
                      placeholder="Ex: Mecânica Geral / Anderson..."
                      className="w-full mt-1 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Prioridade</label>
                    <select
                      value={prioridade}
                      onChange={e => setPrioridade(e.target.value as any)}
                      className="w-full mt-1 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    >
                      <option value="Baixa">Baixa</option>
                      <option value="Média">Média (Padrão)</option>
                      <option value="Alta">Alta</option>
                      <option value="Urgente">Urgente</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Tipo de Manutenção</label>
                    <input
                      type="text"
                      value="Preventiva (Automático)"
                      disabled
                      className="w-full mt-1 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/50 text-slate-500"
                    />
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Modal Footer */}
        {!resultadoLote && (
          <div className="p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/80 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Total: <strong className="text-emerald-600 dark:text-emerald-400 text-sm">{selectedTags.length}</strong> O.S Preventivas serão geradas com numeração sequencial oficial.
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="flex-1 sm:flex-none px-4 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-xl transition cursor-pointer"
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={handleDispararLote}
                disabled={isSubmitting || selectedTags.length === 0}
                className="flex-1 sm:flex-none px-6 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl shadow-lg transition flex items-center justify-center gap-2 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                    <span>Gerando {selectedTags.length} O.S...</span>
                  </>
                ) : (
                  <>
                    <PackageCheck size={16} />
                    <span>Gerar {selectedTags.length} Preventivas em Lote</span>
                    <ArrowRight size={14} />
                  </>
                )}
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
