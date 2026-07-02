import { useEffect, useState } from 'react';
import { db } from '../firebase';
import { collection, query, where, onSnapshot, orderBy, limit } from 'firebase/firestore';

export interface FirestoreUser {
  id: string;
  name: string;
  age: number;
  gender: string;
  lookingFor: string;
  about: string;
  seed: string;
  online: boolean;
  interests?: string[];
  distance?: number;
  maxDistance?: number;
}

export function useUsers(currentUserId: string | undefined) {
  const [users, setUsers] = useState<FirestoreUser[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentUserId) return;

    const usersRef = collection(db, 'users');
    const q = query(
      usersRef,
      where('online', '==', true),
      limit(50)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedUsers: FirestoreUser[] = [];
      snapshot.forEach((doc) => {
        if (doc.id !== currentUserId) {
          fetchedUsers.push({ id: doc.id, ...doc.data() } as FirestoreUser);
        }
      });
      setUsers(fetchedUsers);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching users:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [currentUserId]);

  return { users, loading };
}
