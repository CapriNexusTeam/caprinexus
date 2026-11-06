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
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Mail,
  Download,
  Copy,
  ExternalLink,
  Send,
  Share2,
  FolderOpen,
  FolderArchive,
  BookmarkCheck,
  Save,
  Search,
  Smartphone,
  Loader2,
  ChevronLeft,
  ChevronRight,
  RotateCcw
} from 'lucide-react';
import { ConfirmDeleteModal } from '../../common';
import { useAuth } from '../../../context/AuthContext';
import { useData } from '../../../context/DataContext';
import {
  generateCapricornioChecklistPdf,
  downloadPdfBlob,
  sanitizeFileName,
  visualizarOuImprimirPdf,
  resolverNomeCompletoConferente
} from '../capriPdfGenerator';
import {
  getAllSignatures,
  getUserSignature,
  saveUserSignature,
  prepareOutlookEmail,
  copySignatureToClipboard,
  DEFAULT_OFFICIAL_SIGNATURE,
  UserSignatureRecord,
  getSystemCustomerEmails,
  SystemCustomerEmail
} from '../signatureService';
import { DocumentacaoEmbarque, FotoEvidencia, VeiculoPatio, PdfVinculadoItem } from '../types';
import { ordenarDocumentosCronologicamente, isDocumentoFinalizado } from '../patioLogisticaService';
import { parseTextoEasy } from '../constants';
import {
  extractTextFromPdf,
  parsePdfRecord,
  groupPdfRecords,
  PdfExtractedRecord,
  PdfGroupSummary
} from '../pdfParserService';

export interface DocumentacaoEmbarqueTabProps {
  documentos: DocumentacaoEmbarque[];
  onSalvarDocumento: (doc: DocumentacaoEmbarque) => void | Promise<void>;
  onExcluirDocumento: (id: string, motivo?: string) => void | Promise<void>;
  veiculosPatio?: VeiculoPatio[];
  canDeleteDocumento?: boolean;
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

const DocumentacaoEmbarqueTabComponent: React.FC<DocumentacaoEmbarqueTabProps> = ({
  documentos,
  onSalvarDocumento,
  onExcluirDocumento,
  veiculosPatio = [],
  canDeleteDocumento = true
}) => {
  // Painéis auxiliares
  const [painelEasyAberto, setPainelEasyAberto] = useState(false);
  const [painelPdfAberto, setPainelPdfAberto] = useState(false);
  const [textoEasy, setTextoEasy] = useState('');
  const [mensagemImportacao, setMensagemImportacao] = useState('');
  const [modalImpressao, setModalImpressao] = useState<DocumentacaoEmbarque | null>(null);

  // Estados para Gestão de Salvos (Rascunhos e Finalizados)
  const [modalSalvosAberto, setModalSalvosAberto] = useState(false);
  const [filtroBuscaSalvos, setFiltroBuscaSalvos] = useState('');
  const [abaSalvosAtiva, setAbaSalvosAtiva] = useState<'todos' | 'finalizados' | 'rascunhos'>('todos');
  const [docEmEdicaoId, setDocEmEdicaoId] = useState<string | null>(null);
  const [statusEmEdicao, setStatusEmEdicao] = useState<'rascunho' | 'finalizado'>('rascunho');
  const [processandoFotos, setProcessandoFotos] = useState(false);
  const [salvandoDocumento, setSalvandoDocumento] = useState(false);

  // Identificação do usuário conectado para auditoria e compartilhamento
  const { user } = useAuth();
  const currentUserName = user?.username || user?.email?.split('@')[0] || 'Luis Henrique dos Santos';

  // Detecção de dispositivo móvel
  const isMobileDevice = () => {
    if (typeof window === 'undefined') return false;
    return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || ('ontouchstart' in window && window.innerWidth < 800);
  };

  // Estados de importação de PDF e auditoria permanente
  const [pdfCarregando, setPdfCarregando] = useState(false);
  const [pdfProgressoTexto, setPdfProgressoTexto] = useState('');
  const [pdfRegistrosExtraidos, setPdfRegistrosExtraidos] = useState<PdfExtractedRecord[]>([]);
  const [pdfGruposResumo, setPdfGruposResumo] = useState<PdfGroupSummary[]>([]);
  const [arrastandoPdf, setArrastandoPdf] = useState(false);
  const [modalVisualizadorPdf, setModalVisualizadorPdf] = useState<{ url: string; nome: string; scanned: boolean } | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);

  // Metadados do PDF vinculado ao documento atual e autoria imutável
  const [pdfVinculadoNome, setPdfVinculadoNome] = useState<string | undefined>(undefined);
  const [pdfVinculadoBase64, setPdfVinculadoBase64] = useState<string | undefined>(undefined);
  const [pdfVinculadoUrl, setPdfVinculadoUrl] = useState<string | undefined>(undefined);
  const [pdfsVinculados, setPdfsVinculados] = useState<PdfVinculadoItem[]>([]);
  const pdfSubstitutoInputRef = useRef<HTMLInputElement | null>(null);
  const [pdfIdParaSubstituir, setPdfIdParaSubstituir] = useState<string | null>(null);
  const [pdfVinculadoTamanho, setPdfVinculadoTamanho] = useState<number | undefined>(undefined);
  const [pdfVinculadoData, setPdfVinculadoData] = useState<string | undefined>(undefined);
  const [pdfVinculadoAutor, setPdfVinculadoAutor] = useState<string | undefined>(undefined);
  const [statusLeituraPdf, setStatusLeituraPdf] = useState<'pendente' | 'processando' | 'sucesso' | 'parcial' | 'erro' | 'digitalizado' | undefined>(undefined);
  const [camposNaoReconhecidos, setCamposNaoReconhecidos] = useState<string[]>([]);
  const [criadorOriginalNome, setCriadorOriginalNome] = useState<string | undefined>(undefined);
  const [criadorOriginalId, setCriadorOriginalId] = useState<string | undefined>(undefined);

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
  const [grossWeight, setGrossWeight] = useState<number | ''>('');
  const [packagingWeight, setPackagingWeight] = useState<number | ''>('');
  const [averageWeight, setAverageWeight] = useState<number | ''>('');
  const [biTrem, setBiTrem] = useState('');
  const [driverCpf, setDriverCpf] = useState('');
  const [numeroRomaneio, setNumeroRomaneio] = useState('');
  const [tipoEmbalagem, setTipoEmbalagem] = useState('Polipropileno 60kg');
  const [qtdEmbalagens, setQtdEmbalagens] = useState<number | ''>('');
  const [client, setClient] = useState('');
  const [depositante, setDepositante] = useState('Exportadora Capricornio Coffees S/A');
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

  const { users } = useData();

  // Resolução oficial e automática do nome completo do conferente autenticado
  const nomeConferenteOficial = React.useMemo(() => {
    return resolverNomeCompletoConferente(user, users) || 'Luís Henrique dos Santos';
  }, [user, users]);

  // 03. Container checklist for loading (inicia tudo desmarcado para preenchimento manual)
  const [respostasContainer, setRespostasContainer] = useState<Record<string, 'SIM' | 'NÃO'>>({});
  const [comments, setComments] = useState('');
  const [checkerName, setCheckerName] = useState<string>(() => nomeConferenteOficial);
  const [driverSignName, setDriverSignName] = useState('Conforme motorista do embarque');

  // Atualiza automaticamente o nome do conferente assim que o usuário autenticado for carregado
  React.useEffect(() => {
    if (nomeConferenteOficial && (!checkerName || checkerName === 'Pedro Fonseca')) {
      setCheckerName(nomeConferenteOficial);
    }
  }, [nomeConferenteOficial]);

  // Lista agregada de e-mails do sistema (Departamentos Oficiais, Usuários do Sistema, Clientes e Histórico)
  const listaEmailsSistema = React.useMemo(() => {
    const lista: { label: string; email: string; grupo: string }[] = [];
    const jaAdicionados = new Set<string>();

    const addEmail = (email?: string, label?: string, grupo: string = 'Geral') => {
      const clean = (email || '').trim().toLowerCase();
      if (!clean || !clean.includes('@') || jaAdicionados.has(clean)) return;
      jaAdicionados.add(clean);
      lista.push({ email: clean, label: label || clean, grupo });
    };

    // 1. Departamentos Oficiais Capricornio
    addEmail('traffic@capricorniocoffees.com.br', 'Tráfego e Logística Capricornio', 'Departamentos Oficiais');
    addEmail('export@capricorniocoffees.com.br', 'Exportação Capricornio Coffees', 'Departamentos Oficiais');

    // 2. E-mail da conta do usuário logado
    if (user?.email) {
      addEmail(user.email, `Meu Usuário (${user.username || 'Logado'})`, 'Minha Conta');
    }

    // 3. Usuários cadastrados no sistema (DataContext)
    (users || []).forEach(u => {
      if (u.email) {
        addEmail(u.email, `${u.username || 'Usuário'} (${(u as any).cargo || u.role || 'Sistema'})`, 'Colaboradores do Sistema');
      }
    });

    // 4. Clientes e Parceiros cadastrados
    getSystemCustomerEmails().forEach(c => {
      addEmail(c.email, c.name, 'Clientes / Parceiros');
    });

    // 5. Histórico de embarques
    (documentos || []).forEach(d => {
      if (d.customerEmail) {
        addEmail(d.customerEmail, `Embarque ${d.reference || d.container || 'Doc'}`, 'Histórico de Embarques');
      }
    });

    return lista;
  }, [user, users, documentos]);

  // Estados de PDF & Integração Outlook
  const [modalOutlookDoc, setModalOutlookDoc] = useState<DocumentacaoEmbarque | null>(null);
  const [recipientEmailModal, setRecipientEmailModal] = useState('');
  const [gerandoPdf, setGerandoPdf] = useState(false);
  const [assinaturaCopiada, setAssinaturaCopiada] = useState(false);
  const [toastMensagem, setToastMensagem] = useState('');

  // Gestão Dinâmica de Assinaturas (começa sem assinatura cadastrada até que o usuário suba a sua)
  const [assinaturasMap, setAssinaturasMap] = useState<Record<string, UserSignatureRecord>>(() => getAllSignatures());
  const [selectedSigKey, setSelectedSigKey] = useState<string>(() => {
    const userKey = (user?.email || user?.username || '').toLowerCase();
    const map = getAllSignatures();
    if (userKey && map[userKey]) return userKey;
    const firstKey = Object.keys(map)[0];
    return firstKey || '';
  });

  const assinaturaAtiva = selectedSigKey && assinaturasMap[selectedSigKey]
    ? assinaturasMap[selectedSigKey]
    : (selectedSigKey ? getUserSignature(selectedSigKey) : null);

  const handleUploadAssinaturaModal = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      alert('Selecione uma imagem válida (PNG ou JPEG).');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      if (dataUrl) {
        const userIdentifier = (user?.email || user?.username || `usuario_${Date.now()}`).toLowerCase();
        const nomePessoa = user?.username || user?.email || 'Minha Assinatura';
        const cargoPessoa = (user as any)?.cargo || (user as any)?.specialty || 'Logística e Exportação';
        saveUserSignature(userIdentifier, dataUrl, nomePessoa, cargoPessoa);
        const novoMapa = getAllSignatures();
        setAssinaturasMap(novoMapa);
        setSelectedSigKey(userIdentifier);
        mostrarToast(`✓ Assinatura digital vinculada com sucesso para ${nomePessoa}!`);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const toastTimeoutRef = useRef<any>(null);

  const mostrarToast = (msg: string) => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    setToastMensagem(msg);
    toastTimeoutRef.current = setTimeout(() => {
      setToastMensagem('');
      toastTimeoutRef.current = null;
    }, 3500);
  };

  // Helper para montar um DocumentacaoEmbarque a partir do formulário atual
  const getDocumentoAtualForm = (): DocumentacaoEmbarque => {
    const conferenteEfetivo = (checkerName && checkerName.trim() !== 'Pedro Fonseca')
      ? checkerName.trim()
      : nomeConferenteOficial;
    return {
      id: docEmEdicaoId || `doc_${Date.now()}`,
      status: statusEmEdicao,
      movementType,
      contract,
      reference,
      booking,
      vessel,
      destination,
      oic,
      container,
      temporarySeal,
      finalSeal,
      truck,
      trailer,
      quantity,
      unit,
      netWeight,
      carrier,
      driver,
      location,
      date,
      customerEmail,
      containerChecklist: respostasContainer,
      comments,
      checkerName: conferenteEfetivo,
      driverSignName,
      photos: fotos,
      criadoEm: new Date().toISOString()
    };
  };

  // Exportar PDF oficial Capricornio (com Folha Timbrada e Páginas de Fotos)
  const handleExportarPdfOficial = async (docAlvo?: DocumentacaoEmbarque | string) => {
    const docResolvido = typeof docAlvo === 'string' ? (documentos || []).find(d => d.id === docAlvo) : docAlvo;
    const docBase = docResolvido || getDocumentoAtualForm();
    const conferentePdf = (docBase.checkerName && docBase.checkerName.trim() !== 'Pedro Fonseca')
      ? docBase.checkerName.trim()
      : nomeConferenteOficial;
    const doc = {
      ...docBase,
      checkerName: conferentePdf
    };
    try {
      setGerandoPdf(true);
      const pdfBytes = await generateCapricornioChecklistPdf(doc, doc.photos, conferentePdf);
      const fileName = `Checklist-${sanitizeFileName(doc.reference || doc.container || 'Embarque')}.pdf`;
      downloadPdfBlob(pdfBytes, fileName);
      mostrarToast(`✓ PDF oficial padrão Capricornio baixado: ${fileName}`);
    } catch (err: any) {
      console.error('Erro ao gerar PDF oficial:', err);
      alert(`Falha ao gerar o PDF oficial: ${err?.message || err}`);
    } finally {
      setGerandoPdf(false);
    }
  };

  // Visualizar ou Imprimir PDF oficial timbrado diretamente no navegador
  const handleVisualizarOuImprimirPdfOficial = async (docAlvo?: DocumentacaoEmbarque | string) => {
    const docResolvido = typeof docAlvo === 'string' ? (documentos || []).find(d => d.id === docAlvo) : docAlvo;
    const docBase = docResolvido || getDocumentoAtualForm();
    const conferentePdf = (docBase.checkerName && docBase.checkerName.trim() !== 'Pedro Fonseca')
      ? docBase.checkerName.trim()
      : nomeConferenteOficial;
    const doc = {
      ...docBase,
      checkerName: conferentePdf
    };
    try {
      setGerandoPdf(true);
      const pdfBytes = await generateCapricornioChecklistPdf(doc, doc.photos, conferentePdf);
      visualizarOuImprimirPdf(pdfBytes, `Checklist-${sanitizeFileName(doc.reference || doc.container || 'Embarque')}`);
      mostrarToast('✓ Visualizador do PDF oficial Capricornio aberto com sucesso.');
    } catch (err: any) {
      console.error('Erro ao abrir visualização do PDF oficial:', err);
      alert(`Falha ao abrir PDF oficial: ${err?.message || err}`);
    } finally {
      setGerandoPdf(false);
    }
  };

  // Abrir modal de envio para o Outlook
  const handleAbrirModalOutlook = (docAlvo?: DocumentacaoEmbarque | string) => {
    const docResolvido = typeof docAlvo === 'string' ? (documentos || []).find(d => d.id === docAlvo) : docAlvo;
    const doc = docResolvido || getDocumentoAtualForm();
    setModalOutlookDoc(doc);
    // Puxa do sistema: se o doc já possuir e-mail informado usa ele; caso contrário puxa o e-mail oficial do sistema
    const emailSistema = doc.customerEmail || (listaEmailsSistema[0]?.email || 'traffic@capricorniocoffees.com.br');
    setRecipientEmailModal(emailSistema);
    setAssinaturaCopiada(false);
  };

  // Enviar para Outlook Web (abre deeplink compose, baixa PDF e copia assinatura)
  const handleEnviarOutlookWeb = async () => {
    if (!modalOutlookDoc) return;
    try {
      setGerandoPdf(true);
      const conferentePdf = (modalOutlookDoc.checkerName && modalOutlookDoc.checkerName.trim() !== 'Pedro Fonseca')
        ? modalOutlookDoc.checkerName.trim()
        : nomeConferenteOficial;
      const docComConferente = {
        ...modalOutlookDoc,
        checkerName: conferentePdf
      };
      // 1. Gera e baixa o PDF oficial com o conferente correto
      const pdfBytes = await generateCapricornioChecklistPdf(docComConferente, docComConferente.photos, conferentePdf);
      const fileName = `Checklist-${sanitizeFileName(modalOutlookDoc.reference || modalOutlookDoc.container || 'Embarque')}.pdf`;
      downloadPdfBlob(pdfBytes, fileName);

      // 2. Copia a assinatura de imagem para a área de transferência se houver
      let copiou = false;
      if (assinaturaAtiva?.signatureUrl) {
        copiou = await copySignatureToClipboard(assinaturaAtiva.signatureUrl);
        setAssinaturaCopiada(copiou);
      }

      // 3. Monta e abre o Outlook Web
      const emailInfo = prepareOutlookEmail({
        recipient: recipientEmailModal || modalOutlookDoc.customerEmail || 'traffic@capricorniocoffees.com.br',
        reference: modalOutlookDoc.reference,
        booking: modalOutlookDoc.booking,
        container: modalOutlookDoc.container,
        destination: modalOutlookDoc.destination,
        vessel: modalOutlookDoc.vessel,
        driver: modalOutlookDoc.driver,
        truck: modalOutlookDoc.truck,
        senderName: conferentePdf || user?.username || assinaturaAtiva?.fullName || 'Operador CapriNexus',
        senderEmail: user?.email || assinaturaAtiva?.username || 'traffic@capricorniocoffees.com.br'
      });

      window.open(emailInfo.outlookWebUrl, '_blank');
      mostrarToast(copiou
        ? '✓ Outlook aberto! PDF baixado e assinatura copiada no clipboard (Ctrl+V).'
        : '✓ Outlook aberto com dados da operação e PDF baixado com sucesso.'
      );
    } catch (err: any) {
      console.error('Erro ao enviar Outlook:', err);
      alert(`Falha ao preparar envio: ${err?.message || err}`);
    } finally {
      setGerandoPdf(false);
    }
  };

