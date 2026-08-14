import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { GiftService } from '../../services/gift.service';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-dashboard.component.html',
  styleUrls: ['./admin-dashboard.component.css']
})
export class AdminDashboardComponent {
  private authService = inject(AuthService);
  private giftService = inject(GiftService);
  private router = inject(Router);

  winnerLogs = signal<any[]>([]);
  showProofModal = false;
  selectedScreenshot = '';
  boxes = this.giftService.boxes;

  newUsername = '';
  newPassword = '';
  newRole = 'User';
  addStatusMessage = '';
  isAddSuccess = false;
  showAddUserModal = false;

  getPrizesWonCount() {
    return this.winnerLogs().filter(log => 
      !log.result.toLowerCase().includes('better luck') && 
      !log.result.toLowerCase().includes('try again')
    ).length;
  }

  openAddUserModal() {
    this.showAddUserModal = true;
    this.addStatusMessage = '';
  }

  closeAddUserModal() {
    this.showAddUserModal = false;
    this.newUsername = '';
    this.newPassword = '';
    this.newRole = 'User';
    this.addStatusMessage = '';
  }

  async ngOnInit() {
    const user = this.authService.currentUser();
    if (!user?.isAdmin) {
      this.router.navigate(['/']);
      return;
    }
    await this.fetchLogs();
  }

  async fetchLogs() {
    try {
      const data = await this.giftService.getWinnerLogs();
      // Sort logs by date descending (newest first)
      data.sort((a, b) => new Date(b.openedAt).getTime() - new Date(a.openedAt).getTime());
      this.winnerLogs.set(data);
    } catch (err) {
      console.error('Failed to fetch winner logs', err);
    }
  }

  openProof(screenshot: string) {
    this.selectedScreenshot = screenshot;
    this.showProofModal = true;
  }

  closeProof() {
    this.selectedScreenshot = '';
    this.showProofModal = false;
  }

  logout() {
    this.authService.logout();
    this.router.navigate(['/']);
  }

  goToSettings() {
    this.router.navigate(['/admin/settings']);
  }

  async onAddUser(event: Event) {
    event.preventDefault();
    if (!this.newUsername.trim() || !this.newPassword.trim()) {
      this.addStatusMessage = 'Please enter both Username and Password.';
      this.isAddSuccess = false;
      return;
    }

    try {
      await this.authService.addUser(this.newUsername.trim(), this.newPassword.trim(), this.newRole);
      this.addStatusMessage = `User "${this.newUsername}" created successfully!`;
      this.isAddSuccess = true;
      
      // Auto close modal after 1.5 seconds
      setTimeout(() => {
        this.closeAddUserModal();
      }, 1500);
    } catch (err: any) {
      this.addStatusMessage = err.message || 'Failed to add user.';
      this.isAddSuccess = false;
    }
  }
}
