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
        path: 'product-management/attributes',
        loadComponent: () =>
          import(
            './features/product-management/attributes/tile-attributes.component'
          ).then((m) => m.TileAttributesComponent),
        title: 'Tile Attributes | Vetrivel Tiles',
      },
      {
        path: 'product-management/sizes',
        loadComponent: () =>
          import('./features/product-management/sizes/tile-sizes.component').then(
            (m) => m.TileSizesComponent
          ),
        title: 'Tile Sizes | Vetrivel Tiles',
      },
      {
        path: 'product-management/images',
        loadComponent: () =>
          import(
            './features/product-management/images/product-images.component'
          ).then((m) => m.ProductImagesComponent),
        title: 'Product Images | Vetrivel Tiles',
      },
      {
        path: 'product-management/textures',
        loadComponent: () =>
          import(
            './features/product-management/textures/texture-assets.component'
          ).then((m) => m.TextureAssetsComponent),
        title: 'Texture Assets | Vetrivel Tiles',
      },
      {
        path: 'product-management/brands',
        loadComponent: () =>
          import('./features/product-management/brands/brands.component').then(
            (m) => m.BrandsComponent
          ),
        title: 'Brand Management | Vetrivel Tiles',
      },
      {
        path: 'product-management/uoms',
        loadComponent: () =>
          import('./features/product-management/uoms/uoms.component').then(
            (m) => m.UomsComponent
          ),
        title: 'Units of Measurement | Vetrivel Tiles',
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
    path: 'showroom',
    loadComponent: () =>
      import('./features/showroom/home/showroom-home.component').then(
        (m) => m.ShowroomHomeComponent
      ),
    title: 'Digital Showroom | Vetrivel Tiles',
  },
  {
    path: 'showroom/product/:id',
    loadComponent: () =>
      import(
        './features/showroom/product-detail/showroom-product-detail.component'
      ).then((m) => m.ShowroomProductDetailComponent),
    title: 'Tile Details | Vetrivel Tiles Showroom',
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
