import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, writeBatch, doc } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import { MOCK_USERS } from './data';

const firebaseConfig = {
  projectId: "gen-lang-client-0078533526",
  appId: "1:956205630002:web:af2dab8c20ff8c8d0e322b",
  apiKey: "AIzaSyBO2QV3bjv7WrjMF5gUw2lhbxSWQBGYsHs",
  authDomain: "gen-lang-client-0078533526.firebaseapp.com",
  storageBucket: "gen-lang-client-0078533526.firebasestorage.app",
  messagingSenderId: "956205630002"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, "ai-studio-prideconnect-3855d643-dfce-4e51-9157-cc02a3329019");
export const auth = getAuth(app);

export const seedDatabase = async () => {
  const usersRef = collection(db, 'users');
  const snap = await getDocs(usersRef);
  const existingIds = new Set(snap.docs.map(doc => doc.id));

  let batch = writeBatch(db);
  let count = 0;

  MOCK_USERS.forEach(user => {
    if (!existingIds.has(user.id)) {
      const docRef = doc(usersRef, user.id);
      batch.set(docRef, {
        name: user.name,
        age: user.age,
        distance: user.distance || Math.floor(Math.random() * 50000), // Add distance if not exists or fallback to random
        gender: user.gender || 'other',
        lookingFor: user.lookingFor || 'both',
        about: user.about,
        seed: user.name,
        online: user.online,
        lastActive: new Date()
      });
      count++;
    }
  });

  if (count > 0) {
    await batch.commit();
    console.log(`Database seeded with ${count} mock users!`);
  }
};

