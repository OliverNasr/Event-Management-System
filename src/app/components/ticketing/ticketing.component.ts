import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TicketService, Ticket } from '../../services/ticket.service';
import { EventService, Event, TicketType } from '../../services/event.service';
import { AccountService } from '../../services/account.service';
import { ReviewService, Review } from '../../services/review.service';

@Component({
  selector: 'app-ticketing',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './ticketing.component.html',
  styleUrls: ['./ticketing.component.css']
})
export class TicketingComponent implements OnInit {
  events: Event[] = [];
  tickets: Ticket[] = [];
  selectedEvent: Event | null = null;
  currentUserEmail: string | null = null;

  formData = {
    eventId: '',
    attendeeName: '',
    attendeeEmail: '',
    ticketType: '',
    quantity: 1
  };

  reviewForm = {
    eventId: '',
    rating: 5,
    comment: ''
  };

  getSelectedTicketType(): TicketType | undefined {
    return this.selectedEvent?.ticketTypes.find(t => t.name === this.formData.ticketType);
  }

  getPerTicketPrice(): number {
    if (!this.selectedEvent) return 0;
    const base = this.selectedEvent.ticketPrice || 0;
    const tt = this.getSelectedTicketType();
    const modifier = tt?.priceModifier ?? 0;
    const price = base * (1 + (modifier / 100));
    return Math.round(price * 100) / 100;
  }

  getTotalPrice(): number {
    const qty = Math.max(1, this.formData.quantity || 1);
    return Math.round(this.getPerTicketPrice() * qty * 100) / 100;
  }

  constructor(
    private ticketService: TicketService,
    private eventService: EventService,
    private accountService: AccountService,
    private reviewService: ReviewService
  ) {}

  ngOnInit(): void {
    this.eventService.getEvents().subscribe((events: any[]) => {
      this.events = events;
    });

    // Subscribe to tickets and account changes so the view always shows the
    // current user's tickets and updates when tickets change (purchase/cancel)
    this.ticketService.tickets$.subscribe((allTickets: Ticket[]) => {
      if (this.currentUserEmail) {
        this.tickets = allTickets.filter(t => t.attendeeEmail === this.currentUserEmail);
      } else {
        this.tickets = [];
      }
    });

    this.accountService.currentUser$.subscribe(user => {
      this.currentUserEmail = user?.email || null;
      if (this.currentUserEmail) {
        // set form email default and update displayed tickets
        this.formData.attendeeEmail = this.currentUserEmail;
        this.tickets = this.ticketService.getTicketsByAttendee(this.currentUserEmail);
      } else {
        this.tickets = [];
      }
    });
  }

  selectEvent(event: Event): void {
    this.selectedEvent = event;
    this.formData.eventId = event.id || '';
    this.formData.ticketType = event.ticketTypes[0]?.name || '';
  }

  purchaseTicket(): void {
    if (!this.validateForm()) {
      alert('Please fill in all required fields');
      return;
    }

    const ticket: Ticket = {
      eventId: this.formData.eventId,
      attendeeName: this.formData.attendeeName,
      attendeeEmail: this.formData.attendeeEmail,
      ticketType: this.formData.ticketType,
      price: this.getPerTicketPrice(),
      purchaseDate: new Date()
    };

    this.ticketService.purchaseTicket(ticket).subscribe({
      next: () => {
        alert('Ticket purchased successfully');
        this.resetForm();
      },
      error: (err: any) => alert('Error purchasing ticket: ' + err)
    });
  }

  cancelTicket(ticketId: string | undefined): void {
    if (!ticketId) return;
    if (confirm('Are you sure you want to cancel this ticket?')) {
      this.ticketService.cancelTicket(ticketId).subscribe({
        next: () => alert('Ticket cancelled successfully'),
        error: (err: any) => alert('Error cancelling ticket: ' + err)
      });
    }
  }

  getTicketsSold(eventId: string | undefined): number {
    if (!eventId) return 0;
    return this.ticketService.getTicketSalesCount(eventId);
  }

  private validateForm(): boolean {
    return this.formData.eventId.trim() !== '' &&
           this.formData.attendeeName.trim() !== '' &&
           this.formData.attendeeEmail.trim() !== '' &&
           this.formData.ticketType.trim() !== '';
  }

  submitReview(): void {
    const currentUser = this.accountService.getCurrentUser();
    if (!currentUser) {
      alert('Please login to leave a review');
      return;
    }
    if (!this.reviewForm.eventId || !this.reviewForm.comment.trim()) {
      alert('Please select an event and provide a comment');
      return;
    }

    const review: Review = {
      eventId: this.reviewForm.eventId,
      userId: currentUser.id!,
      username: currentUser.username,
      rating: this.reviewForm.rating,
      comment: this.reviewForm.comment
    };

    this.reviewService.addReview(review).subscribe({
      next: () => {
        alert('Review submitted successfully');
        this.reviewForm = { eventId: '', rating: 5, comment: '' };
      },
      error: (err: any) => alert('Error submitting review: ' + err)
    });
  }

  getReviewsForEvent(eventId: string): Review[] {
    return this.reviewService.getReviewsByEvent(eventId);
  }

  getAverageRating(eventId: string): number {
    return this.reviewService.getAverageRating(eventId);
  }

  private resetForm(): void {
    this.formData = {
      eventId: '',
      attendeeName: '',
      attendeeEmail: '',
      ticketType: '',
      quantity: 1
    };
    this.selectedEvent = null;
  }
}
