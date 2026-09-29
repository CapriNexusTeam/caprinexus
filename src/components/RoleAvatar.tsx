import React, { useState, useEffect } from 'react';
import { UserRole } from '../types';
import { getUserCoffeeAvatar, COFFEE_AVATAR_STYLES } from './coffeeAvatars';

interface RoleAvatarProps {
  role: UserRole;
  email?: string;
  username?: string;
  size?: string;
  avatarStyleId?: string;
}

const RoleAvatar: React.FC<RoleAvatarProps> = ({ email, username, size = "w-9 h-9", avatarStyleId }) => {
  const [currentStyleId, setCurrentStyleId] = useState<string>(() => {
    if (avatarStyleId) return avatarStyleId;
    return getUserCoffeeAvatar(username || email);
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

  // System AI / TALOS special bot avatar
  if (username === 'TALOS' || username === 'CAPRI NEXUS' || username === 'NEXUS CAPRI') {
    return (
      <div className={`${size} rounded-full bg-slate-900 border-2 border-indigo-500 flex items-center justify-center relative overflow-visible shrink-0 shadow-md`}>
        <img src="https://img.icons8.com/fluency/96/artificial-intelligence.png" alt="CAPRI NEXUS" className="w-2/3 h-2/3 object-contain" />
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
