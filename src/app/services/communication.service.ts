import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
// @ts-ignore
import initSqlJs from 'sql.js';

export interface Message {
  id?: string;
  eventId: string;
  sender: string;
  content: string;
  timestamp: Date;
  isAnnouncement: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class CommunicationService {
  private messagesSubject = new BehaviorSubject<Message[]>([]);
  public messages$ = this.messagesSubject.asObservable();

  private messages: Message[] = [];
  private db: any;
  private dbReady: Promise<void>;

  constructor() {
    this.dbReady = this.initDB();
  }

  private async initDB(): Promise<void> {
    const SQL = await initSqlJs({
      locateFile: (file: string) => `/sql-wasm.wasm`
    });
    const dbData = localStorage.getItem('communicationsDB');
    if (dbData) {
      this.db = new SQL.Database(new Uint8Array(JSON.parse(dbData)));
    } else {
      this.db = new SQL.Database();
      this.db.run(`
        CREATE TABLE messages (
          id TEXT PRIMARY KEY,
          eventId TEXT,
          sender TEXT,
          content TEXT,
          timestamp TEXT,
          isAnnouncement INTEGER
        )
      `);
    }
    this.loadMessages();
  }

  postMessage(message: Message): Observable<Message> {
    return new Observable(observer => {
      this.dbReady.then(() => {
        const id = Date.now().toString();
        const newMessage = { ...message, id, timestamp: new Date() };
        this.db.run(
          `INSERT INTO messages (id, eventId, sender, content, timestamp, isAnnouncement)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [id, newMessage.eventId, newMessage.sender, newMessage.content, newMessage.timestamp.toISOString(), newMessage.isAnnouncement ? 1 : 0]
        );
        this.saveDB();
        this.loadMessages();
        observer.next(newMessage);
        observer.complete();
      }).catch(err => observer.error(err));
    });
  }

  getMessagesByEvent(eventId: string): Message[] {
    return this.messages.filter(m => m.eventId === eventId);
  }

  postAnnouncement(eventId: string, sender: string, content: string): Observable<Message> {
    const announcement: Message = {
      eventId,
      sender,
      content,
      timestamp: new Date(),
      isAnnouncement: true
    };
    return this.postMessage(announcement);
  }

  deleteMessage(messageId: string): Observable<void> {
    return new Observable(observer => {
      this.dbReady.then(() => {
        this.db.run(`DELETE FROM messages WHERE id=?`, [messageId]);
        this.saveDB();
        this.loadMessages();
        observer.next();
        observer.complete();
      }).catch(err => observer.error(err));
    });
  }

  private saveDB(): void {
    const data = this.db.export();
    const buffer = Array.from(data);
    localStorage.setItem('communicationsDB', JSON.stringify(buffer));
  }

  private loadMessages(): void {
    const result = this.db.exec('SELECT * FROM messages');
    if (result.length > 0) {
      this.messages = result[0].values.map((row: any) => ({
        id: row[0],
        eventId: row[1],
        sender: row[2],
        content: row[3],
        timestamp: new Date(row[4]),
        isAnnouncement: row[5] === 1
      }));
    } else {
      this.messages = [];
    }
    this.messagesSubject.next(this.messages);
  }
}
