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
        label: 'Product Management',
        icon: 'pi pi-box',
        items: [
          [
            {
              label: 'Catalogue & Categories',
              items: [
                {
                  label: 'Product Catalogue',
                  icon: 'pi pi-th-large',
                  command: () =>
                    void this.router.navigate(['/product-management/products']),
                },
                {
                  label: 'Product Categories',
                  icon: 'pi pi-tags',
                  command: () =>
                    void this.router.navigate(['/product-management/categories']),
                },
                {
                  label: 'Tile Attributes',
                  icon: 'pi pi-sliders-h',
                  command: () =>
                    void this.router.navigate(['/product-management/attributes']),
                },
                {
                  label: 'Tile Sizes',
                  icon: 'pi pi-arrows-alt',
                  command: () =>
                    void this.router.navigate(['/product-management/sizes']),
                },
                {
                  label: 'Product Images',
                  icon: 'pi pi-images',
                  command: () =>
                    void this.router.navigate(['/product-management/images']),
                },
                {
                  label: 'Texture Assets',
                  icon: 'pi pi-palette',
                  command: () =>
                    void this.router.navigate(['/product-management/textures']),
                },
                {
                  label: 'Brands',
                  icon: 'pi pi-bookmark',
                  command: () =>
                    void this.router.navigate(['/product-management/brands']),
                },
                {
                  label: 'Units of Measurement',
                  icon: 'pi pi-calculator',
                  command: () =>
                    void this.router.navigate(['/product-management/uoms']),
                },
              ],
            },
          ],
        ],
      },
      {
        label: 'Digital Showroom',
        icon: 'pi pi-desktop',
        command: () => void this.router.navigate(['/showroom']),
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
