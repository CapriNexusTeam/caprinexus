import { Expense, MileageRecord, RDVReport } from '../components/despesasViagem/types/rdv';

function buildApiHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('capri_session_token_v1');
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      const rawUser = localStorage.getItem('talos_auth_user_v2');
      if (rawUser) {
        const parsed = JSON.parse(rawUser);
        headers['X-Capri-User'] = encodeURIComponent(
          JSON.stringify({
            id: parsed?.id || '',
            username: parsed?.username || '',
            email: parsed?.email || '',
            role: parsed?.role || '',
            isMaster: Boolean(parsed?.isMaster)
          })
        );
      }
    }
  } catch {
    // Silencioso para não interromper o fluxo em ambientes sem localStorage
  }
  return headers;
}

export class DespesasViagemApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = 'DespesasViagemApiError';
  }
}

async function handleApiResponse<T>(res: Response): Promise<T> {
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const serverMsg = json?.error || json?.message;
    if (res.status === 401) {
      throw new DespesasViagemApiError(401, serverMsg || 'Sessão não autenticada. Faça login novamente.');
    }
    if (res.status === 403) {
      throw new DespesasViagemApiError(403, serverMsg || 'Acesso negado (403): Permissão insuficiente para esta ação.');
    }
    throw new DespesasViagemApiError(res.status, serverMsg || 'Falha ao comunicar com o servidor de Despesas de Viagem.');
  }
  return (json || {}) as T;
}

export interface DespesasViagemSnapshot {
  rdvs: RDVReport[];
  expenses: Expense[];
  mileage: MileageRecord[];
}

export async function fetchDespesasViagemFromApi(params?: {
  id?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
}): Promise<DespesasViagemSnapshot> {
  const query = new URLSearchParams();
  if (params?.id) query.set('id', params.id);
  if (params?.status) query.set('status', params.status);
  if (params?.startDate) query.set('startDate', params.startDate);
  if (params?.endDate) query.set('endDate', params.endDate);

  const qs = query.toString();
  const url = `/api/despesas-viagem${qs ? `?${qs}` : ''}`;

  const res = await fetch(url, {
    method: 'GET',
    cache: 'no-store',
    headers: buildApiHeaders()
  });

  const data = await handleApiResponse<{
    success: boolean;
    rdvs?: RDVReport[];
    expenses?: Expense[];
    mileage?: MileageRecord[];
  }>(res);

  return {
    rdvs: Array.isArray(data.rdvs) ? data.rdvs : [],
    expenses: Array.isArray(data.expenses) ? data.expenses : [],
    mileage: Array.isArray(data.mileage) ? data.mileage : []
  };
}

export async function saveDespesasViagemToApi(payload: {
  relatorio?: RDVReport;
  relatorios?: RDVReport[];
  expense?: Expense;
  expenses?: Expense[];
  mileageRecord?: MileageRecord;
  mileage?: MileageRecord[];
  action?: string;
}): Promise<{ success: boolean }> {
  const res = await fetch('/api/despesas-viagem', {
    method: 'POST',
    cache: 'no-store',
    headers: buildApiHeaders(),
    body: JSON.stringify(payload)
  });
  return handleApiResponse<{ success: boolean }>(res);
}

export async function updateDespesasViagemInApi(payload: {
  relatorio?: RDVReport;
  expense?: Expense;
  mileageRecord?: MileageRecord;
  action?: string;
}): Promise<{ success: boolean }> {
  const res = await fetch('/api/despesas-viagem', {
    method: 'PUT',
    cache: 'no-store',
    headers: buildApiHeaders(),
    body: JSON.stringify(payload)
  });
  return handleApiResponse<{ success: boolean }>(res);
}

export async function deleteDespesasViagemFromApi(
  id: string,
  type: 'relatorio' | 'expense' | 'mileage' = 'relatorio'
): Promise<{ success: boolean }> {
  const query = new URLSearchParams({ id, type });
  const res = await fetch(`/api/despesas-viagem?${query.toString()}`, {
    method: 'DELETE',
    cache: 'no-store',
    headers: buildApiHeaders()
  });
  return handleApiResponse<{ success: boolean }>(res);
}
