import React, { useState, useEffect } from 'react';
import { Truck, X, Sparkles, ChevronRight, Check } from 'lucide-react';
import { VeiculoPatio, TipoOperacaoPatio, CadastroMotoristaHistorico, isOperacaoContainer } from '../../types';
import { cn } from '../../../../utils/cn';

interface NewEntryDialogProps {
  isOpen: boolean;
  onClose: () => void;
  motoristasHistorico: CadastroMotoristaHistorico[];
  onConfirmar: (veiculo: VeiculoPatio, motorista: CadastroMotoristaHistorico) => void;
  placaInicial?: string;
}

const TIPOS_OPERACAO: TipoOperacaoPatio[] = [
  'Recebimento Próprio',
  'Recebimento Terceiros',
  'Expedição Mercado Interno',
  'Expedição Contêiner'
];

export const NewEntryDialog: React.FC<NewEntryDialogProps> = ({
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
  const [formOperacao, setFormOperacao] = useState<TipoOperacaoPatio>('Recebimento Próprio');
  const [formTipoProdutoCarga, setFormTipoProdutoCarga] = useState<'Café' | 'Sacaria' | 'Outros'>('Café');
  const [formDescricaoCarga, setFormDescricaoCarga] = useState('');
  const [autoCompleteAtivo, setAutoCompleteAtivo] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [erro, setErro] = useState('');

  useEffect(() => {
    if (isOpen) {
      setErro('');
      setIsSubmitting(false);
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
    }
  }, [isOpen, placaInicial, motoristasHistorico]);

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErro('');

    if (!formPlaca.trim() || !formMotorista.trim() || !formTransportadora.trim()) {
      setErro('Preencha os campos obrigatórios: Placa, Motorista e Transportadora.');
      return;
    }

    if (formPlaca.trim().length < 7) {
      setErro('A placa deve conter no mínimo 7 caracteres alfanuméricos.');
      return;
    }

    if (formTipoProdutoCarga === 'Outros' && !formDescricaoCarga.trim()) {
      setErro('Informe a descrição do produto/carga quando a opção for "Outros".');
      return;
    }

    setIsSubmitting(true);

    const agora = new Date();
    const horaAtual = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const dataAtual = agora.toISOString().slice(0, 10);
    const isContainer = isOperacaoContainer(formOperacao);

    const novoVeiculo: VeiculoPatio = {
      id: `veic_${Date.now()}`,
      placa: formPlaca.trim().toUpperCase(),
      motorista: formMotorista.trim(),
      transportadora: formTransportadora.trim(),
      operacao: formOperacao,
      tipoProdutoCarga: formTipoProdutoCarga,
      descricaoProdutoCarga: formTipoProdutoCarga === 'Outros' ? formDescricaoCarga.trim() : undefined,
      tipoCafe: formTipoProdutoCarga === 'Outros' ? 'Outros' : 'Bica Corrida',
      forracao: 'Sim',
      embarcadorExigeValidacao: false,
      status: 'Portaria',
      horaEntrada: horaAtual,
      dataEntrada: dataAtual,
      fotos: [],
      checklistsConcluidos: {},
      criadoEm: agora.toISOString(),
      bloqueado: false,
      auditoriaHistorico: [
        {
          etapa: 'Portaria',
          responsavel: 'Operador da Portaria',
          dataHora: `${dataAtual} ${horaAtual}`,
          transicao: 'Entrada registrada no Pátio via Cockpit Operacional'
        }
      ]
    };

    const motoristaInfo: CadastroMotoristaHistorico = {
      placa: formPlaca.trim().toUpperCase(),
      motorista: formMotorista.trim(),
      cpf: formCpf.trim() || undefined,
      whatsapp: formWhatsapp.trim() || undefined,
      transportadora: formTransportadora.trim(),
      ultimaVisita: `${dataAtual} ${horaAtual}`
    };

    // Submissão otimista com timeout sutil para feedback visual
    setTimeout(() => {
      onConfirmar(novoVeiculo, motoristaInfo);
      setIsSubmitting(false);
      onClose();
    }, 150);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#090D16]/80 backdrop-blur-xs animate-in fade-in"
    >
      <div className="relative w-full max-w-xl bg-[#0F172A] border border-[#1E293B] rounded-3xl p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
        {/* Header do Dialog */}
        <div className="flex items-center justify-between pb-3 border-b border-[#1E293B]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#00D2A0]/10 border border-[#00D2A0]/30 text-[#00D2A0] flex items-center justify-center shrink-0">
              <Truck size={20} className="stroke-[2.5]" />
            </div>
            <div>
              <h2 id="dialog-title" className="text-base sm:text-lg font-black text-white">
                Nova Entrada no Pátio
              </h2>
              <p className="text-xs text-slate-400">
                Cadastro rápido para liberação e conferência técnica
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-[#090D16] border border-[#1E293B] text-slate-400 hover:text-white flex items-center justify-center transition cursor-pointer"
            aria-label="Fechar modal"
          >
            <X size={16} />
          </button>
        </div>

        {/* Mensagem de Erro */}
        {erro && (
          <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-300 text-xs font-bold">
            {erro}
          </div>
        )}

        {/* Formulário com Validação */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Placa do Veículo */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                Placa do Veículo *
              </label>
              {autoCompleteAtivo && (
                <span className="text-[10px] font-bold text-[#00D2A0] flex items-center gap-1">
                  <Sparkles size={11} />
                  Dados do motorista preenchidos via histórico
                </span>
              )}
            </div>
            <input
              type="text"
              required
              maxLength={8}
              placeholder="Ex: ABC1D23 ou ABC-1234"
              value={formPlaca}
              onChange={e => handlePlacaChange(e.target.value)}
              className="w-full px-4 py-2.5 min-h-[44px] font-mono font-bold tracking-wider rounded-xl bg-[#090D16] border border-[#1E293B] text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#00D2A0]/50 uppercase"
            />
          </div>

          {/* Motorista e Transportadora */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1">
                Nome do Motorista *
              </label>
              <input
                type="text"
                required
                placeholder="Nome completo..."
                value={formMotorista}
                onChange={e => setFormMotorista(e.target.value)}
                className="w-full px-3 py-2 min-h-[44px] rounded-xl bg-[#090D16] border border-[#1E293B] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-[#00D2A0]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1">
                Transportadora *
              </label>
              <input
                type="text"
                required
                placeholder="Nome da transportadora..."
                value={formTransportadora}
                onChange={e => setFormTransportadora(e.target.value)}
                className="w-full px-3 py-2 min-h-[44px] rounded-xl bg-[#090D16] border border-[#1E293B] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-[#00D2A0]"
              />
            </div>
          </div>

          {/* Tipo de Operação */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1.5">
              Tipo de Operação
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {TIPOS_OPERACAO.map(op => {
                const isSelected = formOperacao === op;
                return (
                  <button
                    key={op}
                    type="button"
                    onClick={() => setFormOperacao(op)}
                    className={cn(
                      'p-2.5 min-h-[44px] rounded-xl text-xs font-bold transition text-left cursor-pointer border',
                      isSelected
                        ? 'border-[#00D2A0] bg-[#00D2A0]/15 text-white ring-1 ring-[#00D2A0]/40'
                        : 'border-[#1E293B] bg-[#090D16] text-slate-400 hover:text-slate-200 hover:bg-[#1E293B]'
                    )}
                  >
                    <span className="truncate block">{op}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tipo de Produto / Carga */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1.5">
              Produto / Carga
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['Café', 'Sacaria', 'Outros'] as const).map(tipo => {
                const isSelected = formTipoProdutoCarga === tipo;
                return (
                  <button
                    key={tipo}
                    type="button"
                    onClick={() => {
                      setFormTipoProdutoCarga(tipo);
                      if (tipo !== 'Outros') setFormDescricaoCarga('');
                    }}
                    className={cn(
                      'p-2.5 min-h-[44px] rounded-xl text-xs font-bold transition text-center cursor-pointer border',
                      isSelected
                        ? 'border-[#00D2A0] bg-[#00D2A0]/15 text-white ring-1 ring-[#00D2A0]/40'
                        : 'border-[#1E293B] bg-[#090D16] text-slate-400 hover:text-slate-200 hover:bg-[#1E293B]'
                    )}
                  >
                    {tipo}
                  </button>
                );
              })}
            </div>

            {formTipoProdutoCarga === 'Outros' && (
              <div className="mt-2.5">
                <input
                  type="text"
                  required
                  placeholder="Especifique a carga (ex: Adubo, Paletes)..."
                  value={formDescricaoCarga}
                  onChange={e => setFormDescricaoCarga(e.target.value)}
                  className="w-full px-3 py-2 min-h-[44px] rounded-xl bg-[#090D16] border border-[#1E293B] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-[#00D2A0]"
                />
              </div>
            )}
          </div>

          {/* Ações do Dialog */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#1E293B]">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 min-h-[44px] rounded-xl border border-[#1E293B] hover:bg-[#1E293B] text-slate-300 text-xs font-bold transition cursor-pointer"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className={cn(
                'inline-flex items-center gap-2 px-6 py-2.5 min-h-[44px] rounded-xl font-black text-xs uppercase tracking-wider transition cursor-pointer',
                'bg-[#00D2A0] hover:bg-[#00B88C] text-[#090D16] shadow-lg shadow-[#00D2A0]/25',
                isSubmitting && 'opacity-60 pointer-events-none'
              )}
            >
              <Check size={16} className="stroke-[3]" />
              <span>{isSubmitting ? 'Cadastrando...' : 'Confirmar e Iniciar Checklist'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
