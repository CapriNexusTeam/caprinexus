import React, { useState, useMemo } from 'react';
import { 
  X, 
  Lightbulb, 
  User, 
  Building2, 
  TrendingUp, 
  AlertCircle, 
  Plus, 
  Check, 
  Search,
  CheckCircle2,
  HelpCircle
} from 'lucide-react';
import { NuvemIdeiaItem } from '../../../types';
import { SETORES_PADRAO, BENEFICIOS_PADRAO } from '../types';
import { Collaborator } from '../../horasExtras/types';

interface NuvemNovaIdeiaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (novaIdeia: Omit<NuvemIdeiaItem, 'id' | 'createdAt'>) => Promise<void> | void;
  collaborators: Collaborator[];
  availableSetores: string[];
  availableBeneficios: string[];
  onAddNewSetor?: (novoSetor: string) => void;
  onAddNewBeneficio?: (novoBeneficio: string) => void;
}

export const NuvemNovaIdeiaModal: React.FC<NuvemNovaIdeiaModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  collaborators,
  availableSetores,
  availableBeneficios,
  onAddNewSetor,
  onAddNewBeneficio
}) => {
  if (!isOpen) return null;

  // Estados dos campos principais
  const [colaboradorQuery, setColaboradorQuery] = useState('');
  const [selectedColab, setSelectedColab] = useState<Collaborator | null>(null);
  const [isColabDropdownOpen, setIsColabDropdownOpen] = useState(false);

  // Setor Beneficiado (selecionar, pesquisar, criar)
  const [setorSelecionado, setSetorSelecionado] = useState<string>(availableSetores[0] || 'Armazém');
  const [novoSetorInput, setNovoSetorInput] = useState('');
  const [isAddingSetor, setIsAddingSetor] = useState(false);

  // Principal Benefício Esperado (selecionar, pesquisar, criar)
  const [beneficioSelecionado, setBeneficioSelecionado] = useState<string>(availableBeneficios[0] || 'Segurança e Ergonomia');
  const [novoBeneficioInput, setNovoBeneficioInput] = useState('');
  const [isAddingBeneficio, setIsAddingBeneficio] = useState(false);

  // Perguntas simples e diretas
  const [problema, setProblema] = useState('');
  const [ideia, setIdeia] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filtragem de colaboradores cadastrados
  const filteredColabs = useMemo(() => {
    if (!colaboradorQuery.trim()) return collaborators.slice(0, 15);
    const q = colaboradorQuery.toLowerCase();
    return collaborators.filter(c => 
      c.name.toLowerCase().includes(q) ||
      (c.role && c.role.toLowerCase().includes(q)) ||
      (c.department && c.department.toLowerCase().includes(q))
    ).slice(0, 15);
  }, [collaborators, colaboradorQuery]);

  // Handler para adicionar novo setor
  const handleCriarNovoSetor = () => {
    const nome = novoSetorInput.trim();
    if (!nome) return;
    
    // Verificar se já existe igual ou muito semelhante
    const jaExiste = availableSetores.some(s => s.toLowerCase() === nome.toLowerCase());
    if (jaExiste) {
      const existente = availableSetores.find(s => s.toLowerCase() === nome.toLowerCase())!;
      setSetorSelecionado(existente);
      setIsAddingSetor(false);
      setNovoSetorInput('');
      return;
    }

    if (onAddNewSetor) {
      onAddNewSetor(nome);
    }
    setSetorSelecionado(nome);
    setIsAddingSetor(false);
    setNovoSetorInput('');
  };

  // Handler para adicionar novo benefício
  const handleCriarNovoBeneficio = () => {
    const nome = novoBeneficioInput.trim();
    if (!nome) return;

    // Verificar se já existe igual ou muito semelhante
    const jaExiste = availableBeneficios.some(b => b.toLowerCase() === nome.toLowerCase());
    if (jaExiste) {
      const existente = availableBeneficios.find(b => b.toLowerCase() === nome.toLowerCase())!;
      setBeneficioSelecionado(existente);
      setIsAddingBeneficio(false);
      setNovoBeneficioInput('');
      return;
    }

    if (onAddNewBeneficio) {
      onAddNewBeneficio(nome);
    }
    setBeneficioSelecionado(nome);
    setIsAddingBeneficio(false);
    setNovoBeneficioInput('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const nomeAutor = selectedColab ? selectedColab.name : colaboradorQuery.trim();
    if (!nomeAutor) {
      setErrorMsg('Por favor, selecione ou informe o colaborador autor da ideia.');
      return;
    }

    if (!problema.trim()) {
      setErrorMsg('Por favor, responda o que você percebeu que pode ser melhorado.');
      return;
    }

    if (!ideia.trim()) {
      setErrorMsg('Por favor, descreva o que você sugere fazer.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        colaborador: nomeAutor,
        colaboradorEmail: selectedColab?.email || undefined,
        setor: (setorSelecionado as any) || 'Armazém',
        beneficioEsperado: (beneficioSelecionado as any) || 'Segurança e Ergonomia',
        problema: problema.trim(),
        ideia: ideia.trim(),
        data: new Date().toISOString().split('T')[0],
        status: 'NOVA' as any,
        votos: 0
      });
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro ao registrar ideia. Tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div 
      className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-sm overflow-y-auto animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div 
        className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-7 my-auto max-h-[92vh] overflow-y-auto scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-slate-700 animate-scale-up text-slate-900 dark:text-white"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center font-black shadow-md shadow-amber-500/25">
              <Lightbulb size={24} className="stroke-[2.5]" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <span>Nova Ideia de Melhoria</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
                  Banco de Ideias
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Inovação participativa: contribua com melhorias reais para a operação.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            title="Fechar"
          >
            <X size={20} />
          </button>
        </div>

        {errorMsg && (
          <div className="mt-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle size={15} className="shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Formulário Curto e Objetivo */}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4 text-xs">
          
          {/* 1. Autor / Colaborador (Busca da base oficial Gestão -> Cadastro -> Colaboradores) */}
          <div className="relative">
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
              <User size={14} className="text-amber-500" />
              <span>Autor / Colaborador *</span>
              <span className="text-[10px] font-normal text-slate-400">(Cadastro Oficial de Colaboradores)</span>
            </label>

            <div className="relative">
              <input
                type="text"
                value={selectedColab ? selectedColab.name : colaboradorQuery}
                onChange={(e) => {
                  setSelectedColab(null);
                  setColaboradorQuery(e.target.value);
                  setIsColabDropdownOpen(true);
                }}
                onFocus={() => setIsColabDropdownOpen(true)}
                placeholder="Pesquise o colaborador pelo nome..."
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-semibold focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
              />
              {selectedColab && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedColab(null);
                    setColaboradorQuery('');
                  }}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                  title="Alterar colaborador"
                >
                  <X size={16} />
                </button>
              )}
            </div>

            {/* Dropdown de Colaboradores */}
            {isColabDropdownOpen && !selectedColab && (
              <>
                <div 
                  className="fixed inset-0 z-10" 
                  onClick={() => setIsColabDropdownOpen(false)}
                />
                <div className="absolute left-0 right-0 top-16 z-20 max-h-48 overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl py-1.5 text-left scrollbar-thin">
                  {filteredColabs.length === 0 ? (
                    <div className="p-3 text-center text-slate-400 text-xs">
                      Nenhum colaborador encontrado com "{colaboradorQuery}".
                    </div>
                  ) : (
                    filteredColabs.map(c => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setSelectedColab(c);
                          setIsColabDropdownOpen(false);
                        }}
                        className="w-full px-3.5 py-2 text-left hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors flex items-center justify-between cursor-pointer border-b border-slate-50 dark:border-slate-800/50 last:border-none"
                      >
                        <div>
                          <div className="font-bold text-slate-900 dark:text-slate-100">{c.name}</div>
                          <div className="text-[10px] text-slate-400">{c.role || 'Colaborador'} • {c.department || 'Operações'}</div>
                        </div>
                        <Check size={14} className="text-amber-500 opacity-0 group-hover:opacity-100" />
                      </button>
                    ))
                  )}
                </div>
              </>
            )}
          </div>

          {/* 2. Setor Beneficiado & Principal Benefício Esperado */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
            
            {/* Setor Beneficiado */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Building2 size={14} className="text-amber-500" />
                  <span>Setor Beneficiado *</span>
                </label>
                {!isAddingSetor ? (
                  <button
                    type="button"
                    onClick={() => setIsAddingSetor(true)}
                    className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-0.5 cursor-pointer"
                  >
                    <Plus size={12} />
                    <span>Novo setor</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsAddingSetor(false)}
                    className="text-[11px] text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    Cancelar
                  </button>
                )}
              </div>

              {!isAddingSetor ? (
                <select
                  value={setorSelecionado}
                  onChange={(e) => setSetorSelecionado(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-semibold focus:ring-2 focus:ring-amber-500 cursor-pointer"
                >
                  {availableSetores.map(s => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              ) : (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={novoSetorInput}
                    onChange={(e) => setNovoSetorInput(e.target.value)}
                    placeholder="Nome do novo setor..."
                    className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-semibold focus:ring-2 focus:ring-amber-500"
                  />
                  <button
                    type="button"
                    onClick={handleCriarNovoSetor}
                    className="px-3 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-xl cursor-pointer"
                  >
                    Salvar
                  </button>
                </div>
              )}
            </div>

            {/* Principal Benefício Esperado */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <TrendingUp size={14} className="text-amber-500" />
                  <span>Benefício Esperado *</span>
                </label>
                {!isAddingBeneficio ? (
                  <button
                    type="button"
                    onClick={() => setIsAddingBeneficio(true)}
                    className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-0.5 cursor-pointer"
                  >
                    <Plus size={12} />
                    <span>Novo benefício</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsAddingBeneficio(false)}
                    className="text-[11px] text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    Cancelar
                  </button>
                )}
              </div>

              {!isAddingBeneficio ? (
                <select
                  value={beneficioSelecionado}
                  onChange={(e) => setBeneficioSelecionado(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-semibold focus:ring-2 focus:ring-amber-500 cursor-pointer"
                >
                  {availableBeneficios.map(b => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              ) : (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={novoBeneficioInput}
                    onChange={(e) => setNovoBeneficioInput(e.target.value)}
                    placeholder="Nome do benefício..."
                    className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-semibold focus:ring-2 focus:ring-amber-500"
                  />
                  <button
                    type="button"
                    onClick={handleCriarNovoBeneficio}
                    className="px-3 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-xl cursor-pointer"
                  >
                    Salvar
                  </button>
                </div>
              )}
            </div>

          </div>

          {/* 3. Pergunta Simples 1: Problema / Oportunidade */}
          <div className="space-y-1 pt-1">
            <label className="block font-bold text-slate-700 dark:text-slate-300">
              O que você percebeu que pode ser melhorado? *
            </label>
            <textarea
              required
              rows={3}
              value={problema}
              onChange={(e) => setProblema(e.target.value)}
              placeholder="Descreva de forma clara e simples a situação atual, o risco ou a dificuldade observada na operação..."
              className="w-full p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-medium focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
            />
          </div>

          {/* 4. Pergunta Simples 2: Ideia / Sugestão */}
          <div className="space-y-1 pt-1">
            <label className="block font-bold text-slate-700 dark:text-slate-300">
              O que você sugere fazer? *
            </label>
            <textarea
              required
              rows={3}
              value={ideia}
              onChange={(e) => setIdeia(e.target.value)}
              placeholder="Descreva sua proposta prática: como resolver, o que criar ou ajustar..."
              className="w-full p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-medium focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
            />
          </div>

          {/* Footer de Ações */}
          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl font-bold cursor-pointer transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-slate-950 rounded-xl font-bold shadow-md shadow-amber-500/20 transition-all cursor-pointer flex items-center gap-2"
            >
              <Lightbulb size={16} />
              <span>{isSubmitting ? 'Registrando...' : 'Registrar Ideia'}</span>
            </button>
          </div>

        </form>
      </div>
    </div>
  );
};
