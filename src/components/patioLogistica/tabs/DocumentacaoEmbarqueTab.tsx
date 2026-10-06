import React, { useState } from 'react';
import {
  FileText,
  Upload,
  ClipboardPaste,
  CheckCircle2,
  Printer,
  Sparkles,
  Download,
  AlertCircle,
  Camera,
  Trash2,
  X,
  FileCheck,
  Send,
  Building,
  Anchor,
  Box,
  Truck
} from 'lucide-react';
import { DocumentacaoEmbarque, FotoEvidencia } from '../types';
import { parseTextoEasy } from '../constants';

interface DocumentacaoEmbarqueTabProps {
  documentos: DocumentacaoEmbarque[];
  onSalvarDocumento: (doc: DocumentacaoEmbarque) => void;
  onExcluirDocumento: (id: string) => void;
}

export const DocumentacaoEmbarqueTab: React.FC<DocumentacaoEmbarqueTabProps> = ({
  documentos,
  onSalvarDocumento,
  onExcluirDocumento
}) => {
  const [painelEasyAberto, setPainelEasyAberto] = useState(false);
  const [textoEasy, setTextoEasy] = useState('');
  const [mensagemImportacao, setMensagemImportacao] = useState('');
  const [modalImpressao, setModalImpressao] = useState<DocumentacaoEmbarque | null>(null);

  // Form State para Documentação de Embarque
  const [movementType, setMovementType] = useState<'Entry / Entrada' | 'Exit / Saída'>('Exit / Saída');
  const [contract, setContract] = useState('');
  const [reference, setReference] = useState('');
  const [booking, setBooking] = useState('');
  const [vessel, setVessel] = useState('');
  const [destination, setDestination] = useState('');
  const [oic, setOic] = useState('');
  const [container, setContainer] = useState('');
  const [temporarySeal, setTemporarySeal] = useState('');
  const [finalSeal, setFinalSeal] = useState('');
  const [truck, setTruck] = useState('');
  const [trailer, setTrailer] = useState('');
  const [quantity, setQuantity] = useState<number | ''>('');
  const [unit, setUnit] = useState('Bags / Sacas');
  const [netWeight, setNetWeight] = useState<number | ''>('');
  const [carrier, setCarrier] = useState('');
  const [driver, setDriver] = useState('');
  const [location, setLocation] = useState('Ourinhos - SP');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [customerEmail, setCustomerEmail] = useState('');
  const [containerChecklist, setContainerChecklist] = useState<Record<string, boolean>>({
    limpo: true,
    sem_odores: true,
    sem_furos: true,
    forracao_kraft: true,
    sacos_dessecantes: false
  });
  const [fotos, setFotos] = useState<FotoEvidencia[]>([]);
  const [fotoUrl, setFotoUrl] = useState('');
  const [fotoDescricao, setFotoDescricao] = useState('');

  // Processar Colagem do Easy
  const handleProcessarEasy = () => {
    if (!textoEasy.trim()) return;

    const extraido = parseTextoEasy(textoEasy);
    let camposPreenchidos = 0;

    if (extraido.movementType) { setMovementType(extraido.movementType); camposPreenchidos++; }
    if (extraido.contract) { setContract(extraido.contract); camposPreenchidos++; }
    if (extraido.reference) { setReference(extraido.reference); camposPreenchidos++; }
    if (extraido.booking) { setBooking(extraido.booking); camposPreenchidos++; }
    if (extraido.vessel) { setVessel(extraido.vessel); camposPreenchidos++; }
    if (extraido.destination) { setDestination(extraido.destination); camposPreenchidos++; }
    if (extraido.oic) { setOic(extraido.oic); camposPreenchidos++; }
    if (extraido.container) { setContainer(extraido.container); camposPreenchidos++; }
    if (extraido.temporarySeal) { setTemporarySeal(extraido.temporarySeal); camposPreenchidos++; }
    if (extraido.finalSeal) { setFinalSeal(extraido.finalSeal); camposPreenchidos++; }
    if (extraido.truck) { setTruck(extraido.truck); camposPreenchidos++; }
    if (extraido.trailer) { setTrailer(extraido.trailer); camposPreenchidos++; }
    if (extraido.quantity) { setQuantity(extraido.quantity); camposPreenchidos++; }
    if (extraido.unit) { setUnit(extraido.unit); camposPreenchidos++; }
    if (extraido.netWeight) { setNetWeight(extraido.netWeight); camposPreenchidos++; }
    if (extraido.carrier) { setCarrier(extraido.carrier); camposPreenchidos++; }
    if (extraido.driver) { setDriver(extraido.driver); camposPreenchidos++; }
    if (extraido.location) { setLocation(extraido.location); camposPreenchidos++; }
    if (extraido.date) { setDate(extraido.date); camposPreenchidos++; }
    if (extraido.customerEmail) { setCustomerEmail(extraido.customerEmail); camposPreenchidos++; }

    setMensagemImportacao(`${camposPreenchidos} campos identificados e preenchidos automaticamente com sucesso!`);
    setTextoEasy('');
    setTimeout(() => setMensagemImportacao(''), 5000);
  };

  const handleAdicionarFoto = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fotoUrl.trim()) return;

    const nova: FotoEvidencia = {
      id: `doc_foto_${Date.now()}`,
      tipo: 'carga',
      url: fotoUrl.trim(),
      descricao: fotoDescricao.trim() || 'Evidência de Carregamento',
      data: new Date().toLocaleDateString('pt-BR')
    };

    setFotos(prev => [...prev, nova]);
    setFotoUrl('');
    setFotoDescricao('');
  };

  const handleSalvar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!container.trim()) return;

    const novoDoc: DocumentacaoEmbarque = {
      id: `doc_${Date.now()}`,
      movementType,
      contract: contract.trim(),
      reference: reference.trim(),
      booking: booking.trim(),
      vessel: vessel.trim(),
      destination: destination.trim(),
      oic: oic.trim(),
      container: container.trim().toUpperCase(),
      temporarySeal: temporarySeal.trim(),
      finalSeal: finalSeal.trim(),
      truck: truck.trim().toUpperCase(),
      trailer: trailer.trim().toUpperCase(),
      quantity: quantity || 0,
      unit,
      netWeight: netWeight || 0,
      carrier: carrier.trim(),
      driver: driver.trim(),
      location: location.trim(),
      date,
      customerEmail: customerEmail.trim(),
      containerChecklist,
      photos: fotos,
      criadoEm: new Date().toISOString()
    };

    onSalvarDocumento(novoDoc);

    // Limpar
    setContract('');
    setReference('');
    setBooking('');
    setVessel('');
    setDestination('');
    setOic('');
    setContainer('');
    setTemporarySeal('');
    setFinalSeal('');
    setTruck('');
    setTrailer('');
    setQuantity('');
    setNetWeight('');
    setCarrier('');
    setDriver('');
    setCustomerEmail('');
    setFotos([]);
    alert('Documentação de embarque salva com sucesso no armazenamento local!');
  };

  return (
    <div className="space-y-6">
      {/* Banner Superior & Ações Rápidas */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-md bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
            CapriFlow Docs · Documentação de Embarque
          </span>
          <h2 className="text-xl font-black text-slate-900 dark:text-white mt-1">
            Gestão Documental de Cargas e Contêineres
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Consulte documentos, preencha dados de embarque e importe diretamente do Easy ou PDFs.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPainelEasyAberto(!painelEasyAberto)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 text-xs font-black hover:bg-indigo-100 transition cursor-pointer"
          >
            <ClipboardPaste size={16} />
            Colar do Easy (Paste from Easy)
          </button>
        </div>
      </div>

      {/* Painel Inteligente: Colar do Easy */}
      {painelEasyAberto && (
        <div className="bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/80 rounded-3xl p-6 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-indigo-900 dark:text-indigo-200 font-black text-sm">
              <Sparkles size={18} className="text-indigo-600 dark:text-indigo-400" />
              Interpretar Texto Copiado do Easy
            </div>
            <button onClick={() => setPainelEasyAberto(false)} className="text-indigo-400 hover:text-indigo-600">
              <X size={18} />
            </button>
          </div>

          <p className="text-xs text-indigo-800/80 dark:text-indigo-300">
            Cole as linhas copiadas do Easy (ex: "Referência: 432693550065", "Booking: 273895306", "Navio: MAERSK JAIPUR"). O sistema identifica os campos e preenche tudo automaticamente!
          </p>

          <textarea
            rows={5}
            value={textoEasy}
            onChange={e => setTextoEasy(e.target.value)}
            placeholder="Cole aqui o texto copiado do Easy..."
            className="w-full px-4 py-3 rounded-2xl border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-900 text-xs font-mono text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />

          <div className="flex items-center justify-between">
            {mensagemImportacao ? (
              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 size={16} />
                {mensagemImportacao}
              </span>
            ) : <span />}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTextoEasy('')}
                className="px-3 py-2 rounded-xl text-xs font-bold text-slate-500 hover:text-slate-700"
              >
                Limpar
              </button>
              <button
                type="button"
                onClick={handleProcessarEasy}
                disabled={!textoEasy.trim()}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-black shadow-xs transition"
              >
                Interpretar e Preencher Formulário
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Formulário Principal de Embarque */}
      <form onSubmit={handleSalvar} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-6">
        <div>
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
            <FileText size={18} className="text-teal-600" />
            01. Shipment Data · Dados do Embarque
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">Campos bilíngues oficiais do modelo Capricornio Coffees</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Movement type <small className="text-slate-400 font-normal">Tipo Movimentação</small> *
            </label>
            <select
              value={movementType}
              onChange={e => setMovementType(e.target.value as any)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
            >
              <option value="Exit / Saída">Exit / Saída (Exportação / MI)</option>
              <option value="Entry / Entrada">Entry / Entrada (Recebimento)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Contract <small className="text-slate-400 font-normal">Contrato</small>
            </label>
            <input
              type="text"
              placeholder="Ex: CTR-2026-089"
              value={contract}
              onChange={e => setContract(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Reference <small className="text-slate-400 font-normal">Referência / Processo</small>
            </label>
            <input
              type="text"
              placeholder="Ex: 432693550065"
              value={reference}
              onChange={e => setReference(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Booking <small className="text-slate-400 font-normal">Reserva Marítima</small>
            </label>
            <input
              type="text"
              placeholder="Ex: 273895306"
              value={booking}
              onChange={e => setBooking(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Vessel <small className="text-slate-400 font-normal">Navio</small>
            </label>
            <input
              type="text"
              placeholder="Ex: MAERSK JAIPUR"
              value={vessel}
              onChange={e => setVessel(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Destination <small className="text-slate-400 font-normal">Destino / Porto</small>
            </label>
            <input
              type="text"
              placeholder="Ex: HAMBURG, GERMANY"
              value={destination}
              onChange={e => setDestination(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              OIC <small className="text-slate-400 font-normal">Certificado OIC</small>
            </label>
            <input
              type="text"
              placeholder="Ex: 02-1249-2026"
              value={oic}
              onChange={e => setOic(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Container <small className="text-slate-400 font-normal">Contêiner</small> *
            </label>
            <input
              type="text"
              required
              placeholder="Ex: CAAU2941057"
              value={container}
              onChange={e => setContainer(e.target.value.toUpperCase())}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono font-black uppercase text-teal-600 dark:text-teal-400"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Temporary seal <small className="text-slate-400 font-normal">Lacre Provisório</small>
            </label>
            <input
              type="text"
              placeholder="Ex: TEMP-9912"
              value={temporarySeal}
              onChange={e => setTemporarySeal(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Final seal <small className="text-slate-400 font-normal">Lacre Definitivo</small>
            </label>
            <input
              type="text"
              placeholder="Ex: MSCS449012"
              value={finalSeal}
              onChange={e => setFinalSeal(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Truck <small className="text-slate-400 font-normal">Cavalo / Placa</small>
            </label>
            <input
              type="text"
              placeholder="Ex: RTY4410"
              value={truck}
              onChange={e => setTruck(e.target.value.toUpperCase())}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono uppercase"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Trailer <small className="text-slate-400 font-normal">Carreta / Placa</small>
            </label>
            <input
              type="text"
              placeholder="Ex: CAR-0988"
              value={trailer}
              onChange={e => setTrailer(e.target.value.toUpperCase())}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono uppercase"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Quantity <small className="text-slate-400 font-normal">Quantidade</small>
            </label>
            <input
              type="number"
              placeholder="320"
              value={quantity}
              onChange={e => setQuantity(e.target.value ? Number(e.target.value) : '')}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Unit <small className="text-slate-400 font-normal">Unidade</small>
            </label>
            <select
              value={unit}
              onChange={e => setUnit(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
            >
              <option value="Bags / Sacas">Bags / Sacas (60kg)</option>
              <option value="Big Bags">Big Bags (1.000kg - 1.200kg)</option>
              <option value="Bulk / Granel">Bulk / Granel (Liner)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Net weight <small className="text-slate-400 font-normal">Peso Líquido (kg)</small>
            </label>
            <input
              type="number"
              placeholder="19200"
              value={netWeight}
              onChange={e => setNetWeight(e.target.value ? Number(e.target.value) : '')}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Carrier <small className="text-slate-400 font-normal">Transportadora</small>
            </label>
            <input
              type="text"
              placeholder="LogTrans Express"
              value={carrier}
              onChange={e => setCarrier(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Driver <small className="text-slate-400 font-normal">Motorista</small>
            </label>
            <input
              type="text"
              placeholder="Nome do motorista"
              value={driver}
              onChange={e => setDriver(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Location <small className="text-slate-400 font-normal">Local</small>
            </label>
            <input
              type="text"
              value={location}
              onChange={e => setLocation(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Date <small className="text-slate-400 font-normal">Data</small>
            </label>
            <input
              type="date"
              value={date}
              onChange={e => setDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Client e-mail <small className="text-slate-400 font-normal">E-mail do Cliente</small>
            </label>
            <input
              type="email"
              placeholder="cliente@importador.com"
              value={customerEmail}
              onChange={e => setCustomerEmail(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
            />
          </div>
        </div>

        {/* 02. Checklist de Contêiner para Estufagem */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Box size={18} className="text-teal-600" />
            02. Container Checklist for Loading · Vistoria do Contêiner
          </h3>
          <p className="text-xs text-slate-400">Inspeção física mandatória antes de iniciar a estufagem</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              { id: 'limpo', label: 'Contêiner limpo e varrido (Clean & Swept)' },
              { id: 'sem_odores', label: 'Sem odores químicos ou mofo (Odorless)' },
              { id: 'sem_furos', label: 'Isento de furos ou infiltrações (Light check OK)' },
              { id: 'forracao_kraft', label: 'Forração papel kraft instalada (Kraft paper)' },
              { id: 'sacos_dessecantes', label: 'Sacos de dessecante distribuídos (Desiccants)' },
              { id: 'portas_travas', label: 'Borrachas e trancas das portas intactas' }
            ].map(item => (
              <label
                key={item.id}
                className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={Boolean(containerChecklist[item.id])}
                  onChange={e => setContainerChecklist(prev => ({ ...prev, [item.id]: e.target.checked }))}
                  className="w-4 h-4 rounded text-teal-600"
                />
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">{item.label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* 03. Registro Fotográfico da Carga */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Camera size={18} className="text-teal-600" />
            03. Photo Record · Registro Fotográfico do Embarque
          </h3>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="url"
              placeholder="URL da foto (https://...)"
              value={fotoUrl}
              onChange={e => setFotoUrl(e.target.value)}
              className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
            />
            <input
              type="text"
              placeholder="Legenda (ex: Contêiner 100% estufado)"
              value={fotoDescricao}
              onChange={e => setFotoDescricao(e.target.value)}
              className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
            />
            <button
              type="button"
              onClick={handleAdicionarFoto}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold shrink-0"
            >
              Anexar Foto
            </button>
          </div>

          {fotos.length > 0 && (
            <div className="flex items-center gap-3 overflow-x-auto pt-2">
              {fotos.map((f, i) => (
                <div key={f.id} className="relative group shrink-0 w-24 h-20 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
                  <img src={f.url} alt={f.descricao} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setFotos(prev => prev.filter((_, idx) => idx !== i))}
                    className="absolute top-1 right-1 p-1 rounded-full bg-rose-600 text-white opacity-0 group-hover:opacity-100 transition"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Botão de Salvar Documentação */}
        <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-black shadow-xs transition"
          >
            <CheckCircle2 size={16} />
            Salvar Documento de Embarque
          </button>
        </div>
      </form>

      {/* Lista de Documentos de Embarque Salvos Localmente */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
        <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
          <FileCheck size={18} className="text-teal-600" />
          Documentações Salvas ({documentos.length})
        </h3>

        {documentos.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">Nenhum documento de embarque registrado localmente.</p>
        ) : (
          <div className="space-y-3">
            {documentos.map(doc => (
              <div
                key={doc.id}
                className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-teal-400 dark:hover:border-teal-600 flex flex-col md:flex-row md:items-center justify-between gap-4 transition"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-black text-sm text-teal-600 dark:text-teal-400">
                      {doc.container || 'SEM CONTÊINER'}
                    </span>
                    <span className="text-[10px] font-bold bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                      {doc.movementType}
                    </span>
                    {doc.booking && (
                      <span className="text-[10px] font-semibold text-slate-500">
                        Booking: {doc.booking}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    {doc.vessel ? `Navio: ${doc.vessel} · ` : ''}
                    {doc.destination ? `Destino: ${doc.destination} · ` : ''}
                    Quantidade: {doc.quantity} {doc.unit} ({doc.netWeight} kg)
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Data: {new Date(`${doc.date}T12:00:00`).toLocaleDateString('pt-BR')} · Motorista: {doc.driver || 'N/I'} · Transportadora: {doc.carrier || 'N/I'}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setModalImpressao(doc)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 transition"
                  >
                    <Printer size={14} />
                    Imprimir / Timbrado
                  </button>

                  <button
                    type="button"
                    onClick={() => onExcluirDocumento(doc.id)}
                    className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                    title="Excluir documento"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal: Relatório Timbrado Oficial de Embarque */}
      {modalImpressao && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-white text-slate-900 rounded-3xl max-w-4xl w-full p-8 shadow-2xl max-h-[90vh] overflow-y-auto">
            {/* Cabeçalho do Timbrado */}
            <div className="flex items-center justify-between pb-6 border-b-2 border-amber-900/30">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-amber-900 text-white flex items-center justify-center font-serif text-2xl font-black">
                  CC
                </div>
                <div>
                  <h2 className="text-xl font-serif font-black text-amber-950 tracking-wider">CAPRICORNIO COFFEES</h2>
                  <p className="text-[11px] uppercase tracking-widest text-amber-800 font-bold">Specialty Coffees of Origin · Brazil</p>
                </div>
              </div>

              <div className="text-right">
                <h3 className="text-sm font-black text-slate-900">CONTAINER LOADING REPORT</h3>
                <p className="text-xs text-slate-500">Relatório de Embarque e Estufagem</p>
                <p className="text-[11px] text-slate-400 mt-1">Data: {new Date(`${modalImpressao.date}T12:00:00`).toLocaleDateString('pt-BR')}</p>
              </div>
            </div>

            {/* Quadro de Dados do Embarque */}
            <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Movement</span>
                <p className="font-bold text-slate-800 mt-0.5">{modalImpressao.movementType}</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Container No.</span>
                <p className="font-mono font-black text-teal-700 text-sm mt-0.5">{modalImpressao.container}</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Booking</span>
                <p className="font-bold text-slate-800 mt-0.5">{modalImpressao.booking || '-'}</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Vessel</span>
                <p className="font-bold text-slate-800 mt-0.5">{modalImpressao.vessel || '-'}</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Destination</span>
                <p className="font-bold text-slate-800 mt-0.5">{modalImpressao.destination || '-'}</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Quantity & Weight</span>
                <p className="font-bold text-slate-800 mt-0.5">{modalImpressao.quantity} {modalImpressao.unit} ({modalImpressao.netWeight} kg)</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Temporary Seal</span>
                <p className="font-mono text-slate-800 mt-0.5">{modalImpressao.temporarySeal || '-'}</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Final Seal</span>
                <p className="font-mono text-slate-800 mt-0.5">{modalImpressao.finalSeal || '-'}</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Driver / Carrier</span>
                <p className="font-bold text-slate-800 mt-0.5">{modalImpressao.driver} · {modalImpressao.carrier}</p>
              </div>
            </div>

            {/* Evidências Fotográficas no Timbrado */}
            {modalImpressao.photos.length > 0 && (
              <div className="mt-6">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 mb-2">Photo Inspection Evidence</h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {modalImpressao.photos.map(p => (
                    <div key={p.id} className="rounded-xl overflow-hidden border border-slate-200">
                      <img src={p.url} alt={p.descricao} className="w-full h-32 object-cover" />
                      <p className="p-2 text-[10px] font-semibold text-slate-600 bg-slate-50 truncate">{p.descricao}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Assinaturas */}
            <div className="mt-8 pt-8 border-t border-slate-200 grid grid-cols-2 gap-8 text-center text-xs">
              <div>
                <div className="h-10 border-b border-slate-400 mx-auto max-w-xs" />
                <p className="mt-2 font-bold text-slate-800">Conferente / Responsável Armazém</p>
                <p className="text-[10px] text-slate-400">Capricornio Coffees</p>
              </div>
              <div>
                <div className="h-10 border-b border-slate-400 mx-auto max-w-xs" />
                <p className="mt-2 font-bold text-slate-800">{modalImpressao.driver || 'Motorista do Veículo'}</p>
                <p className="text-[10px] text-slate-400">Transportadora</p>
              </div>
            </div>

            {/* Ações do Modal */}
            <div className="mt-8 flex justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setModalImpressao(null)}
                className="px-4 py-2 rounded-xl border text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-black shadow-xs flex items-center gap-1.5"
              >
                <Printer size={15} />
                Imprimir Documento
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