  // Enviar para Outlook Desktop (via mailto:)
  const handleEnviarOutlookDesktop = async () => {
    if (!modalOutlookDoc) return;
    try {
      setGerandoPdf(true);
      const conferentePdf = (modalOutlookDoc.checkerName && modalOutlookDoc.checkerName.trim() !== 'Pedro Fonseca')
        ? modalOutlookDoc.checkerName.trim()
        : nomeConferenteOficial;
      const docComConferente = {
        ...modalOutlookDoc,
        checkerName: conferentePdf
      };
      const pdfBytes = await generateCapricornioChecklistPdf(docComConferente, docComConferente.photos, conferentePdf);
      const fileName = `Checklist-${sanitizeFileName(modalOutlookDoc.reference || modalOutlookDoc.container || 'Embarque')}.pdf`;
      downloadPdfBlob(pdfBytes, fileName);

      let copiou = false;
      if (assinaturaAtiva?.signatureUrl) {
        copiou = await copySignatureToClipboard(assinaturaAtiva.signatureUrl);
        setAssinaturaCopiada(copiou);
      }

      const emailInfo = prepareOutlookEmail({
        recipient: recipientEmailModal || modalOutlookDoc.customerEmail || 'traffic@capricorniocoffees.com.br',
        reference: modalOutlookDoc.reference,
        booking: modalOutlookDoc.booking,
        container: modalOutlookDoc.container,
        destination: modalOutlookDoc.destination,
        vessel: modalOutlookDoc.vessel,
        driver: modalOutlookDoc.driver,
        truck: modalOutlookDoc.truck,
        senderName: user?.username || assinaturaAtiva?.fullName || 'Operador CapriNexus',
        senderEmail: user?.email || assinaturaAtiva?.username || 'traffic@capricorniocoffees.com.br'
      });

      window.location.href = emailInfo.mailtoUrl;
      mostrarToast(copiou
        ? '✓ Outlook Desktop aberto! PDF baixado e assinatura copiada.'
        : '✓ Outlook Desktop aberto com dados da operação e PDF baixado.'
      );
    } catch (err: any) {
      console.error('Erro ao enviar Outlook Desktop:', err);
      alert(`Falha ao preparar envio: ${err?.message || err}`);
    } finally {
      setGerandoPdf(false);
    }
  };

  // Copiar assinatura isolada para o Clipboard
  const handleCopiarAssinaturaManual = async () => {
    if (!assinaturaAtiva?.signatureUrl) {
      alert('Nenhuma assinatura digital cadastrada para copiar. Suba sua assinatura primeiro.');
      return;
    }
    const copiou = await copySignatureToClipboard(assinaturaAtiva.signatureUrl);
    setAssinaturaCopiada(copiou);
    if (copiou) {
      mostrarToast('✓ Assinatura copiada para a área de transferência! Cole com Ctrl+V.');
    } else {
      alert('Não foi possível copiar a imagem diretamente para a área de transferência.');
    }
  };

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

  // Recalcular e atualizar automaticamente os pesos consolidados a partir da lista de PDFs vinculados
  const recalcularTotaisPdfsVinculados = (lista: PdfVinculadoItem[]) => {
    let totQtd = 0;
    let totNetWeight = 0;
    let totGrossWeight = 0;
    let totPackagingWeight = 0;

    lista.forEach(item => {
      totQtd += item.quantity || 0;
      totNetWeight += item.netWeight || 0;
      totGrossWeight += item.grossWeight || 0;
      totPackagingWeight += item.packagingWeight || 0;
    });

    if (totQtd > 0) setQuantity(totQtd);
    else if (lista.length === 0) setQuantity('');

    if (totNetWeight > 0) setNetWeight(totNetWeight);
    else if (lista.length === 0) setNetWeight('');

    if (totGrossWeight > 0) setGrossWeight(totGrossWeight);
    else if (lista.length === 0) setGrossWeight('');

    if (totPackagingWeight > 0) setPackagingWeight(totPackagingWeight);
    else if (lista.length === 0) setPackagingWeight('');
  };

  // Remover um PDF específico dos PDFs vinculados ao lançamento e recalcular pesos
  const handleRemoverPdfVinculado = (idRemover: string) => {
    const itemRemovido = pdfsVinculados.find(p => p.id === idRemover);
    const atualizados = pdfsVinculados.filter(p => p.id !== idRemover);
    setPdfsVinculados(atualizados);
    recalcularTotaisPdfsVinculados(atualizados);

    // Se a lista ficar com outros itens, atualiza metadados do cabeçalho
    if (atualizados.length > 0) {
      setPdfVinculadoNome(atualizados[0].nome);
      setPdfVinculadoTamanho(atualizados[0].tamanho);
      setPdfVinculadoBase64(atualizados[0].base64);
      setPdfVinculadoUrl(atualizados[0].url || atualizados[0].base64);
    } else {
      setPdfVinculadoNome(undefined);
      setPdfVinculadoTamanho(undefined);
      setPdfVinculadoBase64(undefined);
      setPdfVinculadoUrl(undefined);
    }
    mostrarToast(`🗑️ PDF "${itemRemovido?.nome || 'documento'}" removido. Pesos recalculados automaticamente.`);
  };

  // Iniciar substituição de um PDF específico
  const handleIniciarSubstituicaoPdf = (idPdf: string) => {
    setPdfIdParaSubstituir(idPdf);
    if (pdfSubstitutoInputRef.current) {
      pdfSubstitutoInputRef.current.click();
    }
  };

