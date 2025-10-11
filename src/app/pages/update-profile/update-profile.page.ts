import { Component, OnInit } from '@angular/core';
import { Auth } from '@angular/fire/auth';
import { Firestore, doc, getDoc, updateDoc } from '@angular/fire/firestore';
import { Router } from '@angular/router';
import { CountriesService } from 'src/app/services/countries';
import { AlertController, LoadingController, ActionSheetController } from '@ionic/angular';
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
  photos: string[] = []; // URLs de las fotos
  originalPhotos: string[] = []; // Para comparar cambios
  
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
  saving: boolean = false;
  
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
    private actionSheetCtrl: ActionSheetController,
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
        }
        
        this.passions = Array.isArray(data.passions) ? data.passions : [];
        
        // Cargar fotos
        if (Array.isArray(data.photos) && data.photos.length > 0) {
          this.photos = [...data.photos];
        } else if (data.photoURL) {
          this.photos = [data.photoURL];
        }
        
        this.originalPhotos = [...this.photos];
      }
    } catch (error: any) {
      console.error('❌ Error loading user data:', error);
      this.showAlert('Error', 'Could not load profile data');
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

  
  async addPhoto() {
    if (this.photos.length >= 6) {
      this.showAlert('Limit Reached', 'You can only upload up to 6 photos');
      return;
    }

    try {
      
      const actionSheet = await this.actionSheetCtrl.create({
        header: 'Add Photo',
        buttons: [
          {
            text: 'Take Photo',
            icon: 'camera',
            handler: () => {
              this.openCamera();
            }
          },
          {
            text: 'Choose from Gallery',
            icon: 'images',
            handler: () => {
              this.openGallery();
            }
          },
          {
            text: 'Cancel',
            icon: 'close',
            role: 'cancel'
          }
        ]
      });

      await actionSheet.present();
    } catch (error) {
      console.error('❌ Error showing action sheet:', error);
      // Si falla el action sheet, abrir galería directamente
      this.openGallery();
    }
  }

  
  private async openCamera() {
    try {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.capture = 'environment'; 
      
      input.onchange = async (e: any) => {
        const file = e.target.files[0];
        if (file) {
          await this.handleImageFile(file);
        }
      };

      input.click();
    } catch (error) {
      console.error('❌ Error opening camera:', error);
      this.showAlert('Error', 'Could not open camera');
    }
  }
  private async openGallery() {
    try {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      
      input.onchange = async (e: any) => {
        const file = e.target.files[0];
        if (file) {
          await this.handleImageFile(file);
        }
      };

      input.click();
    } catch (error) {
      console.error('❌ Error opening gallery:', error);
      this.showAlert('Error', 'Could not open gallery');
    }
  }
  private async handleImageFile(file: File) {
    // Validar tamaño
    if (file.size > 5 * 1024 * 1024) {
      this.showAlert('Error', 'Image size must be less than 5MB');
      return;
    }

    // Validar tipo
    if (!file.type.startsWith('image/')) {
      this.showAlert('Error', 'Please select a valid image');
      return;
    }

    const loading = await this.loadingCtrl.create({
      message: 'Uploading photo...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      
      const photoUrl = await this.supabaseService.uploadImageFromFile(
        file,
        this.userId,
        this.photos.length
      );

      this.photos.push(photoUrl);
      await loading.dismiss();
      
    } catch (error: any) {
      await loading.dismiss();
      console.error('❌ Error uploading photo:', error);
      this.showAlert('Error', 'Could not upload photo: ' + error.message);
    }
  }


  async deletePhoto(index: number) {
    const alert = await this.alertCtrl.create({
      header: 'Delete Photo',
      message: index === 0 
        ? 'This is your main photo. Are you sure you want to delete it?' 
        : 'Are you sure you want to delete this photo?',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Delete',
          role: 'destructive',
          handler: async () => {
            const loading = await this.loadingCtrl.create({
              message: 'Deleting photo...',
              spinner: 'crescent'
            });
            await loading.present();

            try {
              const photoUrl = this.photos[index];
              
              
              if (photoUrl.includes('supabase')) {
                await this.supabaseService.deleteImage(photoUrl);
              }

              
              this.photos.splice(index, 1);
              
              await loading.dismiss();
            } catch (error) {
              await loading.dismiss();
              console.error('❌ Error deleting photo:', error);
              this.showAlert('Error', 'Could not delete photo');
            }
          }
        }
      ]
    });
    await alert.present();
  }

  
  async setMainPhoto(index: number) {
    if (index === 0) return;

    const alert = await this.alertCtrl.create({
      header: 'Set Main Photo',
      message: 'Do you want to set this as your main profile photo?',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Set as Main',
          handler: () => {
            const photo = this.photos[index];
            this.photos.splice(index, 1);
            this.photos.unshift(photo);
          }
        }
      ]
    });
    await alert.present();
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
      this.photos.length > 0 &&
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
      this.showAlert('Incomplete Form', 'Please fill all required fields');
      return;
    }

    this.saving = true;

    try {
      const userRef = doc(this.firestore, 'users', this.userId);
      const updateData: any = {
        name: this.name.trim(),
        lastName: this.lastName.trim(),
        country: this.country,
        gender: this.gender,
        showgender: this.showgender,
        birthdate: this.birthdate,
        passions: this.passions,
        photos: this.photos,
        photoURL: this.photos[0] || '', 
        updatedAt: new Date().toISOString()
      };

      await updateDoc(userRef, updateData);
      
      await this.showAlert('Success!', 'Your profile has been updated successfully.');
      this.router.navigateByUrl('/swipe');
      
    } catch (error: any) {
      console.error('❌ Error updating profile:', error);
      this.showAlert('Error', 'Could not update profile: ' + error.message);
    } finally {
      this.saving = false;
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