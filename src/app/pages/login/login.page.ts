import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular';
import { AuthService } from 'src/app/services/auth';

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  standalone: false
})
export class LoginPage {
  email = '';
  password = '';
  errorMsg = '';

  constructor(
    private authService: AuthService,
    private alertCtrl: AlertController,
    private router: Router
  ) {}

  async login() {
    if (!this.email || !this.password) {
      this.errorMsg = 'Please fill all fields.';
      return;
    }

    try {
      await this.authService.login(this.email, this.password);
      this.router.navigate(['/home']);  // 👈 página principal después de login
    } catch (err: any) {
      this.errorMsg = err.message || 'Login failed.';
    }
  }

  goToRegister() {
    this.router.navigate(['/register']);
  }
}
