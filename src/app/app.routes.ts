import { Routes } from '@angular/router';
import { LoginComponent } from './pages/login/login.component';
import { UserHomeComponent } from './pages/user-home/user-home.component';
import { GiftSelectionComponent } from './pages/gift-selection/gift-selection.component';
import { GiftRevealComponent } from './pages/gift-reveal/gift-reveal.component';
import { AdminDashboardComponent } from './pages/admin-dashboard/admin-dashboard.component';
import { AdminSettingsComponent } from './pages/admin-settings/admin-settings.component';

export const routes: Routes = [
  { path: '', component: LoginComponent },
  { path: 'home', component: UserHomeComponent },
  { path: 'selection', component: GiftSelectionComponent },
  { path: 'reveal', component: GiftRevealComponent },
  { path: 'admin', component: AdminDashboardComponent },
  { path: 'admin/settings', component: AdminSettingsComponent },
  { path: '**', redirectTo: '' }
];
