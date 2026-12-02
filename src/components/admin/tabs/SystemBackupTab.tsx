import React, { useState, useEffect, useRef } from 'react';
import { 
  Database, 
  Download, 
  Upload, 
  CheckCircle2, 
  HardDrive, 
  FileSpreadsheet, 
  ShieldCheck, 
  AlertTriangle,
  RotateCcw,
  Copy,
  Layers,
  Search,
  X,
  FileCheck
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { collection, getDocs, getFirestore } from 'firebase/firestore';
import { 
  getSystemBackupsSubscription, 
  saveSystemBackupRecord, 
  SystemBackupRecord
} from '../../../services/firebaseService';
import { fetchProductionEntriesFromTurso } from '../../../services/tursoService';
import { db } from '../../../services/firebaseConfig';
import { syncFirebaseAuthSession, useAuth } from '../../../context/AuthContext';
import { ProductionEntry } from '../../../types';
import { 
  BACKUP_COLLECTIONS_CATALOG, 
  sanitizarRegistroParaBackup, 
  isAllowedFunctionalKey,
  validateCollectionRecord,
  validateFunctionalDataEntry,
  validateSequentialCounter,
  validateOcorrenciasList,
  ALLOWED_PREFERENCE_PREFIXES, 
  SUPPORTED_BACKUP_VERSIONS 
} from '../../../services/backupCatalog';
import { batchSaveProductionEntriesToTurso } from '../../../services/tursoService';

interface Props {
  addNotification?: (message: string, type: 'success' | 'info' | 'error') => void;
}

const FULL_FIRESTORE_DUMP_COLLECTIONS = [
  'boletim_producao',
  'patio_documentacao',
  'patio_veiculos',
  'patio_motoristas',
  'patio_checklists',
  'almoxarifado_itens',
  'almoxarifado_movimentacoes',
  'ordens_servico',
  'manutencao_config',
  'inventario_patrimonial',
  'patrimonio_ativos',
  'patrimonio_locais',
  'absences',
  'consumo_glp',
  'horas_extras',
  'goteiras',
  'cafe_terceiros',
  'nc_ac2_records',
  'fog_applications',
  'itens_em_revisao',
  'users',
  'user_preferences',
  'audit_logs',
  'system_config'
] as const;

export const SystemBackupTab: React.FC<Props> = ({ addNotification }) => {
  const { user } = useAuth();
  const [backups, setBackups] = useState<SystemBackupRecord[]>([]);
  const [, setIsLoading] = useState<boolean>(true);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [isRestoring, setIsRestoring] = useState<boolean>(false);
  const [restoreModalData, setRestoreModalData] = useState<any | null>(null);
  const [restoreFileName, setRestoreFileName] = useState<string>('');
  const [copiedPath, setCopiedPath] = useState<boolean>(false);
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'AUTOMATICO' | 'MANUAL'>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const ONEDRIVE_PATH = 'C:\\Users\\wjunior01\\OneDrive - ECOM\\SISTEMAS\\CAPRI_NEXUS\\backups\\';

  // Subscrição em tempo real ao histórico de backups no Firestore
  useEffect(() => {
    setIsLoading(true);
    const unsub = getSystemBackupsSubscription((list) => {
      setBackups(list);
      setIsLoading(false);
    });
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, []);

  const handleCopyPath = () => {
    navigator.clipboard.writeText(ONEDRIVE_PATH);
    setCopiedPath(true);
    setTimeout(() => setCopiedPath(false), 2500);
    addNotification?.('Caminho do OneDrive copiado para a área de transferência!', 'info');
  };

  // Calcular hash SHA-256 criptográfico para integridade do arquivo
  const calcularSha256 = async (texto: string): Promise<string> => {
    try {
      if (typeof window !== 'undefined' && window.crypto && window.crypto.subtle) {
        const encoder = new TextEncoder();
        const data = encoder.encode(texto);
        const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
      }
    } catch (_) {}
    return 'nao_calculado';
  };

  // Executar Backup Manual Completo de Todos os Módulos no Navegador
  const handleExecuteManualBackup = async () => {
    setIsGenerating(true);
    try {
      addNotification?.('Iniciando extração consolidada de todas as fontes do catálogo...', 'info');

      if (user) {
        try {
          await syncFirebaseAuthSession(user);
        } catch (authErr) {
          console.warn('Aviso ao sincronizar sessão Firebase Auth antes do backup:', authErr);
        }
      }

      // 1. Puxar dados do Turso
      let prodEntries: ProductionEntry[] = [];
      let tursoStatus: 'OK' | 'ERRO' = 'OK';
      let tursoError: string | undefined;
      try {
        prodEntries = await fetchProductionEntriesFromTurso();
      } catch (e: any) {
        console.warn('Falha ao ler Turso no browser:', e);
        tursoStatus = 'ERRO';
        tursoError = e?.message || 'Falha de conexão com Turso';
      }

      // 2. Puxar coleções do Firestore usando o Catálogo Unificado Completo (com paginação estrita)
      const firestoreCollections = BACKUP_COLLECTIONS_CATALOG.filter(c => !c.isSql);
      const firestoreData: Record<string, any[]> = {};
      const origensManifesto: any[] = [
        {
          key: 'boletim_producao',
          label: 'Registro Operacional (Turso SQL)',
          contagem: prodEntries.length,
          status: tursoStatus,
          erro: tursoError,
          storageType: 'TURSO_SQL'
        }
      ];

      const errosColeta: string[] = [];
      if (tursoStatus === 'ERRO') {
        errosColeta.push(`Turso SQL (boletim_producao): ${tursoError}`);
      }

      for (const coll of firestoreCollections) {
        try {
          const allDocs: any[] = [];
          let lastDoc: any = null;
          let keepFetching = true;

          // Paginação em lotes de 500 para evitar timeout e truncamento silencioso
          while (keepFetching) {
            let query = db.collection(coll.key).limit(500);
            if (lastDoc) {
              query = query.startAfter(lastDoc);
            }
            const snap = await query.get();
            if (snap.empty) {
              keepFetching = false;
              break;
            }

            snap.docs.forEach(docSnap => {
              const rawData = docSnap.data();
              const sanitized = sanitizarRegistroParaBackup(coll.key, { id: docSnap.id, ...rawData });
              allDocs.push(sanitized);
            });

            if (snap.docs.length < 500) {
              keepFetching = false;
            } else {
              lastDoc = snap.docs[snap.docs.length - 1];
            }
          }

          firestoreData[coll.key] = allDocs;
          origensManifesto.push({
            key: coll.key,
            label: coll.label,
            contagem: allDocs.length,
            status: 'OK',
            storageType: 'FIRESTORE',
            containsMediaReferences: coll.containsMediaReferences || false
          });
        } catch (err: any) {
          console.warn(`Aviso ao ler coleção ${coll.key}:`, err);
          firestoreData[coll.key] = [];
          const erroMsg = err?.message || 'Erro de leitura Firestore';
          errosColeta.push(`${coll.label} (${coll.key}): ${erroMsg}`);
          origensManifesto.push({
            key: coll.key,
            label: coll.label,
            contagem: 0,
            status: 'ERRO',
            erro: erroMsg,
            storageType: 'FIRESTORE',
            containsMediaReferences: coll.containsMediaReferences || false
          });
        }
      }

      // 2.1 Leitura direta garantida de todas as coleções ativas do Firestore via sessão autenticada
      const modularDb = getFirestore();
      const fullFirestoreDumpCollections: Record<string, any[]> = {};
      for (const nomeColecao of FULL_FIRESTORE_DUMP_COLLECTIONS) {
        try {
          const snap = await getDocs(collection(modularDb, nomeColecao));
          const docs = snap.docs.map(docSnap =>
            sanitizarRegistroParaBackup(nomeColecao, { id: docSnap.id, ...docSnap.data() })
          );
          fullFirestoreDumpCollections[nomeColecao] = docs;
          if (docs.length > 0 && (!firestoreData[nomeColecao] || firestoreData[nomeColecao].length === 0)) {
            firestoreData[nomeColecao] = docs;
          }
        } catch (errColl: any) {
          console.warn(`[Full Dump] Aviso ao ler coleção '${nomeColecao}':`, errColl?.message || errColl);
          fullFirestoreDumpCollections[nomeColecao] = firestoreData[nomeColecao] || [];
        }
      }

      // Se boletim_producao vier vazio do Firestore mas existir no Turso, preserva fallback no dump
      if (
        (!fullFirestoreDumpCollections.boletim_producao || fullFirestoreDumpCollections.boletim_producao.length === 0) &&
        prodEntries.length > 0
      ) {
        fullFirestoreDumpCollections.boletim_producao = prodEntries.map(p =>
          sanitizarRegistroParaBackup('boletim_producao', p)
        );
      }

      const now = new Date();
      const yyyy = now.getFullYear();
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      const dd = String(now.getDate()).padStart(2, '0');
      const dateStr = `${yyyy}-${mm}-${dd}`;
      const dataStr = dateStr;
      const horaStr = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

      // Classificação verídica do status geral
      const statusGeral: 'COMPLETO' | 'PARCIAL' | 'FALHO' = 
        errosColeta.length === 0 
          ? 'COMPLETO' 
          : (origensManifesto.some(o => o.status === 'OK' && o.contagem > 0) ? 'PARCIAL' : 'FALHO');

      // 3. Montar Planilha Excel Multi-Abas
      const workbook = XLSX.utils.book_new();

      // Aba 1: Produção
      const wsBoletim = XLSX.utils.json_to_sheet(
        prodEntries.length > 0
          ? prodEntries.map(r => ({
              ID: r.id,
              Data: r.data,
              Turno: r.turno || '1º',
              Setor: r.setor,
              Atividade: r.atividade,
              Sacas: Number(r.qtddSacas || 0),
              'Horas Produção': r.horasProducao || '00:00',
              'Horas sem Produção': r.horasSemProducao || '00:00',
              Operação: r.tipoOperacao || 'PROPRIA',
              'Cliente / Terceiro': r.clienteTerceiro || '',
              'Sacas/Hora': Number(r.sacasPorHora || 0),
              'Nº Colaboradores': Number(r.numColab || 0),
              'Nº Guia': r.numGuia || '',
              'Motivo Parada': r.motivoParada || '',
              Observações: r.detalhes || ''
            }))
          : [{ Aviso: 'Sem registros' }]
      );
      XLSX.utils.book_append_sheet(workbook, wsBoletim, 'Boletim Producao');

      // Aba 2: Usuários
      const wsUsers = XLSX.utils.json_to_sheet(
        (firestoreData.users || []).length > 0
          ? firestoreData.users.map((u: any) => ({
              ID: u.id,
              Nome: u.displayName || u.name || '',
              Login: u.email || u.username || '',
              Cargo: u.role || '',
              Status: u.active !== false ? 'Ativo' : 'Inativo'
            }))
          : [{ Aviso: 'Sem registros' }]
      );
      XLSX.utils.book_append_sheet(workbook, wsUsers, 'Usuarios');

      // Aba 3: NC/AC 2 Integrada
      const listaNc = (firestoreData.nc_ac2_records || []).length > 0 
        ? firestoreData.nc_ac2_records 
        : (firestoreData.nc_ac_records || []);
      const wsNc = XLSX.utils.json_to_sheet(
        listaNc.length > 0
          ? listaNc.map((n: any) => ({
              ID: n.id,
              Código: n.numRegistro || n.codigo || '',
              Título: n.titulo || '',
              Tipo: n.tipo || '',
              Status: n.status || '',
              Gravidade: n.gravidade || n.severidade || '',
              Departamento: n.departamento || n.setor || '',
              Emitente: n.emitente || n.responsavel || '',
              DataAbertura: n.dataAbertura || ''
            }))
          : [{ Aviso: 'Sem registros' }]
      );
      XLSX.utils.book_append_sheet(workbook, wsNc, 'NC e Acoes Corretivas');

      // Aba 4: O.S.
      const wsOs = XLSX.utils.json_to_sheet(
        (firestoreData.ordens_servico || []).length > 0
          ? firestoreData.ordens_servico.map((t: any) => ({
              ID: t.id,
              'Número OS': t.numeroOs || t.numeroOS || '',
              Tipo: t.tipoManutencao || '',
              Equipamento: t.equipamento || '',
              AtivoTag: t.ativoTag || '',
              Status: t.status || '',
              Prioridade: t.prioridade || '',
              DataAbertura: t.dataAbertura || '',
              CustoTotal: t.custo || 0
            }))
          : [{ Aviso: 'Sem registros' }]
      );
      XLSX.utils.book_append_sheet(workbook, wsOs, 'Ordens de Servico');

      // Aba 5: Ativos Patrimoniais
      const listaPatrimonio = (firestoreData.inventario_patrimonial || []).length > 0 
        ? firestoreData.inventario_patrimonial 
        : (firestoreData.capricornio_assets || []);
      const wsAssets = XLSX.utils.json_to_sheet(
        listaPatrimonio.length > 0
          ? listaPatrimonio.map((a: any) => ({
              ID: a.id,
              TAG: a.tag || a.code || '',
              Nome: a.nome || a.name || '',
              Setor: a.setor || a.sector || a.location || '',
              Criticidade: a.criticidade || '',
              Status: a.status || ''
            }))
          : [{ Aviso: 'Sem registros' }]
      );
      XLSX.utils.book_append_sheet(workbook, wsAssets, 'Ativos e Maquinas');

      // Aba 6: Almoxarifado Itens
      const wsInv = XLSX.utils.json_to_sheet(
        (firestoreData.almoxarifado_itens || []).length > 0
          ? firestoreData.almoxarifado_itens.map((i: any) => ({
              ID: i.id,
              Código: i.codigo || i.code || '',
              Descrição: i.descricao || i.name || '',
              Área: i.area || 'armazem',
              EstoqueAtual: i.estoqueAtual ?? i.quantidade ?? 0,
              Unidade: i.unidade || 'UN',
              CustoUnitário: i.custoUnitario || i.custoMedio || 0
            }))
          : [{ Aviso: 'Sem registros' }]
      );
      XLSX.utils.book_append_sheet(workbook, wsInv, 'Almoxarifado');

      // Baixar Excel no Navegador
      const excelFilename = `backup_capri_nexus_manual_${dateStr}_${Date.now().toString().slice(-4)}.xlsx`;
      XLSX.writeFile(workbook, excelFilename);

      // 4. Captura Segura de Preferências e Dados Funcionais do LocalStorage
      const localDumpSeguro: Record<string, string> = {};
      const functionalLocalDump: Record<string, any> = {};
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k) {
            // Dados funcionais da aplicação (NCAC 2 etc.)
            if (isAllowedFunctionalKey(k)) {
              try {
                functionalLocalDump[k] = JSON.parse(localStorage.getItem(k) || 'null');
              } catch {
                functionalLocalDump[k] = localStorage.getItem(k) || '';
              }
              continue;
            }

            // Preferências de UI permitidas
            const isPermitida = ALLOWED_PREFERENCE_PREFIXES.some(p => k.startsWith(p));
            // Jamais capturar tokens, senhas ou dados de autenticação
            if (isPermitida && !k.includes('token') && !k.includes('auth') && !k.includes('session') && !k.includes('password')) {
              localDumpSeguro[k] = localStorage.getItem(k) || '';
            }
          }
        }
      } catch (errLocal) {
        console.warn('Erro ao serializar preferências e dados locais do localStorage:', errLocal);
      }

      // 5. Montar JSON Estruturado Integral e Manifesto Oficial V3
      const totalRegs = prodEntries.length + Object.values(firestoreData).reduce((a, b) => a + b.length, 0);
      
      const resumoDinamico: Record<string, number> = {
        boletim_producao: prodEntries.length
      };
      for (const [k, v] of Object.entries(firestoreData)) {
        resumoDinamico[k] = v.length;
      }
      resumoDinamico.localStoragePreferencesKeys = Object.keys(localDumpSeguro).length;

      // Resumo por categoria
      const resumoPorCategoria: Record<string, number> = {
        'Operações': prodEntries.length + 
          (firestoreData.guias?.length || 0) + 
          (firestoreData.patio_logistica?.length || 0) + 
          (firestoreData.produtividade_operacional?.length || 0) +
          (firestoreData.logistica_balanca?.length || 0) +
          (firestoreData.controle_lotes_balanca?.length || 0) +
          (firestoreData.movimentacao_carga?.length || 0) +
          (firestoreData.cafe_terceiros?.length || 0) +
          (firestoreData.consumo_glp?.length || 0) +
          (firestoreData.fog?.length || 0) +
          (firestoreData.controle_goteiras?.length || 0),
        'Manutenção e Qualidade': 
          (firestoreData.ordens_servico?.length || 0) +
          (firestoreData.tickets?.length || 0) +
          (firestoreData.inventario_patrimonial?.length || 0) +
          (firestoreData.capricornio_assets?.length || 0) +
          (firestoreData.manutencao_preventivas?.length || 0) +
          (firestoreData.almoxarifado_itens?.length || 0) +
          (firestoreData.almoxarifado_movimentacoes?.length || 0) +
          (firestoreData.almoxarifado_solicitacoes?.length || 0) +
          (firestoreData.almoxarifado_config?.length || 0) +
          (firestoreData.nc_ac2_records?.length || 0) +
          (firestoreData.nc_ac_records?.length || 0) +
          (firestoreData.plano_acao?.length || 0),
        'Gestão': 
          (firestoreData.users?.length || 0) +
          (firestoreData.horas_extras?.length || 0) +
          (firestoreData.horas_extras_colaboradores?.length || 0) +
          (firestoreData.absenteismo_registros?.length || 0) +
          (firestoreData.nuvem_ideias?.length || 0) +
          (firestoreData.avaliacao_desempenho?.length || 0),
        'Administração e Segurança': 
          (firestoreData.auditLogs?.length || 0) +
          (firestoreData.notifications?.length || 0) +
          (firestoreData.recycle_bin?.length || 0) +
          (firestoreData.system_backups?.length || 0)
      };

      // Cobertura Integral de Checksum: protege tabelas, dados funcionais locais e preferências
      const dadosParaChecksum = JSON.stringify({
        tabelas: {
          boletim_producao: prodEntries,
          ...firestoreData
        },
        functionalLocalData: functionalLocalDump,
        localStoragePreferences: localDumpSeguro
      });
      const checksumCalculado = await calcularSha256(dadosParaChecksum);

      const snapshot = {
        sistema: 'CAPRI NEXUS',
        manifestVersion: 'CAPRI_NEXUS_BACKUP_V3' as const,
        tipo: 'MANUAL' as const,
        statusGeral,
        timestampIso: now.toISOString(),
        dataStr,
        horaStr,
        totalRegistros: totalRegs,
        checksumSha256: checksumCalculado,
        checksumScope: 'FULL_DATASET' as const,
        mediaNotice: 'Assinaturas digitais de O.S estão embutidas em Base64. Fotos de patrimônio e evidências de NCAC são referências canônicas de nuvem (Storage URLs).',
        manifesto: {
          origens: origensManifesto,
          geradoEm: now.toISOString(),
          destinoInformado: 'Download local direto disparado pelo navegador',
          sincronizacaoNuvem: 'Não verificada pelo navegador (armazenamento local)'
        },
        resumo: resumoDinamico,
        resumoPorCategoria,
        tabelas: {
          boletim_producao: prodEntries,
          ...firestoreData
        },
        functionalLocalData: functionalLocalDump,
        localStoragePreferences: localDumpSeguro
      };

      const jsonStr = JSON.stringify(snapshot, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const jsonFilename = `backup_capri_nexus_manual_${dateStr}_${Date.now().toString().slice(-4)}.json`;
      
      // Gatilho sequencial de download com liberação garantida
      setTimeout(() => {
        try {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = jsonFilename;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 2000);
        } catch (downloadErr) {
          console.warn('Aviso no disparo do download JSON:', downloadErr);
        }
      }, 500);

      // Download automático do dump completo do Firestore (caprinexus_full_firestore_dump.json)
      const fullDumpPayload = {
        exportedAt: now.toISOString(),
        collections: fullFirestoreDumpCollections
      };
      const fullDumpBlob = new Blob([JSON.stringify(fullDumpPayload, null, 2)], { type: 'application/json' });
      setTimeout(() => {
        try {
          const dumpUrl = URL.createObjectURL(fullDumpBlob);
          const dumpLink = document.createElement('a');
          dumpLink.href = dumpUrl;
          dumpLink.download = 'caprinexus_full_firestore_dump.json';
          document.body.appendChild(dumpLink);
          dumpLink.click();
          dumpLink.remove();
          setTimeout(() => URL.revokeObjectURL(dumpUrl), 2000);
        } catch (dumpErr) {
          console.warn('Aviso no disparo do download caprinexus_full_firestore_dump.json:', dumpErr);
        }
      }, 1100);

      // 6. Salvar registro fiel no Firestore (com propagação explícita de falha)
      const newRecord: SystemBackupRecord = {
        id: `backup-${Date.now()}`,
        dataIso: now.toISOString(),
        dataStr,
        horaStr,
        tipo: 'MANUAL',
        statusGeral,
        nomeExcel: excelFilename,
        nomeJson: jsonFilename,
        tamanhoBytes: blob.size,
        tamanhoFormatado: (blob.size / (1024 * 1024)).toFixed(2) + ' MB',
        totalRegistros: totalRegs,
        resumo: snapshot.resumo,
        status: statusGeral === 'COMPLETO' ? 'CONCLUIDO' : (statusGeral === 'PARCIAL' ? 'PARCIAL' : 'FALHO'),
        caminhoOneDrive: 'Download local gerado pelo navegador (armazenamento no cliente)',
        checksumSha256: checksumCalculado,
        sincronizacaoNuvem: 'Não verificada pelo navegador',
        errosLeitura: errosColeta.length > 0 ? errosColeta : []
      };

      let historicoGravado = false;
      try {
        await saveSystemBackupRecord(newRecord);
        historicoGravado = true;
      } catch (saveErr: any) {
        console.error('Falha ao gravar histórico de backup:', saveErr);
        addNotification?.('Arquivos gerados com sucesso, mas o registro no histórico falhou: ' + (saveErr?.message || 'Erro Firestore'), 'warning' as any);
      }

      if (historicoGravado) {
        if (statusGeral === 'COMPLETO') {
          addNotification?.(`Backup manual COMPLETO gerado com sucesso! ${totalRegs.toLocaleString('pt-BR')} registros exportados e histórico registrado.`, 'success');
        } else if (statusGeral === 'PARCIAL') {
          addNotification?.(`Backup manual PARCIAL gerado com avisos. ${errosColeta.length} coleções falharam. Verifique os logs.`, 'warning' as any);
        } else {
          addNotification?.(`Falha na extração de dados do backup manual. Nenhuma fonte foi obtida integralmente.`, 'error');
        }
      }
    } catch (err: any) {
      console.error('Erro no backup manual:', err);
      addNotification?.('Erro ao gerar backup manual: ' + err.message, 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  // Relatório de validação estrita do arquivo importado
  const [restoreValidationReport, setRestoreValidationReport] = useState<{
    valido: boolean;
    motivoBloqueio?: string;
    checksumCalculado?: string;
    checksumEsperado?: string;
    versaoSuportada?: boolean;
    totalColecoesAutorizadas?: number;
    totalRegistros?: number;
    tabelasDesconhecidas?: string[];
    checksumScopeDetectado?: 'FULL_DATASET' | 'TABLES_AND_LOCAL' | 'TABLES_ONLY';
    checksumNotice?: string;
    isPartialChecksum?: boolean;
  } | null>(null);

  const handleFileSelectedForRestore = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith('.json')) {
      addNotification?.('Por favor, selecione um arquivo de backup em formato JSON (.json).', 'error');
      e.target.value = '';
      return;
    }

    setRestoreFileName(file.name);
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const text = event.target?.result as string;
        const parsed = JSON.parse(text);

        if (!parsed || (typeof parsed !== 'object')) {
          throw new Error('Arquivo de backup inválido ou corrompido.');
        }

        // 0. Auditoria de Dados na Raiz do Arquivo (garantir que cursores, ocorrências ou OS soltas sejam validados)
        for (const [rootKey, rootVal] of Object.entries(parsed)) {
          // Checagem de contadores sequenciais na raiz (ex: talos_ncac2_max_seq_cursor: "12abc")
          if (rootKey === 'talos_ncac2_max_seq_cursor' || rootKey.startsWith('talos_ncac2_max_seq_cursor_') || rootKey.includes('cursor') || rootKey.includes('sequenciador')) {
            const seqCheck = validateSequentialCounter(rootKey, rootVal);
            if (!seqCheck.valid) {
              setRestoreValidationReport({
                valido: false,
                motivoBloqueio: `Falha no contador sequencial: ${seqCheck.error}`,
                versaoSuportada: true
              });
              setRestoreModalData(parsed);
              return;
            }
          }

          // Checagem de listas de ocorrências na raiz (ex: talos_ncac2_records_v2: [123, null])
          if (rootKey === 'talos_ncac2_records_v2' || rootKey === 'ocorrencias' || rootKey === 'nc_ac2_records') {
            const ocCheck = validateOcorrenciasList(rootKey, rootVal);
            if (!ocCheck.valid) {
              setRestoreValidationReport({
                valido: false,
                motivoBloqueio: `Falha na lista de ocorrências: ${ocCheck.error}`,
                versaoSuportada: true
              });
              setRestoreModalData(parsed);
              return;
            }
          }

          // Checagem de ordens de serviço soltas na raiz
          if ((rootKey === 'ordens_servico' || rootKey === 'tickets') && Array.isArray(rootVal)) {
            for (let rIdx = 0; rIdx < rootVal.length; rIdx++) {
              const osCheck = validateCollectionRecord('ordens_servico', rootVal[rIdx], rIdx);
              if (!osCheck.valid) {
                setRestoreValidationReport({
                  valido: false,
                  motivoBloqueio: `Falha em ordem de serviço: ${osCheck.error}`,
                  versaoSuportada: true
                });
                setRestoreModalData(parsed);
                return;
              }
            }
          }
        }

        // 1. Validar Versão Suportada
        const manifestVer = parsed.manifestVersion;
        if (!manifestVer || !SUPPORTED_BACKUP_VERSIONS.includes(manifestVer)) {
          setRestoreValidationReport({
            valido: false,
            motivoBloqueio: `Versão de manifesto não suportada ou incompatível: "${manifestVer || 'AUSENTE'}". Apenas versões homologadas (${SUPPORTED_BACKUP_VERSIONS.join(', ')}) são aceitas.`,
            versaoSuportada: false
          });
          setRestoreModalData(parsed);
          return;
        }

        // 2. Validar Estrutura de Tabelas e Coleções Autorizadas
        if (!parsed.tabelas || typeof parsed.tabelas !== 'object') {
          setRestoreValidationReport({
            valido: false,
            motivoBloqueio: 'O arquivo não contém a estrutura canônica de dados (chave "tabelas" ausente ou inválida).',
            versaoSuportada: true
          });
          setRestoreModalData(parsed);
          return;
        }

        const allowedCatalog = BACKUP_COLLECTIONS_CATALOG;
        const allowedKeys = allowedCatalog.map(c => c.key);
        const fileTableKeys = Object.keys(parsed.tabelas);
        const unknownKeys = fileTableKeys.filter(k => !allowedKeys.includes(k));

        if (unknownKeys.length > 0) {
          setRestoreValidationReport({
            valido: false,
            motivoBloqueio: `O arquivo contém coleções ou tabelas não autorizadas no catálogo oficial: ${unknownKeys.join(', ')}.`,
            versaoSuportada: true,
            tabelasDesconhecidas: unknownKeys
          });
          setRestoreModalData(parsed);
          return;
        }

        // 3. Validação Estrita de Esquema de Tabelas, Arrays, IDs Únicos e Contratos Internos
        let totalRegistrosCalculados = 0;
        const schemaErrors: string[] = [];

        for (const collKey of fileTableKeys) {
          const records = parsed.tabelas[collKey];

          // Rejeitar se a coleção não for Array
          if (!Array.isArray(records)) {
            schemaErrors.push(`A coleção "${collKey}" deve ser uma lista (Array), mas foi fornecida com tipo "${typeof records}".`);
            continue;
          }

          // Validação específica para coleções de ocorrências via validateOcorrenciasList
          if (collKey === 'nc_ac2_records' || collKey === 'nc_ac_records') {
            const ocCheck = validateOcorrenciasList(collKey, records);
            if (!ocCheck.valid) {
              schemaErrors.push(ocCheck.error || `Coleção "${collKey}" contém itens inválidos.`);
              continue;
            }
          }

          totalRegistrosCalculados += records.length;

          // Validação de identificadores e registros individuais
          const seenIds = new Set<string>();
          for (let idx = 0; idx < records.length; idx++) {
            const item = records[idx];
            if (!item || typeof item !== 'object' || Array.isArray(item)) {
              schemaErrors.push(`Coleção "${collKey}", registro #${idx + 1}: formato inválido (esperado objeto de registro, recebido '${item === null ? 'null' : (Array.isArray(item) ? 'Array' : typeof item)}'). Listas com itens inválidos ou nulos como [123, null] são proibidas.`);
              break;
            }

            const itemId = item.id !== undefined && item.id !== null ? String(item.id).trim() : '';
            if (!itemId) {
              schemaErrors.push(`Coleção "${collKey}", registro #${idx + 1}: identificador único ("id") ausente ou vazio.`);
              break;
            }

            if (seenIds.has(itemId)) {
              schemaErrors.push(`Coleção "${collKey}": identificador duplicado detectado ("${itemId}").`);
              break;
            }
            seenIds.add(itemId);

            // Validação aprofundada de regras de negócio e contratos de cada registro
            const recordValidation = validateCollectionRecord(collKey, item, idx);
            if (!recordValidation.valid) {
              schemaErrors.push(recordValidation.error || `Coleção "${collKey}", registro #${idx + 1}: registro inválido.`);
              break;
            }
          }
        }

        // Se houver qualquer falha de esquema nas coleções
        if (schemaErrors.length > 0) {
          setRestoreValidationReport({
            valido: false,
            motivoBloqueio: `Falha de validação de esquema: ${schemaErrors.slice(0, 3).join(' | ')}${schemaErrors.length > 3 ? ` (e mais ${schemaErrors.length - 3} erros)` : ''}`,
            versaoSuportada: true
          });
          setRestoreModalData(parsed);
          return;
        }

        // Validação de Contagens declaradas no manifesto
        if (parsed.totalRegistros !== undefined && parsed.totalRegistros !== null) {
          if (Number(parsed.totalRegistros) !== totalRegistrosCalculados) {
            setRestoreValidationReport({
              valido: false,
              motivoBloqueio: `Divergência de contagem: o manifesto declara ${parsed.totalRegistros} registros, mas o arquivo contém efetivamente ${totalRegistrosCalculados}.`,
              versaoSuportada: true
            });
            setRestoreModalData(parsed);
            return;
          }
        }

        // 4. Validação Estrita de Dados Funcionais Locais (NCAC 2 etc.)
        if (parsed.functionalLocalData && typeof parsed.functionalLocalData === 'object') {
          for (const [funcKey, funcVal] of Object.entries(parsed.functionalLocalData)) {
            const check = validateFunctionalDataEntry(funcKey, funcVal);
            if (!check.valid) {
              setRestoreValidationReport({
                valido: false,
                motivoBloqueio: `Dado funcional local inválido: ${check.error || 'Formato incompatível'}`,
                versaoSuportada: true
              });
              setRestoreModalData(parsed);
              return;
            }
          }
        }

        // 4.1 Validação de Preferências Locais (garantir que cursores ou ocorrências não foram inseridos indevidamente)
        if (parsed.localStoragePreferences && typeof parsed.localStoragePreferences === 'object') {
          for (const [prefKey, prefVal] of Object.entries(parsed.localStoragePreferences)) {
            if (isAllowedFunctionalKey(prefKey) || prefKey.includes('cursor') || prefKey.includes('records') || prefKey.includes('ocorrencia')) {
              const check = isAllowedFunctionalKey(prefKey) 
                ? validateFunctionalDataEntry(prefKey, prefVal)
                : (prefKey.includes('cursor') ? validateSequentialCounter(prefKey, prefVal) : validateOcorrenciasList(prefKey, prefVal));
              
              if (!check.valid) {
                setRestoreValidationReport({
                  valido: false,
                  motivoBloqueio: `Chave em preferências locais inválida: ${check.error || 'Formato incompatível'}`,
                  versaoSuportada: true
                });
                setRestoreModalData(parsed);
                return;
              }
            }
          }
        }

        // 5. Validar Checksum Criptográfico SHA-256 Real e Escopo de Cobertura
        const checksumEsperado = parsed.checksumSha256;
        if (!checksumEsperado || checksumEsperado === 'nao_calculado' || /^0+$/.test(checksumEsperado) || checksumEsperado.length !== 64) {
          setRestoreValidationReport({
            valido: false,
            motivoBloqueio: 'Checksum SHA-256 do manifesto é inválido, nulo ou sintético (ex: 64 zeros). Arquivo rejeitado por integridade.',
            checksumEsperado,
            versaoSuportada: true
          });
          setRestoreModalData(parsed);
          return;
        }

        // Testar múltiplos escopos de cobertura do checksum
        // A. FULL_DATASET: tabelas + functionalLocalData + localStoragePreferences
        const dadosFullDataset = JSON.stringify({
          tabelas: parsed.tabelas,
          functionalLocalData: parsed.functionalLocalData || {},
          localStoragePreferences: parsed.localStoragePreferences || {}
        });
        const hashFullDataset = await calcularSha256(dadosFullDataset);

        // B. TABLES_AND_LOCAL: tabelas + functionalLocalData
        let hashTablesAndLocal = '';
        if (parsed.functionalLocalData) {
          const dadosTablesAndLocal = JSON.stringify({
            tabelas: parsed.tabelas,
            functionalLocalData: parsed.functionalLocalData
          });
          hashTablesAndLocal = await calcularSha256(dadosTablesAndLocal);
        }

        // C. TABLES_ONLY: tabelas canônicas isoladas
        const dadosTablesOnly = JSON.stringify(parsed.tabelas);
        const hashTablesOnly = await calcularSha256(dadosTablesOnly);

        let checksumScopeDetectado: 'FULL_DATASET' | 'TABLES_AND_LOCAL' | 'TABLES_ONLY' | null = null;
        let hashCorrespondente = false;
        let checksumNotice = '';
        let isPartialChecksum = false;

        if (hashFullDataset === checksumEsperado) {
          hashCorrespondente = true;
          checksumScopeDetectado = 'FULL_DATASET';
          checksumNotice = 'Cobertura Integral (Full Dataset): Tabelas, dados funcionais locais e preferências conferidos e aprovados via SHA-256.';
        } else if (hashTablesAndLocal && hashTablesAndLocal === checksumEsperado) {
          hashCorrespondente = true;
          checksumScopeDetectado = 'TABLES_AND_LOCAL';
          checksumNotice = 'Cobertura Ampla: Tabelas e dados funcionais locais conferidos e aprovados via SHA-256.';
        } else if (hashTablesOnly === checksumEsperado) {
          hashCorrespondente = true;
          checksumScopeDetectado = 'TABLES_ONLY';
          const hasLocalData = parsed.functionalLocalData && Object.keys(parsed.functionalLocalData).length > 0;
          const hasPrefs = (parsed.localStoragePreferences && Object.keys(parsed.localStoragePreferences).length > 0) || (parsed.localStorageData && Object.keys(parsed.localStorageData).length > 0);
          if (hasLocalData || hasPrefs) {
            isPartialChecksum = true;
            const itensFora = [
              hasLocalData ? 'dados funcionais locais (NC/AC 2)' : null,
              hasPrefs ? 'preferências de interface do usuário' : null
            ].filter(Boolean).join(' e ');
            checksumNotice = `Atenção - Cobertura Parcial (Legado): O checksum SHA-256 deste arquivo cobre apenas as tabelas/coleções canônicas. Os seguintes dados restauráveis presentes no arquivo ficaram FORA da assinatura criptográfica: ${itensFora}.`;
          } else {
            checksumNotice = 'Cobertura de Tabelas: Checksum SHA-256 válido para as tabelas do arquivo.';
          }
        }

        // Respeitar estritamente o checksumScope declarado no manifesto:
        // Um arquivo que declarou FULL_DATASET não pode ser aceito por correspondência com escopo menor
        const declaredScope = parsed.checksumScope || parsed.escopoChecksum;
        if (declaredScope) {
          if (declaredScope === 'FULL_DATASET' && checksumScopeDetectado !== 'FULL_DATASET') {
            setRestoreValidationReport({
              valido: false,
              motivoBloqueio: `Violação de integridade de escopo: o manifesto declara explicitamente escopo "FULL_DATASET", mas os dados completos divergiram da assinatura SHA-256 informada. A correspondência parcial com escopo menor ("${checksumScopeDetectado || 'INCOMPATÍVEL'}") foi terminantemente bloqueada para impedir a importação de dados locais ou preferências não assinadas.`,
              checksumCalculado: hashFullDataset,
              checksumEsperado,
              versaoSuportada: true
            });
            setRestoreModalData(parsed);
            return;
          }
          if (declaredScope === 'TABLES_AND_LOCAL' && checksumScopeDetectado === 'TABLES_ONLY') {
            setRestoreValidationReport({
              valido: false,
              motivoBloqueio: `Violação de integridade de escopo: o manifesto declara escopo "TABLES_AND_LOCAL", mas os dados funcionais locais não coincidem com o checksum SHA-256. Bloqueado por segurança.`,
              checksumCalculado: hashTablesAndLocal,
              checksumEsperado,
              versaoSuportada: true
            });
            setRestoreModalData(parsed);
            return;
          }
        }

        if (!hashCorrespondente) {
          setRestoreValidationReport({
            valido: false,
            motivoBloqueio: `Divergência de integridade criptográfica: o hash SHA-256 calculado do arquivo difere do checksum declarado no manifesto (${checksumEsperado.slice(0, 16)}...). O arquivo pode ter sido adulterado ou corrompido.`,
            checksumCalculado: hashTablesOnly,
            checksumEsperado,
            versaoSuportada: true
          });
          setRestoreModalData(parsed);
          return;
        }

        // Arquivo Íntegro, Esquema Validado e Homologado
        setRestoreValidationReport({
          valido: true,
          checksumCalculado: checksumEsperado,
          checksumEsperado,
          versaoSuportada: true,
          totalColecoesAutorizadas: fileTableKeys.length,
          totalRegistros: totalRegistrosCalculados,
          checksumScopeDetectado: checksumScopeDetectado || 'TABLES_ONLY',
          checksumNotice,
          isPartialChecksum
        });
        setRestoreModalData(parsed);
      } catch (err: any) {
        console.error('Erro ao ler arquivo de backup:', err);
        addNotification?.('Falha ao processar arquivo de backup: ' + (err.message || 'Formato inválido'), 'error');
        setRestoreValidationReport(null);
        setRestoreModalData(null);
      } finally {
        e.target.value = '';
      }
    };
    reader.readAsText(file);
  };

  const handleExecuteRestore = async () => {
    if (!restoreModalData || !restoreValidationReport?.valido) {
      addNotification?.('A restauração está bloqueada pois o arquivo não foi aprovado na validação de integridade.', 'error');
      return;
    }
    setIsRestoring(true);

    try {
      addNotification?.('Gerando snapshot de segurança pré-restauração com paginação completa...', 'info');

      // 0. Gerar Snapshot de Segurança Pré-Restauração (Rollback Automático com Paginação Completa e SQL)
      let rollbackSalvoComSucesso = false;
      try {
        const rollbackCollections = BACKUP_COLLECTIONS_CATALOG.filter(c => !c.isSql);
        const rollbackData: Record<string, any[]> = {};
        
        // Coleta integral de todas as coleções sem truncamento
        for (const coll of rollbackCollections) {
          const allDocs: any[] = [];
          let lastDoc: any = null;
          let keepFetching = true;
          while (keepFetching) {
            let q = db.collection(coll.key).limit(500);
            if (lastDoc) q = q.startAfter(lastDoc);
            const snap = await q.get();
            if (snap.empty) {
              keepFetching = false;
              break;
            }
            snap.docs.forEach(d => allDocs.push({ id: d.id, ...d.data() }));
            if (snap.docs.length < 500) {
              keepFetching = false;
            } else {
              lastDoc = snap.docs[snap.docs.length - 1];
            }
          }
          rollbackData[coll.key] = allDocs;
        }

        // Coleta de registros SQL atuais para o rollback
        let rollbackSql: any[] = [];
        try {
          rollbackSql = await fetchProductionEntriesFromTurso();
        } catch (_) {}

        // Dados locais funcionais atuais (incluindo cursores anuais)
        const rollbackFunctionalLocal: Record<string, any> = {};
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && isAllowedFunctionalKey(k)) {
            const val = localStorage.getItem(k);
            if (val) {
              try {
                rollbackFunctionalLocal[k] = JSON.parse(val);
              } catch {
                rollbackFunctionalLocal[k] = val;
              }
            }
          }
        }

        const dadosRollbackParaChecksum = JSON.stringify({
          boletim_producao: rollbackSql,
          ...rollbackData
        });
        const checksumRollback = await calcularSha256(dadosRollbackParaChecksum);

        // Snapshot de rollback estruturado de forma 100% compatível com o importador
        const rollbackSnapshot = {
          sistema: 'CAPRI NEXUS',
          manifestVersion: 'CAPRI_NEXUS_BACKUP_V3' as const,
          tipo: 'MANUAL' as const,
          statusGeral: 'COMPLETO' as const,
          timestampIso: new Date().toISOString(),
          origem: 'Snapshot de salvaguarda gerado automaticamente antes de aplicar restauração',
          totalRegistros: rollbackSql.length + Object.values(rollbackData).reduce((a, b) => a + b.length, 0),
          checksumSha256: checksumRollback,
          tabelas: {
            boletim_producao: rollbackSql,
            ...rollbackData
          },
          functionalLocalData: rollbackFunctionalLocal
        };

        const rollbackBlob = new Blob([JSON.stringify(rollbackSnapshot, null, 2)], { type: 'application/json' });
        const rollbackUrl = URL.createObjectURL(rollbackBlob);
        const rollbackA = document.createElement('a');
        rollbackA.href = rollbackUrl;
        rollbackA.download = `backup_seguranca_rollback_${Date.now()}.json`;
        document.body.appendChild(rollbackA);
        rollbackA.click();
        rollbackA.remove();
        setTimeout(() => URL.revokeObjectURL(rollbackUrl), 2000);
        rollbackSalvoComSucesso = true;
      } catch (rollbackErr) {
        console.error('Falha crítica ao gerar salvaguarda pré-restauração:', rollbackErr);
        throw new Error('Não foi possível gerar a salvaguarda de segurança pré-restauração. Operação cancelada para proteger os dados.');
      }

      if (!rollbackSalvoComSucesso) {
        throw new Error('Salvaguarda não concluída.');
      }

      addNotification?.('Salvaguarda gerada com sucesso! Iniciando gravação de dados...', 'info');

      // 1. Restaurar Dados Funcionais Locais (NCAC 2 etc.) e Preferências Seguras
      let keysRestoredCount = 0;
      const falhasRestauracao: string[] = [];

      if (restoreModalData.functionalLocalData && typeof restoreModalData.functionalLocalData === 'object') {
        for (const [key, val] of Object.entries(restoreModalData.functionalLocalData)) {
          if (isAllowedFunctionalKey(key)) {
            const check = validateFunctionalDataEntry(key, val);
            if (check.valid) {
              try {
                const finalVal = check.normalizedValue !== undefined ? check.normalizedValue : val;
                localStorage.setItem(key, typeof finalVal === 'string' ? finalVal : JSON.stringify(finalVal));
                keysRestoredCount++;
              } catch (lsErr: any) {
                falhasRestauracao.push(`Chave local "${key}": ${lsErr?.message || 'Quota do localStorage excedida'}`);
              }
            }
          }
        }
      }

      const rawPreferences = restoreModalData.localStoragePreferences || restoreModalData.localStorageData;
      if (rawPreferences && typeof rawPreferences === 'object') {
        const chavesProtegidas = ['talos_user', 'user_email', 'auth_token', 'session_id', 'sessiontoken', 'token', 'refreshtoken', 'firebase:authUser'];
        for (const [key, val] of Object.entries(rawPreferences)) {
          try {
            if (chavesProtegidas.some(p => key.toLowerCase().includes(p.toLowerCase()))) continue;
            if (ALLOWED_PREFERENCE_PREFIXES.some(p => key.startsWith(p)) && typeof val === 'string') {
              localStorage.setItem(key, val);
              keysRestoredCount++;
            }
          } catch (prefErr: any) {
            falhasRestauracao.push(`Preferência "${key}": ${prefErr?.message || 'Falha de gravação local'}`);
          }
        }
      }

      // 2. Restaurar Coleções no Banco Firestore e Turso SQL
      let collectionsRestoredCount = 0;
      let sqlRestoredCount = 0;

      if (restoreModalData.tabelas && typeof restoreModalData.tabelas === 'object') {
        for (const [collKey, records] of Object.entries(restoreModalData.tabelas)) {
          if (Array.isArray(records) && records.length > 0) {
            
            // Caso 2A: Tabela SQL Turso (boletim_producao) - Gravação real e conferência integral (100% dos registros)
            if (collKey === 'boletim_producao') {
              try {
                addNotification?.(`Restaurando ${records.length} apontamentos no banco SQL Turso...`, 'info');
                await batchSaveProductionEntriesToTurso(records as ProductionEntry[]);
                
                // Conferência integral de 100% dos registros gravados no Turso SQL via Map
                const currentRows = await fetchProductionEntriesFromTurso();
                const rowsMap = new Map<string, ProductionEntry>();
                currentRows.forEach(r => {
                  if (r && r.id) rowsMap.set(String(r.id), r);
                });

                const missingIds: string[] = [];
                const divergentFields: string[] = [];

                for (const rec of records) {
                  const recId = String(rec.id);
                  const found = rowsMap.get(recId);
                  if (!found) {
                    missingIds.push(recId);
                    continue;
                  }
                  // Conferir campos essenciais de negócio
                  if (String(found.data || '') !== String(rec.data || '')) {
                    divergentFields.push(`ID ${recId}: data esperada '${rec.data}', obtida '${found.data}'`);
                  }
                  if (String(found.turno || '') !== String(rec.turno || '')) {
                    divergentFields.push(`ID ${recId}: turno esperado '${rec.turno}', obtido '${found.turno}'`);
                  }
                  if (String(found.setor || '') !== String(rec.setor || '')) {
                    divergentFields.push(`ID ${recId}: setor esperado '${rec.setor}', obtido '${found.setor}'`);
                  }
                  if (Number(found.qtddSacas || 0) !== Number(rec.qtddSacas || 0)) {
                    divergentFields.push(`ID ${recId}: sacas esperadas '${rec.qtddSacas}', obtidas '${found.qtddSacas}'`);
                  }
                }

                if (missingIds.length > 0) {
                  throw new Error(`Inconsistência SQL: ${missingIds.length} de ${records.length} registros restaurados não foram localizados no banco Turso pós-gravação (IDs: ${missingIds.slice(0, 3).join(', ')}${missingIds.length > 3 ? '...' : ''}).`);
                }

                if (divergentFields.length > 0) {
                  throw new Error(`Inconsistência de integridade SQL: divergência em campos essenciais pós-gravação (${divergentFields.slice(0, 3).join(' | ')}).`);
                }

                sqlRestoredCount += records.length;
                collectionsRestoredCount += records.length;
                console.log(`[Restauração SQL] Conferência integral aprovada: 100% dos ${records.length} registros conferidos com sucesso no Turso.`);
              } catch (sqlErr: any) {
                console.error('Falha na restauração do Turso SQL:', sqlErr);
                falhasRestauracao.push(`Turso SQL (boletim_producao): ${sqlErr?.message || 'Erro de conexão/gravação'}`);
              }
              continue;
            }

            // Caso 2B: Coleções Cloud Firestore em lotes atômicos com contagem verificada
            try {
              const batchSize = 250;
              let collCommittedCount = 0;
              for (let i = 0; i < records.length; i += batchSize) {
                const chunk = records.slice(i, i + batchSize);
                const batch = db.batch();
                let chunkValidCount = 0;
                for (const item of chunk) {
                  if (item && item.id) {
                    const docRef = db.collection(collKey).doc(String(item.id));
                    const { id, ...dataWithoutId } = item;
                    
                    // Proteção estrita: jamais restaurar senhas ou tokens de usuários
                    if (collKey === 'users') {
                      delete (dataWithoutId as any).password;
                      delete (dataWithoutId as any).senha;
                      delete (dataWithoutId as any).passwordHash;
                      delete (dataWithoutId as any).sessionToken;
                      delete (dataWithoutId as any).token;
                      delete (dataWithoutId as any).refreshToken;
                    }

                    batch.set(docRef, dataWithoutId, { merge: true });
                    chunkValidCount++;
                  }
                }
                if (chunkValidCount > 0) {
                  await batch.commit();
                  collCommittedCount += chunkValidCount;
                }
              }
              collectionsRestoredCount += collCommittedCount;
            } catch (collErr: any) {
              console.warn(`Aviso na restauração da coleção ${collKey} no Firestore:`, collErr);
              falhasRestauracao.push(`${collKey}: ${collErr?.message || 'Falha de gravação'}`);
            }
          }
        }
      }

      // 3. Registrar Log de Auditoria
      try {
        await db.collection('auditLogs').add({
          action: 'RESTORE_SYSTEM_BACKUP',
          user: localStorage.getItem('user_email') || 'Administrador',
          timestamp: new Date(),
          details: {
            fileName: restoreFileName,
            manifestVersion: restoreModalData.manifestVersion || 'CAPRI_NEXUS_BACKUP_V3',
            totalRegistrosArquivo: restoreModalData.totalRegistros || collectionsRestoredCount,
            keysRestored: keysRestoredCount,
            recordsRestored: collectionsRestoredCount,
            sqlRecordsRestored: sqlRestoredCount,
            status: falhasRestauracao.length === 0 ? 'SUCESSO_TOTAL' : 'PARCIAL_COM_FALHAS',
            falhas: falhasRestauracao
          }
        });
      } catch {}

      if (falhasRestauracao.length === 0) {
        addNotification?.(`Restauração integral CONCLUÍDA com sucesso! ${collectionsRestoredCount.toLocaleString('pt-BR')} registros gravados (incluindo SQL Turso).`, 'success');
      } else {
        addNotification?.(`Restauração concluída parcialmente com ${falhasRestauracao.length} falha(s). Nem todos os dados foram restaurados: ${falhasRestauracao.slice(0, 2).join(' | ')}.`, 'error');
      }

      setRestoreModalData(null);
      setRestoreValidationReport(null);

      // Recarrega a página após delay para re-hidratar os dados em todos os módulos
      setTimeout(() => {
        window.location.reload();
      }, 2500);
    } catch (err: any) {
      console.error('Erro na restauração:', err);
      addNotification?.('Erro durante a restauração: ' + err.message, 'error');
      setIsRestoring(false);
    }
  };

  // Filtragem dos backups
  const filteredBackups = backups.filter(b => {
    if (typeFilter !== 'ALL' && b.tipo !== typeFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = (b.nomeExcel || '').toLowerCase().includes(q) || (b.nomeJson || '').toLowerCase().includes(q);
      const matchDate = (b.dataStr || '').includes(q) || (b.horaStr || '').includes(q);
      if (!matchName && !matchDate) return false;
    }
    return true;
  });

  const latestBackup = backups[0];
  const totalBackupsCount = backups.length;
  const autoBackupsCount = backups.filter(b => b.tipo === 'AUTOMATICO').length;
  const manualBackupsCount = backups.filter(b => b.tipo === 'MANUAL').length;

  return (
    <div className="space-y-6">
      {/* 4 Cards de Indicadores do Topo */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Card 1: Último Backup */}
        <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm backdrop-blur-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Último Backup</span>
            <div className={`p-2 rounded-xl ${
              latestBackup?.statusGeral === 'COMPLETO' 
                ? 'bg-emerald-500/10 text-emerald-500' 
                : latestBackup?.statusGeral === 'PARCIAL' 
                  ? 'bg-amber-500/10 text-amber-500' 
                  : latestBackup 
                    ? 'bg-emerald-500/10 text-emerald-500' 
                    : 'bg-slate-500/10 text-slate-400'
            }`}>
              <CheckCircle2 size={18} />
            </div>
          </div>
          <div className="text-lg sm:text-xl font-black text-slate-800 dark:text-slate-100 font-mono mt-1 truncate">
            {latestBackup ? `${latestBackup.dataStr} às ${latestBackup.horaStr}` : 'Nenhum confirmado'}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-medium flex items-center gap-1">
            {latestBackup ? (
              <>
                <span className={`w-1.5 h-1.5 rounded-full ${
                  latestBackup.statusGeral === 'PARCIAL' 
                    ? 'bg-amber-500' 
                    : latestBackup.checksumSha256 
                      ? 'bg-emerald-500' 
                      : 'bg-slate-400'
                }`}></span>
                <span>
                  {latestBackup.statusGeral === 'PARCIAL' 
                    ? 'Snapshot Parcial' 
                    : latestBackup.checksumSha256 
                      ? 'Snapshot Íntegro (SHA-256)' 
                      : 'Snapshot Registrado'}
                </span>
              </>
            ) : (
              <span>Aguardando primeira execução</span>
            )}
          </p>
        </div>

        {/* Card 2: Backups Realizados */}
        <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm backdrop-blur-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Histórico de Cópias</span>
            <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-500">
              <Database size={18} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-indigo-600 dark:text-indigo-400 font-mono mt-1">
            {totalBackupsCount}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {autoBackupsCount} automáticos • {manualBackupsCount} manuais
          </p>
        </div>

        {/* Card 3: Registros Totais */}
        <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm backdrop-blur-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Registros no Snapshot</span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500">
              <Layers size={18} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-amber-600 dark:text-amber-400 font-mono mt-1">
            {latestBackup?.totalRegistros ? latestBackup.totalRegistros.toLocaleString('pt-BR') : '--'}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {latestBackup ? 'Turso SQL + Cloud Firestore' : 'Sem snapshot carregado'}
          </p>
        </div>

        {/* Card 4: Destino do Arquivo Local / OneDrive */}
        <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm backdrop-blur-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Destino do Arquivo</span>
            <div className="p-2 rounded-xl bg-blue-500/10 text-blue-500">
              <HardDrive size={18} />
            </div>
          </div>
          <div className="text-sm font-black text-blue-600 dark:text-blue-400 mt-1 truncate">
            {latestBackup?.nomeJson ? 'Download / Pasta Local' : 'Pronto para Download'}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Sincronização: {latestBackup?.sincronizacaoNuvem || 'Não verificada pelo navegador'}
          </p>
        </div>
      </div>

      {/* Caixa de Destaque: Pasta de Destino e Ações */}
      <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950/80 to-slate-900 border border-indigo-500/30 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-bold border border-indigo-500/40">
              <ShieldCheck size={14} className="text-indigo-400" />
              <span>Rotina Diária Automática • Agendada de Segunda a Sexta às 17:00h</span>
            </div>

            <h3 className="text-base sm:text-lg font-black">
              Diretório Local Recomendado para Sincronização via OneDrive
            </h3>

            <p className="text-xs text-slate-300 leading-relaxed">
              O script de automação grava cópias diárias com carimbo de data em formato <strong>Excel Multi-Abas (.xlsx)</strong> e <strong>Dump Estruturado (.json)</strong> na pasta local abaixo. Para salvaguarda em nuvem corporativa, mantenha este diretório sincronizado pelo aplicativo oficial do OneDrive:
            </p>

            {/* Path Box */}
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-black/60 border border-slate-700/80 font-mono text-xs text-amber-300 select-all break-all">
              <span className="flex-1 truncate">{ONEDRIVE_PATH}</span>
              <button
                type="button"
                onClick={handleCopyPath}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold shrink-0 transition flex items-center gap-1 cursor-pointer"
                title="Copiar caminho"
              >
                <Copy size={13} />
                <span>{copiedPath ? 'Copiado!' : 'Copiar'}</span>
              </button>
            </div>
            <div className="text-[11px] text-slate-400">
              * O backup manual disparado pelo navegador baixa os arquivos diretamente no seu dispositivo com validação de hash SHA-256.
            </div>
          </div>

          {/* Botões de Ação Rápida */}
          <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleExecuteManualBackup}
              disabled={isGenerating || isRestoring}
              className="px-5 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 active:from-emerald-700 active:to-teal-700 text-white font-bold text-xs uppercase tracking-wider shadow-lg shadow-emerald-950/40 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isGenerating ? (
                <>
                  <RotateCcw size={16} className="animate-spin" />
                  <span>Gerando Backup Geral...</span>
                </>
              ) : (
                <>
                  <Download size={16} />
                  <span>Fazer Backup Manual Agora</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isGenerating || isRestoring}
              className="px-5 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 active:from-indigo-700 active:to-blue-700 text-white font-bold text-xs uppercase tracking-wider shadow-lg shadow-indigo-950/40 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isRestoring ? (
                <>
                  <RotateCcw size={16} className="animate-spin" />
                  <span>Restaurando Sistema...</span>
                </>
              ) : (
                <>
                  <Upload size={16} />
                  <span>Restaurar Backup</span>
                </>
              )}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleFileSelectedForRestore}
              className="hidden"
            />

            <div className="text-[11px] text-slate-400 text-center lg:text-right font-medium">
              💡 Baixa imediatamente ou restaura a base completa de todos os módulos.
            </div>
          </div>
        </div>
      </div>

      {/* Barra de Filtros do Histórico */}
      <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3.5 top-3 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar no histórico por nome do arquivo ou data..."
              className="w-full pl-9 pr-3.5 py-2 text-xs sm:text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as any)}
              className="px-3 py-2 text-xs font-bold rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="ALL">Todos os Tipos (Automático e Manual)</option>
              <option value="AUTOMATICO">Apenas Automáticos (17:00h — Seg a Sex)</option>
              <option value="MANUAL">Apenas Manuais</option>
            </select>
          </div>
        </div>
      </div>

      {/* Tabela com Histórico de Backups */}
      <div className="bg-white/90 dark:bg-slate-900/90 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-md overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Database size={16} className="text-indigo-500" />
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
              Histórico de Backups do Sistema ({filteredBackups.length})
            </h4>
          </div>
          <span className="text-[11px] text-slate-400">
            Armazenamento local / Sincronização via OneDrive
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950/80 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-5 py-3.5 text-left">Data & Horário</th>
                <th className="px-5 py-3.5 text-left">Tipo de Execução</th>
                <th className="px-5 py-3.5 text-left">Arquivos Gerados</th>
                <th className="px-5 py-3.5 text-left">Registros Consolidados</th>
                <th className="px-5 py-3.5 text-left">Tamanho</th>
                <th className="px-5 py-3.5 text-center">Integridade / Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredBackups.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    <Database size={28} className="mx-auto mb-2 opacity-40" />
                    <p className="font-bold text-sm text-slate-300">Nenhum backup encontrado no histórico</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Clique em "Fazer Backup Manual Agora" para gerar sua primeira cópia completa.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredBackups.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    {/* Data / Hora */}
                    <td className="px-5 py-3.5 font-mono text-xs font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {b.dataStr} às {b.horaStr}
                    </td>

                    {/* Tipo */}
                    <td className="px-5 py-3.5">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                        b.tipo === 'AUTOMATICO'
                          ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20'
                          : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${b.tipo === 'AUTOMATICO' ? 'bg-blue-500' : 'bg-amber-500'}`}></span>
                        {b.tipo === 'AUTOMATICO' ? 'Rotina Automática (17:00)' : 'Execução Manual'}
                      </span>
                    </td>

                    {/* Arquivos */}
                    <td className="px-5 py-3.5">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                          <FileSpreadsheet size={13} className="text-emerald-500 shrink-0" />
                          <span className="truncate max-w-xs">{b.nomeExcel}</span>
                        </div>
                        <div className="flex items-center gap-1.5 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                          <HardDrive size={13} className="text-indigo-400 shrink-0" />
                          <span className="truncate max-w-xs">{b.nomeJson}</span>
                        </div>
                        {b.checksumSha256 && (
                          <div className="text-[9px] font-mono text-slate-400 truncate max-w-xs" title={`SHA-256: ${b.checksumSha256}`}>
                            SHA256: {b.checksumSha256.slice(0, 12)}...
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Registros */}
                    <td className="px-5 py-3.5">
                      <div className="font-mono font-bold text-slate-900 dark:text-slate-100">
                        {b.totalRegistros.toLocaleString('pt-BR')} registros
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        Armazém ({b.resumo?.boletim_producao || 0}) • Usuários ({b.resumo?.users || 0}) • Auditoria ({b.resumo?.auditLogs || 0})
                      </div>
                    </td>

                    {/* Tamanho */}
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-300">
                      {b.tamanhoFormatado || 'N/A'}
                    </td>

                    {/* Status Fiel */}
                    <td className="px-5 py-3.5 text-center">
                      {b.statusGeral === 'PARCIAL' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[10px] font-bold border border-amber-500/20" title={b.errosLeitura?.join(' | ') || 'Algumas fontes falharam na leitura'}>
                          <AlertTriangle size={12} />
                          <span>Parcial ({b.errosLeitura?.length || 0} avisos)</span>
                        </span>
                      ) : b.statusGeral === 'FALHO' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 text-[10px] font-bold border border-rose-500/20">
                          <X size={12} />
                          <span>Falha na Coleta</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold border border-emerald-500/20">
                          <CheckCircle2 size={12} />
                          <span>Completo</span>
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de Confirmação Explícita de Restauração de Backup */}
      {restoreModalData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden p-6 space-y-5 text-slate-800 dark:text-slate-100">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-rose-500/10 text-rose-500 border border-rose-500/20">
                  <AlertTriangle size={24} />
                </div>
                <div>
                  <h3 className="text-base font-black uppercase tracking-wider text-slate-900 dark:text-white">
                    Confirmar Restauração do Sistema
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Arquivo selecionado: <span className="font-mono text-indigo-500">{restoreFileName}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRestoreModalData(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition"
              >
                <X size={18} />
              </button>
            </div>

            {/* Caixa de Alerta Crítico e Rollback Automático */}
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 space-y-2">
              <div className="flex items-center gap-2 font-bold text-xs uppercase tracking-wider">
                <ShieldCheck size={16} className="text-amber-500 shrink-0" />
                <span>Salvaguarda Automática Ativa (Rollback Point)</span>
              </div>
              <p className="text-xs leading-relaxed">
                Antes de efetuar as gravações, o sistema <strong>baixará automaticamente um arquivo de rollback</strong> (<code className="font-mono text-indigo-400">backup_seguranca_rollback_*.json</code>) com os dados atuais do banco. A importação realiza <em>upsert</em> preservando IDs existentes e não afeta senhas de login de usuários.
              </p>
            </div>

            {/* Detalhes do Snapshot */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-3 text-xs max-h-60 overflow-y-auto">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Prévia de Dados do Arquivo
                </span>
                <span className="font-mono text-[10px] text-indigo-500 font-bold">
                  {restoreModalData.manifestVersion || 'Formato Legado V2'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-slate-400">Data do Snapshot:</span>{' '}
                  <strong className="text-slate-800 dark:text-slate-200 font-mono">
                    {restoreModalData.dataStr || restoreModalData.dataBackup?.slice(0, 10) || 'N/A'} {restoreModalData.horaStr || ''}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400">Total de Registros:</span>{' '}
                  <strong className="text-slate-800 dark:text-slate-200 font-mono">
                    {restoreModalData.totalRegistros?.toLocaleString('pt-BR') || 'Múltiplos'}
                  </strong>
                </div>
              </div>

              {/* Relatório de Validação e Integridade Pré-Restauração */}
              {restoreValidationReport && !restoreValidationReport.valido && (
                <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 space-y-1.5">
                  <div className="flex items-center gap-2 font-black text-xs uppercase tracking-wider text-rose-600 dark:text-rose-400">
                    <X size={16} className="shrink-0" />
                    <span>Bloqueio de Segurança: Arquivo Inválido ou Corrompido</span>
                  </div>
                  <p className="text-xs leading-relaxed font-medium">
                    {restoreValidationReport.motivoBloqueio}
                  </p>
                  <p className="text-[11px] text-rose-600/80 dark:text-rose-400/80">
                    Por segurança, a restauração deste arquivo foi bloqueada para proteger a integridade dos dados da empresa.
                  </p>
                </div>
              )}

              {restoreValidationReport && restoreValidationReport.valido && (
                <div className={`p-3.5 rounded-xl border space-y-1.5 ${
                  restoreValidationReport.isPartialChecksum 
                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300' 
                    : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                }`}>
                  <div className="flex items-center gap-2 font-bold text-xs uppercase tracking-wider">
                    {restoreValidationReport.isPartialChecksum ? (
                      <>
                        <AlertTriangle size={16} className="text-amber-500 shrink-0" />
                        <span className="text-amber-600 dark:text-amber-400">Validação Aprovada com Ressalva de Escopo</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span className="text-emerald-600 dark:text-emerald-400">Validação de Integridade Integral Aprovada (SHA-256)</span>
                      </>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed">
                    {restoreValidationReport.checksumNotice || `Assinatura SHA-256 recalculada e coincidente com o manifesto. ${restoreValidationReport.totalColecoesAutorizadas || 0} coleções catalogadas verificadas.`}
                  </p>
                  <div className="text-[10px] opacity-80 font-mono">
                    Escopo detectado: {restoreValidationReport.checksumScopeDetectado || 'FULL_DATASET'} • {restoreValidationReport.totalColecoesAutorizadas || 0} coleções • {restoreValidationReport.totalRegistros?.toLocaleString('pt-BR')} registros
                  </div>
                </div>
              )}

              {/* Tabela de Impacto por Coleção */}
              {restoreModalData.tabelas && typeof restoreModalData.tabelas === 'object' && (
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                    Coleções a Serem Processadas ({Object.keys(restoreModalData.tabelas).length})
                  </div>
                  <div className="space-y-1">
                    {Object.entries(restoreModalData.tabelas).map(([k, v]) => {
                      const count = Array.isArray(v) ? v.length : 0;
                      if (count === 0) return null;
                      return (
                        <div key={k} className="flex items-center justify-between py-0.5 text-[11px] border-b border-slate-100 dark:border-slate-800/60">
                          <span className="font-mono text-slate-700 dark:text-slate-300">{k}</span>
                          <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                            {count.toLocaleString('pt-BR')} itens
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Ações */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setRestoreModalData(null)}
                disabled={isRestoring}
                className="px-4 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleExecuteRestore}
                disabled={isRestoring || !restoreValidationReport?.valido}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 active:from-rose-700 active:to-red-700 text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-rose-950/40 transition flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {isRestoring ? (
                  <>
                    <RotateCcw size={15} className="animate-spin" />
                    <span>Restaurando Sistema...</span>
                  </>
                ) : (
                  <>
                    <FileCheck size={15} />
                    <span>Confirmar e Restaurar Backup</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
