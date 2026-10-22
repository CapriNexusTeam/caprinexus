import React, { useState, useMemo } from 'react';
import { MercadoInternoProcesso } from '../types';
import { MercadoInternoService } from '../mercadoInternoService';
import { loadStoredDepositantes } from '../../cadastrosData';
import { X, Plus, ChevronDown, ChevronUp, AlertCircle, FileText, CheckCircle2 } from 'lucide-react';

interface NovoProcessoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (processo: MercadoInternoProcesso) => void;
  currentUser: string;
}

export const NovoProcessoModal: React.FC<NovoProcessoModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  currentUser
}) => {
  if (!isOpen) return null;

  // Clientes já existentes no sistema para autocomplete e sugestão
  const clientesSugeridos = useMemo(() => {
    return loadStoredDepositantes().filter(d => d.ativo).map(d => d.nome);
  }, []);

  // Campos Obrigatórios para Abertura (Requisito 7)
  const [contrato, setContrato] = useState('');
  const [cliente, setCliente] = useState('');

  // Expansão opcional dos dados comerciais
  const [showCommercialDetails, setShowCommercialDetails] = useState(false);

  // Campos Comerciais / Detalhes do Processo (Requisito 5)
  const [quantidade, setQuantidade] = useState<string>('');
  const [saldo, setSaldo] = useState<string>('');
  const [embalagem, setEmbalagem] = useState('Sacas 60kg');
  const [marcacaoSacaria, setMarcacaoSacaria] = useState('');
  const [trace, setTrace] = useState('');
  const [qualidade, setQualidade] = useState('');
  const [certificado, setCertificado] = useState('');
  const [origem, setOrigem] = useState('');
  const [peneira, setPeneira] = useState('');
  const [tipo, setTipo] = useState('');
  const [outrosDetalhes, setOutrosDetalhes] = useState('');
  const [preco, setPreco] = useState<string>('');
  const [nyC, setNyC] = useState<string>('');
  const [usdBrl, setUsdBrl] = useState<string>('');
  const [termoVenda, setTermoVenda] = useState('');
  const [embarquePrevisto, setEmbarquePrevisto] = useState('');
  const [formaPagamento, setFormaPagamento] = useState('');
  const [amostra, setAmostra] = useState('');
  const [destinoFinal, setDestinoFinal] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [contatoNfBoleto, setContatoNfBoleto] = useState('');
  const [enderecoEntrega, setEnderecoEntrega] = useState('');

  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const contratoLimpo = contrato.trim().toUpperCase();
    const clienteLimpo = cliente.trim().toUpperCase();

    if (!contratoLimpo) {
      setErrorMessage('O campo Contrato é obrigatório.');
      return;
    }
    if (!clienteLimpo) {
      setErrorMessage('O campo Cliente é obrigatório.');
      return;
    }

    setIsSubmitting(true);

    try {
      const now = new Date().toISOString();
      const novoId = `mi_proc_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

      // Gera os 15 itens de checklist padrão automaticamente (Requisito 15)
      const checklistPadrao = MercadoInternoService.generateDefaultChecklist();

      // Registro inicial no estágio 1: BUSINESS_CONFIRMED
      const novoProcesso: MercadoInternoProcesso = {
        id: novoId,
        contrato: contratoLimpo,
        cliente: clienteLimpo,
        current_stage: 'BUSINESS_CONFIRMED',
        numeroGuia: null,

        quantidade: quantidade ? parseFloat(quantidade) : null,
        saldo: saldo ? parseFloat(saldo) : null,
        embalagem: embalagem.trim() || undefined,
        marcacaoSacaria: marcacaoSacaria.trim() || undefined,
        trace: trace.trim() || undefined,
        qualidade: qualidade.trim() || undefined,
        certificado: certificado.trim() || undefined,
        origem: origem.trim() || undefined,
        peneira: peneira.trim() || undefined,
        tipo: tipo.trim() || undefined,
        outrosDetalhes: outrosDetalhes.trim() || undefined,
        preco: preco ? parseFloat(preco) : null,
        nyC: nyC ? parseFloat(nyC) : null,
        usdBrl: usdBrl ? parseFloat(usdBrl) : null,
        termoVenda: termoVenda.trim() || undefined,
        embarquePrevisto: embarquePrevisto || undefined,
        formaPagamento: formaPagamento.trim() || undefined,
        amostra: amostra.trim() || undefined,
        destinoFinal: destinoFinal.trim() || undefined,
        observacoes: observacoes.trim() || undefined,
        contatoNfBoleto: contatoNfBoleto.trim() || undefined,
        enderecoEntrega: enderecoEntrega.trim() || undefined,

        checklist: checklistPadrao,
        documentos: [],
        historico: [
          {
            id: `hist_${Date.now()}`,
            processId: novoId,
            fromStage: null,
            toStage: 'BUSINESS_CONFIRMED',
            changedBy: currentUser,
            changedAt: now,
            observacao: 'Abertura do processo no sistema a partir do Contrato.'
          }
        ],

        criadoPor: currentUser,
        criadoEm: now,
        atualizadoEm: now
      };

      await MercadoInternoService.persistProcesso(novoProcesso);
      onSuccess(novoProcesso);
      onClose();
    } catch (err: any) {
      setErrorMessage(err.message || 'Falha ao salvar o novo processo.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-xs animate-in fade-in duration-200">
      <div 
        className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="novo-processo-title"
      >
        {/* Cabeçalho */}
        <div className="flex items-center justify-between p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-teal-500/10 text-teal-600 dark:text-teal-400 border border-teal-500/20">
                Mercado Interno
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                Novo Registro
              </span>
            </div>
            <h2 id="novo-processo-title" className="text-lg sm:text-xl font-black text-slate-900 dark:text-slate-100 mt-1">
              Novo Processo de Expedição
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              O processo nasce no Contrato e Cliente. A Guia será anexada nas etapas seguintes.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
            aria-label="Fechar modal"
          >
            <X size={20} />
          </button>
        </div>

        {/* Corpo do Formulário com Scroll Suave */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-xs flex items-center gap-2.5">
              <AlertCircle size={16} className="shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Destaque: Contrato e Cliente (Obrigatórios) */}
          <div className="p-4 rounded-2xl bg-teal-50/40 dark:bg-teal-950/20 border border-teal-500/30 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-teal-700 dark:text-teal-300">
                Campos Obrigatórios de Abertura
              </span>
              <span className="text-[11px] font-semibold text-teal-600 dark:text-teal-400">
                Identificação do Card
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Contrato */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Número do Contrato <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: 4326930000"
                  value={contrato}
                  onChange={e => setContrato(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500 text-slate-900 dark:text-slate-100 font-mono font-bold"
                />
              </div>

              {/* Cliente com Autocomplete */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Cliente <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  list="clientes-mercado-interno"
                  placeholder="Ex: CAPRICORNIO COFFEES"
                  value={cliente}
                  onChange={e => setCliente(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500 text-slate-900 dark:text-slate-100 font-semibold"
                />
                <datalist id="clientes-mercado-interno">
                  {clientesSugeridos.map((nome, idx) => (
                    <option key={idx} value={nome} />
                  ))}
                </datalist>
              </div>
            </div>

            {/* Preview do Título Automático */}
            {contrato.trim() && cliente.trim() && (
              <div className="pt-2 border-t border-teal-500/20 flex items-center gap-2 text-xs text-teal-800 dark:text-teal-200">
                <span className="font-semibold text-teal-600 dark:text-teal-400">Título Automático:</span>
                <span className="font-black bg-white/80 dark:bg-slate-900/80 px-2.5 py-1 rounded-lg border border-teal-500/30">
                  {contrato.trim().toUpperCase()} - {cliente.trim().toUpperCase()}
                </span>
              </div>
            )}
          </div>

          {/* Botão de Toggle para Informações Comerciais Opcionais */}
          <div>
            <button
              type="button"
              onClick={() => setShowCommercialDetails(!showCommercialDetails)}
              className="w-full py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <FileText size={15} className="text-teal-600 dark:text-teal-400" />
                <span>Informações Comerciais e Dados do Processo (Opcional na Abertura)</span>
              </div>
              {showCommercialDetails ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
          </div>

          {/* Área Expansível com Todos os Campos Comerciais Solicitados (Requisito 5 e 6) */}
          {showCommercialDetails && (
            <div className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 space-y-4 animate-in fade-in duration-200">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {/* Quantidade */}
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Quantidade (Sacas)
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder="Ex: 500"
                    value={quantidade}
                    onChange={e => setQuantidade(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>

                {/* Saldo */}
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Saldo (Sacas)
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder="Ex: 500"
                    value={saldo}
                    onChange={e => setSaldo(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>

                {/* Embalagem */}
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Embalagem
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Sacas 60kg / Big Bag"
                    value={embalagem}
                    onChange={e => setEmbalagem(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {/* Embarque Previsto */}
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Embarque Previsto
                  </label>
                  <input
                    type="date"
                    value={embarquePrevisto}
                    onChange={e => setEmbarquePrevisto(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>

                {/* Destino Final */}
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Destino Final
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Santos - SP / Varginha - MG"
                    value={destinoFinal}
                    onChange={e => setDestinoFinal(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>

                {/* Qualidade */}
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Qualidade
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Especial 84 pts"
                    value={qualidade}
                    onChange={e => setQualidade(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {/* Preço */}
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Preço (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0,00"
                    value={preco}
                    onChange={e => setPreco(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>

                {/* Marcação de Sacaria */}
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Marcação de Sacaria
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Marca do cliente / Logo"
                    value={marcacaoSacaria}
                    onChange={e => setMarcacaoSacaria(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>

                {/* Forma de Pagamento */}
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Forma de Pagamento
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: À vista / 30 dias"
                    value={formaPagamento}
                    onChange={e => setFormaPagamento(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              {/* Endereço de Entrega */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Endereço de Entrega
                </label>
                <input
                  type="text"
                  placeholder="Endereço completo para transporte"
                  value={enderecoEntrega}
                  onChange={e => setEnderecoEntrega(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                />
              </div>

              {/* Observações */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Observações
                </label>
                <textarea
                  rows={2}
                  placeholder="Informações adicionais do processo..."
                  value={observacoes}
                  onChange={e => setObservacoes(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 resize-none"
                />
              </div>
            </div>
          )}

          {/* Dica Operacional do Fluxo Integrado */}
          <div className="p-3.5 rounded-2xl bg-slate-100/70 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-400">
            <CheckCircle2 size={16} className="text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Ao criar o processo, os <strong>15 marcos operacionais</strong> do checklist padrão serão gerados automaticamente. A Guia, Arte de Sacaria e outros documentos poderão ser anexados diretamente na tela de detalhes.
            </p>
          </div>

          {/* Rodapé com Ações */}
          <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 rounded-xl text-xs font-bold bg-teal-600 hover:bg-teal-500 text-white shadow-md shadow-teal-600/30 flex items-center gap-2 transition-all cursor-pointer active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <Plus size={16} />
              <span>{isSubmitting ? 'Criando Processo...' : 'Criar Processo'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
