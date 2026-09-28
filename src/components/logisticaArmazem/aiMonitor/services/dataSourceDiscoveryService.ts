// src/components/logisticaArmazem/aiMonitor/services/dataSourceDiscoveryService.ts
// Descoberta e Priorização de Origem de Dados (SharePoint, OneDrive, Excel Online, Power BI REST)
// Garante o fluxo corporativo homologado: Fonte Real -> Sistema TALOS -> IA (Sem scraping visual)

import { DiscoveredDataSource, ContratoLogistico } from '../types';
import { PowerBiRestService } from './powerBiRestService';
import { MicrosoftGraphService } from './microsoftGraphService';
import { SchemaAutoMapperService } from './schemaAutoMapperService';

export class DataSourceDiscoveryService {
  /**
   * Descobre e analisa as fontes primárias de um Dataset do Power BI
   * Se a fonte for SharePoint ou Excel, estabelece prioridade direta sobre ela
   */
  static async discoverSources(datasetId: string, workspaceId: string = 'me'): Promise<{
    datasources: DiscoveredDataSource[];
    fontePrioritaria: DiscoveredDataSource | null;
  }> {
    const datasources = await PowerBiRestService.getDatasetDatasources(datasetId, workspaceId);
    
    // Procura por fontes de alta prioridade (SharePoint / Excel Online / SQL)
    const prioritaria = datasources.find(ds => ds.prioridadeOrigem) || (datasources.length > 0 ? datasources[0] : null);

    return {
      datasources,
      fontePrioritaria: prioritaria
    };
  }

  /**
   * Ingestão direta de dados a partir de uma Lista do SharePoint
   */
  static async ingestFromSharePointList(siteId: string, listId: string): Promise<ContratoLogistico[]> {
    const rawItems = await MicrosoftGraphService.getSharePointListItems(siteId, listId);
    if (!rawItems || rawItems.length === 0) {
      return [];
    }
    return SchemaAutoMapperService.mapToContratos(rawItems);
  }

  /**
   * Ingestão direta de dados a partir de uma Planilha do Excel Online
   */
  static async ingestFromExcelOnline(driveId: string, itemId: string): Promise<ContratoLogistico[]> {
    const rawRecords = await MicrosoftGraphService.readExcelWorkbook(driveId, itemId);
    if (!rawRecords || rawRecords.length === 0) {
      return [];
    }
    return SchemaAutoMapperService.mapToContratos(rawRecords);
  }

  /**
   * Ingestão direta de dados a partir de um Dataset do Power BI via DAX Query
   */
  static async ingestFromPowerBiDataset(datasetId: string, tableName: string = 'Embarques'): Promise<ContratoLogistico[]> {
    // Monta DAX query padrão para extração tabular direta
    const daxQuery = `EVALUATE TOPN(1500, '${tableName}')`;
    try {
      const rawRecords = await PowerBiRestService.executeDaxQuery(datasetId, daxQuery);
      if (rawRecords && rawRecords.length > 0) {
        return SchemaAutoMapperService.mapToContratos(rawRecords);
      }
    } catch (err: any) {
      console.warn(`DAX query na tabela '${tableName}' falhou, tentando consultar primeira tabela disponível:`, err.message);
      // Fallback: tenta DAX com nome genérico de tabela de contratos/logística
      const fallbackQuery = `EVALUATE TOPN(1500, 'Contratos')`;
      const fallbackRecords = await PowerBiRestService.executeDaxQuery(datasetId, fallbackQuery);
      return SchemaAutoMapperService.mapToContratos(fallbackRecords);
    }
    return [];
  }
}
