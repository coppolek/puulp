import { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, query, where, onSnapshot, orderBy, doc, getDoc, setDoc, addDoc, serverTimestamp, updateDoc } from 'firebase/firestore';

export interface ChatThread {
  id: string;
  participants: string[];
  lastMessage: string;
  lastMessageTime: any;
  otherUser?: any;
}

export interface Message {
  id: string;
  senderId: string;
  text: string;
  timestamp: any;
}

export function useChats(currentUserId?: string) {
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentUserId) {
      setThreads([]);
      setLoading(false);
      return;
    }

    const q = query(
      collection(db, 'chatThreads'),
      where('participants', 'array-contains', currentUserId)
    );

    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const fetchedThreads = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as ChatThread[];

      // Fetch other user profiles
      const threadsWithUsers = await Promise.all(fetchedThreads.map(async (thread) => {
        const otherUserId = thread.participants.find(id => id !== currentUserId);
        if (otherUserId) {
          const userDoc = await getDoc(doc(db, 'users', otherUserId));
          thread.otherUser = { id: userDoc.id, ...userDoc.data() };
        }
        return thread;
      }));
      
      threadsWithUsers.sort((a, b) => {
        const timeA = a.lastMessageTime?.toMillis() || 0;
        const timeB = b.lastMessageTime?.toMillis() || 0;
        return timeB - timeA;
      });

      setThreads(threadsWithUsers);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [currentUserId]);

  const getOrCreateThread = async (otherUserId: string) => {
    if (!currentUserId) return null;
    
    // Create consistent thread ID based on user IDs
    const threadId = [currentUserId, otherUserId].sort().join('_');
    const threadRef = doc(db, 'chatThreads', threadId);
    
    const threadDoc = await getDoc(threadRef);
    if (!threadDoc.exists()) {
      await setDoc(threadRef, {
        participants: [currentUserId, otherUserId],
        lastMessage: '',
        lastMessageTime: serverTimestamp()
      });
    }
    return threadId;
  };

  return { threads, loading, getOrCreateThread };
}

export function useMessages(threadId?: string) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!threadId) {
      setMessages([]);
      setLoading(false);
      return;
    }

    const q = query(
      collection(db, `chatThreads/${threadId}/messages`),
      orderBy('timestamp', 'asc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedMessages = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Message[];
      setMessages(fetchedMessages);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [threadId]);

  const sendMessage = async (text: string, currentUserId: string) => {
    if (!threadId || !text.trim()) return;
    
    await addDoc(collection(db, `chatThreads/${threadId}/messages`), {
      senderId: currentUserId,
      text: text.trim(),
      timestamp: serverTimestamp()
    });

    await updateDoc(doc(db, 'chatThreads', threadId), {
      lastMessage: text.trim(),
      lastMessageTime: serverTimestamp()
    });
  };

  return { messages, loading, sendMessage };
}
