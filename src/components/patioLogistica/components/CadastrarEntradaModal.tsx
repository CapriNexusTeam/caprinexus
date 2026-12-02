import React, { useState, useEffect, useRef } from 'react';
import { Truck, X, Sparkles, Loader2 } from 'lucide-react';
import { VeiculoPatio, TipoOperacaoPatio, CadastroMotoristaHistorico } from '../types';

interface CadastrarEntradaModalProps {
  isOpen: boolean;
  onClose: () => void;
  motoristasHistorico: CadastroMotoristaHistorico[];
  onConfirmar: (veiculo: VeiculoPatio, motorista: CadastroMotoristaHistorico) => void | Promise<void>;
  placaInicial?: string;
}

const STORAGE_MODAL_DRAFT_KEY = 'capri_nova_entrada_modal_draft_v1';

export const CadastrarEntradaModal: React.FC<CadastrarEntradaModalProps> = ({
  isOpen,
  onClose,
  motoristasHistorico,
  onConfirmar,
  placaInicial = ''
}) => {
  const [formPlaca, setFormPlaca] = useState('');
  const [formMotorista, setFormMotorista] = useState('');
  const [formCpf, setFormCpf] = useState('');
  const [formWhatsapp, setFormWhatsapp] = useState('');
  const [formTransportadora, setFormTransportadora] = useState('');
  const [formOrigem, setFormOrigem] = useState('');
  const [formDestino, setFormDestino] = useState('');
  const [formTipoProdutoCarga, setFormTipoProdutoCarga] = useState<'Café' | 'Sacaria' | 'Outros'>('Café');
  const [formDescricaoCarga, setFormDescricaoCarga] = useState('');
  const [formObservacoes, setFormObservacoes] = useState('');
  const [autoCompleteAtivo, setAutoCompleteAtivo] = useState(false);

  const isOpenPrevRef = useRef(false);

  const handleTipoProdutoCargaChange = (novoTipo: 'Café' | 'Sacaria' | 'Outros') => {
    setFormTipoProdutoCarga(novoTipo);
    if (novoTipo !== 'Outros') {
      setFormDescricaoCarga('');
    }
  };

  // Inicialização estável: executa APENAS quando o modal abre (transição de false para true)
  useEffect(() => {
    if (isOpen && !isOpenPrevRef.current) {
      isOpenPrevRef.current = true;

      // 1. Tenta restaurar rascunho temporário caso o usuário já estivesse preenchendo
      try {
        const rawDraft = sessionStorage.getItem(STORAGE_MODAL_DRAFT_KEY);
        if (rawDraft) {
          const draft = JSON.parse(rawDraft);
          if (draft && Date.now() - (draft.timestamp || 0) < 60 * 60 * 1000) {
            if (draft.formPlaca) setFormPlaca(draft.formPlaca);
            if (draft.formMotorista) setFormMotorista(draft.formMotorista);
            if (draft.formCpf) setFormCpf(draft.formCpf);
            if (draft.formWhatsapp) setFormWhatsapp(draft.formWhatsapp);
            if (draft.formTransportadora) setFormTransportadora(draft.formTransportadora);
            if (draft.formOrigem) setFormOrigem(draft.formOrigem);
            if (draft.formDestino) setFormDestino(draft.formDestino);
            if (draft.formTipoProdutoCarga) setFormTipoProdutoCarga(draft.formTipoProdutoCarga);
            if (draft.formDescricaoCarga) setFormDescricaoCarga(draft.formDescricaoCarga);
            if (draft.formObservacoes) setFormObservacoes(draft.formObservacoes);
            if (draft.autoCompleteAtivo !== undefined) setAutoCompleteAtivo(draft.autoCompleteAtivo);
            return;
          }
        }
      } catch (_) {}

      // 2. Sem rascunho: inicializa limpo com placa inicial (se informada)
      const placaLimpa = (placaInicial || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      setFormPlaca(placaLimpa);
      if (placaLimpa.length >= 7) {
        const encontrado = motoristasHistorico.find(m => m.placa.toUpperCase() === placaLimpa);
        if (encontrado) {
          setFormMotorista(encontrado.motorista);
          if (encontrado.cpf) setFormCpf(encontrado.cpf);
          if (encontrado.whatsapp) setFormWhatsapp(encontrado.whatsapp);
          if (encontrado.transportadora) setFormTransportadora(encontrado.transportadora);
          setAutoCompleteAtivo(true);
        }
      }
    } else if (!isOpen) {
      isOpenPrevRef.current = false;
    }
  }, [isOpen]);

  // Persistência contínua de rascunho enquanto o modal estiver aberto
  useEffect(() => {
    if (isOpen) {
      try {
        const draft = {
          formPlaca,
          formMotorista,
          formCpf,
          formWhatsapp,
          formTransportadora,
          formOrigem,
          formDestino,
          formTipoProdutoCarga,
          formDescricaoCarga,
          formObservacoes,
          autoCompleteAtivo,
          timestamp: Date.now()
        };
        sessionStorage.setItem(STORAGE_MODAL_DRAFT_KEY, JSON.stringify(draft));
      } catch (_) {}
    }
  }, [
    isOpen,
    formPlaca,
    formMotorista,
    formCpf,
    formWhatsapp,
    formTransportadora,
    formOrigem,
    formDestino,
    formTipoProdutoCarga,
    formDescricaoCarga,
    formObservacoes,
    autoCompleteAtivo
  ]);

  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleExplicitClose = () => {
    if (isSubmitting) return;
    try {
      sessionStorage.removeItem(STORAGE_MODAL_DRAFT_KEY);
    } catch (_) {}
    onClose();
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        handleExplicitClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting]);

  if (!isOpen) return null;

  const handlePlacaChange = (val: string) => {
    const limpa = val.toUpperCase().replace(/[^A-Z0-9]/g, '');
    setFormPlaca(limpa);

    if (limpa.length >= 7) {
      const encontrado = motoristasHistorico.find(m => m.placa.toUpperCase() === limpa);
      if (encontrado) {
        setFormMotorista(encontrado.motorista);
        if (encontrado.cpf) setFormCpf(encontrado.cpf);
        if (encontrado.whatsapp) setFormWhatsapp(encontrado.whatsapp);
        if (encontrado.transportadora) setFormTransportadora(encontrado.transportadora);
        setAutoCompleteAtivo(true);
        return;
      }
    }
    setAutoCompleteAtivo(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!formPlaca.trim() || !formMotorista.trim() || !formTransportadora.trim()) {
      alert('Por favor, preencha os campos obrigatórios (Placa, Motorista e Transportadora).');
      return;
    }

    if (formTipoProdutoCarga === 'Outros' && !formDescricaoCarga.trim()) {
      alert('Por favor, informe a Descrição do produto/carga quando a opção "Outros" estiver selecionada.');
      return;
    }

    setIsSubmitting(true);
    try {

    const agora = new Date();
    const horaAtual = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const dataAtual = agora.toISOString().slice(0, 10);

    const descricaoLimpa = formTipoProdutoCarga === 'Outros' ? formDescricaoCarga.trim() : undefined;
    const tipoCafeRetrocompativel = formTipoProdutoCarga === 'Outros'
      ? `Outros - ${formDescricaoCarga.trim()}`
      : formTipoProdutoCarga;

    const novoVeiculo: VeiculoPatio = {
      id: `patio_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      placa: formPlaca.trim().toUpperCase(),
      cavalo: undefined,
      carreta: undefined,
      motorista: formMotorista.trim(),
      cpf: formCpf.trim() || undefined,
      whatsapp: formWhatsapp.trim() || undefined,
      transportadora: formTransportadora.trim(),
      origem: formOrigem.trim() || undefined,
      destino: formDestino.trim() || undefined,
      operacao: 'A Definir' as TipoOperacaoPatio,
      tipoCafe: tipoCafeRetrocompativel,
      tipoProdutoCarga: formTipoProdutoCarga,
      descricaoProdutoCarga: descricaoLimpa,
      forracao: 'Sim',
      embarcadorExigeValidacao: false,
      embarcadorAprovado: undefined,
      doca: undefined,
      status: 'Portaria',
      bloqueado: false,
      motivoBloqueio: undefined,
      dataEntrada: dataAtual,
      horaEntrada: horaAtual,
      fotos: [],
      checklistsConcluidos: {},
      observacoes: formObservacoes.trim() || undefined,
      criadoEm: agora.toISOString(),
      auditoriaHistorico: undefined
    };

    const motoristaInfo: CadastroMotoristaHistorico = {
      placa: formPlaca.trim().toUpperCase(),
      motorista: formMotorista.trim(),
      cpf: formCpf.trim() || undefined,
      whatsapp: formWhatsapp.trim() || undefined,
      transportadora: formTransportadora.trim() || undefined,
      cavalo: undefined,
      carreta: undefined,
      ultimaVisita: dataAtual
    };

      await Promise.resolve(onConfirmar(novoVeiculo, motoristaInfo));

      // Limpa rascunho temporário, formulário e fecha
      try {
        sessionStorage.removeItem(STORAGE_MODAL_DRAFT_KEY);
      } catch (_) {}
      setFormPlaca('');
      setFormMotorista('');
      setFormCpf('');
      setFormWhatsapp('');
      setFormTransportadora('');
      setFormOrigem('');
      setFormDestino('');
      setFormTipoProdutoCarga('Café');
      setFormDescricaoCarga('');
      setFormObservacoes('');
      setAutoCompleteAtivo(false);
    } finally {
      setIsSubmitting(false);
    }
    onClose();
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          e.stopPropagation();
        }
      }}
    >
      <div 
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-2xl w-full shadow-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-500/10 text-teal-600 flex items-center justify-center">
              <Truck size={22} />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white">Cadastrar Entrada no Pátio</h3>
              <p className="text-xs text-slate-500">
                Dados do Veículo e Motorista
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleExplicitClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-1 rounded-lg"
          >
            <X size={20} />
          </button>
        </div>

        {/* Formulário Oficial de Entrada da Portaria */}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Placa com Alerta de Auto-Complete */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
              Placa do Veículo/Cavalo *
            </label>
            <div className="relative">
              <input
                type="text"
                required
                placeholder="Ex: ABC1D23"
                value={formPlaca}
                onChange={e => handlePlacaChange(e.target.value)}
                maxLength={8}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-lg font-black tracking-wider uppercase focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              {autoCompleteAtivo && (
                <span className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1 text-[11px] font-bold text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50 px-2 py-0.5 rounded-md">
                  <Sparkles size={12} />
                  Motorista identificado!
                </span>
              )}
            </div>
            <span className="text-[11px] text-slate-400 mt-1 block">
              Identifica a placa e recupera o último motorista cadastrado automaticamente.
            </span>
          </div>

          {/* Grid: Dados do Motorista e Transportadora */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Nome do Motorista *
              </label>
              <input
                type="text"
                required
                placeholder="Nome completo"
                value={formMotorista}
                onChange={e => setFormMotorista(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Transportadora *
              </label>
              <input
                type="text"
                required
                placeholder="Razão social ou transportadora"
                value={formTransportadora}
                onChange={e => setFormTransportadora(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                CPF do Motorista
              </label>
              <input
                type="text"
                placeholder="000.000.000-00"
                value={formCpf}
                onChange={e => setFormCpf(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                WhatsApp / Telefone
              </label>
              <input
                type="text"
                placeholder="(00) 00000-0000"
                value={formWhatsapp}
                onChange={e => setFormWhatsapp(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>
          </div>

          {/* Tipo de Produto/Carga */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Tipo de produto/carga *
              </label>
              <select
                value={formTipoProdutoCarga}
                onChange={e => handleTipoProdutoCargaChange(e.target.value as 'Café' | 'Sacaria' | 'Outros')}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold cursor-pointer"
              >
                <option value="Café">Café</option>
                <option value="Sacaria">Sacaria</option>
                <option value="Outros">Outros</option>
              </select>
            </div>

            {/* Campo condicional para Outros */}
            {formTipoProdutoCarga === 'Outros' && (
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Descrição do produto/carga *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Informe a descrição do produto ou carga..."
                  value={formDescricaoCarga}
                  onChange={e => setFormDescricaoCarga(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Observações de Chegada
            </label>
            <textarea
              rows={2}
              placeholder="Lotes previstos, estado do lacre, número de NF..."
              value={formObservacoes}
              onChange={e => setFormObservacoes(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={handleExplicitClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50 transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-black shadow-xs cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed transition flex items-center gap-2"
            >
              {isSubmitting && <Loader2 size={14} className="animate-spin" />}
              <span>{isSubmitting ? 'Salvando...' : 'Confirmar Entrada e Abrir Checklist ➔'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
