// src/components/ordensServico/components/ManutencaoPlanoPreventivoModal.tsx - Cadastro e Edição de Planos Preventivos
import React, { useState, useEffect } from 'react';
import { 
  X, 
  Calendar, 
  Wrench, 
  Clock, 
  CheckSquare, 
  Plus, 
  Trash2, 
  Search, 
  ShieldCheck,
  User,
  Sparkles
} from 'lucide-react';
import { PlanoPreventiva, OsPeriodicity } from '../types';
import { manutencaoService } from '../../../services/manutencaoService';
import { useNotify } from '../../../context/NotificationContext';
import { useFirestoreCollection } from '../../../hooks/useFirestoreCollection';
import { AssetRecord } from '../../inventarioPatrimonial/types';

interface ManutencaoPlanoPreventivoModalProps {
  isOpen: boolean;
  plano?: PlanoPreventiva | null;
  onClose: () => void;
  onSuccess?: () => void;
}

const PERIODICIDADES: OsPeriodicity[] = [
  'Diária',
  'Semanal',
  'Quinzenal',
  'Mensal',
  'Bimestral',
  'Trimestral',
  'Semestral',
  'Anual'
];

export const ManutencaoPlanoPreventivoModal: React.FC<ManutencaoPlanoPreventivoModalProps> = ({
  isOpen,
  plano,
  onClose,
  onSuccess
}) => {
  const { notify } = useNotify();

  const { data: ativosPatrimonio } = useFirestoreCollection<AssetRecord>('inventario_patrimonial', {
    orderByField: 'tag',
    orderDirection: 'asc'
  });

  const [titulo, setTitulo] = useState('');
  const [selectedAtivo, setSelectedAtivo] = useState<AssetRecord | null>(null);
  const [searchAtivoQuery, setSearchAtivoQuery] = useState('');
  const [showAssetDropdown, setShowAssetDropdown] = useState(false);
  const [periodicidade, setPeriodicidade] = useState<OsPeriodicity>('Mensal');
  const [proximaExecucao, setProximaExecucao] = useState('');
  const [tempoEstimadoHoras, setTempoEstimadoHoras] = useState<number>(1);
  const [responsavelPadrao, setResponsavelPadrao] = useState('Equipe de Manutenção');
  const [departamento, setDepartamento] = useState('');
  const [descricao, setDescricao] = useState('');
  const [checklist, setChecklist] = useState<string[]>([]);
  const [checklistItemInput, setChecklistItemInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isConfirmDeleteOpen, setIsConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    if (plano) {
      setTitulo(plano.titulo);
      setPeriodicidade(plano.periodicidade || 'Mensal');
      setProximaExecucao(plano.proximaExecucao || '');
      setTempoEstimadoHoras(plano.tempoEstimadoHoras || 1);
      setResponsavelPadrao(plano.responsavelPadrao || 'Equipe de Manutenção');
      setDepartamento(plano.departamento || '');
      setDescricao(plano.descricao || '');
      setChecklist(plano.checklist ? [...plano.checklist] : []);
      if (plano.ativoTag && ativosPatrimonio) {
        const found = ativosPatrimonio.find(a => a.tag === plano.ativoTag);
        if (found) {
          setSelectedAtivo(found);
          setSearchAtivoQuery(`${found.tag} - ${found.description}`);
        }
      }
    } else {
      setTitulo('');
      setSelectedAtivo(null);
      setSearchAtivoQuery('');
      setPeriodicidade('Mensal');
      setDepartamento('');
      setDescricao('');
      // Próxima execução sugerida para 30 dias
      const d = new Date();
      d.setDate(d.getDate() + 30);
      setProximaExecucao(d.toISOString().split('T')[0]);
      setTempoEstimadoHoras(1);
      setResponsavelPadrao('Equipe de Manutenção');
      setChecklist([
        'Inspeção visual geral de fixações e estruturas',
        'Verificação de ruídos e vibrações anormais',
        'Checagem do nível de lubrificante / graxa nos mancais',
        'Limpeza técnica de filtros e aletas'
      ]);
    }
  }, [plano, isOpen, ativosPatrimonio]);

  const filteredAtivos = (ativosPatrimonio || []).filter(a => {
    if (!searchAtivoQuery.trim()) return true;
    const q = searchAtivoQuery.toLowerCase();
    return (
      (a.tag && a.tag.toLowerCase().includes(q)) ||
      (a.description && a.description.toLowerCase().includes(q)) ||
      (a.macroArea && a.macroArea.toLowerCase().includes(q)) ||
      (a.setor && a.setor.toLowerCase().includes(q))
    );
  });

  const handleSelectAtivo = (ativo: AssetRecord) => {
    setSelectedAtivo(ativo);
    setSearchAtivoQuery(`${ativo.tag} - ${ativo.description}`);
    setShowAssetDropdown(false);
    if (!titulo) {
      setTitulo(`Plano Preventivo - ${ativo.description}`);
    }
  };

  const handleAddChecklistItem = () => {
    if (!checklistItemInput.trim()) return;
    setChecklist(prev => [...prev, checklistItemInput.trim()]);
    setChecklistItemInput('');
  };

  const handleRemoveChecklistItem = (idx: number) => {
    setChecklist(prev => prev.filter((_, i) => i !== idx));
  };

  const handleDeletePlano = () => {
    if (!plano?.id) return;
    setIsConfirmDeleteOpen(true);
  };

  const handleConfirmDeleteEfetivo = async () => {
    if (!plano?.id) return;
    setIsConfirmDeleteOpen(false);
    setIsSubmitting(true);
    try {
      await manutencaoService.excluirPlanoPreventivo(plano.id);
      notify.success(`O plano preventivo "${plano.titulo}" foi excluído com sucesso.`, 'Plano Excluído');
      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      notify.error(err?.message || 'Falha ao excluir o plano preventivo.', 'Erro ao Excluir');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!titulo.trim()) {
      notify.warning('Informe o título da rotina preventiva.', 'Título Obrigatório');
      return;
    }

    if (!selectedAtivo) {
      notify.warning('Selecione o equipamento no catálogo patrimonial.', 'Ativo Obrigatório');
      return;
    }

    setIsSubmitting(true);
    try {
      await manutencaoService.salvarPlanoPreventivo({
        id: plano?.id,
        titulo: titulo.trim(),
        descricao: descricao.trim(),
        departamento: departamento.trim() as any,
        ativoId: selectedAtivo.id,
        ativoTag: selectedAtivo.tag,
        ativoDescricao: selectedAtivo.description,
        periodicidade,
        proximaExecucao,
        tempoEstimadoHoras,
        responsavelPadrao: responsavelPadrao.trim(),
        checklist,
        ativo: true
      });

      notify.success(`O plano de manutenção preventiva "${titulo}" foi configurado com sucesso.`, 'Plano Salvo!');

      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      notify.error(err?.message || 'Falha ao gravar no banco.', 'Erro ao Salvar Plano');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-950/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Calendar size={20} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {plano?.id ? 'Editar Plano Preventivo' : 'Novo Plano de Manutenção Preventiva'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Cadastre parâmetros técnicos, frequência de inspeção e itens do checklist.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          
          {/* Título da Rotina */}
          <div>
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
              Título da Rotina Preventiva <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={titulo}
              onChange={e => setTitulo(e.target.value)}
              placeholder="Ex: Lubrificação Quinzenal dos Mancais e Redutores"
              className="w-full text-xs px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none dark:text-white"
            />
          </div>

          {/* Ativo / Equipamento do Patrimônio */}
          <div className="relative">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
              Vincular Equipamento / Ativo (Inventário)
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={selectedAtivo ? `${selectedAtivo.tag} - ${selectedAtivo.description}` : searchAtivoQuery}
                  onChange={e => {
                    setSearchAtivoQuery(e.target.value);
                    setSelectedAtivo(null);
                    setShowAssetDropdown(true);
                  }}
                  onFocus={() => setShowAssetDropdown(true)}
                  placeholder="Buscar por TAG ou Nome do Ativo..."
                  className="w-full text-xs pl-8 pr-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none dark:text-white"
                />
              </div>
              {selectedAtivo && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedAtivo(null);
                    setSearchAtivoQuery('');
                  }}
                  className="px-2.5 py-2 text-xs text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  Limpar
                </button>
              )}
            </div>

            {/* Dropdown de Ativos */}
            {showAssetDropdown && (
              <div className="absolute left-0 right-0 top-full mt-1 z-20 max-h-48 overflow-y-auto bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg divide-y divide-slate-100 dark:divide-slate-700">
                {filteredAtivos.map(ativo => (
                  <button
                    key={ativo.id}
                    type="button"
                    onClick={() => {
                      setSelectedAtivo(ativo);
                      setShowAssetDropdown(false);
                      setDepartamento(ativo.macroArea || 'Armazém Geral');
                      if (!titulo) {
                        setTitulo(`Plano Preventivo - ${ativo.description}`);
                      }
                    }}
                    className="w-full p-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-700/60 transition flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400 font-mono mr-2">
                        {ativo.tag}
                      </span>
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {ativo.description}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-400">
                      {ativo.macroArea || 'Geral'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Grid de 3 Colunas: Periodicidade, Próxima Execução, Tempo Estimado */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                Periodicidade
              </label>
              <select
                value={periodicidade}
                onChange={e => setPeriodicidade(e.target.value as OsPeriodicity)}
                className="w-full text-xs px-3 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none dark:text-white"
              >
                {PERIODICIDADES.map(p => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                Próxima Execução <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                required
                value={proximaExecucao}
                onChange={e => setProximaExecucao(e.target.value)}
                className="w-full text-xs px-3 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none dark:text-white"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                Tempo Estimado (h)
              </label>
              <input
                type="number"
                min={0.5}
                step={0.5}
                value={tempoEstimadoHoras}
                onChange={e => setTempoEstimadoHoras(parseFloat(e.target.value) || 1)}
                className="w-full text-xs px-3 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none dark:text-white"
              />
            </div>
          </div>

          {/* Departamento e Responsável */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                Departamento / Setor
              </label>
              <input
                type="text"
                value={departamento}
                onChange={e => setDepartamento(e.target.value)}
                placeholder="Armazém, Beneficiamento, Fábrica..."
                className="w-full text-xs px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none dark:text-white"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                Responsável Técnico Padrão
              </label>
              <input
                type="text"
                value={responsavelPadrao}
                onChange={e => setResponsavelPadrao(e.target.value)}
                placeholder="Equipe de Manutenção, Eletricista..."
                className="w-full text-xs px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none dark:text-white"
              />
            </div>
          </div>

          {/* Descrição Detalhada */}
          <div>
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
              Instruções Técnicas da Revisão
            </label>
            <textarea
              rows={2}
              value={descricao}
              onChange={e => setDescricao(e.target.value)}
              placeholder="Descreva orientações de segurança, EPIs necessários, ferramentas especiais..."
              className="w-full text-xs px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none dark:text-white"
            />
          </div>

          {/* Checklist Construtor */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
              Lista de Verificação (Checklist da O.S)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={checklistItemInput}
                onChange={e => setChecklistItemInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddChecklistItem();
                  }
                }}
                placeholder="Digite o item de checagem e pressione Enter..."
                className="flex-1 text-xs px-3.5 py-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none dark:text-white"
              />
              <button
                type="button"
                onClick={handleAddChecklistItem}
                className="px-3 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition flex items-center gap-1 cursor-pointer"
              >
                <Plus size={14} /> Adicionar
              </button>
            </div>

            <div className="space-y-1.5 max-h-40 overflow-y-auto pt-1">
              {checklist.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <span>{item}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveChecklistItem(idx)}
                    className="text-slate-400 hover:text-rose-500 transition p-1 cursor-pointer"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Footer */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div>
              {plano?.id && (
                <button
                  type="button"
                  onClick={handleDeletePlano}
                  disabled={isSubmitting}
                  className="px-3.5 py-2 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-xl transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 size={14} />
                  <span>Excluir Plano</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md transition cursor-pointer"
              >
                {isSubmitting ? 'Gravando...' : 'Salvar Plano'}
              </button>
            </div>
          </div>

        </form>

      </div>

      {/* MODAL HOMOLOGADO DE CONFIRMAÇÃO DE EXCLUSÃO */}
      {isConfirmDeleteOpen && plano && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in"
          onClick={() => setIsConfirmDeleteOpen(false)}
        >
          <div 
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 max-w-md w-full shadow-2xl space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-rose-100 dark:bg-rose-950/50 text-rose-600">
                <Trash2 size={22} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Confirmar Exclusão de Plano
                </h3>
                <p className="text-xs text-slate-500">
                  Rotina de Manutenção Preventiva
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Título:</span>
                <span className="font-bold text-slate-900 dark:text-white truncate max-w-[240px]">{plano.titulo}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Periodicidade:</span>
                <span className="text-slate-700 dark:text-slate-300">{plano.periodicidade}</span>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300">
              Deseja realmente excluir este plano preventivo? A exclusão não afeta as Ordens de Serviço já geradas anteriormente.
            </p>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsConfirmDeleteOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteEfetivo}
                disabled={isSubmitting}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 rounded-xl flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
              >
                <Trash2 size={14} /> Excluir Definitivamente
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
