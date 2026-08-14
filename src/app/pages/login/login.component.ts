import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { GiftService } from '../../services/gift.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css']
})
export class LoginComponent {
  userName = '';
  password = '';
  errorMessage = '';
  isLoading = false;

  constructor(
    private authService: AuthService,
    private giftService: GiftService,
    private router: Router
  ) {}

  async onLogin() {
    if (!this.userName.trim()) {
      this.errorMessage = 'Please enter your username.';
      return;
    }
    if (!this.password.trim()) {
      this.errorMessage = 'Please enter your password.';
      return;
    }
    
    this.errorMessage = '';
    this.isLoading = true;
    try {
      const isAdmin = await this.authService.login(this.userName.trim(), this.password.trim());
      
      // PRELOAD gift config so selection screen is instant
      if (!isAdmin) {
        const errMsg = await this.giftService.loadBoxes();
        if (errMsg) {
          throw new Error('Failed to load gifts: ' + errMsg);
        }
      }

      if (isAdmin) {
        this.router.navigate(['/admin']);
      } else {
        this.router.navigate(['/home']);
      }
    } catch (err: any) {
      this.errorMessage = err.message || 'Login failed. Please try again.';
    } finally {
      this.isLoading = false;
    }
  }
}
