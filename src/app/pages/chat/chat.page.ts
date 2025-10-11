import { Component, OnInit, OnDestroy, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Auth } from '@angular/fire/auth';
import { Firestore, doc, getDoc } from '@angular/fire/firestore';
import { IonContent } from '@ionic/angular';
import { ChatService, Message } from 'src/app/services/chat';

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
export class ChatPage implements OnInit, OnDestroy {
  @ViewChild(IonContent, { static: false }) content!: IonContent;

  currentUserId: string = '';
  otherUserId: string = '';
  otherUser: UserData | null = null;
  chatId: string = '';
  
  messages: Message[] = [];
  newMessage: string = '';
  
  private messageUnsubscribe: any;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private auth: Auth,
    private firestore: Firestore,
    private chatService: ChatService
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
    await this.initializeChat();
  }

  ngOnDestroy() {
    if (this.messageUnsubscribe) {
      this.messageUnsubscribe();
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

  async initializeChat() {
    try {
      // Obtener o crear el chat
      this.chatId = await this.chatService.getOrCreateChat(
        this.currentUserId,
        this.otherUserId
      );

      
      this.messageUnsubscribe = this.chatService.subscribeToMessages(
        this.chatId,
        (messages) => {
          this.messages = messages;
          
          
          setTimeout(() => this.scrollToBottom(), 100);

          
          this.markMessagesAsRead();
        }
      );
    } catch (error) {
      console.error('Error initializing chat:', error);
    }
  }

  async sendMessage() {
    if (!this.newMessage.trim()) return;

    try {
      await this.chatService.sendMessage(
        this.chatId,
        this.currentUserId,
        this.otherUserId,
        this.newMessage
      );

      this.newMessage = '';
      this.scrollToBottom();
    } catch (error) {
      console.error('Error sending message:', error);
    }
  }

  async markMessagesAsRead() {
    await this.chatService.markMessagesAsRead(
      this.chatId,
      this.currentUserId,
      this.messages
    );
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