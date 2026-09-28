// src/components/logisticaArmazem/aiMonitor/services/powerBiRestService.ts
// Integração oficial com a Power BI REST API (v1.0)
// Consulta de Workspaces, Relatórios, Datasets, Origens de Dados e Execução de DAX Queries

import { 
  PowerBiWorkspace, 
  PowerBiReport, 
  PowerBiDataset, 
  PowerBiDatasource,
  PowerBiRefreshInfo,
  DiscoveredDataSource
} from '../types';
import { MicrosoftAuthService } from './microsoftAuthService';

const POWER_BI_API_BASE = 'https://api.powerbi.com/v1.0/myorg';

export class PowerBiRestService {
  /**
   * Executa uma requisição autenticada à Power BI REST API
   */
  private static async pbiFetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const headers = MicrosoftAuthService.getAuthHeaders();
    const url = endpoint.startsWith('http') ? endpoint : `${POWER_BI_API_BASE}${endpoint}`;

    const res = await fetch(url, {
      ...options,
      headers: {
        ...headers,
        ...(options.headers || {})
      }
    });

    if (!res.ok) {
      let errorMsg = `Erro na Power BI REST API (${res.status} ${res.statusText})`;
      try {
        const errorJson = await res.json();
        if (errorJson.error && errorJson.error.message) {
          errorMsg = errorJson.error.message;
        }
      } catch {
        // Ignora se não for JSON
      }
      throw new Error(errorMsg);
    }

    if (res.status === 202 || res.status === 204) {
      return {} as T;
    }

