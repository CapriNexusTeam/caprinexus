// Fix: Import firebase v8 compat namespace and types.
import firebase from 'firebase/compat/app';
// FIX: Removed 'ProjectTask' from import as it does not exist in types.ts.
import { UserRole, Ticket, Asset, AuditLog, AppUser, InventoryItem, MaintenancePlan, Project, RecycledItem, Guia, Boletim, ProductionEntry } from '../types';
import { db, auth, firebaseConfig } from './firebaseConfig';
import { NcAcRecord } from '../types/ncAcTypes';
import {
    isTursoConfigured,
    fetchProductionEntriesFromTurso,
    saveProductionEntryToTurso,
    batchSaveProductionEntriesToTurso,
    deleteProductionEntryFromTurso,
    batchDeleteProductionEntriesFromTurso
} from './tursoService';
import { systemSyncService } from './systemSyncService';

// Fix: Define FirebaseUser type for v8 compatibility.
type FirebaseUser = firebase.User;

// --- HELPER DATE ---
const firestoreDate = () => new Date();

enum OperationType {
    CREATE = 'create',
    UPDATE = 'update',
    DELETE = 'delete',
    LIST = 'list',
    GET = 'get',
    WRITE = 'write',
}

interface FirestoreErrorInfo {
    error: string;
    operationType: OperationType;
    path: string | null;
    authInfo: {
        userId: string | undefined;
        email: string | null | undefined;
        emailVerified: boolean | undefined;
        isAnonymous: boolean | undefined;
        tenantId: string | null | undefined;
        providerInfo: {
            providerId: string;
            displayName: string | null;
            email: string | null;
            photoUrl: string | null;
        }[];
    }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
    const errInfo: FirestoreErrorInfo = {
        error: error instanceof Error ? error.message : String(error),
        authInfo: {
            userId: auth.currentUser?.uid,
            email: auth.currentUser?.email,
            emailVerified: auth.currentUser?.emailVerified,
            isAnonymous: auth.currentUser?.isAnonymous,
            tenantId: auth.currentUser?.tenantId,
            providerInfo: auth.currentUser?.providerData.map(provider => ({
                providerId: provider.providerId,
                displayName: provider.displayName,
                email: provider.email,
                photoUrl: provider.photoURL
            })) || []
        },
        operationType,
        path
    }
    console.error('Firestore Error: ', JSON.stringify(errInfo));
    throw new Error(JSON.stringify(errInfo));
}

// Helper seguro para obter milissegundos de Date ou Timestamp para ordenação
const getDateMillis = (dateVal: any): number => {
    if (!dateVal) return 0;
    if (dateVal instanceof Date) return dateVal.getTime();
    if (typeof dateVal.toDate === 'function') return dateVal.toDate().getTime(); // Firestore Timestamp
    return new Date(dateVal).getTime(); // Fallback string/number
};

// --- HELPER MAPPER ---
const mapDocToData = <T>(doc: any): T => {
    const data = doc.data();
    return {
        id: doc.id,
        ...data,
        createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : data.createdAt,
        updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate() : data.updatedAt,
        startedAt: data.startedAt?.toDate ? data.startedAt.toDate() : data.startedAt,
        lastCompletedDate: data.lastCompletedDate?.toDate ? data.lastCompletedDate.toDate() : data.lastCompletedDate,
        deletedAt: data.deletedAt?.toDate ? data.deletedAt.toDate() : data.deletedAt,
        completedAt: data.completedAt?.toDate ? data.completedAt.toDate() : data.completedAt,
        date: data.date?.toDate ? data.date.toDate() : data.date,
        // Projects specific date mapping
        dataCriacao: data.dataCriacao?.toDate ? data.dataCriacao.toDate() : data.dataCriacao,
        dataPrazo: data.dataPrazo?.toDate ? data.dataPrazo.toDate() : data.dataPrazo,
    } as T;
};

// --- TRASH / RECYCLE BIN LOGIC ---
export const moveToTrash = async (
    collectionPath: string,
    docId: string,
    itemType: string,
    displayTitle: string,
    fallbackData?: any
) => {
    try {
        const currentUserEmail = auth.currentUser?.email || localStorage.getItem('user_email') || 'Operador TALOS';
        let data = fallbackData ? JSON.parse(JSON.stringify(fallbackData)) : {};
        try {
            const docRef = db.collection(collectionPath).doc(docId);
            const docSnap = await docRef.get();
            if (docSnap.exists) {
                data = docSnap.data();
                await docRef.delete().catch(() => { });
            }
        } catch (_) { }

        const id = `trash-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`;
        const recycleData: RecycledItem = {
            id,
            originalId: docId,
            collectionPath,
            data: data || {},
            itemType,
            displayTitle,
            deletedBy: currentUserEmail,
            deletedAt: new Date()
        };

        // 1. Immediately store in LocalStorage for instant UI responsiveness
        try {
            const raw = localStorage.getItem('talos_recycle_bin');
            const list: RecycledItem[] = raw ? JSON.parse(raw) : [];
            const filtered = list.filter(item => item.id !== id && item.originalId !== docId);
            localStorage.setItem('talos_recycle_bin', JSON.stringify([recycleData, ...filtered]));
        } catch (_) { }

        // 2. Save to Firestore collection 'recycle_bin'
        try {
            await db.collection('recycle_bin').doc(id).set({
                ...recycleData,
                deletedAt: firestoreDate()
            });
        } catch (dbErr) {
            console.warn("Erro ao salvar na lixeira Firestore (fallback local ativo):", dbErr);
        }
    } catch (error) {
        console.warn("Mover para lixeira fallback:", error);
    }
};

export const getRecycleBinSubscription = (callback: (items: RecycledItem[]) => void) => {
    const q = db.collection('recycle_bin').limit(300);
    return q.onSnapshot((snapshot) => {
        if (!snapshot.empty) {
            const items = snapshot.docs.map(doc => mapDocToData<RecycledItem>(doc));
            items.sort((a, b) => {
                const getTime = (val: any) => val?.toMillis ? val.toMillis() : (val?.toDate ? val.toDate().getTime() : (val ? new Date(val).getTime() : 0));
                return getTime(b.deletedAt) - getTime(a.deletedAt);
            });
            callback(items);
            try {
                localStorage.setItem('talos_recycle_bin', JSON.stringify(items));
            } catch (_) { }
        } else {
            try {
                localStorage.removeItem('talos_recycle_bin');
            } catch (_) { }
            callback([]);
        }
    }, (error) => {
        console.warn("Recycle bin subscription offline:", error?.message || error);
        try {
            const raw = localStorage.getItem('talos_recycle_bin');
            if (raw) {
                const local = JSON.parse(raw);
                if (Array.isArray(local)) {
                    callback(local);
                }
            }
        } catch (_) { }
    });
};

