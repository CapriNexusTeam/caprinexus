import { AppUser } from '../types';
import {
  AvatarConfig,
  AvatarGender,
  AVATAR_BG_TONES,
  AVATAR_HAIR_COLORS,
  AVATAR_OUTFIT_COLORS,
  AVATAR_SKIN_TONES,
  DEFAULT_AVATAR_CONFIG
} from '../types/avatar';

export interface StoredLocalAvatarProfile {
  avatarConfig: AvatarConfig | null;
  fullName?: string;
  updatedAt: string;
}

function resolveUserIdentifier(userOrKey?: Partial<AppUser> | string | null): string {
  if (!userOrKey) return '';
  if (typeof userOrKey === 'string') {
    return userOrKey.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '_');
  }
  const raw = userOrKey.id || userOrKey.username || userOrKey.email || userOrKey.name || '';
  return String(raw).trim().toLowerCase().replace(/[^a-z0-9._-]/g, '_');
}

export function getAvatarStorageKey(userOrKey?: Partial<AppUser> | string | null): string {
  const clean = resolveUserIdentifier(userOrKey);
  return clean ? `capri_avatar_profile_v1_${clean}` : '';
}

export function parseAvatarConfigJson(raw: unknown): AvatarConfig | null {
  if (!raw) return null;
  let obj: Record<string, unknown> | null = null;
  if (typeof raw === 'object' && !Array.isArray(raw)) {
    obj = raw as Record<string, unknown>;
  } else if (typeof raw === 'string' && raw.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') obj = parsed as Record<string, unknown>;
    } catch {
      return null;
    }
  }
  if (!obj) return null;

  // Garante compatibilidade caso haja configuração antiga salva no localStorage
  const validHairs = new Set([
    'shortFlat',
    'theCaesarAndSidePart',
    'shortWaved',
    'shortCurly',
    'theCaesar',
    'shortRound',
    'shaggy',
    'shaggyMullet',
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
  const validMouths = new Set(['default', 'serious', 'smile', 'disbelief', 'twinkle']);
  const validEyes = new Set(['default', 'happy', 'wink', 'squint']);
  const validFacialHair = new Set(['none', 'beardLight', 'beardMajestic', 'beardMedium', 'moustacheFancy']);
  const validEyewear = new Set(['none', 'round', 'prescription02', 'sunglasses']);
  const validOutfits = new Set([
    'shirtCrewNeck',
    'shirtVNeck',
    'hoodie',
    'blazerAndShirt',
    'collarAndSweater',
    'overall'
  ]);

  const validFemaleHairs = new Set([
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
  const gender: AvatarGender = obj.gender === 'feminino' ? 'feminino' : 'masculino';
  const rawHair = String(obj.hair || '');
  const rawMouth = String(obj.mouth || '');
  const rawEyes = String(obj.eyes || '');
  const rawFacialHair = String(obj.facialHair || '');
  const rawEyewear = String(obj.eyewear || '');
  const rawOutfit = String(obj.outfit || '');

  return {
    ...DEFAULT_AVATAR_CONFIG,
    ...(obj as Partial<AvatarConfig>),
    gender,
    hair:
      gender === 'feminino'
        ? validFemaleHairs.has(rawHair)
          ? (rawHair as AvatarConfig['hair'])
          : 'longButNotTooLong'
        : validHairs.has(rawHair)
          ? (rawHair as AvatarConfig['hair'])
          : 'shortFlat',
    mouth: validMouths.has(rawMouth)
      ? (rawMouth as AvatarConfig['mouth'])
      : DEFAULT_AVATAR_CONFIG.mouth,
    eyes: validEyes.has(rawEyes)
      ? (rawEyes as AvatarConfig['eyes'])
      : DEFAULT_AVATAR_CONFIG.eyes,
    facialHair:
      gender === 'feminino'
        ? 'none'
        : validFacialHair.has(rawFacialHair)
          ? (rawFacialHair as AvatarConfig['facialHair'])
          : 'none',
    eyewear: validEyewear.has(rawEyewear)
      ? (rawEyewear as AvatarConfig['eyewear'])
      : 'none',
    outfit: validOutfits.has(rawOutfit)
      ? (rawOutfit as AvatarConfig['outfit'])
      : DEFAULT_AVATAR_CONFIG.outfit
  };
}

export function loadLocalAvatarProfile(userOrKey?: Partial<AppUser> | string | null): StoredLocalAvatarProfile | null {
  try {
    const key = getAvatarStorageKey(userOrKey);
    if (!key) return null;
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredLocalAvatarProfile;
    return {
      avatarConfig: parsed.avatarConfig ? parseAvatarConfigJson(parsed.avatarConfig) : null,
      fullName: parsed.fullName,
      updatedAt: parsed.updatedAt || ''
    };
  } catch {
    return null;
  }
}

export function saveLocalAvatarProfile(
  user: AppUser,
  avatarConfig: AvatarConfig | null,
  fullName?: string
): { avatar_config_json: string | null; full_name: string } {
  const cleanName = (fullName ?? user.name ?? user.username ?? '').trim() || user.name || user.username || 'Usuário';
  const payload: StoredLocalAvatarProfile = {
    avatarConfig,
    fullName: cleanName,
    updatedAt: new Date().toISOString()
  };

  const keys = Array.from(
    new Set(
      [
        getAvatarStorageKey(user.id),
        getAvatarStorageKey(user.username),
        getAvatarStorageKey(user.email)
      ].filter(Boolean)
    )
  );

  try {
    const serialized = JSON.stringify(payload);
    keys.forEach(k => localStorage.setItem(k, serialized));
    window.dispatchEvent(new CustomEvent('capri_avatar_profile_updated'));
  } catch (err) {
    console.warn('[avatarStorage] Falha ao gravar perfil de avatar no localStorage:', err);
  }

  return buildAvatarUpdatePayload(user, avatarConfig, cleanName);
}

/**
 * Payload padronizado pronto para persistência futura em `/api/users` ou `/api/user-access`.
 */
export function buildAvatarUpdatePayload(
  user: AppUser,
  avatarConfig: AvatarConfig | null,
  fullName?: string
): { avatar_config_json: string | null; full_name: string } {
  return {
    avatar_config_json: avatarConfig ? JSON.stringify(avatarConfig) : null,
    full_name: (fullName ?? user.name ?? user.username ?? '').trim()
  };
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
      : (['shortFlat', 'theCaesarAndSidePart', 'shortWaved', 'shortCurly', 'theCaesar', 'shortRound', 'shaggy', 'shaggyMullet', 'straight02', 'bun'] as const);

  return {
    gender,
    skinTone: pickRandom(AVATAR_SKIN_TONES).hex,
    bgTone: pickRandom(AVATAR_BG_TONES).hex,
    mouth: pickRandom(['default', 'serious', 'smile', 'disbelief', 'twinkle'] as const),
    eyes: pickRandom(['default', 'happy', 'wink', 'squint'] as const),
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
