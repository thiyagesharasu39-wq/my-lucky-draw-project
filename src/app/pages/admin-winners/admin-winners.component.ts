import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { GiftService } from '../../services/gift.service';
import jsPDF from 'jspdf';

@Component({
  selector: 'app-admin-winners',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-winners.component.html',
  styleUrls: ['./admin-winners.component.css']
})
export class AdminWinnersComponent {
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
  
  showDeleteLogConfirmModal = false;
  logToDelete: 'all' | string = '';

  newProfileImageBase64 = '';
  selectedFileName = '';

  // Tab & View State
  activeTab: 'winners' | 'users' | 'boxes' = 'winners';
  userViewMode: 'grid' | 'card' = 'grid';
  boxViewMode: 'grid' | 'card' = 'grid';
  selectedLogId: string | null = null;

  // Edit User State
  showEditUserModal = false;
  editingOriginalUsername = '';
  editUsername = '';
  editPassword = '';
  editRole = 'User';
  editProfileImageBase64 = '';
  editSelectedFileName = '';
  editStatusMessage = '';
  isEditSuccess = false;

  // Box Config State
  showAddBoxModal = false;
  showEditBoxModal = false;
  showDeleteBoxModal = false;
  editingBoxId: number | null = null;
  boxPrize = '';
  boxImage = '';
  boxStatusMessage = '';

  showOpenedUsersDrawer = false;

  getTotalMembersCount() {
    return this.users().filter(u => u.role !== 'SA' && u.role !== 'Admin').length;
  }

  getOpenedMembersCount() {
    const uniqueUsers = new Set(this.winnerLogs().map(log => log.username));
    return uniqueUsers.size;
  }

  getOpenedUsersList() {
    const userMap = new Map();
    this.winnerLogs().forEach(log => {
      if (!userMap.has(log.username)) {
        userMap.set(log.username, log.openedAt);
      }
    });
    return Array.from(userMap.entries()).map(([name, time]) => ({ name, time }));
  }

  openOpenedUsersDrawer() {
    this.showOpenedUsersDrawer = true;
  }

  closeOpenedUsersDrawer() {
    this.showOpenedUsersDrawer = false;
  }

  getPrizesWonCount() {
    return this.winnerLogs().filter(log => 
      !log.result.toLowerCase().includes('better luck') && 
      !log.result.toLowerCase().includes('try again')
    ).length;
  }

  setTab(tab: 'winners' | 'users' | 'boxes') {
    this.activeTab = tab;
  }

  setViewMode(mode: 'grid' | 'card', type: 'user' | 'box' = 'user') {
    if (type === 'user') {
      this.userViewMode = mode;
    } else {
      this.boxViewMode = mode;
    }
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
    this.newProfileImageBase64 = '';
    this.selectedFileName = '';
    this.addStatusMessage = '';
  }

