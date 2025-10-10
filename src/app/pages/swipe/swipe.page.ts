import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { Auth } from '@angular/fire/auth';
import { Firestore, collection, query, where, getDocs, doc, setDoc, getDoc, updateDoc, arrayUnion } from '@angular/fire/firestore';
import { AlertController } from '@ionic/angular';

interface User {
  uid: string;
  name: string;
  lastName: string;
  email: string;
  birthdate: string;
  country?: string;
  gender?: string;
  passions?: string[];
  photoURL?: string;
  photos?: string[];
}

@Component({
  selector: 'app-swipe',
  templateUrl: './swipe.page.html',
  styleUrls: ['./swipe.page.scss'],
  standalone: false
})
export class SwipePage implements OnInit {
  users: User[] = [];
  currentUserId: string = '';
  currentUserGender: string = '';
  
  // Propiedades para el swipe con touch
  startX: number = 0;
  startY: number = 0;
  currentX: number = 0;
  currentY: number = 0;
  isDragging: boolean = false;
  cardTransform: string = '';
  swipeDirection: string = '';

  constructor(
    private auth: Auth,
    private firestore: Firestore,
    private router: Router,
    private alertCtrl: AlertController
  ) {}

  async ngOnInit() {
    const user = this.auth.currentUser;
    if (!user) {
      this.router.navigateByUrl('/login');
      return;
    }

    this.currentUserId = user.uid;
    await this.loadCurrentUserGender();
    await this.loadUsers();
  }

