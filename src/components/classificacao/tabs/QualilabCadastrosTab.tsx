import React, { useState } from 'react';
import { 
  QUALILAB_CATEGORIAS_FIXAS, 
  QualilabCategoria, 
  QualilabApontamento 
} from '../qualilabTypes';
import { SETORES_PADRAO_INICIAIS } from '../qualilabData';
import { 
  CheckCircle2, 
  ShieldCheck, 
  Plus, 
  Trash2, 
  Layers, 
  Users, 
  Building2, 
  Clock, 
  AlertCircle,
  Tag,
  Coffee,
  Flame,
  CupSoda,
  Send,
  Boxes,
  FileText
} from 'lucide-react';

interface QualilabCadastrosTabProps {
  subtipos: string[];
  responsaveis: string[];
  setores?: string[];
  apontamentos: QualilabApontamento[];
  onAddSubtipo: (subtipo: string) => void;
  onRemoveSubtipo: (subtipo: string) => void;
  onAddResponsavel: (nome: string) => void;
  onRemoveResponsavel: (nome: string) => void;
}

export const QualilabCadastrosTab: React.FC<QualilabCadastrosTabProps> = ({
  subtipos,
  responsaveis,
  setores = SETORES_PADRAO_INICIAIS,
  apontamentos,
  onAddSubtipo,
  onRemoveSubtipo,
  onAddResponsavel,
  onRemoveResponsavel
}) => {
  const [novoSubtipo, setNovoSubtipo] = useState('');
  const [novoResponsavel, setNovoResponsavel] = useState('');

  const handleAddSubtipo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoSubtipo.trim()) return;
    if (subtipos.some(s => s.toLowerCase() === novoSubtipo.trim().toLowerCase())) {
      alert('Este subtipo já existe.');
      return;
    }
    onAddSubtipo(novoSubtipo.trim());
    setNovoSubtipo('');
  };

  const handleAddResponsavel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoResponsavel.trim()) return;
    if (responsaveis.some(r => r.toLowerCase() === novoResponsavel.trim().toLowerCase())) {
      alert('Este colaborador já está cadastrado.');
      return;
    }
    onAddResponsavel(novoResponsavel.trim());
    setNovoResponsavel('');
  };

  const getCategoriaIcon = (cat: QualilabCategoria) => {
    switch (cat) {
      case 'Classificação Física': return <Coffee size={16} className="text-amber-500" />;
      case 'Torra': return <Flame size={16} className="text-orange-500" />;
      case 'Cupping': return <CupSoda size={16} className="text-emerald-500" />;
      case 'Atividade Geral': return <Layers size={16} className="text-blue-500" />;
      case 'Envio de Amostra': return <Send size={16} className="text-purple-500" />;
      case 'Liga': return <Boxes size={16} className="text-indigo-500" />;
      case 'Emissão de Guia': return <FileText size={16} className="text-rose-500" />;
    }
  };

  const getCategoriaDesc = (cat: QualilabCategoria) => {
    switch (cat) {
      case 'Classificação Física': return 'Análise de defeitos COB, percentual de umidade, impurezas e catação por peneiras 16+, 17/18.';
      case 'Torra': return 'Torrefação das amostras com padronização Agtron e curva controlada de temperatura.';
      case 'Cupping': return 'Prova de xícara (sensorial), avaliação SCA, identificação de bebidas finas e potenciais notas sensoriais.';
      case 'Atividade Geral': return 'Rotinas internas de apoio do laboratório, catação, pesagem, calibração e limpeza técnica.';
      case 'Envio de Amostra': return 'Empacotamento, etiquetagem e despacho expresso de amostras comerciais e de contra-prova.';
      case 'Liga': return 'Montagem, composição e homogeneização de lotes com base em especificações comerciais.';
      case 'Emissão de Guia': return 'Elaboração documental dos certificados, laudos de classificação e guias oficiais de liberação.';
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Banner Informativo dos Cadastros */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 border border-blue-900/40 rounded-2xl p-6 text-white shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-blue-500/10 rounded-full blur-3xl pointer-events-none -mr-16 -mt-16"></div>
        <div className="relative z-10 max-w-3xl space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30">
            <ShieldCheck size={14} className="text-blue-400" />
            <span>Cadastros & Parametrizações do QUALILAB</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight">
            Estrutura de Apoio e Regras Operacionais
          </h2>
          <p className="text-xs text-blue-200/80 leading-relaxed">
            As Categorias (Atividades) são padronizadas e fixas para garantir a integridade dos cálculos de produtividade e KPIs. Os Subtipos, Colaboradores e Setores são flexíveis e podem ser ajustados conforme a demanda da safra.
          </p>
        </div>
      </div>

      {/* Grid: Categorias Fixas */}
      <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span>
              Categorias Fixas (Atividades Principais a Medir)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Estas são as 7 atividades oficiais e fixas monitoradas no Dashboard QUALILAB
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
            7 Fixas Homologadas
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
          {QUALILAB_CATEGORIAS_FIXAS.map((cat, idx) => {
            const count = apontamentos.filter(a => a.categoria === cat).length;
            const concluidas = apontamentos.filter(a => a.categoria === cat && a.status === 'Concluído').length;

            return (
              <div 
                key={cat} 
                className="p-4 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-700/60 hover:border-blue-400 dark:hover:border-blue-600 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-white dark:bg-slate-800 shadow-xs flex items-center justify-center border border-slate-200 dark:border-slate-700">
                        {getCategoriaIcon(cat)}
                      </div>
                      <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
                        {cat}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-semibold">
                      #{idx + 1}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mb-3">
                    {getCategoriaDesc(cat)}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Apontamentos: <strong className="text-slate-800 dark:text-slate-200">{count}</strong></span>
                  <span>Concluídas: <strong className="text-emerald-600 dark:text-emerald-400">{concluidas}</strong></span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Grid Duplo: Subtipos Dinâmicos e Colaboradores */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Gestão de Subtipos Dinâmicos */}
        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Tag size={16} className="text-blue-600" />
                  Subtipos de Atividades (Detalhamento)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Adicione ou remova subtipos operacionais conforme necessidade
                </p>
              </div>
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {subtipos.length} cadastrados
              </span>
            </div>

            {/* Input Adicionar */}
            <form onSubmit={handleAddSubtipo} className="flex gap-2 mb-4">
              <input
                type="text"
                value={novoSubtipo}
                onChange={e => setNovoSubtipo(e.target.value)}
                placeholder="Nome do novo subtipo (ex: Amostra Especial)..."
                className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 outline-none"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl shadow-xs transition-colors flex items-center gap-1.5"
              >
                <Plus size={15} />
                <span>Adicionar</span>
              </button>
            </form>

            {/* Lista de Subtipos */}
            <div className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
              {subtipos.map(sub => {
                const count = apontamentos.filter(a => a.subtipo === sub).length;
                return (
                  <div 
                    key={sub}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                      <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                        {sub}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-[11px] font-mono text-slate-400">
                        {count} tarefas
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveSubtipo(sub)}
                        title="Remover subtipo"
                        className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded transition-colors"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Gestão de Responsáveis / Colaboradores */}
        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Users size={16} className="text-emerald-600" />
                  Colaboradores / Responsáveis do Laboratório
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Equipe técnica de analistas, classificadores e provadores
                </p>
              </div>
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {responsaveis.length} ativos
              </span>
            </div>

            {/* Input Adicionar */}
            <form onSubmit={handleAddResponsavel} className="flex gap-2 mb-4">
              <input
                type="text"
                value={novoResponsavel}
                onChange={e => setNovoResponsavel(e.target.value)}
                placeholder="Nome do colaborador (ex: Carlos Santos)..."
                className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 outline-none"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl shadow-xs transition-colors flex items-center gap-1.5"
              >
                <Plus size={15} />
                <span>Adicionar</span>
              </button>
            </form>

            {/* Lista de Responsáveis */}
            <div className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
              {responsaveis.map(resp => {
                const count = apontamentos.filter(a => a.responsavel === resp).length;
                const concluidas = apontamentos.filter(a => a.responsavel === resp && a.status === 'Concluído').length;
                return (
                  <div 
                    key={resp}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 flex items-center justify-center text-emerald-800 dark:text-emerald-300 font-bold text-[11px]">
                        {resp.slice(0, 2).toUpperCase()}
                      </div>
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {resp}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="text-emerald-600 font-bold">{concluidas}</span> / {count} entregues
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveResponsavel(resp)}
                        title="Remover colaborador"
                        className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded transition-colors"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Regras de Prazos & Prioridades do Sistema */}
      <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
          <Clock size={18} className="text-blue-600" />
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Regra Homologada de Prazos por Prioridade
          </h3>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-400">
          Ao registrar uma tarefa ou amostra, o prazo de entrega é calculado automaticamente adicionando dias úteis à Data de Entrada conforme o nível de prioridade estabelecido:
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
          <div className="p-4 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60">
            <div className="flex items-center justify-between mb-1">
              <span className="font-bold text-rose-700 dark:text-rose-300 text-xs">Crítica</span>
              <span className="text-xs font-mono font-bold text-rose-600 dark:text-rose-400">+0 dias</span>
            </div>
            <p className="text-[11px] text-rose-800/80 dark:text-rose-300/80">
              Prazo no mesmo dia da entrada. Exigência imediata de liberação física ou sensorial.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60">
            <div className="flex items-center justify-between mb-1">
              <span className="font-bold text-amber-700 dark:text-amber-300 text-xs">Alta</span>
              <span className="text-xs font-mono font-bold text-amber-600 dark:text-amber-400">+1 dia</span>
            </div>
            <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80">
              Prazo para o dia seguinte da entrada. Lotes para compra ou amostras para fechamento.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60">
            <div className="flex items-center justify-between mb-1">
              <span className="font-bold text-blue-700 dark:text-blue-300 text-xs">Média</span>
              <span className="text-xs font-mono font-bold text-blue-600 dark:text-blue-400">+2 dias</span>
            </div>
            <p className="text-[11px] text-blue-800/80 dark:text-blue-300/80">
              Fluxo padrão regular de classificação e repasse interno de amostras de pátio.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-100/70 dark:bg-slate-800/50 border border-slate-300 dark:border-slate-700">
            <div className="flex items-center justify-between mb-1">
              <span className="font-bold text-slate-700 dark:text-slate-300 text-xs">Baixa</span>
              <span className="text-xs font-mono font-bold text-slate-600 dark:text-slate-400">+3 dias</span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              Rotinas sem urgência de despacho comercial ou laudos prévios de estocagem.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
