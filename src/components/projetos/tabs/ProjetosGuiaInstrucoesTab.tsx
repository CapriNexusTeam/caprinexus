// src/components/projetos/tabs/ProjetosGuiaInstrucoesTab.tsx
// Aba 7 — Guia Metodológico PDCA e Instruções Operacionais Oficiais

import React from 'react';
import {
  Compass,
  CheckCircle2,
  SlidersHorizontal,
  Target,
  FileCheck,
  Shield,
  HelpCircle,
  Clock,
  Layers,
  BookOpen
} from 'lucide-react';
import { PDCA_FASES } from '../../../types/projetosPdcaTypes';

export const ProjetosGuiaInstrucoesTab: React.FC = () => {
  return (
    <div className="space-y-6 max-w-[1400px] mx-auto text-slate-800 dark:text-slate-200">
      {/* Banner Introdutório */}
      <div className="p-6 bg-gradient-to-r from-emerald-600/10 via-sky-600/10 to-transparent rounded-2xl border border-emerald-500/20 space-y-2">
        <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
          <Compass size={22} />
          <h2 className="text-lg font-black uppercase tracking-wider">
            Metodologia PDCA — Melhoria Contínua no Capri Nexus
          </h2>
        </div>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-4xl">
          O método PDCA (Plan, Do, Check, Act) é o padrão corporativo de excelência operacional para identificação,
          análise e solução definitiva de problemas em todas as áreas da empresa. Este módulo integra o acompanhamento de
          ações com medição rigorosa de resultados quantitativos.
        </p>
      </div>

      {/* Grid dos 4 Pilares PDCA */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* P - Planejar */}
        <div className="p-5 bg-white dark:bg-slate-900 rounded-xl border border-sky-200 dark:border-sky-900/40 shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-sky-600 text-white text-xs font-black flex items-center justify-center">
              P
            </span>
            <h3 className="font-black text-sm text-sky-700 dark:text-sky-400 uppercase tracking-wider">
              Planejar (Plan)
            </h3>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Identificar claramente a oportunidade ou desvio operacional. Levantar dados históricos, analisar causas e estabelecer metas claras.
          </p>
          <ul className="text-xs space-y-1 text-slate-700 dark:text-slate-300">
            <li className="flex items-start gap-1.5">• <span>Definição clara do problema</span></li>
            <li className="flex items-start gap-1.5">• <span>Levantamento e estratificação de dados</span></li>
            <li className="flex items-start gap-1.5">• <span>Análise de causa raiz (Ishikawa / 5 Porquês)</span></li>
            <li className="flex items-start gap-1.5">• <span>Elaboração do plano de ação 5W2H inicial</span></li>
          </ul>
        </div>

        {/* D - Executar */}
        <div className="p-5 bg-white dark:bg-slate-900 rounded-xl border border-amber-200 dark:border-amber-900/40 shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-amber-600 text-white text-xs font-black flex items-center justify-center">
              D
            </span>
            <h3 className="font-black text-sm text-amber-700 dark:text-amber-400 uppercase tracking-wider">
              Executar (Do)
            </h3>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Colocar em prática as atividades planejadas. Treinar os operadores envolvidos, comunicar as mudanças e anexar evidências de realização.
          </p>
          <ul className="text-xs space-y-1 text-slate-700 dark:text-slate-300">
            <li className="flex items-start gap-1.5">• <span>Comunicação e alinhamento com a equipe</span></li>
            <li className="flex items-start gap-1.5">• <span>Treinamento prático nos postos de trabalho</span></li>
            <li className="flex items-start gap-1.5">• <span>Execução estrita dos prazos acordados</span></li>
            <li className="flex items-start gap-1.5">• <span>Registro de evidências e apontamento do status</span></li>
          </ul>
        </div>

        {/* C - Verificar */}
        <div className="p-5 bg-white dark:bg-slate-900 rounded-xl border border-indigo-200 dark:border-indigo-900/40 shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-indigo-600 text-white text-xs font-black flex items-center justify-center">
              C
            </span>
            <h3 className="font-black text-sm text-indigo-700 dark:text-indigo-400 uppercase tracking-wider">
              Verificar (Check)
            </h3>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Medir periodicamente os indicadores de resultado. Comparar o valor alcançado com a linha de base e a meta para checar eficácia.
          </p>
          <ul className="text-xs space-y-1 text-slate-700 dark:text-slate-300">
            <li className="flex items-start gap-1.5">• <span>Lançamento manual rigoroso das medições</span></li>
            <li className="flex items-start gap-1.5">• <span>Comparação cronológica: medido vs meta</span></li>
            <li className="flex items-start gap-1.5">• <span>Avaliação de efeitos secundários</span></li>
            <li className="flex items-start gap-1.5">• <span>Auditoria de cumprimento dos prazos</span></li>
          </ul>
        </div>

        {/* A - Agir */}
        <div className="p-5 bg-white dark:bg-slate-900 rounded-xl border border-emerald-200 dark:border-emerald-900/40 shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-emerald-600 text-white text-xs font-black flex items-center justify-center">
              A
            </span>
            <h3 className="font-black text-sm text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
              Agir (Act)
            </h3>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Padronizar as soluções que funcionaram em Procedimentos Operacionais Padrão (POP). Corrigir desvios e reiniciar o ciclo se necessário.
          </p>
          <ul className="text-xs space-y-1 text-slate-700 dark:text-slate-300">
            <li className="flex items-start gap-1.5">• <span>Padronização oficial das rotinas de trabalho</span></li>
            <li className="flex items-start gap-1.5">• <span>Correção de desvios remanescentes</span></li>
            <li className="flex items-start gap-1.5">• <span>Registro corporativo de lições aprendidas</span></li>
            <li className="flex items-start gap-1.5">• <span>Sustentação do ganho a longo prazo</span></li>
          </ul>
        </div>
      </div>

      {/* Regras Operacionais e de Governança */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Bloco 1: Responsabilidades e Permissões */}
        <div className="p-5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3 shadow-xs">
          <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-bold text-sm">
            <Shield size={18} className="text-emerald-500" />
            <span>Regras de Responsabilidade e Atribuição</span>
          </div>

          <div className="text-xs space-y-2.5 text-slate-600 dark:text-slate-300 leading-relaxed">
            <p>
              • <strong>Criador do Projeto:</strong> É o proprietário do projeto. É a <em>única pessoa autorizada a atribuir ou trocar responsáveis</em> no projeto, nas atividades e nos indicadores. Nem administradores podem alterar essa responsabilidade.
            </p>
            <p>
              • <strong>Responsável Principal:</strong> Conduz o dia a dia do projeto, acompanha os indicadores e atualiza as informações sob sua alçada.
            </p>
            <p>
              • <strong>Responsáveis por Ações e Indicadores:</strong> Atualizam suas atividades, informam andamento, anexam evidências e lançam as medições de resultado.
            </p>
            <p>
              • <strong>Wilian e Administradores:</strong> Podem editar dados, auxiliar na execução e auditar registros em todos os projetos, respeitando a regra inviolável de que apenas o criador altera responsáveis.
            </p>
          </div>
        </div>

        {/* Bloco 2: Indicadores, Metas e Desempate */}
        <div className="p-5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3 shadow-xs">
          <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-bold text-sm">
            <Target size={18} className="text-emerald-500" />
            <span>Indicadores de Resultado e Cálculos</span>
          </div>

          <div className="text-xs space-y-2.5 text-slate-600 dark:text-slate-300 leading-relaxed">
            <p>
              • <strong>Obrigatoriedade:</strong> Todo projeto real deve nascer com pelo menos 1 indicador contendo linha de base (valor de partida) e meta clara.
            </p>
            <p>
              • <strong>Sentidos:</strong>
              <br />
              - <em>Menor é melhor:</em> perdas, avarias, custos, tempo de máquina parada, retrabalho.
              <br />
              - <em>Maior é melhor:</em> produtividade, eficiência, conformidade de auditoria, sacas produzidas.
            </p>
            <p>
              • <strong>Conclusão vs Meta:</strong> Concluir todas as atividades não significa atingir a meta. Um projeto pode ser concluído no cronograma com meta ainda não alcançada, exigindo novo plano de ação.
            </p>
            <p>
              • <strong>Critério de Medições:</strong> A medição mais recente avalia a situação atual, independentemente da ordem em que foi digitada.
            </p>
          </div>
        </div>
      </div>

      {/* Caixa de Ferramentas de Apoio Recomendadas */}
      <div className="p-5 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center gap-2 font-bold text-sm text-slate-900 dark:text-slate-100">
          <BookOpen size={18} className="text-sky-500" />
          <span>Ferramentas da Qualidade Integradas ao PDCA</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="font-bold text-slate-800 dark:text-slate-200 mb-1">5W2H</div>
            <div className="text-[11px] text-slate-500">O que, por que, onde, quando, quem, como e quanto custa.</div>
          </div>

          <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="font-bold text-slate-800 dark:text-slate-200 mb-1">Ishikawa (6M)</div>
            <div className="text-[11px] text-slate-500">Espinha de peixe: Método, Máquina, Mão de obra, Material, Medição e Meio.</div>
          </div>

          <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="font-bold text-slate-800 dark:text-slate-200 mb-1">5 Porquês</div>
            <div className="text-[11px] text-slate-500">Perguntar por que sucessivamente até identificar a causa raiz real.</div>
          </div>

          <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="font-bold text-slate-800 dark:text-slate-200 mb-1">Princípio de Pareto</div>
            <div className="text-[11px] text-slate-500">Regra 80/20: focar nas poucas causas vitais que geram a maioria dos problemas.</div>
          </div>

          <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="font-bold text-slate-800 dark:text-slate-200 mb-1">Lições Aprendidas</div>
            <div className="text-[11px] text-slate-500">Registro do conhecimento gerado para não repetir falhas do passado.</div>
          </div>
        </div>
      </div>
    </div>
  );
};

