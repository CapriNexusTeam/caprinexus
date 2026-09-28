import React, { useState, useEffect, useMemo } from 'react';
import { 
  NcAcRecord, 
  NcAcType, 
  NcAcDepartment, 
  NcAcOrigin, 
  NcAcSeverity, 
  NcAcEfficacyStatus,
  NcAcDeadlineSituation,
  NcAcKanbanStage,
  NcAcAtividadeEncontrada,
  NcAcDisposicao,
  NcAcTeamMember,
  NcAcActionItem,
  NC_AC_DEPARTMENTS, 
  NC_AC_ORIGINS, 
  NC_AC_SEVERITIES,
  NC_AC_ATIVIDADES,
  NC_AC_DISPOSICOES
} from '../../../types/ncAcTypes';
import { generateNextNumRegistro } from '../../../services/ncAcData';
import { AppUser } from '../../../types';
import { 
  FileText, 
  Save, 
  RotateCcw, 
  Calendar, 
  ExternalLink, 
  AlertTriangle, 
  CheckCircle2, 
  Users,
  Clock,
  Target,
  ShieldAlert,
  Plus,
  Trash2,
  Info,
  Layers,
  Activity,
  UserCheck,
  Building,
  Check
} from 'lucide-react';

interface NcAcFormTabProps {
  records: NcAcRecord[];
  onSaveRecord: (record: NcAcRecord) => void;
  initialRecord?: NcAcRecord | null;
  onClearInitialRecord?: () => void;
  addNotification?: (message: string, type: 'success' | 'info' | 'error') => void;
  users?: AppUser[];
}

