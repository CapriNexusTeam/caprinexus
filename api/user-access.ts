// api/user-access.ts
// Vercel Serverless Function — Gerenciamento Seguro de Permissões de Usuários via Firebase Admin SDK
// Valida Firebase ID Token, autorização administrativa, integridade de espelhos e atomicidade via WriteBatch.

import { initializeApp, getApps, cert, type App, type ServiceAccount } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

export const config = {
  maxDuration: 20
};

const MAX_FIRESTORE_BATCH_WRITES = 500;

const ADMIN_ROLES = new Set([
  'admin',
  'adm',
  'adm master',
  'admin master',
  'administrador',
  'super_admin',
  'superadmin',
  'super admin',
  'master'
]);

const TRUSTED_ADMIN_EMAILS = new Set([
  'wilian@capricorniocoffees.com.br',
  'wilianjcr@caprinexus.local',
  'pedro.silverio@capricorniocoffees.com.br',
  'sergio@capricorniocoffees.com.br'
]);

export interface DecodedAuthToken {
  uid: string;
  email?: string;
  admin?: boolean;
  isAdmin?: boolean;
  role?: string;
  perfil?: string;
}

export interface UserAccessDependencies {
  verifyIdToken: (token: string) => Promise<DecodedAuthToken>;
  getUserDocById: (uid: string) => Promise<Record<string, any> | null>;
  findUserDocsByEmail: (email: string) => Promise<Array<{ id: string; data: Record<string, any> }>>;
  findMirrorDocsBySourceId: (sourceDocId: string) => Promise<Array<{ id: string; data: Record<string, any> }>>;
  commitBatchUpdates: (updates: Array<{ docId: string; fields: Record<string, any> }>) => Promise<void>;
  updateAuthUserPassword?: (uidOrEmail: { uid?: string; email?: string }, newPassword: string) => Promise<void>;
}

function normalizeText(value: unknown): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function normalizeEmailValue(value: unknown): string {
  return String(value || '').trim().toLowerCase();
}

function normalizeUsernameValue(value: unknown): string {
  return String(value || '').trim().toLowerCase().replace(/^@+/, '');
}

function parseServiceAccountFromEnv(): ServiceAccount | null {
  const rawJson =
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON ||
    process.env.FIREBASE_SERVICE_ACCOUNT ||
    process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
  if (rawJson && rawJson.trim()) {
    let cleaned = rawJson.trim();
    if ((cleaned.startsWith('"') && cleaned.endsWith('"')) || (cleaned.startsWith("'") && cleaned.endsWith("'"))) {
      cleaned = cleaned.slice(1, -1);
    }
    let parsed: any;
    try {
      parsed = JSON.parse(cleaned);
    } catch (jsonErr: any) {
      throw new Error(`FIREBASE_SERVICE_ACCOUNT_JSON mal formatado: ${jsonErr?.message || String(jsonErr)}`);
    }
    if (parsed.private_key && typeof parsed.private_key === 'string') {
      parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
    }
    return parsed as ServiceAccount;
  }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (projectId && clientEmail && privateKey) {
    let cleanKey = privateKey.trim();
    if ((cleanKey.startsWith('"') && cleanKey.endsWith('"')) || (cleanKey.startsWith("'") && cleanKey.endsWith("'"))) {
      cleanKey = cleanKey.slice(1, -1);
    }
    return {
      projectId: projectId.trim(),
      clientEmail: clientEmail.trim(),
      privateKey: cleanKey.replace(/\\n/g, '\n')
    };
  }

  return null;
}

function getFirebaseAdminApp(): App | null {
  const existingApps = getApps();
  if (existingApps.length > 0) {
    return existingApps[0]!;
  }
  const serviceAccount = parseServiceAccountFromEnv();
  if (!serviceAccount) {
    return null;
  }
  return initializeApp({
    credential: cert(serviceAccount)
  });
}

