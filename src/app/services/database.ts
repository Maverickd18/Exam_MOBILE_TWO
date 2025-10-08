import { Injectable } from '@angular/core';
import { Firestore, addDoc, collection } from '@angular/fire/firestore';

@Injectable({
  providedIn: 'root'
})
export class Database {
  constructor(private firestore: Firestore) {}

  public addDocument(data: any, collectionName: string) {
    const collectionRef = collection(this.firestore, collectionName);
    return addDoc(collectionRef, data);
  }
}
