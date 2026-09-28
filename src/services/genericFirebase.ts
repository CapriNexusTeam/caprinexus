import { db } from './firebaseConfig';
import { getSafeDate } from '../utils';

export const subscribeToCollection = <T>(collectionName: string, callback: (data: T[]) => void) => {
  return db.collection(collectionName).onSnapshot(
    (snapshot) => {
      const data = snapshot.docs.map(doc => {
        const docData = doc.data();
        return {
          id: doc.id,
          ...docData,
          createdAt: docData.createdAt ? getSafeDate(docData.createdAt.toDate ? docData.createdAt.toDate() : docData.createdAt).toISOString() : undefined,
          updatedAt: docData.updatedAt ? getSafeDate(docData.updatedAt.toDate ? docData.updatedAt.toDate() : docData.updatedAt).toISOString() : undefined,
        };
      }) as unknown as T[];
      callback(data);
    },
    (error) => {
      console.error(`Error fetching collection ${collectionName}:`, error);
    }
  );
};

export const createDocument = async (collectionName: string, id: string | null, data: any) => {
  const collectionRef = db.collection(collectionName);
  const docRef = id ? collectionRef.doc(id) : collectionRef.doc();
  await docRef.set({
    ...data,
    id: docRef.id,
    createdAt: new Date(),
    updatedAt: new Date(),
  }, { merge: true });
  return docRef.id;
};

export const updateDocument = async (collectionName: string, id: string, data: any) => {
  await db.collection(collectionName).doc(id).set({
    ...data,
    updatedAt: new Date(),
  }, { merge: true });
};

export const deleteDocument = async (collectionName: string, id: string) => {
  await db.collection(collectionName).doc(id).delete();
};
