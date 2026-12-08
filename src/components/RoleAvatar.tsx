import React, { useState, useEffect } from 'react';
import { UserRole } from '../types';
import { AvatarConfig } from '../types/avatar';
import { getUserCoffeeAvatar, COFFEE_AVATAR_STYLES } from './coffeeAvatars';
import { AVATAR_UPDATED_EVENT, loadUserAvatar } from '../services/avatarStorage';
import AvatarRenderer from './avatar/AvatarRenderer';

interface RoleAvatarProps {
  role: UserRole;
  email?: string;
  username?: string;
  size?: string;
  avatarStyleId?: string;
  avatarConfig?: AvatarConfig | null;
  hideExtraBadge?: boolean;
}

const RoleAvatar: React.FC<RoleAvatarProps> = ({
  email,
  username,
  size = "w-9 h-9",
  avatarStyleId,
  avatarConfig,
  hideExtraBadge = true
}) => {
  const [currentStyleId, setCurrentStyleId] = useState<string>(() => {
    if (avatarStyleId) return avatarStyleId;
    return getUserCoffeeAvatar(username || email);
  });
  const [storedCustomAvatar, setStoredCustomAvatar] = useState<AvatarConfig | null>(() => {
    return loadUserAvatar(username || email);
  });

  useEffect(() => {
    if (avatarStyleId) {
      setCurrentStyleId(avatarStyleId);
      return;
    }
    const update = () => {
      setCurrentStyleId(getUserCoffeeAvatar(username || email));
    };
    update();
    window.addEventListener('talos_avatar_changed', update);
    return () => window.removeEventListener('talos_avatar_changed', update);
  }, [avatarStyleId, username, email]);

  useEffect(() => {
    const syncCustomAvatar = () => {
      setStoredCustomAvatar(loadUserAvatar(username || email));
    };
    syncCustomAvatar();
    window.addEventListener(AVATAR_UPDATED_EVENT, syncCustomAvatar);
    return () => window.removeEventListener(AVATAR_UPDATED_EVENT, syncCustomAvatar);
  }, [username, email]);

  // System AI / TALOS special bot avatar
  if (username === 'TALOS' || username === 'CAPRI NEXUS' || username === 'NEXUS CAPRI') {
    return (
      <div className={`${size} rounded-full bg-slate-900 border-2 border-indigo-500 flex items-center justify-center relative overflow-visible shrink-0 shadow-md`}>
        <img src="https://img.icons8.com/fluency/96/artificial-intelligence.png" alt="CAPRI NEXUS" className="w-2/3 h-2/3 object-contain" />
      </div>
    );
  }

  const effectiveCustomAvatar = avatarConfig !== undefined ? avatarConfig : storedCustomAvatar;
  if (effectiveCustomAvatar) {
    return (
      <div className={`${size} rounded-full overflow-hidden flex items-center justify-center bg-[#E2E8F0] ring-2 ring-amber-400/70 shrink-0`}>
        <AvatarRenderer
          config={effectiveCustomAvatar}
          name={username || email}
          sizeClass="w-full h-full"
          hideExtraBadge={hideExtraBadge}
        />
      </div>
    );
  }

  const selectedStyle = COFFEE_AVATAR_STYLES.find(s => s.id === currentStyleId) || COFFEE_AVATAR_STYLES[0];

  return (
    <div
      className={`${size} rounded-full border-2 ${selectedStyle.ringBorder} ring-2 ${selectedStyle.ringGlow} flex items-center justify-center relative shrink-0 transition-transform select-none shadow-md overflow-hidden bg-slate-950`}
      title={`${selectedStyle.name} (${selectedStyle.tag})`}
    >
      <div
        className="w-full h-full bg-cover bg-no-repeat transition-transform"
        style={{
          backgroundImage: `url('${selectedStyle.photoUrl}')`,
          backgroundPosition: selectedStyle.bgPosition,
          backgroundSize: selectedStyle.bgSize,
          filter: selectedStyle.imgFilter || 'none'
        }}
      />
      {/* Sombra interna para efeito tridimensional de medalhão de grão de café */}
      <div className="absolute inset-0 rounded-full shadow-[inset_0_0_8px_rgba(0,0,0,0.6)] pointer-events-none" />
    </div>
  );
};

export default RoleAvatar;
