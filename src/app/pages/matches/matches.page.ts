import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { Auth } from '@angular/fire/auth';
import { Firestore, collection, query, where, getDocs, doc, getDoc } from '@angular/fire/firestore';
import { ChatService } from 'src/app/services/chat';
import { Subscription } from 'rxjs';

interface Match {
  uid: string;
  name: string;
  lastName: string;
  photoURL?: string;
  lastMessage?: string;
  lastMessageTime?: string;
  unreadCount?: number;
}

@Component({
  selector: 'app-matches',
  templateUrl: './matches.page.html',
  styleUrls: ['./matches.page.scss'],
  standalone: false
})
export class MatchesPage implements OnInit, OnDestroy {
  matches: Match[] = [];
  currentUserId: string = '';
  totalUnreadMessages: number = 0;
  
  private unreadSubscription?: Subscription;

  constructor(
    private auth: Auth,
    private firestore: Firestore,
    private router: Router,
    private chatService: ChatService
  ) {}

  async ngOnInit() {
    const user = this.auth.currentUser;
    if (!user) {
      this.router.navigateByUrl('/login');
      return;
    }

    this.currentUserId = user.uid;
    
    // Suscribirse al contador de mensajes no leídos
    this.unreadSubscription = this.chatService.unreadMessages$.subscribe(
      count => this.totalUnreadMessages = count
    );
    
    // Iniciar suscripción a mensajes no leídos
    this.chatService.subscribeToUnreadCount(this.currentUserId);
    
    await this.loadMatches();
  }

  ngOnDestroy() {
    if (this.unreadSubscription) {
      this.unreadSubscription.unsubscribe();
    }
  }

  async loadMatches() {
    try {
      // Obtener los IDs de matches del usuario actual
      const userRef = doc(this.firestore, 'users', this.currentUserId);
      const userSnap = await getDoc(userRef);

      if (!userSnap.exists()) return;

      const userData = userSnap.data();
      const matchIds = userData['matches'] || [];

      if (matchIds.length === 0) {
        this.matches = [];
        return;
      }

      // Cargar información de cada match
      const matchPromises = matchIds.map(async (matchId: string) => {
        const matchUserRef = doc(this.firestore, 'users', matchId);
        const matchUserSnap = await getDoc(matchUserRef);

        if (matchUserSnap.exists()) {
          const matchData = matchUserSnap.data();
          
          // Obtener información del chat
          const chatId = [this.currentUserId, matchId].sort().join('_');
          const chatRef = doc(this.firestore, 'matches', chatId);
          const chatSnap = await getDoc(chatRef);

          let lastMessage = '';
          let lastMessageTime = '';
          let unreadCount = 0;

          if (chatSnap.exists()) {
            const chatData = chatSnap.data();
            lastMessage = chatData['lastMessage'] || '';
            lastMessageTime = chatData['lastMessageTime'] || '';
            
            // Obtener contador de no leídos para este usuario
            const unreadCounts = chatData['unreadCount'] || {};
            unreadCount = unreadCounts[this.currentUserId] || 0;
          }

          return {
            uid: matchId,
            name: matchData['name'] || '',
            lastName: matchData['lastName'] || '',
            photoURL: matchData['photoURL'] || matchData['photos']?.[0] || '',
            lastMessage,
            lastMessageTime,
            unreadCount
          } as Match;
        }
        return null;
      });

      const results = await Promise.all(matchPromises);
      this.matches = results.filter(m => m !== null) as Match[];

      // Ordenar por última actividad
      this.matches.sort((a, b) => {
        if (!a.lastMessageTime) return 1;
        if (!b.lastMessageTime) return -1;
        return new Date(b.lastMessageTime).getTime() - new Date(a.lastMessageTime).getTime();
      });

    } catch (error) {
      console.error('Error loading matches:', error);
    }
  }

  formatTime(timestamp: string): string {
    if (!timestamp) return '';

    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Now';
    if (diffMins < 60) return `${diffMins}m`;
    if (diffHours < 24) return `${diffHours}h`;
    if (diffDays < 7) return `${diffDays}d`;
    
    return date.toLocaleDateString();
  }

  openChat(match: Match) {
    this.router.navigate(['/chat', match.uid]);
  }

  goToSwipe() {
    this.router.navigate(['/swipe']);
  }

  // Refrescar la lista cuando se vuelve a la página
  ionViewWillEnter() {
    this.loadMatches();
  }
}