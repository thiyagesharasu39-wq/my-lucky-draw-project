import { CommonModule } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { MegaMenuItem } from 'primeng/api';
import { MegaMenuModule } from 'primeng/megamenu';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, MegaMenuModule],
  templateUrl: './main-layout.component.html',
  styleUrl: './main-layout.component.scss',
})
export class MainLayoutComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly currentUser = this.authService.currentUser;

  readonly menuItems = computed<MegaMenuItem[]>(() => {
    const isAdmin = this.currentUser()?.role === 'admin';

    const items: MegaMenuItem[] = [
      {
        label: 'Dashboard',
        icon: 'pi pi-home',
        command: () => void this.router.navigate(['/dashboard']),
      },
      {
        label: 'Showroom',
        icon: 'pi pi-th-large',
        items: [
          [
            {
              label: 'Catalog & Inventory',
              items: [
                {
                  label: 'Tiles Collection (Overview)',
                  icon: 'pi pi-box',
                  command: () => void this.router.navigate(['/dashboard']),
                },
                {
                  label: 'Sanitary Ware (Overview)',
                  icon: 'pi pi-sliders-h',
                  command: () => void this.router.navigate(['/dashboard']),
                },
              ],
            },
          ],
          [
            {
              label: 'Operations',
              items: [
                {
                  label: 'Showroom Summary',
                  icon: 'pi pi-chart-bar',
                  command: () => void this.router.navigate(['/dashboard']),
                },
              ],
            },
          ],
        ],
      },
    ];

    if (isAdmin) {
      items.push({
        label: 'Admin',
        icon: 'pi pi-shield',
        items: [
          [
            {
              label: 'Access & Identity',
              items: [
                {
                  label: 'Roles',
                  icon: 'pi pi-id-card',
                  command: () => void this.router.navigate(['/admin/roles']),
                },
                {
                  label: 'Users',
                  icon: 'pi pi-users',
                  command: () => void this.router.navigate(['/admin/users']),
                },
              ],
            },
          ],
          [
            {
              label: 'System Control',
              items: [
                {
                  label: 'Dashboard Overview',
                  icon: 'pi pi-compass',
                  command: () => void this.router.navigate(['/dashboard']),
                },
              ],
            },
          ],
        ],
      });
    }

    return items;
  });

  onLogout(): void {
    this.authService.logout(true);
  }
}
