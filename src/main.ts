import { bootstrapApplication } from '@angular/platform-browser';
import { importProvidersFrom } from '@angular/core';
import { HttpClientModule } from '@angular/common/http';
import { App } from './app/app';
import { provideRouter, Routes } from '@angular/router';

const routes: Routes = [
  { path: 'account', loadComponent: () => import('./app/components/account-management/account-management.component').then(m => m.AccountManagementComponent) },
  { path: 'events', loadComponent: () => import('./app/components/event-creation/event-creation.component').then(m => m.EventCreationComponent) },
  { path: 'tickets', loadComponent: () => import('./app/components/ticketing/ticketing.component').then(m => m.TicketingComponent) },
  { path: 'promotional', loadComponent: () => import('./app/components/promotional-tools/promotional-tools.component').then(m => m.PromotionalToolsComponent) },
  { path: 'communication', loadComponent: () => import('./app/components/communication/communication.component').then(m => m.CommunicationComponent) },
  { path: '', redirectTo: '/account', pathMatch: 'full' }
];

bootstrapApplication(App, {
  providers: [
    provideRouter(routes),
    importProvidersFrom(HttpClientModule)
  ]
})
  .catch(err => console.error(err));
