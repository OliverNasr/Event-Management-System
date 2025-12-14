import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CommunicationService, Message } from '../../services/communication.service';
import { EventService, Event } from '../../services/event.service';
import { AccountService } from '../../services/account.service';

@Component({
  selector: 'app-communication',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './communication.component.html',
  styleUrls: ['./communication.component.css']
})
export class CommunicationComponent implements OnInit {
  events: Event[] = [];
  messages: Message[] = [];
  selectedEvent: Event | null = null;

  formData = {
    eventId: '',
    content: '',
    isAnnouncement: false
  };

  constructor(
    private communicationService: CommunicationService,
    private eventService: EventService,
    private accountService: AccountService
  ) {}

  ngOnInit(): void {
    this.eventService.getEvents().subscribe((events: any[]) => {
      this.events = events;
    });

    this.communicationService.messages$.subscribe((messages: Message[]) => {
      if (this.selectedEvent?.id) {
        this.messages = messages.filter(m => m.eventId === this.selectedEvent!.id);
      } else {
        this.messages = messages;
      }
    });
  }

  selectEvent(event: Event): void {
    this.selectedEvent = event;
    this.formData.eventId = event.id || '';
    this.getEventMessages();
  }

  getEventMessages(): void {
    if (this.selectedEvent?.id) {
      this.messages = this.communicationService.getMessagesByEvent(this.selectedEvent.id);
    }
  }

  postMessage(): void {
    if (!this.validateForm()) {
      alert('Please select an event and enter a message');
      return;
    }

    const currentUser = this.accountService.getCurrentUser();
    if (!currentUser) {
      alert('Please login first');
      return;
    }

    const message: Message = {
      eventId: this.formData.eventId,
      sender: currentUser.username,
      content: this.formData.content,
      timestamp: new Date(),
      isAnnouncement: this.formData.isAnnouncement
    };

    this.communicationService.postMessage(message).subscribe({
      next: () => {
        alert('Message posted successfully');
        this.formData.content = '';
      },
      error: (err: any) => alert('Error posting message: ' + err)
    });
  }

  deleteMessage(messageId: string | undefined): void {
    if (!messageId) return;
    if (confirm('Are you sure you want to delete this message?')) {
      this.communicationService.deleteMessage(messageId).subscribe({
        next: () => alert('Message deleted successfully'),
        error: (err: any) => alert('Error deleting message: ' + err)
      });
    }
  }

  private validateForm(): boolean {
    return this.formData.eventId.trim() !== '' &&
           this.formData.content.trim() !== '';
  }
}
