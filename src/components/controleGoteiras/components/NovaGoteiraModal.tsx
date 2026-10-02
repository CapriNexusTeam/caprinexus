// src/components/controleGoteiras/components/NovaGoteiraModal.tsx
// Modal de Criação e Edição de Registros de Goteiras

import React, { useState, useEffect } from 'react';
import { 
  X, 
  Check, 
  CloudRain, 
  Building2, 
  Calendar, 
  User, 
  AlertTriangle, 
  FileText,
  MapPin,
  Hash,
  Grid,
  CheckCircle2,
  Plus
} from 'lucide-react';
import { GoteiraRecord, GoteiraStatus, GoteiraPrioridade } from '../types';

interface NovaGoteiraModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (record: Omit<GoteiraRecord, 'id'> & { id?: string }) => Promise<void>;
  editingRecord?: GoteiraRecord | null;
  locaisSugeridos?: string[];
  tecnicosSugeridos?: string[];
  proximoNumero?: number;
}

export const NovaGoteiraModal: React.FC<NovaGoteiraModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingRecord,
  locaisSugeridos = [],
  tecnicosSugeridos = [],
  proximoNumero = 1
}) => {
  const [localRua, setLocalRua] = useState('');
  const [numeroTerca, setNumeroTerca] = useState('');
  const [quadrado, setQuadrado] = useState('');
  const [posicao, setPosicao] = useState('');
  const [status, setStatus] = useState<GoteiraStatus>('Pendente');
  const [prioridade, setPrioridade] = useState<GoteiraPrioridade>('Alta');
  const [dataVerificacao, setDataVerificacao] = useState('');
  const [dataSolicitacao, setDataSolicitacao] = useState('');
  const [dataManutencao, setDataManutencao] = useState('');
  const [tecnicosInput, setTecnicosInput] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showContinuarPrompt, setShowContinuarPrompt] = useState(false);
  const [ultimoIdCadastrado, setUltimoIdCadastrado] = useState<string>('');

  useEffect(() => {
    setShowContinuarPrompt(false);
    if (editingRecord) {
      setLocalRua(editingRecord.localRua || '');
      setNumeroTerca(editingRecord.numeroTerca || '');
      
      const qp = editingRecord.quadradoPosicao || '';
      if (qp.includes(' - ')) {
        const parts = qp.split(' - ');
        setQuadrado(parts[0] || '');
        setPosicao(parts.slice(1).join(' - ') || '');
      } else {
        setQuadrado(qp);
        setPosicao('');
      }

      setStatus(editingRecord.status || 'Pendente');
      setPrioridade(editingRecord.prioridade || 'Alta');
      setDataVerificacao(editingRecord.dataVerificacao || '');
      setDataSolicitacao(editingRecord.dataSolicitacao || '');
      setDataManutencao(editingRecord.dataManutencao || '');
      setTecnicosInput(editingRecord.tecnicos?.join(', ') || '');
      setObservacoes(editingRecord.observacoes || '');
    } else {
      const today = new Date().toISOString().split('T')[0];
      setLocalRua('');
      setNumeroTerca('');
      setQuadrado('');
      setPosicao('');
      setStatus('Pendente');
      setPrioridade('Alta');
      setDataVerificacao(today);
      setDataSolicitacao(today);
      setDataManutencao('');
      setTecnicosInput('');
      setObservacoes('');
    }
    setErrorMsg(null);
  }, [editingRecord, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!localRua.trim()) {
      setErrorMsg('Informe o Local ou Rua da goteira.');
      return;
    }
    if (!numeroTerca.trim()) {
      setErrorMsg('Informe o número da Terça do telhado.');
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);

    try {
      const tecnicosList = tecnicosInput
        .split(',')
        .map(t => t.trim())
        .filter(Boolean);

      const today = new Date().toISOString().split('T')[0];
      const composedPosicao = quadrado.trim() && posicao.trim()
        ? `${quadrado.trim()} - ${posicao.trim()}`
        : quadrado.trim() || posicao.trim() || 'N/A';

      const payload: Omit<GoteiraRecord, 'id'> & { id?: string } = {
        id: editingRecord?.id,
        localRua: localRua.trim(),
        numeroTerca: numeroTerca.trim(),
        quadradoPosicao: composedPosicao,
        status: editingRecord ? status : 'Pendente',
        prioridade,
        dataVerificacao: editingRecord ? (editingRecord.dataVerificacao || today) : today,
        dataSolicitacao: editingRecord ? (editingRecord.dataSolicitacao || today) : today,
        dataManutencao: editingRecord ? (status === 'Concluído' ? (dataManutencao.trim() || today) : dataManutencao.trim()) : '',
        tecnicos: editingRecord ? tecnicosList : [],
        observacoes: observacoes.trim(),
        atualizadoEm: new Date().toISOString()
      };

      await onSave(payload);
      if (editingRecord) {
        onClose();
      } else {
        const idSalvo = payload.id || String(proximoNumero);
        setUltimoIdCadastrado(idSalvo);
        setShowContinuarPrompt(true);
      }
    } catch (err: any) {
      console.error('Erro ao salvar goteira:', err);
      setErrorMsg(err?.message || 'Erro ao gravar dados no servidor.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAdicionarOutra = () => {
    setNumeroTerca('');
    setQuadrado('');
    setPosicao('');
    setObservacoes('');
    setPrioridade('Alta');
    setShowContinuarPrompt(false);
  };

  const formatNumericId = (val: string | undefined): string => {
    if (!val) return '';
    const match = val.replace(/\D/g, '');
    return match ? String(parseInt(match, 10)) : val;
  };

  const idExibicao = editingRecord?.id 
    ? formatNumericId(editingRecord.id) 
    : String(proximoNumero);

  return (
    <div 
      className="fixed inset-0 z-[100000] flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div 
        className="relative w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20">
              <CloudRain size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                  {editingRecord ? 'Editar Registro de Goteira' : 'Novo Apontamento de Goteira'}
                </h3>
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-cyan-100 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800">
                  {idExibicao}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Localização precisa e status de manutenção no telhado industrial
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Conteúdo: Pergunta de Adicionar Outra ou Formulário */}
        {showContinuarPrompt ? (
          <div className="p-8 sm:p-10 flex flex-col items-center justify-center text-center space-y-5 animate-scale-in">
            <div className="w-16 h-16 rounded-3xl bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 flex items-center justify-center shadow-lg shadow-emerald-500/10">
              <CheckCircle2 size={38} className="animate-bounce" />
            </div>
            <div className="space-y-1.5 max-w-sm">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 shadow-xs">
                Goteira salva com sucesso.
              </span>
              <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white pt-2">
                Deseja adicionar outra goteira?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Goteira #{ultimoIdCadastrado} registrada com sucesso no sistema.
              </p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-2 w-full max-w-xs">
              <button
                type="button"
                onClick={handleAdicionarOutra}
                className="flex-1 px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-black text-sm shadow-md shadow-cyan-600/30 flex items-center justify-center gap-2 active:scale-95 transition cursor-pointer"
              >
                <span>SIM</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-sm transition cursor-pointer"
              >
                <span>NÃO</span>
              </button>
            </div>
          </div>
        ) : (
          /* Formulário */
          <form onSubmit={handleSubmit} className="p-5 sm:p-6 overflow-y-auto space-y-4 custom-scrollbar flex-1">
          
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 flex items-center gap-2 text-xs text-rose-700 dark:text-rose-300">
              <AlertTriangle size={16} className="shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Localização: Local/Rua e Nº Terça */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                <MapPin size={13} className="text-cyan-500" />
                <span>Local / Rua</span> <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                list="locais-sugeridos"
                value={localRua}
                onChange={(e) => setLocalRua(e.target.value)}
                placeholder="Ex: Rua 04, Galpão Principal, Moega..."
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                required
              />
              <datalist id="locais-sugeridos">
                {locaisSugeridos.map(l => (
                  <option key={l} value={l} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                <Hash size={13} className="text-cyan-500" />
                <span>Nº Terça</span> <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={numeroTerca}
                onChange={(e) => setNumeroTerca(e.target.value)}
                placeholder="Ex: Terça 04 ou 04"
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                required
              />
            </div>
          </div>

          {/* Quadrado e Posição */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                <Grid size={13} className="text-cyan-500" />
                <span>Quadrado</span>
              </label>
              <input
                type="text"
                value={quadrado}
                onChange={(e) => setQuadrado(e.target.value)}
                placeholder="Ex: Q-02, M-01, A-03..."
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-cyan-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                <MapPin size={13} className="text-cyan-500" />
                <span>Posição</span>
              </label>
              <input
                type="text"
                value={posicao}
                onChange={(e) => setPosicao(e.target.value)}
                placeholder="Ex: Eixo Norte, Entre colunas 4 e 5..."
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-cyan-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Nível de Prioridade (Status padrão Pendente no cadastro inicial) */}
          <div className={`grid ${editingRecord ? 'grid-cols-1 sm:grid-cols-2 gap-4' : 'grid-cols-1'} pt-1`}>
            {/* Seletor de Status (visível somente ao editar/concluir goteira existente) */}
            {editingRecord && (
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Status do Reparo <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['Pendente', 'Em Andamento', 'Concluído'] as GoteiraStatus[]).map((st) => {
                    const isSelected = status === st;
                    const colorMap = {
                      'Pendente': isSelected ? 'bg-amber-500 text-white border-amber-500 shadow-sm' : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700',
                      'Em Andamento': isSelected ? 'bg-blue-600 text-white border-blue-600 shadow-sm' : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700',
                      'Concluído': isSelected ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm' : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700',
                    };
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatus(st)}
                        className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all text-center cursor-pointer ${colorMap[st]}`}
                      >
                        {st}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Seletor de Prioridade */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                Nível de Prioridade <span className="text-rose-500">*</span>
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {(['Baixa', 'Média', 'Alta', 'Urgente'] as GoteiraPrioridade[]).map((pr) => {
                  const isSelected = prioridade === pr;
                  const colorMap = {
                    'Baixa': isSelected ? 'bg-slate-600 text-white border-slate-600' : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700',
                    'Média': isSelected ? 'bg-blue-600 text-white border-blue-600' : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700',
                    'Alta': isSelected ? 'bg-amber-500 text-white border-amber-500' : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700',
                    'Urgente': isSelected ? 'bg-rose-600 text-white border-rose-600' : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700',
                  };
                  return (
                    <button
                      key={pr}
                      type="button"
                      onClick={() => setPrioridade(pr)}
                      className={`py-2 px-1.5 rounded-xl text-xs font-bold border transition-all text-center cursor-pointer ${colorMap[pr]}`}
                    >
                      {pr}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Seção de Manutenção e Técnicos (visível apenas em etapa posterior de edição do reparo) */}
          {editingRecord && (
            <div className="space-y-3.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                    <Calendar size={13} className="text-emerald-500" />
                    <span>Data Manutenção</span>
                  </label>
                  <input
                    type="date"
                    value={dataManutencao}
                    onChange={(e) => setDataManutencao(e.target.value)}
                    placeholder="Data do reparo"
                    className="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-cyan-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                    <User size={13} className="text-cyan-500" />
                    <span>Técnico Responsável</span>
                  </label>
                  <input
                    type="text"
                    list="tecnicos-sugeridos"
                    value={tecnicosInput}
                    onChange={(e) => setTecnicosInput(e.target.value)}
                    placeholder="Ex: Gustavo, Wilian, Terceiro..."
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-cyan-500"
                  />
                  <datalist id="tecnicos-sugeridos">
                    {tecnicosSugeridos.map(t => (
                      <option key={t} value={t} />
                    ))}
                  </datalist>
                </div>
              </div>
            </div>
          )}

          {/* Observações */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
              <FileText size={13} className="text-cyan-500" />
              <span>Observações / Detalhes do Reparo</span>
            </label>
            <textarea
              rows={3}
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              placeholder="Ex: Telha translúcida trincada na emenda, aplicado silicone PU e fita asfáltica..."
              className="w-full px-3.5 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-cyan-500"
            />
          </div>

          {/* Rodapé */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 text-xs font-black text-white bg-cyan-600 hover:bg-cyan-700 rounded-xl transition flex items-center gap-1.5 shadow-md disabled:opacity-50 cursor-pointer"
            >
              <Check size={15} />
              <span>{isSaving ? 'Salvando...' : editingRecord ? 'Atualizar Goteira' : 'Salvar Goteira'}</span>
            </button>
          </div>
        </form>
        )}
      </div>
    </div>
  );
};
