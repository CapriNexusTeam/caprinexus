import React, { useState, useMemo } from 'react';
import { useData } from '../../../context/DataContext';
import {
  Database,
  Users,
  Building,
  HeartPulse,
  Plus,
  Trash2,
  Edit2,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import {
  ApoioColaborador,
  ApoioDepartamento,
  ApoioMotivo
} from '../types';
import {
  APOIO_DEPARTAMENTOS,
  APOIO_MOTIVOS
} from '../mockData';

export const ApoioTab: React.FC = () => {
  const { users } = useData();
  const colaboradores = useMemo<ApoioColaborador[]>(() => {
    return (users || []).map((u, idx) => ({
      id: u.id || `C-${idx + 1}`,
      nome: u.username || u.email,
      departamento: (u as any).departamento || u.cargo || 'Armazém',
      genero: 'Outro' as any,
      tipo: 'Direto' as any,
      turno: '1' as any,
      ativo: true
    }));
  }, [users]);
  const [departamentos] = useState<ApoioDepartamento[]>(APOIO_DEPARTAMENTOS);
  const [motivos] = useState<ApoioMotivo[]>(APOIO_MOTIVOS);

  return (
    <div className="space-y-6">
      {/* Header Info */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
            PADRONIZAÇÃO DE CADASTROS (ABA APOIO)
          </span>
        </div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-1 flex items-center gap-2">
          <Database className="text-amber-500" size={20} />
          Tabelas Mestras de Apoio & Validação
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
          Listas oficiais que alimentam os menus suspensos e validações da BASE DE DADOS (garantindo consistência e integridade dos relatórios e gráficos).
        </p>
      </div>

      {/* Grid: 3 Main Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 1. Lista de Colaboradores & Gênero */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
          <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Users size={16} className="text-blue-500" />
              Colaboradores Cadastrados ({colaboradores.length})
            </h3>
          </div>

          <div className="overflow-x-auto max-h-96">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700">
                  <th className="p-2.5">Nome</th>
                  <th className="p-2.5">Gênero</th>
                  <th className="p-2.5">Depto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {colaboradores.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-8 text-center text-slate-400 font-medium">
                      Nenhum colaborador cadastrado.
                    </td>
                  </tr>
                ) : (
                  colaboradores.map(c => (
                    <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="p-2.5 font-bold text-slate-900 dark:text-white">
                      {c.nome}
                    </td>
                    <td className="p-2.5">
                      <span className="flex items-center gap-1.5 text-[11px]">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            c.genero === 'Mulher' ? 'bg-rose-500' : 'bg-blue-500'
                          }`}
                        ></span>
                        {c.genero}
                      </span>
                    </td>
                    <td className="p-2.5 text-slate-500 text-[11px]">
                      {c.departamento}
                    </td>
                  </tr>
                )))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 2. Departamentos */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
          <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Building size={16} className="text-amber-500" />
              Departamentos ({departamentos.length})
            </h3>
          </div>

          <div className="p-4 space-y-3">
            {departamentos.map(d => (
              <div
                key={d.id}
                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 dark:text-white text-xs">
                    {d.nome}
                  </span>
                  <span className="text-[10px] font-mono bg-slate-200 dark:bg-slate-700 px-2 py-0.5 rounded font-bold">
                    {d.id}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  {d.descricao}
                </p>
                {d.gestor && (
                  <div className="text-[10px] text-slate-400 mt-1 font-medium">
                    Gestor: {d.gestor}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* 3. Motivos de Falta & Atendimento */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
          <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <HeartPulse size={16} className="text-rose-500" />
              Motivos Padronizados ({motivos.length})
            </h3>
          </div>

          <div className="overflow-x-auto max-h-96">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700">
                  <th className="p-2.5">Motivo</th>
                  <th className="p-2.5">Categoria</th>
                  <th className="p-2.5 text-center">Justificado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {motivos.map(m => (
                  <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="p-2.5 font-semibold text-slate-900 dark:text-white">
                      {m.nome}
                    </td>
                    <td className="p-2.5 text-slate-500 text-[11px]">
                      {m.categoria}
                    </td>
                    <td className="p-2.5 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          m.justificado
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                        }`}
                      >
                        {m.justificado ? 'SIM' : 'NÃO'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
