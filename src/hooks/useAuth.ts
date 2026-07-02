import { useEffect, useState } from 'react';
import { auth, db } from '../firebase';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';

export function useAuth() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        setError(null);
        // Ensure user document exists
        try {
          const userRef = doc(db, 'users', currentUser.uid);
          const userSnap = await getDoc(userRef);
          
          if (!userSnap.exists()) {
            const randomSeed = Math.random().toString(36).substring(7);
            const randomAge = Math.floor(Math.random() * (35 - 18 + 1)) + 18;
            
            let defaultName = `User_${randomSeed.substring(0, 4)}`;
            if (currentUser.email && currentUser.email.endsWith('@puulp.local')) {
              defaultName = currentUser.email.split('@')[0];
            }

            await setDoc(userRef, {
              name: currentUser.displayName || defaultName,
              age: randomAge,
              gender: 'other',
              lookingFor: 'both',
              about: "Looking for fun.",
              seed: randomSeed,
              online: true,
              lastActive: serverTimestamp()
            });
          } else {
            await updateDoc(userRef, {
              online: true,
              lastActive: serverTimestamp()
            });
          }
        } catch (err: any) {
          console.error("Firestore error:", err);
          setError(err.message || "Failed to initialize user profile.");
        }
        setLoading(false);
      } else {
        setUser(null);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  return { user, loading, error };
}
