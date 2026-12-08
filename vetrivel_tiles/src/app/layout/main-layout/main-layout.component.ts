import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

interface NavItem {
  label: string;
  icon: string;
  route?: string;
  placeholder?: boolean;
  children?: { label: string; route: string; icon: string }[];
}

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './main-layout.component.html',
  styleUrl: './main-layout.component.scss',
})
export class MainLayoutComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly currentUser = this.authService.currentUser;
  readonly sidebarCollapsed = signal(false);
  readonly mobileMenuOpen = signal(false);
  readonly productMenuOpen = signal(true);
  readonly adminMenuOpen = signal(false);

  readonly navItems: NavItem[] = [
    { label: 'Dashboard', icon: 'pi pi-home', route: '/dashboard' },
    {
      label: 'Product Management',
      icon: 'pi pi-box',
      children: [
        {
          label: 'Product Catalogue',
          route: '/product-management/products',
          icon: 'pi pi-th-large',
        },
        {
          label: 'Product Categories',
          route: '/product-management/categories',
          icon: 'pi pi-tags',
        },
      ],
    },
    { label: 'Inventory', icon: 'pi pi-warehouse', placeholder: true },
    { label: 'Purchase', icon: 'pi pi-shopping-cart', placeholder: true },
    { label: 'Sales', icon: 'pi pi-chart-line', placeholder: true },
    { label: 'Reports', icon: 'pi pi-file-pdf', placeholder: true },
    { label: 'Settings', icon: 'pi pi-cog', placeholder: true },
  ];

  toggleSidebar(): void {
    this.sidebarCollapsed.update((v) => !v);
  }

  toggleMobileMenu(): void {
    this.mobileMenuOpen.update((v) => !v);
  }

  closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
  }

  toggleProductMenu(): void {
    this.productMenuOpen.update((v) => !v);
  }

  toggleAdminMenu(): void {
    this.adminMenuOpen.update((v) => !v);
  }

  isProductRouteActive(): boolean {
    return this.router.url.startsWith('/product-management');
  }

  onLogout(): void {
    this.authService.logout(true);
  }
}
