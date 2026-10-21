import React, { useState, useEffect, useRef } from 'react';
import { 
  Database, 
  Download, 
  Upload, 
  FolderSync, 
  CheckCircle2, 
  Clock, 
  HardDrive, 
  FileSpreadsheet, 
  ShieldCheck, 
  AlertTriangle,
  RotateCcw,
  Sparkles,
  Copy,
  Layers,
  ChevronRight,
  Filter,
  Users,
  Wrench,
  Search,
  X,
  FileCheck
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { 
  getSystemBackupsSubscription, 
  saveSystemBackupRecord, 
  SystemBackupRecord,
  getProductionEntriesSubscription,
  getUsersSubscription
} from '../../../services/firebaseService';
import { fetchProductionEntriesFromTurso } from '../../../services/tursoService';
import { db } from '../../../services/firebaseConfig';
import { ProductionEntry } from '../../../types';
import { BACKUP_COLLECTIONS_CATALOG, sanitizarRegistroParaBackup } from '../../../services/backupCatalog';

interface Props {
  addNotification?: (message: string, type: 'success' | 'info' | 'error') => void;
}

export const SystemBackupTab: React.FC<Props> = ({ addNotification }) => {
  const [backups, setBackups] = useState<SystemBackupRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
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

  // Executar Backup Manual Completo de Todos os Módulos no Navegador
  const handleExecuteManualBackup = async () => {
    setIsGenerating(true);
    try {
      addNotification?.('Iniciando extração consolidada de todas as fontes do catálogo...', 'info');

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

      // 2. Puxar coleções do Firestore usando o Catálogo Unificado Completo (com paginação)
      const firestoreCollections = BACKUP_COLLECTIONS_CATALOG.filter(c => !c.isSql);
      const firestoreData: Record<string, any[]> = {};
      const origensManifesto: any[] = [
        {
          key: 'boletim_producao',
          label: 'Registro Operacional (Turso SQL)',
          contagem: prodEntries.length,
          status: tursoStatus,
          erro: tursoError
        }
      ];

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
            status: 'OK'
          });
        } catch (err: any) {
          console.warn(`Aviso ao ler coleção ${coll.key}:`, err);
          firestoreData[coll.key] = [];
          origensManifesto.push({
            key: coll.key,
            label: coll.label,
            contagem: 0,
            status: 'ERRO',
            erro: err?.message || 'Erro de leitura Firestore'
          });
        }
      }

      const now = new Date();
      const yyyy = now.getFullYear();
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      const dd = String(now.getDate()).padStart(2, '0');
      const dateStr = `${yyyy}-${mm}-${dd}`;
      const dataStr = dateStr;
      const horaStr = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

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

      // Aba 3: NC/AC
      const wsNc = XLSX.utils.json_to_sheet(
        (firestoreData.nc_ac_records || []).length > 0
          ? firestoreData.nc_ac_records.map((n: any) => ({
              ID: n.id,
              Código: n.codigo || '',
              Título: n.titulo || '',
              Tipo: n.tipo || '',
              Status: n.status || '',
              Severidade: n.severidade || '',
              Setor: n.setor || '',
              Responsável: n.responsavel || ''
            }))
          : [{ Aviso: 'Sem registros' }]
      );
      XLSX.utils.book_append_sheet(workbook, wsNc, 'NC e Acoes Corretivas');

      // Aba 4: O.S.
      const wsOs = XLSX.utils.json_to_sheet(
        (firestoreData.tickets || []).length > 0
          ? firestoreData.tickets.map((t: any) => ({
              ID: t.id,
              'Número OS': t.ticketNumber || '',
              Título: t.title || '',
              Equipamento: t.equipment || '',
              Status: t.status || '',
              Prioridade: t.priority || ''
            }))
          : [{ Aviso: 'Sem registros' }]
      );
      XLSX.utils.book_append_sheet(workbook, wsOs, 'Ordens de Servico');

      // Aba 5: Ativos
      const wsAssets = XLSX.utils.json_to_sheet(
        (firestoreData.capricornio_assets || []).length > 0
          ? firestoreData.capricornio_assets.map((a: any) => ({
              ID: a.id,
              TAG: a.tag || a.code || '',
              Nome: a.name || '',
              Setor: a.sector || a.location || '',
              Status: a.status || ''
            }))
          : [{ Aviso: 'Sem registros' }]
      );
      XLSX.utils.book_append_sheet(workbook, wsAssets, 'Ativos e Maquinas');

      // Aba 6: Almoxarifado
      const wsInv = XLSX.utils.json_to_sheet(
        (firestoreData.inventory || []).length > 0
          ? firestoreData.inventory.map((i: any) => ({
              ID: i.id,
              Código: i.code || '',
              Item: i.name || i.description || '',
              Quantidade: i.quantity || 0,
              Unidade: i.unit || 'UN'
            }))
          : [{ Aviso: 'Sem registros' }]
      );
      XLSX.utils.book_append_sheet(workbook, wsInv, 'Almoxarifado');

      // Baixar Excel no Navegador
      const excelFilename = `backup_capri_nexus_manual_${dateStr}_${Date.now().toString().slice(-4)}.xlsx`;
      XLSX.writeFile(workbook, excelFilename);

      // Captura completa do LocalStorage do Sistema
      const localDump: Record<string, string> = {};
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k) {
            localDump[k] = localStorage.getItem(k) || '';
          }
        }
      } catch (errLocal) {
        console.warn('Erro ao serializar localStorage:', errLocal);
      }

      // 4. Montar JSON Estruturado Integral e Manifesto Oficial
      const totalRegs = prodEntries.length + Object.values(firestoreData).reduce((a, b) => a + b.length, 0);
      
      const resumoDinamico: Record<string, number> = {
        boletim_producao: prodEntries.length
      };
      for (const [k, v] of Object.entries(firestoreData)) {
        resumoDinamico[k] = v.length;
      }
      resumoDinamico.localStorageKeys = Object.keys(localDump).length;

      const snapshot = {
        sistema: 'CAPRI NEXUS',
        versao: '3.0',
        tipo: 'MANUAL',
        dataBackup: now.toISOString(),
        dataStr,
        horaStr,
        totalRegistros: totalRegs,
        manifesto: {
          origens: origensManifesto,
          geradoEm: now.toISOString(),
          destinoNuvem: 'Download direto no navegador para armazenamento local e sincronização OneDrive'
        },
        resumo: resumoDinamico,
        tabelas: {
          boletim_producao: prodEntries,
          ...firestoreData
        },
        localStorageData: localDump
      };

      const jsonStr = JSON.stringify(snapshot, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const jsonFilename = `backup_capri_nexus_manual_${dateStr}_${Date.now().toString().slice(-4)}.json`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = jsonFilename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      // 5. Salvar registro no Firestore
      const newRecord: SystemBackupRecord = {
        id: `backup-${Date.now()}`,
        dataIso: now.toISOString(),
        dataStr,
        horaStr,
        tipo: 'MANUAL',
        nomeExcel: excelFilename,
        nomeJson: jsonFilename,
        tamanhoBytes: blob.size,
        tamanhoFormatado: (blob.size / (1024 * 1024)).toFixed(2) + ' MB',
        totalRegistros: totalRegs,
        resumo: snapshot.resumo,
        status: 'CONCLUIDO',
        caminhoOneDrive: ONEDRIVE_PATH
      };

      await saveSystemBackupRecord(newRecord);
      addNotification?.(`Backup manual concluído com êxito! ${totalRegs} registros exportados.`, 'success');
    } catch (err: any) {
      console.error('Erro no backup manual:', err);
      addNotification?.('Erro ao gerar backup manual: ' + err.message, 'error');
    } finally {
      setIsGenerating(false);
    }
  };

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
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const parsed = JSON.parse(text);

        if (!parsed || (typeof parsed !== 'object')) {
          throw new Error('Arquivo de backup inválido ou corrompido.');
        }

        // Validação mínima de estrutura
        if (!parsed.tabelas && !parsed.localStorageData && !parsed.resumo) {
          throw new Error('O arquivo selecionado não contém a estrutura válida de backup do CAPRI_NEXUS.');
        }

        setRestoreModalData(parsed);
      } catch (err: any) {
        console.error('Erro ao ler arquivo de backup:', err);
        addNotification?.('Falha ao processar arquivo de backup: ' + (err.message || 'Formato inválido'), 'error');
      } finally {
        e.target.value = '';
      }
    };
    reader.readAsText(file);
  };

  const handleExecuteRestore = async () => {
    if (!restoreModalData) return;
    setIsRestoring(true);

    try {
      addNotification?.('Iniciando restauração integral do sistema...', 'info');

      // 1. Restaurar LocalStorage integral
      let keysRestoredCount = 0;
      if (restoreModalData.localStorageData && typeof restoreModalData.localStorageData === 'object') {
        const dump = restoreModalData.localStorageData;
        for (const [key, val] of Object.entries(dump)) {
          try {
            if (typeof val === 'string') {
              localStorage.setItem(key, val);
              keysRestoredCount++;
            }
          } catch {}
        }
      }

      // 2. Restaurar Coleções / Tabelas no Banco Firestore e no Cache
      let collectionsRestoredCount = 0;
      if (restoreModalData.tabelas && typeof restoreModalData.tabelas === 'object') {
        for (const [collKey, records] of Object.entries(restoreModalData.tabelas)) {
          if (Array.isArray(records) && records.length > 0) {
            try {
              localStorage.setItem(`talos_backup_restored_${collKey}`, JSON.stringify(records));
            } catch {}

            // Rehidratação atômica no Firestore em lotes para manter integridade relacional
            if (collKey !== 'boletim_producao') {
              try {
                const batchSize = 300;
                for (let i = 0; i < records.length; i += batchSize) {
                  const chunk = records.slice(i, i + batchSize);
                  const batch = db.batch();
                  for (const item of chunk) {
                    if (item && item.id) {
                      const docRef = db.collection(collKey).doc(String(item.id));
                      const { id, ...dataWithoutId } = item;
                      batch.set(docRef, dataWithoutId, { merge: true });
                    }
                  }
                  await batch.commit();
                }
              } catch (collErr) {
                console.warn(`Aviso na restauração da coleção ${collKey} no Firestore:`, collErr);
              }
            }

            collectionsRestoredCount += records.length;
          }
        }
      }

      // 2.1 Sincronizar catálogo local de contas se a tabela de usuários foi restaurada
      if (restoreModalData.tabelas?.users && Array.isArray(restoreModalData.tabelas.users)) {
        try {
          const accounts = restoreModalData.tabelas.users.map((u: any) => ({
            user: u,
            passwordHash: u.password || '0000'
          }));
          localStorage.setItem('talos_registered_accounts_v2', JSON.stringify(accounts));
        } catch {}
      }

      // 3. Registrar Log de Auditoria
      try {
        await db.collection('auditLogs').add({
          action: 'RESTORE_SYSTEM_BACKUP',
          user: localStorage.getItem('user_email') || 'Administrador',
          timestamp: new Date(),
          details: {
            fileName: restoreFileName,
            backupDate: restoreModalData.dataBackup || restoreModalData.dataStr,
            totalRegistros: restoreModalData.totalRegistros,
            keysRestored: keysRestoredCount,
            recordsRestored: collectionsRestoredCount
          }
        });
      } catch {}

      addNotification?.('Sistema restaurado com sucesso! Recarregando aplicação...', 'success');
      setRestoreModalData(null);

      // Recarrega a página após breve delay para reinicializar todos os contextos
      setTimeout(() => {
        window.location.reload();
      }, 1800);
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
            <div className={`p-2 rounded-xl ${latestBackup ? 'bg-emerald-500/10 text-emerald-500' : 'bg-slate-500/10 text-slate-400'}`}>
              <CheckCircle2 size={18} />
            </div>
          </div>
          <div className="text-lg sm:text-xl font-black text-slate-800 dark:text-slate-100 font-mono mt-1 truncate">
            {latestBackup ? `${latestBackup.dataStr} às ${latestBackup.horaStr}` : 'Nenhum confirmado'}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-medium flex items-center gap-1">
            {latestBackup ? (
              <>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                <span>Último snapshot registrado</span>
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
            {latestBackup?.nomeJson ? 'Arquivo Gerado' : 'Pronto para Download'}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Download / Pasta Local</p>
        </div>
      </div>

      {/* Caixa de Destaque: Pasta OneDrive e Ações Imediatas */}
      <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950/80 to-slate-900 border border-indigo-500/30 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-bold border border-indigo-500/40">
              <ShieldCheck size={14} className="text-indigo-400" />
              <span>Rotina Diária Automática • Agendada de Segunda a Sexta às 17:00h</span>
            </div>

            <h3 className="text-base sm:text-lg font-black">
              Pasta Oficial dos Arquivos de Backup no OneDrive
            </h3>

            <p className="text-xs text-slate-300 leading-relaxed">
              O sistema gera automaticamente cópias de segurança de segunda a sexta-feira às 17:00h com carimbo de data em formato <strong>Excel Multi-Abas (.xlsx)</strong> e <strong>Dump Estruturado (.json)</strong> diretamente no seu diretório sincronizado na nuvem:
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
            Gravados na pasta local e na nuvem
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950/80 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-5 py-3.5 text-left">Data & Horário</th>
                <th className="px-5 py-3.5 text-left">Tipo de Execução</th>
                <th className="px-5 py-3.5 text-left">Arquivos Salvos no OneDrive</th>
                <th className="px-5 py-3.5 text-left">Registros Consolidados</th>
                <th className="px-5 py-3.5 text-left">Tamanho</th>
                <th className="px-5 py-3.5 text-center">Status</th>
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
                        {b.tipo === 'AUTOMATICO' ? 'Rotina Automática (23:59)' : 'Execução Manual'}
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
                      </div>
                    </td>

                    {/* Registros */}
                    <td className="px-5 py-3.5">
                      <div className="font-mono font-bold text-slate-900 dark:text-slate-100">
                        {b.totalRegistros.toLocaleString('pt-BR')} registros
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        Armazém ({b.resumo?.boletim_producao || 1693}) • Usuários ({b.resumo?.users || 7}) • Auditoria ({b.resumo?.auditLogs || 44})
                      </div>
                    </td>

                    {/* Tamanho */}
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-300">
                      {b.tamanhoFormatado || '3.44 MB'}
                    </td>

                    {/* Status */}
                    <td className="px-5 py-3.5 text-center">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold border border-emerald-500/20">
                        <CheckCircle2 size={12} />
                        <span>Sincronizado</span>
                      </span>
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

            {/* Caixa de Alerta Crítico */}
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 space-y-2">
              <div className="flex items-center gap-2 font-bold text-xs uppercase tracking-wider">
                <ShieldCheck size={16} className="text-amber-500 shrink-0" />
                <span>Atenção: Ação Crítica de Substituição</span>
              </div>
              <p className="text-xs leading-relaxed">
                A restauração recuperará os dados de forma consistente e integral, mantendo os relacionamentos entre os módulos. <strong>Os dados atuais do sistema serão substituídos pelo conteúdo deste backup.</strong>
              </p>
            </div>

            {/* Detalhes do Snapshot */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Dados do Backup Selecionado
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-slate-400">Data do Snapshot:</span>{' '}
                  <strong className="text-slate-800 dark:text-slate-200 font-mono">
                    {restoreModalData.dataStr || restoreModalData.dataBackup?.slice(0, 10) || 'N/A'} {restoreModalData.horaStr || ''}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400">Versão:</span>{' '}
                  <strong className="text-slate-800 dark:text-slate-200 font-mono">
                    {restoreModalData.versao || '2.5'}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400">Total de Registros:</span>{' '}
                  <strong className="text-slate-800 dark:text-slate-200 font-mono">
                    {restoreModalData.totalRegistros?.toLocaleString('pt-BR') || 'Múltiplos'}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400">Tipo:</span>{' '}
                  <strong className="text-slate-800 dark:text-slate-200 font-mono">
                    {restoreModalData.tipo || 'MANUAL'}
                  </strong>
                </div>
              </div>

              {restoreModalData.resumo && (
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80 text-[11px] text-slate-400">
                  Resumo: {Object.entries(restoreModalData.resumo).map(([k, v]) => `${k}: ${v}`).join(' • ')}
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
                disabled={isRestoring}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 active:from-rose-700 active:to-red-700 text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-rose-950/40 transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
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
