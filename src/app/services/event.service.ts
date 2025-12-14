import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of } from 'rxjs';
// @ts-ignore
import initSqlJs from 'sql.js';

export interface Event {
  id?: string;
  title: string;
  description: string;
  category: string;
  date: Date;
  location: string;
  videoUrl?: string;
  ticketPrice: number;
  ticketTypes: TicketType[];
  createdBy: string;
}

export interface TicketType {
  id?: string;
  name: string;
  quantity: number;
  priceModifier: number;
}

@Injectable({
  providedIn: 'root'
})
export class EventService {
  private eventsSubject = new BehaviorSubject<Event[]>([]);
  public events$ = this.eventsSubject.asObservable();

  private events: Event[] = [];
  private db: any;
  private dbReady: Promise<void>;

  constructor() {
    this.dbReady = this.initDB();
  }

  private async initDB(): Promise<void> {
    const SQL = await initSqlJs({
      locateFile: (file: string) => `/sql-wasm.wasm`
    });
    const dbData = localStorage.getItem('eventsDB');
    if (dbData) {
      this.db = new SQL.Database(new Uint8Array(JSON.parse(dbData)));
    } else {
      this.db = new SQL.Database();
      this.db.run(`
        CREATE TABLE events (
          id TEXT PRIMARY KEY,
          title TEXT,
          description TEXT,
          category TEXT,
          date TEXT,
          location TEXT,
          videoUrl TEXT,
          ticketPrice REAL,
          ticketTypes TEXT,
          createdBy TEXT
        )
      `);
    }
    this.loadEvents();
  }

  createEvent(event: Event): Observable<Event> {
    return new Observable(observer => {
      this.dbReady.then(() => {
        const id = this.generateId();
        const newEvent = { ...event, id };
        this.db.run(
          `INSERT INTO events (id, title, description, category, date, location, videoUrl, ticketPrice, ticketTypes, createdBy)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [id, newEvent.title, newEvent.description, newEvent.category, newEvent.date.toISOString(), newEvent.location, newEvent.videoUrl || '', newEvent.ticketPrice, JSON.stringify(newEvent.ticketTypes), newEvent.createdBy]
        );
        this.saveDB();
        this.loadEvents();
        observer.next(newEvent);
        observer.complete();
      }).catch(err => observer.error(err));
    });
  }

  updateEvent(event: Event): Observable<Event> {
    return new Observable(observer => {
      this.dbReady.then(() => {
        if (!event.id) {
          observer.error('Event ID required');
          observer.complete();
          return;
        }
        this.db.run(
          `UPDATE events SET title=?, description=?, category=?, date=?, location=?, videoUrl=?, ticketPrice=?, ticketTypes=?
           WHERE id=?`,
          [event.title, event.description, event.category, event.date.toISOString(), event.location, event.videoUrl || '', event.ticketPrice, JSON.stringify(event.ticketTypes), event.id]
        );
        this.saveDB();
        this.loadEvents();
        observer.next(event);
        observer.complete();
      }).catch(err => observer.error(err));
    });
  }

  deleteEvent(eventId: string): Observable<void> {
    return new Observable(observer => {
      this.dbReady.then(() => {
        this.db.run(`DELETE FROM events WHERE id=?`, [eventId]);
        this.saveDB();
        this.loadEvents();
        observer.next();
        observer.complete();
      }).catch(err => observer.error(err));
    });
  }

  getEvents(): Observable<Event[]> {
    return of(this.events);
  }

  getEventById(id: string): Event | undefined {
    return this.events.find(e => e.id === id);
  }

  getEventsByCategory(category: string): Event[] {
    return this.events.filter(e => e.category === category);
  }

  private generateId(): string {
    return Date.now().toString() + Math.random().toString(36).substr(2, 9);
  }

  private saveDB(): void {
    const data = this.db.export();
    const buffer = Array.from(data);
    localStorage.setItem('eventsDB', JSON.stringify(buffer));
  }

  private loadEvents(): void {
    const result = this.db.exec('SELECT * FROM events');
    if (result.length > 0) {
      this.events = result[0].values.map((row: any) => ({
        id: row[0],
        title: row[1],
        description: row[2],
        category: row[3],
        date: new Date(row[4]),
        location: row[5],
        videoUrl: row[6],
        ticketPrice: row[7],
        ticketTypes: JSON.parse(row[8]),
        createdBy: row[9]
      }));
    } else {
      this.events = [];
    }
    this.eventsSubject.next(this.events);
  }
}
