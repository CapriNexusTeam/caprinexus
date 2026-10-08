// src/components/nc_ac2/components/NcAc2NovaOcorrenciaModal.tsx
// Modal Popup para Abertura de Nova Ocorrência (Não Conformidade / Ação Corretiva)

import React, { useState } from 'react';
import { 
  X, 
  AlertTriangle, 
  CheckCircle2, 
  Calendar, 
  User, 
  Building2, 
  FileText, 
  ShieldAlert, 
  Layers, 
  ShieldCheck,
  Clock,
  Send
} from 'lucide-react';
import { 
  NcAc2Record, 
  NcAc2Type, 
  NcAc2Department, 
  NcAc2Severity, 
  NcAc2Origin 
} from '../../../types/ncAc2Types';

interface NcAc2NovaOcorrenciaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (record: NcAc2Record) => void;
  currentUser?: {
    name?: string;
    email?: string;
    role?: string;
  };
  totalExistingRecords?: number;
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

export const NcAc2NovaOcorrenciaModal: React.FC<NcAc2NovaOcorrenciaModalProps> = ({
  isOpen,
  onClose,
  onSave,
  currentUser,
  totalExistingRecords = 0
}) => {
  const currentUserName = currentUser?.name || currentUser?.email?.split('@')[0] || 'Gestor da Qualidade';
  const hojeStr = new Date().toISOString().split('T')[0];
  const agoraStr = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  // Estados do Formulário
  const [tipo, setTipo] = useState<NcAc2Type>('NC/AC');
  const [titulo, setTitulo] = useState('');
  const [dataAbertura, setDataAbertura] = useState(hojeStr);
  const [departamento, setDepartamento] = useState<NcAc2Department>('Qualidade');
  const [origem, setOrigem] = useState<NcAc2Origin>('Interno');
  const [origemEmpresa, setOrigemEmpresa] = useState('');
  const [gravidade, setGravidade] = useState<NcAc2Severity>('Média');
  const [responsavelInicial, setResponsavelInicial] = useState(currentUserName);

  // Detalhes do Desvio
  const [descricaoDesvio, setDescricaoDesvio] = useState('');
  const [onde, setOnde] = useState('');
  const [quando, setQuando] = useState(`${hojeStr} às ${agoraStr}`);
  const [quantidadeLoteAfetado, setQuantidadeLoteAfetado] = useState('');
  const [acaoImediataContencao, setAcaoImediataContencao] = useState('');
  const [evidenciasAnexo, setEvidenciasAnexo] = useState('');

  const [erro, setErro] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);

    if (!descricaoDesvio.trim()) {
      setErro('A descrição do desvio é obrigatória.');
      return;
    }

    setIsSubmitting(true);

    const nextSeq = totalExistingRecords + 1;
    const numRegistro = `NC/AC-${new Date().getFullYear()}-${String(nextSeq).padStart(3, '0')}`;
    const id = `ncac2-${Date.now()}`;
    const nowIso = new Date().toISOString();

    const newRecord: NcAc2Record = {
      id,
      numRegistro,
      titulo: titulo.trim() || `Não Conformidade ${numRegistro}`,
      tipo,
      dataAbertura,
      emitente: currentUserName,
      departamento,
      origem,
      origemEmpresa: origemEmpresa.trim() || undefined,
      gravidade,
      descricaoDesvio: descricaoDesvio.trim(),
      onde: onde.trim() || undefined,
      quando: quando.trim() || undefined,
      quantidadeLoteAfetado: quantidadeLoteAfetado.trim() || undefined,
      acaoImediataContencao: acaoImediataContencao.trim(),
      responsavelInicial: responsavelInicial.trim() || currentUserName,
      evidenciasAnexo: evidenciasAnexo.trim() || undefined,
      disposicao: 'Retrabalho',
      disposicaoResponsavel: responsavelInicial.trim() || currentUserName,
      disposicaoData: dataAbertura,
      equipeEnvolvida: [
        {
          id: '1',
          nome: currentUserName,
          funcao: 'Emissor / Responsável Inicial',
          departamento
        }
      ],
      ishikawa: {
        metodo: [],
        maquina: [],
        maoDeObra: [],
        material: [],
        medicao: [],
        meioAmbiente: [],
        causaRaizConclusiva: '',
        categoriaPrincipal: undefined
      },
      fmea: [],
      planos5W2H: [],
      eficacia: {
        status: 'Pendente'
      },
      status: 'ABERTA',
      workflowStage: 'aberto',
      statusGeral: 'Aberto',
      criadoEm: nowIso,
      atualizadoEm: nowIso,
      criadoPor: currentUserName
    };

    onSave(newRecord);
    setIsSubmitting(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-4xl max-h-[92vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
        
        {/* Cabeçalho do Modal */}
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center backdrop-blur-md">
              <ShieldAlert className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-lg font-bold">Abertura de Nova Ocorrência</h3>
              <p className="text-xs text-emerald-100">Registro central de Não Conformidade e Ação Corretiva</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Corpo do Formulário com Scroll Interno */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6 text-slate-800 dark:text-slate-100 text-sm">
          {erro && (
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 flex items-center space-x-3 text-sm">
              <AlertTriangle className="w-5 h-5 flex-shrink-0" />
              <span>{erro}</span>
            </div>
          )}

          {/* Seção 1: Identificação Básica */}
          <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4">
            <h4 className="font-semibold text-slate-900 dark:text-slate-100 text-xs uppercase tracking-wider flex items-center space-x-2">
              <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Identificação & Classificação Inicial</span>
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Título Resumido da Ocorrência *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Contaminação de lote por pó de café na Moega 03"
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Tipo de Documento
                </label>
                <select
                  value={tipo}
                  onChange={(e) => setTipo(e.target.value as NcAc2Type)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none text-sm"
                >
                  <option value="NC/AC">NC/AC (Não Conformidade + Ação Corretiva)</option>
                  <option value="NC">NC (Não Conformidade Simples)</option>
                  <option value="AC">AC (Ação Corretiva Exclusiva)</option>
                  <option value="OM">OM (Oportunidade de Melhoria)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Data de Abertura
                </label>
                <input
                  type="date"
                  value={dataAbertura}
                  onChange={(e) => setDataAbertura(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Setor / Departamento
                </label>
                <select
                  value={departamento}
                  onChange={(e) => setDepartamento(e.target.value as NcAc2Department)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none text-sm"
                >
                  {DEPARTAMENTOS.map(dept => (
                    <option key={dept} value={dept}>{dept}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Origem do Desvio
                </label>
                <select
                  value={origem}
                  onChange={(e) => setOrigem(e.target.value as NcAc2Origin)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none text-sm"
                >
                  <option value="Interno">Interno (Processo/Produção)</option>
                  <option value="Cliente">Cliente (Reclamação/Devolução)</option>
                  <option value="Fornecedor">Fornecedor (Matéria-prima/Insumo)</option>
                  <option value="Auditoria">Auditoria (Interna/Certificadora)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Gravidade / Prioridade
                </label>
                <select
                  value={gravidade}
                  onChange={(e) => setGravidade(e.target.value as NcAc2Severity)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none text-sm font-semibold"
                >
                  <option value="Baixa" className="text-emerald-600">Baixa (Menor)</option>
                  <option value="Média" className="text-amber-600">Média (Moderada)</option>
                  <option value="Alta" className="text-orange-600">Alta (Significativa)</option>
                  <option value="Crítica" className="text-rose-600">Crítica (Interrupção/Risco Grave)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Cliente / Fornecedor / Empresa Envolvida (Opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ex: Exportadora Santos & Cia, Armazém Central..."
                  value={origemEmpresa}
                  onChange={(e) => setOrigemEmpresa(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Responsável Inicial pela Condução
                </label>
                <input
                  type="text"
                  value={responsavelInicial}
                  onChange={(e) => setResponsavelInicial(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none text-sm"
                />
              </div>
            </div>
          </div>

          {/* Seção 2: Descrição Técnica do Desvio */}
          <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4">
            <h4 className="font-semibold text-slate-900 dark:text-slate-100 text-xs uppercase tracking-wider flex items-center space-x-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <span>Descrição do Desvio & Circunstâncias</span>
            </h4>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Descrição Clara e Objetiva da Não Conformidade *
              </label>
              <textarea
                required
                rows={3}
                placeholder="Descreva detalhadamente o que aconteceu, o padrão esperado vs o padrão encontrado..."
                value={descricaoDesvio}
                onChange={(e) => setDescricaoDesvio(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none text-sm resize-y"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Onde ocorreu? (Local / Máquina)
                </label>
                <input
                  type="text"
                  placeholder="Ex: Linha 2 de Rebenefício / Moega 03"
                  value={onde}
                  onChange={(e) => setOnde(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Quando ocorreu? (Data e Horário)
                </label>
                <input
                  type="text"
                  placeholder="Ex: 15/09/2026 às 14:30"
                  value={quando}
                  onChange={(e) => setQuando(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Quantidade / Lote Afetado
                </label>
                <input
                  type="text"
                  placeholder="Ex: 45 sacas (2.700 kg) - Lote CE055"
                  value={quantidadeLoteAfetado}
                  onChange={(e) => setQuantidadeLoteAfetado(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none text-sm"
                />
              </div>
            </div>
          </div>

          {/* Seção 3: Ação Imediata de Contenção & Evidências */}
          <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4">
            <h4 className="font-semibold text-slate-900 dark:text-slate-100 text-xs uppercase tracking-wider flex items-center space-x-2">
              <ShieldCheck className="w-4 h-4 text-blue-500" />
              <span>Contenção Imediata & Evidências</span>
            </h4>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Ação Imediata / Disposição de Contenção
              </label>
              <textarea
                rows={2}
                placeholder="Qual medida foi tomada imediatamente para conter o desvio e isolar o produto afetado?"
                value={acaoImediataContencao}
                onChange={(e) => setAcaoImediataContencao(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none text-sm resize-y"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Evidências / Referência de Anexo / Fotos (Link ou descrição)
              </label>
              <input
                type="text"
                placeholder="Ex: Laudo laboratorial nº 4410, fotos anexadas no ticket ou registro em disco..."
                value={evidenciasAnexo}
                onChange={(e) => setEvidenciasAnexo(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none text-sm"
              />
            </div>
          </div>

          {/* Metadados automáticos informativos */}
          <div className="flex items-center justify-between text-xs text-slate-400 bg-slate-100 dark:bg-slate-800/60 p-3 rounded-lg border border-slate-200 dark:border-slate-700">
            <span className="flex items-center space-x-1.5">
              <User className="w-3.5 h-3.5 text-slate-500" />
              <span>Emissor: <strong>{currentUserName}</strong></span>
            </span>
            <span className="flex items-center space-x-1.5">
              <Clock className="w-3.5 h-3.5 text-slate-500" />
              <span>Registro Automático: <strong>{hojeStr} às {agoraStr}</strong></span>
            </span>
            <span className="flex items-center space-x-1.5">
              <Layers className="w-3.5 h-3.5 text-slate-500" />
              <span>Status Inicial: <strong>ABERTA</strong></span>
            </span>
          </div>

          {/* Rodapé com Botões */}
          <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-semibold shadow-lg shadow-emerald-500/20 flex items-center space-x-2 transition-all disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>{isSubmitting ? 'Registrando...' : 'Registrar Ocorrência'}</span>
            </button>
          </div>
        </form>

      </div>
    </div>
  );
};
