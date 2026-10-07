import React, { useState, useEffect } from 'react';
import { NcAc2Record, NcAc2IshikawaData } from '../../../types/ncAc2Types';
import { 
  GitFork, 
  Plus, 
  Trash2, 
  Save, 
  ArrowRight, 
  CheckCircle2, 
  ShieldAlert, 
  Settings, 
  Cpu, 
  Users, 
  Box, 
  Ruler, 
  Leaf,
  Target
} from 'lucide-react';

interface NcAc2IshikawaTabProps {
  records: NcAc2Record[];
  activeRecordId: string | null;
  onSelectRecord: (id: string) => void;
  onSaveRecord: (record: NcAc2Record) => void;
  onNavigateTab: (tab: any) => void;
}

type MType = 'metodo' | 'maquina' | 'maoDeObra' | 'material' | 'medicao' | 'meioAmbiente';

const CATEGORIAS_6M: Array<{ key: MType; label: string; icon: React.ReactNode; color: string; desc: string }> = [
  { key: 'metodo', label: 'Método', icon: <Settings size={16} />, color: 'text-indigo-500 bg-indigo-500/10 border-indigo-200 dark:border-indigo-800', desc: 'Procedimentos, instruções de trabalho e rotinas' },
  { key: 'maquina', label: 'Máquina', icon: <Cpu size={16} />, color: 'text-sky-500 bg-sky-500/10 border-sky-200 dark:border-sky-800', desc: 'Equipamentos, ferramentas, válvulas e instrumentação' },
  { key: 'maoDeObra', label: 'Mão de Obra', icon: <Users size={16} />, color: 'text-amber-500 bg-amber-500/10 border-amber-200 dark:border-amber-800', desc: 'Habilidades, capacitação, atenção e comunicação' },
  { key: 'material', label: 'Material', icon: <Box size={16} />, color: 'text-orange-500 bg-orange-500/10 border-orange-200 dark:border-orange-800', desc: 'Matéria-prima, café em grão, embalagens e insumos' },
  { key: 'medicao', label: 'Medição', icon: <Ruler size={16} />, color: 'text-emerald-500 bg-emerald-500/10 border-emerald-200 dark:border-emerald-800', desc: 'Gabaritos, escalas, calibrações e métricas' },
  { key: 'meioAmbiente', label: 'Meio Ambiente', icon: <Leaf size={16} />, color: 'text-teal-500 bg-teal-500/10 border-teal-200 dark:border-teal-800', desc: 'Temperatura, iluminação, umidade, poeira e espaço' }
];