function createDefaultDependencies(): UserAccessDependencies | null {
  const app = getFirebaseAdminApp();
  if (!app) return null;

  const auth = getAuth(app);
  const db = getFirestore(app);

  return {
    verifyIdToken: async (token: string) => {
      const decoded = await auth.verifyIdToken(token);
      return {
        uid: decoded.uid,
        email: decoded.email,
        admin: Boolean((decoded as any).admin),
        isAdmin: Boolean((decoded as any).isAdmin),
        role: typeof (decoded as any).role === 'string' ? (decoded as any).role : undefined,
        perfil: typeof (decoded as any).perfil === 'string' ? (decoded as any).perfil : undefined
      };
    },
    getUserDocById: async (uid: string) => {
      const snap = await db.collection('users').doc(uid).get();
      return snap.exists ? (snap.data() || {}) : null;
    },
    findUserDocsByEmail: async (email: string) => {
      const snap = await db.collection('users').where('email', '==', email).limit(5).get();
      return snap.docs.map(d => ({ id: d.id, data: d.data() || {} }));
    },
    findMirrorDocsBySourceId: async (sourceDocId: string) => {
      const snap = await db.collection('users').where('sourceDocId', '==', sourceDocId).get();
      return snap.docs.map(d => ({ id: d.id, data: d.data() || {} }));
    },
    commitBatchUpdates: async (updates: Array<{ docId: string; fields: Record<string, any> }>) => {
      if (updates.length > MAX_FIRESTORE_BATCH_WRITES) {
        throw new Error(`Limite de operações em lote do Firestore excedido (${updates.length}/${MAX_FIRESTORE_BATCH_WRITES}).`);
      }
      const batch = db.batch();
      for (const item of updates) {
        batch.set(db.collection('users').doc(item.docId), item.fields, { merge: true });
      }
      await batch.commit();
    },
    updateAuthUserPassword: async ({ uid, email }, newPassword: string) => {
      let targetAuthUid = uid;
      if (targetAuthUid) {
        try {
          await auth.updateUser(targetAuthUid, { password: newPassword });
          return;
        } catch (_) {}
      }
      if (email) {
        try {
          const authUser = await auth.getUserByEmail(email);
          if (authUser?.uid) {
            await auth.updateUser(authUser.uid, { password: newPassword });
          }
        } catch (_) {}
      }
    }
  };
}

function hasAdminAuthorization(
  decoded: DecodedAuthToken,
  profileDataList: Array<Record<string, any>>
): boolean {
  if (decoded.admin === true || decoded.isAdmin === true) return true;
  if (decoded.role && ADMIN_ROLES.has(normalizeText(decoded.role))) return true;
  if (decoded.perfil && ADMIN_ROLES.has(normalizeText(decoded.perfil))) return true;

  const tokenEmail = normalizeText(decoded.email);
  if (tokenEmail && TRUSTED_ADMIN_EMAILS.has(tokenEmail)) {
    return true;
  }

  for (const data of profileDataList) {
    const statusNorm = normalizeText(data.status);
    if (statusNorm === 'inativo' || statusNorm === 'bloqueado' || data.ativo === false || data.bloqueado === true) {
      continue;
    }
    if (data.isMaster === true || data.isAdmin === true) return true;
    const roleNorm = normalizeText(data.role);
    const perfilNorm = normalizeText(data.perfil);
    const cargoNorm = normalizeText(data.cargo);
    if (ADMIN_ROLES.has(roleNorm) || ADMIN_ROLES.has(perfilNorm) || ADMIN_ROLES.has(cargoNorm)) {
      return true;
    }
  }

  return false;
}

function isProtectedMasterAccount(docId: string, docData: Record<string, any>): boolean {
  if (docId === 'master_wilian_admin' || docId === 'user_pedro_silverio' || docId === 'user_sergio_ti') {
    return true;
  }
  if (docData.isMaster === true) return true;
  const uname = normalizeText(docData.username);
  return uname === 'wilianjcr' || uname === 'wilian';
}

