import React, { useState, useEffect, useMemo } from 'react';
import { 
  AvaliacaoDesempenhoItem, 
  MetaOperacionalItem, 
  CompetenciaItem, 
  CargoOperacional, 
  AppUser 
} from '../../../types';
import { CARGOS_DISPONIVEIS, CLASSIFICACAO_CONFIG } from '../types';
import { 
  CARGO_TEMPLATE_MAP, 
  calculateAtingimentoPercent, 
  calculateScores 
} from '../mockData';
import { 
  Award, 
  Star, 
  TrendingUp, 
  CheckCircle2, 
  User, 
  Briefcase, 
  Calendar, 
  Save, 
  RefreshCw,
  Sparkles,
  FileText
} from 'lucide-react';

interface AvaliacaoNovaTabProps {
  onSubmitAvaliacao: (novaAvaliacao: Omit<AvaliacaoDesempenhoItem, 'id' | 'createdAt'>) => Promise<void>;
  currentUser?: AppUser;
  users?: AppUser[];
  onSuccessNavigate: () => void;
}

export const AvaliacaoNovaTab: React.FC<AvaliacaoNovaTabProps> = ({
  onSubmitAvaliacao,
  currentUser,
  users = [],
  onSuccessNavigate
}) => {
  // Estado do formulário
  const [colaboradorNome, setColaboradorNome] = useState('');
  const [cargo, setCargo] = useState<CargoOperacional>('Empilhadeirista');
  const [setor, setSetor] = useState('Operações / Armazém');
  const [periodo, setPeriodo] = useState('Setembro / 2026');
  const [dataAvaliacao, setDataAvaliacao] = useState(() => new Date().toISOString().split('T')[0]);
  const [gestorAvaliador, setGestorAvaliador] = useState(() => currentUser?.username || 'Supervisão de Operações');

  // Metas e Competências editáveis
  const [metas, setMetas] = useState<MetaOperacionalItem[]>([]);
  const [competencias, setCompetencias] = useState<CompetenciaItem[]>([]);

  // Textos de Feedback
  const [pontosFortes, setPontosFortes] = useState('');
  const [oportunidadesMelhoria, setOportunidadesMelhoria] = useState('');
  const [planoAcaoPDI, setPlanoAcaoPDI] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  // Inicializa o template ao mudar o Cargo selecionado
  useEffect(() => {
    const template = CARGO_TEMPLATE_MAP[cargo];
    if (template) {
      setSetor(template.setorPadrao);
      
      const loadedMetas: MetaOperacionalItem[] = template.metas.map((m, idx) => ({
        id: `meta-${idx + 1}`,
        descricao: m.descricao,
        meta: m.meta,
        realizado: m.meta, // inicializa com o alvo
        unidade: m.unidade,
        peso: m.peso,
        atingimentoPercent: 100,
        pontuacaoCalculada: 100
      }));

      const loadedCompetencias: CompetenciaItem[] = template.competencias.map((c, idx) => ({
        id: `comp-${idx + 1}`,
        nome: c.nome,
        categoria: c.categoria,
        descricao: c.descricao,
        peso: c.peso,
        nota: 4 // inicializa com 4 estrelas (Bom)
      }));

      setMetas(loadedMetas);
      setCompetencias(loadedCompetencias);
    }
  }, [cargo]);

  // Atualiza realizado de uma meta
  const handleMetaRealizadoChange = (id: string, novoRealizadoStr: string) => {
    const valor = parseFloat(novoRealizadoStr) || 0;
    setMetas(prev => prev.map(m => {
      if (m.id === id) {
        const atingimento = calculateAtingimentoPercent(m.meta, valor, m.unidade);
        return {
          ...m,
          realizado: valor,
          atingimentoPercent: atingimento,
          pontuacaoCalculada: atingimento
        };
      }
      return m;
    }));
  };

  // Atualiza nota de uma competência (1 a 5)
  const handleCompetenciaNotaChange = (id: string, novaNota: number) => {
    setCompetencias(prev => prev.map(c => {
      if (c.id === id) {
        return { ...c, nota: novaNota };
      }
      return c;
    }));
  };

  // Cálculo em tempo real dos Resultados Finais
  const scoreCalculado = useMemo(() => {
    return calculateScores(metas, competencias);
  }, [metas, competencias]);

  const classConfig = CLASSIFICACAO_CONFIG[scoreCalculado.classificacao] || CLASSIFICACAO_CONFIG['Atende Plenamente'];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!colaboradorNome.trim()) {
      alert('Informe o nome do colaborador avaliado.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmitAvaliacao({
        colaboradorNome: colaboradorNome.trim(),
        cargo,
        setor,
        periodo,
        dataAvaliacao,
        gestorAvaliador: gestorAvaliador.trim(),
        gestorEmail: currentUser?.email,
        status: 'Validada',
        metas,
        competencias,
        notaMetas: scoreCalculado.notaMetas,
        notaCompetencias: scoreCalculado.notaCompetencias,
        notaFinal: scoreCalculado.notaFinal,
        classificacao: scoreCalculado.classificacao,
        pontosFortes: pontosFortes.trim(),
        oportunidadesMelhoria: oportunidadesMelhoria.trim(),
        planoAcaoPDI: planoAcaoPDI.trim()
      });

      setIsSuccess(true);
      setTimeout(() => {
        setIsSuccess(false);
        onSuccessNavigate();
      }, 1500);
    } catch (err) {
      console.error('Erro ao salvar avaliação:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-fade-in">
      
      {/* Banner Superior com Cálculo ao Vivo */}
      <div className="sticky top-2 z-30 p-5 rounded-3xl bg-slate-900/95 backdrop-blur-xl border border-indigo-500/40 shadow-2xl shadow-black/60 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-indigo-500 text-white flex items-center justify-center shadow-lg shadow-indigo-500/30 shrink-0">
            <Award size={26} />
          </div>
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-indigo-400">
              Pontuação Calculada em Tempo Real
            </span>
            <div className="flex items-center gap-2.5 mt-0.5">
              <span className="text-3xl font-black text-white">
                {scoreCalculado.notaFinal}%
              </span>
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-black border ${classConfig.bg} ${classConfig.text} ${classConfig.border}`}>
                {scoreCalculado.classificacao}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-5 text-xs text-slate-300">
          <div className="text-center">
            <span className="text-[10px] text-slate-400 uppercase font-bold">Metas (50%)</span>
            <p className="text-xl font-black text-emerald-400">{scoreCalculado.notaMetas}%</p>
          </div>
          <div className="w-px h-8 bg-slate-700"></div>
          <div className="text-center">
            <span className="text-[10px] text-slate-400 uppercase font-bold">Competências (50%)</span>
            <p className="text-xl font-black text-blue-400">{scoreCalculado.notaCompetencias}%</p>
          </div>
        </div>
      </div>

      {/* Formulário Completo */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm">
        
        {isSuccess ? (
          <div className="py-12 text-center space-y-3">
            <div className="w-16 h-16 mx-auto rounded-3xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center border border-emerald-500/30 animate-bounce">
              <CheckCircle2 size={36} />
            </div>
            <h4 className="text-xl font-black text-slate-900 dark:text-slate-100">
              Avaliação de Desempenho Concluída!
            </h4>
            <p className="text-xs text-slate-500">
              Os dados foram consolidados no histórico e os indicadores atualizados.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-8">
            
            {/* Bloco 1: Dados Gerais da Avaliação */}
            <div className="space-y-4">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
                <User size={15} className="text-indigo-500" />
                <span>1. Identificação do Colaborador & Função</span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                
                {/* Colaborador */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Colaborador Avaliado *
                  </label>
                  <input
                    type="text"
                    required
                    list="colaboradores-avaliacao-list"
                    value={colaboradorNome}
                    onChange={(e) => setColaboradorNome(e.target.value)}
                    placeholder="Nome do colaborador"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <datalist id="colaboradores-avaliacao-list">
                    {users.map(u => (
                      <option key={u.id} value={u.username} />
                    ))}
                  </datalist>
                </div>

                {/* Cargo */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Cargo / Função Operacional *
                  </label>
                  <select
                    value={cargo}
                    onChange={(e) => setCargo(e.target.value as CargoOperacional)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-sm text-slate-800 dark:text-slate-100 font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {CARGOS_DISPONIVEIS.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                {/* Período */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Período / Ciclo de Avaliação *
                  </label>
                  <input
                    type="text"
                    required
                    value={periodo}
                    onChange={(e) => setPeriodo(e.target.value)}
                    placeholder="Ex: Setembro / 2026"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                {/* Setor */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Setor de Atuação
                  </label>
                  <input
                    type="text"
                    value={setor}
                    onChange={(e) => setSetor(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                {/* Gestor Avaliador */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Gestor Avaliador *
                  </label>
                  <input
                    type="text"
                    required
                    value={gestorAvaliador}
                    onChange={(e) => setGestorAvaliador(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                {/* Data */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Data da Avaliação
                  </label>
                  <input
                    type="date"
                    required
                    value={dataAvaliacao}
                    onChange={(e) => setDataAvaliacao(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

              </div>
            </div>

            {/* Bloco 2: Metas Quantitativas Operacionais */}
            <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
                    <TrendingUp size={15} className="text-emerald-500" />
                    <span>2. Metas Operacionais de {cargo} (Peso 50%)</span>
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Preencha o valor atingido pelo colaborador no ciclo. O percentual e a nota ponderada são calculados automaticamente.
                  </p>
                </div>
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full">
                  Nota Metas: {scoreCalculado.notaMetas}%
                </span>
              </div>

              <div className="space-y-3">
                {metas.map((m) => (
                  <div
                    key={m.id}
                    className="p-4 rounded-2xl bg-slate-50/60 dark:bg-slate-950/40 border border-slate-200/80 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-0.5 flex-1">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {m.descricao}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Meta Alvo: <strong className="text-slate-600 dark:text-slate-300">{m.meta} {m.unidade}</strong> • Peso: {m.peso}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-2">
                        <label className="text-[11px] font-bold text-slate-500">Realizado:</label>
                        <input
                          type="number"
                          step="any"
                          value={m.realizado}
                          onChange={(e) => handleMetaRealizadoChange(m.id, e.target.value)}
                          className="w-24 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-mono font-bold text-center focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                        <span className="text-xs text-slate-400 font-mono">{m.unidade}</span>
                      </div>

                      <div className="w-20 text-right">
                        <span className={`text-xs font-black ${
                          m.atingimentoPercent >= 100 ? 'text-emerald-600 dark:text-emerald-400' :
                          m.atingimentoPercent >= 80 ? 'text-blue-600 dark:text-blue-400' : 'text-amber-600 dark:text-amber-400'
                        }`}>
                          {m.atingimentoPercent}%
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Bloco 3: Avaliação de Competências (1 a 5 estrelas) */}
            <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
                    <Star size={15} className="text-amber-500 fill-amber-500" />
                    <span>3. Avaliação de Competências, Segurança & Zelo (Peso 50%)</span>
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Atribua de 1 a 5 estrelas em cada competência comportamental e operacional.
                  </p>
                </div>
                <span className="text-xs font-bold text-blue-600 dark:text-blue-400 bg-blue-500/10 px-2.5 py-1 rounded-full">
                  Nota Competências: {scoreCalculado.notaCompetencias}%
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {competencias.map((comp) => (
                  <div
                    key={comp.id}
                    className="p-4 rounded-2xl bg-slate-50/60 dark:bg-slate-950/40 border border-slate-200/80 dark:border-slate-800/80 space-y-2 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-black uppercase tracking-wider text-indigo-500">
                          {comp.categoria}
                        </span>
                        <span className="text-[10px] text-slate-400">Peso {comp.peso}</span>
                      </div>
                      <h5 className="text-xs font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                        {comp.nome}
                      </h5>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed mt-1">
                        {comp.descricao}
                      </p>
                    </div>

                    <div className="pt-2 flex items-center justify-between border-t border-slate-200/60 dark:border-slate-800/60">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        Nota: {comp.nota}/5
                      </span>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => handleCompetenciaNotaChange(comp.id, star)}
                            className="p-1 text-slate-300 dark:text-slate-700 hover:scale-125 transition-transform"
                            title={`${star} estrela(s)`}
                          >
                            <Star
                              size={18}
                              className={star <= comp.nota ? 'text-amber-500 fill-amber-500' : 'text-slate-300 dark:text-slate-700'}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Bloco 4: Feedback do Gestor e Plano de Desenvolvimento (PDI) */}
            <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
                <FileText size={15} className="text-blue-500" />
                <span>4. Feedback da Liderança & Plano de Desenvolvimento Individual (PDI)</span>
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                    Pontos Fortes Demonstrados
                  </label>
                  <textarea
                    rows={3}
                    value={pontosFortes}
                    onChange={(e) => setPontosFortes(e.target.value)}
                    placeholder="Ex: Ótima atenção na operação de empilhadeiras, assiduidade impecável e cordialidade com os colegas..."
                    className="w-full px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
                    Oportunidades de Melhoria
                  </label>
                  <textarea
                    rows={3}
                    value={oportunidadesMelhoria}
                    onChange={(e) => setOportunidadesMelhoria(e.target.value)}
                    placeholder="Ex: Agilizar o preenchimento inicial do checklist diário antes da partida do motor..."
                    className="w-full px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
                    Ações Acordadas (PDI)
                  </label>
                  <textarea
                    rows={3}
                    value={planoAcaoPDI}
                    onChange={(e) => setPlanoAcaoPDI(e.target.value)}
                    placeholder="Ex: Treinamento de direção defensiva no próximo mês e acompanhamento semanal pelo supervisor..."
                    className="w-full px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                  />
                </div>

              </div>
            </div>

            {/* Botão de Conclusão */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
              <button
                type="submit"
                disabled={isSubmitting || !colaboradorNome.trim()}
                className="w-full sm:w-auto px-8 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl shadow-indigo-600/25 transition-all transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
              >
                <Save size={16} />
                <span>{isSubmitting ? 'Salvando Avaliação...' : 'Concluir & Validar Avaliação'}</span>
              </button>
            </div>

          </form>
        )}

      </div>

    </div>
  );
};
