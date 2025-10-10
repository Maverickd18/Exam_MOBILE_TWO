import { Injectable } from '@angular/core';
import { CanActivate, Router } from '@angular/router';
import { Auth } from '@angular/fire/auth';
import { onAuthStateChanged } from 'firebase/auth';

@Injectable({
  providedIn: 'root'
})
export class AuthGuard implements CanActivate {

  constructor(private router: Router, private auth: Auth) {}

  canActivate(): Promise<boolean> {
    return new Promise((resolve) => {
      onAuthStateChanged(this.auth, (user) => {
        if (user) {
          // ✅ Usuario autenticado, puede acceder
          resolve(true);
        } else {
          // ❌ No autenticado, redirigir a login
          this.router.navigateByUrl('/login');
          resolve(false);
        }
      });
    });
  }
}