export const NcAc2IshikawaTab: React.FC<NcAc2IshikawaTabProps> = ({
  records,
  activeRecordId,
  onSelectRecord,
  onSaveRecord,
  onNavigateTab
}) => {
  const activeRecord = records.find(r => r.id === activeRecordId) || records[0];

  const [ishikawa, setIshikawa] = useState<NcAc2IshikawaData>(() => {
    return activeRecord?.ishikawa || {
      metodo: [],
      maquina: [],
      maoDeObra: [],
      material: [],
      medicao: [],
      meioAmbiente: [],
      causaRaizConclusiva: ''
    };
  });

  const [newCauseText, setNewCauseText] = useState<Record<MType, string>>({
    metodo: '',
    maquina: '',
    maoDeObra: '',
    material: '',
    medicao: '',
    meioAmbiente: ''
  });

  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    if (activeRecord) {
      setIshikawa(activeRecord.ishikawa || {
        metodo: [],
        maquina: [],
        maoDeObra: [],
        material: [],
        medicao: [],
        meioAmbiente: [],
        causaRaizConclusiva: ''
      });
    }
  }, [activeRecord?.id]);

  if (!activeRecord) {
    return (
      <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
        <p className="text-sm text-slate-500">Nenhuma Não Conformidade cadastrada para análise de causa.</p>
      </div>
    );
  }

  const handleAddCause = (cat: MType) => {
    const text = newCauseText[cat].trim();
    if (!text) return;
    setIshikawa(prev => ({
      ...prev,
      [cat]: [...(prev[cat] || []), text]
    }));
    setNewCauseText(prev => ({ ...prev, [cat]: '' }));
  };

  const handleRemoveCause = (cat: MType, index: number) => {
    setIshikawa(prev => ({
      ...prev,
      [cat]: prev[cat].filter((_, i) => i !== index)
    }));
  };

  const handleSave = () => {
    const updated: NcAc2Record = {
      ...activeRecord,
      ishikawa,
      atualizadoEm: new Date().toISOString()
    };
    onSaveRecord(updated);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  return (
    <div className="space-y-6">
      {/* SELETOR SUPERIOR DA NC */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
            <GitFork size={20} />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              Diagrama de Causa Raiz (Ishikawa 6Ms)
              <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300">
                {activeRecord.numRegistro}
              </span>
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Desvio: <strong className="text-slate-700 dark:text-slate-300">{activeRecord.descricaoDesvio}</strong>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={activeRecord.id}
            onChange={e => onSelectRecord(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
          >
            {records.map(r => (
              <option key={r.id} value={r.id}>
                {r.numRegistro} — {r.departamento}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* DIAGRAMA INTERATIVO DOS 6Ms */}
      <div className="p-6 rounded-3xl bg-gradient-to-b from-slate-50 to-white dark:from-slate-950 dark:to-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
        {/* Cabeçalho do Diagrama com a "Cabeça do Peixe" (Efeito) */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Análise Multicausal por Categoria
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-800 dark:text-rose-200 max-w-lg text-right">
            <span className="text-[10px] uppercase font-bold tracking-wider text-rose-500 block mb-0.5">
              Efeito / Não Conformidade (Cabeça do Peixe)
            </span>
            <p className="text-xs font-bold truncate">
              {activeRecord.descricaoDesvio}
            </p>
          </div>
        </div>

        {/* Grade das 6 Espinhas (3 em cima, 3 em baixo) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {CATEGORIAS_6M.map(cat => {
            const causas = ishikawa[cat.key] || [];

            return (
              <div 
                key={cat.key}
                className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold border ${cat.color}`}>
                      {cat.icon}
                      {cat.label}
                    </span>
                    <span className="text-[11px] font-bold text-slate-400">
                      {causas.length} causa{causas.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-400 mb-3 line-clamp-1">
                    {cat.desc}
                  </p>

                  {/* Lista de Causas desta Espinha */}
                  <div className="space-y-1.5 mb-3 min-h-[90px]">
                    {causas.map((c, idx) => (
                      <div 
                        key={idx}
                        className="group flex items-start justify-between gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/50 text-xs"
                      >
                        <span className="text-slate-700 dark:text-slate-200 flex-1 leading-snug">
                          • {c}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveCause(cat.key, idx)}
                          className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-rose-500 transition p-0.5 cursor-pointer"
                          title="Remover causa"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))}
                    {causas.length === 0 && (
                      <div className="h-[90px] flex items-center justify-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-slate-400 text-xs italic">
                        Nenhuma causa apontada
                      </div>
                    )}
                  </div>
                </div>

                {/* Input para adicionar nova causa */}
                <div className="flex gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <input
                    type="text"
                    placeholder={`Adicionar causa em ${cat.label}...`}
                    value={newCauseText[cat.key]}
                    onChange={e => setNewCauseText(prev => ({ ...prev, [cat.key]: e.target.value }))}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCause(cat.key);
                      }
                    }}
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddCause(cat.key)}
                    className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs cursor-pointer transition shrink-0"
                  >
                    <Plus size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* CONCLUSÃO DA CAUSA RAIZ */}
        <div className="p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="text-xs font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider flex items-center gap-2">
              <Target size={16} />
              Causa Raiz Fundamental Conclusiva
            </span>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-600 dark:text-slate-300 font-semibold">Categoria Predominante:</span>
              <select
                value={ishikawa.categoriaPrincipal || 'Método'}
                onChange={e => setIshikawa(prev => ({ ...prev, categoriaPrincipal: e.target.value as any }))}
                className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-amber-400 dark:border-amber-700 text-xs font-bold text-amber-900 dark:text-amber-200 outline-none"
              >
                <option value="Método">Método</option>
                <option value="Máquina">Máquina</option>
                <option value="Mão de Obra">Mão de Obra</option>
                <option value="Material">Material</option>
                <option value="Medição">Medição</option>
                <option value="Meio Ambiente">Meio Ambiente</option>
              </select>
            </div>
          </div>

          <textarea
            rows={3}
            value={ishikawa.causaRaizConclusiva || ''}
            onChange={e => setIshikawa(prev => ({ ...prev, causaRaizConclusiva: e.target.value }))}
            placeholder="Com base no cruzamento das causas acima, determine a Causa Raiz principal que de fato originou a Não Conformidade..."
            className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800 rounded-xl text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-500 font-medium leading-relaxed"
          />
        </div>

        {/* BARRA DE AÇÃO INFERIOR */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
          <div>
            {savedSuccess && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 font-bold text-xs border border-emerald-300 animate-pulse">
                <CheckCircle2 size={14} />
                Análise de Causa salva com sucesso!
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-2 transition shadow-md cursor-pointer"
            >
              <Save size={15} />
              Salvar Análise de Causa
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('pareto')}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
            >
              Ver Gráfico de Pareto
              <ArrowRight size={14} />
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('fmea')}
              className="px-4 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-amber-700 dark:text-amber-300 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer border border-amber-300 dark:border-amber-800"
            >
              Avançar para FMEA
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
