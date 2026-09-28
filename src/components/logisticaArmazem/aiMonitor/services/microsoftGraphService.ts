// src/components/logisticaArmazem/aiMonitor/services/microsoftGraphService.ts
// Integração oficial com a Microsoft Graph API (v1.0)
// Acesso a SharePoint, OneDrive, Excel Online e envio real de e-mails corporativos via Mail.Send

import { 
  GraphDriveItem, 
  GraphSharePointSite, 
  GraphSharePointList, 
  GraphEmailPayload 
} from '../types';
import { MicrosoftAuthService } from './microsoftAuthService';

const GRAPH_BASE_URL = 'https://graph.microsoft.com/v1.0';

export class MicrosoftGraphService {
  /**
   * Executa uma requisição autenticada à Microsoft Graph API
   */
  private static async graphFetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const headers = MicrosoftAuthService.getAuthHeaders();
    const url = endpoint.startsWith('http') ? endpoint : `${GRAPH_BASE_URL}${endpoint}`;

    const res = await fetch(url, {
      ...options,
      headers: {
        ...headers,
        ...(options.headers || {})
      }
    });

    if (!res.ok) {
      let errorMsg = `Erro na Microsoft Graph API (${res.status} ${res.statusText})`;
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
   * Obtém o perfil do usuário logado no Microsoft 365
   */
  static async getMyProfile(): Promise<any> {
    return await this.graphFetch('/me');
  }

  /**
   * Lista arquivos e pastas do OneDrive do usuário (focado em planilhas e relatórios)
   */
  static async listOneDriveFiles(folderId?: string): Promise<GraphDriveItem[]> {
    const endpoint = folderId 
      ? `/me/drive/items/${folderId}/children?$select=id,name,size,webUrl,folder,lastModifiedDateTime`
      : `/me/drive/root/children?$select=id,name,size,webUrl,folder,lastModifiedDateTime`;
    
    const data: any = await this.graphFetch(endpoint);
    if (!data.value || !Array.isArray(data.value)) return [];

    return data.value.map((item: any) => ({
      id: item.id,
      name: item.name,
      size: item.size,
      webUrl: item.webUrl,
      isFolder: !!item.folder,
      lastModifiedDateTime: item.lastModifiedDateTime
    }));
  }

  /**
   * Pesquisa sites do SharePoint na organização
   */
  static async searchSharePointSites(query: string = 'Logística'): Promise<GraphSharePointSite[]> {
    const endpoint = `/sites?search=${encodeURIComponent(query)}&$select=id,displayName,webUrl,description`;
    const data: any = await this.graphFetch(endpoint);
    if (!data.value || !Array.isArray(data.value)) return [];

    return data.value.map((site: any) => ({
      id: site.id,
      displayName: site.displayName || site.name || 'Site SharePoint',
      webUrl: site.webUrl,
      description: site.description
    }));
  }

  /**
   * Lista as listas disponíveis em um site do SharePoint
   */
  static async listSharePointLists(siteId: string): Promise<GraphSharePointList[]> {
    const endpoint = `/sites/${siteId}/lists?$select=id,displayName,webUrl,description`;
    const data: any = await this.graphFetch(endpoint);
    if (!data.value || !Array.isArray(data.value)) return [];

    return data.value.map((list: any) => ({
      id: list.id,
      displayName: list.displayName || 'Lista SharePoint',
      webUrl: list.webUrl,
      description: list.description
    }));
  }

  /**
   * Obtém os itens e registros reais de uma lista do SharePoint
   */
  static async getSharePointListItems(siteId: string, listId: string): Promise<Record<string, any>[]> {
    const endpoint = `/sites/${siteId}/lists/${listId}/items?expand=fields&$top=500`;
    const data: any = await this.graphFetch(endpoint);
    if (!data.value || !Array.isArray(data.value)) return [];

    return data.value.map((item: any) => item.fields || {});
  }

  /**
   * Lê tabelas ou planilhas do Excel Online diretamente sem download de arquivo
   */
  static async readExcelWorkbook(driveId: string, itemId: string): Promise<Record<string, any>[]> {
    // 1. Tenta listar tabelas nomeadas da pasta de trabalho
    try {
      const tablesData: any = await this.graphFetch(
        `/drives/${driveId}/items/${itemId}/workbook/tables`
      );

      if (tablesData.value && tablesData.value.length > 0) {
        const tableId = tablesData.value[0].id;
        // Lê as linhas da tabela
        const rowsData: any = await this.graphFetch(
          `/drives/${driveId}/items/${itemId}/workbook/tables/${tableId}/rows`
        );
        const headersData: any = await this.graphFetch(
          `/drives/${driveId}/items/${itemId}/workbook/tables/${tableId}/headerRowRange`
        );

        const headers = headersData.values?.[0] || [];
        const rows = rowsData.value || [];

        return rows.map((r: any) => {
          const rowValues = r.values?.[0] || [];
          const obj: Record<string, any> = {};
          headers.forEach((h: string, idx: number) => {
            obj[String(h).trim()] = rowValues[idx];
          });
          return obj;
        });
      }
    } catch (tableErr) {
      console.warn('Tabela nomeada não encontrada, tentando ler usedRange da primeira aba:', tableErr);
    }

    // 2. Fallback: Lê o intervalo utilizado da primeira planilha (usedRange)
    const worksheetsData: any = await this.graphFetch(
      `/drives/${driveId}/items/${itemId}/workbook/worksheets`
    );

    if (!worksheetsData.value || worksheetsData.value.length === 0) {
      throw new Error('Nenhuma planilha encontrada no arquivo Excel.');
    }

    const firstSheetId = worksheetsData.value[0].id;
    const rangeData: any = await this.graphFetch(
      `/drives/${driveId}/items/${itemId}/workbook/worksheets/${firstSheetId}/usedRange`
    );

    const values: any[][] = rangeData.values || [];
    if (values.length < 2) return [];

    const headers = values[0].map(h => String(h || '').trim());
    const records: Record<string, any>[] = [];

    for (let i = 1; i < values.length; i++) {
      const row = values[i];
      // Ignora linhas totalmente vazias
      if (row.every((cell: any) => cell === null || cell === '')) continue;

      const obj: Record<string, any> = {};
      headers.forEach((header, colIdx) => {
        if (header) {
          obj[header] = row[colIdx];
        }
      });
      records.push(obj);
    }

    return records;
  }

  /**
   * Envia e-mail corporativo diretamente através do Microsoft 365 (`Mail.Send`)
   */
  static async sendMail(payload: GraphEmailPayload): Promise<{ sucesso: boolean; mensagem: string }> {
    if (!payload.toRecipients || payload.toRecipients.length === 0) {
      throw new Error('Nenhum destinatário informado para o e-mail corporativo.');
    }

    const requestBody = {
      message: {
        subject: payload.subject,
        body: {
          contentType: 'HTML',
          content: payload.htmlBody
        },
        toRecipients: payload.toRecipients.map(email => ({
          emailAddress: { address: email.trim() }
        })),
        ccRecipients: (payload.ccRecipients || []).filter(e => !!e.trim()).map(email => ({
          emailAddress: { address: email.trim() }
        }))
      },
      saveToSentItems: payload.saveToSentItems ?? true
    };

    await this.graphFetch('/me/sendMail', {
      method: 'POST',
      body: JSON.stringify(requestBody)
    });

    return {
      sucesso: true,
      mensagem: `E-mail enviado com sucesso via Microsoft 365 para ${payload.toRecipients.join(', ')}.`
    };
  }
}
