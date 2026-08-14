import { Component, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { GiftService, GiftBox } from '../../services/gift.service';
import { AuthService } from '../../services/auth.service';
import { environment } from '../../../environments/environment';
import { firstValueFrom } from 'rxjs';

@Component({
  selector: 'app-gift-selection',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './gift-selection.component.html',
  styleUrls: ['./gift-selection.component.css']
})
export class GiftSelectionComponent implements OnInit {
  private giftService = inject(GiftService);
  private http = inject(HttpClient);
  boxes = this.giftService.boxes;
  selectedBoxToConfirm = signal<number | null>(null);
  hasOpened = signal<boolean>(false);
  isLoading = signal<boolean>(true);

  // Access control state
  isLocked = signal<boolean>(false);
  lockMessage = signal<string>('');

  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  async ngOnInit() {
    const user = this.authService.currentUser();
    if (!user) {
      this.router.navigate(['/']);
      return;
    }

    if (user.hasOpened) {
      this.hasOpened.set(true);
    }

    this.isLoading.set(true);

    // Reset box state first — ensures no stale opened state
    // from a previous user's session bleeds through for fresh users.
    this.giftService.resetBoxState();

    const [errMsg] = await Promise.all([
      this.giftService.loadBoxes(),
      this.checkAccessSettings()
    ]);

    // If this user already opened their gift today, reveal ALL boxes
    // Re-applies the predefined gift swap so their box shows the correct prize
    if (user.hasOpened) {
      this.giftService.revealAllBoxes(user.predefinedBoxId, user.selectedBox);
    }

    this.isLoading.set(false);

    if (errMsg) {
      alert('Failed to connect to the server: ' + errMsg);
    }
  }

  async checkAccessSettings() {
    try {
      const settings = await firstValueFrom(
        this.http.get<{ isLocked: boolean; openStartTime: string; openEndTime: string }>(
          environment.backendUrl + '/api/access-settings'
        )
      );

      if (settings.isLocked) {
        this.isLocked.set(true);
        this.lockMessage.set('Gift opening has been paused by the admin. Please try again later.');
        return;
      }

      if (settings.openStartTime && settings.openEndTime) {
        const now = new Date();
        const startParts = settings.openStartTime.split(':').map(Number);
        const endParts = settings.openEndTime.split(':').map(Number);
        const startMinutes = startParts[0] * 60 + startParts[1];
        const endMinutes = endParts[0] * 60 + endParts[1];
        const nowMinutes = now.getHours() * 60 + now.getMinutes();

        if (nowMinutes < startMinutes || nowMinutes > endMinutes) {
          this.isLocked.set(true);
          this.lockMessage.set(
            'Gift opening is only allowed between ' + settings.openStartTime + ' and ' + settings.openEndTime + '. Please come back during that time.'
          );
        }
      }
    } catch (err) {
      console.error('Could not check access settings', err);
    }
  }

  onBoxClick(boxId: number) {
    if (this.hasOpened() || this.isLocked()) return;
    this.selectedBoxToConfirm.set(boxId);
  }

  cancelSelection() {
    this.selectedBoxToConfirm.set(null);
  }

  async confirmSelection() {
    const boxId = this.selectedBoxToConfirm();
    if (boxId) {
      this.selectedBoxToConfirm.set(null);
      this.router.navigate(['/reveal'], { state: { boxId } });
      try {
        await this.giftService.selectBox(boxId);
      } catch (err) {
        console.error(err);
      }
    }
  }

  goHome() {
    this.router.navigate(['/home']);
  }
}
