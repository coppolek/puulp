import { useState, useEffect, ReactNode } from 'react';
import { Compass, MessageCircle, Video, User as UserIcon } from 'lucide-react';
import { Discover } from './components/Discover';
import { Messages } from './components/Messages';
import { VideoCall } from './components/VideoCall';
import { Profile } from './components/Profile';
import { Login } from './components/Login';
import { User } from './types';
import { FirestoreUser } from './hooks/useUsers';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from './hooks/useAuth';
import { seedDatabase, db } from './firebase';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';

type Tab = 'discover' | 'messages' | 'videocall' | 'profile';

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('discover');
  const [selectedUser, setSelectedUser] = useState<FirestoreUser | null>(null);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const { user, loading, error } = useAuth();

  useEffect(() => {
    if (user) {
      seedDatabase().catch((err) => console.warn("Seed database info:", err.message));
    }
  }, [user]);

  const handleStartChat = async () => {
    if (!user || !selectedUser) return;
    
    const threadId = [user.uid, selectedUser.id].sort().join('_');
    await setDoc(doc(db, 'chatThreads', threadId), {
      participants: [user.uid, selectedUser.id],
      lastMessage: '',
      lastMessageTime: serverTimestamp()
    }, { merge: true });
    
    setActiveThreadId(threadId);
    setActiveTab('messages');
    setSelectedUser(null);
  };

  const renderTab = () => {
    switch (activeTab) {
      case 'discover':
        return <Discover onSelectUser={setSelectedUser} currentUserId={user?.uid} />;
      case 'messages':
        return <Messages 
          currentUserId={user?.uid} 
          initialThreadId={activeThreadId}
          onBack={activeThreadId ? () => setActiveThreadId(null) : undefined}
        />;
      case 'videocall':
        return <VideoCall currentUserId={user?.uid} />;
      case 'profile':
        return <Profile currentUserId={user?.uid} />;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex justify-center items-center font-sans text-zinc-100">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-amber-500"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-zinc-950 flex justify-center items-center font-sans text-zinc-100 p-6">
        <div className="max-w-md w-full bg-zinc-900 border border-zinc-800 rounded-2xl p-6 text-center shadow-2xl">
          <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center mx-auto mb-4 border border-red-500/20">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-red-500"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
          </div>
          <h2 className="text-xl font-bold text-zinc-100 mb-2">Setup Required</h2>
          <p className="text-zinc-400 text-sm leading-relaxed mb-6">
            {error}
          </p>
          <button 
            onClick={() => window.location.reload()}
            className="w-full py-3 rounded-xl bg-amber-500 text-black font-bold hover:bg-amber-400 transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  return (
    <div className="min-h-screen bg-zinc-950 flex justify-center items-center font-sans text-zinc-100">
      <div className="w-full max-w-md h-[100dvh] sm:h-[850px] sm:rounded-[40px] bg-zinc-950 overflow-hidden relative shadow-2xl flex flex-col sm:border-8 sm:border-zinc-900">
        
        {/* Header */}
        {activeTab !== 'videocall' && (
          <header className="h-16 shrink-0 flex items-center justify-between border-b border-zinc-800/60 bg-zinc-950/80 backdrop-blur-md z-10 px-4 sticky top-0">
            <div className="flex items-center gap-2">
              <h1 className="text-xl tracking-tighter italic font-black text-amber-500 uppercase">
                COVERT
              </h1>
              <span className="text-[10px] font-bold bg-amber-500 text-black px-1.5 py-0.5 rounded tracking-widest uppercase">Secret</span>
            </div>
            <div className="flex gap-4">
              <button className="text-zinc-500 hover:text-zinc-200 transition-colors">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon></svg>
              </button>
            </div>
          </header>
        )}

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto no-scrollbar relative bg-black">
          {renderTab()}
        </main>

        {/* Bottom Navigation */}
        <nav className="h-16 shrink-0 border-t border-zinc-900 bg-zinc-950/95 backdrop-blur-lg flex items-center justify-around px-2 relative z-20">
          <NavItem
            icon={<Compass size={24} />}
            label="Discover"
            isActive={activeTab === 'discover'}
            onClick={() => { setActiveTab('discover'); setSelectedUser(null); setActiveThreadId(null); }}
          />
          <NavItem
            icon={<MessageCircle size={24} />}
            label="Messages"
            isActive={activeTab === 'messages'}
            onClick={() => { setActiveTab('messages'); setActiveThreadId(null); }}
          />
          <NavItem
            icon={<Video size={24} />}
            label="Live"
            isActive={activeTab === 'videocall'}
            onClick={() => { setActiveTab('videocall'); setActiveThreadId(null); }}
          />
          <NavItem
            icon={<UserIcon size={24} />}
            label="Profile"
            isActive={activeTab === 'profile'}
            onClick={() => { setActiveTab('profile'); setActiveThreadId(null); }}
          />
        </nav>

        {/* Selected User Modal/Overlay */}
        <AnimatePresence>
          {selectedUser && activeTab === 'discover' && (
            <motion.div 
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="absolute inset-0 z-50 bg-zinc-950 flex flex-col"
            >
              <div className="relative w-full aspect-square shrink-0 bg-zinc-900">
                <img src={`https://api.dicebear.com/9.x/shapes/svg?seed=${selectedUser.seed}&backgroundColor=18181b`} alt={selectedUser.name} className="w-full h-full object-cover" />
                <button 
                  onClick={() => setSelectedUser(null)}
                  className="absolute top-4 left-4 w-10 h-10 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center text-zinc-100 pointer-events-auto"
                >
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                </button>
                <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/90 to-transparent">
                  <div className="flex items-end justify-between">
                    <div>
                      <h2 className="text-3xl font-bold text-zinc-100 mb-1">{selectedUser.name}</h2>
                      <p className="text-amber-500 font-medium">
                        Nearby
                      </p>
                    </div>
                    {selectedUser.online && (
                      <div className="flex items-center gap-2 bg-green-500/20 text-green-400 px-3 py-1 rounded-full text-xs font-bold border border-green-500/30">
                        <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                        Online
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="p-6 flex-1 bg-zinc-950 overflow-y-auto">
                <h3 className="text-sm font-bold text-zinc-500 uppercase tracking-wider mb-3">About</h3>
                <p className="text-zinc-200 text-lg leading-relaxed mb-6">{selectedUser.about}</p>
                
                {selectedUser.interests && selectedUser.interests.length > 0 && (
                  <>
                    <h3 className="text-sm font-bold text-zinc-500 uppercase tracking-wider mb-3">Interests</h3>
                    <div className="flex flex-wrap gap-2">
                      {selectedUser.interests.map((interest: string) => (
                        <span key={interest} className="px-3 py-1 bg-zinc-900 border border-zinc-800 rounded-full text-xs font-bold text-amber-500">
                          {interest}
                        </span>
                      ))}
                    </div>
                  </>
                )}
              </div>
              <div className="p-4 border-t border-zinc-900 bg-zinc-950 flex gap-4 shrink-0">
                <button 
                  onClick={handleStartChat}
                  className="flex-1 py-4 rounded-full bg-zinc-900 font-bold hover:bg-zinc-800 transition-colors"
                >
                  Chat
                </button>
                <button className="w-14 h-14 shrink-0 rounded-full bg-amber-500 text-black flex items-center justify-center hover:bg-amber-400 transition-colors shadow-lg">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function NavItem({ icon, label, isActive, onClick }: { icon: ReactNode, label: string, isActive: boolean, onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center justify-center w-16 h-full gap-1 transition-colors ${
        isActive ? 'text-amber-500' : 'text-zinc-500 hover:text-zinc-200'
      }`}
    >
      <div className={`${isActive ? 'scale-110' : 'scale-100'} transition-transform duration-200`}>
        {icon}
      </div>
    </button>
  );
}
