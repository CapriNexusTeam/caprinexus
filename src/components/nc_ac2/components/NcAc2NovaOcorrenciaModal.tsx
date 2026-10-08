// src/components/nc_ac2/components/NcAc2NovaOcorrenciaModal.tsx
// Modal de Abertura Ágil de Ocorrência (Não Conformidade / Ação Corretiva)
// Design ultra-intuitivo em 30 segundos com opção integrada de gerar O.S. de Manutenção

import React, { useState, useMemo } from 'react';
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
  Send,
  Paperclip,
  Wrench,
  ChevronDown,
  ChevronUp,
  Sparkles
} from 'lucide-react';
import { 
  NcAc2Record, 
  NcAc2Type, 
  NcAc2Severity, 
  NcAc2Origin,
  NcAc2Setor
} from '../../../types/ncAc2Types';
import { loadStoredNcAc2Setores, addNcAc2Log, criarOsVinculadaNc } from '../../../services/ncAc2Data';

interface NcAc2NovaOcorrenciaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (record: NcAc2Record) => void;
  setores?: NcAc2Setor[];
  currentUser?: {
    name?: string;
    email?: string;
    role?: string;
  };
  totalExistingRecords?: number;
}

export const NcAc2NovaOcorrenciaModal: React.FC<NcAc2NovaOcorrenciaModalProps> = ({
  isOpen,
  onClose,
  onSave,
  setores,
  currentUser,
  totalExistingRecords = 0
}) => {
  const currentUserName = currentUser?.name || currentUser?.email?.split('@')[0] || 'Gestor da Qualidade';
  const hojeStr = new Date().toISOString().split('T')[0];
  const agoraStr = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  // Setores ativos para seleção (alimentados da aba Cadastros)
  const setoresDisponiveis = useMemo(() => {
    const lista = setores && setores.length > 0 ? setores : loadStoredNcAc2Setores();
    const ativos = lista.filter(s => s.ativo);
    return ativos.length > 0 ? ativos : [{ id: 'setor-padrao', nome: 'Geral', ativo: true, criadoEm: hojeStr }];
  }, [setores, hojeStr]);

  // Estados dos Campos Essenciais (Abertura Ágil)
  const [titulo, setTitulo] = useState('');
  const [descricaoDesvio, setDescricaoDesvio] = useState('');
  const [departamento, setDepartamento] = useState<string>(() => setoresDisponiveis[0]?.nome || 'Qualidade');
  const [gravidade, setGravidade] = useState<NcAc2Severity>('Média');
  const [tipo, setTipo] = useState<NcAc2Type>('NC/AC');
  const [responsavelInicial, setResponsavelInicial] = useState(currentUserName);
  const [prazoInicial, setPrazoInicial] = useState('');
  const [evidenciasAnexo, setEvidenciasAnexo] = useState('');

  // Integração Direta com Manutenção (O.S.)
  const [gerarOsSimultanea, setGerarOsSimultanea] = useState(false);
  const [equipamentoOs, setEquipamentoOs] = useState('');

  // Acordeão de Campos Complementares (Opcional)
  const [showAvancado, setShowAvancado] = useState(false);
  const [onde, setOnde] = useState('');
  const [quantidadeLoteAfetado, setQuantidadeLoteAfetado] = useState('');
  const [acaoImediataContencao, setAcaoImediataContencao] = useState('');
  const [origem, setOrigem] = useState<NcAc2Origin>('Interno');
  const [origemEmpresa, setOrigemEmpresa] = useState('');

  const [erro, setErro] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);

    if (!titulo.trim() && !descricaoDesvio.trim()) {
      setErro('Por favor, informe ao menos o título ou a descrição do desvio.');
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
      dataAbertura: hojeStr,
      emitente: currentUserName,
      departamento: departamento || setoresDisponiveis[0]?.nome || 'Qualidade',
      origem,
      origemEmpresa: origemEmpresa.trim() || undefined,
      gravidade,
      descricaoDesvio: (descricaoDesvio.trim() || titulo.trim()),
      onde: onde.trim() || (equipamentoOs.trim() || undefined),
      quando: `${hojeStr} às ${agoraStr}`,
      quantidadeLoteAfetado: quantidadeLoteAfetado.trim() || undefined,
      acaoImediataContencao: acaoImediataContencao.trim(),
      responsavelInicial: responsavelInicial.trim() || currentUserName,
      evidenciasAnexo: evidenciasAnexo.trim() || undefined,
      prazoInicial: prazoInicial || undefined,
      disposicao: 'Retrabalho',
      disposicaoResponsavel: responsavelInicial.trim() || currentUserName,
      disposicaoData: hojeStr,
      equipeEnvolvida: [
        {
          id: '1',
          nome: currentUserName,
          funcao: 'Emissor / Responsável Inicial',
          departamento: departamento || 'Qualidade'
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
        status: 'Pendente',
        parecer: undefined
      },
      status: 'ABERTA',
      workflowStage: 'aberto',
      statusGeral: 'Aberto',
      criadoEm: nowIso,
      atualizadoEm: nowIso,
      criadoPor: currentUserName
    };

    // Se marcou para gerar O.S. simultânea de manutenção
    if (gerarOsSimultanea) {
      try {
        const osRes = await criarOsVinculadaNc(
          newRecord,
          currentUserName,
          equipamentoOs.trim() || undefined
        );
        newRecord.osVinculadaId = osRes.id;
        newRecord.osVinculadaNumero = osRes.numeroOSFormatado;
      } catch (osErr) {
        console.warn('Não foi possível gerar a O.S. automática:', osErr);
      }
    }

    onSave(newRecord);

    setIsSubmitting(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-fadeIn overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-3xl w-full my-6 overflow-hidden animate-scaleIn">
        
        {/* Cabeçalho do Modal */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-gradient-to-r from-emerald-600/10 via-teal-600/5 to-transparent">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-600/20">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Abertura Rápida de Não Conformidade
                </h3>
                <span className="text-[10px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold px-2 py-0.5 rounded-full border border-emerald-500/20">
                  Fluxo Ágil SGQ
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Preencha os dados essenciais em segundos. O sistema organiza e guia o fluxo.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Formulário Ágil */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto text-xs">
          
          {erro && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 flex items-center space-x-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{erro}</span>
            </div>
          )}

          {/* 1. Título do Desvio */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              O que aconteceu? (Título Resumido do Desvio) *
            </label>
            <input
              type="text"
              required
              placeholder="Ex: Contaminação de lote por pó de café na Moega 03 ou Quebra de correia do elevador"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none text-xs font-semibold text-slate-900 dark:text-white placeholder:text-slate-400"
            />
          </div>

          {/* 2. Grid de Classificação Rápida */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            
            {/* Setor */}
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Setor / Área Onde Ocorreu *
              </label>
              <select
                value={departamento}
                onChange={(e) => setDepartamento(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none font-bold text-emerald-700 dark:text-emerald-300"
              >
                {setoresDisponiveis.map(setor => (
                  <option key={setor.id} value={setor.nome}>
                    {setor.nome}
                  </option>
                ))}
              </select>
            </div>

            {/* Gravidade */}
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Gravidade / Impacto *
              </label>
              <select
                value={gravidade}
                onChange={(e) => setGravidade(e.target.value as NcAc2Severity)}
                className={`w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none font-bold ${
                  gravidade === 'Crítica' ? 'text-rose-600' :
                  gravidade === 'Alta' ? 'text-orange-600' :
                  gravidade === 'Média' ? 'text-amber-600' : 'text-emerald-600'
                }`}
              >
                <option value="Baixa">Baixa (Menor / Sem parada)</option>
                <option value="Média">Média (Moderada)</option>
                <option value="Alta">Alta (Impacto na operação)</option>
                <option value="Crítica">Crítica (Interrupção / Risco)</option>
              </select>
            </div>

            {/* Tipo */}
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Tipo de Registro
              </label>
              <select
                value={tipo}
                onChange={(e) => setTipo(e.target.value as NcAc2Type)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none font-medium"
              >
                <option value="NC/AC">NC/AC (Não Conformidade + Ação)</option>
                <option value="NC">NC (Não Conformidade Simples)</option>
                <option value="AC">AC (Ação Corretiva)</option>
                <option value="OM">OM (Oportunidade Melhoria)</option>
              </select>
            </div>
          </div>

          {/* 3. Descrição Técnica Objetiva */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Descrição Detalhada do Desvio
            </label>
            <textarea
              rows={3}
              placeholder="Descreva de forma simples o desvio observado, sintomas, condições encontradas..."
              value={descricaoDesvio}
              onChange={(e) => setDescricaoDesvio(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none resize-y"
            />
          </div>

          {/* 4. Responsável e Prazo Inicial */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Responsável Inicial pela Condução
              </label>
              <input
                type="text"
                value={responsavelInicial}
                onChange={(e) => setResponsavelInicial(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none font-medium"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Prazo Inicial de Conclusão (Opcional)
              </label>
              <input
                type="date"
                value={prazoInicial}
                onChange={(e) => setPrazoInicial(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none font-mono"
              />
            </div>
          </div>

          {/* 5. VÍNCULO DIRETO: GERAR ORDEM DE SERVIÇO DE MANUTENÇÃO */}
          <div className={`p-3.5 rounded-2xl border transition-all ${
            gerarOsSimultanea 
              ? 'bg-sky-500/10 border-sky-500/30' 
              : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800'
          }`}>
            <label className="flex items-center space-x-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={gerarOsSimultanea}
                onChange={(e) => setGerarOsSimultanea(e.target.checked)}
                className="w-4 h-4 rounded text-sky-600 focus:ring-sky-500 cursor-pointer"
              />
              <div className="flex items-center gap-2">
                <Wrench className={`w-4 h-4 ${gerarOsSimultanea ? 'text-sky-600 dark:text-sky-400' : 'text-slate-400'}`} />
                <span className="font-bold text-slate-900 dark:text-white">
                  Envolve máquina / quebra mecânica ou elétrica? Gerar Ordem de Serviço (O.S.) automaticamente
                </span>
              </div>
            </label>

            {gerarOsSimultanea && (
              <div className="mt-3 pt-3 border-t border-sky-200 dark:border-sky-800/50 space-y-2 animate-fadeIn">
                <label className="block font-bold text-sky-900 dark:text-sky-300 text-[11px]">
                  Qual máquina ou equipamento requer manutenção?
                </label>
                <input
                  type="text"
                  placeholder="Ex: Elevador de Canecas 02, Moega 03, Fita Transportadora..."
                  value={equipamentoOs}
                  onChange={(e) => setEquipamentoOs(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-sky-300 dark:border-sky-800 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-sky-500 outline-none"
                />
                <p className="text-[10px] text-sky-600 dark:text-sky-400">
                  ℹ️ Uma nova Ordem de Serviço será gerada e enviada para o módulo de Manutenção com vínculo automático a esta NC.
                </p>
              </div>
            )}
          </div>

          {/* 6. Evidência / Link de Anexo */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center space-x-1.5">
              <Paperclip size={13} className="text-emerald-600" />
              <span>Evidência / Foto / Link de Referência (Opcional)</span>
            </label>
            <input
              type="text"
              placeholder="Ex: Link da pasta de fotos no drive, laudo laboratorial ou documento..."
              value={evidenciasAnexo}
              onChange={(e) => setEvidenciasAnexo(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none"
            />
          </div>

          {/* 7. Acordeão de Campos Complementares */}
          <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowAvancado(!showAvancado)}
              className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800/40 hover:bg-slate-100 dark:hover:bg-slate-800 text-left font-bold text-slate-600 dark:text-slate-300 flex items-center justify-between transition cursor-pointer"
            >
              <span className="flex items-center gap-1.5 text-xs">
                <span>Campos Complementares (Lote, Onde, Contenção Imediata, Origem)</span>
              </span>
              {showAvancado ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>

            {showAvancado && (
              <div className="p-4 space-y-3 bg-white dark:bg-slate-900/60 border-t border-slate-200 dark:border-slate-800 animate-fadeIn">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-600 dark:text-slate-400 mb-1">
                      Lote ou Quantidade Afetada
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: 50 sacas (Lote CE042)"
                      value={quantidadeLoteAfetado}
                      onChange={(e) => setQuantidadeLoteAfetado(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-600 dark:text-slate-400 mb-1">
                      Local Específico (Onde)
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: Pátio de Descarga, Tulha 04..."
                      value={onde}
                      onChange={(e) => setOnde(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-400 mb-1">
                    Ação Imediata / Disposição de Contenção
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Qual medida imediata foi tomada para segregar ou conter o problema?"
                    value={acaoImediataContencao}
                    onChange={(e) => setAcaoImediataContencao(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none resize-y"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-600 dark:text-slate-400 mb-1">
                      Origem do Desvio
                    </label>
                    <select
                      value={origem}
                      onChange={(e) => setOrigem(e.target.value as NcAc2Origin)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none"
                    >
                      <option value="Interno">Interno (Processo/Produção)</option>
                      <option value="Cliente">Cliente (Reclamação/Devolução)</option>
                      <option value="Fornecedor">Fornecedor (Matéria-prima/Insumo)</option>
                      <option value="Auditoria">Auditoria (Interna/Certificadora)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-600 dark:text-slate-400 mb-1">
                      Empresa / Fornecedor Parceiro
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: Transportadora XYZ, Produtor..."
                      value={origemEmpresa}
                      onChange={(e) => setOrigemEmpresa(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Rodapé com Botões */}
          <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="text-[11px] text-slate-400 hidden sm:block">
              Emitente: <strong className="text-slate-700 dark:text-slate-300">{currentUserName}</strong>
            </div>

            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold shadow-lg shadow-emerald-500/20 flex items-center space-x-2 transition disabled:opacity-50 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>{isSubmitting ? 'Registrando...' : 'Registrar Ocorrência'}</span>
              </button>
            </div>
          </div>

        </form>

      </div>
    </div>
  );
};