export const NcAcFormTab: React.FC<NcAcFormTabProps> = ({
  records,
  onSaveRecord,
  initialRecord,
  onClearInitialRecord,
  addNotification,
  users = [],
}) => {
  const getTodayStr = () => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Sugestões de colaboradores a partir da base central de usuários
  const availableUsers = useMemo(() => {
    if (users && users.length > 0) {
      return users.map(u => ({
        id: u.id,
        name: u.username,
        role: u.cargo || u.specialty || 'Colaborador',
        department: u.role === 'admin' ? 'Administração' : 'Operações / Armazém',
        email: u.email
      }));
    }
    return [
      { id: 'u-1', name: 'Carlos Lima', role: 'Supervisor de Armazém', department: 'Operações / Armazém', email: 'carlos@empresa.com' },
      { id: 'u-2', name: 'João Silva', role: 'Líder de Manutenção', department: 'Manutenção', email: 'joao@empresa.com' },
      { id: 'u-3', name: 'Maria Souza', role: 'Analista de Qualidade', department: 'Qualidade', email: 'maria@empresa.com' },
      { id: 'u-4', name: 'Ana Pereira', role: 'Almoxarife Líder', department: 'Logística', email: 'ana@empresa.com' },
      { id: 'u-5', name: 'Pedro Santos', role: 'Operador de Empilhadeira', department: 'Operações / Armazém', email: 'pedro@empresa.com' },
    ];
  }, [users]);

  const createEmptyForm = (): Omit<NcAcRecord, 'id' | 'createdAt' | 'updatedAt'> => {
    const defaultUser = availableUsers[0];
    return {
      numRegistro: generateNextNumRegistro(records),
      tipo: 'NC/AC',
      dataAbertura: getTodayStr(),
      emitente: defaultUser ? defaultUser.name : 'Administrador',
      departamento: defaultUser ? defaultUser.department : 'Operações / Armazém',
      origem: 'Interno',
      origemEmpresa: 'Armazém Central - Capricornio Coffees',
      atividade: 'Inspeção de Processo',
      atividadeEncontrada: 'Inspeção de Processo',
      atividadeEncontradaOutros: '',
      
      // Seção 2: Descrição da Não Conformidade & Ação Imediata
      descricaoDesvio: '',
      onde: '',
      quando: '',
      quantidadeLoteAfetado: '',
      acaoImediataContencao: '',
      
      // Seção 3: Disposição & Equipe Envolvida
      disposicao: 'Retrabalho',
      disposicaoOutros: '',
      disposicaoResponsavel: defaultUser ? defaultUser.name : '',
      disposicaoData: getTodayStr(),
      equipeEnvolvida: [
        {
          id: `team-1`,
          nome: defaultUser ? defaultUser.name : '',
          funcao: defaultUser ? defaultUser.role : 'Colaborador',
          departamento: defaultUser ? defaultUser.department : 'Operações / Armazém'
        }
      ],
      
      // Seção 4: Investigação & Causa
      determinacaoCausa: '',
      causaRaiz: '',
      
      // Seção 4: Ações Corretivas
      acoesCorretivas: [
        {
          id: `act-1`,
          descricao: '',
          responsavel: defaultUser ? defaultUser.name : '',
          prazo: '',
          status: 'Pendente'
        }
      ],
      acaoProposta: '',
      responsavel: defaultUser ? defaultUser.name : '',
      prazoAcordado: '',
      abrangenciaAcao: '',
      
      // Seção 5: Eficácia & Evidências
      eficaciaResponsavel: defaultUser ? defaultUser.name : '',
      eficaciaNome: defaultUser ? defaultUser.name : '',
      eficaciaData: '',
      eficaciaStatus: 'Pendente',
      eficaciaParecer: '',
      linkOneDrive: '',
      
      // Controles operacionais
      dataLimiteTratamento: '',
      gravidade: 'Média',
      situacaoPrazo: 'No Prazo',
      etapaStatus: 'aberto_tratamento',
    };
  };

  const [formData, setFormData] = useState<Omit<NcAcRecord, 'id' | 'createdAt' | 'updatedAt'>>(createEmptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>('Pronto para registrar.');
  const [isError, setIsError] = useState<boolean>(false);

  // Sincronizar initialRecord quando selecionado da Lista Mestre
  useEffect(() => {
    if (initialRecord) {
      setFormData({
        numRegistro: initialRecord.numRegistro || generateNextNumRegistro(records),
        tipo: initialRecord.tipo || 'NC/AC',
        dataAbertura: initialRecord.dataAbertura || getTodayStr(),
        emitente: initialRecord.emitente || '',
        departamento: initialRecord.departamento || 'Operações / Armazém',
        origem: initialRecord.origem || 'Interno',
        origemEmpresa: initialRecord.origemEmpresa || '',
        atividade: initialRecord.atividade || 'Inspeção de Processo',
        atividadeEncontrada: initialRecord.atividadeEncontrada || 'Inspeção de Processo',
        atividadeEncontradaOutros: initialRecord.atividadeEncontradaOutros || '',
        descricaoDesvio: initialRecord.descricaoDesvio || '',
        onde: initialRecord.onde || '',
        quando: initialRecord.quando || '',
        quantidadeLoteAfetado: initialRecord.quantidadeLoteAfetado || '',
        acaoImediataContencao: initialRecord.acaoImediataContencao || '',
        disposicao: initialRecord.disposicao || 'Retrabalho',
        disposicaoOutros: initialRecord.disposicaoOutros || '',
        disposicaoResponsavel: initialRecord.disposicaoResponsavel || initialRecord.responsavel || '',
        disposicaoData: initialRecord.disposicaoData || initialRecord.dataAbertura || '',
        equipeEnvolvida: initialRecord.equipeEnvolvida && initialRecord.equipeEnvolvida.length > 0 
          ? initialRecord.equipeEnvolvida 
          : [{ id: 'team-1', nome: initialRecord.emitente || '', funcao: 'Responsável', departamento: initialRecord.departamento || '' }],
        determinacaoCausa: initialRecord.determinacaoCausa || '',
        causaRaiz: initialRecord.causaRaiz || '',
        acoesCorretivas: initialRecord.acoesCorretivas && initialRecord.acoesCorretivas.length > 0
          ? initialRecord.acoesCorretivas
          : [{ id: 'act-1', descricao: initialRecord.acaoProposta || '', responsavel: initialRecord.responsavel || '', prazo: initialRecord.prazoAcordado || '', status: 'Pendente' }],
        acaoProposta: initialRecord.acaoProposta || '',
        responsavel: initialRecord.responsavel || '',
        prazoAcordado: initialRecord.prazoAcordado || '',
        abrangenciaAcao: initialRecord.abrangenciaAcao || '',
        eficaciaResponsavel: initialRecord.eficaciaResponsavel || initialRecord.responsavel || '',
        eficaciaNome: initialRecord.eficaciaNome || '',
        eficaciaData: initialRecord.eficaciaData || initialRecord.eficacia1Data || '',
        eficaciaStatus: initialRecord.eficaciaStatus || (initialRecord.eficacia1Status === 'Eficaz' ? 'Eficaz' : 'Pendente'),
        eficaciaParecer: initialRecord.eficaciaParecer || '',
        linkOneDrive: initialRecord.linkOneDrive || '',
        dataLimiteTratamento: initialRecord.dataLimiteTratamento || '',
        gravidade: initialRecord.gravidade || 'Média',
        eficacia1Data: initialRecord.eficacia1Data || '',
        eficacia1Status: initialRecord.eficacia1Status || 'Pendente',
        eficacia2Data: initialRecord.eficacia2Data || '',
        eficacia2Status: initialRecord.eficacia2Status || '—',
        dataEncerramento: initialRecord.dataEncerramento || '',
        situacaoPrazo: initialRecord.situacaoPrazo || 'No Prazo',
        etapaStatus: initialRecord.etapaStatus || 'aberto_tratamento',
      });
      setEditingId(initialRecord.id);
      setStatusMessage(`Editando ocorrência: ${initialRecord.numRegistro}`);
    } else {
      setFormData(createEmptyForm());
      setEditingId(null);
    }
  }, [initialRecord]);

  // Se não estiver editando e mudar registros, recalcular próximo número
  useEffect(() => {
    if (!editingId) {
      setFormData(prev => ({
        ...prev,
        numRegistro: generateNextNumRegistro(records)
      }));
    }
  }, [records, editingId]);

  const handleChange = (field: keyof typeof formData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setStatusMessage('Modificações não salvas.');
    setIsError(false);
  };

  const handleEmitenteChange = (nome: string) => {
    const selected = availableUsers.find(u => u.name === nome);
    setFormData(prev => ({
      ...prev,
      emitente: nome,
      departamento: selected?.department || prev.departamento
    }));
  };

  const handleAddTeamMember = () => {
    const firstUser = availableUsers[0];
    const newMember: NcAcTeamMember = {
      id: `team-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
      nome: firstUser ? firstUser.name : '',
      funcao: firstUser ? firstUser.role : '',
      departamento: firstUser ? firstUser.department : ''
    };
    setFormData(prev => ({
      ...prev,
      equipeEnvolvida: [...(prev.equipeEnvolvida || []), newMember]
    }));
  };

  const handleUpdateTeamMember = (index: number, field: keyof NcAcTeamMember, value: string) => {
    setFormData(prev => {
      const list = [...(prev.equipeEnvolvida || [])];
      if (list[index]) {
        list[index] = { ...list[index], [field]: value };
        if (field === 'nome') {
          const u = availableUsers.find(user => user.name === value);
          if (u) {
            list[index].funcao = u.role;
            list[index].departamento = u.department;
          }
        }
      }
      return { ...prev, equipeEnvolvida: list };
    });
  };

  const handleRemoveTeamMember = (index: number) => {
    setFormData(prev => {
      const list = [...(prev.equipeEnvolvida || [])];
      list.splice(index, 1);
      return { ...prev, equipeEnvolvida: list };
    });
  };

  const handleAddAction = () => {
    const firstUser = availableUsers[0];
    const newAction: NcAcActionItem = {
      id: `act-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
      descricao: '',
      responsavel: firstUser ? firstUser.name : '',
      prazo: '',
      status: 'Pendente'
    };
    setFormData(prev => ({
      ...prev,
      acoesCorretivas: [...(prev.acoesCorretivas || []), newAction]
    }));
  };

  const handleUpdateAction = (index: number, field: keyof NcAcActionItem, value: any) => {
    setFormData(prev => {
      const list = [...(prev.acoesCorretivas || [])];
      if (list[index]) {
        list[index] = { ...list[index], [field]: value };
      }
      return { ...prev, acoesCorretivas: list };
    });
  };

  const handleRemoveAction = (index: number) => {
    setFormData(prev => {
      const list = [...(prev.acoesCorretivas || [])];
      list.splice(index, 1);
      return { ...prev, acoesCorretivas: list };
    });
  };

  const handleClear = () => {
    if (onClearInitialRecord) onClearInitialRecord();
    setEditingId(null);
    setFormData(createEmptyForm());
    setStatusMessage('Formulário limpo. Pronto para novo registro.');
    setIsError(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.numRegistro.trim()) {
      setStatusMessage('Erro: O campo Nº Registro é obrigatório.');
      setIsError(true);
      return;
    }

    if (!formData.descricaoDesvio.trim()) {
      setStatusMessage('Erro: Por favor, descreva a não conformidade (Item 7).');
      setIsError(true);
      return;
    }

    let stage: NcAcKanbanStage = formData.etapaStatus || 'aberto_tratamento';
    if (formData.eficaciaStatus === 'Eficaz' || formData.dataEncerramento) {
      stage = 'concluidas';
    } else if (formData.eficaciaData) {
      stage = 'verificacao_eficacia_1';
    } else if (formData.causaRaiz) {
      stage = 'analise_causa';
    }

    const firstAction = (formData.acoesCorretivas && formData.acoesCorretivas[0]) || null;
    const acaoProposta = firstAction ? firstAction.descricao : (formData.acaoProposta || '');
    const responsavel = firstAction ? firstAction.responsavel : (formData.responsavel || formData.emitente);
    const prazoAcordado = firstAction ? firstAction.prazo : (formData.prazoAcordado || '');

    const now = new Date().toISOString();
    const finalRecord: NcAcRecord = {
      ...formData,
      atividade: formData.atividadeEncontrada || formData.atividade || 'Inspeção de Processo',
      acaoProposta,
      responsavel,
      prazoAcordado,
      id: editingId || `nc-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      etapaStatus: stage,
      createdAt: editingId && initialRecord ? initialRecord.createdAt : now,
      updatedAt: now,
    };

    onSaveRecord(finalRecord);
    setStatusMessage(`Registro ${finalRecord.numRegistro} gravado com sucesso!`);
    setIsError(false);

    if (addNotification) {
      addNotification(`Registro ${finalRecord.numRegistro} salvo com sucesso!`, 'success');
    }

    if (!editingId) {
      setFormData(createEmptyForm());
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-[1400px] mx-auto pb-12">
      {/* 1. Alerta de Diretrizes Corporativas Oficiais */}
      <div className="bg-gradient-to-r from-rose-900/40 via-slate-900/80 to-slate-900/90 border border-rose-500/30 rounded-2xl p-4 sm:p-5 shadow-lg relative overflow-hidden">
        <div className="flex items-start gap-3.5">
          <div className="p-2.5 rounded-xl bg-rose-500/20 text-rose-400 border border-rose-500/30 shrink-0 mt-0.5">
            <ShieldAlert size={22} />
          </div>
          <div className="space-y-1.5 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-black text-rose-200 tracking-wide uppercase flex items-center gap-2">
                <span>Procedimento Oficial de Não Conformidade & Ação Corretiva (NC/AC)</span>
              </h3>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40">
                F_000 • Rev.00
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-2 text-xs text-slate-300">
              <div className="p-2.5 rounded-xl bg-slate-950/40 border border-slate-800">
                <span className="font-bold text-rose-400 block mb-0.5">Itens 1 ao 8 (Abertura):</span>
                <span>Devem ser preenchidos pelo <strong>Emitente</strong> no ato da abertura do documento.</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950/40 border border-slate-800">
                <span className="font-bold text-amber-400 block mb-0.5">Itens 9 ao 14 (Execução):</span>
                <span>Devem ser preenchidos pelo <strong>Responsável</strong> em até <strong>30 Dias Corridos</strong>.</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950/40 border border-slate-800">
                <span className="font-bold text-emerald-400 block mb-0.5">Item 15 (Eficácia):</span>
                <span>Preenchido em <strong>conjunto</strong> pelo Emitente e Responsável pela Execução.</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Bloco Identificação (Itens 1 ao 6) */}
      <div className="bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5 text-slate-900 dark:text-slate-100">
            <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400">
              <Building size={18} />
            </div>
            <div>
              <h2 className="text-sm font-black uppercase tracking-wider">Identificação do Documento</h2>
              <p className="text-xs text-slate-500">Itens 1 ao 6 da ficha corporativa de abertura</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Tipo da Ação:</span>
            <span className="px-3 py-1 rounded-lg text-xs font-black bg-rose-600 text-white shadow-xs">
              NC/AC
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Número do Registro (Automático) */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center justify-between">
              <span>Nº Registro *</span>
              <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-1.5 py-0.5 rounded">Automático</span>
            </label>
            <input
              type="text"
              required
              value={formData.numRegistro}
              onChange={(e) => handleChange('numRegistro', e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono font-bold text-rose-600 dark:text-rose-400 text-xs focus:ring-2 focus:ring-rose-500"
              placeholder="NC/AC-2026-001"
            />
          </div>

          {/* 5. Data da Abertura */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1">
              <Calendar size={13} />
              <span>5. Data da Abertura *</span>
            </label>
            <input
              type="date"
              required
              value={formData.dataAbertura}
              onChange={(e) => handleChange('dataAbertura', e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-rose-500"
            />
          </div>

          {/* 2. Nome do Emitente (Integrado aos Usuários) */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1">
              <UserCheck size={13} />
              <span>2. Nome do Emitente *</span>
            </label>
            <select
              required
              value={formData.emitente}
              onChange={(e) => handleEmitenteChange(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-rose-500 cursor-pointer"
            >
              <option value="">Selecione o Emitente...</option>
              {availableUsers.map(u => (
                <option key={u.id} value={u.name}>
                  {u.name} {u.role ? `(${u.role})` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* 1. Departamento Emitente */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              1. Departamento Emitente *
            </label>
            <input
              type="text"
              required
              value={formData.departamento}
              onChange={(e) => handleChange('departamento', e.target.value)}
              list="dept-list"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-rose-500"
              placeholder="Ex: Operações / Armazém"
            />
            <datalist id="dept-list">
              {NC_AC_DEPARTMENTS.map(d => (
                <option key={d} value={d} />
              ))}
            </datalist>
          </div>
        </div>

        {/* Linha 2: 3. Origem e 4. Nome da Origem */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              3. Origem (Onde foi Identificado o Desvio?) *
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {NC_AC_ORIGINS.map(origem => (
                <button
                  type="button"
                  key={origem}
                  onClick={() => handleChange('origem', origem)}
                  className={`py-2 px-3 rounded-xl text-xs font-bold transition-all border cursor-pointer text-center ${
                    formData.origem === origem
                      ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {origem}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              4. Nome da Origem (Empresa / Local do Desvio) *
            </label>
            <input
              type="text"
              required
              value={formData.origemEmpresa || ''}
              onChange={(e) => handleChange('origemEmpresa', e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-rose-500"
              placeholder="Nome da empresa, armazém, fazenda ou cliente"
            />
          </div>
        </div>

        {/* Linha 3: 6. Encontrado durante a atividade */}
        <div className="pt-2">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
            6. Encontrado durante a atividade: *
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            {NC_AC_ATIVIDADES.map(atv => (
              <button
                type="button"
                key={atv}
                onClick={() => handleChange('atividadeEncontrada', atv)}
                className={`py-2 px-3 rounded-xl text-xs font-bold transition-all border cursor-pointer text-center truncate ${
                  formData.atividadeEncontrada === atv
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                {atv}
              </button>
            ))}
          </div>

          {formData.atividadeEncontrada === 'Outros' && (
            <div className="mt-2.5">
              <input
                type="text"
                required
                value={formData.atividadeEncontradaOutros || ''}
                onChange={(e) => handleChange('atividadeEncontradaOutros', e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-indigo-500/40 text-xs text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500"
                placeholder="Especifique detalhadamente qual atividade..."
              />
            </div>
          )}
        </div>
      </div>

      {/* 3. Bloco Descrição da Não Conformidade & Ação Imediata (Itens 7 e 8) */}
      <div className="bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800 text-slate-900 dark:text-slate-100">
          <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400">
            <AlertTriangle size={18} />
          </div>
          <div>
            <h2 className="text-sm font-black uppercase tracking-wider">Descrição do Desvio & Ação Imediata</h2>
            <p className="text-xs text-slate-500">Itens 7 e 8 da ficha corporativa</p>
          </div>
        </div>

        {/* 7. Descrição */}
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
            7. Descrição da Não Conformidade (O que ocorreu, como, quando, onde...) *
          </label>
          <textarea
            required
            rows={4}
            value={formData.descricaoDesvio}
            onChange={(e) => handleChange('descricaoDesvio', e.target.value)}
            className="w-full p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-rose-500 leading-relaxed"
            placeholder="Relate detalhadamente o desvio observado, sintomas, condições encontradas e impacto no processo..."
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Onde (Setor / Local específico)
            </label>
            <input
              type="text"
              value={formData.onde || ''}
              onChange={(e) => handleChange('onde', e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-rose-500"
              placeholder="Ex: Moega 02 / Linha de Rebenefício"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Quando (Momento / Contexto)
            </label>
            <input
              type="text"
              value={formData.quando || ''}
              onChange={(e) => handleChange('quando', e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-rose-500"
              placeholder="Ex: Durante carregamento do caminhão"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Quantidade do Lote Afetado
            </label>
            <input
              type="text"
              value={formData.quantidadeLoteAfetado || ''}
              onChange={(e) => handleChange('quantidadeLoteAfetado', e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-rose-500"
              placeholder="Ex: Lote 4520 - 320 sacas / 5 pallets"
            />
          </div>
        </div>

        {/* 8. Ação Imediata */}
        <div className="pt-2">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
            8. Ação Imediata (Ação tomada para evitar o uso indevido e conter o desvio) *
          </label>
          <textarea
            required
            rows={2}
            value={formData.acaoImediataContencao}
            onChange={(e) => handleChange('acaoImediataContencao', e.target.value)}
            className="w-full p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-rose-500 leading-relaxed"
            placeholder="Descreva a contenção imediata adotada (ex: bloqueio físico do lote, segregação de produto, parada imediata da linha)..."
          />
        </div>
      </div>

      {/* 4. Bloco Disposição & Equipe Envolvida (Itens 9 e 10) */}
      <div className="bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800 text-slate-900 dark:text-slate-100">
          <div className="p-2 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-teal-600 dark:text-teal-400">
            <Layers size={18} />
          </div>
          <div>
            <h2 className="text-sm font-black uppercase tracking-wider">Disposição do Material & Equipe Envolvida</h2>
            <p className="text-xs text-slate-500">Itens 9 e 10 da ficha corporativa</p>
          </div>
        </div>

        {/* 9. Disposição */}
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
            9. Disposição do Produto / Material: *
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {NC_AC_DISPOSICOES.map(disp => (
              <button
                type="button"
                key={disp}
                onClick={() => handleChange('disposicao', disp)}
                className={`py-2 px-2.5 rounded-xl text-xs font-bold transition-all border cursor-pointer text-center truncate ${
                  formData.disposicao === disp
                    ? 'bg-teal-700 text-white border-teal-700 shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                {disp}
              </button>
            ))}
          </div>

          {formData.disposicao === 'Outros' && (
            <div className="mt-2.5">
              <input
                type="text"
                value={formData.disposicaoOutros || ''}
                onChange={(e) => handleChange('disposicaoOutros', e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-teal-500/40 text-xs text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-teal-500"
                placeholder="Especifique a disposição do produto/material..."
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Responsável pela Disposição:
              </label>
              <select
                value={formData.disposicaoResponsavel || ''}
                onChange={(e) => handleChange('disposicaoResponsavel', e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <option value="">Selecione o Responsável...</option>
                {availableUsers.map(u => (
                  <option key={u.id} value={u.name}>{u.name} ({u.role})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Data da Disposição:
              </label>
              <input
                type="date"
                value={formData.disposicaoData || ''}
                onChange={(e) => handleChange('disposicaoData', e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200"
              />
            </div>
          </div>
        </div>

        {/* 10. Equipe Envolvida */}
        <div className="pt-2">
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Users size={14} className="text-indigo-500" />
              <span>10. Equipe Envolvida (Investigação & Tratativa)</span>
            </label>
            <button
              type="button"
              onClick={handleAddTeamMember}
              className="px-2.5 py-1 text-xs font-bold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1 cursor-pointer transition-colors shadow-xs"
            >
              <Plus size={13} />
              <span>Adicionar Membro</span>
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 font-bold text-slate-600 dark:text-slate-400">
                <tr>
                  <th className="px-3 py-2.5">Nome do Integrante (Base de Usuários)</th>
                  <th className="px-3 py-2.5">Função / Cargo</th>
                  <th className="px-3 py-2.5">Departamento</th>
                  <th className="px-3 py-2.5 w-12 text-center">Remover</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(formData.equipeEnvolvida || []).map((member, idx) => (
                  <tr key={member.id || idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2">
                      <select
                        value={member.nome}
                        onChange={(e) => handleUpdateTeamMember(idx, 'nome', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                      >
                        <option value="">Selecione o Colaborador...</option>
                        {availableUsers.map(u => (
                          <option key={u.id} value={u.name}>{u.name} ({u.role})</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        value={member.funcao}
                        onChange={(e) => handleUpdateTeamMember(idx, 'funcao', e.target.value)}
                        placeholder="Cargo / Função"
                        className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        value={member.departamento}
                        onChange={(e) => handleUpdateTeamMember(idx, 'departamento', e.target.value)}
                        placeholder="Departamento"
                        className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                      />
                    </td>
                    <td className="px-3 py-2 text-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveTeamMember(idx)}
                        className="p-1.5 rounded-md hover:bg-red-50 dark:hover:bg-red-950/40 text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                        title="Remover integrante"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 5. Bloco Causa & Plano de Ação Corretiva (Itens 11 ao 14) */}
      <div className="bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800 text-slate-900 dark:text-slate-100">
          <div className="p-2 rounded-xl bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400">
            <Target size={18} />
          </div>
          <div>
            <h2 className="text-sm font-black uppercase tracking-wider">Investigação de Causa & Plano de Ação Corretiva</h2>
            <p className="text-xs text-slate-500">Itens 11 ao 14 da ficha corporativa (Preenchimento em até 30 dias)</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              11. Determinação da Causa (Metodologia: 5 Porquês / Espinha de Peixe)
            </label>
            <textarea
              rows={3}
              value={formData.determinacaoCausa || ''}
              onChange={(e) => handleChange('determinacaoCausa', e.target.value)}
              className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-purple-500 leading-relaxed"
              placeholder="Descreva a investigação dos fatores contribuintes (Método, Máquina, Mão de obra, Material, Meio ambiente, Medição)..."
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              12. Causa Raiz Confirmada
            </label>
            <textarea
              rows={3}
              value={formData.causaRaiz || ''}
              onChange={(e) => handleChange('causaRaiz', e.target.value)}
              className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-purple-500 leading-relaxed font-medium"
              placeholder="Qual a causa fundamental que, quando eliminada, impede a reincidência do desvio?"
            />
          </div>
        </div>

        {/* 13. Tabela de Ações Corretivas */}
        <div className="pt-2">
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Activity size={14} className="text-purple-500" />
              <span>13. Ações Corretivas (Ações propostas para eliminar a causa raiz)</span>
            </label>
            <button
              type="button"
              onClick={handleAddAction}
              className="px-2.5 py-1 text-xs font-bold rounded-lg bg-purple-600 hover:bg-purple-700 text-white flex items-center gap-1 cursor-pointer transition-colors shadow-xs"
            >
              <Plus size={13} />
              <span>Adicionar Ação</span>
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 font-bold text-slate-600 dark:text-slate-400">
                <tr>
                  <th className="px-3 py-2.5 min-w-[280px]">Descrição da Ação Corretiva</th>
                  <th className="px-3 py-2.5 min-w-[200px]">Responsável (Usuário)</th>
                  <th className="px-3 py-2.5 min-w-[130px]">Prazo</th>
                  <th className="px-3 py-2.5 min-w-[130px]">Status</th>
                  <th className="px-3 py-2.5 w-12 text-center">Excluir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(formData.acoesCorretivas || []).map((action, idx) => (
                  <tr key={action.id || idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        value={action.descricao}
                        onChange={(e) => handleUpdateAction(idx, 'descricao', e.target.value)}
                        placeholder="Ação preventiva/corretiva a executar..."
                        className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <select
                        value={action.responsavel}
                        onChange={(e) => handleUpdateAction(idx, 'responsavel', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                      >
                        <option value="">Selecione o Responsável...</option>
                        {availableUsers.map(u => (
                          <option key={u.id} value={u.name}>{u.name} ({u.role})</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="date"
                        value={action.prazo}
                        onChange={(e) => handleUpdateAction(idx, 'prazo', e.target.value)}
                        className="w-full px-2 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <select
                        value={action.status}
                        onChange={(e) => handleUpdateAction(idx, 'status', e.target.value)}
                        className={`w-full px-2 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                          action.status === 'Concluído'
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-300'
                            : action.status === 'Em Andamento'
                            ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-300'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <option value="Pendente">Pendente</option>
                        <option value="Em Andamento">Em Andamento</option>
                        <option value="Concluído">Concluído</option>
                      </select>
                    </td>
                    <td className="px-3 py-2 text-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveAction(idx)}
                        className="p-1.5 rounded-md hover:bg-red-50 dark:hover:bg-red-950/40 text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                        title="Remover ação"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 14. Abrangência */}
        <div className="pt-2">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
            14. Abrangência da Ação / Ação Preventiva
          </label>
          <textarea
            rows={2}
            value={formData.abrangenciaAcao || ''}
            onChange={(e) => handleChange('abrangenciaAcao', e.target.value)}
            className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-purple-500 leading-relaxed"
            placeholder="Avalie se esta não conformidade pode ocorrer em outras linhas de café, armazéns, fornecedores ou processos semelhantes..."
          />
        </div>
      </div>

      {/* 6. Bloco Eficácia & Anexos (Itens 15 e 16) */}
      <div className="bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800 text-slate-900 dark:text-slate-100">
          <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 size={18} />
          </div>
          <div>
            <h2 className="text-sm font-black uppercase tracking-wider">Verificação de Eficácia & Evidências</h2>
            <p className="text-xs text-slate-500">Itens 15 e 16 da ficha corporativa</p>
          </div>
        </div>

        {/* 15. Verificação da Eficácia */}
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3.5">
          <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
            15. Verificação da Eficácia (Avaliação em Conjunto pelo Emitente e Responsável)
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Responsável pela Verificação:
              </label>
              <select
                value={formData.eficaciaResponsavel || ''}
                onChange={(e) => handleChange('eficaciaResponsavel', e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                <option value="">Selecione o Responsável...</option>
                {availableUsers.map(u => (
                  <option key={u.id} value={u.name}>{u.name} ({u.role})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Data da Verificação:
              </label>
              <input
                type="date"
                value={formData.eficaciaData || ''}
                onChange={(e) => handleChange('eficaciaData', e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Resultado da Eficácia:
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['Pendente', 'Eficaz', 'Ineficaz'] as const).map(st => (
                  <button
                    type="button"
                    key={st}
                    onClick={() => handleChange('eficaciaStatus', st)}
                    className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-all border cursor-pointer text-center ${
                      formData.eficaciaStatus === st
                        ? st === 'Eficaz'
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                          : st === 'Ineficaz'
                          ? 'bg-red-600 text-white border-red-600 shadow-xs'
                          : 'bg-amber-600 text-white border-amber-600 shadow-xs'
                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Parecer da Eficácia / Evidências Objetivas da Conclusão:
            </label>
            <textarea
              rows={2}
              value={formData.eficaciaParecer || ''}
              onChange={(e) => handleChange('eficaciaParecer', e.target.value)}
              className="w-full p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500 leading-relaxed"
              placeholder="Descreva a comprovação da eficácia (ex: após 30 dias de operação, nenhum novo desvio dimensional foi identificado nos lotes inspecionados)..."
            />
          </div>
        </div>

        {/* 16. Anexos & Evidências */}
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
            <ExternalLink size={14} className="text-blue-500" />
            <span>16. Anexos / Link da Pasta de Fotos & Evidências (OneDrive, SharePoint ou Drive)</span>
          </label>
          <div className="flex items-center gap-2">
            <input
              type="url"
              value={formData.linkOneDrive || ''}
              onChange={(e) => handleChange('linkOneDrive', e.target.value)}
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-blue-500"
              placeholder="https://capricorniocoffees.sharepoint.com/... ou https://onedrive.live.com/..."
            />
            {formData.linkOneDrive && (
              <a
                href={formData.linkOneDrive}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer shrink-0"
                title="Abrir pasta de fotos e evidências"
              >
                <ExternalLink size={14} />
                <span>Acessar Fotos</span>
              </a>
            )}
          </div>
        </div>
      </div>

      {/* 7. Barra de Rodapé / Ações */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-lg flex flex-col sm:flex-row items-center justify-between gap-3 sticky bottom-4 z-20">
        <div className="flex items-center gap-2">
          <span className={`w-2.5 h-2.5 rounded-full ${isError ? 'bg-red-500 animate-ping' : 'bg-emerald-500'}`} />
          <span className={`text-xs font-bold ${isError ? 'text-red-600 dark:text-red-400' : 'text-slate-600 dark:text-slate-300'}`}>
            {statusMessage}
          </span>
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={handleClear}
            className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw size={14} />
            <span>Limpar / Novo</span>
          </button>

          <button
            type="submit"
            className="flex-1 sm:flex-none px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white font-black text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-md shadow-rose-600/30 cursor-pointer"
          >
            <Save size={16} />
            <span>{editingId ? 'Salvar Alterações' : 'Gravar Ocorrência NC/AC'}</span>
          </button>
        </div>
      </div>
    </form>
  );
};
