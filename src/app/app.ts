import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { AccountService } from './services/account.service';

@Component({
  selector: 'app-root',
  templateUrl: './app.html',
  standalone: true,
  imports: [CommonModule, RouterModule],
  styleUrl: './app.css'
})
export class App {
  title = 'Event Management Platform';
  private accountService = inject(AccountService);
  currentUser$ = this.accountService.currentUser$;

  logout(): void {
    this.accountService.logout();
  }
}
