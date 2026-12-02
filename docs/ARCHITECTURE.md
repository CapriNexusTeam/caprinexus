# Arquitetura Oficial — Caprinexus (Vercel Serverless + Turso libSQL)

Este documento descreve a arquitetura consolidada do sistema **CapriNexus** após a unificação em **Turso libSQL** como fonte única de verdade e **Vercel Serverless Functions** como camada de API autenticada.

---

## 1. Camadas da Aplicação

- **`api/` (Vercel Serverless):**
  - `api/_lib/tursoClient.ts`: Instanciação única e centralizada do cliente Turso (`@libsql/client/web`) sem execução de DDL (`CREATE TABLE`) em runtime.
  - `api/_lib/authMiddleware.ts`: Assinatura/verificação HMAC-SHA256 de tokens de sessão (`Authorization: Bearer <token>`) e carregamento autoritativo de perfil e permissões a partir da tabela `capri_users`.
  - `api/turso.ts`: Endpoint central para leitura/escrita de coleções unificadas (`capri_collection_docs`), consultas parametrizadas e lotes (`batch`).
  - `api/user-access.ts`: Login (`login_verify` com emissão de `sessionToken`), listagem de usuários, gestão de permissões RBAC, reset de senha e exclusão administrativa.
  - `api/rdv.ts`: Operações dedicadas de RDV (`rdv_records`, `rdv_logs`, `rdv_sugestoes`, `rdv_colaboradores_pix`).
  - `api/ocr.ts`: Endpoint autenticado de OCR fiscal com visão computacional.

- **`src/shared/` (Fundação Compartilhada):**
  - `src/shared/contracts/`: Contratos e tipos compartilhados (`AppUser`, `ProductionEntry`, tipos de domínio).
  - `src/shared/services/`: Cliente HTTP base (`httpClient.ts`) com envio automático de `Authorization: Bearer` e `X-Capri-User`, além de serviços compartilhados.
  - `src/shared/utils/`: Formatadores brasileiros (`dd/mm/aaaa`, `HH:mm`, `R$`), normalização de `username`/área e helpers de exportação.
  - `src/shared/components/ui/`: `ModuleErrorBoundary` por módulo e componentes visuais base padronizados (`ModuleContainer`, `ModuleBanner`).

- **`src/modules/` (Domínios Funcionais):**
  - `auth/`, `patio-logistica/`, `producao/`, `manutencao/`, `patrimonio/`, `almoxarifado/`, `qualidade/`, `rdv-despesas/`, `rh-operacional/`, `admin/`.

---

## 2. Mapa de Módulos, Rotas API e Tabelas/Coleções no Turso

| Módulo (`src/modules/`) | Rota API Principal | Tabela / Coleção Turso |
| :--- | :--- | :--- |
| `auth` & `admin` | `/api/user-access`, `/api/turso` | `capri_users`, `users`, `capri_collection_docs` (`users`, `auditLogs`, `system_config`, `system_backups`) |
| `patio-logistica` | `/api/turso` | `patio_documentacao`, `patio_veiculos`, `patio_motoristas`, `patio_checklists`, `capri_collection_docs` |
| `producao` | `/api/turso` | `boletim_producao`, `fog_applications`, `capri_collection_docs` (`boletim_producao`, `controle_goteiras`, `consumo_glp`, `cafe_terceiros`) |
| `manutencao` | `/api/turso` | `ordens_servico`, `capri_collection_docs` (`ordens_servico`, `manutencao_config`) |
| `patrimonio` | `/api/turso` | `inventario_patrimonial`, `capri_collection_docs` (`inventario_patrimonial`, `patrimonio_ativos`, `patrimonio_locais`) |
| `almoxarifado` | `/api/turso` | `almoxarifado_itens`, `almoxarifado_movimentacoes`, `capri_collection_docs` |
| `qualidade` | `/api/turso` | `nc_ac2_records`, `capri_collection_docs` (`nc_ac2_records`, `plano_acao`) |
| `rdv-despesas` | `/api/turso`, `/api/rdv`, `/api/ocr` | `rdv_records`, `rdv_logs`, `rdv_sugestoes`, `rdv_colaboradores_pix`, `capri_collection_docs` (`despesas_viagem_rdvs`, `despesas_viagem_expenses`, `despesas_viagem_mileage`) |
| `rh-operacional` | `/api/turso` | `horas_extras_colaboradores`, `capri_collection_docs` (`horas_extras`, `absences`, `nuvem_ideias`) |

---

## 3. Gerenciamento de Schema e Índices

- Todo DDL (`CREATE TABLE IF NOT EXISTS` e `CREATE INDEX IF NOT EXISTS`) é executado exclusivamente fora do caminho crítico HTTP via `scripts/ensure-turso-schema-and-indexes.ts`.
