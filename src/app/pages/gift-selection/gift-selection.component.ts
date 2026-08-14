import { Component, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { GiftService, GiftBox } from '../../services/gift.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-gift-selection',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './gift-selection.component.html',
  styleUrls: ['./gift-selection.component.css']
})
export class GiftSelectionComponent implements OnInit {
  private giftService = inject(GiftService);
  boxes = this.giftService.boxes;
  selectedBoxToConfirm = signal<number | null>(null);
  hasOpened = signal<boolean>(false);
  
  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  ngOnInit() {
    const user = this.authService.currentUser();
    if (!user) {
      this.router.navigate(['/']);
      return;
    }
    
    if (user.hasOpened) {
      this.hasOpened.set(true);
    }
  }

  onBoxClick(boxId: number) {
    if (this.hasOpened()) return; // Prevent clicking if already opened
    this.selectedBoxToConfirm.set(boxId);
  }

  cancelSelection() {
    this.selectedBoxToConfirm.set(null);
  }

  async confirmSelection() {
    const boxId = this.selectedBoxToConfirm();
    if (boxId) {
      this.selectedBoxToConfirm.set(null); // Close modal
      
      // Navigate to reveal screen to show animation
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