  // Executar a substituição do PDF e atualizar pesos
  const handleExecutarSubstituicaoPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0 || !pdfIdParaSubstituir) {
      setPdfIdParaSubstituir(null);
      return;
    }
    const file = e.target.files[0];
    e.target.value = '';

    try {
      const previewUrl = URL.createObjectURL(file);
      const base64Data = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
      });
      const text = await extractTextFromPdf(file);
      const record = parsePdfRecord(file.name, text);

      const itemSubstituto: PdfVinculadoItem = {
        id: pdfIdParaSubstituir,
        nome: file.name,
        tamanho: file.size,
        url: previewUrl,
        base64: base64Data,
        dataUpload: new Date().toISOString(),
        scanned: record.scanned,
        quantity: record.quantity,
        netWeight: record.netWeight,
        grossWeight: record.grossWeight,
        packagingWeight: record.packagingWeight,
        status: record.statusLeituraPdf,
        camposNaoReconhecidos: record.camposNaoReconhecidos,
        numeroRomaneio: record.numeroRomaneio,
        lote: record.contract
      };

      const listaAtualizada = pdfsVinculados.map(p => p.id === pdfIdParaSubstituir ? itemSubstituto : p);
      setPdfsVinculados(listaAtualizada);
      recalcularTotaisPdfsVinculados(listaAtualizada);

      // Atualiza campos cadastrais com dados do novo PDF
      if (record.contract) setContract(record.contract);
      if (record.reference) setReference(record.reference);
      if (record.booking) setBooking(record.booking);
      if (record.vessel) setVessel(record.vessel);
      if (record.container) setContainer(record.container);
      if (record.truck) setTruck(record.truck);
      if (record.trailer) setTrailer(record.trailer);
      if (record.biTrem) setBiTrem(record.biTrem);

      mostrarToast(`🔄 PDF substituído por "${file.name}". Pesos e dados recalculados com sucesso!`);
    } catch (err) {
      console.error('Erro ao substituir PDF:', err);
      alert('Ocorreu um erro ao processar o arquivo de substituição.');
    } finally {
      setPdfIdParaSubstituir(null);
    }
  };

  // Soma total acumulada de todos os PDFs carregados no momento
  const somaTotalPdfs = React.useMemo(() => {
    let qtd = 0;
    let peso = 0;
    pdfRegistrosExtraidos.forEach(r => {
      qtd += r.quantity || 0;
      peso += r.netWeight || 0;
    });
    return { qtd, peso };
  }, [pdfRegistrosExtraidos]);

  // Processar lista de arquivos PDF (suporta múltiplos arquivos e adições sequenciais)
  const processarArquivosPdf = async (filesList: FileList | File[]) => {
    if (!filesList || filesList.length === 0) return;

    setPdfCarregando(true);
    setPdfProgressoTexto(`Lendo ${filesList.length} arquivo(s) PDF simultaneamente...`);

    const novosRegistros: PdfExtractedRecord[] = [];

    for (let i = 0; i < filesList.length; i++) {
      const file = filesList[i];
      setPdfProgressoTexto(`Interpretando ${i + 1} de ${filesList.length}: ${file.name}...`);
      try {
        const previewUrl = URL.createObjectURL(file);
        // Gera Data URL Base64 para persistência e visualização permanente
        const base64Data = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
          reader.onerror = () => resolve('');
          reader.readAsDataURL(file);
        });
        const text = await extractTextFromPdf(file);
        const record = parsePdfRecord(file.name, text);
        record.fileSize = file.size;
        record.previewUrl = previewUrl;
        record.pdfBase64 = base64Data;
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
    setPdfProgressoTexto(`✓ ${todos.length} PDF(s) carregado(s) e interpretado(s) com sucesso!`);

    // PREENCHIMENTO AUTOMÁTICO IMEDIATO NO FORMULÁRIO:
    if (novosRegistros.length === 1) {
      const rec = novosRegistros[0];
      if (rec.contract) setContract(rec.contract);
      if (rec.reference) setReference(rec.reference);
      if (rec.booking) setBooking(rec.booking);
      if (rec.vessel) setVessel(rec.vessel);
      if (rec.destination) setDestination(rec.destination);
      if (rec.oic) setOic(rec.oic);
      if (rec.container) setContainer(rec.container);
      if (rec.temporarySeal) setTemporarySeal(rec.temporarySeal);
      if (rec.finalSeal) setFinalSeal(rec.finalSeal);
      if (rec.truck) setTruck(rec.truck);
      if (rec.trailer) setTrailer(rec.trailer);
      if (rec.biTrem) setBiTrem(rec.biTrem);
      if (rec.quantity) setQuantity(rec.quantity);
      if (rec.netWeight) setNetWeight(rec.netWeight);
      if (rec.carrier) setCarrier(rec.carrier);
      if (rec.driver) setDriver(rec.driver);
      if (rec.date) setDate(rec.date);
      if (rec.movementType) setMovementType(rec.movementType);

      setPdfVinculadoNome(rec.name);
      setPdfVinculadoBase64(rec.pdfBase64 || rec.previewUrl || '');
      setPdfVinculadoUrl(rec.previewUrl || rec.pdfBase64 || '');
      setPdfVinculadoTamanho(rec.fileSize);
      setPdfVinculadoData(new Date().toISOString());
      setPdfVinculadoAutor(currentUserName);
      setStatusLeituraPdf(rec.statusLeituraPdf);
      setCamposNaoReconhecidos(rec.camposNaoReconhecidos || []);

      if (rec.statusLeituraPdf === 'sucesso') {
        setMensagemImportacao(`✓ PDF "${rec.name}" lido e preenchido automaticamente! Confira os campos abaixo.`);
        setPainelPdfAberto(false);
      } else if (rec.statusLeituraPdf === 'parcial') {
        const faltantes = (rec.camposNaoReconhecidos || []).join(', ');
        setMensagemImportacao(`⚠️ PDF "${rec.name}" lido parcialmente. Campos preenchidos; complete os itens: ${faltantes || 'conferência necessária'}.`);
      } else if (rec.statusLeituraPdf === 'digitalizado') {
        setMensagemImportacao(`ℹ️ Documento digitalizado (imagem). Verifique o documento original anexado para conferir os campos.`);
      } else {
        setMensagemImportacao(`⚠️ Não foi possível extrair dados estruturados de "${rec.name}". Preencha os campos manualmente.`);
      }
      setTimeout(() => setMensagemImportacao(''), 8000);
    } else if (novosRegistros.length > 1) {
      aplicarTodosPdfsNoFormulario();
    }
  };

  // Ler e processar arquivos PDF pelo seletor de arquivos
  const handleSelecionarPdfs = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      await processarArquivosPdf(e.target.files);
    }
    e.target.value = '';
  };

  // Remover um PDF específico da lista
  const removerPdfExtraido = (fileId: string) => {
    const atualizados = pdfRegistrosExtraidos.filter(r => r.fileId !== fileId);
    setPdfRegistrosExtraidos(atualizados);
    setPdfGruposResumo(groupPdfRecords(atualizados));
  };

  // Limpar todos os PDFs carregados
  const limparPdfsExtraidos = () => {
    setPdfRegistrosExtraidos([]);
    setPdfGruposResumo([]);
    setPdfProgressoTexto('');
  };

  // Consolidar e aplicar TODOS os PDFs carregados no formulário com soma total automática
  const aplicarTodosPdfsNoFormulario = () => {
    if (!pdfRegistrosExtraidos.length) return;

    let somaQtd = 0;
    let somaPeso = 0;
    const consolidado: Partial<PdfExtractedRecord> = {};

    pdfRegistrosExtraidos.forEach(rec => {
      somaQtd += rec.quantity || 0;
      somaPeso += rec.netWeight || 0;

      if (!consolidado.movementType && rec.movementType) consolidado.movementType = rec.movementType;
      if (!consolidado.contract && rec.contract) consolidado.contract = rec.contract;
      if (!consolidado.reference && rec.reference) consolidado.reference = rec.reference;
      if (!consolidado.booking && rec.booking) consolidado.booking = rec.booking;
      if (!consolidado.vessel && rec.vessel) consolidado.vessel = rec.vessel;
      if (!consolidado.destination && rec.destination) consolidado.destination = rec.destination;
      if (!consolidado.oic && rec.oic) consolidado.oic = rec.oic;
      if (!consolidado.container && rec.container) consolidado.container = rec.container;
      if (!consolidado.temporarySeal && rec.temporarySeal) consolidado.temporarySeal = rec.temporarySeal;
      if (!consolidado.finalSeal && rec.finalSeal) consolidado.finalSeal = rec.finalSeal;
      if (!consolidado.truck && rec.truck) consolidado.truck = rec.truck;
      if (!consolidado.trailer && rec.trailer) consolidado.trailer = rec.trailer;
      if (!consolidado.carrier && rec.carrier) consolidado.carrier = rec.carrier;
      if (!consolidado.driver && rec.driver) consolidado.driver = rec.driver;
      if (!consolidado.date && rec.date) consolidado.date = rec.date;
      if (!consolidado.location && rec.location) consolidado.location = rec.location;
    });

    if (consolidado.movementType) setMovementType(consolidado.movementType);
    if (consolidado.contract) setContract(consolidado.contract);
    if (consolidado.reference) setReference(consolidado.reference);
    if (consolidado.booking) setBooking(consolidado.booking);
    if (consolidado.vessel) setVessel(consolidado.vessel);
    if (consolidado.destination) setDestination(consolidado.destination);
    if (consolidado.oic) setOic(consolidado.oic);
    if (consolidado.container) setContainer(consolidado.container);
    if (consolidado.temporarySeal) setTemporarySeal(consolidado.temporarySeal);
    if (consolidado.finalSeal) setFinalSeal(consolidado.finalSeal);
    if (consolidado.truck) setTruck(consolidado.truck);
    if (consolidado.trailer) setTrailer(consolidado.trailer);
    if (consolidado.biTrem) setBiTrem(consolidado.biTrem);
    if (somaQtd > 0) setQuantity(somaQtd);
    if (somaPeso > 0) setNetWeight(somaPeso);
    if (consolidado.carrier) setCarrier(consolidado.carrier);
    if (consolidado.driver) setDriver(consolidado.driver);
    if (consolidado.date) setDate(consolidado.date);
    if (consolidado.location) setLocation(consolidado.location);

    setMensagemImportacao(
      `✓ Sucesso! ${pdfRegistrosExtraidos.length} PDFs consolidados com sucesso: Total de ${somaQtd} sacas e ${somaPeso.toLocaleString('pt-BR')} kg aplicados no formulário!`
    );
    setPainelPdfAberto(false);
    setTimeout(() => setMensagemImportacao(''), 6500);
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
    if (grupo.totalGrossWeight) setGrossWeight(grupo.totalGrossWeight);
    if (grupo.totalPackagingWeight) setPackagingWeight(grupo.totalPackagingWeight);
    if (f.biTrem) setBiTrem(f.biTrem);
    if (f.driverCpf) setDriverCpf(f.driverCpf);
    if (f.numeroRomaneio) setNumeroRomaneio(f.numeroRomaneio);
    if (f.tipoEmbalagem) setTipoEmbalagem(f.tipoEmbalagem);
    if (f.qtdEmbalagens) setQtdEmbalagens(f.qtdEmbalagens);
    if (f.client) setClient(f.client);
    if (f.depositante) setDepositante(f.depositante);
    if (f.checkerName) setCheckerName(f.checkerName);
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
    const maxDim = 900;
    let width = v.videoWidth;
    let height = v.videoHeight;
    if (width > height && width > maxDim) {
      height = Math.round((height * maxDim) / width);
      width = maxDim;
    } else if (height > maxDim) {
      width = Math.round((width * maxDim) / height);
      height = maxDim;
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(v, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.68);

    const nova: FotoEvidencia = {
      id: `doc_foto_${Date.now()}`,
      tipo: 'carga',
      url: dataUrl,
      descricao: `Foto do Carregamento · ${new Date().toLocaleTimeString('pt-BR')}`,
      data: new Date().toLocaleDateString('pt-BR')
    };

    setFotos(prev => [...prev, nova]);
    fecharCamera();
    mostrarToast('📷 Foto capturada com sucesso! Lembre-se de salvar.');
  };

  // Disparo inteligente da câmera (prioriza câmera nativa no celular para evitar travamentos ou telas pretas)
  const handleAcionarCamera = () => {
    if (isMobileDevice() && cameraNativaInputRef.current) {
      cameraNativaInputRef.current.click();
    } else {
      abrirCamera();
    }
  };

  // Compressão inteligente e ultraleve para evidências fotográficas (garante carregamento veloz, compatibilidade total com celular e Firestore sem exceder 1MB)
  const compressImageFile = (file: File, maxDim = 900, quality = 0.68): Promise<string> => {
    return new Promise((resolve) => {
      try {
        const objectUrl = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          try {
            URL.revokeObjectURL(objectUrl);
            let width = img.width;
            let height = img.height;
            if (width > height && width > maxDim) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else if (height > maxDim) {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(img, 0, 0, width, height);
              resolve(canvas.toDataURL('image/jpeg', quality));
            } else {
              resolve('');
            }
          } catch (_) {
            resolve('');
          }
        };
        img.onerror = () => {
          URL.revokeObjectURL(objectUrl);
          const reader = new FileReader();
          reader.onload = (e) => resolve((e.target?.result as string) || '');
          reader.onerror = () => resolve('');
          reader.readAsDataURL(file);
        };
        img.src = objectUrl;
      } catch (_) {
        const reader = new FileReader();
        reader.onload = (e) => resolve((e.target?.result as string) || '');
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
      }
    });
  };

  // Adicionar arquivos de imagem da galeria com compressão automática
  const handleSelecionarGaleria = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setProcessandoFotos(true);
    try {
      const novasFotos: FotoEvidencia[] = [];
      for (let index = 0; index < files.length; index++) {
        const file = files[index];
        const compressedUrl = await compressImageFile(file, 900, 0.68);
        if (compressedUrl) {
          novasFotos.push({
            id: `doc_foto_${Date.now()}_${index}_${Math.random().toString(36).substring(2, 6)}`,
            tipo: 'carga',
            url: compressedUrl,
            descricao: file.name || `Foto ${index + 1}`,
            data: new Date().toLocaleDateString('pt-BR')
          });
        }
      }
      if (novasFotos.length > 0) {
        setFotos(prev => [...prev, ...novasFotos]);
        mostrarToast(`📷 ${novasFotos.length} foto(s) anexada(s)! Use o botão "Salvar Fotos Agora" para sincronizar.`);
      }
    } catch (err) {
      console.error('Erro ao processar fotos:', err);
    } finally {
      setProcessandoFotos(false);
      e.target.value = '';
    }
  };

  // Estados para reordenação, exclusão segura e ampliação de fotos
  const [fotoParaExcluir, setFotoParaExcluir] = useState<{ index: number; foto: FotoEvidencia } | null>(null);
  const [fotoAmpliadaModal, setFotoAmpliadaModal] = useState<{ foto: FotoEvidencia; index: number } | null>(null);

  // Mover foto para cima na lista (puramente local e estável, sem disparar re-render do módulo pai)
  const handleMoverFotoCima = (index: number) => {
    if (index <= 0) return;
    setFotos(prev => {
      const novaLista = [...prev];
      const item = novaLista[index];
      novaLista[index] = novaLista[index - 1];
      novaLista[index - 1] = item;
      return novaLista;
    });
    mostrarToast(`Foto movida para cima (posição ${index} de ${fotos.length})`);
  };

  // Mover foto para baixo na lista (puramente local e estável, sem disparar re-render do módulo pai)
  const handleMoverFotoBaixo = (index: number) => {
    if (index >= fotos.length - 1) return;
    setFotos(prev => {
      const novaLista = [...prev];
      const item = novaLista[index];
      novaLista[index] = novaLista[index + 1];
      novaLista[index + 1] = item;
      return novaLista;
    });
    mostrarToast(`Foto movida para baixo (posição ${index + 2} de ${fotos.length})`);
  };

  // Confirmar exclusão individual da fotografia (puramente local e estável)
  const handleConfirmarExclusaoFoto = () => {
    if (!fotoParaExcluir) return;
    const { index } = fotoParaExcluir;
    setFotos(prev => prev.filter((_, i) => i !== index));
    setFotoParaExcluir(null);
    mostrarToast('Fotografia excluída com sucesso.');
  };

  // Salvar ou baixar fotografia individualmente no dispositivo com nome limpo
  const handleSalvarFotoNoDispositivo = async (foto: FotoEvidencia, index: number) => {
    try {
      const sufixo = reference || container || contract || 'Embarque';
      const nomeBase = sanitizeFileName(sufixo);
      const nomeArquivo = `Foto_${String(index + 1).padStart(2, '0')}_${nomeBase}.jpg`;

      // Converte DataURL ou URL remota para Blob
      const res = await fetch(foto.url);
      const blob = await res.blob();

      // Suporte à Web Share API no celular (se suportar envio de arquivos)
      if (
        typeof navigator !== 'undefined' &&
        navigator.share &&
        navigator.canShare &&
        navigator.canShare({ files: [new File([blob], nomeArquivo, { type: 'image/jpeg' })] })
      ) {
        try {
          await navigator.share({
            files: [new File([blob], nomeArquivo, { type: 'image/jpeg' })],
            title: `Foto ${index + 1} - ${nomeBase}`,
            text: `Registro fotográfico de embarque: ${nomeBase}`
          });
          mostrarToast('Fotografia compartilhada / salva no dispositivo!');
          return;
        } catch (shareErr: any) {
          if (shareErr.name === 'AbortError') return;
        }
      }

      // Download direto no dispositivo
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = nomeArquivo;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
      mostrarToast(`✓ Foto ${index + 1} baixada no dispositivo: ${nomeArquivo}`);
    } catch (err) {
      console.error('Erro ao baixar foto:', err);
      mostrarToast('Não foi possível salvar a imagem. Tente novamente.');
    }
  };

  // Tratar resposta do Checklist de Contêiner (SIM / NÃO) com suporte a desmarcar
  const handleToggleRespostaContainer = (id: string, valor: 'SIM' | 'NÃO') => {
    setRespostasContainer(prev => {
      const next = { ...prev };
      if (next[id] === valor) {
        delete next[id]; // Permite desmarcar ao clicar novamente
      } else {
        next[id] = valor;
      }
      return next;
    });
  };

  // Formatar data para exibição amigável DD/MM/AAAA
  const formatarDataBr = (dataIso?: string) => {
    if (!dataIso) return '';
    if (dataIso.includes('/')) return dataIso;
    const parts = dataIso.split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return dataIso;
  };

  // Formatar data e hora com precisão amigável no padrão brasileiro
  const formatarDataHoraBr = (dataIso?: string) => {
    if (!dataIso) return '';
    try {
      const d = new Date(dataIso);
      if (isNaN(d.getTime())) return dataIso;
      const dia = String(d.getDate()).padStart(2, '0');
      const mes = String(d.getMonth() + 1).padStart(2, '0');
      const ano = d.getFullYear();
      const hora = String(d.getHours()).padStart(2, '0');
      const min = String(d.getMinutes()).padStart(2, '0');
      return `${dia}/${mes}/${ano} às ${hora}:${min}`;
    } catch {
      return dataIso;
    }
  };

  // Limpar formulário com isolamento estrito contra contaminação cruzada
  const handleLimparFormularioSilencioso = () => {
    setDocEmEdicaoId(null);
    setStatusEmEdicao('rascunho');
    setMovementType('Exit / Saída');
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
    setBiTrem('');
    setQuantity('');
    setNetWeight('');
    setCarrier('');
    setDriver('');
    setCustomerEmail('');
    setComments('');
    setCheckerName(nomeConferenteOficial);
    setDriverSignName('Conforme motorista do embarque');
    setTextoEasy('');
    setMensagemImportacao('');
    setPdfRegistrosExtraidos([]);
    setPdfGruposResumo([]);
    setFotos([]);
    setRespostasContainer({});
    setDate(new Date().toISOString().slice(0, 10));
    setPdfVinculadoNome(undefined);
    setPdfVinculadoTamanho(undefined);
    setPdfVinculadoData(undefined);
    setPdfVinculadoAutor(undefined);
    setStatusLeituraPdf(undefined);
    setCamposNaoReconhecidos([]);
    setCriadorOriginalNome(undefined);
    setCriadorOriginalId(undefined);
  };

  const handleLimparFormulario = () => {
    handleLimparFormularioSilencioso();
    mostrarToast('Formulário limpo para novo embarque.');
  };

  // Carregar documento salvo no formulário (Open / Abrir) estritamente por ID permanente
  // Visualizador do arquivo PDF original associado ao embarque
  const handleVisualizarPdfOriginal = (docAlvo?: DocumentacaoEmbarque | string) => {
    let doc: DocumentacaoEmbarque | undefined;
    if (typeof docAlvo === 'string') {
      doc = (documentos || []).find(d => d.id === docAlvo);
    } else if (docAlvo && typeof docAlvo === 'object') {
      doc = docAlvo;
    } else if (docEmEdicaoId) {
      doc = (documentos || []).find(d => d.id === docEmEdicaoId);
    }

    const url = doc?.pdfOrigemUrl || doc?.pdfOrigemBase64 || pdfVinculadoUrl || pdfVinculadoBase64;
    const nome = doc?.pdfOrigemNome || pdfVinculadoNome || 'documento_embarque.pdf';

    if (url) {
      setModalVisualizadorPdf({
        url,
        nome,
        scanned: doc?.statusLeituraPdf === 'digitalizado'
      });
    } else {
      alert('O arquivo PDF original não está disponível para este registro.');
    }
  };

  const handleAbrirDocumento = (docOrId: DocumentacaoEmbarque | string) => {
    const targetId = typeof docOrId === 'string' ? docOrId : docOrId?.id;
    if (!targetId) return;

    // 1. Limpa integralmente o formulário primeiro para impedir qualquer contaminação cruzada
    handleLimparFormularioSilencioso();

    // 2. Localiza o documento atualizado exclusivamente por seu ID permanente no banco
    const doc = (documentos || []).find(d => d.id === targetId) || (typeof docOrId === 'object' ? docOrId : null);
    if (!doc) {
      console.warn(`[DocumentacaoEmbarque] Documento com ID "${targetId}" não encontrado.`);
      return;
    }

    // 3. Preenche todos os campos exclusivamente com os dados do registro alvo
    setDocEmEdicaoId(doc.id);
    setStatusEmEdicao(doc.status || 'rascunho');
    setMovementType(doc.movementType || 'Exit / Saída');
    setContract(doc.contract || '');
    setReference(doc.reference || '');
    setBooking(doc.booking || '');
    setVessel(doc.vessel || '');
    setDestination(doc.destination || '');
    setOic(doc.oic || '');
    setContainer(doc.container || '');
    setTemporarySeal(doc.temporarySeal || '');
    setFinalSeal(doc.finalSeal || '');
    setTruck(doc.truck || '');
    setTrailer(doc.trailer || '');
    setQuantity(doc.quantity !== undefined && doc.quantity !== null ? doc.quantity : '');
    setUnit(doc.unit || 'Bags / Sacas');
    setNetWeight(doc.netWeight !== undefined && doc.netWeight !== null ? doc.netWeight : '');
    setGrossWeight(doc.grossWeight !== undefined && doc.grossWeight !== null ? doc.grossWeight : '');
    setPackagingWeight(doc.packagingWeight !== undefined && doc.packagingWeight !== null ? doc.packagingWeight : '');
    setAverageWeight(doc.averageWeight !== undefined && doc.averageWeight !== null ? doc.averageWeight : '');
    setBiTrem(doc.biTrem || '');
    setDriverCpf(doc.driverCpf || '');
    setNumeroRomaneio(doc.numeroRomaneio || '');
    setTipoEmbalagem(doc.tipoEmbalagem || 'Polipropileno 60kg');
    setQtdEmbalagens(doc.qtdEmbalagens !== undefined && doc.qtdEmbalagens !== null ? doc.qtdEmbalagens : '');
    setClient(doc.client || '');
    setDepositante(doc.depositante || 'Exportadora Capricornio Coffees S/A');
    setCarrier(doc.carrier || '');
    setDriver(doc.driver || '');
    setLocation(doc.location || 'Ourinhos - SP');
    setDate(doc.date || (doc.dataCriacao || doc.criadoEm ? (doc.dataCriacao || doc.criadoEm)!.slice(0, 10) : new Date().toISOString().slice(0, 10)));
    setCustomerEmail(doc.customerEmail || '');
    setRespostasContainer(doc.containerChecklist ? { ...doc.containerChecklist } : {});
    setComments(doc.comments || '');
    if (doc.checkerName && doc.checkerName.trim() !== 'Pedro Fonseca') {
      setCheckerName(doc.checkerName.trim());
    } else {
      setCheckerName(nomeConferenteOficial);
    }
    setDriverSignName(doc.driverSignName || 'Conforme motorista do embarque');
    setFotos(Array.isArray(doc.photos) ? [...doc.photos] : []);
    setModalSalvosAberto(false);

    // Restaurar lista de múltiplos PDFs vinculados
    if (doc.pdfsVinculados && Array.isArray(doc.pdfsVinculados) && doc.pdfsVinculados.length > 0) {
      setPdfsVinculados([...doc.pdfsVinculados]);
    } else if (doc.pdfOrigemNome) {
      setPdfsVinculados([{
        id: `pdf_legado_${doc.id}`,
        nome: doc.pdfOrigemNome,
        tamanho: doc.pdfOrigemTamanho || 0,
        url: doc.pdfOrigemUrl || doc.pdfOrigemBase64,
        base64: doc.pdfOrigemBase64,
        dataUpload: doc.dataUpload || doc.criadoEm,
        quantity: typeof doc.quantity === 'number' ? doc.quantity : null,
        netWeight: typeof doc.netWeight === 'number' ? doc.netWeight : null,
        grossWeight: typeof doc.grossWeight === 'number' ? doc.grossWeight : null,
        packagingWeight: typeof doc.packagingWeight === 'number' ? doc.packagingWeight : null,
        status: doc.statusLeituraPdf || 'sucesso',
        camposNaoReconhecidos: doc.camposNaoReconhecidos
      }]);
    } else {
      setPdfsVinculados([]);
    }

    // Carregar metadados do PDF e autoria original permanente
    setPdfVinculadoNome(doc.pdfOrigemNome);
    setPdfVinculadoBase64(doc.pdfOrigemBase64);
    setPdfVinculadoUrl(doc.pdfOrigemUrl || doc.pdfOrigemBase64);
    setPdfVinculadoTamanho(doc.pdfOrigemTamanho);
    setPdfVinculadoData(doc.dataUpload);
    setPdfVinculadoAutor(doc.uploadPorNome || doc.criadoPorNome);
    setStatusLeituraPdf(doc.statusLeituraPdf);
    setCamposNaoReconhecidos(Array.isArray(doc.camposNaoReconhecidos) ? [...doc.camposNaoReconhecidos] : []);
    setCriadorOriginalNome(doc.criadoPorNome || doc.uploadPorNome || doc.salvoPor);
    setCriadorOriginalId(doc.criadoPorId || doc.uploadPorId);

    const nomeRef = doc.contract || doc.reference || doc.container || `Doc #${doc.id}`;
    mostrarToast(`📂 Embarque "${nomeRef}" aberto no formulário!`);

    const mainEl = document.querySelector('main');
    if (mainEl && typeof mainEl.scrollTo === 'function') {
      mainEl.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Salvar Documentação de Embarque (como Rascunho ou Finalizado)
  const handleSalvarComStatus = async (novoStatus: 'rascunho' | 'finalizado') => {
    const identificador = container.trim() || contract.trim() || reference.trim() || booking.trim();
    if (!identificador) {
      alert('Por favor, informe ao menos o Contêiner, Contrato, Referência ou Reserva antes de salvar.');
      return;
    }

    if (salvandoDocumento) return;
    setSalvandoDocumento(true);

    try {
      const docId = docEmEdicaoId || `doc_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const docExistente = (documentos || []).find(d => d.id === docId);
      const conferenteParaSalvar = (checkerName && checkerName.trim() !== 'Pedro Fonseca')
        ? checkerName.trim()
        : nomeConferenteOficial;

      const agoraIso = new Date().toISOString();
      const criadoEmOriginal = docExistente?.criadoEm || docExistente?.dataCriacao || agoraIso;
      const dataCriacaoOriginal = docExistente?.dataCriacao || criadoEmOriginal;

      // Responsável original pelo upload e criação (imutável por regras do sistema):
      const criadoPorNomeFinal = docExistente?.criadoPorNome
        || criadorOriginalNome
        || docExistente?.uploadPorNome
        || currentUserName;

      const criadoPorIdFinal = docExistente?.criadoPorId
        || criadorOriginalId
        || docExistente?.uploadPorId
        || (user as any)?.id;

      const uploadPorNomeFinal = docExistente?.uploadPorNome
        || pdfVinculadoAutor
        || (pdfVinculadoNome ? currentUserName : undefined);

      const uploadPorIdFinal = docExistente?.uploadPorId
        || (pdfVinculadoNome ? (user as any)?.id : undefined);

      const dataUploadFinal = docExistente?.dataUpload
        || pdfVinculadoData
        || (pdfVinculadoNome ? agoraIso : undefined);

      const pdfOrigemNomeFinal = pdfVinculadoNome || docExistente?.pdfOrigemNome;
      const pdfOrigemTamanhoFinal = pdfVinculadoTamanho || docExistente?.pdfOrigemTamanho;
      const pdfOrigemBase64Final = pdfVinculadoBase64 || docExistente?.pdfOrigemBase64;
      const pdfOrigemUrlFinal = pdfVinculadoUrl || docExistente?.pdfOrigemUrl;
      const pdfsVinculadosFinal = pdfsVinculados.length > 0 ? pdfsVinculados : docExistente?.pdfsVinculados;
      const statusLeituraPdfFinal = statusLeituraPdf || docExistente?.statusLeituraPdf;
      const camposNaoReconhecidosFinal = camposNaoReconhecidos.length > 0
        ? camposNaoReconhecidos
        : (docExistente?.camposNaoReconhecidos || []);

      const dataLancamento = novoStatus === 'finalizado'
        ? (docExistente?.dataLancamento || agoraIso)
        : docExistente?.dataLancamento;

      const dataFinalizacao = novoStatus === 'finalizado'
        ? (docExistente?.dataFinalizacao || agoraIso)
        : undefined;

      const lancadoPor = novoStatus === 'finalizado'
        ? (docExistente?.lancadoPor || currentUserName)
        : docExistente?.lancadoPor;

      const finalizadoPor = novoStatus === 'finalizado'
        ? (docExistente?.finalizadoPor || currentUserName)
        : undefined;

      const novoDoc: DocumentacaoEmbarque = {
        id: docId,
        status: novoStatus,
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
        biTrem: biTrem.trim().toUpperCase() || undefined,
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
        checkerName: conferenteParaSalvar,
        driverSignName: driverSignName.trim() || undefined,
        photos: fotos,
        criadoEm: criadoEmOriginal,
        dataCriacao: dataCriacaoOriginal,
        criadoPorNome: criadoPorNomeFinal,
        criadoPorId: criadoPorIdFinal,
        uploadPorNome: uploadPorNomeFinal,
        uploadPorId: uploadPorIdFinal,
        dataUpload: dataUploadFinal,
        pdfOrigemNome: pdfOrigemNomeFinal,
        pdfOrigemTamanho: pdfOrigemTamanhoFinal,
        pdfOrigemBase64: pdfOrigemBase64Final,
        pdfOrigemUrl: pdfOrigemUrlFinal,
        pdfsVinculados: pdfsVinculadosFinal,
        statusLeituraPdf: statusLeituraPdfFinal,
        camposNaoReconhecidos: camposNaoReconhecidosFinal,
        dataLancamento,
        dataFinalizacao,
        atualizadoEm: agoraIso,
        dataAtualizacao: agoraIso,
        salvoPor: currentUserName,
        lancadoPor,
        finalizadoPor,
        precisaConferenciaData: docExistente?.precisaConferenciaData,
        historicoEventos: docExistente?.historicoEventos
      };

      await onSalvarDocumento(novoDoc);
      setDocEmEdicaoId(docId);
      setStatusEmEdicao(novoStatus);

      if (novoStatus === 'rascunho') {
        setAbaSalvosAtiva('rascunhos');
        mostrarToast('💾 Rascunho salvo e sincronizado na nuvem!');
      } else {
        setAbaSalvosAtiva('finalizados');
        mostrarToast('✓ Embarque finalizado e sincronizado na nuvem!');
      }
    } catch (err: any) {
      console.error('Erro ao salvar documentação:', err);
      alert(`Falha ao salvar na nuvem: ${err?.message || err}. Verifique sua conexão e tente novamente.`);
    } finally {
      setSalvandoDocumento(false);
    }
  };

  // Alternar status rápido diretamente dos cards salvos (ex: finalizar rascunho ou reabrir)
  const handleAlternarStatusRapido = async (docOrId: DocumentacaoEmbarque | string, novoStatus: 'rascunho' | 'finalizado') => {
    const targetId = typeof docOrId === 'string' ? docOrId : docOrId?.id;
    const doc = (documentos || []).find(d => d.id === targetId) || (typeof docOrId === 'object' ? docOrId : null);
    if (!doc) return;
    const agoraIso = new Date().toISOString();
    const docAtualizado: DocumentacaoEmbarque = {
      ...doc,
      status: novoStatus,
      atualizadoEm: agoraIso,
      dataAtualizacao: agoraIso,
      dataLancamento: novoStatus === 'finalizado' ? (doc.dataLancamento || agoraIso) : doc.dataLancamento,
      dataFinalizacao: novoStatus === 'finalizado' ? (doc.dataFinalizacao || agoraIso) : undefined,
      finalizadoPor: novoStatus === 'finalizado' ? (doc.finalizadoPor || currentUserName) : undefined
    };
    await onSalvarDocumento(docAtualizado);
    if (novoStatus === 'finalizado') {
      mostrarToast('✓ Documento marcado como Finalizado!');
    } else {
      mostrarToast('Documento reaberto como Rascunho.');
    }
  };

  // Submissão padrão do formulário finaliza o documento
  const handleSalvar = (e: React.FormEvent) => {
    e.preventDefault();
    handleSalvarComStatus('finalizado');
  };

  // Função utilitária para converter qualquer formato de data do documento em timestamp numérico
  const extrairTimestampData = (dataStr?: string): number => {
    if (!dataStr) return 0;
    const limpo = dataStr.trim();
    // Formato DD/MM/AAAA ou DD-MM-AAAA
    if (limpo.includes('/') || (limpo.includes('-') && limpo.split('-')[0].length <= 2)) {
      const separador = limpo.includes('/') ? '/' : '-';
      const parts = limpo.split(separador);
      if (parts.length === 3) {
        const dia = parseInt(parts[0], 10);
        const mes = parseInt(parts[1], 10) - 1;
        const ano = parseInt(parts[2], 10);
        const t = new Date(ano, mes, dia).getTime();
        if (!isNaN(t)) return t;
      }
    }
    // Formato ISO ou AAAA-MM-DD
    const isoDate = new Date(limpo);
    const time = isoDate.getTime();
    return isNaN(time) ? 0 : time;
  };

  // Ordenação cronológica estrita delegada para ordenarDocumentosCronologicamente
  // (20/10 primeiro, 15/10 segundo, 08/10 terceiro). Selecionar ou abrir NUNCA altera a ordem.

  // Classificação resiliente e insensível a maiúsculas de Documentos Finalizados
  // Listas filtradas e organizadas de Documentos Salvos estritamente por ordem cronológica (mais recentes primeiro)
  // Abrir ou visualizar documentos NUNCA altera sua posição na lista.
  const docsRascunhos = React.useMemo(() => {
    return (documentos || [])
      .filter(d => !isDocumentoFinalizado(d))
      .sort(ordenarDocumentosCronologicamente);
  }, [documentos]);

  const docsFinalizados = React.useMemo(() => {
    return (documentos || [])
      .filter(d => isDocumentoFinalizado(d))
      .sort(ordenarDocumentosCronologicamente);
  }, [documentos]);

  const docsTodos = React.useMemo(() => {
    return [...(documentos || [])].sort(ordenarDocumentosCronologicamente);
  }, [documentos]);

  const docsAtuais = abaSalvosAtiva === 'todos'
    ? docsTodos
    : abaSalvosAtiva === 'rascunhos'
      ? docsRascunhos
      : docsFinalizados;

  const docsFiltradosPorBusca = React.useMemo(() => {
    if (!filtroBuscaSalvos.trim()) return docsAtuais;
    const q = filtroBuscaSalvos.toLowerCase().trim();
    return docsAtuais.filter(doc => {
      const matchContrato = (doc.contract || '').toLowerCase().includes(q);
      const matchRef = (doc.reference || '').toLowerCase().includes(q);
      const matchBooking = (doc.booking || '').toLowerCase().includes(q);
      const matchContainer = (doc.container || '').toLowerCase().includes(q);
      const matchDriver = (doc.driver || '').toLowerCase().includes(q);
      const matchTruck = (doc.truck || '').toLowerCase().includes(q);
      const matchChecker = (doc.checkerName || '').toLowerCase().includes(q);
      const matchSign = (doc.driverSignName || '').toLowerCase().includes(q);
      const matchAuthor = ((doc as any).salvoPor || '').toLowerCase().includes(q);
      const matchCriador = (doc.criadoPorNome || '').toLowerCase().includes(q);
      const matchFinalizador = (doc.finalizadoPor || '').toLowerCase().includes(q);
      const matchUploader = (doc.uploadPorNome || '').toLowerCase().includes(q);
      const matchLancador = (doc.lancadoPor || '').toLowerCase().includes(q);
      const matchId = (doc.id || '').toLowerCase().includes(q);
      const matchVessel = (doc.vessel || '').toLowerCase().includes(q);
      const matchDest = (doc.destination || '').toLowerCase().includes(q);
      const matchLacre = (doc.finalSeal || '').toLowerCase().includes(q);
      const matchDataComercial = (doc.date || '').toLowerCase().includes(q) || formatarDataBr(doc.date).toLowerCase().includes(q);
      const matchDataAtualizado = (doc.atualizadoEm || '').toLowerCase().includes(q) || formatarDataHoraBr(doc.atualizadoEm).toLowerCase().includes(q);
      const matchDataCriado = (doc.criadoEm || '').toLowerCase().includes(q) || formatarDataHoraBr(doc.criadoEm).toLowerCase().includes(q);

      return matchContrato || matchRef || matchBooking || matchContainer || matchDriver || matchTruck || matchChecker || matchSign || matchAuthor || matchCriador || matchFinalizador || matchUploader || matchLancador || matchId || matchVessel || matchDest || matchLacre || matchDataComercial || matchDataAtualizado || matchDataCriado;
    });
  }, [docsAtuais, filtroBuscaSalvos]);

  const [currentPageSalvos, setCurrentPageSalvos] = useState(1);
  const pageSizeSalvos = 12;
  const [docParaExcluir, setDocParaExcluir] = useState<{
    id: string;
    titulo: string;
    container?: string;
    contract?: string;
    truck?: string;
    driver?: string;
    status?: string;
    date?: string;
    vinculoAviso?: string;
  } | null>(null);
  const [isDeletingDoc, setIsDeletingDoc] = useState(false);

  const prepararExclusao = (docOrId: DocumentacaoEmbarque | string) => {
    const targetId = typeof docOrId === 'string' ? docOrId : docOrId?.id;
    const doc = (documentos || []).find(d => d.id === targetId) || (typeof docOrId === 'object' ? docOrId : null);
    if (!doc) return;
    // Verificar vínculos com veículos no pátio para alerta transparente
    const veiculoVinculado = (veiculosPatio || []).find(v => {
      const placaLimpa = (p?: string) => (p ? p.replace(/[^a-zA-Z0-9]/g, '').toUpperCase() : '');
      const docPlaca = placaLimpa(doc.truck);
      const docCarreta = placaLimpa(doc.trailer);
      const vPlaca = placaLimpa(v.placa);
      const vCavalo = placaLimpa(v.cavalo);
      const vCarreta = placaLimpa(v.carreta);

      return (
        (docPlaca && (docPlaca === vPlaca || docPlaca === vCavalo)) ||
        (docCarreta && (docCarreta === vCarreta || docCarreta === vPlaca))
      );
    });

    const vinculoAviso = veiculoVinculado
      ? `O veículo de placa "${veiculoVinculado.placa}" (${veiculoVinculado.motorista}) está registrado no Pátio (status: ${veiculoVinculado.status}). A exclusão lógica deste documento removerá apenas o registro documental, preservando o histórico do veículo no pátio.`
      : undefined;

    const partes: string[] = [];
    if (doc.contract) partes.push(`Contrato ${doc.contract}`);
    if (doc.container) partes.push(`Contêiner ${doc.container}`);
    if (doc.truck) partes.push(`Placa ${doc.truck}`);
    if (doc.driver) partes.push(`Motorista ${doc.driver}`);

    setDocParaExcluir({
      id: doc.id,
      titulo: partes.length > 0 ? partes.join(' · ') : `Documento ${doc.id}`,
      container: doc.container,
      contract: doc.contract,
      truck: doc.truck,
      driver: doc.driver,
      status: doc.status,
      date: doc.date,
      vinculoAviso
    });
  };

  React.useEffect(() => {
    setCurrentPageSalvos(1);
  }, [abaSalvosAtiva, filtroBuscaSalvos]);

  const totalPagesSalvos = Math.ceil(docsFiltradosPorBusca.length / pageSizeSalvos) || 1;
  const paginatedDocsSalvos = React.useMemo(() => {
    const start = (currentPageSalvos - 1) * pageSizeSalvos;
    return docsFiltradosPorBusca.slice(start, start + pageSizeSalvos);
  }, [docsFiltradosPorBusca, currentPageSalvos, pageSizeSalvos]);

  return (
    <div className="space-y-6 w-full max-w-full overflow-hidden">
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
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-md bg-pink-100 text-pink-800 dark:bg-pink-950 dark:text-pink-300">
              CapriFlow Docs · Documentação de Embarque
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-[10px] font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              Nuvem Ativa · Celular ⇄ PC em Tempo Real
            </span>
          </div>
          <h2 className="text-xl font-black text-slate-900 dark:text-white mt-1">
            Gestão Documental de Cargas e Contêineres
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Consulte documentos, preencha dados de embarque e importe diretamente do Easy ou PDFs com leitura automática.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 w-full lg:w-auto">
          <button
            type="button"
            onClick={() => { setAbaSalvosAtiva('todos'); setModalSalvosAberto(true); }}
            className="h-11 px-3.5 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/60 dark:hover:bg-purple-900/60 border border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300 text-xs font-black shadow-xs transition active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
            title="Abrir janela de Rascunhos e Finalizados Salvos"
          >
            <FolderArchive size={16} className="shrink-0" />
            <span className="truncate">Salvos <small className="font-normal opacity-80">({documentos.length})</small></span>
          </button>

          <button
            type="button"
            onClick={() => handleExportarPdfOficial()}
            disabled={gerandoPdf}
            className="h-11 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-900/60 border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-black shadow-xs transition active:scale-95 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
            title="Exportar PDF oficial com papel timbrado da Capricornio Coffees e fotos"
          >
            <Download size={16} className="shrink-0" />
            <span className="truncate">Export PDF <small className="font-normal opacity-80">(Oficial)</small></span>
          </button>

          <button
            type="button"
            onClick={() => {
              setPainelPdfAberto(!painelPdfAberto);
              setPainelEasyAberto(false);
            }}
            className="h-11 px-3.5 py-2 rounded-xl bg-pink-50 hover:bg-pink-100 dark:bg-pink-950/60 dark:hover:bg-pink-900/60 border border-pink-200 dark:border-pink-800 text-pink-700 dark:text-pink-300 text-xs font-black shadow-xs transition active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
            title="Importar e extrair dados de PDFs automaticamente"
          >
            <FileUp size={16} className="shrink-0" />
            <span className="truncate">Import PDFs <small className="font-normal opacity-80">(Importar)</small></span>
          </button>

          <button
            type="button"
            onClick={() => {
              setPainelEasyAberto(!painelEasyAberto);
              setPainelPdfAberto(false);
            }}
            className="h-11 px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/60 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 text-xs font-black shadow-xs transition active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
            title="Colar texto copiado do Easy para preenchimento automático"
          >
            <ClipboardPaste size={16} className="shrink-0" />
            <span className="truncate">Paste Easy <small className="font-normal opacity-80">(Colar)</small></span>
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
                Importar e agrupar PDFs por contrato / Read and Group PDFs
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

          {/* Dropzone Interativa de Múltiplos PDFs com Drag and Drop */}
          <div
            onClick={() => pdfInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setArrastandoPdf(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setArrastandoPdf(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setArrastandoPdf(false);
              if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                processarArquivosPdf(e.dataTransfer.files);
              }
            }}
            className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition flex flex-col items-center justify-center space-y-2 select-none ${
              arrastandoPdf
                ? 'border-pink-400 bg-pink-950/50 scale-[1.01]'
                : 'border-slate-700 hover:border-pink-500 bg-slate-950/60 hover:bg-slate-950'
            }`}
          >
            <div className="w-12 h-12 rounded-2xl bg-pink-500/10 border border-pink-500/20 text-pink-400 flex items-center justify-center text-2xl">
              📄
            </div>
            <span className="text-sm font-bold text-slate-100 flex items-center gap-1.5">
              Arraste múltiplos PDFs aqui ou <u className="text-pink-400 hover:text-pink-300">clique para selecionar</u>
            </span>
            <span className="text-xs text-slate-400 max-w-md">
              Suporta importar e somar <strong>vários PDFs ao mesmo tempo</strong> (Danfes, NFs, Romaneios, Contratos). Você também pode adicionar novos PDFs a qualquer momento.
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-pink-950/80 text-pink-300 border border-pink-800/80 mt-1">
              ✨ Dica: Você pode selecionar vários arquivos segurando Ctrl ou Shift
            </span>
          </div>

          {/* Progresso e Status da Leitura */}
          {pdfProgressoTexto && (
            <div className="text-xs font-mono py-2.5 px-3.5 rounded-xl bg-slate-800 border border-slate-700 text-pink-300 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {pdfCarregando && <div className="w-2.5 h-2.5 rounded-full bg-pink-400 animate-ping" />}
                <span>{pdfProgressoTexto}</span>
              </div>
              {pdfRegistrosExtraidos.length > 0 && !pdfCarregando && (
                <span className="text-[10px] font-bold text-emerald-400 bg-emerald-950/50 px-2 py-0.5 rounded border border-emerald-800">
                  {pdfRegistrosExtraidos.length} arquivo(s) prontos
                </span>
              )}
            </div>
          )}

          {/* PAINEL DE CONSOLIDAÇÃO GERAL DE TODOS OS PDFS */}
          {pdfRegistrosExtraidos.length > 0 && (
            <div className="p-4 rounded-2xl bg-gradient-to-r from-pink-950/40 via-slate-900 to-indigo-950/40 border border-pink-500/30 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-pink-400 block">
                    Consolidação Automática Geral
                  </span>
                  <h4 className="text-sm font-bold text-white flex items-center gap-2">
                    Soma Total de Todos os {pdfRegistrosExtraidos.length} PDFs Carregados
                  </h4>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => pdfInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 flex items-center gap-1 cursor-pointer transition"
                    title="Adicionar mais arquivos PDF a esta lista"
                  >
                    <FileUp size={13} className="text-pink-400" />
                    + Adicionar Mais PDFs
                  </button>
                  <button
                    type="button"
                    onClick={limparPdfsExtraidos}
                    className="px-2.5 py-1.5 rounded-xl bg-slate-800/80 hover:bg-rose-950/50 text-slate-400 hover:text-rose-300 text-xs font-medium border border-slate-700 flex items-center gap-1 cursor-pointer transition"
                    title="Limpar todos os PDFs importados"
                  >
                    <Trash2 size={12} />
                    Limpar
                  </button>
                </div>
              </div>

              {/* Badges de Totais Acumulados */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-xl bg-slate-950/70 border border-slate-800 text-xs">
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">Total de Arquivos</span>
                  <strong className="text-pink-400 text-sm font-mono">{pdfRegistrosExtraidos.length} PDFs</strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">Quantidade Total (Sacas)</span>
                  <strong className="text-white text-sm font-mono">
                    {somaTotalPdfs.qtd > 0 ? `${somaTotalPdfs.qtd.toLocaleString('pt-BR')} sacas` : 'A definir'}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">Peso Líquido Total</span>
                  <strong className="text-emerald-400 text-sm font-mono">
                    {somaTotalPdfs.peso > 0 ? `${somaTotalPdfs.peso.toLocaleString('pt-BR')} kg` : 'A definir'}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">Contêiner / Booking</span>
                  <strong className="text-teal-400 text-xs font-mono truncate block">
                    {pdfRegistrosExtraidos.find(r => r.container)?.container || pdfRegistrosExtraidos.find(r => r.booking)?.booking || '-'}
                  </strong>
                </div>
              </div>

              {/* Botão Principal de Aplicação de Todos os PDFs */}
              <button
                type="button"
                onClick={aplicarTodosPdfsNoFormulario}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-pink-600 via-rose-600 to-pink-700 hover:from-pink-500 hover:to-rose-600 text-white text-xs font-black flex items-center justify-center gap-2 shadow-lg shadow-pink-600/20 transition cursor-pointer active:scale-95"
              >
                <Check size={16} />
                <span>
                  Consolidar e Aplicar Todos os PDFs ({pdfRegistrosExtraidos.length} arquivos · {somaTotalPdfs.qtd} sacas · {somaTotalPdfs.peso.toLocaleString('pt-BR')} kg) no Formulário
                </span>
              </button>
            </div>
          )}

          {/* AVISO QUANDO HOUVER PDF DIGITALIZADO (IMAGEM) */}
          {pdfRegistrosExtraidos.some(r => r.scanned) && (
            <div className="p-3 rounded-2xl bg-amber-950/40 border border-amber-800/70 text-amber-200 text-xs flex items-start gap-2.5">
              <AlertCircle size={16} className="text-amber-400 shrink-0 mt-0.5" />
              <div>
                <strong className="block font-bold">Documento digitalizado identificado</strong>
                <p className="text-[11px] text-amber-300/80 mt-0.5">
                  Um ou mais PDFs são digitalizações (imagens escaneadas sem texto vetorial). Você pode clicar em <strong>"Visualizar"</strong> no documento para conferir o arquivo original e complementar os campos no formulário.
                </p>
              </div>
            </div>
          )}

          {/* LISTA DETALHADA DE CADA PDF CARREGADO */}
          {pdfRegistrosExtraidos.length > 0 && (
            <div className="space-y-2 pt-1">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
                Arquivos Lidos Individualmente ({pdfRegistrosExtraidos.length})
              </span>
              <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                {pdfRegistrosExtraidos.map((rec) => (
                  <div
                    key={rec.fileId}
                    className="flex flex-col sm:flex-row sm:items-center justify-between p-3 rounded-2xl bg-slate-800/80 border border-slate-700 text-xs gap-3 hover:bg-slate-800 transition"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-base shrink-0">📄</span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <strong className="text-slate-200 block truncate text-xs max-w-[200px] sm:max-w-xs" title={rec.name}>
                            {rec.name}
                          </strong>
                          {rec.scanned ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-950/80 text-amber-300 border border-amber-800 flex items-center gap-1">
                              <AlertCircle size={10} /> Digitalizado (Imagem)
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-950/80 text-emerald-300 border border-emerald-800 flex items-center gap-1">
                              <CheckCircle2 size={10} /> Texto Selecionável
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                          {rec.contract && <span>Contrato: <strong className="text-slate-300">{rec.contract}</strong></span>}
                          {rec.container && <span>Contêiner: <strong className="text-teal-400">{rec.container}</strong></span>}
                          {rec.booking && <span>Booking: <strong className="text-slate-300">{rec.booking}</strong></span>}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0 self-end sm:self-center">
                      <span className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-pink-300 font-mono text-[11px] font-bold">
                        {rec.quantity ? `${rec.quantity} sc` : '-'}
                      </span>
                      <span className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-emerald-400 font-mono text-[11px] font-bold">
                        {rec.netWeight ? `${rec.netWeight.toLocaleString('pt-BR')} kg` : '-'}
                      </span>
                      {rec.previewUrl && (
                        <button
                          type="button"
                          onClick={() => setModalVisualizadorPdf({ url: rec.previewUrl!, nome: rec.name, scanned: rec.scanned })}
                          className="px-2.5 py-1 rounded-lg bg-pink-950/70 hover:bg-pink-900 text-pink-300 border border-pink-800 text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
                          title="Visualizar documento PDF na tela"
                        >
                          <Eye size={12} />
                          <span>Visualizar</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => removerPdfExtraido(rec.fileId)}
                        className="p-1 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-700 transition cursor-pointer"
                        title="Remover este PDF da lista"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Grupos Identificados para Aplicação Seletiva (caso haja mais de um contrato) */}
          {pdfGruposResumo.length > 1 && (
            <div className="space-y-2 pt-2 border-t border-slate-800">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Ou Aplicar por Grupo de Contrato Específico ({pdfGruposResumo.length})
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
                          Quantidade: <strong className="text-white">{grupo.totalQuantity} sacas</strong>
                        </div>
                        <div>
                          Peso Líquido: <strong className="text-white">{grupo.totalNetWeight} kg</strong>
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
                      Aplicar Apenas Este Grupo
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
            <button type="button" onClick={() => setPainelEasyAberto(false)} className="text-indigo-400 hover:text-indigo-600">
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

      {/* BANNER DE AUDITORIA DO PDF VINCULADO */}
      {pdfVinculadoNome && (
        <div className="bg-slate-900 border border-slate-700 rounded-2xl p-4 text-xs space-y-2.5 shadow-md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-2">
            <div className="flex items-center gap-2">
              <span className="text-base">📄</span>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">PDF Vinculado ao Documento</span>
                <strong className="text-white font-mono text-xs">{pdfVinculadoNome}</strong>
                {pdfVinculadoTamanho && (
                  <span className="text-slate-500 text-[11px] ml-2 font-normal">
                    ({(pdfVinculadoTamanho / 1024).toFixed(1)} KB)
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
                            <button
                type="button"
                onClick={() => handleVisualizarPdfOriginal()}
                className="px-2.5 py-1 rounded-xl bg-pink-600/30 hover:bg-pink-600/50 text-pink-200 border border-pink-500/40 text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer"
                title="Abrir o PDF original para visualização e conferência"
              >
                <FileText size={13} />
                <span>Visualizar PDF</span>
              </button>
{statusLeituraPdf === 'sucesso' && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-950 text-emerald-300 border border-emerald-800 flex items-center gap-1">
                  ✓ Leitura Concluída
                </span>
              )}
              {statusLeituraPdf === 'parcial' && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-950 text-amber-300 border border-amber-800 flex items-center gap-1">
                  ⚠️ Leitura Parcial ({camposNaoReconhecidos.length} pendentes)
                </span>
              )}
              {statusLeituraPdf === 'digitalizado' && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-950 text-blue-300 border border-blue-800 flex items-center gap-1">
                  ℹ️ Documento Digitalizado (Imagem)
                </span>
              )}
              {statusLeituraPdf === 'erro' && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-950 text-rose-300 border border-rose-800 flex items-center gap-1">
                  ❌ Erro no Processamento
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-400">
            {pdfVinculadoAutor && (
              <span>Upload por: <strong className="text-slate-300">{pdfVinculadoAutor}</strong></span>
            )}
            {pdfVinculadoData && (
              <span>Data upload: <strong className="text-slate-300">{formatarDataHoraBr(pdfVinculadoData)}</strong></span>
            )}
            {camposNaoReconhecidos.length > 0 && (
              <span className="text-amber-300/80">
                Campos p/ conferência: <strong>{camposNaoReconhecidos.slice(0, 4).join(', ')}{camposNaoReconhecidos.length > 4 ? '...' : ''}</strong>
              </span>
            )}
          </div>
        </div>
      )}

      {/* INPUT OCULTO PARA SUBSTITUIÇÃO DE PDF */}
      <input
        type="file"
        ref={pdfSubstitutoInputRef}
        onChange={handleExecutarSubstituicaoPdf}
        accept=".pdf"
        className="hidden"
      />

      {/* PAINEL MULTI-PDF: LISTA E CONFERENCIA DE PESOS VINCULADOS */}
      {pdfsVinculados.length > 0 && (
        <div className="bg-[#1a1222] border border-pink-900/40 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-2xl bg-pink-500/10 text-pink-400 border border-pink-500/20">
                <FileText size={20} />
              </div>
              <div>
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  PDFs e Romaneios Vinculados ao Lançamento
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-pink-500/20 text-pink-300 font-bold font-mono">
                    {pdfsVinculados.length}
                  </span>
                </h3>
                <p className="text-[11px] text-slate-400">
                  Cada documento é processado individualmente com soma e conferência automática dos pesos
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => pdfInputRef.current?.click()}
                className="px-3.5 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-95"
                title="Adicionar mais um PDF a este mesmo lançamento"
              >
                <span>+ Adicionar outro PDF</span>
              </button>
            </div>
          </div>

          {/* LISTA INDIVIDUAL DE CADA PDF VINCULADO */}
          <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
            {pdfsVinculados.map((item, idx) => (
              <div
                key={item.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-2xl bg-slate-900/90 border border-slate-700/80 text-xs gap-3 hover:border-pink-500/30 transition shadow-xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-slate-800 text-pink-400 flex items-center justify-center shrink-0 font-mono text-xs font-bold border border-slate-700">
                    {idx + 1}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-white truncate block max-w-[220px] sm:max-w-md font-mono text-xs" title={item.nome}>
                        {item.nome}
                      </strong>
                      <span className="text-[10px] text-slate-500 font-normal">
                        ({(item.tamanho / 1024).toFixed(1)} KB)
                      </span>
                      {item.status === 'sucesso' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">
                          ✓ Lido
                        </span>
                      )}
                      {item.status === 'parcial' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-950 text-amber-300 border border-amber-800">
                          ⚠️ Conferir
                        </span>
                      )}
                    </div>

                    {/* Tags dos pesos e sacas individuais deste PDF */}
                    <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px]">
                      {item.quantity !== undefined && item.quantity !== null && (
                        <span className="px-2 py-0.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 font-mono">
                          Sacas: <strong className="text-white">{item.quantity} sc</strong>
                        </span>
                      )}
                      {item.netWeight !== undefined && item.netWeight !== null && (
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-950/60 border border-emerald-800/80 text-emerald-300 font-mono">
                          Líquido: <strong>{item.netWeight.toLocaleString('pt-BR')} kg</strong>
                        </span>
                      )}
                      {item.grossWeight !== undefined && item.grossWeight !== null && (
                        <span className="px-2 py-0.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 font-mono">
                          Bruto: <strong className="text-white">{item.grossWeight.toLocaleString('pt-BR')} kg</strong>
                        </span>
                      )}
                      {item.packagingWeight !== undefined && item.packagingWeight !== null && (
                        <span className="px-2 py-0.5 rounded-lg bg-amber-950/60 border border-amber-800/80 text-amber-300 font-mono">
                          Emb.: <strong>{item.packagingWeight.toLocaleString('pt-BR')} kg</strong>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() => {
                      const url = item.url || item.base64;
                      if (url) {
                        setModalVisualizadorPdf({ url, nome: item.nome, scanned: Boolean(item.scanned) });
                      } else {
                        alert('Arquivo PDF não disponível para visualização.');
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-pink-300 border border-slate-700 text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
                    title="Visualizar este PDF específico"
                  >
                    <Eye size={12} />
                    <span>Visualizar</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleIniciarSubstituicaoPdf(item.id)}
                    className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
                    title="Substituir este arquivo por outro PDF"
                  >
                    <RotateCcw size={12} />
                    <span>Substituir</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleRemoverPdfVinculado(item.id)}
                    className="p-1.5 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition cursor-pointer"
                    title="Remover este PDF e recalcular os pesos"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* CARD DE TOTAIS CONSOLIDADOS (SOMA AUTOMÁTICA) */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-pink-950/40 via-purple-950/30 to-slate-900 border border-pink-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-[10px] uppercase font-bold text-pink-300 block tracking-wider">
                Totais Consolidados do Lançamento ({pdfsVinculados.length} PDF{pdfsVinculados.length > 1 ? 's' : ''})
              </span>
              <p className="text-xs text-slate-300 mt-0.5">
                Valores calculados automaticamente pela soma dos documentos válidos vinculados
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
              <div className="px-3 py-1.5 rounded-xl bg-slate-900/80 border border-slate-700">
                <span className="text-[10px] text-slate-400 block">Total Sacas:</span>
                <strong className="text-white text-sm">
                  {pdfsVinculados.reduce((acc, p) => acc + (p.quantity || 0), 0)} sc
                </strong>
              </div>

              <div className="px-3 py-1.5 rounded-xl bg-emerald-950/80 border border-emerald-800">
                <span className="text-[10px] text-emerald-400 block">Total Peso Líquido:</span>
                <strong className="text-emerald-300 text-sm">
                  {pdfsVinculados.reduce((acc, p) => acc + (p.netWeight || 0), 0).toLocaleString('pt-BR')} kg
                </strong>
              </div>

              <div className="px-3 py-1.5 rounded-xl bg-slate-900/80 border border-slate-700">
                <span className="text-[10px] text-slate-400 block">Total Peso Bruto:</span>
                <strong className="text-white text-sm">
                  {pdfsVinculados.reduce((acc, p) => acc + (p.grossWeight || 0), 0).toLocaleString('pt-BR')} kg
                </strong>
              </div>

              <div className="px-3 py-1.5 rounded-xl bg-amber-950/80 border border-amber-800">
                <span className="text-[10px] text-amber-400 block">Total Embalagens:</span>
                <strong className="text-amber-300 text-sm">
                  {pdfsVinculados.reduce((acc, p) => acc + (p.packagingWeight || 0), 0).toLocaleString('pt-BR')} kg
                </strong>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BANNER DE EDIÇÃO DE DOCUMENTO ABERTO */}
      {docEmEdicaoId && (
        <div className="bg-pink-500/10 dark:bg-pink-950/40 border border-pink-500/30 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <span className="w-2.5 h-2.5 rounded-full bg-pink-500 animate-pulse"></span>
            <div>
              <p className="text-xs font-bold text-pink-700 dark:text-pink-300">
                Você está editando o documento salvo:{' '}
                <strong className="underline font-mono">{contract || reference || container || 'Embarque'}</strong>
              </p>
              <p className="text-[11px] text-pink-600/80 dark:text-pink-400/80">
                Status atual: <span className="uppercase font-bold tracking-wider">{statusEmEdicao}</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto">
            {canDeleteDocumento && (
              <button
                type="button"
                onClick={() => {
                  const docAtual = (documentos || []).find(d => d.id === docEmEdicaoId);
                  if (docAtual) {
                    prepararExclusao(docAtual);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold hover:bg-rose-100 dark:hover:bg-rose-900/60 transition cursor-pointer shadow-xs active:scale-95"
                title="Excluir este documento em edição"
              >
                <Trash2 size={13} />
                <span>Excluir Documento</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleLimparFormulario}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer shadow-xs active:scale-95"
              title="Limpar formulário e iniciar um novo embarque"
            >
              ➕ Iniciar Novo Embarque (Limpar)
            </button>
          </div>
        </div>
      )}

      {/* FORMULÁRIO PRINCIPAL DE DOCUMENTAÇÃO */}
      <form id="form-documentacao-embarque" onSubmit={handleSalvar} className="space-y-6">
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
                Bi-Trem <small className="text-slate-400 font-normal">2º Reboque / Bi-Trem</small>
              </label>
              <input
                type="text"
                placeholder="Ex: EYR8471"
                value={biTrem}
                onChange={e => setBiTrem(e.target.value.toUpperCase())}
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
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
                  Client e-mail <small className="text-slate-400 font-normal">E-mail do cliente</small>
                </label>
                <span className="text-[10px] text-rose-600 dark:text-rose-400 font-bold">
                  Sistema CapriNexus
                </span>
              </div>
              <div className="flex gap-1.5">
                <input
                  type="email"
                  list="lista-emails-sistema-global"
                  placeholder="traffic@capricorniocoffees.com.br ou selecione"
                  value={customerEmail}
                  onChange={e => setCustomerEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                />
                <select
                  onChange={e => {
                    if (e.target.value) setCustomerEmail(e.target.value);
                  }}
                  value=""
                  className="px-2 py-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-600 dark:text-slate-300 font-semibold cursor-pointer"
                  title="Puxar e-mail cadastrado no sistema"
                >
                  <option value="">Puxar...</option>
                  {listaEmailsSistema.map((item, idx) => (
                    <option key={`form-email-${item.email}-${idx}`} value={item.email}>
                      {item.email} ({item.label})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* SEÇÃO 02: PHOTO RECORD / REGISTRO FOTOGRÁFICO (100% IDÊNTICO AO CAPRIFLOW) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <span className="w-8 h-8 rounded-xl bg-pink-100 dark:bg-pink-950 text-pink-700 dark:text-pink-300 text-sm font-black flex items-center justify-center">
                02
              </span>
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Photo record <small className="text-slate-400 font-normal">/ Registro fotográfico</small>
                </h3>
              </div>
            </div>

            {/* Botão de Salvar Rápido no Topo da Seção 02 */}
            {fotos.length > 0 && (
              <button
                type="button"
                disabled={salvandoDocumento}
                onClick={() => handleSalvarComStatus(statusEmEdicao || 'finalizado')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 text-white text-xs font-black shadow-sm transition active:scale-95 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                title="Salvar fotos imediatamente sem precisar rolar a tela"
              >
                <Save size={14} className={salvandoDocumento ? 'animate-spin' : ''} />
                <span>{salvandoDocumento ? 'Salvando Nuvem...' : `Salvar Fotos (${fotos.length})`}</span>
              </button>
            )}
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
                onClick={handleAcionarCamera}
                className="w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 text-white text-xs font-black shadow-md shadow-pink-600/20 transition cursor-pointer active:scale-95"
              >
                <Camera size={18} />
                <span>
                  <strong>Tirar Foto</strong>
                  <small className="block text-[10px] font-normal opacity-90">
                    {isMobileDevice() ? 'Câmera do Celular' : 'Abrir Câmera'}
                  </small>
                </span>
              </button>

              <button
                type="button"
                onClick={() => galeriaInputRef.current?.click()}
                className="w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-slate-800 hover:bg-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-black shadow-md transition cursor-pointer active:scale-95"
              >
                <ImageIcon size={18} className="text-teal-400" />
                <span>
                  <strong>Galeria</strong>
                  <small className="block text-[10px] font-normal opacity-80">Selecionar Múltiplas</small>
                </span>
              </button>
            </div>

            {/* Barra de Status e Ação Rápida de Salvar Fotos */}
            {fotos.length > 0 && (
              <div className="w-full max-w-md p-3 rounded-2xl bg-pink-50 dark:bg-pink-950/40 border border-pink-200 dark:border-pink-900/60 flex items-center justify-between gap-3 shadow-xs">
                <div className="flex items-center gap-2 text-left">
                  <CheckCircle2 size={16} className="text-pink-600 dark:text-pink-400 shrink-0" />
                  <span className="text-xs font-bold text-pink-950 dark:text-pink-200">
                    {fotos.length} foto(s) anexada(s)
                  </span>
                </div>
                <button
                  type="button"
                  disabled={salvandoDocumento}
                  onClick={() => handleSalvarComStatus(statusEmEdicao || 'finalizado')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-xs font-black shadow-md shadow-pink-600/25 transition cursor-pointer active:scale-95 shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Save size={14} className={salvandoDocumento ? 'animate-spin' : ''} />
                  <span>{salvandoDocumento ? 'Salvando Nuvem...' : 'Salvar Fotos Agora'}</span>
                </button>
              </div>
            )}

            {processandoFotos && (
              <div className="w-full max-w-md p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-xs font-bold flex items-center justify-center gap-2 animate-pulse">
                <Loader2 size={16} className="animate-spin text-amber-600 dark:text-amber-400" />
                <span>Otimizando fotos para celular e nuvem...</span>
              </div>
            )}

            <div className="text-[11px] text-slate-400">
              JPG, PNG ou HEIC · Otimização ultraleve para celular · Compactação automática
            </div>
          </div>

          {/* Fotografias Anexadas: Exibição em Grade de Miniaturas Compactas (Thumbnails) */}
          {fotos.length > 0 && (
            <div className="space-y-4 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-400">
                  {fotos.length} {fotos.length === 1 ? 'miniatura anexada' : 'miniaturas anexadas'} · Clique para ampliar
                </span>
                <span className="text-[11px] text-slate-400 hidden sm:inline">
                  Organize as fotos usando as setas para reordenar a sequência
                </span>
              </div>

              {/* Grade Responsiva de Miniaturas (80px - 120px em Desktop, Adaptável em Mobile) */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-3 w-full">
                {fotos.map((f, i) => (
                  <div
                    key={f.id}
                    className="group relative bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-2 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between"
                  >
                    {/* Contêiner da Imagem (Thumbnail Compacto com Clique para Ampliar) */}
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setFotoAmpliadaModal({ foto: f, index: i })}
                      onKeyDown={e => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setFotoAmpliadaModal({ foto: f, index: i });
                        }
                      }}
                      className="relative w-full aspect-square rounded-xl bg-slate-950 overflow-hidden cursor-pointer border border-slate-200/60 dark:border-slate-800 select-none group/img"
                      title={`Clique para ampliar a foto ${i + 1}`}
                      aria-label={`Ampliar foto ${i + 1}: ${f.descricao || 'Evidência Fotográfica'}`}
                    >
                      <img
                        src={f.url}
                        alt={f.descricao || `Foto ${i + 1}`}
                        className="w-full h-full object-cover rounded-xl transition-transform duration-200 group-hover/img:scale-105"
                        loading="lazy"
                      />

                      {/* Badge da Posição da Foto */}
                      <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-slate-900/80 backdrop-blur-xs text-white text-[10px] font-black tracking-wide border border-white/20 shadow-xs pointer-events-none">
                        #{String(i + 1).padStart(2, '0')}
                      </span>

                      {/* Overlay com Ícone de Ampliar no Hover */}
                      <div className="absolute inset-0 bg-black/35 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center">
                        <span className="p-1.5 rounded-lg bg-slate-900/80 backdrop-blur-xs text-white border border-white/20 shadow-sm">
                          <Eye size={16} />
                        </span>
                      </div>
                    </div>

                    {/* Identificação / Legenda Compacta */}
                    <div className="mt-1.5 px-0.5">
                      <p
                        className="text-[11px] font-bold text-slate-700 dark:text-slate-200 truncate"
                        title={f.descricao || `Foto ${i + 1}`}
                      >
                        {f.descricao || `Foto ${String(i + 1).padStart(2, '0')}`}
                      </p>
                    </div>

                    {/* Barra de Ações Compacta: Reordenar, Baixar e Excluir */}
                    <div className="mt-2 pt-1.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-1">
                      {/* Controles de Reordenação */}
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          disabled={i === 0}
                          onClick={() => handleMoverFotoCima(i)}
                          className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-300 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer transition"
                          title={i === 0 ? 'Primeira foto' : 'Mover uma posição para a esquerda'}
                          aria-label="Mover foto para a esquerda"
                        >
                          <ArrowLeft size={13} />
                        </button>
                        <button
                          type="button"
                          disabled={i === fotos.length - 1}
                          onClick={() => handleMoverFotoBaixo(i)}
                          className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-300 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer transition"
                          title={i === fotos.length - 1 ? 'Última foto' : 'Mover uma posição para a direita'}
                          aria-label="Mover foto para a direita"
                        >
                          <ArrowRight size={13} />
                        </button>
                      </div>

                      {/* Download e Exclusão */}
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => handleSalvarFotoNoDispositivo(f, i)}
                          className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-300 cursor-pointer transition"
                          title="Salvar ou baixar esta fotografia"
                          aria-label="Baixar foto"
                        >
                          <Download size={13} className="text-pink-600 dark:text-pink-400" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setFotoParaExcluir({ index: i, foto: f })}
                          className="p-1 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 cursor-pointer transition"
                          title="Excluir fotografia"
                          aria-label="Excluir foto"
                        >
                          <Trash2 size={13} className="text-rose-600 dark:text-rose-400" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Botão de Salvar Rápido Abaixo da Grade */}
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  disabled={salvandoDocumento}
                  onClick={() => handleSalvarComStatus(statusEmEdicao || 'finalizado')}
                  className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-xs font-black shadow-sm cursor-pointer transition active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Save size={15} className={salvandoDocumento ? 'animate-spin' : ''} />
                  <span>{salvandoDocumento ? 'Salvando Nuvem...' : `Salvar Fotos (${fotos.length})`}</span>
                </button>
              </div>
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

          {/* Tabela Oficial de Verificação (Telas Médias e Desktop) */}
          <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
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

          {/* Versão Otimizada para Celular (Visível em Telas Pequenas) */}
          <div className="md:hidden space-y-4">
            {(['Limpeza', 'Estrutura', 'Considerações finais'] as const).map(grupoNome => {
              const itensDoGrupo = PERGUNTAS_CONTAINER_OFICIAIS.filter(p => p.grupo === grupoNome);
              const grupoEn = itensDoGrupo[0]?.grupoEn || '';

              return (
                <div key={`mobile-grupo-${grupoNome}`} className="space-y-2.5">
                  <div className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-black text-xs uppercase tracking-wider">
                    {grupoNome} <span className="font-normal text-slate-400">({grupoEn})</span>
                  </div>

                  {itensDoGrupo.map(p => {
                    const resposta = respostasContainer[p.id];
                    const isSim = resposta === 'SIM';
                    const isNao = resposta === 'NÃO';

                    return (
                      <div
                        key={`mobile-check-${p.id}`}
                        className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 space-y-3 shadow-xs"
                      >
                        <div>
                          <strong className="block text-slate-900 dark:text-white text-xs font-bold leading-relaxed">
                            {p.textoPt}
                          </strong>
                          <small className="block text-slate-400 italic text-[11px] mt-0.5">
                            ({p.textoEn})
                          </small>
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => handleToggleRespostaContainer(p.id, 'SIM')}
                            className={`flex-1 min-h-[44px] py-2.5 px-3 rounded-xl font-black text-xs transition cursor-pointer flex items-center justify-center gap-1.5 ${
                              isSim
                                ? 'bg-slate-800 dark:bg-slate-700 text-white ring-2 ring-pink-500 shadow-xs'
                                : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 bg-white dark:bg-slate-900'
                            }`}
                          >
                            {isSim && <Check size={14} className="text-pink-400" />}
                            <span>SIM</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleRespostaContainer(p.id, 'NÃO')}
                            className={`flex-1 min-h-[44px] py-2.5 px-3 rounded-xl font-black text-xs transition cursor-pointer flex items-center justify-center gap-1.5 ${
                              isNao
                                ? 'bg-slate-800 dark:bg-slate-700 text-white ring-2 ring-pink-500 shadow-xs'
                                : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 bg-white dark:bg-slate-900'
                            }`}
                          >
                            {isNao && <Check size={14} className="text-pink-400" />}
                            <span>NÃO</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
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
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                  CONFERENTE
                </span>
                <span className="text-[10px] font-bold text-teal-600 dark:text-teal-400 bg-teal-500/10 px-2 py-0.5 rounded-full border border-teal-500/20">
                  Login Oficial
                </span>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  NOME <small className="text-slate-400 font-normal">/ Name (Preenchido Automaticamente)</small>
                </label>
                <input
                  type="text"
                  value={checkerName}
                  onChange={e => setCheckerName(e.target.value)}
                  placeholder="Nome do conferente oficial"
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

        {/* BOTÕES DE AÇÃO: EXPORTAR PDF / ENVIAR OUTLOOK / SALVAR */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-300 font-medium">
              <span className={`w-2 h-2 rounded-full ${assinaturaAtiva ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`}></span>
              Assinatura: <strong className="text-slate-900 dark:text-white truncate max-w-[150px] sm:max-w-none">{assinaturaAtiva?.fullName || 'Nenhuma vinculada'}</strong>
            </div>
            {assinaturaAtiva && (
              <button
                type="button"
                onClick={handleCopiarAssinaturaManual}
                className="text-xs px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition cursor-pointer flex items-center gap-1"
                title="Copiar imagem da assinatura digital para colar com Ctrl+V"
              >
                {assinaturaCopiada ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
                <span>{assinaturaCopiada ? 'Copiada!' : 'Copiar Assinatura'}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap items-center gap-2 w-full lg:w-auto">
            <button
              type="button"
              onClick={() => handleExportarPdfOficial()}
              disabled={gerandoPdf}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold hover:bg-rose-100 transition cursor-pointer disabled:opacity-50"
              title="Gerar e baixar o PDF oficial com papel timbrado da Capricornio Coffees e todas as páginas de fotos"
            >
              <Download size={15} />
              <span>{gerandoPdf ? 'Gerando PDF...' : 'Gerar PDF Oficial'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleVisualizarOuImprimirPdfOficial()}
              disabled={gerandoPdf}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer disabled:opacity-50"
              title="Visualizar e imprimir o PDF oficial timbrado no navegador"
            >
              <Printer size={15} />
              <span>Visualizar / Imprimir</span>
            </button>

            <button
              type="button"
              onClick={() => handleAbrirModalOutlook()}
              disabled={gerandoPdf}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition cursor-pointer disabled:opacity-50"
              title="Abre o Outlook com assunto e corpo prontos, baixa o PDF e copia a assinatura digital"
            >
              <Mail size={15} />
              <span>Enviar p/ Outlook</span>
            </button>

            <button
              type="button"
              disabled={salvandoDocumento}
              onClick={() => handleSalvarComStatus('rascunho')}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-[#342436] hover:bg-[#453047] text-pink-200 border border-pink-900/40 text-xs font-bold shadow-xs transition cursor-pointer active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
              title="Salvar alterações como Rascunho na aba Rascunhos"
            >
              <FileText size={15} className="text-pink-400" />
              <span>{salvandoDocumento ? 'Salvando...' : 'Salvar Rascunho'}</span>
            </button>

            <button
              type="button"
              disabled={salvandoDocumento}
              onClick={() => handleSalvarComStatus('finalizado')}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-md transition cursor-pointer active:scale-95 sm:col-span-2 lg:col-span-1 disabled:opacity-50 disabled:cursor-not-allowed"
              title="Finalizar este embarque e mover para a aba Finalizados"
            >
              <CheckCircle2 size={16} className={salvandoDocumento ? 'animate-spin' : ''} />
              <span>{salvandoDocumento ? 'Sincronizando Nuvem...' : 'Finalizar Embarque'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAbaSalvosAtiva('finalizados');
                setModalSalvosAberto(true);
              }}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-emerald-950/40 hover:bg-emerald-900/50 text-emerald-200 border border-emerald-800/40 text-xs font-bold shadow-xs transition cursor-pointer active:scale-95"
              title="Ver documentações finalizadas salvas"
            >
              <CheckCircle2 size={15} className="text-emerald-400" />
              <span>Ver Finalizados ({docsFinalizados.length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAbaSalvosAtiva('rascunhos');
                setModalSalvosAberto(true);
              }}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-purple-950/40 hover:bg-purple-900/50 text-purple-200 border border-purple-800/40 text-xs font-bold shadow-xs transition cursor-pointer active:scale-95 sm:col-span-2 lg:col-span-1"
              title="Ver rascunhos em andamento salvos"
            >
              <FolderArchive size={15} className="text-purple-400" />
              <span>Ver Rascunhos ({docsRascunhos.length})</span>
            </button>
          </div>
        </div>
      </form>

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

            <div className="flex flex-wrap items-center justify-end gap-2 pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={() => handleExportarPdfOficial(modalImpressao)}
                disabled={gerandoPdf}
                className="px-4 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-300 hover:bg-rose-100 text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Download size={14} />
                Baixar PDF Oficial
              </button>

              <button
                type="button"
                onClick={() => {
                  const doc = modalImpressao;
                  setModalImpressao(null);
                  handleAbrirModalOutlook(doc);
                }}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-2 cursor-pointer shadow-xs"
              >
                <Mail size={14} />
                Enviar p/ Outlook
              </button>

              <button
                type="button"
                onClick={() => handleVisualizarOuImprimirPdfOficial(modalImpressao)}
                disabled={gerandoPdf}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-2 cursor-pointer shadow-xs disabled:opacity-50"
              >
                <Printer size={14} />
                Visualizar / Imprimir PDF Timbrado
              </button>

              <button
                type="button"
                onClick={() => setModalImpressao(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL OFICIAL: ENVIAR PARA O OUTLOOK (CAPRIFLOW) */}
      {modalOutlookDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-3xl max-w-2xl w-full max-h-[92vh] overflow-y-auto p-6 md:p-8 space-y-5 shadow-2xl border border-slate-200 dark:border-slate-800">
            {/* Cabeçalho */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                  <Mail size={22} />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold flex items-center gap-2">
                    Enviar Checklist para o Outlook
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                      CapriFlow Oficial
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    O sistema baixa o PDF timbrado, copia a assinatura digital para a memória e abre seu Outlook pronto!
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOutlookDoc(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <X size={20} />
              </button>
            </div>

            {/* Resumo Rápido da Operação */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 text-xs">
              <div>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Referência</span>
                <strong className="font-mono text-slate-800 dark:text-slate-200">{modalOutlookDoc.reference || '-'}</strong>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Contêiner</span>
                <strong className="font-mono text-teal-600 dark:text-teal-400">{modalOutlookDoc.container || '-'}</strong>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Reserva (Booking)</span>
                <strong className="text-slate-800 dark:text-slate-200">{modalOutlookDoc.booking || '-'}</strong>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Fotos Anexas</span>
                <strong className="text-rose-600 dark:text-rose-400">
                  {modalOutlookDoc.photos?.length || 0} fotos
                </strong>
              </div>
            </div>

            {/* Campo de Destinatário com Seleção Automática do Sistema */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  E-mail do Cliente / Destinatário
                </label>
                <span className="text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold flex items-center gap-1">
                  Puxado do sistema
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <input
                    type="email"
                    list="lista-emails-sistema-global"
                    value={recipientEmailModal}
                    onChange={(e) => setRecipientEmailModal(e.target.value)}
                    placeholder="ex: traffic@capricorniocoffees.com.br ou selecione ao lado"
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-indigo-500 font-medium"
                  />
                  <datalist id="lista-emails-sistema-global">
                    {listaEmailsSistema.map((item, idx) => (
                      <option key={`dl-${item.email}-${idx}`} value={item.email}>
                        {item.label}
                      </option>
                    ))}
                  </datalist>
                </div>

                {/* Seletor dropdown com todos os e-mails categorizados do sistema */}
                <select
                  onChange={(e) => {
                    if (e.target.value) setRecipientEmailModal(e.target.value);
                  }}
                  value=""
                  className="text-xs font-semibold px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-indigo-500 cursor-pointer"
                  title="Selecionar e-mail cadastrado no sistema"
                >
                  <option value="">+ Puxar do Sistema...</option>
                  {Object.entries(
                    listaEmailsSistema.reduce((acc, curr) => {
                      if (!acc[curr.grupo]) acc[curr.grupo] = [];
                      acc[curr.grupo].push(curr);
                      return acc;
                    }, {} as Record<string, typeof listaEmailsSistema>)
                  ).map(([grupo, itens]) => (
                    <optgroup key={grupo} label={grupo}>
                      {itens.map((item, idx) => (
                        <option key={`opt-${item.email}-${idx}`} value={item.email}>
                          {item.email} ({item.label})
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              {/* Botões Rápidos (Pills) com os E-mails Mais Comuns do Sistema */}
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Opções Rápidas:
                </span>
                <button
                  type="button"
                  onClick={() => setRecipientEmailModal('traffic@capricorniocoffees.com.br')}
                  className={`text-[11px] px-2.5 py-1 rounded-lg border font-medium transition cursor-pointer ${
                    recipientEmailModal === 'traffic@capricorniocoffees.com.br'
                      ? 'bg-rose-50 border-rose-300 text-rose-700 dark:bg-rose-950 dark:border-rose-800 dark:text-rose-300 font-bold shadow-xs'
                      : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  🏢 traffic@capricorniocoffees.com.br
                </button>
                <button
                  type="button"
                  onClick={() => setRecipientEmailModal('export@capricorniocoffees.com.br')}
                  className={`text-[11px] px-2.5 py-1 rounded-lg border font-medium transition cursor-pointer ${
                    recipientEmailModal === 'export@capricorniocoffees.com.br'
                      ? 'bg-rose-50 border-rose-300 text-rose-700 dark:bg-rose-950 dark:border-rose-800 dark:text-rose-300 font-bold shadow-xs'
                      : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  🚢 export@capricorniocoffees.com.br
                </button>
                {user?.email && (
                  <button
                    type="button"
                    onClick={() => setRecipientEmailModal(user.email!)}
                    className={`text-[11px] px-2.5 py-1 rounded-lg border font-medium transition cursor-pointer ${
                      recipientEmailModal === user.email
                        ? 'bg-indigo-50 border-indigo-300 text-indigo-700 dark:bg-indigo-950 dark:border-indigo-800 dark:text-indigo-300 font-bold shadow-xs'
                        : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    👤 Meu E-mail ({user.email})
                  </button>
                )}
              </div>
            </div>

            {/* Card de Assinatura Digital do Usuário (Permite subir a do próprio usuário) */}
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/60 dark:bg-slate-950/40 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2 border-b border-slate-200/80 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 uppercase tracking-wider">
                    <FileCheck size={14} className="text-rose-500" />
                    Assinatura Digital Vinculada
                  </span>

                  {/* Seletor de Assinatura caso haja mais de uma cadastrada */}
                  {Object.keys(assinaturasMap).length > 1 && (
                    <select
                      value={selectedSigKey}
                      onChange={(e) => setSelectedSigKey(e.target.value)}
                      className="text-xs font-semibold px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-indigo-500 max-w-[220px]"
                      title="Selecione qual assinatura utilizar"
                    >
                      {Object.entries(assinaturasMap).map(([key, sig]) => (
                        <option key={key} value={key}>
                          {sig?.fullName || key} {sig?.roleDescription ? `(${sig.roleDescription})` : ''}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs cursor-pointer transition active:scale-95">
                    <Upload size={13} />
                    <span>{assinaturaAtiva ? 'Trocar Assinatura' : 'Subir Minha Assinatura'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleUploadAssinaturaModal}
                      className="hidden"
                    />
                  </label>

                  {assinaturaAtiva ? (
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <Check size={13} /> Pronta p/ Outlook
                    </span>
                  ) : (
                    <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 flex items-center gap-1">
                      Sem assinatura
                    </span>
                  )}
                </div>
              </div>

              {/* Preview da Assinatura ou Estado Vazio para upload */}
              {assinaturaAtiva ? (
                <>
                  <div className="bg-white rounded-xl p-2.5 border border-slate-200 dark:border-slate-800 shadow-xs max-w-md mx-auto">
                    <img
                      src={assinaturaAtiva.signatureUrl}
                      alt={`Assinatura de ${assinaturaAtiva?.fullName || ''}`}
                      className="w-full h-auto object-contain max-h-[110px] mx-auto rounded"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between text-[11px] text-slate-500 gap-2 pt-1">
                    <span>
                      Colaborador: <strong className="text-slate-800 dark:text-slate-200">{assinaturaAtiva?.fullName || ''}</strong>
                      {assinaturaAtiva.roleDescription && ` (${assinaturaAtiva.roleDescription})`}
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={handleCopiarAssinaturaManual}
                        className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 hover:underline font-bold cursor-pointer"
                      >
                        <Copy size={12} />
                        {assinaturaCopiada ? 'Assinatura Copiada!' : 'Copiar Apenas Assinatura (Ctrl+V)'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (selectedSigKey) {
                            const novoMapa = { ...assinaturasMap };
                            delete novoMapa[selectedSigKey];
                            setAssinaturasMap(novoMapa);
                            setSelectedSigKey('');
                            mostrarToast('Assinatura desvinculada.');
                          }
                        }}
                        className="text-[11px] text-rose-500 hover:text-rose-700 hover:underline cursor-pointer"
                        title="Remover esta assinatura"
                      >
                        Remover
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-5 text-center bg-white/60 dark:bg-slate-900/40">
                  <div className="w-10 h-10 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto mb-2">
                    <Upload size={18} />
                  </div>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Nenhuma assinatura digital vinculada
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-sm mx-auto mt-0.5 mb-3">
                    Clique em <strong>"Subir Minha Assinatura"</strong> acima para carregar o seu banner de assinatura oficial (PNG ou JPEG).
                  </p>
                </div>
              )}
            </div>

            {/* Dica de Utilização CapriFlow */}
            <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 text-amber-900 dark:text-amber-200 text-xs space-y-1">
              <strong className="flex items-center gap-1.5 font-bold">
                <Sparkles size={14} className="text-amber-600 dark:text-amber-400" />
                Como funciona o envio:
              </strong>
              <p className="text-[11px] leading-relaxed text-amber-800/90 dark:text-amber-300">
                1. Ao clicar em <strong>Abrir no Outlook</strong>, o CapriNexus <strong>baixa o PDF oficial padrão Capricornio</strong> automaticamente.<br />
                2. A <strong>assinatura digital é copiada para sua área de transferência</strong>.<br />
                3. Na janela do Outlook, basta <strong>anexar o PDF baixado</strong> e pressionar <strong>Ctrl+V</strong> para colar a assinatura no corpo da mensagem!
              </p>
            </div>

            {/* Ações Finais do Modal */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => handleExportarPdfOficial(modalOutlookDoc)}
                disabled={gerandoPdf}
                className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Download size={14} />
                Baixar Apenas PDF
              </button>

              <div className="flex flex-wrap items-center gap-2 justify-end">
                <button
                  type="button"
                  onClick={handleEnviarOutlookDesktop}
                  disabled={gerandoPdf}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                  title="Abrir no aplicativo de e-mail Desktop (mailto:)"
                >
                  <Send size={14} />
                  Outlook Desktop
                </button>

                <button
                  type="button"
                  onClick={handleEnviarOutlookWeb}
                  disabled={gerandoPdf}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black shadow-md flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
                  title="Abrir no Outlook Web (Office 365)"
                >
                  <ExternalLink size={15} />
                  {gerandoPdf ? 'Preparando...' : 'Abrir no Outlook Web 🚀'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE DOCUMENTOS SALVOS (RASCUNHOS E FINALIZADOS) */}
      {modalSalvosAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#18111e] dark:bg-[#120b17] border border-pink-950/60 rounded-3xl p-5 sm:p-7 shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col text-white space-y-4">
            {/* Cabeçalho do Modal */}
            <div className="flex items-center justify-between pb-3 border-b border-white/10 dark:border-pink-950/50">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-pink-500/10 text-pink-400 border border-pink-500/20">
                  <FolderArchive size={22} />
                </div>
                <div>
                  <h3 className="text-base font-black text-white flex items-center gap-2">
                    Documentos e Rascunhos Salvos
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-pink-500/20 text-pink-300 font-bold">
                      {documentos.length}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    Acesse e edite rascunhos em andamento ou consulte embarques finalizados
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setModalSalvosAberto(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                title="Fechar"
              >
                <X size={20} />
              </button>
            </div>

            {/* Abas Todos / Finalizados / Rascunhos e Campo de Busca */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div className="flex items-center gap-5 sm:gap-6 text-sm">
                <button
                  type="button"
                  onClick={() => setAbaSalvosAtiva('todos')}
                  className={`relative pb-1 transition cursor-pointer flex items-center gap-2 ${
                    abaSalvosAtiva === 'todos'
                      ? 'text-pink-500 font-bold'
                      : 'text-slate-400 hover:text-slate-200 font-semibold'
                  }`}
                >
                  <span>Todos</span>
                  {docsTodos.length > 0 && (
                    <span className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${
                      abaSalvosAtiva === 'todos' ? 'bg-pink-500/20 text-pink-300' : 'bg-white/10 text-slate-400'
                    }`}>
                      {docsTodos.length}
                    </span>
                  )}
                  {abaSalvosAtiva === 'todos' && (
                    <span className="absolute -bottom-[13px] left-0 right-0 h-0.5 bg-pink-500 rounded-full" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setAbaSalvosAtiva('finalizados')}
                  className={`relative pb-1 transition cursor-pointer flex items-center gap-2 ${
                    abaSalvosAtiva === 'finalizados'
                      ? 'text-pink-500 font-bold'
                      : 'text-slate-400 hover:text-slate-200 font-semibold'
                  }`}
                >
                  <span>Finalizados</span>
                  {docsFinalizados.length > 0 && (
                    <span className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${
                      abaSalvosAtiva === 'finalizados' ? 'bg-pink-500/20 text-pink-300' : 'bg-white/10 text-slate-400'
                    }`}>
                      {docsFinalizados.length}
                    </span>
                  )}
                  {abaSalvosAtiva === 'finalizados' && (
                    <span className="absolute -bottom-[13px] left-0 right-0 h-0.5 bg-pink-500 rounded-full" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setAbaSalvosAtiva('rascunhos')}
                  className={`relative pb-1 transition cursor-pointer flex items-center gap-2 ${
                    abaSalvosAtiva === 'rascunhos'
                      ? 'text-pink-500 font-bold'
                      : 'text-slate-400 hover:text-slate-200 font-semibold'
                  }`}
                >
                  <span>Rascunhos</span>
                  {docsRascunhos.length > 0 && (
                    <span className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${
                      abaSalvosAtiva === 'rascunhos' ? 'bg-pink-500/20 text-pink-300' : 'bg-white/10 text-slate-400'
                    }`}>
                      {docsRascunhos.length}
                    </span>
                  )}
                  {abaSalvosAtiva === 'rascunhos' && (
                    <span className="absolute -bottom-[13px] left-0 right-0 h-0.5 bg-pink-500 rounded-full" />
                  )}
                </button>
              </div>

              <div className="relative w-full sm:w-64">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={filtroBuscaSalvos}
                  onChange={e => setFiltroBuscaSalvos(e.target.value)}
                  placeholder="Buscar por contêiner, contrato, autor (ex: Beatriz)..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-pink-500"
                />
              </div>
            </div>

            {/* Lista de Registros Salvos com Scroll */}
            <div className="overflow-y-auto max-h-[58vh] pr-1 space-y-3">
              {docsFiltradosPorBusca.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs space-y-2">
                  {filtroBuscaSalvos
                    ? 'Nenhum documento encontrado com este filtro de busca.'
                    : `Nenhum documento ${abaSalvosAtiva === 'todos' ? 'salvo' : abaSalvosAtiva === 'rascunhos' ? 'em rascunho' : 'finalizado'} no momento.`}
                  {abaSalvosAtiva === 'rascunhos' && docsFinalizados.length > 0 && (
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => setAbaSalvosAtiva('finalizados')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-pink-500/20 text-pink-300 hover:bg-pink-500/30 font-bold transition text-xs cursor-pointer border border-pink-500/30 shadow-xs"
                      >
                        <FolderArchive size={14} />
                        <span>Verificar aba Finalizados ({docsFinalizados.length} registro(s))</span>
                      </button>
                    </div>
                  )}
                  {abaSalvosAtiva === 'finalizados' && docsRascunhos.length > 0 && (
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => setAbaSalvosAtiva('rascunhos')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-pink-500/20 text-pink-300 hover:bg-pink-500/30 font-bold transition text-xs cursor-pointer border border-pink-500/30 shadow-xs"
                      >
                        <FolderArchive size={14} />
                        <span>Verificar aba Rascunhos ({docsRascunhos.length} registro(s))</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                paginatedDocsSalvos.map(doc => {
                  const tituloCard = doc.contract || doc.reference || doc.container || 'Sem Identificação';
                  const isFinalizado = isDocumentoFinalizado(doc);
                  const isRascunho = !isFinalizado;
                  const autorDisplay = (doc as any).salvoPor || doc.checkerName || 'Equipe CapriNexus';

                  return (
                    <div
                      key={doc.id}
                      data-doc-id={doc.id}
                      onClick={() => handleAbrirDocumento(doc.id)}
                      className={`rounded-2xl border p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition shadow-xs cursor-pointer ${
                        docEmEdicaoId === doc.id
                          ? 'border-pink-500 bg-[#25192c] ring-1 ring-pink-500/30'
                          : 'border-[#332238] dark:border-pink-950/40 bg-[#1c1424] hover:border-[#633b6d] hover:bg-[#201529]'
                      }`}
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-black text-white text-base tracking-tight truncate">
                            {tituloCard}
                          </h4>
                          <span
                            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                              isFinalizado
                                ? 'bg-[#143224] text-[#4ade80] border border-[#1b4d35]'
                                : 'bg-[#3d192c] text-[#f472b6] border border-[#501e38]'
                            }`}
                          >
                            {isFinalizado ? 'Finalizado' : 'Rascunho'}
                          </span>
                          {docEmEdicaoId === doc.id && (
                            <span className="text-[10px] font-bold text-amber-300 bg-amber-500/20 px-2 py-0.5 rounded-full border border-amber-500/30">
                              ● Aberto no Formulário
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400 pb-1">
                          <span>Criado por: <strong className="text-slate-300">{doc.criadoPorNome || doc.uploadPorNome || doc.salvoPor || 'Usuário'}</strong></span>
                          {doc.pdfOrigemNome && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800 text-pink-300 font-mono text-[10px] border border-slate-700">
                              📄 {doc.pdfOrigemNome}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1 font-normal">
                          <span>Data Operação: <strong className="text-slate-300">{formatarDataBr(doc.date)}</strong></span>
                          {isFinalizado ? (
                            <>
                              <span>·</span>
                              <span className="text-emerald-400 font-semibold">
                                Finalizado em {formatarDataHoraBr(doc.dataFinalizacao || doc.criadoEm)}
                              </span>
                              {doc.finalizadoPor && (
                                <span className="text-slate-500 text-[11px]">({doc.finalizadoPor})</span>
                              )}
                            </>
                          ) : (
                            <>
                              <span>·</span>
                              {doc.dataLancamento ? (
                                <span className="text-amber-400 font-medium">
                                  Lançado em {formatarDataHoraBr(doc.dataLancamento)}
                                </span>
                              ) : (
                                <span className="text-pink-300 font-medium">
                                  Rascunho criado em {formatarDataHoraBr(doc.criadoEm || doc.dataCriacao)}
                                </span>
                              )}
                            </>
                          )}
                          {doc.atualizadoEm && (doc.atualizadoEm !== (doc.dataFinalizacao || doc.criadoEm)) && (
                            <>
                              <span>·</span>
                              <span className="text-slate-500 text-[11px]">
                                Atualizado em {formatarDataHoraBr(doc.atualizadoEm)}
                              </span>
                            </>
                          )}
                          {doc.precisaConferenciaData && (
                            <>
                              <span>·</span>
                              <span className="text-amber-300 bg-amber-500/20 px-1.5 py-0.5 rounded text-[10px] font-semibold border border-amber-500/30">
                                ⚠️ Conferir data
                              </span>
                            </>
                          )}
                          <span>·</span>
                          <span>{doc.movementType || 'Exit / Saída'}</span>
                          {doc.reference && (
                            <>
                              <span>·</span>
                              <span>Ref. {doc.reference}</span>
                            </>
                          )}
                          {doc.booking && (
                            <>
                              <span>·</span>
                              <span>Reserva {doc.booking}</span>
                            </>
                          )}
                          {doc.container && (
                            <>
                              <span>·</span>
                              <span className="text-cyan-300 font-mono">Contêiner {doc.container}</span>
                            </>
                          )}
                          {doc.truck && (
                            <>
                              <span>·</span>
                              <span>Placa <strong className="text-slate-200">{doc.truck}</strong></span>
                            </>
                          )}
                          {doc.driver && (
                            <>
                              <span>·</span>
                              <span>Motorista <strong className="text-slate-200">{doc.driver}</strong></span>
                            </>
                          )}
                          {doc.finalSeal && (
                            <>
                              <span>·</span>
                              <span>Lacre <strong className="text-emerald-400 font-mono">{doc.finalSeal}</strong></span>
                            </>
                          )}
                          {autorDisplay && (
                            <>
                              <span>·</span>
                              <span className="text-purple-300">Por {autorDisplay}</span>
                            </>
                          )}
                          {doc.photos && doc.photos.length > 0 && (
                            <>
                              <span>·</span>
                              <span className="text-pink-400 font-semibold">{doc.photos.length} foto(s)</span>
                            </>
                          )}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0 self-stretch sm:self-end md:self-center justify-end">
                        {isRascunho ? (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleAlternarStatusRapido(doc.id, 'finalizado'); }}
                            className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition cursor-pointer active:scale-95 flex items-center justify-center gap-1.5 shadow-xs"
                            title="Marcar este rascunho diretamente como Finalizado"
                          >
                            <CheckCircle2 size={14} />
                            <span>Finalizar</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleAlternarStatusRapido(doc.id, 'rascunho'); }}
                            className="flex-1 sm:flex-none px-3 py-2 rounded-xl bg-[#2e1d32] hover:bg-[#3d2743] text-pink-200 border border-pink-900/40 font-bold text-xs transition cursor-pointer active:scale-95 flex items-center justify-center gap-1.5 shadow-xs"
                            title="Reabrir este documento como rascunho em edição"
                          >
                            <RotateCcw size={13} className="text-pink-400" />
                            <span>Reabrir</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAbrirDocumento(doc.id);
                          }}
                          className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-[#2e1d32] hover:bg-[#3d2743] text-pink-100 font-bold text-xs transition cursor-pointer active:scale-95 border border-pink-900/30 flex items-center justify-center gap-1.5 shadow-xs"
                          title="Abrir este documento no formulário"
                        >
                          <FolderOpen size={14} className="text-pink-300" />
                          <span>Abrir</span>
                        </button>

                        {canDeleteDocumento && (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); prepararExclusao(doc.id); }}
                            className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-[#ffebee] hover:bg-[#ffcdd2] text-[#c62828] font-bold text-xs transition cursor-pointer active:scale-95 flex items-center justify-center gap-1.5 shadow-xs"
                            title="Excluir este documento"
                          >
                            <Trash2 size={14} />
                            <span>Excluir</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); handleExportarPdfOficial(doc.id); }}
                          disabled={gerandoPdf}
                          className="p-2 rounded-xl bg-[#2e1d32] hover:bg-[#3d2743] text-slate-300 hover:text-white transition cursor-pointer"
                          title="Baixar PDF Oficial Timbrado"
                        >
                          <Download size={14} />
                        </button>

                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); handleVisualizarOuImprimirPdfOficial(doc.id); }}
                          disabled={gerandoPdf}
                          className="p-2 rounded-xl bg-[#2e1d32] hover:bg-[#3d2743] text-slate-300 hover:text-white transition cursor-pointer"
                          title="Visualizar / Imprimir PDF Timbrado"
                        >
                          <Printer size={14} />
                        </button>

                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); handleAbrirModalOutlook(doc.id); }}
                          className="p-2 rounded-xl bg-indigo-900/60 hover:bg-indigo-800 text-indigo-200 transition cursor-pointer"
                          title="Enviar p/ Outlook"
                        >
                          <Mail size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Rodapé Oficial de Paginação do Modal */}
            <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
              <div className="flex items-center gap-3">
                <span>
                  Mostrando {docsFiltradosPorBusca.length === 0 ? 0 : (currentPageSalvos - 1) * pageSizeSalvos + 1}–{Math.min(currentPageSalvos * pageSizeSalvos, docsFiltradosPorBusca.length)} de {docsFiltradosPorBusca.length} registros
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px] font-semibold">
                  ● Mais recentes primeiro
                </span>
              </div>
              <div className="flex items-center gap-2">
                {totalPagesSalvos > 1 && (
                  <div className="flex items-center gap-1.5 mr-2">
                    <button
                      type="button"
                      onClick={() => setCurrentPageSalvos(p => Math.max(1, p - 1))}
                      disabled={currentPageSalvos === 1}
                      className="p-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-white disabled:opacity-40 disabled:cursor-not-allowed transition"
                      title="Página Anterior"
                    >
                      <ChevronLeft size={14} />
                    </button>
                    <span className="text-[11px] px-2 font-bold text-pink-300">
                      {currentPageSalvos} / {totalPagesSalvos}
                    </span>
                    <button
                      type="button"
                      onClick={() => setCurrentPageSalvos(p => Math.min(totalPagesSalvos, p + 1))}
                      disabled={currentPageSalvos >= totalPagesSalvos}
                      className="p-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-white disabled:opacity-40 disabled:cursor-not-allowed transition"
                      title="Próxima Página"
                    >
                      <ChevronRight size={14} />
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setModalSalvosAberto(false)}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold transition cursor-pointer"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL VISUALIZADOR DE PDF IMPORTADO (DESKTOP E MOBILE) */}
      {modalVisualizadorPdf && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-xs">
          <div className="bg-slate-900 text-white rounded-3xl max-w-4xl w-full max-h-[95vh] flex flex-col border border-slate-700 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-950/70">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileText size={18} className="text-pink-400 shrink-0" />
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-white truncate" title={modalVisualizadorPdf.nome}>
                    {modalVisualizadorPdf.nome}
                  </h3>
                  <span className="text-[10px] text-slate-400">
                    {modalVisualizadorPdf.scanned ? 'Documento Digitalizado (Imagem Escaneada)' : 'Documento Eletrônico (Texto Selecionável)'}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={modalVisualizadorPdf.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1 transition"
                  title="Abrir em nova aba do navegador"
                >
                  <ExternalLink size={13} />
                  <span className="hidden sm:inline">Nova Aba</span>
                </a>
                <a
                  href={modalVisualizadorPdf.url}
                  download={modalVisualizadorPdf.nome}
                  className="px-2.5 py-1.5 rounded-xl bg-pink-900/60 hover:bg-pink-800 text-pink-200 text-xs font-bold flex items-center gap-1 transition"
                  title="Baixar arquivo PDF"
                >
                  <Download size={13} />
                  <span className="hidden sm:inline">Baixar</span>
                </a>
                <button
                  type="button"
                  onClick={() => setModalVisualizadorPdf(null)}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                  title="Fechar"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="flex-1 p-2 sm:p-4 bg-slate-950/80 min-h-[350px] sm:min-h-[500px] flex flex-col items-center justify-center">
              <iframe
                src={modalVisualizadorPdf.url}
                title={modalVisualizadorPdf.nome}
                className="w-full h-[55vh] sm:h-[70vh] rounded-2xl border border-slate-800 bg-white"
              />
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE CONFIRMAÇÃO DE EXCLUSÃO DE FOTOGRAFIA */}
      {fotoParaExcluir && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 animate-in zoom-in-95 space-y-4">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <Trash2 size={20} />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Excluir Fotografia?
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Tem certeza que deseja apagar a <strong>Foto {fotoParaExcluir.index + 1} de {fotos.length}</strong>? Esta ação removerá a imagem da documentação de embarque.
                </p>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setFotoParaExcluir(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 border border-slate-200 dark:border-slate-700 shadow-2xs transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmarExclusaoFoto}
                className="px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider text-white bg-rose-600 hover:bg-rose-500 shadow-xs transition active:scale-95 cursor-pointer"
              >
                Sim, Apagar Foto
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL VISUALIZADOR AMPLIADO DE FOTO (ZOOM / TELA CHEIA) */}
      {fotoAmpliadaModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/90 backdrop-blur-md animate-in fade-in"
          onClick={e => {
            if (e.target === e.currentTarget) setFotoAmpliadaModal(null);
          }}
        >
          <div className="relative max-w-5xl w-full max-h-[94vh] bg-slate-950 rounded-3xl border border-slate-800 shadow-2xl overflow-hidden flex flex-col">
            {/* Topo do Visualizador */}
            <div className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-white shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="px-2.5 py-0.5 rounded-full bg-pink-500/20 text-pink-300 border border-pink-500/30 text-xs font-bold shrink-0">
                  Foto {fotoAmpliadaModal.index + 1} de {fotos.length}
                </span>
                <span className="text-xs text-slate-300 truncate">
                  {fotoAmpliadaModal.foto.descricao || `Evidência Fotográfica ${fotoAmpliadaModal.index + 1}`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSalvarFotoNoDispositivo(fotoAmpliadaModal.foto, fotoAmpliadaModal.index)}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                  title="Baixar ou salvar foto no dispositivo"
                >
                  <Download size={14} />
                  <span className="hidden sm:inline">Salvar / Baixar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFotoAmpliadaModal(null)}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                  title="Fechar visualizador"
                  aria-label="Fechar visualizador"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Imagem Ampliada com Rolagem e Zoom Natural */}
            <div className="flex-1 overflow-auto p-2 sm:p-4 flex items-center justify-center min-h-[300px] bg-black/60 relative select-none">
              {/* Botão Foto Anterior */}
              {fotos.length > 1 && (
                <button
                  type="button"
                  disabled={fotoAmpliadaModal.index === 0}
                  onClick={e => {
                    e.stopPropagation();
                    const prevIdx = fotoAmpliadaModal.index - 1;
                    if (prevIdx >= 0) {
                      setFotoAmpliadaModal({ foto: fotos[prevIdx], index: prevIdx });
                    }
                  }}
                  className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-slate-900/80 hover:bg-slate-900 text-white border border-white/20 shadow-lg disabled:opacity-20 disabled:cursor-not-allowed cursor-pointer transition z-10"
                  title="Foto anterior"
                  aria-label="Foto anterior"
                >
                  <ChevronLeft size={20} />
                </button>
              )}

              <img
                src={fotoAmpliadaModal.foto.url}
                alt={fotoAmpliadaModal.foto.descricao || `Foto ${fotoAmpliadaModal.index + 1}`}
                className="max-w-full max-h-[82vh] object-contain rounded-2xl select-none"
              />

              {/* Botão Foto Próxima */}
              {fotos.length > 1 && (
                <button
                  type="button"
                  disabled={fotoAmpliadaModal.index === fotos.length - 1}
                  onClick={e => {
                    e.stopPropagation();
                    const nextIdx = fotoAmpliadaModal.index + 1;
                    if (nextIdx < fotos.length) {
                      setFotoAmpliadaModal({ foto: fotos[nextIdx], index: nextIdx });
                    }
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-slate-900/80 hover:bg-slate-900 text-white border border-white/20 shadow-lg disabled:opacity-20 disabled:cursor-not-allowed cursor-pointer transition z-10"
                  title="Próxima foto"
                  aria-label="Próxima foto"
                >
                  <ChevronRight size={20} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE CONFIRMAÇÃO DE EXCLUSÃO */}
      {docParaExcluir && (
        <ConfirmDeleteModal
          isOpen={!!docParaExcluir}
          onClose={() => setDocParaExcluir(null)}
          onConfirm={async (motivo) => {
            try {
              setIsDeletingDoc(true);
              await onExcluirDocumento(docParaExcluir.id, motivo);
              if (docEmEdicaoId === docParaExcluir.id) {
                handleLimparFormulario();
              }
              setDocParaExcluir(null);
            } finally {
              setIsDeletingDoc(false);
            }
          }}
          title="Excluir Documento de Embarque"
          itemDescription={docParaExcluir.titulo}
          impactWarning="Esta operação executará a exclusão lógica segura na nuvem com rastreabilidade completa. Os históricos e os registros operacionais vinculados serão preservados."
          customAlert={
            docParaExcluir.vinculoAviso ? (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
                <strong>Vínculo com Pátio detectado:</strong> {docParaExcluir.vinculoAviso}
              </div>
            ) : undefined
          }
          isLoading={isDeletingDoc}
        />
      )}
      {toastMensagem && (
        <div className="fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-sm w-[90%] sm:w-auto p-3.5 rounded-2xl bg-slate-900/95 dark:bg-slate-900/95 text-white shadow-2xl border border-slate-700 text-xs font-bold flex items-center gap-2.5 backdrop-blur-md pointer-events-none animate-in fade-in duration-150">
          <CheckCircle2 size={18} className="text-emerald-400 shrink-0" />
          <span className="truncate">{toastMensagem}</span>
        </div>
      )}
    </div>
  );
};

export const DocumentacaoEmbarqueTab = React.memo(DocumentacaoEmbarqueTabComponent);

