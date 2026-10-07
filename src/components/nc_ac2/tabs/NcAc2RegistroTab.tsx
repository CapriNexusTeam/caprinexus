import React, { useState, useEffect } from 'react';
import { 
  NcAc2Record, 
  NcAc2Department, 
  NcAc2Origin, 
  NcAc2Severity, 
  NcAc2Disposicao,
  NcAc2Type 
} from '../../../types/ncAc2Types';
import { 
  ShieldAlert, 
  Save, 
  Plus, 
  Trash2, 
  Users, 
  ArrowRight, 
  CheckCircle2, 
  Sparkles,
  Layers,
  Building2,
  Calendar,
  AlertTriangle
} from 'lucide-react';

interface NcAc2RegistroTabProps {
  records: NcAc2Record[];
  activeRecordId: string | null;
  onSelectRecord: (id: string) => void;
  onSaveRecord: (record: NcAc2Record) => void;
  onNavigateTab: (tab: any) => void;
  currentUserName: string;
}

const DEPARTAMENTOS: NcAc2Department[] = [
  'Qualidade',
  'Produção',
  'Manutenção',
  'Logística',
  'Compras',
  'Comercial / Vendas',
  'Engenharia',
  'RH',
  'TI',
  'Financeiro',
  'Operações / Armazém'
];