/**
 * Valida se um documento relacionado (pai ou espelho) pertence comprovadamente ao mesmo usuário.
 * Nunca tenta corrigir vínculos divergentes automaticamente.
 */
function isIdentityCompatible(baseDoc: Record<string, any>, candidateDoc: Record<string, any>): boolean {
  const baseEmail = normalizeEmailValue(baseDoc.email);
  const candEmail = normalizeEmailValue(candidateDoc.email);
  const baseUser = normalizeUsernameValue(baseDoc.username);
  const candUser = normalizeUsernameValue(candidateDoc.username);

  if (baseEmail && candEmail && baseEmail !== candEmail) {
    return false;
  }
  if (baseUser && candUser && baseUser !== candUser) {
    return false;
  }

  const hasEmailMatch = Boolean(baseEmail && candEmail && baseEmail === candEmail);
  const hasUserMatch = Boolean(baseUser && candUser && baseUser === candUser);
  return hasEmailMatch || hasUserMatch;
}

/**
 * Monta atualização apenas com os campos de permissão explicitamente enviados no payload,
 * preservando integralmente campos omitidos e dados cadastrais.
 */
function sanitizePartialPermissionPayload(body: Record<string, any>): Record<string, any> | null {
  const updates: Record<string, any> = {};
  let hasAnyPermissionField = false;

  if (Object.prototype.hasOwnProperty.call(body, 'allowedModules')) {
    if (!Array.isArray(body.allowedModules)) {
      throw new Error('Campo allowedModules inválido: esperado um array.');
    }
    updates.allowedModules = Array.from(
      new Set(
        body.allowedModules
          .filter((m: unknown) => typeof m === 'string' && m.trim())
          .map((m: string) => m.trim())
      )
    );
    hasAnyPermissionField = true;
  }

  if (Object.prototype.hasOwnProperty.call(body, 'specialCapabilities')) {
    if (!Array.isArray(body.specialCapabilities)) {
      throw new Error('Campo specialCapabilities inválido: esperado um array.');
    }
    updates.specialCapabilities = Array.from(
      new Set(
        body.specialCapabilities
          .filter((c: unknown) => typeof c === 'string' && c.trim())
          .map((c: string) => c.trim())
      )
    );
    hasAnyPermissionField = true;
  }

  if (Object.prototype.hasOwnProperty.call(body, 'permissions')) {
    if (!body.permissions || typeof body.permissions !== 'object' || Array.isArray(body.permissions)) {
      throw new Error('Campo permissions inválido: esperado um objeto.');
    }
    const cleanPermissions: Record<string, string[]> = {};
    for (const [key, actions] of Object.entries(body.permissions)) {
      if (typeof key === 'string' && key.trim() && Array.isArray(actions)) {
        const cleanActs = actions.filter((a: unknown) => typeof a === 'string' && a.trim()) as string[];
        if (cleanActs.length > 0) {
          cleanPermissions[key.trim()] = Array.from(new Set(cleanActs));
        }
      }
    }
    updates.permissions = cleanPermissions;
    hasAnyPermissionField = true;
  }

  if (Object.prototype.hasOwnProperty.call(body, 'rdvAccess')) {
    if (!body.rdvAccess || typeof body.rdvAccess !== 'object' || Array.isArray(body.rdvAccess)) {
      throw new Error('Campo rdvAccess inválido: esperado um objeto.');
    }
    updates.rdvAccess = {
      viajante: Boolean(body.rdvAccess.viajante),
      financeiro: Boolean(body.rdvAccess.financeiro)
    };
    hasAnyPermissionField = true;
  }

  if (!hasAnyPermissionField) {
    return null;
  }

  updates.useCustomPermissions = true;
  updates.updatedAt = new Date().toISOString();
  return updates;
}

function sanitizeUserResponse(docId: string, data: Record<string, any>) {
  const safe = { ...data, id: docId };
  delete (safe as any).password;
  delete (safe as any).senha;
  return safe;
}

