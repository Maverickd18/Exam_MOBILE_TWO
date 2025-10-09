import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular';
import { AuthService } from 'src/app/services/auth';
import { CountriesService } from 'src/app/services/countries';
import { Database } from 'src/app/services/database';

@Component({
  selector: 'app-register',
  templateUrl: './register.page.html',
  styleUrls: ['./register.page.scss'],
  standalone: false
})
export class RegisterPage {
  step = 1;
  countries:any[] = [];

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
  photos: string[] = [];
  showgender: boolean = false;

  errorMsg = '';

  constructor(
    private authService: AuthService,
    private database: Database,
    private alertCtrl: AlertController,
    private router: Router,
    private countriesService: CountriesService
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

  // -------------------------------
  // Selección de pasiones
  // -------------------------------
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

  // -------------------------------
  // Subida de fotos
  // -------------------------------
  onFileSelected(event: any) {
    const file: File = event.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        this.photos.push(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  }

  // -------------------------------
  // Registro final
  // -------------------------------
  async finishRegister() {
    if (this.password !== this.confirmPassword) {
      this.showAlert('Error', 'Las contraseñas no coinciden.');
      return;
    }

    if (!this.email || !this.password || !this.name || !this.lastName) {
      this.showAlert('Error', 'Completa todos los campos obligatorios.');
      return;
    }

    try {
      const user = await this.authService.registeR(this.email, this.password);

      const userData = {
        uid: user.user.uid,
        name: this.name,
        lastName: this.lastName,
        email: this.email,
        country: this.country,
        gender: this.gender,
        birthdate: this.birthdate,
        passions: this.passions,
        photos: this.photos,
        createdAt: new Date().toISOString()
      };

      await this.database.addDocument(userData, 'users');
      this.showAlert('Éxito', 'Usuario registrado correctamente.');
      this.router.navigate(['/login']);
    } catch (error: any) {
      this.showAlert('Error', error.message || 'No se pudo crear el usuario.');
    }
  }
    
  
  // Redirección y alertas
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
