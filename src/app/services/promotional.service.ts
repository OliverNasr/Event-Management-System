import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
// @ts-ignore
import initSqlJs from 'sql.js';

export interface CampaignMessage {
  id?: string;
  organizer: string;
  targetCategory: string;
  subject: string;
  content: string;
  createdDate: Date;
  sentTo: string[];
}

@Injectable({
  providedIn: 'root'
})
export class PromotionalService {
  private campaignsSubject = new BehaviorSubject<CampaignMessage[]>([]);
  public campaigns$ = this.campaignsSubject.asObservable();

  private campaigns: CampaignMessage[] = [];
  private db: any;
  private dbReady: Promise<void>;

  constructor() {
    this.dbReady = this.initDB();
  }

  private async initDB(): Promise<void> {
    const SQL = await initSqlJs({
      locateFile: (file: string) => `/sql-wasm.wasm`
    });
    const dbData = localStorage.getItem('promotionsDB');
    if (dbData) {
      this.db = new SQL.Database(new Uint8Array(JSON.parse(dbData)));
    } else {
      this.db = new SQL.Database();
      this.db.run(`
        CREATE TABLE campaigns (
          id TEXT PRIMARY KEY,
          organizer TEXT,
          targetCategory TEXT,
          subject TEXT,
          content TEXT,
          createdDate TEXT,
          sentTo TEXT
        )
      `);
    }
    this.loadCampaigns();
  }

  createCampaign(campaign: CampaignMessage): Observable<CampaignMessage> {
    return new Observable(observer => {
      this.dbReady.then(() => {
        const id = Date.now().toString();
        const newCampaign = { ...campaign, id, createdDate: new Date() };
        this.db.run(
          `INSERT INTO campaigns (id, organizer, targetCategory, subject, content, createdDate, sentTo)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [id, newCampaign.organizer, newCampaign.targetCategory, newCampaign.subject, newCampaign.content, newCampaign.createdDate.toISOString(), JSON.stringify(newCampaign.sentTo || [])]
        );
        this.saveDB();
        this.loadCampaigns();
        observer.next(newCampaign);
        observer.complete();
      }).catch(err => observer.error(err));
    });
  }

  getCampaigns(): Observable<CampaignMessage[]> {
    return this.campaigns$;
  }

  getCampaignsByOrganizer(organizer: string): CampaignMessage[] {
    return this.campaigns.filter(c => c.organizer === organizer);
  }

  sendCampaign(campaignId: string, recipients: string[]): Observable<void> {
    return new Observable(observer => {
      this.dbReady.then(() => {
        const campaign = this.campaigns.find(c => c.id === campaignId);
        if (campaign) {
          campaign.sentTo = recipients;
          this.db.run(
            `UPDATE campaigns SET sentTo=? WHERE id=?`,
            [JSON.stringify(recipients), campaignId]
          );
          this.saveDB();
          this.loadCampaigns();
          observer.next();
        } else {
          observer.error('Campaign not found');
        }
        observer.complete();
      }).catch(err => observer.error(err));
    });
  }

  private saveDB(): void {
    const data = this.db.export();
    const buffer = Array.from(data);
    localStorage.setItem('promotionsDB', JSON.stringify(buffer));
  }

  private loadCampaigns(): void {
    const result = this.db.exec('SELECT * FROM campaigns');
    if (result.length > 0) {
      this.campaigns = result[0].values.map((row: any) => ({
        id: row[0],
        organizer: row[1],
        targetCategory: row[2],
        subject: row[3],
        content: row[4],
        createdDate: new Date(row[5]),
        sentTo: JSON.parse(row[6] || '[]')
      }));
    } else {
      this.campaigns = [];
    }
    this.campaignsSubject.next(this.campaigns);
  }
}
