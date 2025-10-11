import { Component, OnInit } from '@angular/core';
import { Auth } from '@angular/fire/auth';
import { Firestore, doc, getDoc, setDoc, updateDoc } from '@angular/fire/firestore';
import { Router } from '@angular/router';
import { CountriesService } from 'src/app/services/countries';
import { AlertController, LoadingController } from '@ionic/angular';
import { AuthService } from 'src/app/services/auth';
import { SupabaseService } from 'src/app/services/supabase';

@Component({
  selector: 'app-update-profile',
  templateUrl: './update-profile.page.html',
  styleUrls: ['./update-profile.page.scss'],
  standalone: false
})
export class UpdateProfilePage implements OnInit {
  userId: string = '';
  selectedImage: string | null = null;
  originalImage: string | null = null;
  imageFile: File | null = null;
  imageChanged: boolean = false;
  
  // Campos del formulario
  name: string = '';
  lastName: string = '';
  email: string = '';
  country: string = '';
  gender: string = '';
  showgender: boolean = false;
  birthdate: string = '';
  passions: string[] = [];
  
  // Listas
  countries: string[] = [];
  availablePassions: string[] = [
    'Music', 'Travel', 'Gym', 'Movies', 'Books', 
    'Sports', 'Art', 'Gaming', 'Cooking', 'Photography',
    'Dancing', 'Reading', 'Hiking', 'Yoga', 'Fashion'
  ];
  
  // Estados
  loading: boolean = true;
  errorMsg: string = '';
  
  // Fechas para el datetime
  maxDate: string = '';
  minDate: string = '';

  constructor(
    private auth: Auth,
    private authService: AuthService,
    private firestore: Firestore,
    private router: Router,
    private countriesService: CountriesService,
    private alertCtrl: AlertController,
    private loadingCtrl: LoadingController,
    private supabaseService: SupabaseService
  ) {
    const today = new Date();
    const maxYear = today.getFullYear() - 18;
    const minYear = today.getFullYear() - 80;
    this.maxDate = `${maxYear}-12-31`;
    this.minDate = `${minYear}-01-01`;
  }

  async ngOnInit() {
    const user = this.auth.currentUser;
    if (!user) {
      this.router.navigateByUrl('/login');
      return;
    }

    this.userId = user.uid;
    this.email = user.email || '';

    await this.loadCountries();
    await this.loadUserData();
  }

  async loadUserData() {
    try {
      this.loading = true;
      console.log('🔍 Loading user data for:', this.userId);
      
      const userRef = doc(this.firestore, 'users', this.userId);
      const snap = await getDoc(userRef);

      if (snap.exists()) {
        const data: any = snap.data();
        
        this.name = data.name || '';
        this.lastName = data.lastName || '';
        this.country = data.country || '';
        this.gender = data.gender || '';
        this.showgender = data.showgender === true;
        
        if (data.birthdate) {
          if (data.birthdate.toDate) {
            this.birthdate = data.birthdate.toDate().toISOString();
          } else {
            this.birthdate = new Date(data.birthdate).toISOString();
          }
        } else {
          this.birthdate = '';
        }
        
        this.passions = Array.isArray(data.passions) ? data.passions : [];
        this.selectedImage = data.photoURL || (data.photos && data.photos.length > 0 ? data.photos[0] : null);
        this.originalImage = this.selectedImage;
      } else {
        await setDoc(userRef, {
          uid: this.userId,
          email: this.email,
          name: '',
          lastName: '',
          country: '',
          gender: '',
          showgender: false,
          birthdate: '',
          passions: [],
          photoURL: '',
          photos: [],
          liked: [],
          disliked: [],
          matches: [],
          createdAt: new Date().toISOString()
        });
      }
    } catch (error: any) {
      console.error('❌ ERROR loading user data:', error);
      this.showAlert('Error', 'Could not load profile data: ' + error.message);
    } finally {
      this.loading = false;
    }
  }

  loadCountries() {
    return new Promise((resolve) => {
      this.countriesService.getCountries().subscribe({
        next: (res) => {
          this.countries = res.data.map((c: any) => c.name);
          resolve(true);
        },
        error: () => {
          this.countries = ['United States', 'Mexico', 'Canada', 'Colombia', 'Spain'];
          resolve(true);
        }
      });
    });
  }

