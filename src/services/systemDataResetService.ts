// src/services/systemDataResetService.ts
// Serviço Central de Zeramento e Higienização de Dados do Sistema TALOS para Produção

import { db } from './firebaseConfig';
import { almoxarifadoService } from './almoxarifadoService';
import { manutencaoService } from './manutencaoService';

export interface ResetModuleResult {
  moduleName: string;
  clearedCollections: string[];
  deletedDocsCount: number;
  success: boolean;
  error?: string;
}

export class SystemDataResetService {
  /**
   * Remove todos os documentos de uma coleção do Firestore em lotes (batch)
   */
  private async clearFirestoreCollection(collectionName: string): Promise<number> {
    try {
      const snap = await db.collection(collectionName).get();
      const count = snap.docs.length;

      if (count > 0) {
        // Firestore limita batches a 500 operações
        const chunkSize = 400;
        for (let i = 0; i < snap.docs.length; i += chunkSize) {
          const chunk = snap.docs.slice(i, i + chunkSize);
          const batch = db.batch();
          chunk.forEach(doc => batch.delete(doc.ref));
          await batch.commit();
        }
      }

      // Define flag de limpo no LocalStorage e apaga cache
      try {
        localStorage.setItem(`talos_cleared_${collectionName}`, 'true');
        localStorage.removeItem(`talos_cache_${collectionName}`);
      } catch (_) {}

      return count;
    } catch (err) {
      console.warn(`[SystemDataResetService] Aviso ao limpar coleção '${collectionName}':`, err);
      // Mesmo se offline, marca como limpo no LocalStorage
      try {
        localStorage.setItem(`talos_cleared_${collectionName}`, 'true');
        localStorage.removeItem(`talos_cache_${collectionName}`);
      } catch (_) {}
      return 0;
    }
  }

  /**
   * Zera todos os dados de testes e mocks do Almoxarifado
   */
  public async resetAlmoxarifado(): Promise<ResetModuleResult> {
    try {
      await almoxarifadoService.clearAllData();
      return {
        moduleName: 'Almoxarifado',
        clearedCollections: ['almoxarifado_itens', 'almoxarifado_movimentacoes', 'almoxarifado_solicitacoes'],
        deletedDocsCount: 0,
        success: true
      };
    } catch (err: any) {
      return {
        moduleName: 'Almoxarifado',
        clearedCollections: ['almoxarifado_itens'],
        deletedDocsCount: 0,
        success: false,
        error: err?.message
      };
    }
  }

  /**
   * Zera todos os dados de testes e rotinas de Manutenção e O.S
   */
  public async resetManutencao(): Promise<ResetModuleResult> {
    try {
      await manutencaoService.clearAllData();
      return {
        moduleName: 'Ordens de Serviço & Preventivas',
        clearedCollections: ['ordens_servico', 'manutencao_preventivas'],
        deletedDocsCount: 0,
        success: true
      };
    } catch (err: any) {
      return {
        moduleName: 'Ordens de Serviço & Preventivas',
        clearedCollections: ['ordens_servico'],
        deletedDocsCount: 0,
        success: false,
        error: err?.message
      };
    }
  }

  /**
   * Zera todos os dados de Termonebulização (FOG)
   */
  public async resetFog(): Promise<ResetModuleResult> {
    const c1 = await this.clearFirestoreCollection('fog');
    const c2 = await this.clearFirestoreCollection('fog_armadilhas');
    return {
      moduleName: 'Termonebulização (FOG)',
      clearedCollections: ['fog', 'fog_armadilhas'],
      deletedDocsCount: c1 + c2,
      success: true
    };
  }