export function createUserAccessHandler(depsProvider: () => UserAccessDependencies | null) {
  return async function userAccessHandler(req: any, res: any) {
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'OPTIONS,POST');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization'
    );

    if (req.method === 'OPTIONS') {
      return res.status(200).end();
    }

    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Método não permitido. Utilize POST.' });
    }

    try {
      const deps = depsProvider();
      if (!deps) {
        return res.status(500).json({
          error: 'Configuração do Firebase Admin SDK ausente no servidor (FIREBASE_SERVICE_ACCOUNT_JSON).'
        });
      }

    // 1. Validação obrigatória do Firebase ID Token no header Authorization
    const authHeader = String(req.headers?.authorization || req.headers?.Authorization || '').trim();
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match || !match[1]) {
      return res.status(401).json({ error: 'Autenticação obrigatória: Firebase ID Token ausente.' });
    }

    let decodedToken: DecodedAuthToken;
    try {
      decodedToken = await deps.verifyIdToken(match[1].trim());
    } catch {
      return res.status(401).json({ error: 'Sessão inválida ou expirada. Faça login novamente.' });
    }

    // 2. Verificação estrita da autorização administrativa no servidor (sem confiar no body)
    const profileRecords: Array<Record<string, any>> = [];
    const directDoc = await deps.getUserDocById(decodedToken.uid).catch(() => null);
    if (directDoc) {
      profileRecords.push(directDoc);
      if (typeof directDoc.sourceDocId === 'string' && directDoc.sourceDocId !== decodedToken.uid) {
        const sourceDoc = await deps.getUserDocById(directDoc.sourceDocId).catch(() => null);
        if (sourceDoc && isIdentityCompatible(directDoc, sourceDoc)) {
          profileRecords.push(sourceDoc);
        }
      }
    }
    if (decodedToken.email) {
      const emailDocs = await deps.findUserDocsByEmail(decodedToken.email.toLowerCase().trim()).catch(() => []);
      for (const item of emailDocs) {
        profileRecords.push(item.data);
      }
    }

    if (!hasAdminAuthorization(decodedToken, profileRecords)) {
      return res.status(403).json({
        error: 'Acesso negado (403): Apenas administradores podem alterar permissões de usuários.'
      });
    }

    // 3. Validação do alvo e do payload conforme ação ('update_permissions' ou 'reset_password')
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const action = String(body.action || 'update_permissions').trim();
    const targetUserId = String(body.targetUserId || body.userId || body.uid || '').trim();
    if (!targetUserId) {
      return res.status(400).json({ error: 'ID do usuário alvo (targetUserId) é obrigatório.' });
    }

    const existingTarget = await deps.getUserDocById(targetUserId);
    if (!existingTarget) {
      return res.status(404).json({ error: 'Usuário alvo não encontrado no Firestore.' });
    }

    let fieldsToApply: Record<string, any>;
    let temporaryPasswordToSync: string | null = null;

    if (action === 'reset_password') {
      if (isProtectedMasterAccount(targetUserId, existingTarget)) {
        return res.status(403).json({
          error: 'Operação negada (403): A senha do Administrador Master não pode ser redefinida por este fluxo.'
        });
      }
      const rawTemp = String(body.temporaryPassword || '000000').trim();
      const safeTemp = rawTemp.length >= 6 ? rawTemp : '000000';
      temporaryPasswordToSync = safeTemp;
      fieldsToApply = {
        password: safeTemp,
        senha: safeTemp,
        forcePasswordChange: true,
        updatedAt: new Date().toISOString()
      };
    } else {
      let permissionFields: Record<string, any> | null;
      try {
        permissionFields = sanitizePartialPermissionPayload(body);
      } catch (validationErr: any) {
        return res.status(400).json({ error: validationErr?.message || 'Payload de permissões inválido.' });
      }
      if (!permissionFields) {
        return res.status(400).json({ error: 'Nenhum campo de permissão informado para atualização.' });
      }
      fieldsToApply = permissionFields;
    }

    // 4. Coleta e validação estrita de documentos vinculados (pai/irmãos/espelhos) antes do batch
    const targetDocIdsToUpdate = new Map<string, Record<string, any>>();
    targetDocIdsToUpdate.set(targetUserId, existingTarget);

    let rootPrimaryId = targetUserId;
    let rootPrimaryDoc = existingTarget;

    if (typeof existingTarget.sourceDocId === 'string' && existingTarget.sourceDocId.trim() && existingTarget.sourceDocId !== targetUserId) {
      const parentId = existingTarget.sourceDocId.trim();
      const parentDoc = await deps.getUserDocById(parentId);
      if (!parentDoc) {
        return res.status(409).json({
          error: `Inconsistência de vínculo detectada: sourceDocId "${parentId}" não existe no Firestore. Operação interrompida.`
        });
      }
      if (!isIdentityCompatible(existingTarget, parentDoc)) {
        return res.status(409).json({
          error: 'Inconsistência de identidade detectada entre o documento espelho e o documento principal (email/username divergente). Operação interrompida.'
        });
      }
      targetDocIdsToUpdate.set(parentId, parentDoc);
      rootPrimaryId = parentId;
      rootPrimaryDoc = parentDoc;
    }

    const mirrorsFromTarget = await deps.findMirrorDocsBySourceId(targetUserId);
    const mirrorsFromRoot = rootPrimaryId !== targetUserId
      ? await deps.findMirrorDocsBySourceId(rootPrimaryId)
      : [];

    for (const mirror of [...mirrorsFromTarget, ...mirrorsFromRoot]) {
      if (!mirror || !mirror.id) continue;
      if (mirror.id === targetUserId || mirror.id === rootPrimaryId) continue;

      if (!isIdentityCompatible(rootPrimaryDoc, mirror.data)) {
        return res.status(409).json({
          error: `Inconsistência de identidade detectada no documento espelho "${mirror.id}" (email/username divergente). Operação interrompida.`
        });
      }
      targetDocIdsToUpdate.set(mirror.id, mirror.data);
    }

    const batchUpdates = Array.from(targetDocIdsToUpdate.keys()).map(docId => ({
      docId,
      fields: fieldsToApply
    }));

    if (batchUpdates.length > MAX_FIRESTORE_BATCH_WRITES) {
      return res.status(400).json({
        error: `Quantidade de documentos vinculados (${batchUpdates.length}) excede o limite de operação atômica do Firestore (${MAX_FIRESTORE_BATCH_WRITES}).`
      });
    }

    // 5. Commit atômico via WriteBatch (ou todos atualizam juntos ou nenhum é modificado)
    try {
      await deps.commitBatchUpdates(batchUpdates);
    } catch (batchErr: any) {
      return res.status(500).json({
        error: batchErr?.message || 'Falha atômica ao gravar no Firestore. Nenhuma alteração foi aplicada.'
      });
    }

    // 5.1 Se for reset_password, atualiza também a senha no Firebase Auth via Admin SDK
    if (temporaryPasswordToSync && deps.updateAuthUserPassword) {
      await deps.updateAuthUserPassword(
        { uid: targetUserId, email: normalizeEmailValue(existingTarget.email) || undefined },
        temporaryPasswordToSync
      ).catch(() => {});
    }

    // 6. Read-after-write direto no Firestore via Admin SDK
    const freshTarget = await deps.getUserDocById(targetUserId);
    const updatedUser = sanitizeUserResponse(targetUserId, freshTarget || { ...existingTarget, ...fieldsToApply });

    return res.status(200).json({
      success: true,
      updatedCount: batchUpdates.length,
      user: updatedUser
    });
    } catch (error: any) {
      console.error('[API /api/user-access] Erro interno:', error);
      return res.status(500).json({
        error: error?.message || String(error)
      });
    }
  };
}

export default createUserAccessHandler(createDefaultDependencies);