  async pickImage() {
    try {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';

      input.onchange = async (e: any) => {
        const file = e.target.files[0];
        if (file) {
          // Validar tamaño
          if (file.size > 5 * 1024 * 1024) {
            this.showAlert('Error', 'Image size must be less than 5MB');
            return;
          }

          this.imageFile = file;
          this.imageChanged = true;

          const reader = new FileReader();
          reader.onload = (event: any) => {
            this.selectedImage = event.target.result;
          };
          reader.readAsDataURL(file);
        }
      };

      input.click();
    } catch (error) {
      console.error('❌ Error picking image:', error);
      this.showAlert('Error', 'Could not select image');
    }
  }

  selectGender(value: string) {
    this.gender = value;
  }

  togglePassion(passion: string) {
    if (this.passions.includes(passion)) {
      this.passions = this.passions.filter(p => p !== passion);
    } else {
      this.passions.push(passion);
    }
  }

  onDateChange(event: any) {
    this.birthdate = event.detail.value;
  }

  isFormValid(): boolean {
    return (
      !!this.name.trim() &&
      !!this.lastName.trim() &&
      !!this.country &&
      !!this.gender &&
      !!this.birthdate &&
      this.passions.length >= 3
    );
  }

  async updateProfile() {
    if (!this.isFormValid()) {
      this.showAlert('Incomplete Form', 'Please fill all required fields and select at least 3 passions.');
      return;
    }

    const loading = await this.loadingCtrl.create({
      message: 'Updating profile...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      let photoURL = this.selectedImage;

      // Si la imagen cambió, subirla a Supabase
      if (this.imageChanged && this.selectedImage) {
        console.log('📸 Uploading new image to Supabase...');
        
        // Eliminar imagen anterior si existe
        if (this.originalImage && this.originalImage.includes('supabase')) {
          try {
            await this.supabaseService.deleteImage(this.originalImage);
          } catch (err) {
            console.log('⚠️ Could not delete old image:', err);
          }
        }

        // Subir nueva imagen
        if (this.imageFile) {
          photoURL = await this.supabaseService.uploadImageFromFile(
            this.imageFile,
            this.userId,
            0
          );
        } else if (this.selectedImage.startsWith('data:')) {
          photoURL = await this.supabaseService.uploadImageFromBase64(
            this.selectedImage,
            this.userId,
            0
          );
        }

        console.log('✅ New image uploaded:', photoURL);
      }

      // Actualizar datos en Firestore
      const userRef = doc(this.firestore, 'users', this.userId);
      const updateData: any = {
        name: this.name.trim(),
        lastName: this.lastName.trim(),
        country: this.country,
        gender: this.gender,
        showgender: this.showgender,
        birthdate: this.birthdate,
        passions: this.passions,
        photoURL: photoURL || '',
        photos: photoURL ? [photoURL] : [],
        updatedAt: new Date().toISOString()
      };

      await updateDoc(userRef, updateData);
      
      await loading.dismiss();
      await this.showAlert('Success!', 'Your profile has been updated successfully.');
      this.router.navigateByUrl('/swipe');
      
    } catch (error: any) {
      await loading.dismiss();
      console.error('❌ ERROR updating profile:', error);
      this.showAlert('Error', 'Could not update profile: ' + error.message);
    }
  }

  cancelEdit() {
    this.router.navigateByUrl('/swipe');
  }

  async logout() {
    const alert = await this.alertCtrl.create({
      header: 'Logout',
      message: 'Are you sure you want to logout?',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Logout',
          handler: async () => {
            await this.authService.logout();
            this.router.navigateByUrl('/login');
          }
        }
      ]
    });
    await alert.present();
  }

  private async showAlert(header: string, message: string) {
    const alert = await this.alertCtrl.create({
      header,
      message,
      buttons: ['OK']
    });
    await alert.present();
  }

  formatDate(date: string): string {
    const d = new Date(date);
    const day = d.getDate().toString().padStart(2, '0');
    const month = (d.getMonth() + 1).toString().padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  }

  calculateAge(date: string): number {
    const birthDate = new Date(date);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();

    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }

    return age;
  }
}