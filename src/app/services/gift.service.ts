import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { firstValueFrom } from 'rxjs';
import { AuthService } from './auth.service';

export interface GiftBox {
  id: number;
  isOpen: boolean;
  isOpening: boolean;
  result?: string;
  image?: string;
}

export interface ActivityLog {
  userName: string;
  boxId: number;
  result: string;
  openedAt: string;
  screenshot?: string;
}

@Injectable({
  providedIn: 'root'
})
export class GiftService {
  boxes = signal<GiftBox[]>([]);
  activityLogs = signal<ActivityLog[]>([]);
  
  // Default gifts if not configured
  private defaultGifts = [
    'Surprise Gift! 🎉', 'Better Luck Next Time!', 'Amazon Gift Card 💳',
    'Mystery Box 🎁', 'Free Coffee ☕', 'Discount Code 10% 🎫',
    'VIP Ticket 🎟️', 'Try Again 🥺', 'Grand Prize Winner! 🏆', 'Bonus Points 🌟'
  ];

  constructor(
    private authService: AuthService,
    private http: HttpClient
  ) {
    this.loadBoxes();
    this.loadLogs();
  }

  saveWinnerProof(username: string, boxId: number, result: string, screenshot: string): Promise<void> {
    const url = `${environment.backendUrl}/api/winners`;
    const body = { username, boxId, result, screenshot };
    return firstValueFrom(this.http.post<any>(url, body)).then(() => {});
  }

  getWinnerLogs(): Promise<any[]> {
    const url = `${environment.backendUrl}/api/winners`;
    return firstValueFrom(this.http.get<any[]>(url));
  }

  deleteAllWinnerLogs(): Promise<void> {
    const url = `${environment.backendUrl}/api/winners?id=all`;
    return firstValueFrom(this.http.delete<any>(url)).then(() => {
      this.activityLogs.set([]);
    });
  }

  deleteWinnerLog(id: string): Promise<void> {
    const url = `${environment.backendUrl}/api/winners?id=${encodeURIComponent(id)}`;
    return firstValueFrom(this.http.delete<any>(url));
  }

  // --- Admin Methods ---

  async saveAdminConfig(boxCount: number, customPrizes: string[], customImages: string[]): Promise<void> {
    const newBoxesConfig = Array.from({ length: boxCount }, (_, i) => ({
      boxId: i + 1,
      result: customPrizes[i] || this.defaultGifts[i % this.defaultGifts.length],
      image: customImages[i] || ''
    }));

    const url = `${environment.backendUrl}/api/gift-config`;
    try {
      await firstValueFrom(this.http.post(url, newBoxesConfig));
      
      const boxesState: GiftBox[] = newBoxesConfig.map(c => ({
        id: c.boxId,
        isOpen: false,
        isOpening: false,
        result: c.result,
        image: c.image
      }));
      this.boxes.set(boxesState);
      this.saveBoxes();
      
      this.activityLogs.set([]);
      this.saveLogs();
    } catch (err) {
      console.error('Failed to save config to database', err);
      throw new Error('Failed to save configuration to database.');
    }
  }

  // --- User Methods ---

  private loadBoxesPromise: Promise<string | null> | null = null;
  private hasLoadedOnce = false;

  // Call this when a new user logs in to reset box state
  resetBoxState() {
    this.hasLoadedOnce = false;
    this.loadBoxesPromise = null;
    this.boxes.set([]);
    localStorage.removeItem('gift_surprise_boxes');
  }

  // Reveal all boxes for a user who already opened their gift.
  // Re-applies the same Swap Mechanism so the box they clicked
  // shows the predefined prize (not the original content).
  revealAllBoxes(predefinedBoxId?: number, clickedBoxId?: number | null) {
    this.boxes.update(boxes => {
      let updated = [...boxes];

      // Re-apply the swap if the user had a predefined gift assigned
      // and they clicked a different box than their predefined one.
      if (predefinedBoxId && predefinedBoxId > 0 && clickedBoxId && predefinedBoxId !== clickedBoxId) {
        const predefinedBox = updated.find(b => b.id === predefinedBoxId);
        const clickedBox = updated.find(b => b.id === clickedBoxId);

        if (predefinedBox && clickedBox) {
          // Swap: clicked box gets the predefined prize, predefined box gets original clicked prize
          const tempResult = clickedBox.result;
          const tempImage = clickedBox.image;
          clickedBox.result = predefinedBox.result;
          clickedBox.image = predefinedBox.image;
          predefinedBox.result = tempResult;
          predefinedBox.image = tempImage;
        }
      }

      // Mark all boxes as open
      return updated.map(box => ({ ...box, isOpen: true, isOpening: false }));
    });
  }

