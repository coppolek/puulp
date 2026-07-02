import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useChats, useMessages } from '../hooks/useChats';
import { Send, ChevronLeft } from 'lucide-react';

export function Messages({ currentUserId, initialThreadId, onBack }: { currentUserId?: string, initialThreadId?: string | null, onBack?: () => void }) {
  const { threads, loading } = useChats(currentUserId);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(initialThreadId || null);

  if (activeThreadId) {
    const thread = threads.find(t => t.id === activeThreadId);
    return (
      <ChatThreadView 
        threadId={activeThreadId} 
        currentUserId={currentUserId} 
        otherUser={thread?.otherUser}
        onBack={() => {
          setActiveThreadId(null);
          if (onBack) onBack();
        }} 
      />
    );
  }

  if (loading) {
    return (
      <div className="flex-1 flex justify-center items-center bg-zinc-950 min-h-full">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-amber-500"></div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-zinc-950">
      <div className="p-4 border-b border-zinc-900 bg-zinc-950/80 backdrop-blur-md sticky top-0 z-10 flex items-center gap-3">
        {onBack && (
          <button onClick={onBack} className="p-2 -ml-2 text-zinc-400 hover:text-zinc-100 transition-colors">
            <ChevronLeft size={24} />
          </button>
        )}
        <h2 className="text-xl font-bold text-zinc-100 tracking-tight">Messages</h2>
      </div>
      <div className="flex-1 overflow-y-auto">
        {threads.length === 0 ? (
          <div className="p-8 text-center text-zinc-500">
            <p>No messages yet.</p>
            <p className="text-sm mt-2">Start matching to chat!</p>
          </div>
        ) : (
          threads.map((chat, index) => (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
              key={chat.id}
              onClick={() => setActiveThreadId(chat.id)}
              className="flex items-center gap-4 p-4 border-b border-zinc-900 cursor-pointer hover:bg-zinc-900 transition-colors"
            >
              <div className="relative shrink-0">
                {chat.otherUser ? (
                  <img
                    src={`https://api.dicebear.com/9.x/shapes/svg?seed=${chat.otherUser.seed}&backgroundColor=18181b`}
                    alt={chat.otherUser.name}
                    className="w-14 h-14 rounded-full object-cover border border-zinc-800 bg-zinc-900"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full border border-zinc-800 bg-zinc-900" />
                )}
                {chat.otherUser?.online && (
                  <div className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-green-500 border-2 border-zinc-950 rounded-full" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-1">
                  <h3 className="text-base font-semibold text-zinc-100 truncate">{chat.otherUser?.name || 'Unknown'}</h3>
                </div>
                <p className={`text-sm truncate text-zinc-400`}>
                  {chat.lastMessage || 'No messages yet'}
                </p>
              </div>
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
}

function ChatThreadView({ threadId, currentUserId, otherUser, onBack }: { threadId: string, currentUserId?: string, otherUser?: any, onBack: () => void }) {
  const { messages, loading, sendMessage } = useMessages(threadId);
  const [text, setText] = useState('');

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId || !text.trim()) return;
    sendMessage(text, currentUserId);
    setText('');
  };

  return (
    <div className="flex flex-col h-full bg-zinc-950 absolute inset-0 z-40">
      <div className="p-4 border-b border-zinc-900 bg-zinc-950/80 backdrop-blur-md flex items-center gap-4 shrink-0">
        <button onClick={onBack} className="text-zinc-400 hover:text-zinc-100 transition-colors">
          <ChevronLeft size={24} />
        </button>
        <div className="flex items-center gap-3">
          {otherUser ? (
            <img
              src={`https://api.dicebear.com/9.x/shapes/svg?seed=${otherUser.seed}&backgroundColor=18181b`}
              alt={otherUser.name}
              className="w-10 h-10 rounded-full object-cover border border-zinc-800 bg-zinc-900"
            />
          ) : (
            <div className="w-10 h-10 rounded-full border border-zinc-800 bg-zinc-900" />
          )}
          <div>
            <h2 className="text-base font-bold text-zinc-100 tracking-tight leading-tight">{otherUser?.name || 'Unknown'}</h2>
            <p className="text-[10px] text-zinc-500 font-medium">{otherUser?.online ? 'Online' : 'Offline'}</p>
          </div>
        </div>
      </div>
      
      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
        {loading ? (
           <div className="flex justify-center my-4">
             <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-amber-500"></div>
           </div>
        ) : (
          messages.map(msg => {
            const isMe = msg.senderId === currentUserId;
            return (
              <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[75%] rounded-2xl px-4 py-2 text-sm ${
                  isMe 
                    ? 'bg-amber-500 text-black rounded-tr-sm' 
                    : 'bg-zinc-800 text-zinc-100 rounded-tl-sm'
                }`}>
                  {msg.text}
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="p-4 bg-zinc-950 border-t border-zinc-900 shrink-0 mb-safe">
        <form onSubmit={handleSend} className="flex gap-2">
          <input 
            type="text" 
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder="Type a message..."
            className="flex-1 bg-zinc-900 border border-zinc-800 rounded-full px-4 py-3 text-sm text-zinc-100 focus:outline-none focus:border-amber-500 transition-colors"
          />
          <button 
            type="submit"
            disabled={!text.trim()}
            className="w-12 h-12 rounded-full bg-amber-500 text-black flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed hover:bg-amber-400 transition-colors"
          >
            <Send size={18} />
          </button>
        </form>
      </div>
    </div>
  );
}
