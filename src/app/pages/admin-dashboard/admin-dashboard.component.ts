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
  users = signal<any[]>([]);
  showProofModal = false;
  selectedScreenshot = '';
  boxes = this.giftService.boxes;

  newUsername = '';
  newPassword = '';
  newRole = 'User';
  addStatusMessage = '';
  isAddSuccess = false;
  showAddUserModal = false;
  showDeleteConfirmModal = false;
  userToDelete = '';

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
    await this.fetchUsers();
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

  async fetchUsers() {
    try {
      const list = await this.authService.getUsers();
      this.users.set(list);
    } catch (err) {
      console.error('Failed to fetch users', err);
    }
  }

  confirmDeleteUser(username: string) {
    this.userToDelete = username;
    this.showDeleteConfirmModal = true;
  }

  cancelDeleteUser() {
    this.showDeleteConfirmModal = false;
    this.userToDelete = '';
  }

  async executeDeleteUser() {
    if (!this.userToDelete) return;
    try {
      await this.authService.deleteUser(this.userToDelete);
      await this.fetchUsers();
    } catch (err) {
      console.error('Failed to delete user', err);
    } finally {
      this.showDeleteConfirmModal = false;
      this.userToDelete = '';
    }
  }

  selectedProofUsername = '';

  openProof(screenshot: string, username: string) {
    this.selectedScreenshot = screenshot;
    this.selectedProofUsername = username;
    this.showProofModal = true;
  }

  closeProof() {
    this.selectedScreenshot = '';
    this.selectedProofUsername = '';
    this.showProofModal = false;
  }

  downloadProof() {
    if (!this.selectedScreenshot) return;
    const link = document.createElement('a');
    link.href = this.selectedScreenshot;
    const safeUsername = this.selectedProofUsername.toLowerCase().replace(/\s+/g, '_');
    link.download = `${safeUsername}_winner_proof.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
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
      await this.fetchUsers();
      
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
