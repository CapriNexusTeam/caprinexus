import React, { useState, useMemo } from 'react';
import { WarehouseSugestao, WarehouseSugestaoStatus, WarehouseLogAcao } from '../../../types';
import { 
  Lightbulb, 
  Send, 
  Clock, 
  CheckCircle2, 
  Edit2, 
  Trash2, 
  Search, 
  Plus, 
  Check, 
  Copy,
  X, 
  User, 
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Filter,
  ThumbsUp,
  MessageSquare,
  Sparkles,
  Layers,
  Award
} from 'lucide-react';
import { useNotify } from '../../../context/NotificationContext';
import { useAuth } from '../../../context/AuthContext';
import { isMasterAdmin } from '../../../rbac';

interface WarehouseSugestoesTabProps {
  sugestoes: WarehouseSugestao[];
  onAddSugestao: (sugestao: Omit<WarehouseSugestao, 'id'> & { id?: string }) => Promise<void>;
  onUpdateSugestao: (id: string, updates: Partial<WarehouseSugestao>) => Promise<void>;
  onDeleteSugestao: (id: string) => Promise<void>;
  isLoading?: boolean;
  onRegistrarLog?: (acao: WarehouseLogAcao, titulo: string, detalhes?: string) => Promise<void> | void;
}

const SETORES_OPCOES = [
  'RECEBIMENTO',
  'REBENEFÍCIO',
  'EXPEDIÇÃO',
  'EMBALAGEM',
  'MANUTENÇÃO',
  'GERAL'
] as const;