export const NcAc2RegistroTab: React.FC<NcAc2RegistroTabProps> = ({
  records,
  activeRecordId,
  onSelectRecord,
  onSaveRecord,
  onNavigateTab,
  currentUserName
}) => {
  const activeRecord = records.find(r => r.id === activeRecordId);

  // Form State
  const [numRegistro, setNumRegistro] = useState('');
  const [tipo, setTipo] = useState<NcAc2Type>('NC/AC');
  const [dataAbertura, setDataAbertura] = useState(new Date().toISOString().split('T')[0]);
  const [emitente, setEmitente] = useState(currentUserName || 'Usuário Atual');
  const [departamento, setDepartamento] = useState<NcAc2Department>('Qualidade');
  const [origem, setOrigem] = useState<NcAc2Origin>('Interno');
  const [origemEmpresa, setOrigemEmpresa] = useState('');
  const [gravidade, setGravidade] = useState<NcAc2Severity>('Média');

  const [descricaoDesvio, setDescricaoDesvio] = useState('');
  const [onde, setOnde] = useState('');
  const [quando, setQuando] = useState('');
  const [quantidadeLoteAfetado, setQuantidadeLoteAfetado] = useState('');
  const [acaoImediataContencao, setAcaoImediataContencao] = useState('');

  const [disposicao, setDisposicao] = useState<NcAc2Disposicao>('Retrabalho');
  const [disposicaoResponsavel, setDisposicaoResponsavel] = useState('');
  const [disposicaoData, setDisposicaoData] = useState(new Date().toISOString().split('T')[0]);

  const [novoMembroNome, setNovoMembroNome] = useState('');
  const [novoMembroFuncao, setNovoMembroFuncao] = useState('');
  const [equipe, setEquipe] = useState<Array<{ id: string; nome: string; funcao: string; departamento: string }>>([]);

  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    if (activeRecord) {
      setNumRegistro(activeRecord.numRegistro);
      setTipo(activeRecord.tipo);
      setDataAbertura(activeRecord.dataAbertura);
      setEmitente(activeRecord.emitente);
      setDepartamento(activeRecord.departamento as NcAc2Department);
      setOrigem(activeRecord.origem);
      setOrigemEmpresa(activeRecord.origemEmpresa || '');
      setGravidade(activeRecord.gravidade);

      setDescricaoDesvio(activeRecord.descricaoDesvio);
      setOnde(activeRecord.onde || '');
      setQuando(activeRecord.quando || '');
      setQuantidadeLoteAfetado(activeRecord.quantidadeLoteAfetado || '');
      setAcaoImediataContencao(activeRecord.acaoImediataContencao || '');

      setDisposicao(activeRecord.disposicao || 'Retrabalho');
      setDisposicaoResponsavel(activeRecord.disposicaoResponsavel || '');
      setDisposicaoData(activeRecord.disposicaoData || new Date().toISOString().split('T')[0]);
      setEquipe(activeRecord.equipeEnvolvida || []);
    } else {
      // Inicia novo registro com numeração automática sequencial
      const proximoNum = `NC/AC-${new Date().getFullYear()}-${String(records.length + 1).padStart(3, '0')}`;
      setNumRegistro(proximoNum);
      setTipo('NC/AC');
      setDataAbertura(new Date().toISOString().split('T')[0]);
      setEmitente(currentUserName || 'Qualidade');
      setDepartamento('Qualidade');
      setOrigem('Interno');
      setOrigemEmpresa('');
      setGravidade('Média');
      setDescricaoDesvio('');
      setOnde('');
      setQuando('');
      setQuantidadeLoteAfetado('');
      setAcaoImediataContencao('');
      setDisposicao('Retrabalho');
      setDisposicaoResponsavel(currentUserName || '');
      setDisposicaoData(new Date().toISOString().split('T')[0]);
      setEquipe([]);
    }
  }, [activeRecord, activeRecordId, records.length, currentUserName]);

  const handleCreateNew = () => {
    onSelectRecord('');
  };

  const handleAddMembro = () => {
    if (!novoMembroNome.trim()) return;
    const novo = {
      id: `membro-${Date.now()}`,
      nome: novoMembroNome.trim(),
      funcao: novoMembroFuncao.trim() || 'Membro da Equipe',
      departamento: departamento
    };
    setEquipe(prev => [...prev, novo]);
    setNovoMembroNome('');
    setNovoMembroFuncao('');
  };

  const handleRemoveMembro = (id: string) => {
    setEquipe(prev => prev.filter(m => m.id !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!descricaoDesvio.trim()) {
      alert('Por favor, informe a descrição do desvio.');
      return;
    }
    if (!acaoImediataContencao.trim()) {
      alert('Por favor, descreva a ação imediata de contenção.');
      return;
    }

    const id = activeRecord?.id || `ncac2-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;

    const recordToSave: NcAc2Record = {
      id,
      numRegistro: numRegistro || `NC/AC-${new Date().getFullYear()}-001`,
      tipo,
      dataAbertura,
      emitente,
      departamento,
      origem,
      origemEmpresa,
      gravidade,
      descricaoDesvio,
      onde,
      quando,
      quantidadeLoteAfetado,
      acaoImediataContencao,
      disposicao,
      disposicaoResponsavel,
      disposicaoData,
      equipeEnvolvida: equipe,
      ishikawa: activeRecord?.ishikawa || {
        metodo: [],
        maquina: [],
        maoDeObra: [],
        material: [],
        medicao: [],
        meioAmbiente: [],
        causaRaizConclusiva: ''
      },
      fmea: activeRecord?.fmea || [],
      planos5W2H: activeRecord?.planos5W2H || [],
      eficacia: activeRecord?.eficacia || { status: 'Pendente' },
      workflowStage: activeRecord?.workflowStage || 'analise_causa',
      statusGeral: activeRecord?.statusGeral || 'Em Andamento',
      criadoEm: activeRecord?.criadoEm || new Date().toISOString(),
      atualizadoEm: new Date().toISOString(),
      criadoPor: activeRecord?.criadoPor || currentUserName,
      atualizadoPor: currentUserName
    };

    onSaveRecord(recordToSave);
    onSelectRecord(id);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  return (
    <div className="space-y-6">
      {/* SELETOR SUPERIOR DA NC EM TRATAMENTO */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center font-bold">
            <ShieldAlert size={20} />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              Não Conformidade Selecionada
              {activeRecord && (
                <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300">
                  {activeRecord.numRegistro}
                </span>
              )}
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Alterne entre ocorrências existentes ou cadastre um novo registro
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <select
            value={activeRecordId || ''}
            onChange={e => onSelectRecord(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-rose-500 outline-none"
          >
            <option value="">+ Criar Nova Não Conformidade...</option>
            {records.map(r => (
              <option key={r.id} value={r.id}>
                {r.numRegistro} — {r.departamento} ({r.gravidade})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleCreateNew}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
          >
            <Plus size={14} />
            Novo Registro
          </button>
        </div>
      </div>

      {/* FORMULÁRIO PRINCIPAL DE REGISTRO DO DESVIO */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Bloco 1: Identificação e Contexto */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center justify-between">
            <span className="text-xs font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider flex items-center gap-2">
              <Layers size={14} />
              1. Identificação Geral da Ocorrência
            </span>
            <span className="text-xs text-slate-400">Etapa de Registro Operacional</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Número do Registro *
              </label>
              <input
                type="text"
                required
                value={numRegistro}
                onChange={e => setNumRegistro(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-mono font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Data de Abertura *
              </label>
              <input
                type="date"
                required
                value={dataAbertura}
                onChange={e => setDataAbertura(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Emitente / Responsável *
              </label>
              <input
                type="text"
                required
                value={emitente}
                onChange={e => setEmitente(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Departamento Envolvido *
              </label>
              <select
                value={departamento}
                onChange={e => setDepartamento(e.target.value as NcAc2Department)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-500"
              >
                {DEPARTAMENTOS.map(d => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Origem da Detecção
              </label>
              <select
                value={origem}
                onChange={e => setOrigem(e.target.value as NcAc2Origin)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-500"
              >
                <option value="Interno">Interno (Fábrica / Armazém)</option>
                <option value="Cliente">Cliente (Reclamação Externa)</option>
                <option value="Fornecedor">Fornecedor (Insumo / Matéria-prima)</option>
                <option value="Auditoria">Auditoria (Certificação / Sistema)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Empresa / Entidade de Origem
              </label>
              <input
                type="text"
                placeholder="Ex: Armazém 1 / Cliente X"
                value={origemEmpresa}
                onChange={e => setOrigemEmpresa(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Gravidade / Criticidade Inicial *
              </label>
              <select
                value={gravidade}
                onChange={e => setGravidade(e.target.value as NcAc2Severity)}
                className={`w-full px-3 py-2 rounded-xl text-xs font-bold border outline-none ${
                  gravidade === 'Crítica'
                    ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-400 text-rose-700 dark:text-rose-300'
                    : gravidade === 'Alta'
                    ? 'bg-orange-50 dark:bg-orange-950/50 border-orange-400 text-orange-700 dark:text-orange-300'
                    : gravidade === 'Média'
                    ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-400 text-amber-700 dark:text-amber-300'
                    : 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-400 text-emerald-700 dark:text-emerald-300'
                }`}
              >
                <option value="Baixa">Baixa (Impacto irrelevante)</option>
                <option value="Média">Média (Requer contenção de rotina)</option>
                <option value="Alta">Alta (Risco à operação ou lote)</option>
                <option value="Crítica">Crítica (Interrupção / Risco sanitário/auditoria)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Bloco 2: Detalhamento do Desvio */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center justify-between">
            <span className="text-xs font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider flex items-center gap-2">
              <AlertTriangle size={14} />
              2. Detalhamento do Desvio / Ocorrência
            </span>
            <span className="text-xs text-slate-400">Evidência Factual</span>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Descrição Clara do Desvio (O Quê ocorreu?) *
              </label>
              <textarea
                rows={3}
                required
                value={descricaoDesvio}
                onChange={e => setDescricaoDesvio(e.target.value)}
                placeholder="Descreva de forma factual e detalhada a não conformidade ou falha identificada..."
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-500 leading-relaxed"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Onde ocorreu? (Setor / Linha / Local)
                </label>
                <input
                  type="text"
                  placeholder="Ex: Moega 03 / Linha 2 de Rebenefício"
                  value={onde}
                  onChange={e => setOnde(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Quando ocorreu? (Data / Turno / Horário)
                </label>
                <input
                  type="text"
                  placeholder="Ex: 15/09 às 14:30 - Turno 2"
                  value={quando}
                  onChange={e => setQuando(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Quantidade / Lote Afetado
                </label>
                <input
                  type="text"
                  placeholder="Ex: 45 sacas / Lote CE056026"
                  value={quantidadeLoteAfetado}
                  onChange={e => setQuantidadeLoteAfetado(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-rose-700 dark:text-rose-400 mb-1">
                Ação Imediata de Contenção (Bloqueio / Disposição Imediata) *
              </label>
              <textarea
                rows={2}
                required
                value={acaoImediataContencao}
                onChange={e => setAcaoImediataContencao(e.target.value)}
                placeholder="Ação emergencial executada imediatamente para conter o desvio e evitar alastramento do problema..."
                className="w-full px-3 py-2 bg-rose-50/40 dark:bg-rose-950/20 border border-rose-300 dark:border-rose-800 rounded-xl text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-500 leading-relaxed font-medium"
              />
            </div>
          </div>
        </div>

        {/* Bloco 3: Disposição Técnica e Equipe de Investigação */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Disposição */}
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center justify-between">
              <span className="text-xs font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider flex items-center gap-2">
                <CheckCircle2 size={14} />
                3. Disposição Técnica do Lote
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Parecer da Disposição
                </label>
                <select
                  value={disposicao}
                  onChange={e => setDisposicao(e.target.value as NcAc2Disposicao)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-500"
                >
                  <option value="Retrabalho">Retrabalho (Rebeneficiar / Reembalar)</option>
                  <option value="Utilizar como está">Utilizar como está (Concessão técnica)</option>
                  <option value="Rejeitar">Rejeitar (Descarte / Perda)</option>
                  <option value="Retornar ao fornecedor">Retornar ao fornecedor</option>
                  <option value="Não aplicável">Não aplicável</option>
                  <option value="Outros">Outros</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Responsável pela Disposição
                </label>
                <input
                  type="text"
                  placeholder="Nome do responsável técnico"
                  value={disposicaoResponsavel}
                  onChange={e => setDisposicaoResponsavel(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>
            </div>
          </div>

          {/* Equipe Multidisciplinar */}
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center justify-between">
              <span className="text-xs font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider flex items-center gap-2">
                <Users size={14} />
                4. Equipe Multidisciplinar de Análise
              </span>
              <span className="text-xs text-slate-400">{equipe.length} membros</span>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Nome do integrante"
                value={novoMembroNome}
                onChange={e => setNovoMembroNome(e.target.value)}
                className="flex-1 px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-500"
              />
              <input
                type="text"
                placeholder="Função"
                value={novoMembroFuncao}
                onChange={e => setNovoMembroFuncao(e.target.value)}
                className="w-36 px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-500"
              />
              <button
                type="button"
                onClick={handleAddMembro}
                className="px-3 py-1.5 rounded-xl bg-slate-800 dark:bg-slate-700 hover:bg-slate-900 text-white font-bold text-xs cursor-pointer"
              >
                +
              </button>
            </div>

            <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
              {equipe.map(m => (
                <div 
                  key={m.id}
                  className="flex items-center justify-between p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                >
                  <div>
                    <span className="font-bold text-slate-800 dark:text-slate-100">{m.nome}</span>
                    <span className="text-slate-500 text-[11px] ml-2">• {m.funcao}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveMembro(m.id)}
                    className="text-slate-400 hover:text-rose-500 p-1"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
              {equipe.length === 0 && (
                <p className="text-xs text-slate-400 italic">Nenhum membro adicional cadastrado.</p>
              )}
            </div>
          </div>
        </div>

        {/* BARRA DE AÇÃO INFERIOR */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {savedSuccess && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 font-bold text-xs border border-emerald-300 animate-pulse">
                <CheckCircle2 size={14} />
                Dados salvos com sucesso!
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-2 transition shadow-md cursor-pointer"
            >
              <Save size={15} />
              Salvar Registro da NC
            </button>

            {activeRecord && (
              <>
                <button
                  type="button"
                  onClick={() => onNavigateTab('ishikawa')}
                  className="px-4 py-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-600 dark:text-indigo-300 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer border border-indigo-200 dark:border-indigo-800"
                >
                  Ir para Ishikawa 6M
                  <ArrowRight size={14} />
                </button>

                <button
                  type="button"
                  onClick={() => onNavigateTab('plano5w2h')}
                  className="px-4 py-2.5 rounded-xl bg-sky-50 dark:bg-sky-950/50 hover:bg-sky-100 dark:hover:bg-sky-900/60 text-sky-600 dark:text-sky-300 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer border border-sky-200 dark:border-sky-800"
                >
                  Ir para Plano 5W2H
                  <ArrowRight size={14} />
                </button>
              </>
            )}
          </div>
        </div>
      </form>
    </div>
  );
};
