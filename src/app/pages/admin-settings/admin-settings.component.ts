import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { GiftService } from '../../services/gift.service';

@Component({
  selector: 'app-admin-settings',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-settings.component.html',
  styleUrls: ['./admin-settings.component.css']
})
export class AdminSettingsComponent implements OnInit {
  private authService = inject(AuthService);
  private giftService = inject(GiftService);
  private router = inject(Router);

  boxCount: number = 10;
  prizes: string[] = [];

  ngOnInit() {
    const user = this.authService.currentUser();
    if (!user?.isAdmin) {
      this.router.navigate(['/']);
      return;
    }

    const currentBoxes = this.giftService.boxes();
    this.boxCount = currentBoxes.length || 10;
    this.prizes = currentBoxes.map(b => b.result || '');
    this.ensurePrizesLength();
  }

  onBoxCountChange() {
    if (this.boxCount < 1) this.boxCount = 1;
    if (this.boxCount > 50) this.boxCount = 50;
    this.ensurePrizesLength();
  }

  private ensurePrizesLength() {
    while (this.prizes.length < this.boxCount) {
      this.prizes.push('Try Again');
    }
    if (this.prizes.length > this.boxCount) {
      this.prizes.length = this.boxCount;
    }
  }

  async saveConfig() {
    try {
      await this.giftService.saveAdminConfig(this.boxCount, this.prizes);
      this.router.navigate(['/admin']);
    } catch (err) {
      console.error('Failed to save configuration', err);
    }
  }

  goBack() {
    this.router.navigate(['/admin']);
  }

  trackByIndex(index: number): number {
    return index;
  }
}
