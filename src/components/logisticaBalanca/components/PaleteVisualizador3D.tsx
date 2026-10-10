// src/components/logisticaBalanca/components/PaleteVisualizador3D.tsx
// Visualizador 3D Realista e Interativo de Paletes e Cargas de Café (Padrão Capricornio Coffees)

import React, { useEffect, useRef, useState, useMemo } from 'react';
import * as THREE from 'three';
import { 
  RotateCcw, 
  Eye, 
  Maximize2, 
  Layers, 
  Sliders, 
  Box as BoxIcon, 
  Info,
  CheckCircle2,
  AlertTriangle,
  ZoomIn,
  ZoomOut,
  RotateCw
} from 'lucide-react';

export interface PaleteVisualizador3DProps {
  tipo: 30 | 60;
  isVacuo: boolean;
  totalVolumes: number;
  capacidadePalete: number;
  camadas: number;
  alturaMetros: number;
  pesoTotalKg: number;
  palletWidth?: number;  // 1.20 m
  palletLength?: number; // 1.00 m
  palletHeight?: number; // 0.13 m
  palletWeight?: number; // 25 kg
  titulo?: string;
  badgeStatus?: string;
  vacuumUnitWeight?: 10 | 12;
}

export const PaleteVisualizador3D: React.FC<PaleteVisualizador3DProps> = ({
  tipo,
  isVacuo,
  totalVolumes,
  capacidadePalete,
  camadas,
  alturaMetros,
  pesoTotalKg,
  palletWidth = 1.20,
  palletLength = 1.00,
  palletHeight = 0.13,
  palletWeight = 25,
  titulo = 'Esquema de Empilhamento',
  badgeStatus
}) => {
  const mountRef = useRef<HTMLDivElement>(null);

  // Estados de controle interativo
  const [camadaAtivaFiltro, setCamadaAtivaFiltro] = useState<number>(camadas);
  const [mostrarFantasmas, setMostrarFantasmas] = useState(true);
  const [mostrarCotas, setMostrarCotas] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [anguloAtual, setAnguloAtual] = useState<'iso' | 'topo' | 'frente' | 'lateral'>('iso');

  // Atualiza a camada ativa se o cálculo alterar a quantidade de camadas
  useEffect(() => {
    setCamadaAtivaFiltro(camadas);
  }, [camadas]);

  // Refs internas de animação e Three.js
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const groupCargaRef = useRef<THREE.Group | null>(null);
  const groupCotasRef = useRef<THREE.Group | null>(null);

  // Estado dos controles manuais de rotação (Orbit manual robusto sem dependência externa)
  const isDraggingRef = useRef(false);
  const previousMousePositionRef = useRef({ x: 0, y: 0 });
  const cameraRotationRef = useRef({ theta: Math.PI / 4, phi: Math.PI / 6, radius: 2.8 });

  // Criação da textura procedural de madeira de pinus/eucalipto para o palete real
  const woodTexture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      // Fundo madeira tratada
      ctx.fillStyle = '#caa373';
      ctx.fillRect(0, 0, 512, 512);

      // Veios sutis de madeira
      ctx.strokeStyle = '#b68c5b';
      ctx.lineWidth = 2;
      for (let i = 0; i < 40; i++) {
        const y = Math.random() * 512;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(170, y + (Math.random() * 30 - 15), 340, y + (Math.random() * 30 - 15), 512, y);
        ctx.stroke();
      }

      // Nós da madeira
      for (let k = 0; k < 4; k++) {
        const kx = Math.random() * 512;
        const ky = Math.random() * 512;
        ctx.fillStyle = '#9c7346';
        ctx.beginPath();
        ctx.ellipse(kx, ky, 18, 9, Math.PI / 8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    return texture;
  }, []);

  // Textura procedural de papelão kraft para caixas a vácuo
  const kraftTexture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      // Fundo papelão kraft
      ctx.fillStyle = '#bfa175';
      ctx.fillRect(0, 0, 512, 512);

      // Granulação de papelão
      ctx.fillStyle = 'rgba(0,0,0,0.04)';
      for (let i = 0; i < 2000; i++) {
        ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
      }

      // Fita adesiva marrom de vedação no topo central
      ctx.fillStyle = '#9b7140';
      ctx.fillRect(216, 0, 80, 512);

      // Etiqueta branca de identificação
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(40, 220, 140, 90);
      ctx.fillStyle = '#222222';
      ctx.font = 'bold 16px monospace';
      ctx.fillText('CAPRICORNIO', 50, 250);
      ctx.font = '12px sans-serif';
      ctx.fillText('COFFEE VACUUM', 50, 275);
    }
    const texture = new THREE.CanvasTexture(canvas);
    return texture;
  }, []);

  // Textura procedural de saca de juta de café
  const jutaTexture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = tipo === 30 ? '#384c75' : '#7d3f3f'; // Azul marinho elegante 30kg ou Vermelho escuro 60kg
      ctx.fillRect(0, 0, 512, 512);

      // Trama da juta
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 1.5;
      for (let x = 0; x < 512; x += 8) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 512);
        ctx.stroke();
      }
      for (let y = 0; y < 512; y += 8) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(512, y);
        ctx.stroke();
      }

      // Estampa da saca
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 36px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${tipo} KG`, 256, 250);
      ctx.font = '18px sans-serif';
      ctx.fillText('ESPECIALIDADE', 256, 285);
    }
    const texture = new THREE.CanvasTexture(canvas);
    return texture;
  }, [tipo]);

  // Função para posicionar a câmera via coordenadas esféricas
  const updateCameraPosition = () => {
    if (!cameraRef.current) return;
    const { theta, phi, radius } = cameraRotationRef.current;
    const safePhi = Math.max(0.05, Math.min(Math.PI / 2 - 0.05, phi));
    cameraRef.current.position.x = radius * Math.sin(safePhi) * Math.sin(theta);
    cameraRef.current.position.y = radius * Math.cos(safePhi) + 0.3; // Centro do palete
    cameraRef.current.position.z = radius * Math.sin(safePhi) * Math.cos(theta);
    cameraRef.current.lookAt(0, (alturaMetros || 1.2) / 2, 0);
  };

  // Predefinições de Câmera
  const setCameraPreset = (preset: 'iso' | 'topo' | 'frente' | 'lateral') => {
    setAnguloAtual(preset);
    if (preset === 'iso') {
      cameraRotationRef.current = { theta: Math.PI / 4, phi: Math.PI / 4.5, radius: 2.8 };
    } else if (preset === 'topo') {
      cameraRotationRef.current = { theta: 0, phi: 0.08, radius: 2.6 };
    } else if (preset === 'frente') {
      cameraRotationRef.current = { theta: 0, phi: Math.PI / 2.2, radius: 2.6 };
    } else if (preset === 'lateral') {
      cameraRotationRef.current = { theta: Math.PI / 2, phi: Math.PI / 2.2, radius: 2.6 };
    }
    updateCameraPosition();
  };

  // Inicialização do Three.js Scene
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Dimensões do container
    const width = container.clientWidth || 600;
    const height = container.clientHeight || 420;

    // 1. Cena
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0f172a); // Slate-900 escuro para contraste industrial premium
    sceneRef.current = scene;

    // 2. Câmera
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 50);
    cameraRef.current = camera;
    updateCameraPosition();

    // 3. Renderer com Antialiasing e Sombras
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    rendererRef.current = renderer;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // 4. Iluminação Industrial Realista de Galpão / Armazém
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.9);
    scene.add(ambientLight);

    // Luz Direcional Principal (Simula luminárias de teto de armazém)
    const dirLight1 = new THREE.DirectionalLight(0xfff5e6, 1.8);
    dirLight1.position.set(4, 7, 5);
    dirLight1.castShadow = true;
    dirLight1.shadow.mapSize.width = 1024;
    dirLight1.shadow.mapSize.height = 1024;
    dirLight1.shadow.bias = -0.001;
    scene.add(dirLight1);

    // Luz Direcional de Preenchimento Suave
    const dirLight2 = new THREE.DirectionalLight(0x90b0e0, 0.8);
    dirLight2.position.set(-4, 5, -4);
    scene.add(dirLight2);

    // 5. Piso do Armazém com Marcações de Palete e Grade
    const floorGeo = new THREE.PlaneGeometry(5, 5);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.85,
      metalness: 0.1
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.001;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // Marcação amarela industrial no piso (área de segurança de 1,40 x 1,20 m)
    const safetyBox = new THREE.BoxGeometry(palletWidth + 0.15, 0.002, palletLength + 0.15);
    const safetyMat = new THREE.MeshBasicMaterial({ color: 0xeab308, wireframe: true });
    const safetyMesh = new THREE.Mesh(safetyBox, safetyMat);
    safetyMesh.position.set(0, 0.001, 0);
    scene.add(safetyMesh);

    // Grid no piso para referência espacial
    const grid = new THREE.GridHelper(4, 20, 0x334155, 0x1e293b);
    grid.position.y = 0.001;
    scene.add(grid);

    // 6. Grupo de Palete de Madeira Real (Modelagem estrutural PBR)
    const groupPalete = new THREE.Group();

    const woodMat = new THREE.MeshStandardMaterial({
      map: woodTexture,
      roughness: 0.7,
      metalness: 0.05
    });

    // A) 3 Tábuas Inferiores (Patins / Base que apoia no chão)
    const plankBottomGeo = new THREE.BoxGeometry(palletWidth, 0.02, 0.11);
    const zBottomPositions = [-(palletLength / 2 - 0.06), 0, palletLength / 2 - 0.06];
    zBottomPositions.forEach(zPos => {
      const plank = new THREE.Mesh(plankBottomGeo, woodMat);
      plank.position.set(0, 0.01, zPos);
      plank.castShadow = true;
      plank.receiveShadow = true;
      groupPalete.add(plank);
    });

    // B) 9 Tocos Maciços de Madeira (Cria as 4 vias de entrada para empilhadeira/paleteira)
    const blockGeo = new THREE.BoxGeometry(0.12, 0.08, 0.11);
    const xBlockPositions = [-(palletWidth / 2 - 0.08), 0, palletWidth / 2 - 0.08];
    xBlockPositions.forEach(xPos => {
      zBottomPositions.forEach(zPos => {
        const block = new THREE.Mesh(blockGeo, woodMat);
        block.position.set(xPos, 0.02 + 0.04, zPos);
        block.castShadow = true;
        block.receiveShadow = true;
        groupPalete.add(block);
      });
    });

    // C) 3 Travessas Intermediárias
    const stringerGeo = new THREE.BoxGeometry(0.12, 0.02, palletLength);
    xBlockPositions.forEach(xPos => {
      const stringer = new THREE.Mesh(stringerGeo, woodMat);
      stringer.position.set(xPos, 0.10 + 0.01, 0);
      stringer.castShadow = true;
      stringer.receiveShadow = true;
      groupPalete.add(stringer);
    });

    // D) 7 Tábuas Superiores (Assoalho do estrado com vão de respiro real)
    const plankTopGeo = new THREE.BoxGeometry(palletWidth, 0.02, 0.11);
    const numTopPlanks = 7;
    const spacing = (palletLength - 0.11) / (numTopPlanks - 1);
    for (let i = 0; i < numTopPlanks; i++) {
      const zPos = -(palletLength / 2 - 0.055) + i * spacing;
      const plank = new THREE.Mesh(plankTopGeo, woodMat);
      plank.position.set(0, 0.12 + 0.01, zPos);
      plank.castShadow = true;
      plank.receiveShadow = true;
      groupPalete.add(plank);
    }

    scene.add(groupPalete);

    // 7. Grupo Dinâmico da Carga (Caixas a Vácuo ou Sacas de Café)
    const groupCarga = new THREE.Group();
    groupCargaRef.current = groupCarga;
    scene.add(groupCarga);

    // 8. Grupo de Cotas e Medidas 3D
    const groupCotas = new THREE.Group();
    groupCotasRef.current = groupCotas;
    scene.add(groupCotas);

    // 9. Loop de Renderização Contínuo
    let animationId: number;
    const animate = () => {
      animationId = requestAnimationFrame(animate);
      renderer.render(scene, camera);
    };
    animate();

    // 10. Manipuladores de Eventos de Mouse/Touch para Rotação 360° e Zoom
    const handleMouseDown = (e: MouseEvent) => {
      isDraggingRef.current = true;
      previousMousePositionRef.current = { x: e.clientX, y: e.clientY };
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (!isDraggingRef.current) return;
      const deltaX = e.clientX - previousMousePositionRef.current.x;
      const deltaY = e.clientY - previousMousePositionRef.current.y;

      cameraRotationRef.current.theta -= deltaX * 0.008;
      cameraRotationRef.current.phi -= deltaY * 0.008;

      previousMousePositionRef.current = { x: e.clientX, y: e.clientY };
      updateCameraPosition();
    };

    const handleMouseUp = () => {
      isDraggingRef.current = false;
    };

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      cameraRotationRef.current.radius += e.deltaY * 0.002;
      cameraRotationRef.current.radius = Math.max(1.4, Math.min(6.0, cameraRotationRef.current.radius));
      updateCameraPosition();
    };

    // Suporte a Touch em Smartphones/Tablets
    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        isDraggingRef.current = true;
        previousMousePositionRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!isDraggingRef.current || e.touches.length !== 1) return;
      const deltaX = e.touches[0].clientX - previousMousePositionRef.current.x;
      const deltaY = e.touches[0].clientY - previousMousePositionRef.current.y;

      cameraRotationRef.current.theta -= deltaX * 0.008;
      cameraRotationRef.current.phi -= deltaY * 0.008;

      previousMousePositionRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      updateCameraPosition();
    };

    const handleTouchEnd = () => {
      isDraggingRef.current = false;
    };

    const domElement = renderer.domElement;
    domElement.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    domElement.addEventListener('wheel', handleWheel, { passive: false });
    domElement.addEventListener('touchstart', handleTouchStart);
    domElement.addEventListener('touchmove', handleTouchMove);
    window.addEventListener('touchend', handleTouchEnd);

    // Resize Observer
    const resizeObserver = new ResizeObserver(() => {
      if (!container || !rendererRef.current || !cameraRef.current) return;
      const newW = container.clientWidth || 600;
      const newH = container.clientHeight || 420;
      cameraRef.current.aspect = newW / newH;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(newW, newH);
    });
    resizeObserver.observe(container);

    // Cleanup completo ao desmontar
    return () => {
      cancelAnimationFrame(animationId);
      domElement.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      domElement.removeEventListener('wheel', handleWheel);
      domElement.removeEventListener('touchstart', handleTouchStart);
      domElement.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      resizeObserver.disconnect();
      renderer.dispose();
      if (container) container.innerHTML = '';
    };
  }, [palletWidth, palletLength, woodTexture, alturaMetros]);

  // Recria a Carga 3D e Cotas sempre que houver alteração nos parâmetros do cálculo
  useEffect(() => {
    const groupCarga = groupCargaRef.current;
    const groupCotas = groupCotasRef.current;
    if (!groupCarga || !groupCotas) return;

    // Limpa a carga anterior
    while (groupCarga.children.length > 0) {
      const obj = groupCarga.children[0];
      groupCarga.remove(obj);
    }
    while (groupCotas.children.length > 0) {
      const obj = groupCotas.children[0];
      groupCotas.remove(obj);
    }

    const topoEstradoY = 0.13; // Onde apoia a carga
    const maxCamadasPermitidas = camadaAtivaFiltro;

    // =========================================================================
    // CASO 1: CAIXAS A VÁCUO (23,5 cm × 23,5 cm × 41 cm) OU CARGA DE VÁCUO
    // =========================================================================
    if (isVacuo) {
      // Dimensões reais métricas das caixas informadas: 0.235m x 0.235m x 0.41m (ou altura de camada ~0.20m)
      const boxW = 0.235;
      const boxL = 0.235;
      const boxH = 0.19; // Altura acumulada por camada em 8 camadas para atingir ~1,52m

      // Arranjo de 5 caixas por lastro (mesma matriz modular de 40 posições da saca de 30kg)
      const boxMat = new THREE.MeshStandardMaterial({
        map: kraftTexture,
        roughness: 0.75,
        metalness: 0.05
      });

      const ghostMat = new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        wireframe: true,
        transparent: true,
        opacity: 0.4
      });

      const boxGeo = new THREE.BoxGeometry(boxW, boxH, boxL);

      // Padrão de 5 posições por lastro distribuídas sobre 1,20m x 1,00m
      const getSlotCoordinates = (slotIdx: number, layerIdx: number) => {
        // Alterna a orientação a cada camada para amarração real
        const invert = layerIdx % 2 === 1;
        const positions = invert
          ? [
              { x: -0.32, z: -0.25 },
              { x: 0.0, z: -0.25 },
              { x: 0.32, z: -0.25 },
              { x: -0.20, z: 0.25 },
              { x: 0.20, z: 0.25 }
            ]
          : [
              { x: -0.20, z: -0.25 },
              { x: 0.20, z: -0.25 },
              { x: -0.32, z: 0.25 },
              { x: 0.0, z: 0.25 },
              { x: 0.32, z: 0.25 }
            ];
        const p = positions[slotIdx % 5];
        return {
          x: p.x,
          y: topoEstradoY + layerIdx * boxH + boxH / 2,
          z: p.z
        };
      };

      let volumeContador = 0;
      const totalCamadasCalculadas = Math.ceil(totalVolumes / 5) || 1;

      for (let layer = 0; layer < Math.min(totalCamadasCalculadas, maxCamadasPermitidas); layer++) {
        for (let slot = 0; slot < 5; slot++) {
          volumeContador++;
          const coord = getSlotCoordinates(slot, layer);

          if (volumeContador <= totalVolumes) {
            // Caixa a vácuo Real Sólida
            const box = new THREE.Mesh(boxGeo, boxMat);
            box.position.set(coord.x, coord.y, coord.z);
            box.castShadow = true;
            box.receiveShadow = true;
            groupCarga.add(box);
          } else if (mostrarFantasmas && volumeContador <= capacidadePalete) {
            // Caixa Fantasma (Posição Vaga)
            const ghost = new THREE.Mesh(boxGeo, ghostMat);
            ghost.position.set(coord.x, coord.y, coord.z);
            groupCarga.add(ghost);
          }
        }
      }
    }

    // =========================================================================
    // CASO 2: SACARIA DE CAFÉ DE 30 KG (Lastro Amarrado em Estrela 3+2)
    // =========================================================================
    else if (tipo === 30) {
      const sackH = (alturaMetros - 0.13) / (camadas || 8);
      const sackMat = new THREE.MeshStandardMaterial({
        map: jutaTexture,
        roughness: 0.85,
        metalness: 0.02
      });

      const ghostMat = new THREE.MeshBasicMaterial({
        color: 0x6366f1,
        wireframe: true,
        transparent: true,
        opacity: 0.35
      });

      // Geometria de saca arredondada abaulada
      const sackLongGeo = new THREE.BoxGeometry(0.56, sackH * 0.92, 0.36);
      const sackShortGeo = new THREE.BoxGeometry(0.36, sackH * 0.92, 0.46);

      let volumeContador = 0;
      const totalCamadasCalculadas = Math.ceil(totalVolumes / 5) || 1;

      for (let layer = 0; layer < Math.min(totalCamadasCalculadas, maxCamadasPermitidas); layer++) {
        const invert = layer % 2 === 1;
        const currentY = topoEstradoY + layer * sackH + sackH / 2;

        // 5 sacas por lastro: 3 em um sentido e 2 no sentido perpendicular
        const slots30 = invert
          ? [
              { x: -0.28, z: -0.24, geo: sackLongGeo, rotY: 0 },
              { x: 0.28, z: -0.24, geo: sackLongGeo, rotY: 0 },
              { x: -0.36, z: 0.24, geo: sackShortGeo, rotY: 0 },
              { x: 0.0, z: 0.24, geo: sackShortGeo, rotY: 0 },
              { x: 0.36, z: 0.24, geo: sackShortGeo, rotY: 0 }
            ]
          : [
              { x: -0.36, z: -0.24, geo: sackShortGeo, rotY: 0 },
              { x: 0.0, z: -0.24, geo: sackShortGeo, rotY: 0 },
              { x: 0.36, z: -0.24, geo: sackShortGeo, rotY: 0 },
              { x: -0.28, z: 0.24, geo: sackLongGeo, rotY: 0 },
              { x: 0.28, z: 0.24, geo: sackLongGeo, rotY: 0 }
            ];

        slots30.forEach(s => {
          volumeContador++;
          if (volumeContador <= totalVolumes) {
            const sack = new THREE.Mesh(s.geo, sackMat);
            sack.position.set(s.x, currentY, s.z);
            sack.castShadow = true;
            sack.receiveShadow = true;
            groupCarga.add(sack);
          } else if (mostrarFantasmas && volumeContador <= capacidadePalete) {
            const ghost = new THREE.Mesh(s.geo, ghostMat);
            ghost.position.set(s.x, currentY, s.z);
            groupCarga.add(ghost);
          }
        });
      }
    }

    // =========================================================================
    // CASO 3: SACARIA DE CAFÉ DE 60 KG (Lastro Cruzado de 2 Sacas)
    // =========================================================================
    else {
      const sackH = (alturaMetros - 0.13) / (camadas || 5);
      const sackMat = new THREE.MeshStandardMaterial({
        map: jutaTexture,
        roughness: 0.85,
        metalness: 0.02
      });

      const ghostMat = new THREE.MeshBasicMaterial({
        color: 0xe11d48,
        wireframe: true,
        transparent: true,
        opacity: 0.35
      });

      const sackGeoA = new THREE.BoxGeometry(0.96, sackH * 0.92, 0.44);
      const sackGeoB = new THREE.BoxGeometry(0.44, sackH * 0.92, 0.96);

      let volumeContador = 0;
      const totalCamadasCalculadas = Math.ceil(totalVolumes / 2) || 1;

      for (let layer = 0; layer < Math.min(totalCamadasCalculadas, maxCamadasPermitidas); layer++) {
        const invert = layer % 2 === 1;
        const currentY = topoEstradoY + layer * sackH + sackH / 2;

        const slots60 = invert
          ? [
              { x: -0.25, z: 0, geo: sackGeoB },
              { x: 0.25, z: 0, geo: sackGeoB }
            ]
          : [
              { x: 0, z: -0.24, geo: sackGeoA },
              { x: 0, z: 0.24, geo: sackGeoA }
            ];

        slots60.forEach(s => {
          volumeContador++;
          if (volumeContador <= totalVolumes) {
            const sack = new THREE.Mesh(s.geo, sackMat);
            sack.position.set(s.x, currentY, s.z);
            sack.castShadow = true;
            sack.receiveShadow = true;
            groupCarga.add(sack);
          } else if (mostrarFantasmas && volumeContador <= capacidadePalete) {
            const ghost = new THREE.Mesh(s.geo, ghostMat);
            ghost.position.set(s.x, currentY, s.z);
            groupCarga.add(ghost);
          }
        });
      }
    }

    // =========================================================================
    // 4. RÉGUAS DE COTA 3D TRIDIMENSIONAIS (Dimensões do Palete e Altura)
    // =========================================================================
    if (mostrarCotas) {
      // Régua Vertical de Altura Real Total
      const cotaH = alturaMetros || 1.35;
      const cotaMat = new THREE.LineBasicMaterial({ color: 0x38bdf8 }); // Ciano brilhante

      const pointsH = [
        new THREE.Vector3(palletWidth / 2 + 0.12, 0, palletLength / 2),
        new THREE.Vector3(palletWidth / 2 + 0.12, cotaH, palletLength / 2)
      ];
      const geomH = new THREE.BufferGeometry().setFromPoints(pointsH);
      const lineH = new THREE.Line(geomH, cotaMat);
      groupCotas.add(lineH);

      // Travessas horizontais nas pontas da régua de altura
      const tick1 = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(palletWidth / 2 + 0.08, 0, palletLength / 2),
          new THREE.Vector3(palletWidth / 2 + 0.16, 0, palletLength / 2)
        ]),
        cotaMat
      );
      const tick2 = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(palletWidth / 2 + 0.08, cotaH, palletLength / 2),
          new THREE.Vector3(palletWidth / 2 + 0.16, cotaH, palletLength / 2)
        ]),
        cotaMat
      );
      groupCotas.add(tick1);
      groupCotas.add(tick2);

      // Cota de Comprimento (1.20 m)
      const pointsW = [
        new THREE.Vector3(-palletWidth / 2, 0.01, palletLength / 2 + 0.08),
        new THREE.Vector3(palletWidth / 2, 0.01, palletLength / 2 + 0.08)
      ];
      const lineW = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pointsW), cotaMat);
      groupCotas.add(lineW);

      // Cota de Largura (1.00 m)
      const pointsL = [
        new THREE.Vector3(palletWidth / 2 + 0.08, 0.01, -palletLength / 2),
        new THREE.Vector3(palletWidth / 2 + 0.08, 0.01, palletLength / 2)
      ];
      const lineL = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pointsL), cotaMat);
      groupCotas.add(lineL);
    }
  }, [
    isVacuo,
    tipo,
    totalVolumes,
    capacidadePalete,
    camadaAtivaFiltro,
    mostrarFantasmas,
    mostrarCotas,
    alturaMetros,
    palletWidth,
    palletLength,
    kraftTexture,
    jutaTexture
  ]);

  const vagasFaltantes = Math.max(0, capacidadePalete - totalVolumes);
  const isIncompleto = vagasFaltantes > 0;

  return (
    <div className={`relative bg-slate-950 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col transition-all ${
      isFullscreen ? 'fixed inset-4 z-[99999] h-[95vh]' : 'w-full min-h-[520px]'
    }`}>
      {/* Header com Identificação Operacional */}
      <div className="px-5 py-3.5 bg-slate-900/90 backdrop-blur-md border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-3 select-none">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
            <BoxIcon size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-xs sm:text-sm font-black text-white tracking-wide uppercase">
                {titulo}
              </h4>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                isIncompleto 
                  ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' 
                  : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
              }`}>
                {badgeStatus || (isIncompleto ? `Incompleto (${vagasFaltantes} vagas)` : 'Palete Completo (100%)')}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              {isVacuo ? 'Caixas a Vácuo (23,5 × 23,5 × 41 cm)' : `Sacas de ${tipo} kg`} &bull; Padrão PBR ({palletWidth.toFixed(2)} × {palletLength.toFixed(2)} m)
            </p>
          </div>
        </div>

        {/* Toolbar de Controle de Vistas da Câmera 3D */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="flex items-center bg-slate-800/80 p-0.5 rounded-xl border border-slate-700/60">
            <button
              type="button"
              onClick={() => setCameraPreset('iso')}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                anguloAtual === 'iso' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
              }`}
              title="Visão Isométrica 3D"
            >
              3D Iso
            </button>
            <button
              type="button"
              onClick={() => setCameraPreset('topo')}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                anguloAtual === 'topo' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
              }`}
              title="Vista Superior (Planta do Lastro)"
            >
              Topo
            </button>
            <button
              type="button"
              onClick={() => setCameraPreset('frente')}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                anguloAtual === 'frente' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
              }`}
              title="Vista Frontal (Altura)"
            >
              Frente
            </button>
            <button
              type="button"
              onClick={() => setCameraPreset('lateral')}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                anguloAtual === 'lateral' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
              }`}
              title="Vista Lateral"
            >
              Lateral
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMostrarCotas(!mostrarCotas)}
            className={`p-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
              mostrarCotas 
                ? 'bg-sky-500/20 text-sky-300 border-sky-500/40' 
                : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-white'
            }`}
            title="Alternar Réguas de Cota 3D (Dimensões em Metros)"
          >
            📏 Cotas
          </button>

          {isIncompleto && (
            <button
              type="button"
              onClick={() => setMostrarFantasmas(!mostrarFantasmas)}
              className={`p-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                mostrarFantasmas 
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40' 
                  : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-white'
              }`}
              title="Mostrar/Ocultar Posições Vagas Fantasmas"
            >
              👻 Vagas
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition cursor-pointer"
            title={isFullscreen ? 'Reduzir' : 'Expandir Tela Cheia'}
          >
            <Maximize2 size={14} />
          </button>
        </div>
      </div>

      {/* Canvas 3D do WebGL */}
      <div 
        ref={mountRef} 
        className="w-full flex-1 min-h-[380px] cursor-grab active:cursor-grabbing relative overflow-hidden"
      />

      {/* Dica de interação flutuante */}
      <div className="absolute top-16 left-4 pointer-events-none z-10 flex flex-col gap-1.5 text-[10px] text-slate-400/80 bg-slate-900/60 backdrop-blur-md p-2 rounded-xl border border-slate-800/60 max-w-[200px]">
        <span>🖱️ <strong>Girar 360°:</strong> Clique e arraste</span>
        <span>🔍 <strong>Zoom:</strong> Role a rodinha</span>
      </div>

      {/* Placa de Cotas e Métricas Flutuante no Canto Direito */}
      <div className="absolute top-16 right-4 pointer-events-none z-10 bg-slate-900/85 backdrop-blur-md p-3 rounded-2xl border border-slate-800 shadow-xl space-y-1.5 text-right font-mono">
        <div>
          <span className="text-[10px] text-slate-400 block uppercase">Altura Oficial</span>
          <strong className="text-sm font-black text-sky-400">
            {alturaMetros.toFixed(2).replace('.', ',')} m
          </strong>
        </div>
        <div>
          <span className="text-[10px] text-slate-400 block uppercase">Dimensões Base</span>
          <strong className="text-xs font-bold text-slate-200">
            {palletWidth.toFixed(2)} × {palletLength.toFixed(2)} m
          </strong>
        </div>
        <div>
          <span className="text-[10px] text-slate-400 block uppercase">Peso Bruto</span>
          <strong className="text-xs font-bold text-amber-400">
            {pesoTotalKg.toLocaleString('pt-BR')} kg
          </strong>
        </div>
      </div>

      {/* Rodapé com Slider de Inspeção de Camadas (Lastros) */}
      <div className="px-5 py-3 bg-slate-900/95 backdrop-blur-md border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs select-none">
        <div className="flex items-center gap-3 flex-1 min-w-[240px]">
          <div className="flex items-center gap-1.5 text-slate-400 shrink-0 font-bold text-[11px]">
            <Layers size={14} className="text-indigo-400" />
            <span>Inspecionar Camadas:</span>
          </div>
          <input
            type="range"
            min={1}
            max={camadas || 8}
            value={camadaAtivaFiltro}
            onChange={(e) => setCamadaAtivaFiltro(Number(e.target.value))}
            className="flex-1 accent-indigo-500 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
          />
          <span className="font-mono font-bold text-indigo-400 text-xs shrink-0 w-16 text-right">
            {camadaAtivaFiltro} de {camadas}
          </span>
        </div>

        <div className="flex items-center gap-4 text-[11px] text-slate-400 font-mono">
          <span>Volumes: <strong className="text-white">{totalVolumes}</strong> / {capacidadePalete}</span>
          <span>Lastros: <strong className="text-white">{camadas}</strong></span>
          <span>Estrado: <strong className="text-amber-400">{palletWeight} kg</strong></span>
        </div>
      </div>
    </div>
  );
};