  onFileSelected(event: any) {
    const file = event.target.files[0];
    if (!file) return;

    this.selectedFileName = file.name;
    const reader = new FileReader();
    reader.onload = (e: any) => {
      const img = new Image();
      img.onload = () => {
        // Create canvas to crop and resize
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const size = 300; // Final size
        canvas.width = size;
        canvas.height = size;

        // Calculate center crop
        const minDim = Math.min(img.width, img.height);
        const startX = (img.width - minDim) / 2;
        const startY = (img.height - minDim) / 2;

        if (ctx) {
          ctx.drawImage(img, startX, startY, minDim, minDim, 0, 0, size, size);
          this.newProfileImageBase64 = canvas.toDataURL('image/jpeg', 0.8);
        }
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  // --- Box Config Methods ---

  onBoxImageSelected(event: any) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e: any) => {
      this.boxImage = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  removeBoxImage() {
    this.boxImage = '';
  }

  openAddBoxModal() {
    this.boxPrize = 'Try Again';
    this.boxImage = '';
    this.boxStatusMessage = '';
    this.showAddBoxModal = true;
  }

  openEditBoxModal(box: any) {
    this.editingBoxId = box.id;
    this.boxPrize = box.result || 'Try Again';
    this.boxImage = box.image || '';
    this.boxStatusMessage = '';
    this.showEditBoxModal = true;
  }

  confirmDeleteBox(box: any) {
    this.editingBoxId = box.id;
    this.showDeleteBoxModal = true;
  }

  closeBoxModals() {
    this.showAddBoxModal = false;
    this.showEditBoxModal = false;
    this.showDeleteBoxModal = false;
    this.editingBoxId = null;
    this.boxPrize = '';
    this.boxImage = '';
    this.boxStatusMessage = '';
  }

  async saveNewBox() {
    if (!this.boxPrize.trim()) {
      this.boxStatusMessage = 'Prize name cannot be empty.';
      return;
    }
    const currentBoxes = this.boxes();
    const prizes = currentBoxes.map(b => b.result || '');
    const images = currentBoxes.map(b => b.image || '');
    
    prizes.push(this.boxPrize.trim());
    images.push(this.boxImage);

    try {
      await this.giftService.saveAdminConfig(prizes.length, prizes, images);
      this.closeBoxModals();
    } catch (err) {
      console.error('Failed to add box', err);
      this.boxStatusMessage = 'Failed to save.';
    }
  }

  async saveEditedBox() {
    if (!this.boxPrize.trim() || this.editingBoxId === null) {
      this.boxStatusMessage = 'Prize name cannot be empty.';
      return;
    }
    const currentBoxes = this.boxes();
    const index = this.editingBoxId - 1;
    const prizes = currentBoxes.map(b => b.result || '');
    const images = currentBoxes.map(b => b.image || '');
    
    prizes[index] = this.boxPrize.trim();
    images[index] = this.boxImage;

    try {
      await this.giftService.saveAdminConfig(prizes.length, prizes, images);
      this.closeBoxModals();
    } catch (err) {
      console.error('Failed to update box', err);
      this.boxStatusMessage = 'Failed to save.';
    }
  }

  async executeDeleteBox() {
    if (this.editingBoxId === null) return;
    const currentBoxes = this.boxes();
    const index = this.editingBoxId - 1;
    
    const prizes = currentBoxes.map(b => b.result || '');
    const images = currentBoxes.map(b => b.image || '');
    
    prizes.splice(index, 1);
    images.splice(index, 1);

    try {
      await this.giftService.saveAdminConfig(prizes.length, prizes, images);
      this.closeBoxModals();
    } catch (err) {
      console.error('Failed to delete box', err);
      this.closeBoxModals();
      alert('Failed to delete box.');
    }
  }

  onEditFileSelected(event: any) {
    const file = event.target.files[0];
    if (!file) return;

    this.editSelectedFileName = file.name;
    const reader = new FileReader();
    reader.onload = (e: any) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const size = 300;
        canvas.width = size;
        canvas.height = size;
        const minDim = Math.min(img.width, img.height);
        const startX = (img.width - minDim) / 2;
        const startY = (img.height - minDim) / 2;
        if (ctx) {
          ctx.drawImage(img, startX, startY, minDim, minDim, 0, 0, size, size);
          this.editProfileImageBase64 = canvas.toDataURL('image/jpeg', 0.8);
        }
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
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

  confirmDeleteAllLogs() {
    this.logToDelete = 'all';
    this.showDeleteLogConfirmModal = true;
  }

  confirmDeleteSingleLog(logId: string, event: Event) {
    event.stopPropagation();
    this.logToDelete = logId;
    this.showDeleteLogConfirmModal = true;
  }

  cancelDeleteLog() {
    this.showDeleteLogConfirmModal = false;
    this.logToDelete = '';
  }

  async executeDeleteLog() {
    try {
      if (this.logToDelete === 'all') {
        await this.giftService.deleteAllWinnerLogs();
      } else {
        await this.giftService.deleteWinnerLog(this.logToDelete);
      }
      await this.fetchLogs();
      this.selectedLogId = null;
      this.showDeleteLogConfirmModal = false;
      this.logToDelete = '';
    } catch (err) {
      console.error('Failed to delete log(s)', err);
      alert('Failed to delete log(s).');
      this.showDeleteLogConfirmModal = false;
    }
  }

  toggleLogSelection(logId: string) {
    if (this.selectedLogId === logId) {
      this.selectedLogId = null;
    } else {
      this.selectedLogId = logId;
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
      await this.authService.addUser(this.newUsername.trim(), this.newPassword.trim(), this.newRole, this.newProfileImageBase64);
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

  openEditUserModal(user: any) {
    this.showEditUserModal = true;
    this.editingOriginalUsername = user.username;
    this.editUsername = user.username;
    this.editPassword = ''; // Clear for security
    this.editRole = user.role;
    this.editProfileImageBase64 = user.profileImage || '';
    this.editSelectedFileName = '';
    this.editStatusMessage = '';
    this.isEditSuccess = false;
  }

  closeEditUserModal() {
    this.showEditUserModal = false;
  }

  async onEditUser(event: Event) {
    event.preventDefault();
    if (!this.editUsername.trim() || !this.editRole.trim()) {
      this.editStatusMessage = 'Please enter Username and Role.';
      this.isEditSuccess = false;
      return;
    }

    try {
      await this.authService.updateUserByAdmin(
        this.editingOriginalUsername, 
        this.editUsername.trim(), 
        this.editPassword.trim() || undefined, 
        this.editRole, 
        this.editProfileImageBase64 || undefined
      );
      this.editStatusMessage = `User updated successfully!`;
      this.isEditSuccess = true;
      await this.fetchUsers();
      
      setTimeout(() => {
        this.closeEditUserModal();
      }, 1500);
    } catch (err: any) {
      this.editStatusMessage = err.message || 'Failed to update user.';
      this.isEditSuccess = false;
    }
  }

  public isExportingPDF: boolean = false;

  async exportPDF() {
    this.isExportingPDF = true;
    try {
      const doc = new jsPDF('p', 'mm', 'a4');
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 14;
      const contentWidth = pageWidth - margin * 2;

      // Header
      doc.setFillColor(7, 21, 39);
      doc.rect(0, 0, pageWidth, 28, 'F');
      doc.setTextColor(229, 193, 88);
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.text('🏆 Nithi Maram 2.0 - Winner Logs', margin, 10);
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(200, 200, 200);
      const now = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
      doc.text('Exported: ' + now, margin, 17);
      doc.text('Total Participants: ' + this.winnerLogs().length, margin, 23);

      let y = 35;
      const logs = this.winnerLogs();

      for (let i = 0; i < logs.length; i++) {
        const log = logs[i];
        // Increased cardHeight to 250 so it takes up almost the full page (1 screenshot per page)
        const cardHeight = log.screenshot ? 250 : 32;

        if (y + cardHeight > pageHeight - 15) {
          doc.addPage();
          y = 15;
        }

        // Card background
        doc.setFillColor(10, 34, 64);
        doc.roundedRect(margin, y, contentWidth, cardHeight, 3, 3, 'F');
        doc.setDrawColor(229, 193, 88);
        doc.setLineWidth(0.3);
        doc.roundedRect(margin, y, contentWidth, cardHeight, 3, 3, 'S');

        // Row number
        doc.setFillColor(229, 193, 88);
        doc.circle(margin + 6, y + 7, 4, 'F');
        doc.setTextColor(7, 21, 39);
        doc.setFontSize(8);
        doc.setFont('helvetica', 'bold');
        doc.text(String(i + 1), margin + 6, y + 9.5, { align: 'center' });

        // Name
        doc.setTextColor(229, 193, 88);
        doc.setFontSize(11);
        doc.text(log.username || 'Unknown', margin + 14, y + 8);

        // Box ID
        doc.setTextColor(180, 180, 200);
        doc.setFontSize(8);
        doc.setFont('helvetica', 'normal');
        doc.text('Box #' + log.boxId, margin + 14, y + 14);

        // Result
        doc.setTextColor(134, 239, 172);
        doc.setFontSize(9);
        doc.setFont('helvetica', 'bold');
        doc.text(log.result || '-', margin + 65, y + 8);

        // Time
        doc.setTextColor(148, 163, 184);
        doc.setFontSize(8);
        doc.setFont('helvetica', 'normal');
        const openedAt = log.openedAt
          ? new Date(log.openedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })
          : '-';
        doc.text('Time: ' + openedAt, margin + 65, y + 15);

        // Proof image
        if (log.screenshot) {
          try {
            const imgX = margin + 4;
            const imgY = y + 22;
            const imgW = contentWidth - 8;
            // Increased imgH to 222 for a full-page image
            const imgH = 222;
            doc.setFillColor(5, 15, 28);
            doc.rect(imgX, imgY, imgW, imgH, 'F');
            doc.addImage(log.screenshot, 'JPEG', imgX, imgY, imgW, imgH, undefined, 'FAST');
            doc.setTextColor(148, 163, 184);
            doc.setFontSize(7);
            doc.text('Proof Screenshot:', imgX, imgY - 1);
          } catch (e) {
            doc.setTextColor(239, 68, 68);
            doc.setFontSize(8);
            doc.text('[Proof image could not be rendered]', margin + 4, y + 38);
          }
        } else {
          doc.setTextColor(100, 100, 120);
          doc.setFontSize(8);
          doc.text('No proof image', margin + 4, y + 24);
        }

        y += cardHeight + 5;
      }

      // Footer
      doc.setFontSize(7);
      doc.setTextColor(100, 100, 120);
      doc.text('Nithi Maram 2.0 - Confidential Winner Report', margin, pageHeight - 5);

      const dateStr = new Date().toISOString().slice(0, 10);
      doc.save('NithiMaram-Winners-' + dateStr + '.pdf');
    } finally {
      this.isExportingPDF = false;
    }
  }
}
