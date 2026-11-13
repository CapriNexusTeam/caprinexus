import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  ClipboardCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Camera,
  Truck,
  FileText,
  Scale,
  Warehouse,
  Sparkles,
  Trash2,
  ZoomIn,
  X,
  Upload,
  Link as LinkIcon,
  Video,
  AlertCircle,
  Plus,
  Check,
  Lock,
  BookOpen,
  Edit3,
  RotateCcw,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import {
  PerfilAcessoChecklist,
  VeiculoPatio,
  RegistroChecklistAcesso,
  FotoEvidencia,
  RespostaChecklist,
  ItemChecklistConfig,
  CadastroMotoristaHistorico,
  CategoriaFotoPortaria,
  isOperacaoContainer
} from '../types';
import { CHECKLIST_CONFIGS_BY_ROLE } from '../constants';
import { CadastrarEntradaModal } from '../components/CadastrarEntradaModal';
import { ManualPortariaModal } from '../components/ManualPortariaModal';
import { cn } from '../../../utils/cn';

interface ChecklistsAcessoTabProps {
  veiculos: VeiculoPatio[];
  checklistsSalvos: RegistroChecklistAcesso[];
  acessoAtivo: PerfilAcessoChecklist;
  onSelecionarAcesso: (acesso: PerfilAcessoChecklist) => void;
  onSalvarChecklist: (registro: RegistroChecklistAcesso) => void;
  veiculoPreSelecionado?: VeiculoPatio | null;
  apenasAcesso?: PerfilAcessoChecklist;
  allowedAcessos?: PerfilAcessoChecklist[];
  onAdicionarVeiculo?: (veiculo: VeiculoPatio) => void;
  motoristasHistorico?: CadastroMotoristaHistorico[];
  onRegistrarMotorista?: (motorista: CadastroMotoristaHistorico) => void;
}

const ACESSOS_LISTA: Array<{
  id: PerfilAcessoChecklist;
  label: string;
  setor: string;
  icon: any;
}> = [
  { id: 'portaria', label: 'Portaria', setor: 'Entrada e Condições Externas', icon: Truck },
  { id: 'balanca', label: 'Balança', setor: 'Pesagens e Liberação', icon: Scale },
  { id: 'armazem', label: 'Armazém', setor: 'Doca, Contêiner e Movimentação', icon: Warehouse },
  { id: 'qualidade', label: 'Qualidade', setor: 'Classificação e Validação', icon: Sparkles },
  { id: 'logistica', label: 'Logística', setor: 'Documentação e Embarcador', icon: FileText }
];

export const CATEGORIAS_FOTOS_PORTARIA: Array<{
  id: CategoriaFotoPortaria;
  label: string;
  desc: string;
}> = [
  { id: 'frente', label: '1. Frente do caminhão', desc: 'Frente do veículo e placa dianteira legíveis' },
  { id: 'traseira', label: '2. Traseira do caminhão', desc: 'Traseira do caminhão e placa traseira visíveis' },
  { id: 'lateral_direita', label: '3. Lateral direita', desc: 'Visão lateral direita da carroceria ou tanque' },
  { id: 'lateral_esquerda', label: '4. Lateral esquerda', desc: 'Visão lateral esquerda da carroceria ou tanque' },
  { id: 'tanque', label: '5. Tanque', desc: 'Tanque de combustível e integridade' },
  { id: 'outros', label: '6. Outros', desc: 'Lacre, pneus, cabine ou evidências gerais' }
];

