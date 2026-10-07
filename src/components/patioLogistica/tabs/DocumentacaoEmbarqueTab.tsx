import React, { useState, useRef } from 'react';
import {
  FileText,
  Upload,
  ClipboardPaste,
  CheckCircle2,
  Printer,
  Sparkles,
  Camera,
  Trash2,
  X,
  FileCheck,
  Building,
  Anchor,
  Box,
  Truck,
  Video,
  FileUp,
  Image as ImageIcon,
  Check,
  AlertCircle,
  Eye,
  Layers,
  ArrowRight
} from 'lucide-react';
import { DocumentacaoEmbarque, FotoEvidencia } from '../types';
import { parseTextoEasy } from '../constants';
import {
  extractTextFromPdf,
  parsePdfRecord,
  groupPdfRecords,
  PdfExtractedRecord,
  PdfGroupSummary
} from '../pdfParserService';

interface DocumentacaoEmbarqueTabProps {
  documentos: DocumentacaoEmbarque[];
  onSalvarDocumento: (doc: DocumentacaoEmbarque) => void;
  onExcluirDocumento: (id: string) => void;
}

// Lista oficial das 10 perguntas da Vistoria de Contêiner CapriFlow
interface PerguntaChecklistContainer {
  id: string;
  grupo: 'Limpeza' | 'Estrutura' | 'Considerações finais';
  grupoEn: string;
  textoPt: string;
  textoEn: string;
}

const PERGUNTAS_CONTAINER_OFICIAIS: PerguntaChecklistContainer[] = [
  // Grupo: Limpeza
  {
    id: 'check_clean_residues',
    grupo: 'Limpeza',
    grupoEn: 'Cleaning',
    textoPt: 'Existem resíduos sólidos ou líquidos dentro do container?',
    textoEn: 'Are there any solid or liquid residues inside the container?'
  },
  {
    id: 'check_clean_odor',
    grupo: 'Limpeza',
    grupoEn: 'Cleaning',
    textoPt: 'Existe cheiro no interior do container (tinta fresca e outros)?',
    textoEn: 'Is there a smell inside the container (fresh paint and others)?'
  },
  {
    id: 'check_clean_oil',
    grupo: 'Limpeza',
    grupoEn: 'Cleaning',
    textoPt: 'Existem manchas de óleo no interior do container?',
    textoEn: 'Are there any oil stains inside the container?'
  },

  // Grupo: Estrutura
  {
    id: 'check_structure_holes',
    grupo: 'Estrutura',
    grupoEn: 'Structure',
    textoPt: 'Com a porta do container fechada, existem furos?',
    textoEn: 'With the container door closed, are there any holes?'
  },
  {
    id: 'check_structure_seals',
    grupo: 'Estrutura',
    grupoEn: 'Structure',
    textoPt: 'As borrachas estão em bom estado de conservação, garantindo que não haja entrada de água?',
    textoEn: 'Are the rubbers in good condition, ensuring that water does not enter?'
  },
  {
    id: 'check_structure_rings',
    grupo: 'Estrutura',
    grupoEn: 'Structure',
    textoPt: 'As argolas para prender o liner, estão bem soldadas e não oferecem riscos de se soltarem?',
    textoEn: 'Are the rings to hold the liner well welded and do not pose a risk of coming loose?'
  },
  {
    id: 'check_structure_vents',
    grupo: 'Estrutura',
    grupoEn: 'Structure',
    textoPt: 'Os suspiros do container estão livres de fita ou papel?',
    textoEn: 'Are the container sighs free of tape or paper?'
  },

  // Grupo: Considerações Finais
  {
    id: 'check_final_approved',
    grupo: 'Considerações finais',
    grupoEn: 'Final considerations',
    textoPt: 'Após a inspeção, o container acima especificado, está apto para o carregamento?',
    textoEn: 'After inspection, is the above specified container suitable for loading?'
  },
  {
    id: 'check_final_lining',
    grupo: 'Considerações finais',
    grupoEn: 'Final considerations',
    textoPt: 'Container com Kit Forração?',
    textoEn: 'Container with Lining Kit?'
  },
  {
    id: 'check_corrugated_lining',
    grupo: 'Considerações finais',
    grupoEn: 'Final considerations',
    textoPt: 'Kit Forração corrugado?',
    textoEn: 'Corrugated Paper Lining?'
  }
];