  /**
   * Zera todos os dados do Armazém (Boletim de Produção, Metas, Turnos)
   */
  public async resetArmazem(): Promise<ResetModuleResult> {
    const c1 = await this.clearFirestoreCollection('warehouse_daily_entries');
    const c2 = await this.clearFirestoreCollection('warehouse_turnos_config');
    const c3 = await this.clearFirestoreCollection('warehouse_metas_config');

    // Chaves de localStorage do armazém
    try {
      Object.keys(localStorage).forEach(k => {
        if (k.startsWith('talos_warehouse_') || k.startsWith('cap_warehouse_')) {
          localStorage.removeItem(k);
        }
      });
    } catch (_) {}

    return {
      moduleName: 'Armazém (Produção & Jornadas)',
      clearedCollections: ['warehouse_daily_entries', 'warehouse_turnos_config', 'warehouse_metas_config'],
      deletedDocsCount: c1 + c2 + c3,
      success: true
    };
  }

  /**
   * Zera Movimentação de Carga
   */
  public async resetMovimentacaoCarga(): Promise<ResetModuleResult> {
    const c1 = await this.clearFirestoreCollection('movimentacao_cargas');
    const c2 = await this.clearFirestoreCollection('movimentacao_field_tickets');
    try {
      Object.keys(localStorage).forEach(k => {
        if (k.includes('movimentacao') || k.includes('cargo_records')) {
          localStorage.removeItem(k);
        }
      });
    } catch (_) {}
    return {
      moduleName: 'Movimentação de Carga',
      clearedCollections: ['movimentacao_cargas', 'movimentacao_field_tickets'],
      deletedDocsCount: c1 + c2,
      success: true
    };
  }

  /**
   * Zera Café de Terceiros
   */
  public async resetCafeTerceiros(): Promise<ResetModuleResult> {
    const c = await this.clearFirestoreCollection('cafe_terceiros_movements');
    try {
      Object.keys(localStorage).forEach(k => {
        if (k.includes('cafe_terceiros') || k.includes('third_party')) {
          localStorage.removeItem(k);
        }
      });
    } catch (_) {}
    return {
      moduleName: 'Café de Terceiros',
      clearedCollections: ['cafe_terceiros_movements'],
      deletedDocsCount: c,
      success: true
    };
  }

  /**
   * Zera Logística do Armazém & Balança
   */
  public async resetLogistica(): Promise<ResetModuleResult> {
    const c1 = await this.clearFirestoreCollection('logistica_armazem_embarques');
    const c2 = await this.clearFirestoreCollection('logistica_balanca_pesagens');
    return {
      moduleName: 'Logística Armazém & Balança',
      clearedCollections: ['logistica_armazem_embarques', 'logistica_balanca_pesagens'],
      deletedDocsCount: c1 + c2,
      success: true
    };
  }

  /**
   * Zera Consumo de GLP (Gás)
   */
  public async resetGlp(): Promise<ResetModuleResult> {
    const c = await this.clearFirestoreCollection('glp_registros');
    try {
      Object.keys(localStorage).forEach(k => {
        if (k.includes('glp')) localStorage.removeItem(k);
      });
    } catch (_) {}
    return {
      moduleName: 'Consumo de GLP',
      clearedCollections: ['glp_registros'],
      deletedDocsCount: c,
      success: true
    };
  }

  /**
   * Zera Inventário Patrimonial (Ativos & Setores)
   */
  public async resetPatrimonio(): Promise<ResetModuleResult> {
    const c1 = await this.clearFirestoreCollection('patrimonio_ativos');
    const c2 = await this.clearFirestoreCollection('patrimonio_setores');
    const c3 = await this.clearFirestoreCollection('inventario_patrimonial');
    return {
      moduleName: 'Inventário Patrimonial',
      clearedCollections: ['patrimonio_ativos', 'patrimonio_setores', 'inventario_patrimonial'],
      deletedDocsCount: c1 + c2 + c3,
      success: true
    };
  }

  /**
   * Zera Não Conformidades (NC/AC)
   */
  public async resetNaoConformidades(): Promise<ResetModuleResult> {
    const c1 = await this.clearFirestoreCollection('nao_conformidades');
    const c2 = await this.clearFirestoreCollection('acoes_corretivas');
    return {
      moduleName: 'Não Conformidades (NC/AC)',
      clearedCollections: ['nao_conformidades', 'acoes_corretivas'],
      deletedDocsCount: c1 + c2,
      success: true
    };
  }

