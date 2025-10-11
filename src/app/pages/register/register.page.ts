import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController, LoadingController } from '@ionic/angular';
import { AuthService } from 'src/app/services/auth';
import { CountriesService } from 'src/app/services/countries';
import { Database } from 'src/app/services/database';
import { SupabaseService } from 'src/app/services/supabase';

@Component({
  selector: 'app-register',
  templateUrl: './register.page.html',
  styleUrls: ['./register.page.scss'],
  standalone: false
})
export class RegisterPage {
  step = 1;
  countries: any[] = [];

  // Datos personales
  name = '';
  lastName = '';
  email = '';
  password = '';
  confirmPassword = '';
  country = '';
  gender = '';
  birthdate = '';
  passions: string[] = [];
  photos: string[] = []; // Base64 strings
  showgender: boolean = false;

  errorMsg = '';

  constructor(
    private authService: AuthService,
    private database: Database,
    private alertCtrl: AlertController,
    private loadingCtrl: LoadingController,
    private router: Router,
    private countriesService: CountriesService,
    private supabaseService: SupabaseService
  ) {}
  
  ngOnInit() {
    this.loadCountries();
  }
  
  loadCountries() {
    this.countriesService.getCountries().subscribe({
      next: (res) => {
        this.countries = res.data.map((c: any) => c.name);
      },
      error: (err) => console.error('Error uploading countries:', err)
    });
  }

  canContinue(): boolean {
    switch (this.step) {
      case 1:
        return !!(this.name && this.lastName && this.email && this.password && this.confirmPassword && this.country);
      case 2:
        return !!this.gender;
      case 3:
        return !!this.birthdate;
      case 4:
        return this.passions.length > 0;
      case 5:
        return this.photos.length > 0;
      default:
        return false;
    }
  }

  nextStep() {
    if (this.canContinue()) {
      this.step++;
    } else {
      this.showAlert('Error', 'Please complete the required fields before continuing.');
    }
  }

  prevStep() {
    this.step--;
  }

  togglePassion(passion: string) {
    if (this.passions.includes(passion)) {
      this.passions = this.passions.filter(p => p !== passion);
    } else {
      this.passions.push(passion);
    }
  }
  
  selectGender(value: string) {
    this.gender = value;
  }

  onFileSelected(event: any) {
    const file: File = event.target.files[0];
    if (file) {
      // Validar tamaño (máx 5MB)
      if (file.size > 5 * 1024 * 1024) {
        this.showAlert('Error', 'Image size must be less than 5MB');
        return;
      }

      // Validar tipo
      if (!file.type.startsWith('image/')) {
        this.showAlert('Error', 'Please select a valid image');
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        this.photos.push(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  }

  async finishRegister() {
    if (this.password !== this.confirmPassword) {
      this.showAlert('Error', 'Passwords do not match.');
      return;
    }

    if (!this.email || !this.password || !this.name || !this.lastName) {
      this.showAlert('Error', 'Complete all required fields.');
      return;
    }

    // Mostrar loading
    const loading = await this.loadingCtrl.create({
      message: 'Creating your account...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      // 1. Crear usuario en Firebase Auth
      const user = await this.authService.registeR(this.email, this.password);
      const userId = user.user.uid;

      // 2. Subir imágenes a Supabase
      console.log('📸 Uploading images to Supabase...');
      const uploadedPhotoUrls: string[] = [];
      
      for (let i = 0; i < this.photos.length; i++) {
        const photoUrl = await this.supabaseService.uploadImageFromBase64(
          this.photos[i],
          userId,
          i
        );
        uploadedPhotoUrls.push(photoUrl);
        
        loading.message = `Uploading image ${i + 1} of ${this.photos.length}...`;
      }

      console.log('✅ Images uploaded successfully:', uploadedPhotoUrls);

      const userData = {
        uid: userId,
        name: this.name,
        lastName: this.lastName,
        email: this.email,
        country: this.country,
        gender: this.gender,
        showgender: this.showgender,
        birthdate: this.birthdate,
        passions: this.passions,
        photos: uploadedPhotoUrls,
        photoURL: uploadedPhotoUrls[0] || '',
        liked: [],
        disliked: [],
        matches: [],
        createdAt: new Date().toISOString()
      };

      await this.database.addDocument(userData, 'users');
      
      await loading.dismiss();
      await this.showAlert('Success', 'User registered successfully.');
      this.router.navigate(['/login']);
      
    } catch (error: any) {
      await loading.dismiss();
      console.error('❌ Error registering user:', error);
      this.showAlert('Error', error.message || 'Could not create user.');
    }
  }
    
  goToLogin() {
    this.router.navigate(['/login']);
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