export const DocumentacaoEmbarqueTab: React.FC<DocumentacaoEmbarqueTabProps> = ({
  documentos,
  onSalvarDocumento,
  onExcluirDocumento
}) => {
  // Painéis auxiliares
  const [painelEasyAberto, setPainelEasyAberto] = useState(false);
  const [painelPdfAberto, setPainelPdfAberto] = useState(false);
  const [textoEasy, setTextoEasy] = useState('');
  const [mensagemImportacao, setMensagemImportacao] = useState('');
  const [modalImpressao, setModalImpressao] = useState<DocumentacaoEmbarque | null>(null);

  // Estados de importação de PDF
  const [pdfCarregando, setPdfCarregando] = useState(false);
  const [pdfProgressoTexto, setPdfProgressoTexto] = useState('');
  const [pdfRegistrosExtraidos, setPdfRegistrosExtraidos] = useState<PdfExtractedRecord[]>([]);
  const [pdfGruposResumo, setPdfGruposResumo] = useState<PdfGroupSummary[]>([]);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);

  // 01. Shipment data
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

  // 02. Photo record
  const [fotos, setFotos] = useState<FotoEvidencia[]>([]);
  const [cameraAberta, setCameraAberta] = useState(false);
  const [cameraErro, setCameraErro] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const galeriaInputRef = useRef<HTMLInputElement | null>(null);
  const cameraNativaInputRef = useRef<HTMLInputElement | null>(null);

  // 03. Container checklist for loading
  const [respostasContainer, setRespostasContainer] = useState<Record<string, 'SIM' | 'NÃO'>>({
    check_clean_residues: 'NÃO',
    check_clean_odor: 'NÃO',
    check_clean_oil: 'NÃO',
    check_structure_holes: 'NÃO',
    check_structure_seals: 'SIM',
    check_structure_rings: 'SIM',
    check_structure_vents: 'SIM',
    check_final_approved: 'SIM',
    check_final_lining: 'SIM',
    check_corrugated_lining: 'SIM'
  });
  const [comments, setComments] = useState('');
  const [checkerName, setCheckerName] = useState('Pedro Fonseca');
  const [driverSignName, setDriverSignName] = useState('Conforme motorista do embarque');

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
    setPainelEasyAberto(false);
    setTimeout(() => setMensagemImportacao(''), 5000);
  };

  // Ler e processar arquivos PDF
  const handleSelecionarPdfs = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setPdfCarregando(true);
    setPdfProgressoTexto(`Iniciando leitura de ${files.length} arquivo(s) PDF...`);

    const novosRegistros: PdfExtractedRecord[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      setPdfProgressoTexto(`Lendo e interpretando ${i + 1} de ${files.length}: ${file.name}...`);
      try {
        const text = await extractTextFromPdf(file);
        const record = parsePdfRecord(file.name, text);
        record.fileSize = file.size;
        novosRegistros.push(record);
      } catch (err) {
        console.error(`Erro ao ler PDF ${file.name}:`, err);
      }
    }

    const todos = [...pdfRegistrosExtraidos, ...novosRegistros];
    setPdfRegistrosExtraidos(todos);

    const grupos = groupPdfRecords(todos);
    setPdfGruposResumo(grupos);

    setPdfCarregando(false);
    setPdfProgressoTexto(`${novosRegistros.length} PDF(s) interpretado(s) com sucesso!`);

    // Se houver 1 grupo identificado, já pré-carrega automaticamente
    if (grupos.length === 1) {
      aplicarGrupoPdfNoFormulario(grupos[0]);
    }
  };

  // Aplicar campos extraídos do grupo de PDFs no formulário
  const aplicarGrupoPdfNoFormulario = (grupo: PdfGroupSummary) => {
    const f = grupo.fields;
    if (f.movementType) setMovementType(f.movementType);
    if (f.contract) setContract(f.contract);
    if (f.reference) setReference(f.reference);
    if (f.booking) setBooking(f.booking);
    if (f.vessel) setVessel(f.vessel);
    if (f.destination) setDestination(f.destination);
    if (f.oic) setOic(f.oic);
    if (f.container) setContainer(f.container);
    if (f.temporarySeal) setTemporarySeal(f.temporarySeal);
    if (f.finalSeal) setFinalSeal(f.finalSeal);
    if (f.truck) setTruck(f.truck);
    if (f.trailer) setTrailer(f.trailer);
    if (grupo.totalQuantity) setQuantity(grupo.totalQuantity);
    if (f.unit) setUnit(f.unit);
    if (grupo.totalNetWeight) setNetWeight(grupo.totalNetWeight);
    if (f.carrier) setCarrier(f.carrier);
    if (f.driver) setDriver(f.driver);
    if (f.date) setDate(f.date);
    if (f.location) setLocation(f.location);

    setMensagemImportacao(
      `Dados do ${grupo.title} aplicados! (${grupo.files.length} PDFs · Qtd: ${grupo.totalQuantity} · Peso: ${grupo.totalNetWeight} kg)`
    );
    setPainelPdfAberto(false);
    setTimeout(() => setMensagemImportacao(''), 6000);
  };

  // Câmera ao vivo
  const abrirCamera = async () => {
    setCameraErro('');
    setCameraAberta(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Câmera indisponível no navegador. Use a câmera do celular ou arquivo da galeria.');
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } },
        audio: false
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch (err: any) {
      setCameraErro(
        err.name === 'NotAllowedError'
          ? 'Acesso à câmera não permitido. Use a câmera do aparelho ou escolha da galeria.'
          : err.message || 'Câmera indisponível neste navegador.'
      );
    }
  };

  const fecharCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraAberta(false);
    setCameraErro('');
  };

  const capturarFotoCamera = () => {
    if (!videoRef.current) return;
    const v = videoRef.current;
    if (!v.videoWidth || !v.videoHeight) return;

    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);

    const nova: FotoEvidencia = {
      id: `doc_foto_${Date.now()}`,
      tipo: 'carga',
      url: dataUrl,
      descricao: `Foto do Carregamento · ${new Date().toLocaleTimeString('pt-BR')}`,
      data: new Date().toLocaleDateString('pt-BR')
    };

    setFotos(prev => [...prev, nova]);
    fecharCamera();
  };

  // Adicionar arquivos de imagem da galeria
  const handleSelecionarGaleria = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    Array.from(files).forEach((file, index) => {
      const reader = new FileReader();
      reader.onload = ev => {
        const nova: FotoEvidencia = {
          id: `doc_foto_${Date.now()}_${index}`,
          tipo: 'carga',
          url: (ev.target?.result as string) || '',
          descricao: `Evidência · ${file.name}`,
          data: new Date().toLocaleDateString('pt-BR')
        };
        setFotos(prev => [...prev, nova]);
      };
      reader.readAsDataURL(file);
    });

    e.target.value = '';
  };

  // Tratar resposta do Checklist de Contêiner (SIM / NÃO)
  const handleToggleRespostaContainer = (id: string, valor: 'SIM' | 'NÃO') => {
    setRespostasContainer(prev => ({
      ...prev,
      [id]: valor
    }));
  };

  // Salvar Documentação de Embarque
  const handleSalvar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!container.trim()) {
      alert('Informe o número do contêiner.');
      return;
    }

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
      containerChecklist: respostasContainer,
      comments: comments.trim() || undefined,
      checkerName: checkerName.trim() || undefined,
      driverSignName: driverSignName.trim() || undefined,
      photos: fotos,
      criadoEm: new Date().toISOString()
    };

    onSalvarDocumento(novoDoc);

    // Limpar formulário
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
    setComments('');
    setFotos([]);
    setMensagemImportacao('Documentação de embarque salva com sucesso no armazenamento local!');
    setTimeout(() => setMensagemImportacao(''), 5000);
  };

  return (
    <div className="space-y-6">
      {/* Hidden inputs para arquivos */}
      <input
        ref={galeriaInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleSelecionarGaleria}
        className="hidden"
      />
      <input
        ref={cameraNativaInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleSelecionarGaleria}
        className="hidden"
      />
      <input
        ref={pdfInputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        onChange={handleSelecionarPdfs}
        className="hidden"
      />

      {/* Banner Superior & Ações Rápidas */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-md bg-pink-100 text-pink-800 dark:bg-pink-950 dark:text-pink-300">
            CapriFlow Docs · Documentação de Embarque
          </span>
          <h2 className="text-xl font-black text-slate-900 dark:text-white mt-1">
            Gestão Documental de Cargas e Contêineres
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Consulte documentos, preencha dados de embarque e importe diretamente do Easy ou PDFs com leitura automática.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setPainelPdfAberto(!painelPdfAberto);
              setPainelEasyAberto(false);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-pink-50 dark:bg-pink-950/60 border border-pink-200 dark:border-pink-800 text-pink-700 dark:text-pink-300 text-xs font-black hover:bg-pink-100 transition cursor-pointer"
          >
            <FileUp size={16} />
            Import PDFs <small className="font-normal opacity-80">(Importar PDFs)</small>
          </button>

          <button
            type="button"
            onClick={() => {
              setPainelEasyAberto(!painelEasyAberto);
              setPainelPdfAberto(false);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 text-xs font-black hover:bg-indigo-100 transition cursor-pointer"
          >
            <ClipboardPaste size={16} />
            Paste from Easy <small className="font-normal opacity-80">(Colar do Easy)</small>
          </button>
        </div>
      </div>

      {/* PAINEL INTELIGENTE 1: Importar e Ler PDFs Automaticamente */}
      {painelPdfAberto && (
        <div className="bg-slate-900 border border-slate-700 text-white rounded-3xl p-6 space-y-4 shadow-xl">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div>
              <strong className="text-sm font-bold text-white flex items-center gap-2">
                <FileUp size={18} className="text-pink-400" />
                Importar e agrupar PDFs por contrato / Read & Group PDFs
              </strong>
              <p className="text-xs text-slate-300 mt-1">
                Envie múltiplos PDFs referentes ao mesmo contrato (NFs, romaneios, laudos). O sistema identifica o contrato, soma quantidade e peso líquido e preenche os campos automaticamente.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPainelPdfAberto(false)}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            >
              <X size={18} />
            </button>
          </div>

          {/* Dropzone de PDFs */}
          <div
            onClick={() => pdfInputRef.current?.click()}
            className="border-2 border-dashed border-slate-700 hover:border-pink-500 rounded-2xl p-6 text-center cursor-pointer transition bg-slate-950/60 hover:bg-slate-950 flex flex-col items-center justify-center space-y-2"
          >
            <span className="text-3xl">📄</span>
            <span className="text-sm font-bold text-slate-200">
              Arraste múltiplos PDFs aqui ou <u className="text-pink-400">clique para selecionar</u>
            </span>
            <span className="text-xs text-slate-400">
              Suporta múltiplos arquivos · Agrupamento e soma automáticos (Danfe, Romaneios, Contratos)
            </span>
          </div>

          {/* Progresso e Status da Leitura */}
          {pdfProgressoTexto && (
            <div className="text-xs font-mono py-2 px-3 rounded-xl bg-slate-800 text-pink-300 flex items-center gap-2">
              {pdfCarregando && <div className="w-2.5 h-2.5 rounded-full bg-pink-400 animate-ping" />}
              <span>{pdfProgressoTexto}</span>
            </div>
          )}

          {/* Grupos Identificados para Aplicação Rápida */}
          {pdfGruposResumo.length > 0 && (
            <div className="space-y-2 pt-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Grupos Identificados ({pdfGruposResumo.length})
              </span>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {pdfGruposResumo.map(grupo => (
                  <div
                    key={grupo.id}
                    className="p-4 rounded-xl border border-slate-700 bg-slate-800/80 flex flex-col justify-between space-y-3"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <strong className="text-sm font-bold text-pink-300">{grupo.title}</strong>
                        <span className="text-[10px] bg-slate-700 px-2 py-0.5 rounded-md font-mono text-slate-300">
                          {grupo.files.length} arquivo(s)
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 mt-2 text-xs text-slate-300">
                        <div>
                          Quantidade Total: <strong className="text-white">{grupo.totalQuantity} sacas</strong>
                        </div>
                        <div>
                          Peso Líquido Total: <strong className="text-white">{grupo.totalNetWeight} kg</strong>
                        </div>
                        {grupo.container && (
                          <div className="col-span-2">
                            Contêiner: <strong className="text-teal-400">{grupo.container}</strong>
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => aplicarGrupoPdfNoFormulario(grupo)}
                      className="w-full py-2 px-3 rounded-lg bg-pink-600 hover:bg-pink-500 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer"
                    >
                      <Check size={14} />
                      Aplicar no Formulário / Apply to Form
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* PAINEL INTELIGENTE 2: Colar do Easy */}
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

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setTextoEasy('')}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-500 hover:bg-white dark:hover:bg-slate-800 transition"
            >
              Limpar
            </button>
            <button
              type="button"
              onClick={handleProcessarEasy}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black shadow-xs transition"
            >
              Interpretar e Preencher
            </button>
          </div>
        </div>
      )}

      {/* Mensagem de confirmação de importação */}
      {mensagemImportacao && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 size={18} className="shrink-0 text-emerald-600" />
          <span>{mensagemImportacao}</span>
        </div>
      )}

      {/* FORMULÁRIO PRINCIPAL DE DOCUMENTAÇÃO */}
      <form onSubmit={handleSalvar} className="space-y-6">
        {/* SEÇÃO 01: SHIPMENT DATA / DADOS DO EMBARQUE */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <span className="w-8 h-8 rounded-xl bg-pink-100 dark:bg-pink-950 text-pink-700 dark:text-pink-300 text-sm font-black flex items-center justify-center">
                01
              </span>
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Shipment data <small className="text-slate-400 font-normal">/ Dados do embarque</small>
                </h3>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPainelPdfAberto(true)}
                className="px-3 py-1.5 rounded-xl border border-pink-200 dark:border-pink-900 bg-pink-50 dark:bg-pink-950/50 text-pink-700 dark:text-pink-300 text-xs font-bold hover:bg-pink-100 transition"
              >
                Import PDFs <small className="opacity-80">Importar PDFs</small>
              </button>
              <button
                type="button"
                onClick={() => setPainelEasyAberto(true)}
                className="px-3 py-1.5 rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-xs font-bold hover:bg-indigo-100 transition"
              >
                Paste from Easy <small className="opacity-80">Colar do Easy</small>
              </button>
            </div>
          </div>

          {/* Grid com os 20 Campos Oficiais */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Movement type <small className="text-slate-400 font-normal">Tipo de movimentação</small> *
              </label>
              <select
                value={movementType}
                onChange={e => setMovementType(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
              >
                <option value="Exit / Saída">Exit / Saída</option>
                <option value="Entry / Entrada">Entry / Entrada</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Contract <small className="text-slate-400 font-normal">Contrato</small>
              </label>
              <input
                type="text"
                placeholder="Ex: CTR-2026-CAPRI-089"
                value={contract}
                onChange={e => setContract(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Reference <small className="text-slate-400 font-normal">Referência (opcional)</small>
              </label>
              <input
                type="text"
                placeholder="Ex: 432693550065"
                value={reference}
                onChange={e => setReference(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Booking <small className="text-slate-400 font-normal">Reserva</small>
              </label>
              <input
                type="text"
                placeholder="Ex: 273895306"
                value={booking}
                onChange={e => setBooking(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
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
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Destination <small className="text-slate-400 font-normal">Destino</small>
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
                Truck <small className="text-slate-400 font-normal">Cavalo</small>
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
                Trailer <small className="text-slate-400 font-normal">Carreta</small>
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
              <input
                type="text"
                value={unit}
                onChange={e => setUnit(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
              />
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
                placeholder="LogTrans Container Express"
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
                Client e-mail <small className="text-slate-400 font-normal">E-mail do cliente</small>
              </label>
              <input
                type="email"
                placeholder="cliente@empresa.com"
                value={customerEmail}
                onChange={e => setCustomerEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
              />
            </div>
          </div>
        </div>

        {/* SEÇÃO 02: PHOTO RECORD / REGISTRO FOTOGRÁFICO (100% IDÊNTICO AO CAPRIFLOW) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <span className="w-8 h-8 rounded-xl bg-pink-100 dark:bg-pink-950 text-pink-700 dark:text-pink-300 text-sm font-black flex items-center justify-center">
              02
            </span>
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                Photo record <small className="text-slate-400 font-normal">/ Registro fotográfico</small>
              </h3>
            </div>
          </div>

          {/* Nota descritiva */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
            Fotos ajustadas e compactadas automaticamente para manter a qualidade. Elas ficam armazenadas por 20 dias e depois são excluídas.
          </div>

          {/* Zona de Adicionar Fotos */}
          <div className="border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl p-6 bg-slate-50/50 dark:bg-slate-800/20 flex flex-col items-center justify-center space-y-4 text-center">
            <div className="flex items-center gap-3 text-left">
              <span className="text-3xl">📷</span>
              <div>
                <strong className="text-sm font-bold text-slate-900 dark:text-white block">
                  Adicionar fotos ao checklist
                </strong>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tire fotos na hora com a câmera do celular ou selecione da galeria.
                </p>
              </div>
            </div>

            {/* Dois Botões Oficiais Proeminentes */}
            <div className="flex flex-col sm:flex-row items-center gap-3 w-full max-w-md justify-center">
              <button
                type="button"
                onClick={abrirCamera}
                className="w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 text-white text-xs font-black shadow-md shadow-pink-600/20 transition cursor-pointer"
              >
                <Camera size={18} />
                <span>
                  <strong>Tirar Foto</strong>
                  <small className="block text-[10px] font-normal opacity-90">Abrir Câmera</small>
                </span>
              </button>

              <button
                type="button"
                onClick={() => galeriaInputRef.current?.click()}
                className="w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-slate-800 hover:bg-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-black shadow-md transition cursor-pointer"
              >
                <ImageIcon size={18} className="text-teal-400" />
                <span>
                  <strong>Galeria</strong>
                  <small className="block text-[10px] font-normal opacity-80">Selecionar Múltiplas</small>
                </span>
              </button>
            </div>

            <div className="text-[11px] text-slate-400">
              JPG, PNG ou HEIC · Até 200 fotos · Compactação automática
            </div>
          </div>

          {/* Miniaturas de fotos anexadas */}
          {fotos.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 pt-2">
              {fotos.map((f, i) => (
                <div
                  key={f.id}
                  className="relative group rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 aspect-video bg-slate-950 flex flex-col justify-end"
                >
                  <img src={f.url} alt={f.descricao} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setFotos(prev => prev.filter((_, idx) => idx !== i))}
                    className="absolute top-1 right-1 p-1 rounded-full bg-rose-600 text-white opacity-0 group-hover:opacity-100 transition shadow-sm"
                    title="Remover foto"
                  >
                    <Trash2 size={12} />
                  </button>
                  <div className="p-1 bg-black/70 text-[10px] text-slate-200 truncate">
                    {f.descricao}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* SEÇÃO 03: CONTAINER CHECKLIST FOR LOADING (TABELA OFICIAL CAPRIFLOW) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-5">
          <div className="flex items-center gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <span className="w-8 h-8 rounded-xl bg-pink-100 dark:bg-pink-950 text-pink-700 dark:text-pink-300 text-sm font-black flex items-center justify-center">
              03
            </span>
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                Container checklist for loading <small className="text-slate-400 font-normal">/ Checklist de container para carregamento</small>
              </h3>
            </div>
          </div>

          {/* Tabela Oficial de Verificação */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100/80 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800">
                  <th className="py-3 px-4 font-black uppercase text-slate-700 dark:text-slate-300">
                    VERIFICAÇÃO <span className="font-normal text-slate-400">(Verification)</span>
                  </th>
                  <th className="py-3 px-3 font-black text-center uppercase text-slate-700 dark:text-slate-300 w-24">
                    SIM <span className="font-normal text-slate-400">(Yes)</span>
                  </th>
                  <th className="py-3 px-3 font-black text-center uppercase text-slate-700 dark:text-slate-300 w-24">
                    NÃO <span className="font-normal text-slate-400">(No)</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(['Limpeza', 'Estrutura', 'Considerações finais'] as const).map(grupoNome => {
                  const itensDoGrupo = PERGUNTAS_CONTAINER_OFICIAIS.filter(p => p.grupo === grupoNome);
                  const grupoEn = itensDoGrupo[0]?.grupoEn || '';

                  return (
                    <React.Fragment key={grupoNome}>
                      {/* Cabeçalho do Grupo */}
                      <tr className="bg-slate-50 dark:bg-slate-800/40 font-black">
                        <td colSpan={3} className="py-2.5 px-4 text-slate-800 dark:text-slate-200 uppercase tracking-wider text-[11px]">
                          {grupoNome} <span className="font-normal text-slate-400">({grupoEn})</span>
                        </td>
                      </tr>

                      {/* Itens do Grupo */}
                      {itensDoGrupo.map(p => {
                        const resposta = respostasContainer[p.id];
                        const isSim = resposta === 'SIM';
                        const isNao = resposta === 'NÃO';

                        return (
                          <tr key={p.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition">
                            <td className="py-3 px-4">
                              <strong className="block text-slate-900 dark:text-white font-bold">
                                {p.textoPt}
                              </strong>
                              <small className="block text-slate-400 italic mt-0.5">
                                ({p.textoEn})
                              </small>
                            </td>

                            {/* Botão SIM */}
                            <td className="py-3 px-3 text-center align-middle">
                              <button
                                type="button"
                                onClick={() => handleToggleRespostaContainer(p.id, 'SIM')}
                                className={`px-4 py-1.5 rounded-xl font-black text-xs transition cursor-pointer ${
                                  isSim
                                    ? 'bg-slate-800 dark:bg-slate-700 text-white ring-2 ring-pink-500 shadow-xs'
                                    : 'border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                                }`}
                              >
                                SIM
                              </button>
                            </td>

                            {/* Botão NÃO */}
                            <td className="py-3 px-3 text-center align-middle">
                              <button
                                type="button"
                                onClick={() => handleToggleRespostaContainer(p.id, 'NÃO')}
                                className={`px-4 py-1.5 rounded-xl font-black text-xs transition cursor-pointer ${
                                  isNao
                                    ? 'bg-slate-800 dark:bg-slate-700 text-white ring-2 ring-pink-500 shadow-xs'
                                    : 'border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                                }`}
                              >
                                NÃO
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Observações / Comments */}
          <div className="space-y-1">
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
              Observações <small className="text-slate-400 font-normal">/ Comments</small>
            </label>
            <textarea
              rows={3}
              value={comments}
              onChange={e => setComments(e.target.value)}
              placeholder="Observações adicionais da inspeção do container..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
            />
          </div>

          {/* Cards de Assinatura: CONFERENTE & MOTORISTA */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            {/* Card Conferente */}
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-3">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                CONFERENTE
              </span>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  NOME <small className="text-slate-400 font-normal">/ Name</small>
                </label>
                <input
                  type="text"
                  value={checkerName}
                  onChange={e => setCheckerName(e.target.value)}
                  placeholder="Nome do conferente"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                />
              </div>
              <div className="pt-2 border-t border-dashed border-slate-300 dark:border-slate-700 text-[11px] text-slate-400">
                Assinatura: _________________________
              </div>
            </div>

            {/* Card Motorista */}
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-3">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                MOTORISTA <small className="font-normal text-slate-400">(ciência da inspeção e do carregamento)</small>
              </span>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  NOME <small className="text-slate-400 font-normal">/ Name</small>
                </label>
                <input
                  type="text"
                  value={driverSignName}
                  onChange={e => setDriverSignName(e.target.value)}
                  placeholder="Nome do motorista"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                />
              </div>
              <div className="pt-2 border-t border-dashed border-slate-300 dark:border-slate-700 text-[11px] text-slate-400">
                Assinatura: _________________________
              </div>
            </div>
          </div>
        </div>

        {/* BOTÃO DE SALVAR */}
        <div className="flex justify-end gap-3 pt-2">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-8 py-3.5 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-black shadow-md transition cursor-pointer"
          >
            <CheckCircle2 size={16} />
            Salvar Documento de Embarque
          </button>
        </div>
      </form>

      {/* DOCUMENTAÇÕES SALVAS LOCALMENTE */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
        <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
          <FileCheck size={18} className="text-teal-600" />
          Documentações Registradas ({documentos.length})
        </h3>

        {documentos.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">
            Nenhum documento de embarque registrado localmente.
          </p>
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
                      <span className="text-[10px] font-mono text-slate-500">
                        Booking: {doc.booking}
                      </span>
                    )}
                    {doc.contract && (
                      <span className="text-[10px] font-mono text-slate-500">
                        Contrato: {doc.contract}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Navio: <strong>{doc.vessel || 'N/A'}</strong> · Destino: <strong>{doc.destination || 'N/A'}</strong> · Qtd: <strong>{doc.quantity} {doc.unit}</strong> ({doc.netWeight} kg)
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setModalImpressao(doc)}
                    className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold transition cursor-pointer"
                    title="Visualizar documento em papel timbrado"
                  >
                    <Printer size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onExcluirDocumento(doc.id)}
                    className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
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

      {/* MODAL CÂMERA AO VIVO */}
      {cameraAberta && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs">
          <div className="bg-slate-900 text-white rounded-3xl max-w-xl w-full overflow-hidden border border-slate-700 shadow-2xl flex flex-col">
            <div className="flex items-center justify-between p-4 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Video size={18} className="text-pink-400" />
                <h3 className="text-sm font-black">Câmera de Evidências de Embarque</h3>
              </div>
              <button
                type="button"
                onClick={fecharCamera}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X size={18} />
              </button>
            </div>

            <div className="relative bg-black flex items-center justify-center min-h-[300px] max-h-[60vh] overflow-hidden">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-contain"
              />

              {cameraErro && (
                <div className="absolute inset-0 p-6 flex flex-col items-center justify-center text-center bg-slate-900/90 space-y-3">
                  <AlertCircle size={32} className="text-amber-400" />
                  <p className="text-xs text-slate-300 max-w-xs">{cameraErro}</p>
                  <button
                    type="button"
                    onClick={() => cameraNativaInputRef.current?.click()}
                    className="px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-xs font-bold"
                  >
                    Abrir Câmera do Celular
                  </button>
                </div>
              )}
            </div>

            <div className="p-4 bg-slate-950 flex items-center justify-between gap-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => cameraNativaInputRef.current?.click()}
                className="px-3 py-2 rounded-xl border border-slate-700 text-xs font-bold text-slate-300 hover:bg-slate-800"
              >
                Câmera do Aparelho
              </button>

              <button
                type="button"
                onClick={capturarFotoCamera}
                disabled={!!cameraErro}
                className="px-6 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 disabled:opacity-50 text-white text-xs font-black shadow-lg flex items-center gap-2 cursor-pointer"
              >
                <Camera size={16} />
                Capturar Foto
              </button>

              <button
                type="button"
                onClick={fecharCamera}
                className="px-3 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE IMPRESSÃO / PAPEL TIMBRADO */}
      {modalImpressao && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs">
          <div className="bg-white text-slate-900 rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 md:p-8 space-y-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <div>
                <span className="text-[10px] font-black uppercase text-teal-700">Capricornio Coffees</span>
                <h3 className="text-lg font-black text-slate-900">
                  CONTAINER LOADING CHECKLIST / CHECKLIST DE EMBARQUE DE CONTÊINER
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalImpressao(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
              <div>
                <span className="text-slate-400 block font-bold">Contêiner:</span>
                <strong className="text-sm font-mono">{modalImpressao.container}</strong>
              </div>
              <div>
                <span className="text-slate-400 block font-bold">Reserva (Booking):</span>
                <strong>{modalImpressao.booking || '-'}</strong>
              </div>
              <div>
                <span className="text-slate-400 block font-bold">Navio:</span>
                <strong>{modalImpressao.vessel || '-'}</strong>
              </div>
              <div>
                <span className="text-slate-400 block font-bold">Destino:</span>
                <strong>{modalImpressao.destination || '-'}</strong>
              </div>
              <div>
                <span className="text-slate-400 block font-bold">Lacre Definitivo:</span>
                <strong className="font-mono">{modalImpressao.finalSeal || '-'}</strong>
              </div>
              <div>
                <span className="text-slate-400 block font-bold">Veículo / Cavalo:</span>
                <strong className="font-mono">{modalImpressao.truck || '-'}</strong>
              </div>
              <div>
                <span className="text-slate-400 block font-bold">Quantidade:</span>
                <strong>{modalImpressao.quantity} {modalImpressao.unit}</strong>
              </div>
              <div>
                <span className="text-slate-400 block font-bold">Peso Líquido:</span>
                <strong>{modalImpressao.netWeight} kg</strong>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold flex items-center gap-2"
              >
                <Printer size={14} />
                Imprimir Documento
              </button>
              <button
                type="button"
                onClick={() => setModalImpressao(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
