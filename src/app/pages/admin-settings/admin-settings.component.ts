import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { firstValueFrom } from 'rxjs';

interface AccessSettings {
  isLocked: boolean;
  openStartTime: string;
  openEndTime: string;
}

@Component({
  selector: 'app-admin-settings',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-settings.component.html',
  styleUrls: ['./admin-settings.component.css']
})
export class AdminSettingsComponent implements OnInit {
  private http = inject(HttpClient);

  isLocked = false;
  enableTimeWindow = false;
  openStartTime = '09:00';
  openEndTime = '18:00';
  statusMessage = '';
  isSuccess = false;
  isSaving = false;
  isLoading = true;

  async ngOnInit() {
    await this.loadSettings();
  }

  async loadSettings() {
    this.isLoading = true;
    try {
      const url = environment.backendUrl + '/api/access-settings';
      const settings = await firstValueFrom(this.http.get<AccessSettings>(url));
      this.isLocked = settings.isLocked;
      this.openStartTime = settings.openStartTime || '09:00';
      this.openEndTime = settings.openEndTime || '18:00';
      this.enableTimeWindow = !!(settings.openStartTime && settings.openEndTime);
    } catch (err) {
      console.error('Failed to load settings', err);
    } finally {
      this.isLoading = false;
    }
  }

  async saveSettings() {
    this.isSaving = true;
    this.statusMessage = '';
    try {
      const url = environment.backendUrl + '/api/access-settings';
      const payload: AccessSettings = {
        isLocked: this.isLocked,
        openStartTime: this.enableTimeWindow ? this.openStartTime : '',
        openEndTime: this.enableTimeWindow ? this.openEndTime : '',
      };
      await firstValueFrom(this.http.post(url, payload));
      this.statusMessage = 'Settings saved successfully!';
      this.isSuccess = true;
    } catch (err: any) {
      this.statusMessage = 'Failed to save settings.';
      this.isSuccess = false;
    } finally {
      this.isSaving = false;
      setTimeout(() => { this.statusMessage = ''; }, 3000);
    }
  }

  async toggleLock() {
    this.isLocked = !this.isLocked;
    await this.saveSettings();
  }

  isShuffling = false;
  shuffleOrder: number[] = [];

  async shuffleBoxes() {
    this.isShuffling = true;
    this.statusMessage = '';
    try {
      const result = await firstValueFrom(
        this.http.post<{ message: string; order: number[] }>(
          environment.backendUrl + '/api/shuffle-boxes', {}
        )
      );
      this.shuffleOrder = result.order;
      this.statusMessage = '🔀 Boxes shuffled! New order: ' + result.order.join(', ');
      this.isSuccess = true;
    } catch (err: any) {
      this.statusMessage = 'Failed to shuffle boxes.';
      this.isSuccess = false;
    } finally {
      this.isShuffling = false;
      setTimeout(() => { this.statusMessage = ''; }, 5000);
    }
  }
}
