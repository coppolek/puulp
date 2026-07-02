import { useEffect, useState } from 'react';
import { db } from '../firebase';
import { doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { FirestoreUser } from './useUsers';

export function useProfile(userId: string | undefined) {
  const [profile, setProfile] = useState<FirestoreUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) return;

    const userRef = doc(db, 'users', userId);
    const unsubscribe = onSnapshot(userRef, (docSnap) => {
      if (docSnap.exists()) {
        setProfile({ id: docSnap.id, ...docSnap.data() } as FirestoreUser);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, [userId]);

  const updateProfile = async (data: Partial<FirestoreUser>) => {
    if (!userId) return;
    const userRef = doc(db, 'users', userId);
    await updateDoc(userRef, data);
  };

  return { profile, loading, updateProfile };
}
