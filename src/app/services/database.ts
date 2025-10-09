import { Injectable } from '@angular/core';
import { Firestore, doc, getDoc, addDoc, collection } from '@angular/fire/firestore';

@Injectable({
  providedIn: 'root'
})
export class Database {
  constructor(private firestore: Firestore) {}

  public addDocument(data: any, collectionName: string) {
    const collectionRef = collection(this.firestore, collectionName);
    return addDoc(collectionRef, data);
  }

  public async getUserData(uid: string) {
    const docRef = doc(this.firestore, 'users', uid);
    const snapshot = await getDoc(docRef);
    return snapshot.exists() ? snapshot.data() : null;
  }
}