export const WarehouseSugestoesTab: React.FC<WarehouseSugestoesTabProps> = ({
  sugestoes,
  onAddSugestao,
  onUpdateSugestao,
  onDeleteSugestao,
  isLoading = false,
  onRegistrarLog
}) => {
  const { notify } = useNotify();
  const { user } = useAuth();
  const isAdmin = isMasterAdmin(user);

  const currentUserName = useMemo(() => {
    return user?.username || user?.email?.split('@')[0] || 'Colaborador';
  }, [user]);

  // Filtros
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'TODOS' | WarehouseSugestaoStatus>('TODOS');
  const [setorFilter, setSetorFilter] = useState<string>('TODOS');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  // Modais
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [editingSugestao, setEditingSugestao] = useState<WarehouseSugestao | null>(null);

  // Form de Nova Sugestão
  const [novoTitulo, setNovoTitulo] = useState('');
  const [novoSetor, setNovoSetor] = useState<typeof SETORES_OPCOES[number]>('GERAL');
  const [novaDescricao, setNovaDescricao] = useState('');
  const [novoAutor, setNovoAutor] = useState(currentUserName);

  // Form de Resposta do Admin
  const [adminStatus, setAdminStatus] = useState<WarehouseSugestaoStatus>('Aprovada');
  const [adminResposta, setAdminResposta] = useState('');

  // KPIs
  const kpis = useMemo(() => {
    const total = sugestoes.length;
    const pendentes = sugestoes.filter(s => s.status === 'Pendente').length;
    const aprovadas = sugestoes.filter(s => s.status === 'Aprovada').length;
    const implementadas = sugestoes.filter(s => s.status === 'Implementada').length;
    const taxaImplementacao = total > 0 ? Math.round((implementadas / total) * 100) : 0;

    return { total, pendentes, aprovadas, implementadas, taxaImplementacao };
  }, [sugestoes]);

  // Lista Filtrada
  const sugestoesFiltradas = useMemo(() => {
    return sugestoes.filter(s => {
      const matchSearch = 
        s.titulo.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.descricao.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.autor.toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchStatus = statusFilter === 'TODOS' || s.status === statusFilter;
      const matchSetor = setorFilter === 'TODOS' || s.setor === setorFilter;

      return matchSearch && matchStatus && matchSetor;
    });
  }, [sugestoes, searchTerm, statusFilter, setorFilter]);

  // Paginação
  const totalPages = Math.ceil(sugestoesFiltradas.length / itemsPerPage) || 1;
  const paginatedSugestoes = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return sugestoesFiltradas.slice(start, start + itemsPerPage);
  }, [sugestoesFiltradas, currentPage]);

  // Salvar Nova Sugestão
  const handleSalvarNova = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoTitulo.trim() || !novaDescricao.trim()) {
      notify.error('Preencha o título e a descrição da sugestão.');
      return;
    }

    try {
      const agora = new Date();
      const ano = agora.getFullYear();
      const mes = String(agora.getMonth() + 1).padStart(2, '0');
      const dia = String(agora.getDate()).padStart(2, '0');
      const hora = `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`;

      const nova = {
        titulo: novoTitulo.trim(),
        setor: novoSetor,
        descricao: novaDescricao.trim(),
        autor: novoAutor.trim() || currentUserName,
        status: 'Pendente' as WarehouseSugestaoStatus,
        data: `${ano}-${mes}-${dia}`,
        hora,
        votos: 0,
        criadoEm: agora.toISOString()
      };

      await onAddSugestao(nova);
      notify.success('Sugestão enviada com sucesso! A liderança irá avaliar.');
      
      if (onRegistrarLog) {
        onRegistrarLog('SUGESTAO', `Nova sugestão cadastrada: "${novoTitulo.trim()}"`, `Setor: ${novoSetor} | Autor: ${novoAutor}`);
      }

      // Reset
      setNovoTitulo('');
      setNovaDescricao('');
      setIsNewModalOpen(false);
    } catch (err: any) {
      notify.error(`Erro ao salvar sugestão: ${err.message || 'Falha de conexão'}`);
    }
  };

  // Votar em uma sugestão
  const handleVotar = async (sug: WarehouseSugestao) => {
    try {
      const novosVotos = (sug.votos || 0) + 1;
      await onUpdateSugestao(sug.id, { votos: novosVotos });
      notify.info('Apoio registrado para esta ideia!');
    } catch (err: any) {
      notify.error('Não foi possível registrar seu voto.');
    }
  };

  // Salvar Resposta / Mudança de Status pelo Admin
  const handleSalvarRespostaAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSugestao) return;

    try {
      await onUpdateSugestao(editingSugestao.id, {
        status: adminStatus,
        respostaAdmin: adminResposta.trim(),
        atualizadoEm: new Date().toISOString(),
        atualizadoPor: currentUserName
      });

      notify.success(`Status da sugestão atualizado para "${adminStatus}"!`);
      
      if (onRegistrarLog) {
        onRegistrarLog('EDICAO', `Sugestão "${editingSugestao.titulo}" atualizada para ${adminStatus}`, `Resposta: ${adminResposta.trim() || 'Sem observações'}`);
      }

      setEditingSugestao(null);
      setAdminResposta('');
    } catch (err: any) {
      notify.error('Erro ao atualizar sugestão.');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">

      {/* BANNER SUPERIOR DE SUGESTÕES */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center font-black shrink-0 border border-amber-500/20">
            <Lightbulb size={26} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg sm:text-xl font-black uppercase text-slate-900 dark:text-white tracking-tight">
                SUGESTÕES DE CHÃO DE FÁBRICA & KAIZEN
              </h2>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                Melhoria Contínua
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Canal de escuta ativa para encarregados, operadores e classificadores sugerirem inovações no armazém.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setNovoAutor(currentUserName);
            setIsNewModalOpen(true);
          }}
          className="px-4 py-2.5 rounded-2xl bg-amber-600 hover:bg-amber-700 active:scale-95 text-white font-black text-xs transition flex items-center gap-2 shadow-xs cursor-pointer select-none self-start md:self-auto shrink-0"
        >
          <Plus size={16} />
          <span>Nova Sugestão</span>
        </button>
      </div>

      {/* 4 CARDS DE INDICADORES (KPIS) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        
        {/* Total */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 block">
              Total de Ideias
            </span>
            <span className="text-2xl font-black font-mono text-slate-900 dark:text-white mt-1 block">
              {kpis.total}
            </span>
            <span className="text-[10px] text-slate-500 mt-0.5 block">Registradas pela equipe</span>
          </div>
          <div className="p-3 rounded-2xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 border border-blue-200 dark:border-blue-900/50">
            <Lightbulb size={20} />
          </div>
        </div>

        {/* Pendentes */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 block">
              Em Análise
            </span>
            <span className="text-2xl font-black font-mono text-amber-600 dark:text-amber-400 mt-1 block">
              {kpis.pendentes}
            </span>
            <span className="text-[10px] text-slate-500 mt-0.5 block">Aguardando parecer</span>
          </div>
          <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 border border-amber-200 dark:border-amber-900/50">
            <Clock size={20} />
          </div>
        </div>

        {/* Aprovadas */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 block">
              Aprovadas
            </span>
            <span className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400 mt-1 block">
              {kpis.aprovadas + kpis.implementadas}
            </span>
            <span className="text-[10px] text-slate-500 mt-0.5 block">{kpis.implementadas} já implementadas</span>
          </div>
          <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 border border-emerald-200 dark:border-emerald-900/50">
            <CheckCircle2 size={20} />
          </div>
        </div>

        {/* Taxa de Implementação */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 block">
              Taxa de Adoção
            </span>
            <span className="text-2xl font-black font-mono text-purple-600 dark:text-purple-400 mt-1 block">
              {kpis.taxaImplementacao}%
            </span>
            <span className="text-[10px] text-slate-500 mt-0.5 block">Eficácia das propostas</span>
          </div>
          <div className="p-3 rounded-2xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 border border-purple-200 dark:border-purple-900/50">
            <Award size={20} />
          </div>
        </div>

      </div>

      {/* BARRA DE FILTROS E BUSCA */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        
        {/* Busca Textual */}
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
            placeholder="Buscar por título, autor ou palavra-chave..."
            className="w-full pl-10 pr-8 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500 transition"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Filtros por Setor e Status */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Setor */}
          <select
            value={setorFilter}
            onChange={(e) => { setSetorFilter(e.target.value); setCurrentPage(1); }}
            className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer"
          >
            <option value="TODOS">Todos os Setores</option>
            {SETORES_OPCOES.map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          {/* Status */}
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value as any); setCurrentPage(1); }}
            className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer"
          >
            <option value="TODOS">Todos os Status</option>
            <option value="Pendente">Em Análise</option>
            <option value="Aprovada">Aprovada</option>
            <option value="Implementada">Implementada</option>
            <option value="Rejeitada">Rejeitada</option>
          </select>

          {(searchTerm || statusFilter !== 'TODOS' || setorFilter !== 'TODOS') && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setStatusFilter('TODOS');
                setSetorFilter('TODOS');
                setCurrentPage(1);
              }}
              className="px-2.5 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl transition cursor-pointer"
              title="Limpar Filtros"
            >
              Limpar
            </button>
          )}
        </div>

      </div>

      {/* GRID DE CARDS DE SUGESTÕES */}
      {paginatedSugestoes.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-12 text-center text-slate-400 space-y-2">
          <Lightbulb size={36} className="mx-auto opacity-30 text-amber-500" />
          <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300">
            Nenhuma sugestão encontrada
          </h4>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {searchTerm || statusFilter !== 'TODOS' || setorFilter !== 'TODOS'
              ? 'Tente ajustar os filtros de busca para encontrar sugestões cadastradas.'
              : 'Seja o primeiro a enviar uma proposta de melhoria para o armazém!'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {paginatedSugestoes.map((sug) => {
            const statusConfig: Record<string, { bg: string; text: string; icon: any }> = {
              Pendente: { bg: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-300 dark:border-amber-800', text: 'Em Análise', icon: Clock },
              PENDENTE: { bg: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-300 dark:border-amber-800', text: 'Em Análise', icon: Clock },
              Aprovada: { bg: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border-blue-300 dark:border-blue-800', text: 'Aprovada', icon: CheckCircle2 },
              APROVADA: { bg: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border-blue-300 dark:border-blue-800', text: 'Aprovada', icon: CheckCircle2 },
              Implementada: { bg: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800', text: 'Implementada', icon: Sparkles },
              IMPLEMENTADA: { bg: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800', text: 'Implementada', icon: Sparkles },
              Rejeitada: { bg: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700', text: 'Não Aprovada', icon: X },
              REJEITADA: { bg: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700', text: 'Não Aprovada', icon: X },
            };

            const cfg = statusConfig[sug.status] || statusConfig.Pendente;
            const StatusIcon = cfg.icon;

            return (
              <div 
                key={sug.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between gap-4"
              >
                <div>
                  {/* Topo do Card: Setor + Status + Data */}
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                      {sug.setor}
                    </span>

                    <div className="flex items-center gap-2">
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border flex items-center gap-1 ${cfg.bg}`}>
                        <StatusIcon size={11} />
                        <span>{cfg.text}</span>
                      </span>
                    </div>
                  </div>

                  {/* Título */}
                  <h3 className="text-sm font-black text-slate-900 dark:text-white leading-tight">
                    {sug.titulo}
                  </h3>

                  {/* Descrição */}
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 leading-relaxed whitespace-pre-wrap">
                    {sug.descricao}
                  </p>

                  {/* Resposta da Administração (se houver) */}
                  {sug.respostaAdmin && (
                    <div className="mt-3 p-3 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/50">
                      <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-blue-700 dark:text-blue-300">
                        <MessageSquare size={12} />
                        <span>Parecer da Gestão Operacional:</span>
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-200 mt-1 italic leading-snug">
                        "{sug.respostaAdmin}"
                      </p>
                    </div>
                  )}
                </div>

                {/* Rodapé do Card: Autor, Data, Votos e Ações */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-400">
                  <div className="flex items-center gap-1.5">
                    <User size={13} className="text-slate-400" />
                    <span className="font-bold text-slate-700 dark:text-slate-300 truncate max-w-[130px]" title={sug.autor}>
                      {sug.autor}
                    </span>
                    <span>•</span>
                    <span className="text-[11px] font-mono">{sug.data}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Botão de Apoio/Voto */}
                    <button
                      type="button"
                      onClick={() => handleVotar(sug)}
                      className="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs transition flex items-center gap-1.5 cursor-pointer"
                      title="Apoiar esta sugestão"
                    >
                      <ThumbsUp size={13} className="text-amber-500" />
                      <span className="font-mono font-black">{sug.votos || 0}</span>
                    </button>

                    {/* Ação de Moderação para Administrador */}
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSugestao(sug);
                          setAdminStatus(sug.status);
                          setAdminResposta(sug.respostaAdmin || '');
                        }}
                        className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition cursor-pointer"
                        title="Avaliar / Responder Sugestão"
                      >
                        <Edit2 size={13} />
                      </button>
                    )}

                    {isAdmin && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (confirm(`Excluir permanentemente a sugestão "${sug.titulo}"?`)) {
                            await onDeleteSugestao(sug.id);
                            notify.success('Sugestão excluída.');
                            if (onRegistrarLog) {
                              onRegistrarLog('EXCLUSAO', `Sugestão excluída: "${sug.titulo}"`, `Autor: ${sug.autor}`);
                            }
                          }
                        }}
                        className="p-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 text-rose-600 transition cursor-pointer"
                        title="Excluir Sugestão"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>

              </div>
            );
          })}
        </div>
      )}

      {/* PAGINAÇÃO */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl">
          <span className="text-xs text-slate-500">
            Página <strong className="text-slate-900 dark:text-white font-mono">{currentPage}</strong> de {totalPages}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* MODAL DE NOVA SUGESTÃO */}
      {isNewModalOpen && (
        <div 
          style={{ zIndex: 999995 }}
          className="fixed inset-0 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-200"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200">
            
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
                  <Lightbulb size={18} />
                </div>
                <div>
                  <h3 className="text-base font-black uppercase tracking-wide">
                    Nova Proposta de Melhoria
                  </h3>
                  <p className="text-xs text-slate-400">
                    Compartilhe sua ideia para aprimorar o armazém.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsNewModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSalvarNova} className="p-6 space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Título da Sugestão <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={novoTitulo}
                  onChange={(e) => setNovoTitulo(e.target.value)}
                  placeholder="Ex: Instalação de espelho convexo no cruzamento da Rua 04"
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Setor de Aplicação
                  </label>
                  <select
                    value={novoSetor}
                    onChange={(e) => setNovoSetor(e.target.value as any)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer"
                  >
                    {SETORES_OPCOES.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Autor / Colaborador
                  </label>
                  <input
                    type="text"
                    value={novoAutor}
                    onChange={(e) => setNovoAutor(e.target.value)}
                    className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Detalhes e Benefício Esperado <span className="text-rose-500">*</span>
                </label>
                <textarea
                  required
                  rows={4}
                  value={novaDescricao}
                  onChange={(e) => setNovaDescricao(e.target.value)}
                  placeholder="Descreva a situação atual, o que você sugere mudar e como isso vai ajudar em segurança, agilidade ou redução de custos..."
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsNewModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black transition flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
                >
                  <Send size={14} />
                  <span>Enviar Sugestão</span>
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

      {/* MODAL DE AVALIAÇÃO / PARECER DA GESTÃO (ADMIN) */}
      {editingSugestao && (
        <div 
          style={{ zIndex: 999995 }}
          className="fixed inset-0 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-200"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200">
            
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-blue-500/20 text-blue-400 border border-blue-500/30">
                  <Edit2 size={18} />
                </div>
                <div>
                  <h3 className="text-base font-black uppercase tracking-wide">
                    Avaliação da Gestão Operacional
                  </h3>
                  <p className="text-xs text-slate-400">
                    Definir status e resposta oficial para a equipe.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingSugestao(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSalvarRespostaAdmin} className="p-6 space-y-4">
              <div className="p-3 rounded-2xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs">
                <span className="font-black text-slate-900 dark:text-white block">{editingSugestao.titulo}</span>
                <span className="text-[11px] text-slate-500">Por {editingSugestao.autor} em {editingSugestao.data} ({editingSugestao.setor})</span>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Status da Avaliação
                </label>
                <select
                  value={adminStatus}
                  onChange={(e) => setAdminStatus(e.target.value as any)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="Pendente">Em Análise (Pendente)</option>
                  <option value="Aprovada">Aprovada (Programar Execução)</option>
                  <option value="Implementada">Implementada (Concluída em Campo)</option>
                  <option value="Rejeitada">Não Aprovada (Inviável no Momento)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Parecer / Feedback para o Colaborador
                </label>
                <textarea
                  rows={3}
                  value={adminResposta}
                  onChange={(e) => setAdminResposta(e.target.value)}
                  placeholder="Ex: Aprovado. A equipe de manutenção fará a aquisição do espelho e instalará até a próxima sexta-feira."
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingSugestao(null)}
                  className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black transition flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
                >
                  <Check size={14} />
                  <span>Salvar Avaliação</span>
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

    </div>
  );
};