// Comprime imagem para Base64 ultraleve visando persistência segura no LocalStorage e nuvem (Firestore)
const comprimirImagemBase64 = (file: File): Promise<string> => {
  return new Promise((resolve) => {
    try {
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          URL.revokeObjectURL(objectUrl);
          let width = img.width;
          let height = img.height;
          // Resolução máxima de 720px para fotos ultraleves (~35KB-55KB) garantindo sincronização no Firestore
          const maxDim = 720;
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
            resolve(canvas.toDataURL('image/jpeg', 0.60));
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

export const ChecklistsAcessoTab: React.FC<ChecklistsAcessoTabProps> = ({
  veiculos,
  checklistsSalvos,
  acessoAtivo,
  onSelecionarAcesso,
  onSalvarChecklist,
  veiculoPreSelecionado,
  apenasAcesso,
  allowedAcessos,
  onAdicionarVeiculo,
  motoristasHistorico = [],
  onRegistrarMotorista
}) => {
  const acessoEfetivo: PerfilAcessoChecklist = useMemo(() => {
    const normalizar = (val: string | undefined): PerfilAcessoChecklist => {
      if (!val) return 'portaria';
      const clean = String(val).toLowerCase().replace('patio_checklist_', '').trim();
      if (clean === 'operacao') return 'armazem';
      if (['portaria', 'balanca', 'armazem', 'qualidade', 'logistica'].includes(clean)) {
        return clean as PerfilAcessoChecklist;
      }
      return 'portaria';
    };

    if (apenasAcesso) return normalizar(apenasAcesso);
    if (allowedAcessos && allowedAcessos.length === 1) return normalizar(allowedAcessos[0]);
    if (allowedAcessos && allowedAcessos.length > 0) {
      const normAtivo = normalizar(acessoAtivo);
      const normAllowed = allowedAcessos.map(normalizar);
      if (!normAllowed.includes(normAtivo)) {
        return normAllowed[0];
      }
      return normAtivo;
    }
    return normalizar(acessoAtivo);
  }, [apenasAcesso, allowedAcessos, acessoAtivo]);

  const configAtual = CHECKLIST_CONFIGS_BY_ROLE[acessoEfetivo] || CHECKLIST_CONFIGS_BY_ROLE['portaria'];

  const [modalEntradaAberto, setModalEntradaAberto] = useState(false);
  const [modalManualAberto, setModalManualAberto] = useState(false);

  // Estado do formulário
  const [checklistEmEdicaoId, setChecklistEmEdicaoId] = useState<string | null>(null);
  const [veiculoId, setVeiculoId] = useState<string>(veiculoPreSelecionado?.id || '');
  const [placaManual, setPlacaManual] = useState<string>(veiculoPreSelecionado?.placa || '');
  const [motoristaManual, setMotoristaManual] = useState<string>(veiculoPreSelecionado?.motorista || '');
  const [responsavel, setResponsavel] = useState<string>('Operador Local');
  const [respostas, setRespostas] = useState<Record<string, RespostaChecklist>>({});
  const [observacaoGeral, setObservacaoGeral] = useState<string>('');
  const [fotosLocais, setFotosLocais] = useState<FotoEvidencia[]>([]);
  const [filtroHistorico, setFiltroHistorico] = useState<string>('todos');

  // Carregar checklist existente para atualização
  const handleCarregarParaEdicao = (reg: RegistroChecklistAcesso) => {
    setChecklistEmEdicaoId(reg.id);
    setVeiculoId(reg.veiculoId || '');
    setPlacaManual(reg.placa || '');
    setMotoristaManual(reg.motorista || '');
    setResponsavel(reg.responsavel || 'Operador Local');
    setRespostas(reg.respostas || {});
    setObservacaoGeral(reg.observacaoGeral || '');
    setFotosLocais(reg.fotos || []);
    setErroValidacao('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Cancelar atualização
  const handleCancelarEdicao = () => {
    setChecklistEmEdicaoId(null);
    setVeiculoId('');
    setPlacaManual('');
    setMotoristaManual('');
    setResponsavel('Operador Local');
    setRespostas({});
    setObservacaoGeral('');
    setFotosLocais([]);
    setErroValidacao('');
  };

  // Input de link rápido para item específico
  const [linkModalItem, setLinkModalItem] = useState<{ id: string; titulo: string } | null>(null);
  const [linkInputUrl, setLinkInputUrl] = useState<string>('');

  // Câmera ao vivo
  const [cameraAberta, setCameraAberta] = useState<boolean>(false);
  const [cameraItemAlvo, setCameraItemAlvo] = useState<{ id: string; titulo: string } | null>(null);
  const [cameraErro, setCameraErro] = useState<string>('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement | null>(null);
  const [itemUploadAlvo, setItemUploadAlvo] = useState<string | null>(null);

  // Zoom / Lightbox
  const [fotoZoom, setFotoZoom] = useState<FotoEvidencia | null>(null);

  // Mensagem de validação
  const [erroValidacao, setErroValidacao] = useState<string>('');

  // Sincronização em tempo real quando um veículo for pré-selecionado na fila do Pátio
  useEffect(() => {
    if (veiculoPreSelecionado) {
      setVeiculoId(veiculoPreSelecionado.id);
      setPlacaManual(veiculoPreSelecionado.placa);
      setMotoristaManual(veiculoPreSelecionado.motorista);

      const checklistExistente = checklistsSalvos.find(
        c => (c.veiculoId === veiculoPreSelecionado.id || c.placa === veiculoPreSelecionado.placa) && c.acesso === acessoEfetivo
      );
      if (checklistExistente) {
        setChecklistEmEdicaoId(checklistExistente.id);
        setResponsavel(checklistExistente.responsavel || 'Operador Local');
        setRespostas(checklistExistente.respostas || {});
        setObservacaoGeral(checklistExistente.observacaoGeral || '');
        const fotosIniciais = [...(checklistExistente.fotos || [])];
        if (veiculoPreSelecionado.fotos) {
          veiculoPreSelecionado.fotos.forEach(fv => {
            if (!fotosIniciais.some(fi => fi.id === fv.id)) {
              fotosIniciais.push(fv);
            }
          });
        }
        setFotosLocais(fotosIniciais);
      } else {
        setChecklistEmEdicaoId(null);
        setRespostas({});
        setObservacaoGeral('');
        setFotosLocais(veiculoPreSelecionado.fotos || []);
      }
    }
  }, [veiculoPreSelecionado, acessoEfetivo, checklistsSalvos]);

  // Ao selecionar um veículo da fila
  const handleSelecionarVeiculo = (id: string) => {
    setVeiculoId(id);
    const encontrado = veiculos.find(v => v.id === id);
    if (encontrado) {
      setPlacaManual(encontrado.placa);
      setMotoristaManual(encontrado.motorista);

      // Se já existir um checklist salvo para este veículo neste acesso, carrega para atualização
      const checklistExistente = checklistsSalvos.find(c => (c.veiculoId === id || c.placa === encontrado.placa) && c.acesso === acessoEfetivo);
      if (checklistExistente) {
        setChecklistEmEdicaoId(checklistExistente.id);
        setResponsavel(checklistExistente.responsavel || 'Operador Local');
        setRespostas(checklistExistente.respostas || {});
        setObservacaoGeral(checklistExistente.observacaoGeral || '');
        const fotosIniciais = [...(checklistExistente.fotos || [])];
        if (encontrado.fotos) {
          encontrado.fotos.forEach(fv => {
            if (!fotosIniciais.some(fi => fi.id === fv.id)) {
              fotosIniciais.push(fv);
            }
          });
        }
        setFotosLocais(fotosIniciais);
      } else {
        setChecklistEmEdicaoId(null);
        setRespostas({});
        setObservacaoGeral('');
        setFotosLocais(encontrado.fotos || []);
      }
    } else {
      setChecklistEmEdicaoId(null);
      setRespostas({});
      setObservacaoGeral('');
      setFotosLocais([]);
    }
  };

  // Ao confirmar nova entrada direta pelo checklist
  const handleConfirmarEntrada = (novoVeiculo: VeiculoPatio, motoristaInfo: CadastroMotoristaHistorico) => {
    if (onAdicionarVeiculo) {
      onAdicionarVeiculo(novoVeiculo);
    }
    if (onRegistrarMotorista) {
      onRegistrarMotorista(motoristaInfo);
    }
    // Auto-vincula imediatamente ao checklist atual
    setVeiculoId(novoVeiculo.id);
    setPlacaManual(novoVeiculo.placa);
    setMotoristaManual(novoVeiculo.motorista);
    setModalEntradaAberto(false);
  };

  // Alteração de resposta de item booleano
  const handleToggleRespostaBoolean = (item: ItemChecklistConfig, aprovado: boolean) => {
    setRespostas(prev => ({
      ...prev,
      [item.id]: {
        ...prev[item.id],
        aprovado,
        valorTexto: aprovado ? 'Sim' : 'Não'
      }
    }));
  };

  // Alteração de resposta de item select
  const handleSelectResposta = (item: ItemChecklistConfig, valor: string) => {
    // Determinar se conta como aprovado
    let aprovado = true;
    if (valor === 'Pendente') {
      aprovado = false;
    } else if (item.bloqueante && valor === 'Não') {
      aprovado = false;
    }

    setRespostas(prev => ({
      ...prev,
      [item.id]: {
        ...prev[item.id],
        aprovado,
        valorTexto: valor
      }
    }));
  };

  // Alteração de resposta de item texto
  const handleTextResposta = (item: ItemChecklistConfig, texto: string) => {
    setRespostas(prev => ({
      ...prev,
      [item.id]: {
        ...prev[item.id],
        aprovado: true,
        valorTexto: texto
      }
    }));
  };

  // Abrir câmera: no celular/tablet, prioriza a câmera nativa do aparelho para foco nítido e compatibilidade universal
  const abrirCamera = async (itemId: string, titulo: string) => {
    setCameraItemAlvo({ id: itemId, titulo });
    setCameraErro('');

    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || window.innerWidth < 768;

    // Em celulares ou se o navegador não permitir WebRTC (ex: HTTP local), aciona a câmera nativa do aparelho
    if (isMobile || !navigator.mediaDevices?.getUserMedia) {
      if (nativeCameraInputRef.current) {
        nativeCameraInputRef.current.click();
        return;
      }
    }

    // No desktop: abre webcam ao vivo se disponível
    setCameraAberta(true);
    try {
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
      console.warn('Erro ao abrir câmera desktop, acionando seletor de câmera nativa:', err);
      setCameraAberta(false);
      // Fallback: se falhar webcam, chama o input nativo
      if (nativeCameraInputRef.current) {
        nativeCameraInputRef.current.click();
      }
    }
  };

  // Fechar câmera
  const fecharCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraAberta(false);
    setCameraItemAlvo(null);
    setCameraErro('');
  };

  // Helper para extrair categoria ou dados de item
  const extrairInfoItem = (id: string, tituloPadrao: string) => {
    if (id.startsWith('portaria_cat_')) {
      const catId = id.replace('portaria_cat_', '') as CategoriaFotoPortaria;
      const catConfig = CATEGORIAS_FOTOS_PORTARIA.find(c => c.id === catId);
      return {
        categoria: catId,
        tipo: catId,
        titulo: catConfig ? catConfig.label : tituloPadrao
      };
    }
    return {
      categoria: undefined,
      tipo: 'inspecao',
      titulo: tituloPadrao
    };
  };

  // Capturar foto da câmera ao vivo
  const capturarFotoCamera = () => {
    if (!videoRef.current || !cameraItemAlvo) return;
    const video = videoRef.current;
    if (!video.videoWidth || !video.videoHeight) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);

    const info = extrairInfoItem(cameraItemAlvo.id, cameraItemAlvo.titulo);

    const novaFoto: FotoEvidencia = {
      id: `foto_${cameraItemAlvo.id}_${Date.now()}`,
      tipo: info.tipo,
      categoria: info.categoria,
      url: dataUrl,
      descricao: `${info.titulo} - ${new Date().toLocaleTimeString('pt-BR')}`,
      data: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    };

    adicionarFotoAoItem(cameraItemAlvo.id, novaFoto);
    fecharCamera();
  };

  // Disparar input de arquivo para item específico
  const abrirUploadArquivo = (itemId: string) => {
    setItemUploadAlvo(itemId);
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  // Tratar arquivos selecionados
  const handleArquivosSelecionados = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !itemUploadAlvo) return;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        const base64 = await comprimirImagemBase64(file);
        const itemConfig = configAtual.itens.find(it => it.id === itemUploadAlvo);
        const info = extrairInfoItem(itemUploadAlvo, itemConfig?.texto || 'Evidência Fotográfica');

        const novaFoto: FotoEvidencia = {
          id: `foto_${itemUploadAlvo}_${Date.now()}_${i}`,
          tipo: info.tipo,
          categoria: info.categoria,
          url: base64,
          descricao: `${info.titulo} (${file.name})`,
          data: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
        };
        adicionarFotoAoItem(itemUploadAlvo, novaFoto);
      } catch (err) {
        console.error('Erro ao processar imagem:', err);
      }
    }

    e.target.value = '';
    setItemUploadAlvo(null);
  };

  // Tratar câmera nativa mobile
  const handleCameraNativaFoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !cameraItemAlvo) return;

    const file = files[0];
    try {
      const base64 = await comprimirImagemBase64(file);
      const info = extrairInfoItem(cameraItemAlvo.id, cameraItemAlvo.titulo);

      const novaFoto: FotoEvidencia = {
        id: `foto_${cameraItemAlvo.id}_${Date.now()}`,
        tipo: info.tipo,
        categoria: info.categoria,
        url: base64,
        descricao: `${info.titulo} (Captura mobile)`,
        data: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
      };
      adicionarFotoAoItem(cameraItemAlvo.id, novaFoto);
      fecharCamera();
    } catch (err) {
      console.error('Erro na câmera nativa:', err);
    }
    e.target.value = '';
  };

  // Adicionar foto ao item
  const adicionarFotoAoItem = (itemId: string, foto: FotoEvidencia) => {
    if (itemId === 'geral' || itemId.startsWith('portaria_cat_')) {
      setFotosLocais(prev => [...prev, foto]);
      return;
    }

    setRespostas(prev => {
      const respAtual = prev[itemId] || { aprovado: true };
      const fotosAtuais = respAtual.fotos || [];
      return {
        ...prev,
        [itemId]: {
          ...respAtual,
          aprovado: respAtual.aprovado !== undefined ? respAtual.aprovado : true,
          fotos: [...fotosAtuais, foto]
        }
      };
    });
  };

  // Remover foto de um item
  const removerFotoDoItem = (itemId: string, fotoId: string) => {
    if (itemId === 'geral' || itemId.startsWith('portaria_cat_')) {
      setFotosLocais(prev => prev.filter(f => f.id !== fotoId));
      return;
    }

    setRespostas(prev => {
      const respAtual = prev[itemId];
      if (!respAtual) return prev;
      return {
        ...prev,
        [itemId]: {
          ...respAtual,
          fotos: (respAtual.fotos || []).filter(f => f.id !== fotoId)
        }
      };
    });
  };

  // Confirmar adição de link
  const handleConfirmarLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkModalItem || !linkInputUrl.trim()) return;

    const info = extrairInfoItem(linkModalItem.id, linkModalItem.titulo);

    const novaFoto: FotoEvidencia = {
      id: `foto_link_${linkModalItem.id}_${Date.now()}`,
      tipo: info.tipo,
      categoria: info.categoria,
      url: linkInputUrl.trim(),
      descricao: `${info.titulo} (Link externo)`,
      data: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    };

    adicionarFotoAoItem(linkModalItem.id, novaFoto);
    setLinkModalItem(null);
    setLinkInputUrl('');
  };

  // Identificação do veículo selecionado e regras condicionais por tipo de operação
  const veiculoSelecionado = useMemo(() => {
    return (
      veiculos.find(
        v => v.id === veiculoId || (placaManual && v.placa.toUpperCase() === placaManual.toUpperCase())
      ) || null
    );
  }, [veiculos, veiculoId, placaManual]);

  const operacaoAtual = veiculoSelecionado?.operacao;
  const isContainer = isOperacaoContainer(operacaoAtual);
  const isRecebimentoOuMercadoInterno =
    operacaoAtual === 'Recebimento Próprio' ||
    operacaoAtual === 'Recebimento Terceiros' ||
    operacaoAtual === 'Expedição Mercado Interno';

  // Itens exibidos no checklist oficial do setor
  const itensExibidos = useMemo(() => {
    return configAtual.itens;
  }, [configAtual.itens]);

  // Verificação de itens bloqueantes reprovados
  const bloqueanteReprovado = useMemo(() => {
    return itensExibidos.some(item => {
      if (item.bloqueante && respostas[item.id] && respostas[item.id].aprovado === false) {
        return true;
      }
      return false;
    });
  }, [itensExibidos, respostas]);

  // Verificação de itens que exigem fotos pendentes
  const itensComFotoPendente = useMemo(() => {
    // Portaria nunca exige fotos obrigatórias na Expedição de Contêiner
    if (acessoEfetivo === 'portaria' && isContainer) {
      return [];
    }
    return itensExibidos.filter(item => {
      if (!item.exigeFoto) return false;
      const resp = respostas[item.id];
      return !resp || !resp.fotos || resp.fotos.length === 0;
    });
  }, [acessoEfetivo, isContainer, itensExibidos, respostas]);

  // Contagem de itens preenchidos
  const totalRespondidos = useMemo(() => {
    return itensExibidos.filter(item => {
      const r = respostas[item.id];
      if (!r) return false;
      if (item.exigeFoto && (!r.fotos || r.fotos.length === 0)) return false;
      if (item.tipoResposta === 'text') return (r.valorTexto || '').trim().length > 0;
      return r.aprovado !== undefined || (r.valorTexto || '').trim().length > 0;
    }).length;
  }, [itensExibidos, respostas]);

  // Salvar checklist
  const handleSalvar = (e: React.FormEvent) => {
    e.preventDefault();
    setErroValidacao('');

    if (!placaManual.trim()) {
      setErroValidacao('Informe a placa do veículo.');
      return;
    }
    if (!responsavel.trim()) {
      setErroValidacao('Informe o nome do responsável pelo checklist.');
      return;
    }

    // Validar se há itens obrigatórios com foto faltando
    if (itensComFotoPendente.length > 0) {
      setErroValidacao(
        `Existem ${itensComFotoPendente.length} item(ns) com foto obrigatória pendente: ${itensComFotoPendente
          .map(i => i.texto)
          .join(', ')}.`
      );
      return;
    }

    // Coletar todas as fotos de todos os itens + fotos gerais
    const todasFotos: FotoEvidencia[] = [...fotosLocais];
    Object.values(respostas).forEach(resp => {
      if (resp.fotos && resp.fotos.length > 0) {
        todasFotos.push(...resp.fotos);
      }
    });

    const agora = new Date();
    const registro: RegistroChecklistAcesso = {
      id: checklistEmEdicaoId || `chk_${acessoEfetivo}_${Date.now()}`,
      acesso: acessoEfetivo,
      veiculoId: veiculoId || undefined,
      placa: placaManual.trim().toUpperCase(),
      motorista: motoristaManual.trim() || undefined,
      data: agora.toISOString().slice(0, 10),
      responsavel: responsavel.trim(),
      respostas,
      bloqueanteReprovado,
      concluido: totalRespondidos >= itensExibidos.filter(i => i.obrigatorio).length,
      observacaoGeral: observacaoGeral.trim() || undefined,
      fotos: todasFotos,
      criadoEm: checklistEmEdicaoId ? (checklistsSalvos.find(c => c.id === checklistEmEdicaoId)?.criadoEm || agora.toISOString()) : agora.toISOString()
    };

    onSalvarChecklist(registro);

    // Limpar campos
    setChecklistEmEdicaoId(null);
    setRespostas({});
    setObservacaoGeral('');
    setFotosLocais([]);
    setErroValidacao('');
    if (acessoEfetivo === 'portaria') {
      setVeiculoId('');
      setPlacaManual('');
      setMotoristaManual('');
    }
  };

  // Histórico filtrado para o acesso selecionado
  const historicoFiltrado = useMemo(() => {
    return checklistsSalvos
      .filter(c => c.acesso === acessoEfetivo)
      .filter(c => {
        if (filtroHistorico === 'aprovados') return !c.bloqueanteReprovado;
        if (filtroHistorico === 'reprovados') return c.bloqueanteReprovado;
        return true;
      })
      .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
  }, [checklistsSalvos, acessoEfetivo, filtroHistorico]);

  const [currentPageHistorico, setCurrentPageHistorico] = useState(1);
  const pageSizeHistorico = 12;

  useEffect(() => {
    setCurrentPageHistorico(1);
  }, [acessoEfetivo, filtroHistorico]);

  const totalPagesHistorico = Math.ceil(historicoFiltrado.length / pageSizeHistorico) || 1;
  const paginatedHistorico = useMemo(() => {
    const start = (currentPageHistorico - 1) * pageSizeHistorico;
    return historicoFiltrado.slice(start, start + pageSizeHistorico);
  }, [historicoFiltrado, currentPageHistorico, pageSizeHistorico]);

  return (
    <div className="space-y-6">
      {/* Hidden File Inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleArquivosSelecionados}
        className="hidden"
      />
      <input
        ref={nativeCameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleCameraNativaFoto}
        className="hidden"
      />

      {/* Seletor de Acessos Operacionais Separados (apenas se houver mais de um acesso disponível) */}
      {(!apenasAcesso && (!allowedAcessos || allowedAcessos.length > 1)) && (
        <div className="grid gap-3 grid-cols-2 md:grid-cols-5">
          {ACESSOS_LISTA.filter(a => {
            if (allowedAcessos && allowedAcessos.length > 0) return allowedAcessos.includes(a.id);
            return true;
          }).map(acesso => {
            const isAtivo = acessoEfetivo === acesso.id;
            const Icon = acesso.icon;
            const totalSalvos = checklistsSalvos.filter(c => c.acesso === acesso.id).length;

            return (
              <button
                key={acesso.id}
                type="button"
                onClick={() => onSelecionarAcesso(acesso.id)}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer relative overflow-hidden ${
                  isAtivo
                    ? 'border-teal-500 bg-teal-600 text-white shadow-md ring-2 ring-teal-500/30'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-teal-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <Icon size={22} className={isAtivo ? 'text-white' : 'text-teal-600 dark:text-teal-400'} />
                  <span
                    className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                      isAtivo ? 'bg-teal-700 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                    }`}
                  >
                    {totalSalvos} salvos
                  </span>
                </div>

                <h4 className={`mt-3 text-sm font-black tracking-tight ${isAtivo ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
                  {acesso.label}
                </h4>
                <p className={`text-[11px] mt-0.5 truncate ${isAtivo ? 'text-teal-100' : 'text-slate-400'}`}>
                  {acesso.setor}
                </p>
              </button>
            );
          })}
        </div>
      )}

      {/* Cabeçalho do Checklist Ativo */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-xl font-black text-slate-900 dark:text-white">
              {configAtual.subtitulo}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {configAtual.descricao}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setModalManualAberto(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition cursor-pointer border border-slate-200 dark:border-slate-700"
              title="Abrir Manual Rápido da Portaria"
            >
              <BookOpen size={15} className="text-teal-500" />
              Manual da Portaria
            </button>
            {/* Botão Primário: Nova Entrada no Pátio (Padrão Oficial CapriNexus com animação pulsante) */}
            <button
              type="button"
              onClick={() => setModalEntradaAberto(true)}
              className="animate-portaria-pulse inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow-md shadow-teal-600/30 ring-2 ring-teal-400/60 hover:ring-teal-400 transition-all duration-150 cursor-pointer select-none active:scale-95 border border-teal-500/30"
              title="Registrar Nova Entrada no Pátio"
              aria-label="Registrar Nova Entrada no Pátio"
            >
              <Plus size={16} className="shrink-0" />
              <span>Nova Entrada no Pátio</span>
            </button>
            {bloqueanteReprovado && (
              <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-bold animate-pulse">
                <AlertTriangle size={15} />
                Item bloqueante reprovado impede liberação
              </div>
            )}
            {itensComFotoPendente.length > 0 && (
              <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-900 text-amber-700 dark:text-amber-300 text-xs font-bold">
                <Camera size={15} />
                {itensComFotoPendente.length} foto(s) obrigatória(s) pendente(s)
              </div>
            )}
          </div>
        </div>

        {/* ESTADO INICIAL BLOQUEADO / DESATIVADO DA PORTARIA */}
        {acessoEfetivo === 'portaria' && !checklistEmEdicaoId && !veiculoId && !veiculoPreSelecionado && !placaManual.trim() ? (
          <div className="mt-6 p-8 sm:p-12 rounded-3xl border-2 border-dashed border-slate-300 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 text-center relative overflow-hidden">
            <div className="max-w-md mx-auto space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto border border-amber-500/20 shadow-inner">
                <Lock size={26} />
              </div>

              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-300 dark:border-slate-700">
                <Lock size={11} />
                <span>Etapa Bloqueada · Aguardando Entrada</span>
              </div>

              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                Nenhum veículo em conferência
              </h3>

              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Nenhum veículo em conferência. Clique em <strong>"Nova Entrada no Pátio"</strong> ou selecione um caminhão da fila para iniciar o checklist.
              </p>

              {/* Botão Primário no Centro do Card (Padrão Oficial CapriNexus com animação pulsante) */}
              <div className="pt-2 pb-1 flex justify-center">
                <button
                  type="button"
                  onClick={() => setModalEntradaAberto(true)}
                  className="animate-portaria-pulse inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-bold shadow-md shadow-teal-600/30 ring-2 ring-teal-400/60 hover:ring-teal-400 transition-all duration-150 cursor-pointer select-none active:scale-95 border border-teal-500/30"
                  aria-label="Registrar Nova Entrada no Pátio"
                >
                  <Plus size={18} className="shrink-0" />
                  <span>Nova Entrada no Pátio</span>
                </button>
              </div>

              {/* Fila rápida de caminhões aguardando na portaria */}
              {veiculos.filter(v => v.status === 'Portaria' && !v.bloqueado).length > 0 && (
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 text-left">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-2 text-center">
                    Ou selecione um caminhão aguardando na Portaria:
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {veiculos
                      .filter(v => v.status === 'Portaria' && !v.bloqueado)
                      .slice(0, 4)
                      .map(v => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => handleSelecionarVeiculo(v.id)}
                          className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-teal-500 bg-white dark:bg-slate-800/80 text-left transition cursor-pointer flex items-center justify-between group shadow-xs"
                        >
                          <div>
                            <span className="font-mono font-black text-xs text-slate-900 dark:text-white group-hover:text-teal-400">
                              {v.placa}
                            </span>
                            <span className="text-[11px] text-slate-400 block truncate">
                              {v.motorista} ({v.operacao})
                            </span>
                          </div>
                          <ChevronRight size={16} className="text-slate-400 group-hover:text-teal-400 transition-transform group-hover:translate-x-0.5" />
                        </button>
                      ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Formulário de Preenchimento Desbloqueado */
          <form onSubmit={handleSalvar} className="mt-6 space-y-6">
          {/* Alerta de Modo de Atualização */}
          {checklistEmEdicaoId && (
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs font-bold flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-2">
                <Edit3 size={18} className="text-amber-600 dark:text-amber-400 shrink-0" />
                <span>Modo de Atualização: alterando dados do checklist do veículo <strong className="font-mono text-sm">{placaManual}</strong></span>
              </div>
              <button
                type="button"
                onClick={handleCancelarEdicao}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold transition cursor-pointer self-start sm:self-auto"
              >
                <RotateCcw size={13} />
                Cancelar Atualização
              </button>
            </div>
          )}

          {/* Mensagem de Erro de Validação */}
          {erroValidacao && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-bold flex items-center gap-2">
              <AlertCircle size={18} className="shrink-0" />
              <span>{erroValidacao}</span>
            </div>
          )}

          {/* Vínculo de Veículo e Responsável */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Vincular Veículo do Pátio
              </label>
              <select
                value={veiculoId}
                onChange={e => handleSelecionarVeiculo(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
              >
                <option value="">Selecione da fila ou digite abaixo</option>
                {veiculos.map(v => (
                  <option key={v.id} value={v.id}>
                    {v.placa} · {v.motorista} ({v.operacao})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Placa do Veículo *
              </label>
              <input
                type="text"
                required
                placeholder="ABC1D23"
                value={placaManual}
                onChange={e => setPlacaManual(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono font-bold uppercase"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Responsável pelo Checklist *
              </label>
              <input
                type="text"
                required
                placeholder="Nome do conferente / operador"
                value={responsavel}
                onChange={e => setResponsavel(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>
          </div>

          {/* Lista de Itens do Checklist */}
          <div className="space-y-4">

            {itensExibidos.map((item, idx) => {
              const resp = respostas[item.id];
              const fotosDoItem = resp?.fotos || [];
              const temFotos = fotosDoItem.length > 0;
              const isReprovado = resp?.aprovado === false;
              const isAprovado = resp?.aprovado === true;

              return (
                <div
                  key={item.id}
                  className={`p-4 rounded-2xl border transition-all ${
                    isReprovado && item.bloqueante
                      ? 'border-rose-300 dark:border-rose-900 bg-rose-50/40 dark:bg-rose-950/20'
                      : isAprovado
                      ? 'border-emerald-200 dark:border-emerald-900/40 bg-emerald-50/15 dark:bg-emerald-950/10'
                      : item.exigeFoto && !temFotos
                      ? 'border-amber-200 dark:border-amber-900/40 bg-amber-50/10 dark:bg-amber-950/5'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                  }`}
                >
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                    {/* Descrição e Metadados do Item */}
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold shrink-0 flex items-center justify-center leading-none select-none">
                          {idx + 1}
                        </span>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                          {item.texto}
                        </h4>

                        {item.bloqueante && (
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300">
                            Bloqueante
                          </span>
                        )}

                        {item.exigeFoto && (
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 flex items-center gap-1">
                            <Camera size={11} />
                            Exige Foto
                          </span>
                        )}

                        {item.obrigatorio && (
                          <span className="text-[10px] font-bold text-slate-400">
                            · Obrigatório
                          </span>
                        )}
                      </div>

                      {item.orientacao && (
                        <p className="text-xs text-slate-400 mt-1 pl-7">
                          {item.orientacao}
                        </p>
                      )}
                    </div>

                    {/* Controles de Resposta Baseado no Tipo */}
                    <div className="shrink-0 pl-7 md:pl-0">
                      {/* Tipo: Select */}
                      {item.tipoResposta === 'select' && item.opcoes && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {item.opcoes.map(opcao => {
                            const isSelected = resp?.valorTexto === opcao;
                            const isOpcaoPendente = opcao === 'Pendente';
                            const isOpcaoNao = opcao === 'Não';

                            return (
                              <button
                                key={opcao}
                                type="button"
                                onClick={() => handleSelectResposta(item, opcao)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                  isSelected
                                    ? isOpcaoPendente || (item.bloqueante && isOpcaoNao)
                                      ? 'bg-rose-600 text-white shadow-xs'
                                      : 'bg-teal-600 text-white shadow-xs'
                                    : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                }`}
                              >
                                {opcao}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* Tipo: Boolean */}
                      {(!item.tipoResposta || item.tipoResposta === 'boolean') && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleToggleRespostaBoolean(item, true)}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                              isAprovado
                                ? 'bg-emerald-600 text-white shadow-xs'
                                : 'border border-slate-200 dark:border-slate-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            <CheckCircle2 size={15} />
                            Sim / Conforme
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleRespostaBoolean(item, false)}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                              isReprovado
                                ? 'bg-rose-600 text-white shadow-xs'
                                : 'border border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            <XCircle size={15} />
                            Não / Não Conforme
                          </button>
                        </div>
                      )}

                      {/* Tipo: Text */}
                      {item.tipoResposta === 'text' && (
                        <input
                          type="text"
                          placeholder="Digite a observação..."
                          value={resp?.valorTexto || ''}
                          onChange={e => handleTextResposta(item, e.target.value)}
                          className="w-full md:w-64 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                        />
                      )}
                    </div>
                  </div>

                  {/* SLOT EXCLUSIVO DE FOTO PARA ITENS QUE EXIGEM FOTO */}
                  {item.exigeFoto && (
                    <div className="mt-3.5 pt-3 border-t border-slate-100 dark:border-slate-800 pl-0 md:pl-7">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-[11px] font-bold px-2.5 py-1 rounded-lg flex items-center gap-1.5 ${
                              temFotos
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                            }`}
                          >
                            {temFotos ? (
                              <>
                                <Check size={13} />
                                {fotosDoItem.length} foto(s) registrada(s)
                              </>
                            ) : (
                              <>
                                <AlertTriangle size={13} />
                                Foto obrigatória pendente
                              </>
                            )}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            Evidência fotográfica para este item
                          </span>
                        </div>

                        {/* Botões de Ação de Foto para o Item */}
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => abrirCamera(item.id, item.texto)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition cursor-pointer"
                          >
                            <Camera size={14} />
                            Tirar Foto
                          </button>

                          <button
                            type="button"
                            onClick={() => abrirUploadArquivo(item.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold transition cursor-pointer"
                          >
                            <Upload size={14} />
                            Galeria / Arquivo
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setLinkModalItem({ id: item.id, titulo: item.texto });
                              setLinkInputUrl('');
                            }}
                            className="p-1.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-700 transition cursor-pointer"
                            title="Inserir link URL"
                          >
                            <LinkIcon size={14} />
                          </button>
                        </div>
                      </div>

                      {/* Miniaturas de Fotos do Item */}
                      {temFotos && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2 pt-2">
                          {fotosDoItem.map(f => (
                            <div
                              key={f.id}
                              className="relative group rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 aspect-video bg-slate-950"
                            >
                              <img
                                src={f.url}
                                alt={f.descricao}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                              />

                              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setFotoZoom(f)}
                                  className="p-1.5 rounded-lg bg-white/80 hover:bg-white text-slate-900 transition"
                                  title="Visualizar em tamanho real"
                                >
                                  <ZoomIn size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removerFotoDoItem(item.id, f.id)}
                                  className="p-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white transition"
                                  title="Remover foto"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Fotografias da Portaria por Categoria OU Galeria Geral de Evidências */}
          {acessoEfetivo === 'portaria' ? (
            isContainer ? (
              /* Expedição de Container: Banner de Dispensa de Fotos na Portaria */
              <div className="p-5 rounded-2xl border border-teal-200 dark:border-teal-800 bg-teal-50/40 dark:bg-teal-950/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-2xs">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
                    <CheckCircle2 size={22} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-teal-600 text-white">
                        Expedição de Container
                      </span>
                      <span className="text-xs font-black text-teal-950 dark:text-teal-200">
                        Dispensa de Fotos na Portaria
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      A Portaria não exige fotos nesta etapa. A conferência completa, checklist e fotos obrigatórias serão cumpridos pelo Armazém.
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-bold text-teal-700 dark:text-teal-300 bg-teal-100/70 dark:bg-teal-900/40 px-3 py-1.5 rounded-xl shrink-0">
                  Responsabilidade transferida ao Armazém
                </span>
              </div>
            ) : (
              /* Recebimento de Café e Expedição Mercado Interno: 6 Categorias Fotográficas */
              <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20 space-y-4 shadow-2xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200/80 dark:border-slate-800">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-teal-600 text-white">
                        Portaria · {operacaoAtual || 'Recebimento e Expedição'}
                      </span>
                      <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
                        <Camera size={15} className="text-teal-600" />
                        Fotografias da Portaria (6 Categorias Operacionais)
                      </h4>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Inclusão de fotos habilitada após o cadastro. Organize as evidências fotográficas por categoria.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 bg-white dark:bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700">
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                      Categorias com fotos:
                    </span>
                    <span className="text-xs font-black text-teal-600 dark:text-teal-400">
                      {CATEGORIAS_FOTOS_PORTARIA.filter(cat =>
                        fotosLocais.some(f => f.categoria === cat.id || f.tipo === cat.id)
                      ).length}{' '}
                      de 6
                    </span>
                  </div>
                </div>

                {/* Grid das 6 Categorias */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {CATEGORIAS_FOTOS_PORTARIA.map(cat => {
                    const fotosDaCategoria = fotosLocais.filter(
                      f => f.categoria === cat.id || f.tipo === cat.id
                    );
                    const temFotos = fotosDaCategoria.length > 0;

                    return (
                      <div
                        key={cat.id}
                        className={`p-3.5 rounded-2xl border transition-all ${
                          temFotos
                            ? 'border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-900 shadow-2xs'
                            : 'border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900/60'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <h5 className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5 truncate">
                              <Camera size={14} className={temFotos ? 'text-emerald-600' : 'text-slate-400'} />
                              {cat.label}
                            </h5>
                            <p className="text-[11px] text-slate-400 mt-0.5 truncate">{cat.desc}</p>
                          </div>

                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0 flex items-center gap-1 ${
                              temFotos
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-black'
                                : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                            }`}
                          >
                            {temFotos ? (
                              <>
                                <Check size={11} strokeWidth={3} />
                                {fotosDaCategoria.length} foto(s)
                              </>
                            ) : (
                              'Disponível'
                            )}
                          </span>
                        </div>

                        {/* Botões de Ação da Categoria */}
                        <div className="flex items-center gap-1.5 mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                          <button
                            type="button"
                            onClick={() => abrirCamera(`portaria_cat_${cat.id}`, cat.label)}
                            className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition cursor-pointer"
                            title="Tirar foto com câmera"
                          >
                            <Camera size={13} />
                            Foto
                          </button>
                          <button
                            type="button"
                            onClick={() => abrirUploadArquivo(`portaria_cat_${cat.id}`)}
                            className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold transition cursor-pointer"
                            title="Selecionar da galeria ou arquivo"
                          >
                            <Upload size={13} />
                            Galeria
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setLinkModalItem({ id: `portaria_cat_${cat.id}`, titulo: cat.label });
                              setLinkInputUrl('');
                            }}
                            className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 transition cursor-pointer"
                            title="Inserir link URL"
                          >
                            <LinkIcon size={13} />
                          </button>
                        </div>

                        {/* Miniaturas de Fotos Anexadas nesta Categoria */}
                        {temFotos && (
                          <div className="grid grid-cols-3 gap-1.5 mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                            {fotosDaCategoria.map(f => (
                              <div
                                key={f.id}
                                className="relative group rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 aspect-video bg-slate-950"
                              >
                                <img
                                  src={f.url}
                                  alt={f.descricao}
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                />
                                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => setFotoZoom(f)}
                                    className="p-1 rounded bg-white/80 hover:bg-white text-slate-900 transition cursor-pointer"
                                    title="Visualizar em tamanho real"
                                  >
                                    <ZoomIn size={12} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => removerFotoDoItem('geral', f.id)}
                                    className="p-1 rounded bg-rose-600 hover:bg-rose-700 text-white transition cursor-pointer"
                                    title="Remover foto"
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )
          ) : (
            /* Registro de Fotos Gerais para os Demais Acessos (Balança, Armazém, Qualidade, Logística) */
            <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
                    <Camera size={16} className="text-teal-600" />
                    Galeria Geral de Evidências do Setor
                  </h4>
                  <p className="text-xs text-slate-400 mt-0.5">{configAtual.dicaFotos}</p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => abrirCamera('geral', `Evidência Geral - ${configAtual.titulo}`)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition cursor-pointer"
                  >
                    <Camera size={14} />
                    Câmera
                  </button>
                  <button
                    type="button"
                    onClick={() => abrirUploadArquivo('geral')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold transition cursor-pointer"
                  >
                    <Upload size={14} />
                    Galeria
                  </button>
                </div>
              </div>

              {fotosLocais.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2 pt-2">
                  {fotosLocais.map(f => (
                    <div
                      key={f.id}
                      className="relative group rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 aspect-video bg-slate-950"
                    >
                      <img
                        src={f.url}
                        alt={f.descricao}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => setFotoZoom(f)}
                          className="p-1.5 rounded-lg bg-white/80 hover:bg-white text-slate-900 transition"
                        >
                          <ZoomIn size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => removerFotoDoItem('geral', f.id)}
                          className="p-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white transition"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Observações Gerais */}
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Observações e Ocorrências da Etapa
            </label>
            <textarea
              rows={2}
              placeholder="Descreva desvios encontrados, justificativas ou detalhes da inspeção..."
              value={observacaoGeral}
              onChange={e => setObservacaoGeral(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
            />
          </div>

          {/* Botão de Salvar Checklist */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <span className="text-xs text-slate-400">
              {totalRespondidos} de {itensExibidos.length} itens respondidos.
              {itensComFotoPendente.length > 0 && (
                <span className="text-amber-500 font-bold ml-2">
                  ({itensComFotoPendente.length} foto(s) obrigatória(s) pendente(s))
                </span>
              )}
            </span>

            <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
              {bloqueanteReprovado ? (
                <button
                  type="submit"
                  disabled={!placaManual.trim() || !responsavel.trim() || itensComFotoPendente.length > 0}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-black shadow-sm transition cursor-pointer"
                >
                  <AlertTriangle size={16} />
                  Bloquear Entrada / Enviar para Pátio Externo
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!placaManual.trim() || !responsavel.trim() || itensComFotoPendente.length > 0}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black shadow-sm transition cursor-pointer"
                >
                  <CheckCircle2 size={16} />
                  {checklistEmEdicaoId
                    ? 'Atualizar Checklist'
                    : acessoEfetivo === 'portaria'
                    ? isContainer
                      ? 'Liberar Entrada e Encaminhar para o Armazém ➔'
                      : 'Liberar Entrada e Encaminhar para Balança ➔'
                    : 'Salvar e Concluir Checklist ➔'}
                </button>
              )}
            </div>
          </div>
        </form>
        )}
      </div>

      {/* Histórico de Checklists Salvos deste Acesso */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
            <ClipboardCheck size={18} className="text-teal-600" />
            Registros Recentes de Checklists ({configAtual.titulo})
          </h3>

          <select
            value={filtroHistorico}
            onChange={e => setFiltroHistorico(e.target.value)}
            className="text-xs py-1.5 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            <option value="todos">Todos</option>
            <option value="aprovados">Aprovados</option>
            <option value="reprovados">Com Itens Reprovados</option>
          </select>
        </div>

        <div className="mt-4 space-y-3">
          {historicoFiltrado.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              Nenhum checklist registrado localmente para o acesso {configAtual.titulo}.
            </div>
          ) : (
            paginatedHistorico.map(reg => (
              <div
                key={reg.id}
                className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 hover:bg-slate-50/50 dark:hover:bg-slate-800/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-black text-sm text-slate-900 dark:text-white">
                      {reg.placa}
                    </span>
                    <span
                      className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                        reg.bloqueanteReprovado
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      }`}
                    >
                      {reg.bloqueanteReprovado ? 'Não Conforme / Bloqueado' : 'Conforme / Aprovado'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Responsável: {reg.responsavel} · Data:{' '}
                    {new Date(`${reg.data}T12:00:00`).toLocaleDateString('pt-BR')} às{' '}
                    {new Date(reg.criadoEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                  </p>
                  {reg.observacaoGeral && (
                    <p className="text-xs text-slate-400 mt-1 italic">
                      Obs: "{reg.observacaoGeral}"
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCarregarParaEdicao(reg)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-teal-500/40 bg-teal-50 dark:bg-teal-950/40 hover:bg-teal-100 dark:hover:bg-teal-900/50 text-teal-700 dark:text-teal-300 text-xs font-bold transition cursor-pointer shadow-xs"
                    title="Carregar respostas para atualização deste checklist"
                  >
                    <Edit3 size={13} />
                    Atualizar
                  </button>

                  <span className="text-xs text-slate-400">
                    {reg.fotos.length} foto(s) anexada(s)
                  </span>

                  {reg.fotos.length > 0 && (
                    <div className="flex items-center -space-x-2">
                      {reg.fotos.slice(0, 3).map((f, i) => (
                        <button
                          key={f.id || i}
                          type="button"
                          onClick={() => setFotoZoom(f)}
                          className="w-8 h-8 rounded-lg overflow-hidden border-2 border-white dark:border-slate-900 cursor-pointer hover:scale-110 transition-transform"
                        >
                          <img src={f.url} alt="Foto" className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Rodapé Oficial de Paginação */}
        {historicoFiltrado.length > 0 && (
          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
            <span>
              Mostrando {(currentPageHistorico - 1) * pageSizeHistorico + 1}–{Math.min(currentPageHistorico * pageSizeHistorico, historicoFiltrado.length)} de {historicoFiltrado.length} registros
            </span>

            {totalPagesHistorico > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCurrentPageHistorico(p => Math.max(1, p - 1))}
                  disabled={currentPageHistorico === 1}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-700 transition"
                  title="Página Anterior"
                >
                  <ChevronLeft size={14} />
                </button>
                <span className="text-[11px] px-2 font-bold text-teal-600 dark:text-teal-400">
                  {currentPageHistorico} / {totalPagesHistorico}
                </span>
                <button
                  type="button"
                  onClick={() => setCurrentPageHistorico(p => Math.min(totalPagesHistorico, p + 1))}
                  disabled={currentPageHistorico >= totalPagesHistorico}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-700 transition"
                  title="Próxima Página"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* MODAL CÂMERA AO VIVO */}
      {cameraAberta && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs">
          <div className="bg-slate-900 text-white rounded-3xl max-w-xl w-full overflow-hidden border border-slate-700 shadow-2xl flex flex-col">
            <div className="flex items-center justify-between p-4 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Video size={18} className="text-teal-400" />
                <h3 className="text-sm font-black truncate">
                  {cameraItemAlvo?.titulo || 'Captura de Evidência'}
                </h3>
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
                  <AlertTriangle size={32} className="text-amber-400" />
                  <p className="text-xs text-slate-300 max-w-xs">{cameraErro}</p>
                  <button
                    type="button"
                    onClick={() => {
                      if (nativeCameraInputRef.current) nativeCameraInputRef.current.click();
                    }}
                    className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold"
                  >
                    Abrir Câmera do Celular
                  </button>
                </div>
              )}
            </div>

            <div className="p-4 bg-slate-950 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  if (nativeCameraInputRef.current) nativeCameraInputRef.current.click();
                }}
                className="px-3 py-2 rounded-xl border border-slate-700 text-xs font-bold text-slate-300 hover:bg-slate-800"
              >
                Câmera do Aparelho
              </button>

              <button
                type="button"
                onClick={capturarFotoCamera}
                disabled={!!cameraErro}
                className="px-6 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white text-xs font-black shadow-lg flex items-center gap-2 cursor-pointer"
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

      {/* MODAL INSERÇÃO DE LINK URL */}
      {linkModalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <form
            onSubmit={handleConfirmarLink}
            className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 border border-slate-200 dark:border-slate-800 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <LinkIcon size={16} className="text-teal-600" />
                Vincular URL de Imagem
              </h3>
              <button
                type="button"
                onClick={() => setLinkModalItem(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X size={16} />
              </button>
            </div>

            <p className="text-xs text-slate-500">
              Item: <strong>{linkModalItem.titulo}</strong>
            </p>

            <input
              type="url"
              required
              placeholder="https://exemplo.com/foto.jpg"
              value={linkInputUrl}
              onChange={e => setLinkInputUrl(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
            />

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setLinkModalItem(null)}
                className="px-3 py-2 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold"
              >
                Anexar Foto
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL ZOOM / LIGHTBOX */}
      {fotoZoom && (
        <div
          onClick={() => setFotoZoom(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-sm cursor-zoom-out"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="relative max-w-4xl max-h-[90vh] bg-slate-950 rounded-2xl overflow-hidden border border-slate-800 shadow-2xl flex flex-col"
          >
            <div className="flex items-center justify-between p-3 bg-slate-900/80 border-b border-slate-800 text-white">
              <span className="text-xs font-bold truncate max-w-md">
                {fotoZoom.descricao} · {fotoZoom.data}
              </span>
              <button
                type="button"
                onClick={() => setFotoZoom(null)}
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex items-center justify-center overflow-auto p-2 max-h-[80vh]">
              <img
                src={fotoZoom.url}
                alt={fotoZoom.descricao}
                className="max-h-[75vh] w-auto object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}

      {/* Modal: Nova Entrada no Pátio Integrada */}
      {modalEntradaAberto && (
        <CadastrarEntradaModal
          isOpen={modalEntradaAberto}
          onClose={() => setModalEntradaAberto(false)}
          motoristasHistorico={motoristasHistorico}
          onConfirmar={handleConfirmarEntrada}
          placaInicial={placaManual}
        />
      )}

      {/* Modal: Manual Rápido da Portaria */}
      <ManualPortariaModal
        isOpen={modalManualAberto}
        onClose={() => setModalManualAberto(false)}
      />
    </div>
  );
};
