import { Component, OnInit, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService, User } from '../../services/auth.service';
import { GiftService } from '../../services/gift.service';

@Component({
  selector: 'app-gift-reveal',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './gift-reveal.component.html',
  styleUrls: ['./gift-reveal.component.css']
})
export class GiftRevealComponent implements OnInit {
  user: User | null = null;
  animationState: 'idle' | 'shaking' | 'opening' | 'revealed' = 'idle';
  selectedBoxId: number | null = null;

  constructor(
    private authService: AuthService,
    private giftService: GiftService,
    private router: Router
  ) {
    const navigation = this.router.getCurrentNavigation();
    if (navigation?.extras.state) {
      this.selectedBoxId = navigation.extras.state['boxId'];
    }
  }

  boxImage = computed(() => {
    const boxId = this.selectedBoxId || this.user?.selectedBox;
    if (boxId) {
      return this.giftService.boxes().find(b => b.id === boxId)?.image;
    }
    return undefined;
  });

  ngOnInit() {
    this.user = this.authService.currentUser();
    if (!this.user) {
      this.router.navigate(['/']);
      return;
    }

    if (this.user.hasOpened && this.user.result && !this.selectedBoxId) {
      // User has already opened and navigated here normally, just show result
      this.animationState = 'revealed';
    } else if (this.selectedBoxId) {
      // User just selected a box, run animation
      this.startAnimationSequence();
    } else {
       // Should not be here without selection
       this.router.navigate(['/home']);
    }
  }

  startAnimationSequence() {
    this.animationState = 'shaking';
    
    // Simulate shaking for 1.5s
    setTimeout(() => {
      this.animationState = 'opening';
      
      // Simulate opening for 1.5s
      setTimeout(() => {
        // By this time, GiftService should have updated the user with the result
        this.user = this.authService.currentUser();
        this.animationState = 'revealed';
        
        // Wait 500ms for result-card rendering before capturing screenshot
        setTimeout(() => {
          this.captureProofAndSave();
        }, 500);
      }, 1500);
      
    }, 1500);
  }

  async captureProofAndSave() {
    const element = document.querySelector('.result-card') as HTMLElement;
    if (!element) return;

    try {
      const html2canvas = (await import('html2canvas')).default;
      const canvas = await html2canvas(element, {
        backgroundColor: '#0f172a',
        scale: 1.5
      });
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);

      if (this.user) {
        await this.giftService.saveWinnerProof(
          this.user.name,
          this.selectedBoxId || this.user.selectedBox || 0,
          this.user.result || 'Unknown Gift',
          dataUrl
        );
      }
    } catch (err) {
      console.error('Failed to capture proof screenshot', err);
    }
  }

  goHome() {
    this.router.navigate(['/home']);
  }

  goSelection() {
    this.router.navigate(['/selection']);
  }
}
