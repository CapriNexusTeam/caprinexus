import React, { useMemo } from 'react';
import { createAvatar } from '@dicebear/core';
import * as avataaars from '@dicebear/avataaars';
import { Coffee, HardHat, IdCard, Headphones } from 'lucide-react';
import { AvatarConfig } from '../../types/avatar';

interface AvatarRendererProps {
    config?: AvatarConfig | null;
    name?: string;
    sizeClass?: string;
    className?: string;
    title?: string;
    hideExtraBadge?: boolean;
}

function getInitials(name?: string): string {
    const clean = String(name || '').trim();
    if (!clean) return 'CN';
    const parts = clean.split(/[\s._-]+/).filter(Boolean);
    if (parts.length >= 2) {
        return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return clean.slice(0, 2).toUpperCase();
}

function stripHash(hex: string, fallback: string): string {
    const clean = String(hex || '').replace('#', '').trim();
    return /^[0-9a-fA-F]{6}$/.test(clean) ? clean.toLowerCase() : fallback;
}

export const AvatarRenderer: React.FC<AvatarRendererProps> = ({
    config,
    name,
    sizeClass = 'w-9 h-9',
    className = '',
    title,
    hideExtraBadge = false
}) => {
    const dataUri = useMemo(() => {
        if (!config) return null;

        const hairHex = stripHash(config.hairColor, '2c1b18');
        const skinHex = stripHash(config.skinTone, 'edb98a');
        const bgHex = stripHash(config.bgTone, 'e8edff');
        const outfitHex = stripHash(config.outfitColor, '1e6b5b');
        const glassesHex = stripHash(config.glassesColor || '#262E33', '262e33');

        const hasFacialHair = config.gender !== 'feminino' && config.facialHair && config.facialHair !== 'none';
        const hasEyewear = config.eyewear && config.eyewear !== 'none';

        const avatar = createAvatar(avataaars, {
            style: ['default'],
            backgroundColor: [bgHex],
            skinColor: [skinHex],
            top: [config.hair || 'shortFlat'],
            topProbability: 100,
            hairColor: [hairHex],
            eyes: [config.eyes || 'default'],
            eyebrows: [config.eyebrows || (config.gender === 'feminino' ? 'default' : 'defaultNatural')],
            mouth: [config.mouth || 'default'],
            facialHair: hasFacialHair ? [config.facialHair as Exclude<AvatarConfig['facialHair'], 'none'>] : undefined,
            facialHairProbability: hasFacialHair ? 100 : 0,
            facialHairColor: [hairHex],
            accessories: hasEyewear ? [config.eyewear as Exclude<AvatarConfig['eyewear'], 'none'>] : undefined,
            accessoriesProbability: hasEyewear ? 100 : 0,
            accessoriesColor: [glassesHex],
            clothing: [config.outfit || 'collarAndSweater'],
            clothesColor: [outfitHex]
        });

        return avatar.toDataUri();
    }, [config]);

    if (!config || !dataUri) {
        const initials = getInitials(name);
        return (
            <div
                className={`${sizeClass} rounded-full bg-gradient-to-br from-indigo-600 to-slate-800 text-white font-bold flex items-center justify-center shrink-0 select-none border border-white/20 shadow-xs ${className}`}
                title={title || name || 'Usuário'}
            >
                <span className="text-[0.68em] tracking-tight leading-none">{initials}</span>
            </div>
        );
    }

    const resolvedBgHex = config ? `#${stripHash(config.bgTone, 'e8edff')}` : '#E2E8F0';

    return (
        <div
            className={`${sizeClass} rounded-full relative shrink-0 select-none ${className}`}
            title={title || name || 'Avatar personalizado'}
        >
            <div
                className="w-full h-full rounded-full overflow-hidden flex items-center justify-center shadow-xs"
                style={{ backgroundColor: resolvedBgHex }}
            >
                <img
                    src={dataUri}
                    alt={name ? `Avatar de ${name}` : 'Avatar personalizado'}
                    className="w-full h-full object-cover object-center block scale-100 translate-y-0.5"
                    draggable={false}
                />
            </div>

            {!hideExtraBadge && config.extra && config.extra !== 'none' && (
                <div
                    className={`absolute -bottom-0.5 -right-0.5 w-[33%] h-[33%] min-w-[15px] min-h-[15px] rounded-full border-2 border-white dark:border-slate-900 shadow-md flex items-center justify-center ${config.extra === 'cafe'
                            ? 'bg-amber-600 text-white'
                            : config.extra === 'capacete'
                                ? 'bg-yellow-500 text-slate-950'
                                : config.extra === 'cracha'
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-indigo-600 text-white'
                        }`}
                >
                    {config.extra === 'cafe' && <Coffee className="w-[58%] h-[58%]" strokeWidth={2.5} />}
                    {config.extra === 'capacete' && <HardHat className="w-[58%] h-[58%]" strokeWidth={2.5} />}
                    {config.extra === 'cracha' && <IdCard className="w-[58%] h-[58%]" strokeWidth={2.5} />}
                    {config.extra === 'headset' && <Headphones className="w-[58%] h-[58%]" strokeWidth={2.5} />}
                </div>
            )}
        </div>
    );
};

export default AvatarRenderer;

