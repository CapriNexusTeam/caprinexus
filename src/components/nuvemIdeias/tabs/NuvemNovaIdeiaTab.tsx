import React, { useState } from 'react';
import { NuvemIdeiaItem, IdeiaSetor, IdeiaBeneficio, AppUser } from '../../../types';
import { SETORES_PADRAO as SETORES_DISPONIVEIS, BENEFICIOS_PADRAO as BENEFICIOS_DISPONIVEIS } from '../types';
import { Lightbulb, Send, AlertCircle, CheckCircle2, Sparkles, User, Calendar, Layers, ShieldCheck } from 'lucide-react';

interface NuvemNovaIdeiaTabProps {
  onSubmitIdeia: (novaIdeia: Omit<NuvemIdeiaItem, 'id' | 'createdAt'>) => Promise<void>;
  currentUser?: AppUser;
  users?: AppUser[];
  onSuccessNavigate: () => void;
}

export const NuvemNovaIdeiaTab: React.FC<NuvemNovaIdeiaTabProps> = ({
  onSubmitIdeia,
  currentUser,
  users = [],
  onSuccessNavigate
}) => {
  const [problema, setProblema] = useState('');
  const [ideia, setIdeia] = useState('');
  const [setor, setSetor] = useState<IdeiaSetor>('Armazém');
  const [beneficio, setBeneficio] = useState<IdeiaBeneficio>('Segurança & Ergonomia');
  const [data, setData] = useState(() => new Date().toISOString().split('T')[0]);
  const [colaborador, setColaborador] = useState(() => currentUser?.username || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!problema.trim() || !ideia.trim() || !colaborador.trim()) {
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmitIdeia({
        problema: problema.trim(),
        ideia: ideia.trim(),
        setor,
        beneficioEsperado: beneficio,
        data,
        colaborador: colaborador.trim(),
        colaboradorEmail: currentUser?.email,
        status: 'EM_ANALISE',
        votos: 0
      });

      setIsSuccess(true);
      setTimeout(() => {
        setIsSuccess(false);
        onSuccessNavigate();
      }, 1500);
    } catch (err) {
      console.error('Erro ao enviar ideia:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
      
      {/* Banner Informativo */}
      <div className="p-6 rounded-3xl bg-gradient-to-br from-amber-500/15 via-slate-900/40 to-slate-900/80 border border-amber-500/30 backdrop-blur-md shadow-sm relative overflow-hidden">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0 shadow-lg shadow-amber-500/30">
            <Lightbulb size={26} />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-black text-slate-900 dark:text-slate-100">
              Contribua com a Melhoria Contínua
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              Você no dia a dia da operação é quem melhor conhece as dificuldades e oportunidades. Registre o problema encontrado e a sua ideia de solução. A gestão avaliará e registrará as ações tomadas!
            </p>
          </div>
        </div>
      </div>

      {/* Formulário Principal */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm">
        
        {isSuccess ? (
          <div className="py-12 text-center space-y-3">
            <div className="w-16 h-16 mx-auto rounded-3xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center border border-emerald-500/30 animate-bounce">
              <CheckCircle2 size={36} />
            </div>
            <h4 className="text-xl font-black text-slate-900 dark:text-slate-100">
              Ideia Registrada com Sucesso!
            </h4>
            <p className="text-xs text-slate-500">
              Sua sugestão foi enviada para triagem da gestão e já está disponível no Mural.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            
            {/* 1. Problema Identificado */}
            <div className="space-y-1.5">
              <label className="block text-xs font-black uppercase tracking-wider text-rose-600 dark:text-rose-400">
                1. Qual é o problema ou oportunidade que você identificou? *
              </label>
              <p className="text-[11px] text-slate-500">
                Explique com clareza o que acontece na rotina, onde ocorre ou qual é o risco gerado.
              </p>
              <textarea
                required
                rows={3}
                value={problema}
                onChange={(e) => setProblema(e.target.value)}
                placeholder="Exemplo: As sacas de café frequentemente escorregam na curva da esteira elevatória do rebenefício quando a esteira opera em velocidade máxima, provocando rasgos..."
                className="w-full px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/50 transition-all resize-none"
              />
            </div>

            {/* 2. Ideia Proposta */}
            <div className="space-y-1.5">
              <label className="block text-xs font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                <Sparkles size={14} />
                <span>2. Qual é a sua ideia ou sugestão de solução? *</span>
              </label>
              <p className="text-[11px] text-slate-500">
                O que você propõe fazer para resolver ou diminuir esse problema?
              </p>
              <textarea
                required
                rows={3}
                value={ideia}
                onChange={(e) => setIdeia(e.target.value)}
                placeholder="Exemplo: Sugiro instalar uma chapa guia emborrachada de amortecimento na lateral da curva para segurar a sacaria sem rasgar..."
                className="w-full px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all resize-none"
              />
            </div>

            {/* 3. Linha com Setor e Benefício */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              
              <div className="space-y-1.5">
                <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1">
                  <Layers size={13} className="text-amber-500" />
                  <span>Setor Beneficiado *</span>
                </label>
                <select
                  value={setor}
                  onChange={(e) => setSetor(e.target.value as IdeiaSetor)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-sm text-slate-800 dark:text-slate-100 font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
                >
                  {SETORES_DISPONIVEIS.map(s => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1">
                  <ShieldCheck size={13} className="text-emerald-500" />
                  <span>Principal Benefício Esperado *</span>
                </label>
                <select
                  value={beneficio}
                  onChange={(e) => setBeneficio(e.target.value as IdeiaBeneficio)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-sm text-slate-800 dark:text-slate-100 font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
                >
                  {BENEFICIOS_DISPONIVEIS.map(b => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>

            </div>

            {/* 4. Linha com Colaborador Autor e Data */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              
              <div className="space-y-1.5">
                <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1">
                  <User size={13} className="text-indigo-500" />
                  <span>Colaborador Autor *</span>
                </label>
                <input
                  type="text"
                  required
                  list="colaboradores-list"
                  value={colaborador}
                  onChange={(e) => setColaborador(e.target.value)}
                  placeholder="Nome do colaborador"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
                <datalist id="colaboradores-list">
                  {users.map(u => (
                    <option key={u.id} value={u.username} />
                  ))}
                </datalist>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1">
                  <Calendar size={13} className="text-slate-500" />
                  <span>Data do Registro *</span>
                </label>
                <input
                  type="date"
                  required
                  value={data}
                  onChange={(e) => setData(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

            </div>

            {/* Botão de Envio */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end">
              <button
                type="submit"
                disabled={isSubmitting || !problema.trim() || !ideia.trim() || !colaborador.trim()}
                className="w-full sm:w-auto px-8 py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl shadow-amber-500/25 transition-all transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
              >
                <Send size={16} />
                <span>{isSubmitting ? 'Enviando Ideia...' : 'Enviar Ideia para Avaliação'}</span>
              </button>
            </div>

          </form>
        )}

      </div>

    </div>
  );
};
