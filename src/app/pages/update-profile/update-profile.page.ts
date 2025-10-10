import { Component, OnInit } from '@angular/core';
import { Auth } from '@angular/fire/auth';
import { Firestore, doc, getDoc, setDoc, updateDoc } from '@angular/fire/firestore';
import { Storage, ref, uploadBytes, getDownloadURL } from '@angular/fire/storage';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Router } from '@angular/router';
import { CountriesService } from 'src/app/services/countries';
import { AlertController, LoadingController } from '@ionic/angular';
import { AuthService } from 'src/app/services/auth';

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
    private storage: Storage,
    private router: Router,
    private countriesService: CountriesService,
    private alertCtrl: AlertController,
    private loadingCtrl: LoadingController
  ) {
    // Configurar fechas (18-80 años)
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
      const userRef = doc(this.firestore, 'users', this.userId);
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
        this.selectedImage = data.photoURL || (data.photos && data.photos[0]) || null;
        this.originalImage = this.selectedImage;
        
        console.log('✅ User data loaded:', data);
      } else {
        // Si no existe el documento, crear uno básico
        console.log('⚠️ User document does not exist, creating...');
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
      console.error('❌ Error loading user data:', error);
      this.showAlert('Error', 'Could not load profile data');
    } finally {
      this.loading = false;
    }
  }

  loadCountries() {
    return new Promise((resolve, reject) => {
      this.countriesService.getCountries().subscribe({
        next: (res) => {
          this.countries = res.data.map((c: any) => c.name);
          console.log('✅ Countries loaded:', this.countries.length);
          resolve(true);
        },
        error: (err) => {
          console.error('❌ Error loading countries:', err);
          this.countries = ['United States', 'Mexico', 'Canada', 'Colombia', 'Spain'];
          resolve(true);
        }
      });
    });
  }

  async pickImage() {
    try {
      const image = await Camera.getPhoto({
        quality: 90,
        allowEditing: true,
        resultType: CameraResultType.DataUrl,
        source: CameraSource.Prompt,
        promptLabelHeader: 'Select Photo',
        promptLabelPhoto: 'From Gallery',
        promptLabelPicture: 'Take Photo'
      });

      if (image && image.dataUrl) {
        this.selectedImage = image.dataUrl;
        console.log('✅ Image selected');
      }
    } catch (error) {
      console.log('⚠️ User cancelled photo selection');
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

  isFormValid(): boolean {
    return !!(
      this.name.trim() &&
      this.lastName.trim() &&
      this.country &&
      this.gender &&
      this.birthdate &&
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

      // Si la imagen cambió y es base64, subirla
      if (this.selectedImage && 
          this.selectedImage !== this.originalImage && 
          this.selectedImage.startsWith('data:')) {
        photoURL = await this.uploadImage(this.selectedImage);
      }

      const userRef = doc(this.firestore, 'users', this.userId);
      const updateData = {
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
      console.error('❌ Error updating profile:', error);
      this.showAlert('Error', 'Could not update profile: ' + error.message);
    }
  }

  async uploadImage(base64Image: string): Promise<string> {
    try {
      console.log('⬆️ Uploading image...');
      const blob = this.dataURLtoBlob(base64Image);
      const filename = `profiles/${this.userId}_${Date.now()}.jpg`;
      const storageRef = ref(this.storage, filename);
      
      await uploadBytes(storageRef, blob);
      const downloadURL = await getDownloadURL(storageRef);
      
      console.log('✅ Image uploaded:', downloadURL);
      return downloadURL;
    } catch (error) {
      console.error('❌ Error uploading image:', error);
      return base64Image;
    }
  }

  dataURLtoBlob(dataURL: string): Blob {
    const arr = dataURL.split(',');
    const mime = arr[0].match(/:(.*?);/)![1];
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n);
    }
    return new Blob([u8arr], { type: mime });
  }

  cancelEdit() {
    this.router.navigateByUrl('/swipe');
  }

  async logout() {
    const alert = await this.alertCtrl.create({
      header: 'Logout',
      message: 'Are you sure you want to logout?',
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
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
}