  /**
   * Zera Plano de Ação 5W2H
   */
  public async resetPlanoAcao(): Promise<ResetModuleResult> {
    const c1 = await this.clearFirestoreCollection('plano_acao_5w2h');
    const c2 = await this.clearFirestoreCollection('action_items');
    return {
      moduleName: 'Plano de Ação 5W2H',
      clearedCollections: ['plano_acao_5w2h', 'action_items'],
      deletedDocsCount: c1 + c2,
      success: true
    };
  }

  /**
   * Zera Controle de Goteiras & Pluviometria
   */
  public async resetGoteirasPluviometria(): Promise<ResetModuleResult> {
    const c1 = await this.clearFirestoreCollection('goteiras_records');
    const c2 = await this.clearFirestoreCollection('pluviometro_registros');
    return {
      moduleName: 'Controle de Goteiras & Pluviometria',
      clearedCollections: ['goteiras_records', 'pluviometro_registros'],
      deletedDocsCount: c1 + c2,
      success: true
    };
  }

  /**
   * Zera Gestão (Absenteísmo, Horas Extras, Nuvem de Ideias, Avaliação de Desempenho)
   */
  public async resetGestao(): Promise<ResetModuleResult> {
    const c1 = await this.clearFirestoreCollection('absenteismo_registros');
    const c2 = await this.clearFirestoreCollection('absenteismo_ferias');
    const c3 = await this.clearFirestoreCollection('absenteismo_ex_funcionarios');
    const c4 = await this.clearFirestoreCollection('horas_extras');
    const c5 = await this.clearFirestoreCollection('talos_he_overtime_records');
    const c6 = await this.clearFirestoreCollection('nuvem_ideias');
    const c7 = await this.clearFirestoreCollection('avaliacao_desempenho');

    try {
      Object.keys(localStorage).forEach(k => {
        if (
          k.includes('absenteismo') ||
          k.includes('he_') ||
          k.includes('nuvem') ||
          k.includes('avaliacao_desempenho')
        ) {
          localStorage.removeItem(k);
        }
      });
    } catch (_) {}

    return {
      moduleName: 'Gestão (Absenteísmo, Horas Extras, Ideias, Avaliação)',
      clearedCollections: [
        'absenteismo_registros',
        'absenteismo_ferias',
        'absenteismo_ex_funcionarios',
        'horas_extras',
        'nuvem_ideias',
        'avaliacao_desempenho'
      ],
      deletedDocsCount: c1 + c2 + c3 + c4 + c5 + c6 + c7,
      success: true
    };
  }

  /**
   * Executa a limpeza geral de TODOS os módulos do sistema TALOS
   */
  public async resetAllModules(): Promise<ResetModuleResult[]> {
    const results: ResetModuleResult[] = [];

    results.push(await this.resetAlmoxarifado());
    results.push(await this.resetManutencao());
    results.push(await this.resetFog());
    results.push(await this.resetArmazem());
    results.push(await this.resetMovimentacaoCarga());
    results.push(await this.resetCafeTerceiros());
    results.push(await this.resetLogistica());
    results.push(await this.resetGlp());
    results.push(await this.resetPatrimonio());
    results.push(await this.resetNaoConformidades());
    results.push(await this.resetPlanoAcao());
    results.push(await this.resetGoteirasPluviometria());
    results.push(await this.resetGestao());

    // Marca flag de sanitização total no cliente
    try {
      localStorage.setItem('talos_system_sanitized_v6', 'true');
      localStorage.setItem('talos_all_modules_cleared_for_production', 'true');
    } catch (_) {}

    return results;
  }
}

export const systemDataResetService = new SystemDataResetService();
export default systemDataResetService;
