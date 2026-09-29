import React, { useState, useEffect } from 'react';
import { UserRole } from '../types';
import { Crown, Sparkles, Leaf, Flame } from 'lucide-react';
import { getUserCoffeeAvatar, COFFEE_AVATAR_STYLES, CoffeeBeanVector } from './coffeeAvatars';

interface RoleAvatarProps {
  role: UserRole;
  email?: string;
  username?: string;
  size?: string;
  avatarStyleId?: string;
}

const RoleAvatar: React.FC<RoleAvatarProps> = ({ role, email, username, size = "w-9 h-9", avatarStyleId }) => {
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
  const isAdmin = role === 'admin';
  const showCrown = isAdmin || selectedStyle.badge === 'crown';

  return (
    <div
      className={`${size} rounded-full bg-gradient-to-br ${selectedStyle.bgRadial} border-2 ${selectedStyle.ringBorder} ring-2 ${selectedStyle.ringGlow} flex items-center justify-center relative shrink-0 transition-transform select-none shadow-sm`}
    >
      <div className="w-3/4 h-3/4 flex items-center justify-center">
        <CoffeeBeanVector style={selectedStyle} />
      </div>

      {showCrown && (
        <Crown
          size={14}
          className="absolute -top-3 text-amber-400 fill-amber-400 drop-shadow-md z-10 animate-in fade-in zoom-in-75 duration-200"
        />
      )}

      {selectedStyle.badge === 'leaf' && !showCrown && (
        <Leaf
          size={11}
          className="absolute -bottom-1 -right-1 text-emerald-400 fill-emerald-500/80 drop-shadow-sm z-10"
        />
      )}

      {selectedStyle.badge === 'sparkle' && !showCrown && (
        <Sparkles
          size={11}
          className="absolute -top-1 -right-1 text-amber-300 drop-shadow-sm z-10"
        />
      )}

      {selectedStyle.badge === 'flame' && !showCrown && (
        <Flame
          size={11}
          className="absolute -bottom-1 -right-1 text-orange-400 fill-orange-500/80 drop-shadow-sm z-10"
        />
      )}
    </div>
  );
};

export default RoleAvatar;
