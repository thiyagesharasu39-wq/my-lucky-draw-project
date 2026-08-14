import { Routes } from '@angular/router';
import { LoginComponent } from './pages/login/login.component';
import { UserHomeComponent } from './pages/user-home/user-home.component';
import { GiftSelectionComponent } from './pages/gift-selection/gift-selection.component';
import { GiftRevealComponent } from './pages/gift-reveal/gift-reveal.component';
import { AdminLayoutComponent } from './pages/admin-layout/admin-layout.component';
import { AdminWinnersComponent } from './pages/admin-winners/admin-winners.component';
import { AdminUsersComponent } from './pages/admin-users/admin-users.component';
import { AdminBoxesComponent } from './pages/admin-boxes/admin-boxes.component';

export const routes: Routes = [
  { path: '', component: LoginComponent },
  { path: 'home', component: UserHomeComponent },
  { path: 'selection', component: GiftSelectionComponent },
  { path: 'reveal', component: GiftRevealComponent },
  { 
    path: 'admin', 
    component: AdminLayoutComponent,
    children: [
      { path: '', redirectTo: 'winners', pathMatch: 'full' },
      { path: 'winners', component: AdminWinnersComponent },
      { path: 'users', component: AdminUsersComponent },
      { path: 'boxes', component: AdminBoxesComponent }
    ]
  },

  { path: '**', redirectTo: '' }
];