  loadBoxes(): Promise<string | null> {
    if (this.hasLoadedOnce) {
      return Promise.resolve(null);
    }
    
    if (!this.loadBoxesPromise) {
      this.loadBoxesPromise = this._doLoadBoxes().then(errMsg => {
        if (!errMsg) {
          this.hasLoadedOnce = true;
        }
        this.loadBoxesPromise = null;
        return errMsg;
      });
    }
    return this.loadBoxesPromise;
  }

  private async _doLoadBoxes(): Promise<string | null> {
    const timestamp = new Date().getTime();
    const url = `${environment.backendUrl}/api/gift-config?t=${timestamp}`;
    
    try {
      console.log('Fetching gift config from:', url);
      const config = await firstValueFrom(this.http.get<any[]>(url));
      console.log('API returned config:', config);
      
      let localState: GiftBox[] = [];
      try {
        const savedLocal = localStorage.getItem('gift_surprise_boxes');
        if (savedLocal && savedLocal !== 'null') {
          localState = JSON.parse(savedLocal);
          if (!Array.isArray(localState)) localState = [];
        }
      } catch (e) {
        console.warn('Failed to parse localState', e);
      }

      if (!Array.isArray(config)) {
        return 'API response is not an array';
      }

      // IMPORTANT: Always start with isOpen: false.
      // The opened state belongs to the current live session only.
      // We never persist isOpen from localStorage to avoid showing
      // another user's reveal to a fresh user.
      const mergedBoxes: GiftBox[] = config.map(c => ({
        id: c.boxId,
        isOpen: false,
        isOpening: false,
        result: c.result || 'Unknown Gift',
        image: c.image || ''
      }));

      console.log('Setting boxes to:', mergedBoxes);
      this.boxes.set(mergedBoxes);
      this.saveBoxes();
      return null; // success
    } catch (err: any) {
      console.error('CRITICAL: Failed to load gift config from database!', err);
      return err.message || 'Unknown network error occurred';
    }
  }

  private saveBoxes() {
    const boxesToSave = this.boxes().map(box => ({
      id: box.id,
      isOpen: box.isOpen,
      isOpening: box.isOpening,
      result: box.result
      // 'image' is explicitly omitted to prevent QuotaExceededError
    }));
    try {
      localStorage.setItem('gift_surprise_boxes', JSON.stringify(boxesToSave));
    } catch (e) {
      console.warn('Could not save to localStorage', e);
    }
  }

  private loadLogs() {
    const saved = localStorage.getItem('gift_surprise_logs');
    if (saved) {
      this.activityLogs.set(JSON.parse(saved));
    }
  }

  private saveLogs() {
    localStorage.setItem('gift_surprise_logs', JSON.stringify(this.activityLogs()));
  }

  selectBox(boxId: number): Promise<string> {
    return new Promise((resolve, reject) => {
      const user = this.authService.currentUser();
      
      if (!user) {
        reject('User not logged in');
        return;
      }
      
      if (user.hasOpened) {
        reject('You have already opened a gift!');
        return;
      }

      // Start opening animation state
      this.boxes.update(boxes => boxes.map(b => b.id === boxId ? { ...b, isOpening: true } : b));

      setTimeout(() => {
        // Swap Mechanism: If the user is assigned a predefined gift box, swap it with the one they clicked.
        if (user.predefinedBoxId && user.predefinedBoxId > 0) {
          this.boxes.update(boxes => {
            const predefinedBox = boxes.find(b => b.id === user.predefinedBoxId);
            const clickedBox = boxes.find(b => b.id === boxId);
            
            if (predefinedBox && clickedBox && predefinedBox.id !== clickedBox.id) {
              const tempResult = clickedBox.result;
              const tempImage = clickedBox.image;
              
              clickedBox.result = predefinedBox.result;
              clickedBox.image = predefinedBox.image;
              
              predefinedBox.result = tempResult;
              predefinedBox.image = tempImage;
            }
            return [...boxes];
          });
        }

        // Find what prize was actually assigned to this box (after potential swap)
        const targetBox = this.boxes().find(b => b.id === boxId);
        const result = targetBox?.result || 'Unknown Prize';
        
        const timestamp = new Date().toISOString();

        // Update user state
        this.authService.updateUser({
          selectedBox: boxId,
          hasOpened: true,
          openedAt: timestamp,
          result
        });

        // Add to activity log (the "screenshot" for the admin)
        this.activityLogs.update(logs => [...logs, {
          userName: user.name,
          boxId,
          result,
          openedAt: timestamp
        }]);
        this.saveLogs();

        // Reveal all boxes
        this.boxes.update(boxes => 
          boxes.map(box => ({ ...box, isOpening: false, isOpen: true }))
        );
        this.saveBoxes(); // Persist that these boxes were opened

        resolve(result);
      }, 3000);
    });
  }
}
