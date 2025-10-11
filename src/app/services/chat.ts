import { Injectable } from '@angular/core';
import { 
  Firestore, 
  collection, 
  query, 
  where, 
  orderBy, 
  onSnapshot, 
  addDoc, 
  doc, 
  getDoc,
  updateDoc,
  setDoc,
  serverTimestamp,
  Unsubscribe
} from '@angular/fire/firestore';
import { BehaviorSubject, Observable } from 'rxjs';

export interface Message {
  id?: string;
  senderId: string;
  receiverId: string;
  text: string;
  timestamp: any;
  read: boolean;
}

export interface Chat {
  id: string;
  users: string[];
  lastMessage: string;
  lastMessageTime: string;
  lastMessageSender: string;
  unreadCount?: { [userId: string]: number };
  createdAt: string;
}

@Injectable({
  providedIn: 'root'
})
export class ChatService {
  private unreadMessagesSubject = new BehaviorSubject<number>(0);
  public unreadMessages$ = this.unreadMessagesSubject.asObservable();
  
  private chatSubscriptions: Map<string, Unsubscribe> = new Map();

  constructor(private firestore: Firestore) {}

  async getOrCreateChat(userId1: string, userId2: string): Promise<string> {
    const chatId = [userId1, userId2].sort().join('_');
    const chatRef = doc(this.firestore, 'matches', chatId);
    const chatSnap = await getDoc(chatRef);

    if (!chatSnap.exists()) {
      await setDoc(chatRef, {
        users: [userId1, userId2],
        createdAt: new Date().toISOString(),
        lastMessage: '',
        lastMessageTime: '',
        lastMessageSender: '',
        unreadCount: {
          [userId1]: 0,
          [userId2]: 0
        }
      });
    }

    return chatId;
  }

  subscribeToMessages(
    chatId: string, 
    callback: (messages: Message[]) => void
  ): Unsubscribe {
    const messagesRef = collection(this.firestore, 'matches', chatId, 'messages');
    const q = query(messagesRef, orderBy('timestamp', 'asc'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const messages: Message[] = [];
      snapshot.forEach((doc) => {
        const data = doc.data();
        messages.push({
          id: doc.id,
          senderId: data['senderId'],
          receiverId: data['receiverId'],
          text: data['text'],
          timestamp: data['timestamp'],
          read: data['read'] || false
        });
      });
      callback(messages);
    });

    this.chatSubscriptions.set(chatId, unsubscribe);
    return unsubscribe;
  }

  /**
   * Enviar un mensaje
   */
  async sendMessage(
    chatId: string,
    senderId: string,
    receiverId: string,
    text: string
  ): Promise<void> {
    try {
      const messagesRef = collection(this.firestore, 'matches', chatId, 'messages');

      // Agregar mensaje
      await addDoc(messagesRef, {
        senderId,
        receiverId,
        text: text.trim(),
        timestamp: serverTimestamp(),
        read: false
      });

      // Actualizar último mensaje en el chat
      const chatRef = doc(this.firestore, 'matches', chatId);
      const chatSnap = await getDoc(chatRef);
      
      if (chatSnap.exists()) {
        const chatData = chatSnap.data();
        const unreadCount = chatData['unreadCount'] || {};
        
        // Incrementar contador de no leídos para el receptor
        unreadCount[receiverId] = (unreadCount[receiverId] || 0) + 1;

        await updateDoc(chatRef, {
          lastMessage: text.trim(),
          lastMessageTime: new Date().toISOString(),
          lastMessageSender: senderId,
          unreadCount
        });
      }
    } catch (error) {
      console.error('Error sending message:', error);
      throw error;
    }
  }

 
  async markMessagesAsRead(
    chatId: string,
    userId: string,
    messages: Message[]
  ): Promise<void> {
    try {
      const unreadMessages = messages.filter(
        m => m.receiverId === userId && !m.read
      );

      // Marcar cada mensaje como leído
      for (const msg of unreadMessages) {
        if (msg.id) {
          const msgRef = doc(this.firestore, 'matches', chatId, 'messages', msg.id);
          await updateDoc(msgRef, { read: true });
        }
      }

      // Resetear contador de no leídos
      if (unreadMessages.length > 0) {
        const chatRef = doc(this.firestore, 'matches', chatId);
        const chatSnap = await getDoc(chatRef);
        
        if (chatSnap.exists()) {
          const chatData = chatSnap.data();
          const unreadCount = chatData['unreadCount'] || {};
          unreadCount[userId] = 0;

          await updateDoc(chatRef, { unreadCount });
        }
      }
    } catch (error) {
      console.error('Error marking messages as read:', error);
    }
  }

 
  subscribeToUnreadCount(userId: string): void {
    const matchesRef = collection(this.firestore, 'matches');
    const q = query(matchesRef, where('users', 'array-contains', userId));

    onSnapshot(q, (snapshot) => {
      let totalUnread = 0;
      snapshot.forEach((doc) => {
        const data = doc.data();
        const unreadCount = data['unreadCount'] || {};
        totalUnread += unreadCount[userId] || 0;
      });
      this.unreadMessagesSubject.next(totalUnread);
    });
  }

 
  unsubscribeFromChat(chatId: string): void {
    const unsubscribe = this.chatSubscriptions.get(chatId);
    if (unsubscribe) {
      unsubscribe();
      this.chatSubscriptions.delete(chatId);
    }
  }

 
  unsubscribeAll(): void {
    this.chatSubscriptions.forEach(unsubscribe => unsubscribe());
    this.chatSubscriptions.clear();
  }
}