import { Injectable, signal, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { firstValueFrom } from 'rxjs';

export interface User {
  id: string;
  name: string;
  isLoggedIn: boolean;
  selectedBox: number | null;
  hasOpened: boolean;
  openedAt?: string;
  result?: string;
  isAdmin?: boolean;
  profileImage?: string;
  predefinedBoxId?: number;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  // Using signals for reactive state
  currentUser = signal<User | null>(null);

  constructor(private http: HttpClient) {
    this.loadUserFromStorage();
  }

  async login(name: string, password: string): Promise<boolean> {
    const url = `${environment.backendUrl}/api/login`;
    const body = { username: name, password };
    
    try {
      const response = await firstValueFrom(
        this.http.post<{ 
          message: string; 
          username: string; 
          role: string;
          profileImage?: string;
          hasOpenedToday: boolean;
          boxId: number;
          result: string;
          openedAt: string;
          predefinedBoxId?: number;
        }>(url, body)
      );
      
      const isAdmin = response.role === 'SA';
      const user: User = {
        id: response.username.toLowerCase().replace(/\s+/g, '-'),
        name: response.username,
        isLoggedIn: true,
        selectedBox: response.hasOpenedToday ? response.boxId : null,
        hasOpened: response.hasOpenedToday,
        openedAt: response.hasOpenedToday ? response.openedAt : undefined,
        result: response.hasOpenedToday ? response.result : undefined,
        isAdmin,
        profileImage: response.profileImage || undefined,
        predefinedBoxId: response.predefinedBoxId
      };
      
      this.currentUser.set(user);
      this.saveUserToStorage(user);
      return isAdmin;
    } catch (error: any) {
      console.error('Login failed', error);
      throw new Error(error?.error || 'Invalid credentials or connection issue.');
    }
  }

  async refreshUserStatus(username: string): Promise<void> {
    const url = `${environment.backendUrl}/api/user-status?username=${encodeURIComponent(username)}`;
    try {
      const response = await firstValueFrom(
        this.http.get<{
          username: string;
          role: string;
          hasOpenedToday: boolean;
          boxId: number;
          result: string;
          openedAt: string;
        }>(url)
      );

      const current = this.currentUser();
      if (current && current.name.toLowerCase() === username.toLowerCase()) {
        this.updateUser({
          hasOpened: response.hasOpenedToday,
          selectedBox: response.hasOpenedToday ? response.boxId : null,
          openedAt: response.hasOpenedToday ? response.openedAt : undefined,
          result: response.hasOpenedToday ? response.result : undefined
        });
      }
    } catch (error) {
      console.error('Failed to refresh user status from database', error);
    }
  }

  async addUser(username: string, password: string, role: string, profileImage: string = '', predefinedBoxId: number = 0): Promise<void> {
    const url = `${environment.backendUrl}/api/users`;
    const body = { username, password, role, profileImage, predefinedBoxId };
    
    try {
      await firstValueFrom(
        this.http.post(url, body)
      );
    } catch (error: any) {
      console.error('Failed to add user', error);
      throw new Error(error?.error || 'Failed to add user. User might already exist.');
    }
  }

  async updateUserByAdmin(originalUsername: string, username: string, password?: string, role?: string, profileImage?: string, predefinedBoxId: number = 0): Promise<void> {
    const url = `${environment.backendUrl}/api/users`;
    const body = { originalUsername, username, password, role, profileImage, predefinedBoxId };
    
    try {
      await firstValueFrom(
        this.http.put(url, body)
      );
    } catch (error: any) {
      console.error('Failed to update user', error);
      throw new Error(error?.error || 'Failed to update user.');
    }
  }

  async getUsers(): Promise<any[]> {
    const url = `${environment.backendUrl}/api/users`;
    try {
      return await firstValueFrom(this.http.get<any[]>(url));
    } catch (error: any) {
      console.error('Failed to get users', error);
      throw new Error('Failed to load user list.');
    }
  }

  async deleteUser(username: string): Promise<void> {
    const url = `${environment.backendUrl}/api/users?username=${encodeURIComponent(username)}`;
    try {
      await firstValueFrom(this.http.delete(url));
    } catch (error: any) {
      console.error('Failed to delete user', error);
      throw new Error(error?.error || 'Failed to delete user.');
    }
  }

  logout() {
    this.currentUser.set(null);
    localStorage.removeItem('gift_surprise_user');
  }

  updateUser(updates: Partial<User>) {
    const current = this.currentUser();
    if (current) {
      const updatedUser = { ...current, ...updates };
      this.currentUser.set(updatedUser);
      this.saveUserToStorage(updatedUser);
    }
  }

  private saveUserToStorage(user: User) {
    localStorage.setItem('gift_surprise_user', JSON.stringify(user));
  }

  private loadUserFromStorage() {
    const saved = localStorage.getItem('gift_surprise_user');
    if (saved) {
      try {
        const user = JSON.parse(saved) as User;
        this.currentUser.set(user);
        
        // Check database limit on application startup
        if (user && !user.isAdmin) {
          this.refreshUserStatus(user.name);
        }
      } catch (e) {
        console.error('Failed to parse user from storage', e);
      }
    }
  }
}
