import React, { useState, useEffect } from 'react';
import { Truck, X, Sparkles, ChevronRight } from 'lucide-react';
import { VeiculoPatio, TipoOperacaoPatio, ForracaoStatus, CadastroMotoristaHistorico, isOperacaoContainer } from '../types';

interface CadastrarEntradaModalProps {
  isOpen: boolean;
  onClose: () => void;
  motoristasHistorico: CadastroMotoristaHistorico[];
  onConfirmar: (veiculo: VeiculoPatio, motorista: CadastroMotoristaHistorico) => void;
  placaInicial?: string;
}

export const CadastrarEntradaModal: React.FC<CadastrarEntradaModalProps> = ({
  isOpen,
  onClose,
  motoristasHistorico,
  onConfirmar,
  placaInicial = ''
}) => {
  const [formPlaca, setFormPlaca] = useState('');
  const [formCavalo, setFormCavalo] = useState('');
  const [formCarreta, setFormCarreta] = useState('');
  const [formMotorista, setFormMotorista] = useState('');
  const [formCpf, setFormCpf] = useState('');
  const [formWhatsapp, setFormWhatsapp] = useState('');
  const [formTransportadora, setFormTransportadora] = useState('');
  const [formOrigem, setFormOrigem] = useState('');
  const [formDestino, setFormDestino] = useState('');
  const [formOperacao, setFormOperacao] = useState<TipoOperacaoPatio>('Recebimento Próprio');
  const [formTipoCafe, setFormTipoCafe] = useState('Café Arábica Natural');
  const [formForracao, setFormForracao] = useState<ForracaoStatus>('Sim');
  const [formEmbarcador, setFormEmbarcador] = useState(false);
  const [formDoca, setFormDoca] = useState('Doca 01');
  const [formObservacoes, setFormObservacoes] = useState('');
  const [autoCompleteAtivo, setAutoCompleteAtivo] = useState(false);
  const [passo, setPasso] = useState<1 | 2>(1);

  useEffect(() => {
    if (isOpen) {
      setPasso(1);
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

    if (!formPlaca.trim() || !formMotorista.trim() || !formTransportadora.trim()) {
      alert('Por favor, preencha os campos obrigatórios (Placa, Motorista e Transportadora).');
      return;
    }

    const agora = new Date();
    const horaAtual = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const dataAtual = agora.toISOString().slice(0, 10);
    const isContainer = isOperacaoContainer(formOperacao);

    const novoVeiculo: VeiculoPatio = {
      id: `patio_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      placa: formPlaca.trim().toUpperCase(),
      cavalo: formCavalo.trim() || undefined,
      carreta: formCarreta.trim() || undefined,
      motorista: formMotorista.trim(),
      cpf: formCpf.trim() || undefined,
      whatsapp: formWhatsapp.trim() || undefined,
      transportadora: formTransportadora.trim(),
      origem: formOrigem.trim() || undefined,
      destino: formDestino.trim() || undefined,
      operacao: formOperacao,
      tipoCafe: isContainer ? undefined : (formTipoCafe.trim() || undefined),
      forracao: isContainer ? 'Sim' : formForracao,
      embarcadorExigeValidacao: isContainer ? false : formEmbarcador,
      embarcadorAprovado: isContainer ? undefined : (formEmbarcador ? false : undefined),
      doca: isContainer ? undefined : (formDoca || undefined),
      status: isContainer ? 'Armazém' : 'Portaria',
      bloqueado: isContainer ? false : (formForracao === 'Pendente' || formEmbarcador),
      motivoBloqueio: isContainer
        ? undefined
        : formForracao === 'Pendente'
        ? 'Forração pendente de verificação'
        : formEmbarcador
        ? 'Aguardando validação do Embarcador'
        : undefined,
      dataEntrada: dataAtual,
      horaEntrada: horaAtual,
      fotos: [],
      checklistsConcluidos: isContainer ? { portaria: true } : {},
      observacoes: formObservacoes.trim() || undefined,
      criadoEm: agora.toISOString(),
      auditoriaHistorico: isContainer
        ? [
            {
              etapa: 'Armazém',
              responsavel: formMotorista.trim() || 'Portaria',
              dataHora: `${dataAtual} ${horaAtual}`,
              transicao: 'Entrada registrada pela Portaria sem exigência de fotos. Processo direcionado automaticamente para o Armazém.',
              observacao: formObservacoes.trim() || undefined
            }
          ]
        : undefined
    };

    const motoristaInfo: CadastroMotoristaHistorico = {
      placa: formPlaca.trim().toUpperCase(),
      motorista: formMotorista.trim(),
      cpf: formCpf.trim() || undefined,
      whatsapp: formWhatsapp.trim() || undefined,
      transportadora: formTransportadora.trim() || undefined,
      cavalo: formCavalo.trim() || undefined,
      carreta: formCarreta.trim() || undefined,
      ultimaVisita: dataAtual
    };

    onConfirmar(novoVeiculo, motoristaInfo);

    // Limpa formulário e fecha
    setFormPlaca('');
    setFormCavalo('');
    setFormCarreta('');
    setFormMotorista('');
    setFormCpf('');
    setFormWhatsapp('');
    setFormTransportadora('');
    setFormOrigem('');
    setFormDestino('');
    setFormObservacoes('');
    setAutoCompleteAtivo(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-2xl w-full shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-500/10 text-teal-600 flex items-center justify-center">
              <Truck size={22} />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white">Cadastrar Entrada no Pátio</h3>
              <p className="text-xs text-slate-500">
                {passo === 1 ? 'Passo 1 de 2: Selecione o Tipo de Operação' : 'Passo 2 de 2: Dados do Veículo e Motorista'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-1 rounded-lg"
          >
            <X size={20} />
          </button>
        </div>

        {/* Passo 1: Seleção do Tipo de Operação */}
        {passo === 1 ? (
          <div className="mt-5 space-y-4">
            <div className="text-center py-2">
              <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-md bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                Etapa 1 de 2 · Identificação da Operação
              </span>
              <h4 className="text-base font-black text-slate-900 dark:text-white mt-2">
                Qual é o Tipo de Operação deste Veículo?
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Selecione para carregar o cadastro com o tipo de operação já definido e configurado.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
              {/* Opção 1: Recebimento Próprio */}
              <button
                type="button"
                onClick={() => {
                  setFormOperacao('Recebimento Próprio');
                  setPasso(2);
                }}
                className="p-5 rounded-2xl border-2 border-emerald-500/40 hover:border-emerald-500 bg-emerald-50/20 dark:bg-emerald-950/20 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/40 text-left transition-all cursor-pointer group shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Truck size={22} />
                  </div>
                  <h5 className="text-base font-black text-slate-900 dark:text-white mt-3 flex items-center gap-2">
                    Recebimento Próprio
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200">
                      Fazendas
                    </span>
                  </h5>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Café originário das fazendas do Grupo Capricornio. Direcionamento para pesagem e classificação.
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-emerald-200/40 dark:border-emerald-800/40 flex items-center justify-between text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  <span>Selecionar Recebimento Próprio</span>
                  <ChevronRight size={16} />
                </div>
              </button>

              {/* Opção 2: Recebimento Terceiros */}
              <button
                type="button"
                onClick={() => {
                  setFormOperacao('Recebimento Terceiros');
                  setPasso(2);
                }}
                className="p-5 rounded-2xl border-2 border-teal-500/40 hover:border-teal-500 bg-teal-50/20 dark:bg-teal-950/20 hover:bg-teal-50/40 dark:hover:bg-teal-950/40 text-left transition-all cursor-pointer group shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Truck size={22} />
                  </div>
                  <h5 className="text-base font-black text-slate-900 dark:text-white mt-3 flex items-center gap-2">
                    Recebimento Terceiros
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-100 dark:bg-teal-900 text-teal-800 dark:text-teal-200">
                      Parceiros
                    </span>
                  </h5>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Cooperativas, parceiros comerciais e produtores externos. Direcionamento para descarga no armazém.
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-teal-200/40 dark:border-teal-800/40 flex items-center justify-between text-xs font-bold text-teal-600 dark:text-teal-400">
                  <span>Selecionar Recebimento Terceiros</span>
                  <ChevronRight size={16} />
                </div>
              </button>
            </div>

            {/* Opções de Expedição */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-2">
                Ou selecione uma Operação de Expedição:
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setFormOperacao('Expedição Mercado Interno');
                    setPasso(2);
                  }}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600 text-left text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between transition cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
                >
                  <span>Expedição Mercado Interno</span>
                  <ChevronRight size={14} className="text-slate-400" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFormOperacao('Expedição Contêiner');
                    setPasso(2);
                  }}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600 text-left text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between transition cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
                >
                  <span>Expedição Contêiner (Porto/Santos)</span>
                  <ChevronRight size={14} className="text-slate-400" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Passo 2: Formulário com Operação já Salva */
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {/* Banner de Operação Pré-selecionada */}
            <div className="flex items-center justify-between p-3.5 rounded-2xl bg-teal-50/70 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 shadow-2xs">
              <div className="flex items-center gap-2.5">
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-teal-600 text-white">
                  Tipo de Operação
                </span>
                <span className="text-sm font-black text-teal-950 dark:text-teal-200">
                  {formOperacao}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPasso(1)}
                className="text-xs font-bold text-teal-700 dark:text-teal-300 hover:underline cursor-pointer"
              >
                Alterar Operação
              </button>
            </div>

            {/* Placa com Alerta de Auto-Complete */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                Placa do Veículo *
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

          {/* Grid: Dados do Motorista e Veículo */}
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

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Cavalo Mecânico
              </label>
              <input
                type="text"
                placeholder="Placa cavalo / modelo"
                value={formCavalo}
                onChange={e => setFormCavalo(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Carreta / Reboque
              </label>
              <input
                type="text"
                placeholder="Placa carreta / tipo"
                value={formCarreta}
                onChange={e => setFormCarreta(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono"
              />
            </div>
          </div>

          {/* Grid: Tipo de Operação e Carga (Campos condicionais para Expedição Contêiner) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Tipo de Operação *
              </label>
              <select
                value={formOperacao}
                onChange={e => setFormOperacao(e.target.value as TipoOperacaoPatio)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold cursor-pointer"
              >
                <option value="Recebimento Próprio">Recebimento Próprio</option>
                <option value="Recebimento Terceiros">Recebimento Terceiros</option>
                <option value="Expedição Mercado Interno">Expedição Mercado Interno</option>
                <option value="Expedição Contêiner">Expedição Contêiner / Container (Porto/Santos)</option>
              </select>
            </div>

            {!isOperacaoContainer(formOperacao) && (
              <>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Tipo de Café e Carga
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Café Arábica Natural, Bags..."
                    value={formTipoCafe}
                    onChange={e => setFormTipoCafe(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Forração de Proteção *
                  </label>
                  <select
                    value={formForracao}
                    onChange={e => setFormForracao(e.target.value as ForracaoStatus)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold cursor-pointer"
                  >
                    <option value="Sim">Sim (Adequada)</option>
                    <option value="Não">Não possui</option>
                    <option value="Pendente">Pendente de verificação (Bloqueia)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Doca Designada
                  </label>
                  <select
                    value={formDoca}
                    onChange={e => setFormDoca(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold cursor-pointer"
                  >
                    <option value="Doca 01">Doca 01 (Estufagem de Contêiner)</option>
                    <option value="Doca 02">Doca 02 (Descarga Grãos / Bags)</option>
                    <option value="Doca 03">Doca 03 (Expedição Mercado Interno)</option>
                    <option value="Pátio Externo">Pátio Externo (Aguardando chamada)</option>
                  </select>
                </div>
              </>
            )}
          </div>

          {/* Checkbox de Embarcador (Oculto para Expedição Contêiner) */}
          {!isOperacaoContainer(formOperacao) && (
            <div className="pt-2">
              <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formEmbarcador}
                  onChange={e => setFormEmbarcador(e.target.checked)}
                  className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500 cursor-pointer"
                />
                <div>
                  <span className="text-xs font-black text-slate-800 dark:text-slate-200 block">
                    Operação com Exigência de Embarcador
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Requer aprovação prévia das fotos do caminhão e amostra de café antes da liberação final.
                  </span>
                </div>
              </label>
            </div>
          )}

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
              onClick={() => setPasso(1)}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition"
            >
              Voltar
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-black shadow-xs cursor-pointer transition flex items-center gap-2"
            >
              {isOperacaoContainer(formOperacao)
                ? 'Confirmar Entrada e Encaminhar ao Armazém ➔'
                : 'Confirmar Entrada e Abrir Checklist ➔'}
            </button>
          </div>
        </form>
        )}
      </div>
    </div>
  );
};
