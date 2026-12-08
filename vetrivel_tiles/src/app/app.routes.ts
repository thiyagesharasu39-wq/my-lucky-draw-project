import { Routes } from '@angular/router';
import { adminGuard, authGuard, guestGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: '',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/login/login.component').then(
        (m) => m.LoginComponent
      ),
    title: 'Login | Vetrivel Tiles',
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./layout/main-layout/main-layout.component').then(
        (m) => m.MainLayoutComponent
      ),
    children: [
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then(
            (m) => m.DashboardComponent
          ),
        title: 'Dashboard | Vetrivel Tiles',
      },
      {
        path: 'product-management/categories',
        loadComponent: () =>
          import(
            './features/product-management/categories/product-categories.component'
          ).then((m) => m.ProductCategoriesComponent),
        title: 'Product Category Management | Vetrivel Tiles',
      },
      {
        path: 'product-management/products',
        loadComponent: () =>
          import(
            './features/product-management/products/product-catalogue.component'
          ).then((m) => m.ProductCatalogueComponent),
        title: 'Product Catalogue | Vetrivel Tiles',
      },
      {
        path: 'admin/roles',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/admin/roles/roles.component').then(
            (m) => m.RolesComponent
          ),
        title: 'Roles Management | Vetrivel Tiles',
      },
      {
        path: 'admin/users',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/admin/users/users.component').then(
            (m) => m.UsersComponent
          ),
        title: 'Users Management | Vetrivel Tiles',
      },
    ],
  },
  {
    path: 'login',
    redirectTo: '',
    pathMatch: 'full',
  },
  {
    path: '**',
    redirectTo: '',
  },
];