  async loadCurrentUserGender() {
    try {
      const userRef = doc(this.firestore, 'users', this.currentUserId);
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        const data = snap.data();
        this.currentUserGender = data['gender'] || '';
      }
    } catch (error) {
      console.error('Error loading user gender:', error);
    }
  }

  async loadUsers() {
    try {
      const currentUserRef = doc(this.firestore, 'users', this.currentUserId);
      const currentUserSnap = await getDoc(currentUserRef);
      
      const likedUsers = currentUserSnap.exists() ? (currentUserSnap.data()['liked'] || []) : [];
      const dislikedUsers = currentUserSnap.exists() ? (currentUserSnap.data()['disliked'] || []) : [];
      const seenUsers = [...likedUsers, ...dislikedUsers, this.currentUserId];

      const usersRef = collection(this.firestore, 'users');
      const q = query(usersRef);
      const snapshot = await getDocs(q);

      this.users = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as User;
        const userId = docSnap.id;
        
        if (!seenUsers.includes(userId)) {
          this.users.push({ ...data, uid: userId });
        }
      });

      console.log('Loaded users:', this.users.length);
    } catch (error) {
      console.error('Error loading users:', error);
    }
  }

  calculateAge(birthdate: string): number {
    if (!birthdate) return 0;
    const today = new Date();
    const birth = new Date(birthdate);
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
      age--;
    }
    return age;
  }

  onTouchStart(event: TouchEvent) {
    this.startX = event.touches[0].clientX;
    this.startY = event.touches[0].clientY;
    this.isDragging = true;
  }

  onTouchMove(event: TouchEvent) {
    if (!this.isDragging) return;

    this.currentX = event.touches[0].clientX - this.startX;
    this.currentY = event.touches[0].clientY - this.startY;

    const rotate = this.currentX / 20;
    this.cardTransform = `translate(${this.currentX}px, ${this.currentY}px) rotate(${rotate}deg)`;

    if (this.currentX > 50) {
      this.swipeDirection = 'right';
    } else if (this.currentX < -50) {
      this.swipeDirection = 'left';
    } else {
      this.swipeDirection = '';
    }
  }

  onTouchEnd() {
    this.isDragging = false;

    if (this.currentX > 100) {
      this.swipeRight();
    } else if (this.currentX < -100) {
      this.swipeLeft();
    } else {
      this.cardTransform = '';
    }

    this.swipeDirection = '';
    this.currentX = 0;
    this.currentY = 0;
  }

  async swipeRight() {
    if (this.users.length === 0) return;

    const user = this.users[0];
    this.animateSwipe('right');

    await this.saveLike(user.uid);
    await this.checkMatch(user);

    this.removeTopCard();
  }

  async swipeLeft() {
    if (this.users.length === 0) return;

    const user = this.users[0];
    this.animateSwipe('left');

    await this.saveDislike(user.uid);

    this.removeTopCard();
  }

  async superLike() {
    if (this.users.length === 0) return;

    const user = this.users[0];
    this.animateSwipe('up');

    await this.saveLike(user.uid);
    await this.checkMatch(user);

    this.removeTopCard();
  }

  animateSwipe(direction: string) {
    let translateX = 0;
    let translateY = 0;
    let rotate = 0;

    if (direction === 'right') {
      translateX = 1000;
      rotate = 30;
    } else if (direction === 'left') {
      translateX = -1000;
      rotate = -30;
    } else if (direction === 'up') {
      translateY = -1000;
    }

    this.cardTransform = `translate(${translateX}px, ${translateY}px) rotate(${rotate}deg)`;
    
    setTimeout(() => {
      this.cardTransform = '';
    }, 300);
  }

  removeTopCard() {
    setTimeout(() => {
      this.users.shift();
    }, 300);
  }

  async saveLike(targetUserId: string) {
    try {
      const userRef = doc(this.firestore, 'users', this.currentUserId);
      await updateDoc(userRef, {
        liked: arrayUnion(targetUserId)
      });
    } catch (error) {
      console.error('Error saving like:', error);
    }
  }

  async saveDislike(targetUserId: string) {
    try {
      const userRef = doc(this.firestore, 'users', this.currentUserId);
      await updateDoc(userRef, {
        disliked: arrayUnion(targetUserId)
      });
    } catch (error) {
      console.error('Error saving dislike:', error);
    }
  }

  async checkMatch(targetUser: User) {
    try {
      const targetUserRef = doc(this.firestore, 'users', targetUser.uid);
      const targetUserSnap = await getDoc(targetUserRef);

      if (targetUserSnap.exists()) {
        const targetUserData = targetUserSnap.data();
        const theirLikes = targetUserData['liked'] || [];

        if (theirLikes.includes(this.currentUserId)) {
          await this.createMatch(targetUser);
          await this.showMatchAlert(targetUser);
        }
      }
    } catch (error) {
      console.error('Error checking match:', error);
    }
  }

  async createMatch(targetUser: User) {
    try {
      const matchId = [this.currentUserId, targetUser.uid].sort().join('_');
      const matchRef = doc(this.firestore, 'matches', matchId);

      await setDoc(matchRef, {
        users: [this.currentUserId, targetUser.uid],
        createdAt: new Date().toISOString(),
        lastMessage: null,
        lastMessageTime: null
      });

      const currentUserRef = doc(this.firestore, 'users', this.currentUserId);
      const targetUserRef = doc(this.firestore, 'users', targetUser.uid);

      await updateDoc(currentUserRef, {
        matches: arrayUnion(targetUser.uid)
      });

      await updateDoc(targetUserRef, {
        matches: arrayUnion(this.currentUserId)
      });
    } catch (error) {
      console.error('Error creating match:', error);
    }
  }

  async showMatchAlert(targetUser: User) {
    const alert = await this.alertCtrl.create({
      header: "It's a Match! 🎉",
      message: `You and ${targetUser.name} liked each other!`,
      buttons: [
        {
          text: 'Send Message',
          handler: () => {
            this.router.navigate(['/chat', targetUser.uid]);
          }
        },
        {
          text: 'Keep Swiping',
          role: 'cancel'
        }
      ]
    });

    await alert.present();
  }

  goToMatches() {
    this.router.navigate(['/matches']);
  }

  goToProfile() {
    this.router.navigate(['/update-profile']);
  }
}