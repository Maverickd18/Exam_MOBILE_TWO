import { Component, OnInit } from '@angular/core';
import { Auth } from '@angular/fire/auth';
import { Firestore, doc, getDoc, setDoc, updateDoc } from '@angular/fire/firestore';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Router } from '@angular/router';
import { CountriesService } from 'src/app/services/countries';

@Component({
  selector: 'app-update-profile',
  templateUrl: './update-profile.page.html',
  styleUrls: ['./update-profile.page.scss'],
  standalone: false
})
export class UpdateProfilePage implements OnInit {
  userId: string = '';
  selectedImage: string | null = null;

  // Campos del formulario
  name: string = '';
  lastName: string = '';
  email: string = '';
  country: string = '';
  gender: string = '';
  showgender: boolean = false;
  birthdate: string = '';
  passions: string[] = [];
  errorMsg: string = '';
  countries: string[] = [];

  constructor(
    private auth: Auth,
    private firestore: Firestore,
    private router: Router,
    private countriesService: CountriesService
  ) {}

  async ngOnInit() {
    const user = this.auth.currentUser;
    if (!user) {
      this.router.navigateByUrl('/login');
      return;
    }

    this.userId = user.uid;
    this.email = user.email || '';

    this.loadCountries();
    await this.loadUserData();
  }

  async loadUserData() {
    try {
      const userRef = doc(this.firestore, 'usuarios', this.userId);
      const snap = await getDoc(userRef);

      if (snap.exists()) {
        const data: any = snap.data();
        this.name = data.name || '';
        this.lastName = data.lastName || '';
        this.country = data.country || '';
        this.gender = data.gender || '';
        this.showgender = data.showgender || false;
        this.birthdate = data.birthdate || '';
        this.passions = data.passions || [];
        this.selectedImage = data.photoURL || null;
      } else {
        // Si no existe, crear documento inicial
        await setDoc(userRef, {
          email: this.email,
          name: '',
          lastName: '',
          country: '',
          gender: '',
          showgender: false,
          birthdate: '',
          passions: [],
          photoURL: ''
        });
      }
    } catch (error: any) {
      console.error('❌ Error loading user data:', error);
      this.errorMsg = error.message;
    }
  }

  // Cargar países desde la API
  loadCountries() {
    this.countriesService.getCountries().subscribe({
      next: (res) => {
        this.countries = res.data.map((c: any) => c.name);
      },
      error: (err) => console.error('❌ Error loading countries:', err)
    });
  }

  // Elegir imagen
  async pickImage() {
    try {
      const image = await Camera.getPhoto({
        quality: 90,
        allowEditing: false,
        resultType: CameraResultType.Uri,
        source: CameraSource.Photos
      });

      if (image && image.webPath) {
        this.selectedImage = image.webPath;
      }
    } catch (error) {
      console.warn('⚠️ User cancelled photo selection');
    }
  }

  togglePassion(passion: string) {
    if (this.passions.includes(passion)) {
      this.passions = this.passions.filter(p => p !== passion);
    } else {
      this.passions.push(passion);
    }
  }

  async updateProfile() {
    try {
      const userRef = doc(this.firestore, 'usuarios', this.userId);
      await updateDoc(userRef, {
        name: this.name,
        lastName: this.lastName,
        country: this.country,
        gender: this.gender,
        showgender: this.showgender,
        birthdate: this.birthdate,
        passions: this.passions,
        photoURL: this.selectedImage || ''
      });

      alert('✅ Perfil actualizado correctamente');
      this.router.navigateByUrl('/home');
    } catch (error: any) {
      console.error(error);
      this.errorMsg = 'Error to update profile: ' + error.message;
    }
  }

  goToHome() {
    this.router.navigate(['/home']);
  }
}
