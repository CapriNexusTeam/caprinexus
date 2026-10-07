import React, { useState } from 'react';
import { 
  NcAc2Record, 
  NcAc2FmeaItem, 
  NcAc2Plano5W2HItem 
} from '../../../types/ncAc2Types';
import { 
  Flame, 
  Plus, 
  Trash2, 
  Edit2, 
  Save, 
  ArrowRight, 
  AlertTriangle, 
  CheckCircle2, 
  HelpCircle, 
  Target,
  Sparkles,
  Info
} from 'lucide-react';

interface NcAc2FmeaTabProps {
  records: NcAc2Record[];
  activeRecordId: string | null;
  onSelectRecord: (id: string) => void;
  onSaveRecord: (record: NcAc2Record) => void;
  onNavigateTab: (tab: any) => void;
}

export const NcAc2FmeaTab: React.FC<NcAc2FmeaTabProps> = ({
  records,
  activeRecordId,
  onSelectRecord,
  onSaveRecord,
  onNavigateTab
}) => {
  const activeRecord = records.find(r => r.id === activeRecordId) || records[0];

  const [fmeaList, setFmeaList] = useState<NcAc2FmeaItem[]>(() => {
    return activeRecord?.fmea || [];
  });

  // Modal / Form para nova linha de FMEA
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);

  const [formModoFalha, setFormModoFalha] = useState('');
  const [formEfeito, setFormEfeito] = useState('');
  const [formCausa, setFormCausa] = useState('');
  const [formSeveridade, setFormSeveridade] = useState<number>(5);
  const [formOcorrencia, setFormOcorrencia] = useState<number>(5);
  const [formDeteccao, setFormDeteccao] = useState<number>(5);
  const [formAcaoRecomendada, setFormAcaoRecomendada] = useState('');
  const [formResponsavel, setFormResponsavel] = useState('');

  const [savedSuccess, setSavedSuccess] = useState(false);

  // Sincroniza quando muda o activeRecord
  React.useEffect(() => {
    if (activeRecord) {
      setFmeaList(activeRecord.fmea || []);
    }
  }, [activeRecord?.id]);

  if (!activeRecord) {
    return (
      <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
        <p className="text-sm text-slate-500">Nenhuma Não Conformidade cadastrada para FMEA.</p>
      </div>
    );
  }

  const handleOpenNewModal = () => {
    setEditingItemId(null);
    setFormModoFalha('');
    setFormEfeito('');
    setFormCausa(activeRecord.ishikawa?.causaRaizConclusiva || '');
    setFormSeveridade(5);
    setFormOcorrencia(5);
    setFormDeteccao(5);
    setFormAcaoRecomendada('');
    setFormResponsavel('');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (item: NcAc2FmeaItem) => {
    setEditingItemId(item.id);
    setFormModoFalha(item.modoFalha);
    setFormEfeito(item.efeitoPotencial);
    setFormCausa(item.causaPotencial);
    setFormSeveridade(item.severidade);
    setFormOcorrencia(item.ocorrencia);
    setFormDeteccao(item.deteccao);
    setFormAcaoRecomendada(item.acaoRecomendada || '');
    setFormResponsavel(item.responsavel || '');
    setIsModalOpen(true);
  };

  const handleSaveModalItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formModoFalha.trim() || !formEfeito.trim()) {
      alert('Informe o Modo de Falha e o Efeito Potencial.');
      return;
    }

    const calculatedRpn = formSeveridade * formOcorrencia * formDeteccao;

    let updatedList: NcAc2FmeaItem[];
    if (editingItemId) {
      updatedList = fmeaList.map(item => item.id === editingItemId ? {
        ...item,
        modoFalha: formModoFalha.trim(),
        efeitoPotencial: formEfeito.trim(),
        causaPotencial: formCausa.trim(),
        severidade: formSeveridade,
        ocorrencia: formOcorrencia,
        deteccao: formDeteccao,
        rpn: calculatedRpn,
        acaoRecomendada: formAcaoRecomendada.trim(),
        responsavel: formResponsavel.trim()
      } : item);
    } else {
      const newItem: NcAc2FmeaItem = {
        id: `fmea-${Date.now()}`,
        modoFalha: formModoFalha.trim(),
        efeitoPotencial: formEfeito.trim(),
        causaPotencial: formCausa.trim(),
        severidade: formSeveridade,
        ocorrencia: formOcorrencia,
        deteccao: formDeteccao,
        rpn: calculatedRpn,
        acaoRecomendada: formAcaoRecomendada.trim(),
        responsavel: formResponsavel.trim()
      };
      updatedList = [...fmeaList, newItem];
    }

    setFmeaList(updatedList);
    const updatedRecord: NcAc2Record = {
      ...activeRecord,
      fmea: updatedList,
      atualizadoEm: new Date().toISOString()
    };
    onSaveRecord(updatedRecord);
    setIsModalOpen(false);
  };

  const handleDeleteItem = (id: string) => {
    if (!confirm('Deseja excluir esta linha da matriz FMEA?')) return;
    const updated = fmeaList.filter(f => f.id !== id);
    setFmeaList(updated);
    onSaveRecord({
      ...activeRecord,
      fmea: updated,
      atualizadoEm: new Date().toISOString()
    });
  };

  // CONVERTER LINHA FMEA DIRETAMENTE EM AÇÃO 5W2H
  const handleConvertTo5W2H = (item: NcAc2FmeaItem) => {
    const existing5W2H = activeRecord.planos5W2H || [];
    
    // Verifica se já não foi convertida
    const jaExiste = existing5W2H.some(p => p.origemFmeaId === item.id);
    if (jaExiste) {
      if (!confirm('Já existe uma ação 5W2H gerada para este item do FMEA. Deseja criar outra mesmo assim?')) {
        onNavigateTab('plano5w2h');
        return;
      }
    }

    const todayStr = new Date().toISOString().split('T')[0];
    const deadlineStr = new Date(Date.now() + 7 * 84600000).toISOString().split('T')[0];

    const novaAcao5W2H: NcAc2Plano5W2HItem = {
      id: `5w2h-fmea-${Date.now()}`,
      what: item.acaoRecomendada || `Mitigação da falha: ${item.modoFalha}`,
      why: `Reduzir RPN de ${item.rpn} pontos e prevenir efeito: ${item.efeitoPotencial}`,
      where: activeRecord.onde || 'Local da Ocorrência',
      whenStart: todayStr,
      whenDeadline: deadlineStr,
      who: item.responsavel || activeRecord.emitente || 'Responsável',
      how: `Tratar causa raiz: ${item.causaPotencial || 'Analisar processo'} com ação de bloqueio definitivo`,
      howMuch: 0,
      priority: item.rpn >= 200 ? 'Crítica' : item.rpn >= 100 ? 'Alta' : 'Média',
      status: 'Não Iniciado',
      origemFmeaId: item.id,
      observacoes: `Gerado automaticamente a partir da Matriz FMEA da ${activeRecord.numRegistro} (RPN ${item.rpn})`
    };

    const updatedRecord: NcAc2Record = {
      ...activeRecord,
      planos5W2H: [...existing5W2H, novaAcao5W2H],
      atualizadoEm: new Date().toISOString()
    };

    onSaveRecord(updatedRecord);
    alert(`Ação 5W2H criada com sucesso para a falha "${item.modoFalha}"! Redirecionando para a aba do Plano de Ação...`);
    onNavigateTab('plano5w2h');
  };

  return (
    <div className="space-y-6">
      {/* SELETOR SUPERIOR DA NC */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
            <Flame size={20} />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              Matriz FMEA (Análise de Modos de Falha e Efeitos)
              <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300">
                {activeRecord.numRegistro}
              </span>
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Desvio: <strong className="text-slate-700 dark:text-slate-300">{activeRecord.descricaoDesvio}</strong>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeRecord.id}
            onChange={e => onSelectRecord(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-amber-500 outline-none"
          >
            {records.map(r => (
              <option key={r.id} value={r.id}>
                {r.numRegistro} — {r.departamento}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleOpenNewModal}
            className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs flex items-center gap-1.5 transition shadow-sm cursor-pointer"
          >
            <Plus size={14} />
            Nova Análise FMEA
          </button>
        </div>
      </div>

      {/* GUIA DE CRITÉRIOS RPN */}
      <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
        <div className="flex items-center gap-2 p-2 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
          <span className="w-3 h-3 rounded-full bg-emerald-500"></span>
          <div>
            <span className="font-bold text-slate-800 dark:text-slate-200">RPN &lt; 100</span>
            <p className="text-[10px] text-slate-500">Risco Baixo (Controlado)</p>
          </div>
        </div>

        <div className="flex items-center gap-2 p-2 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
          <span className="w-3 h-3 rounded-full bg-amber-500"></span>
          <div>
            <span className="font-bold text-slate-800 dark:text-slate-200">RPN 100 - 199</span>
            <p className="text-[10px] text-slate-500">Risco Moderado</p>
          </div>
        </div>

        <div className="flex items-center gap-2 p-2 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
          <span className="w-3 h-3 rounded-full bg-orange-500"></span>
          <div>
            <span className="font-bold text-slate-800 dark:text-slate-200">RPN 200 - 299</span>
            <p className="text-[10px] text-slate-500">Risco Alto (Ação Urgente)</p>
          </div>
        </div>

        <div className="flex items-center gap-2 p-2 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
          <span className="w-3 h-3 rounded-full bg-rose-600"></span>
          <div>
            <span className="font-bold text-slate-800 dark:text-slate-200">RPN &ge; 300</span>
            <p className="text-[10px] text-slate-500">Risco Crítico (Bloqueio Total)</p>
          </div>
        </div>
      </div>

      {/* TABELA DA MATRIZ FMEA */}
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h5 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
            Matriz Estruturada de Riscos (RPN = Severidade × Ocorrência × Detecção)
          </h5>
          <span className="text-[11px] font-bold text-slate-400">
            {fmeaList.length} falha{fmeaList.length === 1 ? '' : 's'} analisada{fmeaList.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold bg-slate-50/70 dark:bg-slate-800/40">
                <th className="py-2.5 px-3 min-w-[140px]">Modo de Falha</th>
                <th className="py-2.5 px-3 min-w-[150px]">Efeito Potencial</th>
                <th className="py-2.5 px-3 min-w-[150px]">Causa Potencial</th>
                <th className="py-2.5 px-2 text-center" title="Severidade (1 a 10)">S</th>
                <th className="py-2.5 px-2 text-center" title="Ocorrência (1 a 10)">O</th>
                <th className="py-2.5 px-2 text-center" title="Detecção (1 a 10)">D</th>
                <th className="py-2.5 px-3 text-center" title="RPN = S × O × D">RPN</th>
                <th className="py-2.5 px-3 min-w-[160px]">Ação Recomendada</th>
                <th className="py-2.5 px-3 min-w-[110px]">Responsável</th>
                <th className="py-2.5 px-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {fmeaList.map(item => {
                const rpnColorClass = item.rpn >= 300 
                  ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-200 border-rose-300 dark:border-rose-800'
                  : item.rpn >= 200
                  ? 'bg-orange-100 text-orange-800 dark:bg-orange-950/80 dark:text-orange-200 border-orange-300 dark:border-orange-800'
                  : item.rpn >= 100
                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-200 border-amber-300 dark:border-amber-800'
                  : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-200 border-emerald-300 dark:border-emerald-800';

                return (
                  <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-3 font-bold text-slate-800 dark:text-slate-100">
                      {item.modoFalha}
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                      {item.efeitoPotencial}
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                      {item.causaPotencial || '-'}
                    </td>
                    <td className="py-3 px-2 text-center font-mono font-bold text-slate-700 dark:text-slate-300">
                      {item.severidade}
                    </td>
                    <td className="py-3 px-2 text-center font-mono font-bold text-slate-700 dark:text-slate-300">
                      {item.ocorrencia}
                    </td>
                    <td className="py-3 px-2 text-center font-mono font-bold text-slate-700 dark:text-slate-300">
                      {item.deteccao}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span className={`inline-block px-2.5 py-1 rounded-lg font-mono font-black text-xs border ${rpnColorClass}`}>
                        {item.rpn}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                      {item.acaoRecomendada || '-'}
                    </td>
                    <td className="py-3 px-3 text-slate-500 font-medium">
                      {item.responsavel || '-'}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleConvertTo5W2H(item)}
                          className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/80 text-indigo-700 dark:text-indigo-300 font-bold transition text-[11px] flex items-center gap-1 cursor-pointer"
                          title="Converter esta falha em Ação no Plano 5W2H"
                        >
                          <Target size={12} />
                          Gerar 5W2H
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(item)}
                          className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                          title="Editar linha FMEA"
                        >
                          <Edit2 size={13} />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteItem(item.id)}
                          className="p-1 rounded text-slate-400 hover:text-rose-500 cursor-pointer"
                          title="Excluir"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {fmeaList.length === 0 && (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-slate-400 italic">
                    Nenhum modo de falha cadastrado nesta Não Conformidade. Clique no botão acima para adicionar.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* NAVEGAÇÃO INFERIOR */}
        <div className="flex items-center justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => onNavigateTab('plano5w2h')}
            className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs flex items-center gap-2 transition shadow-md cursor-pointer"
          >
            Avançar para o Plano de Ação 5W2H
            <ArrowRight size={15} />
          </button>
        </div>
      </div>

      {/* MODAL PARA ADICIONAR / EDITAR LINHA NO FMEA */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Flame size={16} className="text-amber-500" />
                {editingItemId ? 'Editar Linha da Matriz FMEA' : 'Nova Linha de Risco FMEA'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveModalItem} className="p-6 overflow-y-auto space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Modo de Falha Potencial *
                </label>
                <input
                  type="text"
                  required
                  placeholder="De que forma a falha pode se manifestar?"
                  value={formModoFalha}
                  onChange={e => setFormModoFalha(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Efeito Potencial da Falha *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Qual o impacto para o cliente ou operação se a falha ocorrer?"
                  value={formEfeito}
                  onChange={e => setFormEfeito(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Causa Potencial da Falha
                </label>
                <input
                  type="text"
                  placeholder="Qual o mecanismo ou causa geradora?"
                  value={formCausa}
                  onChange={e => setFormCausa(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              {/* Sliders / Inputs S, O, D */}
              <div className="grid grid-cols-3 gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Severidade (1-10)
                  </label>
                  <select
                    value={formSeveridade}
                    onChange={e => setFormSeveridade(Number(e.target.value))}
                    className="w-full px-2 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-bold"
                  >
                    {[1,2,3,4,5,6,7,8,9,10].map(v => (
                      <option key={v} value={v}>{v} - {v >= 8 ? 'Extrema' : v >= 5 ? 'Média' : 'Baixa'}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Ocorrência (1-10)
                  </label>
                  <select
                    value={formOcorrencia}
                    onChange={e => setFormOcorrencia(Number(e.target.value))}
                    className="w-full px-2 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-bold"
                  >
                    {[1,2,3,4,5,6,7,8,9,10].map(v => (
                      <option key={v} value={v}>{v} - {v >= 8 ? 'Frequente' : v >= 5 ? 'Ocasional' : 'Rara'}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Detecção (1-10)
                  </label>
                  <select
                    value={formDeteccao}
                    onChange={e => setFormDeteccao(Number(e.target.value))}
                    className="w-full px-2 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-bold"
                  >
                    {[1,2,3,4,5,6,7,8,9,10].map(v => (
                      <option key={v} value={v}>{v} - {v >= 8 ? 'Difícil' : v >= 5 ? 'Moderada' : 'Fácil'}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* RPN Previsto */}
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between">
                <span className="font-bold text-amber-900 dark:text-amber-200">
                  RPN Calculado (S × O × D):
                </span>
                <span className="font-mono text-base font-black text-amber-700 dark:text-amber-400">
                  {formSeveridade * formOcorrencia * formDeteccao}
                </span>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Ação Recomendada de Mitigação
                </label>
                <input
                  type="text"
                  placeholder="Qual medida corretiva ou preventiva deve ser tomada?"
                  value={formAcaoRecomendada}
                  onChange={e => setFormAcaoRecomendada(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Responsável pela Ação
                </label>
                <input
                  type="text"
                  placeholder="Nome do responsável"
                  value={formResponsavel}
                  onChange={e => setFormResponsavel(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-400 font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold cursor-pointer transition shadow-md"
                >
                  Salvar Linha FMEA
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
