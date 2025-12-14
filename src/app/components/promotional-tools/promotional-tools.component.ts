import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PromotionalService, CampaignMessage } from '../../services/promotional.service';
import { EventService, Event } from '../../services/event.service';
import { AccountService } from '../../services/account.service';

@Component({
  selector: 'app-promotional-tools',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './promotional-tools.component.html',
  styleUrls: ['./promotional-tools.component.css']
})
export class PromotionalToolsComponent implements OnInit {
  campaigns: CampaignMessage[] = [];
  events: Event[] = [];

  formData = {
    targetCategory: '',
    subject: '',
    content: ''
  };

  categories = ['Music', 'Sports', 'Technology', 'Arts', 'Business', 'Education', 'Entertainment'];

  constructor(
    private promotionalService: PromotionalService,
    private eventService: EventService,
    private accountService: AccountService
  ) {}

  ngOnInit(): void {
    const currentUser = this.accountService.getCurrentUser();
    if (currentUser) {
      this.promotionalService.getCampaigns().subscribe((campaigns: any[]) => {
        this.campaigns = campaigns.filter((c: any) => c.organizer === currentUser.username);
      });
    }

    this.eventService.getEvents().subscribe((events: any[]) => {
      this.events = events;
    });
  }

  createCampaign(): void {
    if (!this.validateForm()) {
      alert('Please fill in all required fields');
      return;
    }

    const currentUser = this.accountService.getCurrentUser();
    if (!currentUser) {
      alert('Please login first');
      return;
    }

    const campaign: CampaignMessage = {
      organizer: currentUser.username,
      targetCategory: this.formData.targetCategory,
      subject: this.formData.subject,
      content: this.formData.content,
      createdDate: new Date(),
      sentTo: []
    };

    this.promotionalService.createCampaign(campaign).subscribe({
      next: () => {
        alert('Campaign created successfully');
        this.resetForm();
      },
      error: (err: any) => alert('Error creating campaign: ' + err)
    });
  }

  sendCampaign(campaignId: string | undefined): void {
    if (!campaignId) return;

    const targetedUsers = this.events
      .filter(e => e.category === this.formData.targetCategory)
      .map(e => `${e.createdBy}@example.com`);

    if (targetedUsers.length === 0) {
      alert('No users found for this category');
      return;
    }

    this.promotionalService.sendCampaign(campaignId, targetedUsers).subscribe({
      next: () => alert(`Campaign sent to ${targetedUsers.length} users`),
      error: (err: any) => alert('Error sending campaign: ' + err)
    });
  }

  private validateForm(): boolean {
    return this.formData.targetCategory.trim() !== '' &&
           this.formData.subject.trim() !== '' &&
           this.formData.content.trim() !== '';
  }

  private resetForm(): void {
    this.formData = {
      targetCategory: '',
      subject: '',
      content: ''
    };
  }
}
