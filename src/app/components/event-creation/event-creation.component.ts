import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EventService, Event } from '../../services/event.service';
import { AccountService } from '../../services/account.service';
import { ReviewService, Review } from '../../services/review.service';

@Component({
  selector: 'app-event-creation',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './event-creation.component.html',
  styleUrls: ['./event-creation.component.css']
})
export class EventCreationComponent implements OnInit {
  events: Event[] = [];
  isEditing = false;
  currentEvent: Event | null = null;
  
  formData = {
    title: '',
    description: '',
    category: '',
    date: '',
    location: '',
    videoUrl: '',
    ticketPrice: 0,
    ticketTypes: [{ name: 'General Admission', quantity: 100, priceModifier: 0 }]
  };

  categories = ['Music', 'Sports', 'Technology', 'Arts', 'Business', 'Education', 'Entertainment'];

  constructor(
    private eventService: EventService,
    private accountService: AccountService,
    private reviewService: ReviewService
  ) {}

  ngOnInit(): void {
    this.eventService.getEvents().subscribe((events: Event[]) => {
      const currentUser = this.accountService.getCurrentUser();
      if (currentUser) {
        this.events = events.filter((e: Event) => e.createdBy === currentUser.username);
      }
    });
  }

  createEvent(): void {
    const currentUser = this.accountService.getCurrentUser();
    if (!currentUser) {
      alert('Please login first');
      return;
    }

    if (!this.validateForm()) {
      alert('Please fill in all required fields');
      return;
    }

    const newEvent: Event = {
      title: this.formData.title,
      description: this.formData.description,
      category: this.formData.category,
      date: new Date(this.formData.date),
      location: this.formData.location,
      videoUrl: this.formData.videoUrl,
      ticketPrice: this.formData.ticketPrice,
      ticketTypes: this.formData.ticketTypes,
      createdBy: currentUser.username
    };

    this.eventService.createEvent(newEvent).subscribe({
      next: () => {
        alert('Event created successfully');
        this.resetFormData();
      },
      error: (err: any) => alert('Error creating event: ' + err)
    });
  }

  updateEvent(): void {
    if (!this.currentEvent || !this.validateForm()) {
      alert('Please fill in all required fields');
      return;
    }

    const updatedEvent: Event = {
      ...this.currentEvent,
      title: this.formData.title,
      description: this.formData.description,
      category: this.formData.category,
      date: new Date(this.formData.date),
      location: this.formData.location,
      videoUrl: this.formData.videoUrl,
      ticketPrice: this.formData.ticketPrice,
      ticketTypes: this.formData.ticketTypes
    };

    this.eventService.updateEvent(updatedEvent).subscribe({
      next: () => {
        alert('Event updated successfully');
        this.resetFormData();
        this.isEditing = false;
      },
      error: (err: any) => alert('Error updating event: ' + err)
    });
  }

  editEvent(event: Event): void {
    this.currentEvent = event;
    this.isEditing = true;
    this.formData = {
      title: event.title,
      description: event.description,
      category: event.category,
      date: event.date.toString().split('T')[0],
      location: event.location,
      videoUrl: event.videoUrl || '',
      ticketPrice: event.ticketPrice,
      ticketTypes: [...event.ticketTypes]
    };
  }

  deleteEvent(eventId: string | undefined): void {
    if (!eventId) return;
    if (confirm('Are you sure you want to delete this event?')) {
      this.eventService.deleteEvent(eventId).subscribe({
        next: () => alert('Event deleted successfully'),
        error: (err: any) => alert('Error deleting event: ' + err)
      });
    }
  }

  addTicketType(): void {
    this.formData.ticketTypes.push({ name: '', quantity: 0, priceModifier: 0 });
  }

  removeTicketType(index: number): void {
    this.formData.ticketTypes.splice(index, 1);
  }

  private validateForm(): boolean {
    return this.formData.title.trim() !== '' &&
           this.formData.description.trim() !== '' &&
           this.formData.category.trim() !== '' &&
           this.formData.date.trim() !== '' &&
           this.formData.location.trim() !== '' &&
           this.formData.ticketPrice > 0;
  }

  private resetFormData(): void {
    this.formData = {
      title: '',
      description: '',
      category: '',
      date: '',
      location: '',
      videoUrl: '',
      ticketPrice: 0,
      ticketTypes: [{ name: 'General Admission', quantity: 100, priceModifier: 0 }]
    };
    this.currentEvent = null;
    this.isEditing = false;
  }

  getReviewsForEvent(eventId: string): Review[] {
    return this.reviewService.getReviewsByEvent(eventId);
  }

  getAverageRating(eventId: string): number {
    return this.reviewService.getAverageRating(eventId);
  }

  resetForm(): void {
    this.resetFormData();
  }
}
