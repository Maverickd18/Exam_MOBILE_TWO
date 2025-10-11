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
  imageFile: File | null = null;
  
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
      console.log('🔍 Loading user data for:', this.userId);
      
      const userRef = doc(this.firestore, 'users', this.userId);
      console.log('📄 Firestore reference created');
      
      const snap = await getDoc(userRef);
      console.log('📥 Document snapshot received, exists:', snap.exists());

      if (snap.exists()) {
        const data: any = snap.data();
        console.log('📦 Raw data from Firestore:', data);
        
        // Asignar valores con validación
        this.name = data.name || '';
        this.lastName = data.lastName || '';
        this.country = data.country || '';
        this.gender = data.gender || '';
        this.showgender = data.showgender === true;
        
        // FIX: Manejar correctamente la fecha de nacimiento
        if (data.birthdate) {
          // Si es un timestamp de Firestore
          if (data.birthdate.toDate) {
            this.birthdate = data.birthdate.toDate().toISOString();
          } else {
            // Si es string ISO o formato fecha
            this.birthdate = new Date(data.birthdate).toISOString();
          }
        } else {
          this.birthdate = '';
        }
        
        this.passions = Array.isArray(data.passions) ? data.passions : [];
        
        // FIX: Cargar la foto correctamente
        this.selectedImage = data.photoURL || (data.photos && data.photos.length > 0 ? data.photos[0] : null);
        this.originalImage = this.selectedImage;
        
        console.log('✅ User data loaded successfully:', {
          name: this.name,
          lastName: this.lastName,
          country: this.country,
          gender: this.gender,
          birthdate: this.birthdate,
          passions: this.passions.length,
          photoURL: this.selectedImage ? 'exists' : 'none'
        });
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
        console.log('✅ New user document created');
      }
    } catch (error: any) {
      console.error('❌ ERROR loading user data:', {
        message: error.message,
        code: error.code,
        stack: error.stack
      });
      this.showAlert('Error', 'Could not load profile data: ' + error.message);
    } finally {
      this.loading = false;
      console.log('🏁 Loading finished');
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

  // FIX: Mejorar el selector de imágenes para que funcione en web y móvil
  async pickImage() {
    try {
      console.log('📸 Opening image picker...');
      
      // Crear input file (funciona en web y móvil)
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      
      input.onchange = async (e: any) => {
        const file = e.target.files[0];
        if (file) {
          console.log('📷 File selected:', file.name, file.size);
          this.imageFile = file;
          
          const reader = new FileReader();
          reader.onload = (event: any) => {
            this.selectedImage = event.target.result;
            console.log('✅ Image loaded successfully');
          };
          reader.onerror = (error) => {
            console.error('❌ Error reading file:', error);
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
    console.log('Gender selected:', value);
  }

  togglePassion(passion: string) {
    if (this.passions.includes(passion)) {
      this.passions = this.passions.filter(p => p !== passion);
    } else {
      this.passions.push(passion);
    }
    console.log('Passions:', this.passions);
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

  formatDate(isoString: string): string {
    if (!isoString) return 'Select date';
    const date = new Date(isoString);
    const options: Intl.DateTimeFormatOptions = { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    };
    return date.toLocaleDateString('en-US', options);
  }

  onDateChange(event: any) {
    console.log('📅 Date changed:', event.detail.value);
    this.birthdate = event.detail.value;
  }

  isFormValid(): boolean {
    const checks = {
      hasName: !!this.name && this.name.trim().length > 0,
      hasLastName: !!this.lastName && this.lastName.trim().length > 0,
      hasCountry: !!this.country,
      hasGender: !!this.gender,
      hasBirthdate: !!this.birthdate,
      hasEnoughPassions: this.passions.length >= 3
    };
    
    const isValid = checks.hasName && 
                    checks.hasLastName && 
                    checks.hasCountry && 
                    checks.hasGender && 
                    checks.hasBirthdate && 
                    checks.hasEnoughPassions;
    
    console.log('📋 Form validation:', checks, 'Valid:', isValid);
    
    return isValid;
  }

  async updateProfile() {
    console.log('🔄 Starting profile update...');
    console.log('Current values:', {
      name: this.name,
      lastName: this.lastName,
      country: this.country,
      gender: this.gender,
      birthdate: this.birthdate,
      passions: this.passions,
      userId: this.userId
    });

    if (!this.isFormValid()) {
      console.log('❌ Form is not valid');
      this.showAlert('Incomplete Form', 'Please fill all required fields and select at least 3 passions.');
      return;
    }

    console.log('✅ Form is valid, proceeding...');

    const loading = await this.loadingCtrl.create({
      message: 'Updating profile...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      let photoURL = this.selectedImage;

      // Si la imagen cambió, subirla
      if (this.selectedImage && this.selectedImage !== this.originalImage) {
        console.log('📸 Image changed, uploading...');
        
        if (this.selectedImage.startsWith('data:')) {
          console.log('Uploading base64 image...');
          photoURL = await this.uploadImage(this.selectedImage);
        } else if (this.imageFile) {
          console.log('Uploading file image...');
          photoURL = await this.uploadImageFile(this.imageFile);
        }
        
        console.log('✅ Image uploaded:', photoURL);
      } else {
        console.log('ℹ️ Image not changed');
      }

      const userRef = doc(this.firestore, 'users', this.userId);
      
      // Preparar datos para actualizar
      const updateData: any = {
        name: this.name.trim(),
        lastName: this.lastName.trim(),
        country: this.country,
        gender: this.gender,
        showgender: this.showgender,
        birthdate: this.birthdate, // Ya está en formato ISO
        passions: this.passions,
        photoURL: photoURL || '',
        photos: photoURL ? [photoURL] : [],
        updatedAt: new Date().toISOString()
      };

      console.log('📝 Data to update:', updateData);
      console.log('🔥 Updating Firestore document at path: users/' + this.userId);
      
      // Intentar actualizar
      await updateDoc(userRef, updateData);

      console.log('✅ Firestore updated successfully!');
      await loading.dismiss();
      
      await this.showAlert('Success!', 'Your profile has been updated successfully.');
      
      console.log('🔄 Navigating to swipe...');
      this.router.navigateByUrl('/swipe');
    } catch (error: any) {
      await loading.dismiss();
      console.error('❌ ERROR DETAILS:', {
        message: error.message,
        code: error.code,
        stack: error.stack,
        fullError: error
      });
      this.showAlert('Error', 'Could not update profile: ' + error.message);
    }
  }

  async uploadImage(base64Image: string): Promise<string> {
    try {
      console.log('⬆️ Uploading image from base64...');
      const blob = this.dataURLtoBlob(base64Image);
      const filename = `profiles/${this.userId}_${Date.now()}.jpg`;
      const storageRef = ref(this.storage, filename);
      
      await uploadBytes(storageRef, blob);
      const downloadURL = await getDownloadURL(storageRef);
      
      console.log('✅ Image uploaded:', downloadURL);
      return downloadURL;
    } catch (error) {
      console.error('❌ Error uploading image:', error);
      throw error;
    }
  }

  async uploadImageFile(file: File): Promise<string> {
    try {
      console.log('⬆️ Uploading image from file...');
      const filename = `profiles/${this.userId}_${Date.now()}.jpg`;
      const storageRef = ref(this.storage, filename);
      
      await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(storageRef);
      
      console.log('✅ Image uploaded:', downloadURL);
      return downloadURL;
    } catch (error) {
      console.error('❌ Error uploading image file:', error);
      throw error;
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