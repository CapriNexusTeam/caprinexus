import React, { useMemo, useState } from 'react';
import { CheckCircle2, ClipboardCheck, ShieldCheck, UserCheck } from 'lucide-react';
import { AcessoChecklistLogistica, ChecklistOperacionalLogistica } from '../types';

interface ChecklistsAcessoTabProps {
  registros: ChecklistOperacionalLogistica[];
  onSalvar: (registro: ChecklistOperacionalLogistica) => void;
}

const ACESSOS: Array<{ id: AcessoChecklistLogistica; label: string; descricao: string; itens: string[] }> = [
  { id: 'recebimento_patio', label: 'Recebimento e Pátio', descricao: 'Chegada, docas, segurança e descarga.', itens: ['Pátio e vias de circulação inspecionados', 'Docas liberadas e sinalizadas', 'Veículos agendados conferidos', 'EPIs e equipamentos disponíveis', 'Pendências de descarga registradas'] },
  { id: 'armazem_lag', label: 'Armazém e LAG', descricao: 'Ruas, slotting e ocupação física.', itens: ['Ocupação das ruas revisada', 'Lotes e identificação conferidos', 'Capacidade crítica verificada', 'Movimentações lançadas no LAG', 'Divergências registradas para tratativa'] },
  { id: 'expedicao', label: 'Expedição', descricao: 'Separação, carregamento e liberação.', itens: ['Programação de cargas confirmada', 'Lotes separados e identificados', 'Documentação de embarque conferida', 'Carregamentos em andamento monitorados', 'Saídas e ocorrências registradas'] },
  { id: 'supervisao', label: 'Supervisão e Gerência', descricao: 'Visão consolidada, bloqueios e prioridades.', itens: ['Checklists dos acessos revisados', 'Fila do pátio analisada', 'Capacidade e riscos avaliados', 'Pendências críticas direcionadas', 'Prioridades do turno comunicadas'] }
];

export const ChecklistsAcessoTab: React.FC<ChecklistsAcessoTabProps> = ({ registros, onSalvar }) => {
  const [acesso, setAcesso] = useState<AcessoChecklistLogistica>('recebimento_patio');
  const [responsavel, setResponsavel] = useState('');
  const [observacao, setObservacao] = useState('');
  const [itens, setItens] = useState<Record<string, boolean>>({});
  const atual = ACESSOS.find(item => item.id === acesso)!;
  const concluidos = atual.itens.filter(item => itens[item]).length;
  const ultimoPorAcesso = useMemo(() => ACESSOS.reduce<Record<string, ChecklistOperacionalLogistica | undefined>>((acc, item) => {
    acc[item.id] = registros.filter(registro => registro.acesso === item.id).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))[0];
    return acc;
  }, {}), [registros]);

  const trocarAcesso = (novoAcesso: AcessoChecklistLogistica) => {
    setAcesso(novoAcesso);
    setItens({});
    setObservacao('');
  };

  const salvar = () => {
    if (!responsavel.trim()) return;
    onSalvar({ id: `checklist_${Date.now()}`, acesso, data: new Date().toISOString().slice(0, 10), responsavel: responsavel.trim(), itens, observacao: observacao.trim() || undefined, criadoEm: new Date().toISOString() });
    setItens({});
    setObservacao('');
  };

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-teal-200/80 bg-teal-50/85 p-4 dark:border-teal-900/70 dark:bg-teal-950/35">
        <div className="flex items-start gap-3"><ShieldCheck className="mt-0.5 text-teal-600 dark:text-teal-400" size={22} /><div><h2 className="font-black text-slate-800 dark:text-white">Checklists separados por acesso</h2><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Cada equipe registra somente a rotina do seu ponto operacional. Nesta etapa, os dados ficam salvos localmente neste navegador.</p></div></div>
      </section>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {ACESSOS.map(item => { const ultimo = ultimoPorAcesso[item.id]; return <button key={item.id} type="button" onClick={() => trocarAcesso(item.id)} className={`rounded-2xl border p-4 text-left transition ${acesso === item.id ? 'border-teal-500 bg-teal-600 text-white shadow-md' : 'border-slate-200 bg-white hover:border-teal-300 dark:border-slate-700 dark:bg-slate-900'}`}><p className="font-extrabold">{item.label}</p><p className={`mt-1 text-xs ${acesso === item.id ? 'text-teal-50' : 'text-slate-500 dark:text-slate-400'}`}>{item.descricao}</p><p className={`mt-3 text-xs font-bold ${acesso === item.id ? 'text-teal-100' : ultimo ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>{ultimo ? `Último: ${new Date(`${ultimo.data}T12:00:00`).toLocaleDateString('pt-BR')}` : 'Sem registro local'}</p></button>; })}
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div><h3 className="flex items-center gap-2 font-black text-slate-800 dark:text-white"><ClipboardCheck size={20} className="text-teal-600" />{atual.label}</h3><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{concluidos} de {atual.itens.length} itens concluídos.</p></div><label className="text-sm font-bold text-slate-600 dark:text-slate-300">Responsável<input value={responsavel} onChange={event => setResponsavel(event.target.value)} placeholder="Informe o responsável" className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white" /></label></div>
        <div className="mt-5 space-y-2">{atual.itens.map(item => <label key={item} className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-100 p-3 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"><input type="checkbox" checked={Boolean(itens[item])} onChange={() => setItens(prev => ({ ...prev, [item]: !prev[item] }))} className="h-4 w-4 accent-teal-600" /><span className="text-sm font-medium text-slate-700 dark:text-slate-200">{item}</span></label>)}</div>
        <label className="mt-4 block text-sm font-bold text-slate-600 dark:text-slate-300">Observações<textarea value={observacao} onChange={event => setObservacao(event.target.value)} rows={3} placeholder="Registre desvios ou pendências, se houver." className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white" /></label>
        <button type="button" disabled={!responsavel.trim()} onClick={salvar} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-black text-white transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50"><CheckCircle2 size={17} />Salvar checklist local</button>
      </section>
      <p className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400"><UserCheck size={15} />Os registros serão vinculados a usuários reais quando as permissões e a persistência em banco forem aprovadas.</p>
    </div>
  );
};