export const restoreRecycledItem = async (recycledItemId: string) => {
    try {
        let recycledData: RecycledItem | null = null;

        try {
            const recycledRef = db.collection('recycle_bin').doc(recycledItemId);
            const recycledSnap = await recycledRef.get();
            if (recycledSnap.exists) {
                recycledData = recycledSnap.data() as RecycledItem;
                await recycledRef.delete().catch(() => { });
            }
        } catch (_) { }

        if (!recycledData) {
            try {
                const raw = localStorage.getItem('talos_recycle_bin');
                const list: RecycledItem[] = raw ? JSON.parse(raw) : [];
                recycledData = list.find(i => i.id === recycledItemId) || null;
            } catch (_) { }
        }

        if (!recycledData) return;

        const targetCollection = recycledData.collectionPath || 'boletim_producao';
        const targetId = recycledData.originalId || `restored-${Date.now()}`;
        const cleanData = JSON.parse(JSON.stringify(recycledData.data || {}));

        // Restore to target collection in Firestore
        try {
            await db.collection(targetCollection).doc(targetId).set(cleanData, { merge: true });
        } catch (e) {
            console.warn('Erro ao restaurar no Firestore:', e);
        }

        // Restore to specific LocalStorages if needed
        if (targetCollection === 'boletim_producao' && cleanData) {
            try {
                const raw = localStorage.getItem('talos_warehouse_entries_v3');
                const list = raw ? JSON.parse(raw) : [];
                if (Array.isArray(list) && !list.some((e: any) => e.id === targetId)) {
                    localStorage.setItem('talos_warehouse_entries_v3', JSON.stringify([cleanData, ...list]));
                }
                try {
                    window.dispatchEvent(new CustomEvent('talos_data_updated', { detail: { module: 'warehouse' } }));
                } catch (_) { }
            } catch (_) { }
        } else if (targetCollection === 'horas_extras' && cleanData) {
            try {
                const raw = localStorage.getItem('talos_he_overtime_records_v4');
                const list = raw ? JSON.parse(raw) : [];
                if (Array.isArray(list) && !list.some((e: any) => e.id === targetId)) {
                    localStorage.setItem('talos_he_overtime_records_v4', JSON.stringify([cleanData, ...list]));
                }
                try {
                    window.dispatchEvent(new CustomEvent('talos_data_updated', { detail: { module: 'horas_extras' } }));
                } catch (_) { }
            } catch (_) { }
        } else if ((targetCollection === 'nc_ac_records' || targetCollection === 'nc_ac') && cleanData) {
            try {
                const raw = localStorage.getItem('talosq_nc_ac_records_v2');
                const list = raw ? JSON.parse(raw) : [];
                if (Array.isArray(list) && !list.some((e: any) => e.id === targetId)) {
                    localStorage.setItem('talosq_nc_ac_records_v2', JSON.stringify([cleanData, ...list]));
                }
                try {
                    window.dispatchEvent(new CustomEvent('talos_data_updated', { detail: { module: 'nc_ac' } }));
                } catch (_) { }
            } catch (_) { }
        }

        // Remove from LocalStorage recycle bin
        try {
            const raw = localStorage.getItem('talos_recycle_bin');
            if (raw) {
                const list: RecycledItem[] = JSON.parse(raw);
                const filtered = list.filter(i => i.id !== recycledItemId);
                if (filtered.length > 0) {
                    localStorage.setItem('talos_recycle_bin', JSON.stringify(filtered));
                } else {
                    localStorage.removeItem('talos_recycle_bin');
                }
            }
        } catch (_) { }
    } catch (error) {
        console.warn('Erro ao restaurar item da lixeira:', error);
    }
};

export const permanentlyDeleteRecycledItem = async (recycledItemId: string) => {
    try {
        await db.collection('recycle_bin').doc(recycledItemId).delete().catch(() => { });
    } catch (e) {
        console.warn('Erro ao excluir definitivamente da lixeira:', e);
    } finally {
        try {
            const raw = localStorage.getItem('talos_recycle_bin');
            if (raw) {
                const list: RecycledItem[] = JSON.parse(raw);
                const filtered = list.filter(i => i.id !== recycledItemId);
                if (filtered.length > 0) {
                    localStorage.setItem('talos_recycle_bin', JSON.stringify(filtered));
                } else {
                    localStorage.removeItem('talos_recycle_bin');
                }
            }
        } catch (_) { }
    }
};

export const permanentlyDeleteMultipleRecycledItems = async (recycledItemIds: string[]) => {
    if (!recycledItemIds || recycledItemIds.length === 0) return;
    const idsSet = new Set(recycledItemIds);
    const chunkSize = 400;
    try {
        for (let i = 0; i < recycledItemIds.length; i += chunkSize) {
            const chunk = recycledItemIds.slice(i, i + chunkSize);
            const batch = db.batch();
            for (const id of chunk) {
                batch.delete(db.collection('recycle_bin').doc(id));
            }
            await batch.commit().catch(async () => {
                for (const id of chunk) {
                    await db.collection('recycle_bin').doc(id).delete().catch(() => { });
                }
            });
        }
    } catch (e) {
        for (const id of recycledItemIds) {
            await db.collection('recycle_bin').doc(id).delete().catch(() => { });
        }
    } finally {
        try {
            const raw = localStorage.getItem('talos_recycle_bin');
            if (raw) {
                const list: RecycledItem[] = JSON.parse(raw);
                const filtered = list.filter(i => !idsSet.has(i.id));
                if (filtered.length > 0) {
                    localStorage.setItem('talos_recycle_bin', JSON.stringify(filtered));
                } else {
                    localStorage.removeItem('talos_recycle_bin');
                }
            }
        } catch (_) { }
    }
};

export const restoreMultipleRecycledItems = async (recycledItemIds: string[]) => {
    for (const id of recycledItemIds) {
        await restoreRecycledItem(id);
    }
};


// --- AUTHENTICATION SERVICE ---

export const loginWithEmail = (email: string, pass: string) => {
    // Fix: Use v8 auth syntax
    return auth.signInWithEmailAndPassword(email, pass);
};

// Registro pelo usuário (Self-Service)
export const registerWithEmail = async (email: string, pass: string, username: string) => {
    // Fix: Use v8 auth syntax
    const userCredential = await auth.createUserWithEmailAndPassword(email, pass);
    const user = userCredential.user;
    if (!user) throw new Error("User creation failed."); // a little type safety
    const lowerEmail = email.toLowerCase();
    const CORPORATE_DOMAIN = '@capricorniocoffees.com.br';

    try {
        let initialRole: UserRole = 'requester';

        // Verifica convites (para usuários criados via "addUser" sem Auth - legado)
        // Como agora temos adminCreateUser, essa lógica fica como fallback
        // Fix: Use v8 firestore query syntax
        const invitedQuery = db.collection('users').where('email', '==', lowerEmail).limit(1);
        const invitedSnapshot = await invitedQuery.get();

        if (!invitedSnapshot.empty) {
            const invitedDoc = invitedSnapshot.docs[0];
            const invitedData = invitedDoc.data();
            initialRole = invitedData.role as UserRole;
            // Fix: Use v8 firestore delete syntax
            await db.doc(`users/${invitedDoc.id}`).delete();
        } else {
            if (!lowerEmail.endsWith(CORPORATE_DOMAIN)) {
                // Fix: Use v8 user delete syntax
                await user.delete();
                throw new Error(`Cadastro restrito a emails corporativos (${CORPORATE_DOMAIN}).`);
            }

            if (lowerEmail === 'wilian.junior@capricorniocoffees.com.br') {
                initialRole = 'admin';
            } else {
                // Fix: Use v8 firestore query syntax
                const adminQuery = db.collection('users').where('role', '==', 'admin').limit(1);
                const adminSnapshot = await adminQuery.get();
                if (adminSnapshot.empty) {
                    initialRole = 'admin';
                }
            }
        }

        const newUserProfile: Omit<AppUser, 'id'> = {
            email: lowerEmail,
            username: username,
            role: initialRole,
            specialty: '',
            forcePasswordChange: false
        };
        // Fix: Use v8 firestore set syntax
        await db.collection('users').doc(user.uid).set(newUserProfile);
        return user;
    } catch (error) {
        console.error("Erro ao criar perfil no Firestore:", error);
        throw error;
    }
};

