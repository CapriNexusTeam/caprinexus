export type AvatarGender = 'masculino' | 'feminino';

export type AvatarMouth = 'default' | 'serious' | 'smile' | 'disbelief' | 'twinkle';
export type AvatarEyes = 'default' | 'happy' | 'wink' | 'squint';
export type AvatarEyebrows = 'default' | 'defaultNatural' | 'raisedExcitedNatural' | 'flatNatural';
export type AvatarFacialHair =
    | 'none'
    | 'beardLight'
    | 'beardMajestic'
    | 'beardMedium'
    | 'moustacheFancy';
export type AvatarEyewear = 'none' | 'round' | 'prescription02' | 'sunglasses';

export type AvatarFemaleHairStyle =
    | 'straight01'
    | 'straight02'
    | 'longButNotTooLong'
    | 'curvy'
    | 'miaWallace'
    | 'bob'
    | 'curly'
    | 'bigHair'
    | 'bun';

export type AvatarMaleHairStyle =
    | 'shortFlat'
    | 'theCaesarAndSidePart'
    | 'shortWaved'
    | 'shortCurly'
    | 'theCaesar'
    | 'shortRound'
    | 'shaggy'
    | 'shaggyMullet'
    | 'straight02'
    | 'bun';

export type AvatarHairStyle = AvatarMaleHairStyle | AvatarFemaleHairStyle;

export type AvatarOutfitStyle =
    | 'shirtCrewNeck'
    | 'shirtVNeck'
    | 'hoodie'
    | 'blazerAndShirt'
    | 'collarAndSweater'
    | 'overall';

export type AvatarExtra = 'none' | 'cafe' | 'capacete' | 'cracha' | 'headset';

export interface AvatarConfig {
    gender: AvatarGender;
    skinTone: string;
    bgTone: string;
    mouth: AvatarMouth;
    eyes: AvatarEyes;
    eyebrows?: AvatarEyebrows;
    facialHair: AvatarFacialHair;
    eyewear: AvatarEyewear;
    glassesColor?: string;
    hair: AvatarHairStyle;
    hairColor: string;
    outfit: AvatarOutfitStyle;
    outfitColor: string;
    extra: AvatarExtra;
}

export const AVATAR_SKIN_TONES = [
    { id: 'claro_rosado', label: 'Claro Rosado', hex: '#FFDBB4' },
    { id: 'claro_neutro', label: 'Claro Neutro', hex: '#F2C9A0' },
    { id: 'bege_dourado', label: 'Bege Dourado', hex: '#EDB98A' },
    { id: 'moreno_claro', label: 'Moreno Claro', hex: '#D08B5B' },
    { id: 'castanho', label: 'Castanho', hex: '#AE5D29' },
    { id: 'retinto', label: 'Retinto', hex: '#614335' }
] as const;

export const AVATAR_BG_TONES = [
    { id: 'indigo', label: 'Índigo Suave', hex: '#E8EDFF' },
    { id: 'cafe', label: 'Café Dourado', hex: '#FEF3C7' },
    { id: 'esmeralda', label: 'Verde Capri', hex: '#D1FAE5' },
    { id: 'ceu', label: 'Azul Céu', hex: '#E0F2FE' },
    { id: 'grafite', label: 'Grafite Claro', hex: '#E2E8F0' },
    { id: 'terracota', label: 'Terracota Suave', hex: '#FFE4E6' }
] as const;

export const AVATAR_HAIR_COLORS = [
    { id: 'preto', label: 'Preto', hex: '#2C1B18' },
    { id: 'castanho_escuro', label: 'Castanho Escuro', hex: '#4A312C' },
    { id: 'castanho_claro', label: 'Castanho Claro', hex: '#724133' },
    { id: 'loiro', label: 'Loiro', hex: '#D6B370' },
    { id: 'ruivo', label: 'Ruivo', hex: '#C93305' },
    { id: 'grisalho', label: 'Grisalho', hex: '#94A3B8' },
    { id: 'platinado', label: 'Platinado', hex: '#E8E1E1' },
    { id: 'colorido_sutil', label: 'Colorido Sutil', hex: '#5B4B8A' }
] as const;

export const AVATAR_OUTFIT_COLORS = [
    { id: 'verde_capri', label: 'Verde', hex: '#1E6B5B' },
    { id: 'vinho', label: 'Vinho / Bordô', hex: '#7F1D1D' },
    { id: 'azul_marinho', label: 'Azul Marinho', hex: '#25557C' },
    { id: 'grafite', label: 'Grafite', hex: '#3C4F5C' },
    { id: 'off_white', label: 'Branco Off-White', hex: '#E6E6E6' },
    { id: 'terracota', label: 'Terracota / Âmbar', hex: '#B45309' },
    { id: 'preto', label: 'Preto', hex: '#262E33' },
    { id: 'oliva', label: 'Verde Oliva', hex: '#3F6212' }
] as const;

export const AVATAR_GLASSES_COLORS = [
    { id: 'preto', label: 'Preto / Grafite', hex: '#262E33' },
    { id: 'tartaruga', label: 'Tartaruga / Marrom Escuro', hex: '#4A312C' },
    { id: 'verde', label: 'Verde', hex: '#1E6B5B' },
    { id: 'azul', label: 'Azul', hex: '#2563EB' },
    { id: 'vermelho', label: 'Vermelho / Bordô', hex: '#B91C1C' },
    { id: 'dourado', label: 'Dourado / Âmbar', hex: '#D97706' },
    { id: 'prata', label: 'Prata / Cinza Claro', hex: '#94A3B8' },
    { id: 'branco', label: 'Branco', hex: '#F8FAFC' }
] as const;

export const DEFAULT_AVATAR_CONFIG: AvatarConfig = {
    gender: 'masculino',
    skinTone: '#EDB98A',
    bgTone: '#E8EDFF',
    mouth: 'default',
    eyes: 'default',
    eyebrows: 'defaultNatural',
    facialHair: 'none',
    eyewear: 'none',
    glassesColor: '#262E33',
    hair: 'shortFlat',
    hairColor: '#2C1B18',
    outfit: 'collarAndSweater',
    outfitColor: '#1E6B5B',
    extra: 'none'
};

