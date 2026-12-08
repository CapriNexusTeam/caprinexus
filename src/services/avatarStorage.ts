import {
    AvatarConfig,
    AvatarGender,
    AVATAR_BG_TONES,
    AVATAR_HAIR_COLORS,
    AVATAR_OUTFIT_COLORS,
    AVATAR_SKIN_TONES,
    DEFAULT_AVATAR_CONFIG
} from '../types/avatar';

export const AVATAR_UPDATED_EVENT = 'caprinexus:avatar-updated';
const AVATAR_TURSO_COLLECTION = 'user_preferences';
const pendingSyncMap = new Map<string, Promise<AvatarConfig | null>>();

function buildIsolatedTursoHeaders(): Record<string, string> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    try {
        if (typeof window !== 'undefined') {
            const sessionToken = localStorage.getItem('capri_session_token_v1');
            if (sessionToken) {
                headers['Authorization'] = `Bearer ${sessionToken}`;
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
                        isMaster: Boolean(parsed?.isMaster),
                        permissions: parsed?.permissions || {},
                        allowedModules: Array.isArray(parsed?.allowedModules) ? parsed.allowedModules : []
                    })
                );
            }
        }
    } catch {
        // Silencioso para nunca interferir na sessão
    }
    return headers;
}

async function saveAvatarDocIsolated(docId: string, normalizedUsername: string, config: AvatarConfig | null): Promise<void> {
    try {
        await fetch(`/api/turso?_t=${Date.now()}`, {
            method: 'POST',
            cache: 'no-store',
            headers: buildIsolatedTursoHeaders(),
            body: JSON.stringify({
                action: 'save_collection_doc',
                collection: AVATAR_TURSO_COLLECTION,
                docId,
                doc: {
                    id: docId,
                    username: normalizedUsername,
                    avatarConfig: config,
                    updatedAt: new Date().toISOString()
                }
            })
        });
    } catch {
        // Falha silenciosa de rede sem impactar UI ou autenticação
    }
}

async function fetchAvatarDocIsolated(docId: string): Promise<{ avatarConfig?: unknown } | null> {
    try {
        const res = await fetch(`/api/turso?_t=${Date.now()}`, {
            method: 'POST',
            cache: 'no-store',
            headers: buildIsolatedTursoHeaders(),
            body: JSON.stringify({
                action: 'fetch_collection_doc',
                collection: AVATAR_TURSO_COLLECTION,
                docId
            })
        });
        if (!res.ok) return null;
        const json = await res.json().catch(() => null);
        return json?.success && json?.doc ? (json.doc as { avatarConfig?: unknown }) : null;
    } catch {
        return null;
    }
}

const VALID_FEMALE_HAIRS = new Set([
    'straight01',
    'straight02',
    'longButNotTooLong',
    'curvy',
    'miaWallace',
    'bob',
    'curly',
    'bigHair',
    'bun'
]);

const VALID_MALE_HAIRS = new Set([
    'shortFlat',
    'theCaesarAndSidePart',
    'shortWaved',
    'shortCurly',
    'theCaesar',
    'shortRound',
    'shaggy',
    'shaggyMullet',
    'straight02',
    'bun'
]);

const VALID_OUTFITS = new Set([
    'shirtCrewNeck',
    'shirtVNeck',
    'hoodie',
    'blazerAndShirt',
    'collarAndSweater',
    'overall'
]);

function normalizeIdentity(identity?: string | null): string {
    const clean = String(identity || '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9._@-]/g, '_');
    return clean;
}

export function getUserAvatarStorageKey(identity?: string | null): string {
    const clean = normalizeIdentity(identity);
    return clean ? `caprinexus_avatar_v1:${clean}` : '';
}

function getUserAvatarTursoDocId(identity?: string | null): string {
    const clean = normalizeIdentity(identity);
    return clean ? `avatar_${clean}` : '';
}

export function parseAvatarConfigJson(raw: unknown): AvatarConfig | null {
    if (!raw) return null;
    let obj: Record<string, unknown> | null = null;
    if (typeof raw === 'object' && !Array.isArray(raw)) {
        obj = raw as Record<string, unknown>;
    } else if (typeof raw === 'string' && raw.trim().startsWith('{')) {
        try {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                obj = parsed as Record<string, unknown>;
            }
        } catch {
            return null;
        }
    }
    if (!obj) return null;

    const gender: AvatarGender = obj.gender === 'feminino' ? 'feminino' : 'masculino';
    const rawHair = String(obj.hair || '');
    const rawOutfit = String(obj.outfit || '');

    const hair =
        gender === 'feminino'
            ? VALID_FEMALE_HAIRS.has(rawHair)
                ? (rawHair as AvatarConfig['hair'])
                : 'longButNotTooLong'
            : VALID_MALE_HAIRS.has(rawHair)
                ? (rawHair as AvatarConfig['hair'])
                : 'shortFlat';

    return {
        ...DEFAULT_AVATAR_CONFIG,
        ...(obj as Partial<AvatarConfig>),
        gender,
        hair,
        facialHair: gender === 'feminino' ? 'none' : ((obj.facialHair as AvatarConfig['facialHair']) || 'none'),
        outfit: VALID_OUTFITS.has(rawOutfit)
            ? (rawOutfit as AvatarConfig['outfit'])
            : DEFAULT_AVATAR_CONFIG.outfit
    };
}