// ADMIN: Criar usuário diretamente com senha padrão 123456
export const adminCreateUser = async (email: string, username: string, role: UserRole, password?: string, permissions?: any, useCustomPermissions?: boolean, cargo?: string) => {
    const uid = `usr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const cleanEmail = (email || '').toLowerCase().trim();
    const cleanUsername = (username || '').trim();
    const cleanCargo = (cargo || '').trim();
    const safePermissions = (permissions && typeof permissions === 'object') ? permissions : {};
    const safeCustom = Boolean(useCustomPermissions);

    // 1. Gravação IMEDIATA no Firestore com timeout resiliente para nunca travar a UI
    try {
        const effectivePass = (password && password.trim()) ? password.trim() : "123456";
        const newUserProfile: Record<string, any> = {
            email: cleanEmail,
            username: cleanUsername,
            role: role || 'requester',
            cargo: cleanCargo,
            specialty: cleanCargo,
            password: effectivePass,
            senha: effectivePass,
            forcePasswordChange: true,
            permissions: safePermissions,
            useCustomPermissions: safeCustom
        };
        const writePromise = db.collection('users').doc(uid).set(newUserProfile);

        // Timeout resiliente (600ms): garante retorno imediato sem loop de loading na interface,
        // enquanto o SDK do Firestore persiste no IndexedDB e sincroniza em background.
        await Promise.race([
            writePromise,
            new Promise(resolve => setTimeout(resolve, 600))
        ]);
    } catch (error: any) {
        console.error("Erro ao salvar usuário no Firestore:", error);
        throw new Error("Erro ao gravar usuário no banco de dados: " + (error.message || error));
    }

    // 2. Registro de credencial no Firebase Auth em background sem bloquear a UI
    (async () => {
        try {
            const tempApp = firebase.initializeApp(firebaseConfig, `SecondaryApp_${Date.now()}`);
            const tempAuth = tempApp.auth();
            try {
                const userCredential = await tempAuth.createUserWithEmailAndPassword(cleanEmail, password || "123456");
                if (userCredential.user && userCredential.user.uid !== uid) {
                    const authUid = userCredential.user.uid;
                    const docSnap = await db.collection('users').doc(uid).get();
                    if (docSnap.exists) {
                        await db.collection('users').doc(authUid).set(docSnap.data() || {});
                        await db.collection('users').doc(uid).delete();
                    }
                }
                await tempAuth.signOut();
            } finally {
                await tempApp.delete();
            }
        } catch (authErr: any) {
            console.warn("Aviso Auth secundário (perfil já ativo no Firestore):", authErr?.message || authErr);
        }
    })();

    return uid;
};

// Mudar senha (para o fluxo de primeiro login)
export const changeUserPassword = async (newPassword: string) => {
    const user = auth.currentUser;
    if (!user) throw new Error("Usuário não autenticado.");

    // Atualiza no Auth - Fix: Use v8 user method
    await user.updatePassword(newPassword);

    // Atualiza flag no Firestore - Fix: Use v8 firestore update syntax
    await db.collection('users').doc(user.uid).update({
        forcePasswordChange: false
    });
};

// Atualizar Perfil Completo (Usuário Autenticado) - Foto removida
export const updateUserProfile = async (
    username: string,
    newPassword?: string
) => {
    const user = auth.currentUser;
    if (!user) throw new Error("Usuário não autenticado.");

    // 1. Atualizar Auth Profile (Apenas DisplayName) - Fix: Use v8 user method
    await user.updateProfile({
        displayName: username
    });

    // 2. Atualizar Senha (se houver) - Fix: Use v8 user method
    if (newPassword && newPassword.trim().length >= 6) {
        await user.updatePassword(newPassword);
    }

    // 3. Atualizar Firestore User Document - Fix: Use v8 firestore update syntax
    await db.collection('users').doc(user.uid).update({
        username: username
    });

    return true;
};

export const logout = () => {
    // Fix: Use v8 auth method
    return auth.signOut();
};

export const subscribeToAuthChanges = (callback: (user: FirebaseUser | null) => void) => {
    // Fix: Use v8 auth method
    return auth.onAuthStateChanged(callback);
};

export const getUserProfile = async (email: string, uid?: string): Promise<AppUser | null> => {
    let userData: AppUser | null = null;
    let userRef: firebase.firestore.DocumentReference | null = null;

    if (uid) {
        // Fix: Use v8 firestore doc ref and get
        userRef = db.collection('users').doc(uid);
        const docSnap = await userRef.get();
        if (docSnap.exists) {
            userData = mapDocToData<AppUser>(docSnap);
        }
    }

    if (!userData) {
        // Fix: Use v8 firestore query syntax
        const q = db.collection('users').where('email', '==', email.toLowerCase());
        const snapshot = await q.get();

        if (!snapshot.empty) {
            const userDoc = snapshot.docs[0];
            userData = mapDocToData<AppUser>(userDoc);
            userRef = db.collection('users').doc(userDoc.id);
        }
    }

    if (!userData || !userRef) return null;

    if (userData.email === 'wilian.junior@capricorniocoffees.com.br' && userData.role !== 'admin') {
        // Fix: Use v8 firestore update
        await userRef.update({ role: 'admin' });
        return { ...userData, role: 'admin' };
    }

    if (userData.role !== 'admin') {
        // Fix: Use v8 firestore query
        const adminQuery = db.collection('users').where('role', '==', 'admin').limit(1);
        const adminSnapshot = await adminQuery.get();
        if (adminSnapshot.empty) {
            // Fix: Use v8 firestore update
            await userRef.update({ role: 'admin' });
            return { ...userData, role: 'admin' };
        }
    }

    return userData;
};

// --- Tickets ---
export const getTicketsSubscription = (
    userRole: UserRole,
    userEmail: string,
    callback: (tickets: Ticket[]) => void,
    limitCount: number
) => {
    // Fix: Use v8 firestore query syntax
    let q: firebase.firestore.Query;
    const ticketsCollection = db.collection('tickets');
    if (userRole === 'requester' || userRole === 'control') {
        q = ticketsCollection.where('requesterEmail', '==', userEmail).limit(50);
    } else {
        q = ticketsCollection.orderBy('ticketNumber', 'desc').limit(limitCount);
    }

    return q.onSnapshot((snapshot) => {
        let tickets = snapshot.docs.map(doc => mapDocToData<Ticket>(doc));

        // Sort Client-Side if needed for specific queries without composite index
        if (userRole === 'requester' || userRole === 'control') {
            tickets.sort((a, b) => b.ticketNumber - a.ticketNumber);
        }

        callback(tickets);
    }, (error) => {
        console.error("Error getting tickets:", error);
    });
};

export const createTicket = async (newTicketData: Omit<Ticket, 'id' | 'createdAt' | 'updatedAt' | 'status' | 'ticketNumber'>) => {
    try {
        const ticketsCollection = db.collection('tickets');

        let ticketNumber = 1;
        try {
            // Fix: Use v8 firestore query syntax
            const q = ticketsCollection.orderBy('ticketNumber', 'desc').limit(1);
            const snapshot = await q.get();
            if (!snapshot.empty) {
                const lastTicket = snapshot.docs[0].data();
                if (typeof lastTicket.ticketNumber === 'number' && isFinite(lastTicket.ticketNumber)) {
                    ticketNumber = lastTicket.ticketNumber + 1;
                } else {
                    ticketNumber = Math.floor(Date.now() / 1000) % 100000;
                }
            }
        } catch (queryError) {
            console.warn("Erro ao buscar último número de ticket. Usando fallback.", queryError);
            ticketNumber = Math.floor(Date.now() / 1000) % 100000;
        }

        const ticketPayload: any = {
            ...newTicketData,
            ticketNumber,
            status: 'ABERTO' as const,
            createdAt: firestoreDate(),
            updatedAt: firestoreDate(),
        };

        const sanitizedDetails = JSON.parse(JSON.stringify(ticketPayload));
        // Fix: Use v8 firestore add syntax
        const docRef = await ticketsCollection.add(sanitizedDetails);
        return { ...sanitizedDetails, id: docRef.id };
    } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'tickets');
    }
};

export const updateTicket = async (ticketId: string, updates: Partial<Ticket>) => {
    // Fix: Use v8 firestore update syntax
    const ticketRef = db.collection('tickets').doc(ticketId);
    await ticketRef.update({
        ...updates,
        updatedAt: firestoreDate(),
    });
};

export const deleteTicket = async (ticketId: string) => {
    try {
        await db.collection('tickets').doc(ticketId).delete();
    } catch (e) {
        console.warn('Erro ao excluir ticket:', e);
    }
};

// REPORT QUERIES
export const fetchTicketsByDateRange = async (startDate: Date, endDate: Date): Promise<Ticket[]> => {
    // Fix: Use v8 firestore query syntax
    const q = db.collection('tickets').orderBy('createdAt', 'desc').limit(1000);
    const snapshot = await q.get();
    const tickets = snapshot.docs.map(doc => mapDocToData<Ticket>(doc));

    const startMillis = startDate.getTime();
    const endMillis = endDate.getTime();

    // Filtro Client-Side (Intervalo de Datas)
    return tickets.filter(t => {
        const ticketMillis = getDateMillis(t.createdAt);
        return ticketMillis >= startMillis && ticketMillis <= endMillis;
    });
};

export const fetchTicketsWithCostByDateRange = async (startDate: Date, endDate: Date): Promise<Ticket[]> => {
    // Fix: Use v8 firestore query syntax
    const q = db.collection('tickets').orderBy('createdAt', 'desc').limit(1000);
    const snapshot = await q.get();
    const tickets = snapshot.docs.map(doc => mapDocToData<Ticket>(doc));

    const startMillis = startDate.getTime();
    const endMillis = endDate.getTime();

    // Filtro Client-Side (Intervalo de Datas + Custo)
    return tickets.filter(t => {
        const ticketMillis = getDateMillis(t.createdAt);
        const inDateRange = ticketMillis >= startMillis && ticketMillis <= endMillis;
        const hasCost = t.cost !== undefined && t.cost > 0;
        return inDateRange && hasCost;
    });
};

// --- Assets ---
export const getAssetsSubscription = (callback: (assets: Asset[]) => void, limitCount: number) => {
    // Fix: Use v8 firestore query syntax
    const q = db.collection('assets').orderBy('name').limit(limitCount);
    return q.onSnapshot((snapshot) => {
        const assets = snapshot.docs.map(doc => mapDocToData<Asset>(doc));
        callback(assets);
    }, (error) => {
        console.error("Error getting assets:", error);
    });
};

export const getCapricornioAssetsSubscription = (callback: (assets: Asset[]) => void) => {
    const q = db.collection('capricornio_assets').orderBy('name');
    return q.onSnapshot((snapshot) => {
        const assets = snapshot.docs.map(doc => mapDocToData<Asset>(doc));
        callback(assets);
    }, (error) => {
        console.error("Error getting cap assets:", error);
    });
};

export const createAsset = async (newAssetData: Omit<Asset, 'id' | 'createdAt' | 'status'>) => {
    const assetPayload = {
        ...newAssetData,
        status: 'ativo',
        createdAt: firestoreDate(),
    };
    // Fix: Use v8 firestore add syntax
    const docRef = await db.collection('assets').add(assetPayload);
    return { id: docRef.id };
};

export const createCapricornioAsset = async (newAssetData: Omit<Asset, 'id' | 'createdAt'>) => {
    const assetPayload = {
        ...newAssetData,
        createdAt: firestoreDate(),
    };
    const docRef = await db.collection('capricornio_assets').add(assetPayload);
    return { id: docRef.id };
};

export const updateAsset = async (assetId: string, updates: Partial<Asset>) => {
    // Fix: Use v8 firestore update syntax
    const assetRef = db.collection('assets').doc(assetId);
    await assetRef.update(updates);
};

export const updateCapricornioAsset = async (assetId: string, updates: Partial<Asset>) => {
    const assetRef = db.collection('capricornio_assets').doc(assetId);
    await assetRef.update(updates);
};

export const deleteAsset = async (assetId: string) => {
    try {
        await db.collection('assets').doc(assetId).delete();
    } catch (e) {
        console.warn('Erro ao excluir ativo:', e);
    }
};

export const deleteCapricornioAsset = async (assetId: string) => {
    try {
        await db.collection('capricornio_assets').doc(assetId).delete();
    } catch (e) {
        console.warn('Erro ao excluir ativo capricornio:', e);
    }
};

export const toggleUserAssetFavorite = async (userId: string, assetId: string, isAdding: boolean) => {
    const userRef = db.collection('users').doc(userId);
    if (isAdding) {
        await userRef.update({
            favoriteAssets: firebase.firestore.FieldValue.arrayUnion(assetId)
        });
    } else {
        await userRef.update({
            favoriteAssets: firebase.firestore.FieldValue.arrayRemove(assetId)
        });
    }
}


// --- Auditing ---
export const createAuditLog = async (logData: Omit<AuditLog, 'id' | 'createdAt'>) => {
    try {
        const sanitizedDetails = logData.details ? JSON.parse(JSON.stringify(logData.details)) : {};
        // Fix: Use v8 firestore add syntax
        await db.collection('auditLogs').add({
            ...logData,
            details: sanitizedDetails,
            createdAt: firestoreDate(),
        });
    } catch (e) {
        console.warn("Falha silenciosa ao criar log de auditoria:", e);
    }
};

export const getAuditLogsSubscription = (callback: (logs: AuditLog[]) => void, limitCount: number) => {
    // Fix: Use v8 firestore query syntax
    const q = db.collection('auditLogs').orderBy('createdAt', 'desc').limit(limitCount);
    return q.onSnapshot((snapshot) => {
        const logs = snapshot.docs.map(doc => mapDocToData<AuditLog>(doc));
        callback(logs);
    }, (error) => {
        console.error("Error fetching audit logs", error);
    });
};

export const getAuditLogsTotalCount = async (): Promise<number> => {
    try {
        const snap = await db.collection('auditLogs').get();
        return snap.size;
    } catch {
        return 0;
    }
};

export const deleteAuditLog = async (logId: string): Promise<void> => {
    try {
        await db.collection('auditLogs').doc(logId).delete();
    } catch (e) {
        handleFirestoreError(e, OperationType.DELETE, `auditLogs/${logId}`);
    }
};

export const batchDeleteAuditLogs = async (logIds: string[]): Promise<void> => {
    try {
        const batchSize = 400;
        for (let i = 0; i < logIds.length; i += batchSize) {
            const chunk = logIds.slice(i, i + batchSize);
            const batch = db.batch();
            chunk.forEach(id => {
                batch.delete(db.collection('auditLogs').doc(id));
            });
            await batch.commit();
        }
    } catch (e) {
        handleFirestoreError(e, OperationType.DELETE, 'auditLogs/batch');
    }
};

export interface SystemBackupRecord {
    id: string;
    dataIso: string;
    dataStr: string;
    horaStr: string;
    tipo: 'AUTOMATICO' | 'MANUAL';
    statusGeral?: 'COMPLETO' | 'PARCIAL' | 'FALHO';
    nomeExcel: string;
    nomeJson: string;
    tamanhoBytes: number;
    tamanhoFormatado: string;
    totalRegistros: number;
    resumo: Record<string, number>;
    status: string;
    caminhoOneDrive?: string;
    checksumSha256?: string;
    sincronizacaoNuvem?: string;
    errosLeitura?: string[];
}

export const getSystemBackupsSubscription = (callback: (backups: SystemBackupRecord[]) => void) => {
    const q = db.collection('system_backups').orderBy('dataIso', 'desc').limit(50);
    return q.onSnapshot((snapshot) => {
        const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as SystemBackupRecord));
        callback(list);
    }, (err) => {
        console.warn("System backups subscription warning:", err);
    });
};

export const saveSystemBackupRecord = async (record: SystemBackupRecord): Promise<void> => {
    // Sanitização profunda para eliminar quaisquer campos com valor undefined (rejeitados pelo Firestore)
    const cleanRecord = JSON.parse(JSON.stringify(record, (_, value) => (value === undefined ? null : value)));
    await db.collection('system_backups').doc(record.id).set(cleanRecord);
};


// --- User Management ---
export const getUsersSubscription = (
    callback: (users: AppUser[]) => void,
    limitCount?: number,
    onError?: (error: any) => void
) => {
    // Fix: Use v8 firestore query syntax
    // Consulta sem orderBy('email') para garantir que usuários sem campo de e-mail não sejam omitidos pelo Firestore
    let q: any = db.collection('users');
    if (limitCount && limitCount > 0) {
        q = q.limit(limitCount);
    }
    return q.onSnapshot((snapshot: any) => {
        const rawUsers = snapshot.docs.map((doc: any) => mapDocToData<AppUser>(doc));

        // Separa documentos primários de espelhos de autenticação (sourceDocId)
        const primaryUsers: AppUser[] = [];
        const mirrorUsers: (AppUser & { sourceDocId?: string })[] = [];

        rawUsers.forEach((u: any) => {
            if (u.sourceDocId && u.sourceDocId !== u.id) {
                mirrorUsers.push(u);
            } else {
                primaryUsers.push(u);
            }
        });

        const usersByEmail = new Map<string, AppUser>();
        const usersByUsername = new Map<string, AppUser>();
        const usersById = new Map<string, AppUser>();

        primaryUsers.forEach(u => {
            if (u.id) usersById.set(u.id, u);
            const e = (u.email || '').toLowerCase().trim();
            if (e) usersByEmail.set(e, u);
            const un = (u.username || '').toLowerCase().trim();
            if (un) usersByUsername.set(un, u);
        });

        // Mescla espelhos de autenticação com seus registros primários sem duplicar na interface
        mirrorUsers.forEach(m => {
            const e = (m.email || '').toLowerCase().trim();
            const un = (m.username || '').toLowerCase().trim();
            const primary = (m.sourceDocId && usersById.get(m.sourceDocId)) ||
                (e && usersByEmail.get(e)) ||
                (un && usersByUsername.get(un));

            if (primary) {
                const mUpdated = (m as any).updatedAt;
                const pUpdated = (primary as any).updatedAt;
                const primaryHasExplicitModules = Array.isArray((primary as any).allowedModules);
                const isMirrorNewer = mUpdated && (!pUpdated || mUpdated > pUpdated);

                if (isMirrorNewer && !primaryHasExplicitModules) {
                    if (m.permissions && typeof m.permissions === 'object') {
                        primary.permissions = m.permissions;
                    }
                    if (m.role) primary.role = m.role;
                    if (m.status) primary.status = m.status;
                    if (Array.isArray((m as any).allowedModules)) {
                        (primary as any).allowedModules = (m as any).allowedModules;
                    }
                    if (Array.isArray((m as any).specialCapabilities)) {
                        (primary as any).specialCapabilities = (m as any).specialCapabilities;
                    }
                    if ((m as any).useCustomPermissions !== undefined) {
                        primary.useCustomPermissions = (m as any).useCustomPermissions;
                    }
                }

                // Sincronização resiliente de solicitações de acesso a módulos (F6 / Acesso Negado)
                if (Array.isArray(m.requestedModules)) {
                    if (m.requestedModules.length > 0) {
                        const primaryReqs: any[] = Array.isArray(primary.requestedModules) ? primary.requestedModules : [];
                        const reqMap = new Map<string, any>();
                        primaryReqs.forEach(r => reqMap.set(r.moduleKey, r));
                        m.requestedModules.forEach((r: any) => reqMap.set(r.moduleKey, r));
                        primary.requestedModules = Array.from(reqMap.values());
                    } else if (isMirrorNewer) {
                        primary.requestedModules = [];
                    }
                }

                if (m.hasPendingAccessRequest !== undefined) {
                    primary.hasPendingAccessRequest = Boolean(primary.hasPendingAccessRequest || m.hasPendingAccessRequest);
                }
            } else {
                // Caso não exista documento primário correspondente, inclui o espelho como perfil oficial
                primaryUsers.push(m);
                if (m.id) usersById.set(m.id, m);
                if (e) usersByEmail.set(e, m);
                if (un) usersByUsername.set(un, m);
            }
        });

        // Deduplicação final por e-mail e username para garantir unicidade estrita
        const finalUsers: AppUser[] = [];
        const seenKeys = new Set<string>();

        primaryUsers.forEach(u => {
            const e = (u.email || '').toLowerCase().trim();
            const un = (u.username || '').toLowerCase().trim();
            const key = e || un || u.id;
            if (!key || seenKeys.has(key)) return;
            if (e && seenKeys.has(e)) return;
            if (un && seenKeys.has(un)) return;

            if (e) seenKeys.add(e);
            if (un) seenKeys.add(un);
            seenKeys.add(key);
            finalUsers.push(u);
        });

        finalUsers.sort((a, b) => {
            const nameA = (a.displayName || a.username || a.email || '').toLowerCase();
            const nameB = (b.displayName || b.username || b.email || '').toLowerCase();
            return nameA.localeCompare(nameB);
        });

        callback(finalUsers);
    }, (error: any) => {
        console.warn("Users subscription offline:", error?.message || error);
        onError?.(error);
    });
};

export const findUserByEmailOrUsername = async (identifier: string): Promise<AppUser | null> => {
    // Fix: Use v8 firestore query syntax
    let q = db.collection('users').where('email', '==', identifier.toLowerCase());
    let snapshot = await q.get();

    if (snapshot.empty) {
        q = db.collection('users').where('username', '==', identifier.toLowerCase());
        snapshot = await q.get();
    }

    if (snapshot.empty) return null;
    return mapDocToData<AppUser>(snapshot.docs[0]);
};

// Deprecated in favor of adminCreateUser, kept for interface compatibility if needed
export const addUser = async (userData: Omit<AppUser, 'id'>): Promise<AppUser> => {
    // Fix: Use v8 firestore add syntax
    const docRef = await db.collection('users').add(userData);
    return { ...userData, id: docRef.id };
};

export const updateUser = async (userId: string, updates: Partial<AppUser>) => {
    const cleanUpdates = JSON.parse(JSON.stringify(updates, (_, v) => (v === undefined ? null : v)));
    cleanUpdates.updatedAt = new Date().toISOString();

    const userRef = db.collection('users').doc(userId);
    await userRef.set(cleanUpdates, { merge: true });

    // Sincroniza também qualquer documento espelho vinculado por sourceDocId
    try {
        const mirrorSnaps = await db.collection('users').where('sourceDocId', '==', userId).get();
        if (!mirrorSnaps.empty) {
            const batch = db.batch();
            mirrorSnaps.forEach(mDoc => {
                const mirrorPayload: any = {
                    updatedAt: cleanUpdates.updatedAt
                };
                if (cleanUpdates.username !== undefined) mirrorPayload.username = cleanUpdates.username;
                if (cleanUpdates.email !== undefined) mirrorPayload.email = cleanUpdates.email;
                if (cleanUpdates.role !== undefined) mirrorPayload.role = cleanUpdates.role;
                if (cleanUpdates.permissions !== undefined) mirrorPayload.permissions = cleanUpdates.permissions;
                if (cleanUpdates.allowedModules !== undefined) mirrorPayload.allowedModules = cleanUpdates.allowedModules;
                if (cleanUpdates.specialCapabilities !== undefined) mirrorPayload.specialCapabilities = cleanUpdates.specialCapabilities;
                if (cleanUpdates.status !== undefined) mirrorPayload.status = cleanUpdates.status;
                if (cleanUpdates.useCustomPermissions !== undefined) mirrorPayload.useCustomPermissions = cleanUpdates.useCustomPermissions;
                if (cleanUpdates.forcePasswordChange !== undefined) mirrorPayload.forcePasswordChange = cleanUpdates.forcePasswordChange;
                if (cleanUpdates.cargo !== undefined) mirrorPayload.cargo = cleanUpdates.cargo;
                if (cleanUpdates.specialty !== undefined) mirrorPayload.specialty = cleanUpdates.specialty;
                batch.set(mDoc.ref, mirrorPayload, { merge: true });
            });
            await batch.commit();
        }
    } catch (e) {
        console.warn('[firebaseService] Aviso ao sincronizar espelhos de permissão:', e);
    }

    // Publica revisão global para que sessões ativas atualizem imediatamente
    systemSyncService.publishSystemUpdate('PERMISSIONS', 'users', { userId }).catch(() => { });
};

export const deleteUser = async (userId: string) => {
    try {
        const delPromise = db.collection('users').doc(userId).delete();
        await Promise.race([
            delPromise,
            new Promise(resolve => setTimeout(resolve, 600))
        ]);
    } catch (e) {
        console.warn('Erro ao excluir usuário:', e);
    }
};

export const permanentlyDeleteUser = async (userId: string) => {
    const delPromise = db.collection('users').doc(userId).delete();
    await Promise.race([
        delPromise,
        new Promise(resolve => setTimeout(resolve, 600))
    ]);
};

export const deleteUsersBatch = async (userIds: string[]) => {
    if (!userIds || userIds.length === 0) return;
    for (const id of userIds) {
        await deleteUser(id);
    }
};

// --- Inventory ---
export const getInventorySubscription = (callback: (items: InventoryItem[]) => void, limitCount: number) => {
    // Fix: Use v8 firestore query syntax
    const q = db.collection('inventory').orderBy('name').limit(limitCount);
    return q.onSnapshot((snapshot) => {
        const items = snapshot.docs.map(doc => mapDocToData<InventoryItem>(doc));
        callback(items);
    }, (error) => {
        console.warn("Inventory subscription offline:", error?.message || error);
    });
};

export const createInventoryItem = async (itemData: Omit<InventoryItem, 'id' | 'createdAt'>) => {
    // Fix: Use v8 firestore add syntax
    await db.collection('inventory').add({
        ...itemData,
        createdAt: firestoreDate(),
    });
};

export const updateInventoryItem = async (itemId: string, updates: Partial<InventoryItem>) => {
    // Fix: Use v8 firestore update syntax
    const itemRef = db.collection('inventory').doc(itemId);
    await itemRef.update(updates);
};

export const deleteInventoryItem = async (itemId: string) => {
    try {
        await db.collection('inventory').doc(itemId).delete();
    } catch (e) {
        console.warn('Erro ao excluir item de inventário:', e);
    }
};

// --- Maintenance Plans ---
export const getMaintenancePlansSubscription = (callback: (plans: MaintenancePlan[]) => void, limitCount: number) => {
    // Fix: Use v8 firestore query syntax
    const q = db.collection('maintenancePlans').orderBy('name').limit(limitCount);
    return q.onSnapshot((snapshot) => {
        const plans = snapshot.docs.map(doc => mapDocToData<MaintenancePlan>(doc));
        callback(plans);
    }, (error) => {
        console.warn("Maintenance plans subscription offline:", error?.message || error);
    });
};

export const createMaintenancePlan = async (planData: Omit<MaintenancePlan, 'id' | 'createdAt'>) => {
    // Fix: Use v8 firestore add syntax
    await db.collection('maintenancePlans').add({
        ...planData,
        createdAt: firestoreDate(),
    });
};

export const updateMaintenancePlan = async (planId: string, updates: Partial<MaintenancePlan>) => {
    // Fix: Use v8 firestore update syntax
    const planRef = db.collection('maintenancePlans').doc(planId);
    await planRef.update(updates);
};

export const deleteMaintenancePlan = async (planId: string) => {
    try {
        await db.collection('maintenancePlans').doc(planId).delete();
    } catch (e) {
        console.warn('Erro ao excluir plano de manutenção:', e);
    }
};

// --- PROJECTS ---

export const getProjectsSubscription = (userId: string, callback: (projects: Project[]) => void) => {
    // Fix: Use v8 firestore query syntax.
    // Query projects where user is in 'memberIds' array.
    const q = db.collection('projects').where('memberIds', 'array-contains', userId);
    return q.onSnapshot((snapshot) => {
        const projects = snapshot.docs.map(doc => mapDocToData<Project>(doc));
        // Sort client-side since array-contains limits simple orderBy on other fields without composite index
        projects.sort((a, b) => getDateMillis(b.dataCriacao) - getDateMillis(a.dataCriacao));
        callback(projects);
    }, (error) => {
        console.warn("Projects subscription offline:", error?.message || error);
    });
};

export const createProject = async (projectData: Omit<Project, 'id'>) => {
    // Fix: Use v8 firestore add syntax
    // Ensure status is valid if not provided, though types say it's required in input
    await db.collection('projects').add(projectData);
};

export const updateProject = async (projectId: string, updates: Partial<Project>) => {
    // Fix: Use v8 firestore update syntax
    await db.collection('projects').doc(projectId).update(updates);
};

export const deleteProject = async (projectId: string) => {
    try {
        await db.collection('projects').doc(projectId).delete();
    } catch (e) {
        console.warn('Erro ao excluir projeto:', e);
    }
};

// --- Guias (OPs) ---
export const getGuiasSubscription = (callback: (guias: Guia[]) => void) => {
    const q = db.collection('guias').orderBy('createdAt', 'desc').limit(20);
    return q.onSnapshot((snapshot) => {
        const guias = snapshot.docs.map(doc => mapDocToData<Guia>(doc));
        callback(guias);
    }, (error) => {
        console.warn("Guias subscription offline:", error?.message || error);
    });
};

export const getTestGuiasSubscription = (callback: (guias: Guia[]) => void) => {
    const q = db.collection('test_guias').orderBy('createdAt', 'desc').limit(20);
    return q.onSnapshot((snapshot) => {
        const guias = snapshot.docs.map(doc => mapDocToData<Guia>(doc));
        callback(guias);
    }, (error) => {
        console.warn("Test guias subscription offline:", error?.message || error);
    });
};

export const startNewGuia = async (guiaData: Omit<Guia, 'id' | 'createdAt' | 'status' | 'completedAt' | 'items' | 'pesoTotalReal'>) => {
    const guiaPayload = {
        ...guiaData,
        status: 'em_espera',
        createdAt: firestoreDate(),
        items: [],
        pesoTotalReal: 0
    };
    await db.collection('guias').add(guiaPayload);
};

export const updateGuia = async (guiaId: string, updates: Partial<Guia>) => {
    await db.collection('guias').doc(guiaId).update(updates);
};

export const deleteGuia = async (guiaId: string) => {
    await db.collection('guias').doc(guiaId).delete();
};

export const startGuiaExecution = async (guiaId: string, shift: number, collaborator: string) => {
    await db.collection('guias').doc(guiaId).update({
        status: 'ativa',
        startedAt: firestoreDate(),
        shift,
        collaborator
    });
};

export const addGuiaItem = async (guiaId: string, item: any) => {
    const itemWithId = { ...item, id: crypto.randomUUID() };
    await db.collection('guias').doc(guiaId).update({
        items: firebase.firestore.FieldValue.arrayUnion(itemWithId),
        pesoTotalReal: firebase.firestore.FieldValue.increment(item.peso || 0)
    });
};

export const updateGuiaItem = async (guiaId: string, itemId: string, updates: any) => {
    const guiaRef = db.collection('guias').doc(guiaId);
    const doc = await guiaRef.get();
    if (!doc.exists) return;

    const data = doc.data();
    const items = data?.items || [];

    const updatedItems = items.map((item: any) => {
        if (item.id === itemId) return { ...item, ...updates };
        return item;
    });

    const newTotal = updatedItems.reduce((acc: number, item: any) => acc + (item.peso || 0), 0);

    await guiaRef.update({
        items: updatedItems,
        pesoTotalReal: newTotal
    });
}

export const deleteGuiaItem = async (guiaId: string, itemId: string) => {
    const guiaRef = db.collection('guias').doc(guiaId);
    const doc = await guiaRef.get();
    if (!doc.exists) return;

    const data = doc.data();
    const items = data?.items || [];

    const itemToDelete = items.find((i: any) => i.id === itemId);
    const weightToDeduct = itemToDelete ? (itemToDelete.peso || 0) : 0;

    const updatedItems = items.filter((item: any) => item.id !== itemId);

    await guiaRef.update({
        items: updatedItems,
        pesoTotalReal: firebase.firestore.FieldValue.increment(-weightToDeduct)
    });
};

export const completeGuia = async (guiaId: string, closingData: any) => {
    await db.collection('guias').doc(guiaId).update({
        status: 'concluida',
        completedAt: firestoreDate(),
        closingData
    });
};

// --- BOLETINS DIÁRIOS ---
export const getBoletinsSubscription = (callback: (boletins: Boletim[]) => void) => {
    const q = db.collection('boletins').orderBy('date', 'desc').limit(150);
    return q.onSnapshot((snapshot) => {
        let boletins = snapshot.docs.map(doc => mapDocToData<Boletim>(doc));

        // Client-side sort: first by date descending, then by shift ascending
        boletins.sort((a, b) => {
            const dateComparison = (b.date as Date).getTime() - (a.date as Date).getTime();
            if (dateComparison !== 0) {
                return dateComparison;
            }
            return a.shift - b.shift;
        });

        callback(boletins.slice(0, 50));
    }, (error) => {
        console.warn("Boletins subscription offline:", error?.message || error);
    });
};

export const createBoletim = async (data: Omit<Boletim, 'id' | 'createdAt'>) => {
    await db.collection('boletins').add({
        ...data,
        createdAt: firestoreDate()
    });
};

export const updateBoletim = async (id: string, data: Partial<Boletim>) => {
    await db.collection('boletins').doc(id).update(data);
};

export const deleteBoletim = async (id: string) => {
    await db.collection('boletins').doc(id).delete();
};

// --- BOLETIM DE PRODUÇÃO & ARMAZÉM (PRODUCTION ENTRIES REAL-TIME SYNC) ---
export const getProductionEntriesSubscription = (callback: (entries: ProductionEntry[]) => void) => {
    if (isTursoConfigured()) {
        let isSubActive = true;
        let lastLoadAt = 0;
        const loadFromTurso = async (force: boolean = false) => {
            if (!isSubActive) return;
            const now = Date.now();
            if (!force && now - lastLoadAt < 2000) return;
            lastLoadAt = now;
            try {
                const entries = await fetchProductionEntriesFromTurso();
                if (isSubActive) {
                    callback(entries);
                }
            } catch (err) {
                console.warn("Turso fetch offline/erro:", err);
            }
        };

        loadFromTurso(true);
        const intervalId = setInterval(() => loadFromTurso(true), 10000);

        const handleFocusOrOnline = () => loadFromTurso(false);
        const handleVisibility = () => {
            if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
                loadFromTurso(false);
            }
        };

        if (typeof window !== 'undefined') {
            window.addEventListener('focus', handleFocusOrOnline);
            window.addEventListener('online', handleFocusOrOnline);
            if (typeof document !== 'undefined') {
                document.addEventListener('visibilitychange', handleVisibility);
            }
        }

        const unsubSync = systemSyncService.subscribe((msg) => {
            if (msg.scope === 'boletim_producao' || msg.scope === 'warehouse' || msg.type === 'REVISION') {
                loadFromTurso(true);
            }
        });

        return () => {
            isSubActive = false;
            clearInterval(intervalId);
            unsubSync();
            if (typeof window !== 'undefined') {
                window.removeEventListener('focus', handleFocusOrOnline);
                window.removeEventListener('online', handleFocusOrOnline);
                if (typeof document !== 'undefined') {
                    document.removeEventListener('visibilitychange', handleVisibility);
                }
            }
        };
    }

    const q = db.collection('boletim_producao').orderBy('data', 'desc');
    return q.onSnapshot((snapshot) => {
        if (!snapshot.empty) {
            const entries = snapshot.docs.map(doc => {
                const d = doc.data();
                return {
                    ...d,
                    id: doc.id
                } as ProductionEntry;
            });
            callback(entries);
        } else {
            callback([]);
        }
    }, (error) => {
        console.warn("Boletim producao subscription offline:", error?.message || error);
    });
};

// Higienização rigorosa de apontamentos para persistência no Firestore (prevenindo erro de campo undefined)
function cleanProductionEntryForFirestore(entry: ProductionEntry): Record<string, any> {
    const raw = entry as Record<string, any>;
    const clean: Record<string, any> = {};
    for (const key of Object.keys(raw)) {
        const val = raw[key];
        if (val === undefined) continue;
        if (val && typeof val === 'object' && !Array.isArray(val) && !(val instanceof Date)) {
            const subClean: Record<string, any> = {};
            for (const subKey of Object.keys(val)) {
                if (val[subKey] !== undefined) {
                    subClean[subKey] = val[subKey];
                }
            }
            clean[key] = subClean;
        } else {
            clean[key] = val;
        }
    }
    // Garante que campos de texto essenciais nunca sejam undefined
    if (clean.clienteTerceiro === undefined || clean.clienteTerceiro === null) {
        clean.clienteTerceiro = '';
    }
    if (clean.detalhes === undefined || clean.detalhes === null) {
        clean.detalhes = '';
    }
    if (clean.motivoParada === undefined || clean.motivoParada === null) {
        clean.motivoParada = '';
    }
    return clean;
}

export const saveProductionEntryToCloud = async (entry: ProductionEntry) => {
    try {
        const id = entry.id || `prod-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
        const cleanData = cleanProductionEntryForFirestore({
            ...entry,
            id,
            updatedAt: new Date().toISOString()
        });

        if (isTursoConfigured()) {
            await saveProductionEntryToTurso(cleanData as ProductionEntry);
            db.collection('boletim_producao').doc(id).set(cleanData, { merge: true }).catch(() => { });
            systemSyncService.publishSystemUpdate('CONFIG', 'boletim_producao', { entryId: id }).catch(() => { });
            return;
        }

        await db.collection('boletim_producao').doc(id).set(cleanData, { merge: true });
        systemSyncService.publishSystemUpdate('CONFIG', 'boletim_producao', { entryId: id }).catch(() => { });
    } catch (e) {
        console.warn('Erro ao salvar apontamento de produção:', e);
        throw e;
    }
};

