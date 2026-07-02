import React, { useState } from 'react';
import { FirestoreUser, useUsers } from '../hooks/useUsers';
import { useProfile } from '../hooks/useProfile';
import { motion, AnimatePresence, useMotionValue, useTransform, PanInfo } from 'motion/react';

interface SwipeableUserCardProps {
  user: FirestoreUser;
  index: number;
  onSwipe: (id: string, action: 'like' | 'dismiss') => void;
  onClick: () => void;
}

const SwipeableUserCard: React.FC<SwipeableUserCardProps> = ({ user, index, onSwipe, onClick }) => {
  const x = useMotionValue(0);
  const opacity = useTransform(x, [-100, 0, 100], [0.3, 1, 0.3]);
  const rotate = useTransform(x, [-100, 100], [-15, 15]);
  const likeOpacity = useTransform(x, [10, 50], [0, 1]);
  const nopeOpacity = useTransform(x, [-10, -50], [0, 1]);

  const handleDragEnd = (e: any, info: PanInfo) => {
    if (info.offset.x > 50) {
      onSwipe(user.id, 'like');
    } else if (info.offset.x < -50) {
      onSwipe(user.id, 'dismiss');
    }
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.5, transition: { duration: 0.2 } }}
      style={{ x, opacity, rotate }}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.8}
      onDragEnd={handleDragEnd}
      onClick={onClick}
      className={`relative aspect-[3/4] cursor-grab active:cursor-grabbing group overflow-hidden bg-zinc-900 rounded-lg ${index === 1 ? 'border-2 border-amber-500/40 shadow-lg shadow-amber-500/10' : ''}`}
    >
      <motion.div style={{ opacity: likeOpacity }} className="absolute top-2 left-2 z-30 px-1 py-0.5 bg-green-500 text-black font-black text-[10px] rounded border border-black/20 rotate-[-15deg]">LIKE</motion.div>
      <motion.div style={{ opacity: nopeOpacity }} className="absolute top-2 right-2 z-30 px-1 py-0.5 bg-red-500 text-black font-black text-[10px] rounded border border-black/20 rotate-[15deg]">NOPE</motion.div>

      {index === 1 && (
        <div className="absolute top-2 left-2 px-1.5 py-0.5 bg-amber-500 text-black text-[8px] font-black rounded z-20">NEW</div>
      )}
      <img
        src={`https://api.dicebear.com/9.x/shapes/svg?seed=${user.seed}&backgroundColor=18181b`}
        alt={user.name}
        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 pointer-events-none"
        loading="lazy"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent z-10 pointer-events-none" />
      
      <div className="absolute bottom-2 left-2 right-2 z-20 pointer-events-none">
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-bold leading-tight text-zinc-100 drop-shadow-md truncate">{user.name}</span>
        </div>
        <div className="flex items-center justify-between mt-0.5">
          <span className="text-[8px] text-zinc-400 drop-shadow-md">
            Nearby • {user.online ? 'Online' : 'Offline'}
          </span>
          {user.online && (
            <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-green-500 z-20 shadow-[0_0_8px_rgba(34,197,94,0.8)]" />
          )}
        </div>
      </div>
    </motion.div>
  );
}

export function Discover({ onSelectUser, currentUserId }: { onSelectUser: (user: FirestoreUser) => void, currentUserId?: string }) {
  const { users, loading: usersLoading } = useUsers(currentUserId);
  const { profile, loading: profileLoading } = useProfile(currentUserId);
  const [swipedUsers, setSwipedUsers] = useState<Set<string>>(new Set());

  if (usersLoading || profileLoading) {
    return (
      <div className="bg-black p-4 min-h-full flex justify-center items-center">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-amber-500"></div>
      </div>
    );
  }

  // Filter users based on lookingFor and gender preferences and swiped
  const filteredUsers = users.filter(u => {
    if (swipedUsers.has(u.id)) return false;
    if (!profile) return true; // fallback if no profile

    // Check if the other user's gender matches what current user is looking for
    const matchesMyLookingFor = 
      profile.lookingFor === 'both' || 
      (profile.lookingFor === 'males' && u.gender === 'male') || 
      (profile.lookingFor === 'females' && u.gender === 'female');

    // Check if current user's gender matches what the other user is looking for
    const matchesTheirLookingFor = 
      u.lookingFor === 'both' ||
      (u.lookingFor === 'males' && profile.gender === 'male') ||
      (u.lookingFor === 'females' && profile.gender === 'female') ||
      (!u.lookingFor); // fallback if they don't have it set

    // Check distance
    const distanceMeters = u.distance || 0;
    const distanceKm = distanceMeters / 1000;
    const maxDistanceKm = profile.maxDistance || 50;
    const withinDistance = distanceKm <= maxDistanceKm;

    return matchesMyLookingFor && matchesTheirLookingFor && withinDistance;
  });

  const handleSwipe = (userId: string, action: 'like' | 'dismiss') => {
    setSwipedUsers(prev => {
      const next = new Set(prev);
      next.add(userId);
      return next;
    });
    if (action === 'like') {
      console.log(`Liked user ${userId}`);
    } else {
      console.log(`Dismissed user ${userId}`);
    }
  };

  return (
    <div className="bg-black p-4 min-h-full">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xs font-bold text-zinc-500 uppercase tracking-widest">{filteredUsers.length} Anonymous Online</h2>
        <div className="flex gap-2">
          <span className="px-3 py-1 bg-zinc-900 border border-zinc-800 rounded-full text-[10px] font-bold text-zinc-100">FILTERS</span>
          <span className="px-3 py-1 bg-amber-500/10 border border-amber-500/50 text-amber-500 rounded-full text-[10px] font-bold">ONLINE NOW</span>
        </div>
      </div>
      <motion.div layout className="grid grid-cols-3 gap-2 pb-8">
        <AnimatePresence mode="popLayout">
          {filteredUsers.map((user, index) => (
            <SwipeableUserCard 
              key={user.id} 
              user={user} 
              index={index} 
              onSwipe={handleSwipe} 
              onClick={() => onSelectUser(user)} 
            />
          ))}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