export function loadUserAvatar(identity?: string | null): AvatarConfig | null {
    try {
        const key = getUserAvatarStorageKey(identity);
        if (!key) return null;
        const raw = localStorage.getItem(key);
        if (!raw) return null;
        return parseAvatarConfigJson(raw);
    } catch {
        return null;
    }
}

export function saveUserAvatar(identity: string | null | undefined, config: AvatarConfig | null): void {
    const key = getUserAvatarStorageKey(identity);
    if (!key) return;
    try {
        if (config) {
            localStorage.setItem(key, JSON.stringify(config));
        } else {
            localStorage.removeItem(key);
        }
        window.dispatchEvent(new CustomEvent(AVATAR_UPDATED_EVENT, { detail: { key } }));
    } catch {
        // Falha silenciosa de armazenamento local sem afetar sessão
    }

    const docId = getUserAvatarTursoDocId(identity);
    const normalizedUsername = normalizeIdentity(identity);
    if (docId && normalizedUsername && normalizedUsername !== 'anon' && normalizedUsername !== 'usuário') {
        void saveAvatarDocIsolated(docId, normalizedUsername, config);
    }
}

export async function syncUserAvatarFromTurso(identity?: string | null): Promise<AvatarConfig | null> {
    const key = getUserAvatarStorageKey(identity);
    const docId = getUserAvatarTursoDocId(identity);
    const normalizedUsername = normalizeIdentity(identity);
    if (!key || !docId || !normalizedUsername || normalizedUsername === 'anon' || normalizedUsername === 'usuário') {
        return loadUserAvatar(identity);
    }

    const existingPromise = pendingSyncMap.get(docId);
    if (existingPromise) return existingPromise;

    const task = (async () => {
        try {
            const doc = await fetchAvatarDocIsolated(docId);
            if (doc && Object.prototype.hasOwnProperty.call(doc, 'avatarConfig')) {
                const remoteConfig = doc.avatarConfig ? parseAvatarConfigJson(doc.avatarConfig) : null;
                const currentRaw = localStorage.getItem(key);
                const nextRaw = remoteConfig ? JSON.stringify(remoteConfig) : null;
                if (currentRaw !== nextRaw) {
                    if (nextRaw) {
                        localStorage.setItem(key, nextRaw);
                    } else {
                        localStorage.removeItem(key);
                    }
                    window.dispatchEvent(new CustomEvent(AVATAR_UPDATED_EVENT, { detail: { key } }));
                }
                return remoteConfig;
            }
        } catch {
            // Fallback silencioso para o cache local em caso de instabilidade de rede
        } finally {
            pendingSyncMap.delete(docId);
        }
        return loadUserAvatar(identity);
    })();

    pendingSyncMap.set(docId, task);
    return task;
}

function pickRandom<T>(arr: readonly T[]): T {
    return arr[Math.floor(Math.random() * arr.length)];
}

export function createRandomAvatarConfig(preferredGender?: AvatarGender): AvatarConfig {
    const gender: AvatarGender = preferredGender || pickRandom(['masculino', 'feminino'] as const);
    const hairPool =
        gender === 'feminino'
            ? ([
                'straight01',
                'straight02',
                'longButNotTooLong',
                'curvy',
                'miaWallace',
                'bob',
                'curly',
                'bigHair',
                'bun'
            ] as const)
            : ([
                'shortFlat',
                'theCaesarAndSidePart',
                'shortWaved',
                'shortCurly',
                'theCaesar',
                'shortRound',
                'shaggy',
                'shaggyMullet',
                'straight02',
                'bun'
            ] as const);

    return {
        gender,
        skinTone: pickRandom(AVATAR_SKIN_TONES).hex,
        bgTone: pickRandom(AVATAR_BG_TONES).hex,
        mouth: pickRandom(['default', 'serious', 'smile', 'disbelief', 'twinkle'] as const),
        eyes: pickRandom(['default', 'happy', 'wink', 'squint'] as const),
        eyebrows: pickRandom(
            gender === 'feminino'
                ? (['default', 'raisedExcitedNatural'] as const)
                : (['defaultNatural', 'flatNatural'] as const)
        ),
        facialHair:
            gender === 'feminino'
                ? 'none'
                : pickRandom(['none', 'none', 'beardLight', 'beardMajestic', 'beardMedium', 'moustacheFancy'] as const),
        eyewear: pickRandom(['none', 'none', 'round', 'prescription02', 'sunglasses'] as const),
        hair: pickRandom(hairPool),
        hairColor: pickRandom(AVATAR_HAIR_COLORS).hex,
        outfit: pickRandom(['shirtCrewNeck', 'shirtVNeck', 'hoodie', 'blazerAndShirt', 'collarAndSweater', 'overall'] as const),
        outfitColor: pickRandom(AVATAR_OUTFIT_COLORS).hex,
        extra: pickRandom(['none', 'cafe', 'capacete', 'cracha', 'headset'] as const)
    };
}

