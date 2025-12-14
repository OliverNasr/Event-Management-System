import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AccountManagementComponent } from './components/account-management/account-management.component';
import { EventCreationComponent } from './components/event-creation/event-creation.component';
import { TicketingComponent } from './components/ticketing/ticketing.component';
import { PromotionalToolsComponent } from './components/promotional-tools/promotional-tools.component';
import { CommunicationComponent } from './components/communication/communication.component';

const routes: Routes = [
  { path: 'account', component: AccountManagementComponent },
  { path: 'events', component: EventCreationComponent },
  { path: 'tickets', component: TicketingComponent },
  { path: 'promotional', component: PromotionalToolsComponent },
  { path: 'communication', component: CommunicationComponent },
  { path: '', redirectTo: '/account', pathMatch: 'full' }
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule {}