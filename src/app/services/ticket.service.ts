import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { EventService, Event, TicketType } from './event.service';
// @ts-ignore
import initSqlJs from 'sql.js';

export interface Ticket {
  id?: string;
  eventId: string;
  attendeeName: string;
  attendeeEmail: string;
  ticketType: string;
  purchaseDate: Date;
  price: number;
}

@Injectable({
  providedIn: 'root'
})
export class TicketService {
  private ticketsSubject = new BehaviorSubject<Ticket[]>([]);
  public tickets$ = this.ticketsSubject.asObservable();

  private tickets: Ticket[] = [];
  private db: any;
  private dbReady: Promise<void>;

  constructor(private eventService: EventService) {
    this.dbReady = this.initDB();
  }

  private async initDB(): Promise<void> {
    const SQL = await initSqlJs({
      locateFile: (file: string) => `/sql-wasm.wasm`
    });
    const dbData = localStorage.getItem('ticketsDB');
    if (dbData) {
      this.db = new SQL.Database(new Uint8Array(JSON.parse(dbData)));
    } else {
      this.db = new SQL.Database();
      this.db.run(`
        CREATE TABLE tickets (
          id TEXT PRIMARY KEY,
          eventId TEXT,
          attendeeName TEXT,
          attendeeEmail TEXT,
          ticketType TEXT,
          purchaseDate TEXT,
          price REAL
        )
      `);
    }
    this.loadTickets();
  }

  purchaseTicket(ticket: Ticket): Observable<Ticket> {
    return new Observable(observer => {
      this.dbReady.then(() => {
        const event = this.eventService.getEventById(ticket.eventId);
        if (!event) {
          observer.error('Event not found');
          observer.complete();
          return;
        }

        const ttIndex = event.ticketTypes.findIndex(t => t.name === ticket.ticketType);
        if (ttIndex === -1) {
          observer.error('Ticket type not found');
          observer.complete();
          return;
        }

        const ticketType = event.ticketTypes[ttIndex];
        if (typeof ticketType.quantity === 'number' && ticketType.quantity <= 0) {
          observer.error('Tickets sold out for this type');
          observer.complete();
          return;
        }

        // Decrement available quantity by 1
        const updatedEvent: Event = {
          ...event,
          ticketTypes: event.ticketTypes.map((tt, index) =>
            index === ttIndex ? { ...tt, quantity: (tt.quantity || 0) - 1 } : tt
          )
        };

        this.eventService.updateEvent(updatedEvent).subscribe({
          next: () => {
            const id = Date.now().toString();
            const newTicket: Ticket = { ...ticket, id, purchaseDate: new Date() };
            this.db.run(
              `INSERT INTO tickets (id, eventId, attendeeName, attendeeEmail, ticketType, purchaseDate, price)
               VALUES (?, ?, ?, ?, ?, ?, ?)`,
              [id, newTicket.eventId, newTicket.attendeeName, newTicket.attendeeEmail, newTicket.ticketType, newTicket.purchaseDate.toISOString(), newTicket.price]
            );
            this.saveDB();
            this.loadTickets();
            observer.next(newTicket);
            observer.complete();
          },
          error: (err: any) => {
            observer.error(err);
            observer.complete();
          }
        });
      }).catch(err => observer.error(err));
    });
  }

  getTicketsByEvent(eventId: string): Ticket[] {
    return this.tickets.filter(t => t.eventId === eventId);
  }

  getTicketsByAttendee(email: string): Ticket[] {
    return this.tickets.filter(t => t.attendeeEmail === email);
  }

  getTicketSalesCount(eventId: string): number {
    return this.getTicketsByEvent(eventId).length;
  }

  cancelTicket(ticketId: string): Observable<void> {
    return new Observable(observer => {
      this.dbReady.then(() => {
        this.db.run(`DELETE FROM tickets WHERE id=?`, [ticketId]);
        this.saveDB();
        this.loadTickets();
        observer.next();
        observer.complete();
      }).catch(err => observer.error(err));
    });
  }

  private saveDB(): void {
    const data = this.db.export();
    const buffer = Array.from(data);
    localStorage.setItem('ticketsDB', JSON.stringify(buffer));
  }

  private loadTickets(): void {
    const result = this.db.exec('SELECT * FROM tickets');
    if (result.length > 0) {
      this.tickets = result[0].values.map((row: any) => ({
        id: row[0],
        eventId: row[1],
        attendeeName: row[2],
        attendeeEmail: row[3],
        ticketType: row[4],
        purchaseDate: new Date(row[5]),
        price: row[6]
      }));
    } else {
      this.tickets = [];
    }
    this.ticketsSubject.next(this.tickets);
  }
}