    return await res.json();
  }

  /**
   * Lista todos os Workspaces acessíveis pelo usuário corporativo
   */
  static async listWorkspaces(): Promise<PowerBiWorkspace[]> {
    try {
      const data: any = await this.pbiFetch('/groups');
      if (!data.value || !Array.isArray(data.value)) return [];

      return data.value.map((w: any) => ({
        id: w.id,
        name: w.name,
        isReadOnly: !!w.isReadOnly,
        isOnDedicatedCapacity: !!w.isOnDedicatedCapacity
      }));
    } catch (err: any) {
      console.warn('Erro ao listar workspaces via API Power BI:', err.message);
      // Se não tiver permissão para listar todos os grupos, retorna workspace pessoal
      return [
        {
          id: 'me',
          name: 'Meu Workspace Pessoal (Default)',
          isReadOnly: false,
          isOnDedicatedCapacity: false
        }
      ];
    }
  }

  /**
   * Lista relatórios em um Workspace ou no Workspace pessoal
   */
  static async listReports(workspaceId: string = 'me'): Promise<PowerBiReport[]> {
    const endpoint = workspaceId === 'me' ? '/reports' : `/groups/${workspaceId}/reports`;
    const data: any = await this.pbiFetch(endpoint);
    if (!data.value || !Array.isArray(data.value)) return [];

    return data.value.map((r: any) => ({
      id: r.id,
      name: r.name,
      datasetId: r.datasetId,
      webUrl: r.webUrl,
      embedUrl: r.embedUrl
    }));
  }

  /**
   * Lista Datasets (Modelos Semânticos) em um Workspace
   */
  static async listDatasets(workspaceId: string = 'me'): Promise<PowerBiDataset[]> {
    const endpoint = workspaceId === 'me' ? '/datasets' : `/groups/${workspaceId}/datasets`;
    const data: any = await this.pbiFetch(endpoint);
    if (!data.value || !Array.isArray(data.value)) return [];

    return data.value.map((d: any) => ({
      id: d.id,
      name: d.name,
      configuredBy: d.configuredBy,
      isRefreshable: !!d.isRefreshable,
      webUrl: d.webUrl
    }));
  }

  /**
   * Identifica as origens de dados subjacentes (Datasources) de um Dataset
   * Permite descobrir se a fonte é Excel, SharePoint, SQL Server, etc.
   */
  static async getDatasetDatasources(datasetId: string, workspaceId: string = 'me'): Promise<DiscoveredDataSource[]> {
    const endpoint = workspaceId === 'me' 
      ? `/datasets/${datasetId}/datasources` 
      : `/groups/${workspaceId}/datasets/${datasetId}/datasources`;

    try {
      const data: any = await this.pbiFetch(endpoint);
      if (!data.value || !Array.isArray(data.value)) return [];

      return data.value.map((ds: any) => {
        const typeStr = (ds.datasourceType || '').toLowerCase();
        let tipo: any = 'DESCONHECIDA';
        let prioridade = false;

        if (typeStr.includes('sharepoint') || typeStr.includes('sharepointlist')) {
          tipo = 'SHAREPOINT';
          prioridade = true;
        } else if (typeStr.includes('file') || typeStr.includes('excel') || typeStr.includes('folder')) {
          tipo = 'EXCEL_ONLINE';
          prioridade = true;
        } else if (typeStr.includes('sql') || typeStr.includes('sqlserver')) {
          tipo = 'SQL_SERVER';
          prioridade = true;
        } else if (typeStr.includes('azuresql')) {
          tipo = 'AZURE_SQL';
          prioridade = true;
        } else if (typeStr.includes('dataflow')) {
          tipo = 'DATAFLOW';
        } else if (typeStr.includes('web') || typeStr.includes('odata')) {
          tipo = 'API_EXTERNA';
        } else {
          tipo = 'DATASET_NATIVO';
        }

        return {
          tipo,
          datasourceType: ds.datasourceType,
          connectionString: ds.connectionDetails?.url || ds.connectionDetails?.path || JSON.stringify(ds.connectionDetails || {}),
          caminhoOuUrl: ds.connectionDetails?.path || ds.connectionDetails?.url,
          servidor: ds.connectionDetails?.server,
          bancoDados: ds.connectionDetails?.database,
          prioridadeOrigem: prioridade
        };
      });
    } catch (err: any) {
      console.warn('Não foi possível extrair metadados de datasources do dataset:', err.message);
      return [];
    }
  }

  /**
   * Executa uma DAX Query oficial no dataset do Power BI sem raspagem visual
   * Endpoint oficial: `POST /datasets/{datasetId}/executeQueries`
   */
  static async executeDaxQuery(datasetId: string, daxQuery: string): Promise<Record<string, any>[]> {
    const endpoint = `/datasets/${datasetId}/executeQueries`;
    const payload = {
      queries: [
        {
          query: daxQuery
        }
      ],
      serializerSettings: {
        includeNulls: true
      }
    };

    const data: any = await this.pbiFetch(endpoint, {
      method: 'POST',
      body: JSON.stringify(payload)
    });

    if (data.results && data.results[0] && data.results[0].tables && data.results[0].tables[0]) {
      const rows = data.results[0].tables[0].rows || [];
      // Limpa os nomes das colunas que o Power BI retorna com prefixo de tabela (ex: 'Embarques[Contrato]' -> 'Contrato')
      return rows.map((row: any) => {
        const cleanRow: Record<string, any> = {};
        Object.keys(row).forEach((k) => {
          const cleanKey = k.includes('[') ? k.substring(k.indexOf('[') + 1, k.indexOf(']')) : k;
          cleanRow[cleanKey] = row[k];
        });
        return cleanRow;
      });
    }

    return [];
  }

  /**
   * Obtém o histórico de atualização do dataset
   */
  static async getDatasetRefreshHistory(datasetId: string, workspaceId: string = 'me'): Promise<PowerBiRefreshInfo[]> {
    const endpoint = workspaceId === 'me'
      ? `/datasets/${datasetId}/refreshes?$top=5`
      : `/groups/${workspaceId}/datasets/${datasetId}/refreshes?$top=5`;

    try {
      const data: any = await this.pbiFetch(endpoint);
      if (!data.value || !Array.isArray(data.value)) return [];

      return data.value.map((r: any) => ({
        id: String(r.id || ''),
        refreshType: r.refreshType || 'Scheduled',
        startTime: r.startTime,
        endTime: r.endTime,
        status: r.status || 'Completed',
        serviceExceptionJson: r.serviceExceptionJson
      }));
    } catch {
      return [];
    }
  }
}