const commitBoletimFirestoreChunks = async (
    entries: ProductionEntry[],
    mode: 'set' | 'delete'
) => {
    const chunkSize = 400;
    const nowIso = new Date().toISOString();
    for (let i = 0; i < entries.length; i += chunkSize) {
        const chunk = entries.slice(i, i + chunkSize);
        const batch = db.batch();
        for (const entry of chunk) {
            const id = entry.id || `prod-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
            const ref = db.collection('boletim_producao').doc(id);
            if (mode === 'delete') {
                batch.delete(ref);
            } else {
                const cleanData = cleanProductionEntryForFirestore({
                    ...entry,
                    id,
                    updatedAt: nowIso
                });
                batch.set(ref, cleanData, { merge: true });
            }
        }
        await batch.commit();
    }
};

export const batchSaveProductionEntriesToCloud = async (entries: ProductionEntry[]) => {
    if (!entries || entries.length === 0) return;
    try {
        if (isTursoConfigured()) {
            await batchSaveProductionEntriesToTurso(entries);
            // Espelha o lote também no Firestore para manter paridade PC ↔ Mobile e backups
            commitBoletimFirestoreChunks(entries, 'set').catch((e) => {
                console.warn('Aviso ao espelhar lote do Boletim no Firestore:', e);
            });
            systemSyncService.publishSystemUpdate('CONFIG', 'boletim_producao', { batchCount: entries.length }).catch(() => { });
            return;
        }

        await commitBoletimFirestoreChunks(entries, 'set');
        systemSyncService.publishSystemUpdate('CONFIG', 'boletim_producao', { batchCount: entries.length }).catch(() => { });
    } catch (e) {
        console.warn('Erro ao salvar lote de produção:', e);
        throw e;
    }
};

export const deleteProductionEntryFromCloud = async (id: string, entryData?: ProductionEntry) => {
    try {
        if (isTursoConfigured()) {
            await deleteProductionEntryFromTurso(id);
            db.collection('boletim_producao').doc(id).delete().catch(() => { });
            systemSyncService.publishSystemUpdate('CONFIG', 'boletim_producao', { deletedId: id }).catch(() => { });
            return;
        }
        await db.collection('boletim_producao').doc(id).delete();
        systemSyncService.publishSystemUpdate('CONFIG', 'boletim_producao', { deletedId: id }).catch(() => { });
    } catch (e) {
        console.warn('Erro ao excluir apontamento de produção:', e);
        throw e;
    }
};

export const batchDeleteProductionEntriesFromCloud = async (entries: ProductionEntry[]) => {
    if (!entries || entries.length === 0) return;
    try {
        if (isTursoConfigured()) {
            await batchDeleteProductionEntriesFromTurso(entries);
            // Espelha exclusões em lote também no Firestore
            commitBoletimFirestoreChunks(entries, 'delete').catch((e) => {
                console.warn('Aviso ao espelhar exclusão em lote do Boletim no Firestore:', e);
            });
            systemSyncService.publishSystemUpdate('CONFIG', 'boletim_producao', { deletedCount: entries.length }).catch(() => { });
            return;
        }
        await commitBoletimFirestoreChunks(entries, 'delete');
        systemSyncService.publishSystemUpdate('CONFIG', 'boletim_producao', { deletedCount: entries.length }).catch(() => { });
    } catch (e) {
        console.warn('Erro ao excluir lote:', e);
        throw e;
    }
};

// --- NC/AC QUALIDADE REAL-TIME SYNC ---
export const getNcAcRecordsSubscription = (callback: (records: NcAcRecord[]) => void) => {
    const q = db.collection('nc_ac_records').limit(500);
    return q.onSnapshot((snapshot) => {
        if (!snapshot.empty) {
            const records = snapshot.docs.map(doc => {
                const d = doc.data();
                return {
                    ...d,
                    id: doc.id
                } as NcAcRecord;
            });
            records.sort((a, b) => (b.dataAbertura || '').localeCompare(a.dataAbertura || ''));
            callback(records);
        } else {
            callback([]);
        }
    }, (error) => {
        console.warn("NC/AC subscription offline:", error?.message || error);
    });
};

export const saveNcAcRecordToCloud = async (record: NcAcRecord) => {
    try {
        const id = record.id || `nc-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
        await db.collection('nc_ac_records').doc(id).set({
            ...record,
            id,
            updatedAt: firestoreDate()
        }, { merge: true });
    } catch (e) {
        console.warn('Erro ao salvar NC/AC no Firestore:', e);
    }
};

export const batchSaveNcAcRecordsToCloud = async (records: NcAcRecord[]) => {
    if (!records || records.length === 0) return;
    try {
        const chunkSize = 400;
        for (let i = 0; i < records.length; i += chunkSize) {
            const chunk = records.slice(i, i + chunkSize);
            const batch = db.batch();
            for (const record of chunk) {
                const id = record.id || `nc-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
                batch.set(db.collection('nc_ac_records').doc(id), {
                    ...record,
                    id,
                    updatedAt: firestoreDate()
                }, { merge: true });
            }
            await batch.commit();
        }
    } catch (e) {
        console.warn('Erro ao salvar lote NC/AC no Firestore:', e);
    }
};

export const deleteNcAcRecordFromCloud = async (id: string, recordData?: NcAcRecord) => {
    try {
        await db.collection('nc_ac_records').doc(id).delete().catch(() => { });

        try {
            const raw = localStorage.getItem('talosq_nc_ac_records_v2');
            if (raw) {
                const list: NcAcRecord[] = JSON.parse(raw);
                localStorage.setItem('talosq_nc_ac_records_v2', JSON.stringify(list.filter(r => r.id !== id)));
            }
        } catch (_) { }
    } catch (e) {
        console.warn('Erro ao excluir NC/AC no Firestore:', e);
    }
};

export const batchDeleteNcAcRecordsFromCloud = async (records: NcAcRecord[]) => {
    if (!records || records.length === 0) return;
    const deletedIds = new Set(records.map(r => r.id));
    try {
        const chunkSize = 400;
        for (let i = 0; i < records.length; i += chunkSize) {
            const chunk = records.slice(i, i + chunkSize);
            const batch = db.batch();
            for (const r of chunk) {
                batch.delete(db.collection('nc_ac_records').doc(r.id));
            }
            await batch.commit();
        }

        try {
            const raw = localStorage.getItem('talosq_nc_ac_records_v2');
            if (raw) {
                const list: NcAcRecord[] = JSON.parse(raw);
                localStorage.setItem('talosq_nc_ac_records_v2', JSON.stringify(list.filter(r => !deletedIds.has(r.id))));
            }
        } catch (_) { }
    } catch (e) {
        console.warn('Erro ao excluir lote NC/AC no Firestore:', e);
    }
};

// --- ADMIN TOOLS ---
export const softDeleteModuleData = async (module: string): Promise<number> => {
    const batch = db.batch();
    const collectionRef = db.collection(module);
    const snapshot = await collectionRef.limit(400).get();

    if (snapshot.empty) return 0;

    let count = 0;
    snapshot.forEach(doc => {
        const data = doc.data();
        const recycleRef = db.collection('recycle_bin').doc();
        batch.set(recycleRef, {
            originalId: doc.id,
            collectionPath: module,
            data: data,
            itemType: module,
            displayTitle: data.title || data.name || doc.id,
            deletedBy: auth.currentUser?.email || 'admin_tool',
            deletedAt: firestoreDate()
        });
        batch.delete(doc.ref);
        count++;
    });

    await batch.commit();
    return count;
};

export const purgeAllServiceOrders = async () => {
    const batchSize = 400;
    const ticketsQuery = db.collection('tickets').limit(batchSize);
    const ticketsSnapshot = await ticketsQuery.get();

    const batch = db.batch();
    let deletedTicketsCount = 0;

    ticketsSnapshot.forEach(doc => {
        batch.delete(doc.ref);
        deletedTicketsCount++;
    });

    const recycledQuery = db.collection('recycle_bin').where('collectionPath', '==', 'tickets').limit(batchSize);
    const recycledSnapshot = await recycledQuery.get();
    let deletedRecycledCount = 0;

    recycledSnapshot.forEach(doc => {
        batch.delete(doc.ref);
        deletedRecycledCount++;
    });

    if (deletedTicketsCount > 0 || deletedRecycledCount > 0) {
        await batch.commit();
    }

    return { deletedTicketsCount, deletedRecycledCount };
};

// --- COUNTING ---
export const countTicketsForEquipment = async (equipmentName: string): Promise<number> => {
    const q = db.collection('tickets').where('equipment', '==', equipmentName);
    const snap = await q.get();
    return snap.size;
};


export const ALL_SYSTEM_COLLECTIONS = [
    'almoxarifado',
    'almoxarifado_estoque',
    'almoxarifado_entradas',
    'almoxarifado_saidas',
    'almoxarifado_config',
    'ordens_servico',
    'plano_acao',
    'inventario_patrimonial',
    'boletins',
    'nc_ac',
    'consumo_glp',
    'horas_extras',
    'fog',
    'movimentacao_carga',
    'cafe_terceiros',
    'absenteismo',
    'logistica_armazem',
    'tickets',
    'assets',
    'capricornio_assets',
    'auditLogs',
    'inventory',
    'maintenancePlans',
    'projects',
    'guias',
    'test_guias',
    'nc_ac_records',
    'nc_ac',
    'recycle_bin'
];

export const bulkDeleteCollections = async (
    collections: string[] = ALL_SYSTEM_COLLECTIONS
): Promise<{ deletedCounts: Record<string, number>; success: boolean }> => {
    const deletedCounts: Record<string, number> = {};
    for (const collName of collections) {
        try {
            let totalDeleted = 0;
            let hasMore = true;
            while (hasMore) {
                const snap = await db.collection(collName).limit(400).get();
                if (snap.empty) {
                    hasMore = false;
                    break;
                }
                const batch = db.batch();
                snap.docs.forEach(doc => {
                    batch.delete(doc.ref);
                });
                await batch.commit();
                totalDeleted += snap.size;
                if (snap.size < 400) {
                    hasMore = false;
                }
            }
            deletedCounts[collName] = totalDeleted;
            console.log(`[Talos Reset] Coleção "${collName}" limpa com sucesso (${totalDeleted} registros removidos).`);
        } catch (e) {
            console.error(`[Talos Reset] Erro ao limpar coleção "${collName}":`, e);
            deletedCounts[collName] = -1;
        }
    }
    return { deletedCounts, success: true };
};

export const wipeAllData = async (): Promise<void> => {
    await bulkDeleteCollections(ALL_SYSTEM_COLLECTIONS);
};
