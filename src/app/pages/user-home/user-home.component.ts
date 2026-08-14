import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService, User } from '../../services/auth.service';
import { GiftService } from '../../services/gift.service';

@Component({
  selector: 'app-user-home',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './user-home.component.html',
  styleUrls: ['./user-home.component.css']
})
export class UserHomeComponent implements OnInit {
  private authService = inject(AuthService);
  private giftService = inject(GiftService);
  private router = inject(Router);

  user: User | null = null;
  leaderboard: { result: string; image?: string; count: number }[] = [];

  ngOnInit() {
    const currentUser = this.authService.currentUser();
    if (!currentUser) {
      this.router.navigate(['/']);
      return;
    }
    this.user = currentUser;
    this.loadLeaderboard();
  }

  async loadLeaderboard() {
    try {
      const logs = await this.giftService.getWinnerLogs();
      const counts: { [key: string]: number } = {};
      
      logs.forEach(log => {
        if (log.result) {
          counts[log.result] = (counts[log.result] || 0) + 1;
        }
      });
      
      const currentBoxes = this.giftService.boxes();
      
      this.leaderboard = Object.keys(counts).map(result => {
        const matchingBox = currentBoxes.find(b => b.result === result);
        return {
          result,
          image: matchingBox?.image || '',
          count: counts[result]
        };
      });
      
      this.leaderboard.sort((a, b) => b.count - a.count);
    } catch (err) {
      console.error('Failed to load leaderboard data', err);
    }
  }

  openGiftSelection() {
    this.router.navigate(['/selection']);
  }

  logout() {
    this.authService.logout();
    this.router.navigate(['/']);
  }

  getMaxCount(): number {
    if (this.leaderboard.length === 0) return 1;
    return Math.max(...this.leaderboard.map(item => item.count));
  }
}
