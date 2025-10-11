import { Component, OnInit, ViewChild, ElementRef } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Auth } from '@angular/fire/auth';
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
  serverTimestamp
} from '@angular/fire/firestore';
import { IonContent } from '@ionic/angular';

interface Message {
  id?: string;
  senderId: string;
  receiverId: string;
  text: string;
  timestamp: any;
  read: boolean;
}

interface UserData {
  uid: string;
  name: string;
  lastName: string;
  photoURL?: string;
}

@Component({
  selector: 'app-chat',
  templateUrl: './chat.page.html',
  styleUrls: ['./chat.page.scss'],
  standalone: false
})
export class ChatPage implements OnInit {
  @ViewChild(IonContent, { static: false }) content!: IonContent;

  currentUserId: string = '';
  otherUserId: string = '';
  otherUser: UserData | null = null;
  
  messages: Message[] = [];
  newMessage: string = '';
  
  private unsubscribe: any;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private auth: Auth,
    private firestore: Firestore
  ) {}

  async ngOnInit() {
    const user = this.auth.currentUser;
    if (!user) {
      this.router.navigateByUrl('/login');
      return;
    }

    this.currentUserId = user.uid;
    this.otherUserId = this.route.snapshot.paramMap.get('userId') || '';

    if (!this.otherUserId) {
      this.router.navigateByUrl('/matches');
      return;
    }

    await this.loadOtherUserData();
    this.subscribeToMessages();
  }

  ngOnDestroy() {
    if (this.unsubscribe) {
      this.unsubscribe();
    }
  }

  async loadOtherUserData() {
    try {
      const userRef = doc(this.firestore, 'users', this.otherUserId);
      const snap = await getDoc(userRef);

      if (snap.exists()) {
        const data = snap.data();
        this.otherUser = {
          uid: this.otherUserId,
          name: data['name'] || '',
          lastName: data['lastName'] || '',
          photoURL: data['photoURL'] || data['photos']?.[0] || ''
        };
      }
    } catch (error) {
      console.error('Error loading other user:', error);
    }
  }

  subscribeToMessages() {
    const chatId = [this.currentUserId, this.otherUserId].sort().join('_');
    const messagesRef = collection(this.firestore, 'matches', chatId, 'messages');
    const q = query(messagesRef, orderBy('timestamp', 'asc'));

    this.unsubscribe = onSnapshot(q, (snapshot) => {
      this.messages = [];
      snapshot.forEach((doc) => {
        const data = doc.data();
        this.messages.push({
          id: doc.id,
          senderId: data['senderId'],
          receiverId: data['receiverId'],
          text: data['text'],
          timestamp: data['timestamp'],
          read: data['read'] || false
        });
      });

      // Scroll al final después de cargar mensajes
      setTimeout(() => this.scrollToBottom(), 100);

      // Marcar mensajes como leídos
      this.markMessagesAsRead();
    });
  }

  async sendMessage() {
    if (!this.newMessage.trim()) return;

    try {
      const chatId = [this.currentUserId, this.otherUserId].sort().join('_');
      const messagesRef = collection(this.firestore, 'matches', chatId, 'messages');

      // Agregar mensaje
      await addDoc(messagesRef, {
        senderId: this.currentUserId,
        receiverId: this.otherUserId,
        text: this.newMessage.trim(),
        timestamp: serverTimestamp(),
        read: false
      });

      // Actualizar último mensaje en el match
      const matchRef = doc(this.firestore, 'matches', chatId);
      await updateDoc(matchRef, {
        lastMessage: this.newMessage.trim(),
        lastMessageTime: new Date().toISOString(),
        lastMessageSender: this.currentUserId
      });

      this.newMessage = '';
      this.scrollToBottom();
    } catch (error) {
      console.error('Error sending message:', error);
    }
  }

  async markMessagesAsRead() {
    try {
      const chatId = [this.currentUserId, this.otherUserId].sort().join('_');
      const unreadMessages = this.messages.filter(
        m => m.receiverId === this.currentUserId && !m.read
      );

      for (const msg of unreadMessages) {
        if (msg.id) {
          const msgRef = doc(this.firestore, 'matches', chatId, 'messages', msg.id);
          await updateDoc(msgRef, { read: true });
        }
      }
    } catch (error) {
      console.error('Error marking messages as read:', error);
    }
  }

  scrollToBottom() {
    if (this.content) {
      this.content.scrollToBottom(300);
    }
  }

  formatTime(timestamp: any): string {
    if (!timestamp) return '';

    let date: Date;
    if (timestamp.toDate) {
      date = timestamp.toDate();
    } else if (timestamp.seconds) {
      date = new Date(timestamp.seconds * 1000);
    } else {
      date = new Date(timestamp);
    }

    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return 'Now';
    if (diffMins < 60) return `${diffMins}m ago`;
    
    const diffHours = Math.floor(diffMs / 3600000);
    if (diffHours < 24) return `${diffHours}h ago`;
    
    return date.toLocaleDateString();
  }

  goBack() {
    this.router.navigate(['/matches']);
  }
}