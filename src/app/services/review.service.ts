// @ts-ignore
import initSqlJs from 'sql.js';
import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

export interface Review {
  id?: string;
  eventId: string;
  userId: string;
  username: string;
  rating: number;
  comment: string;
  createdDate?: Date;
}

@Injectable({
  providedIn: 'root'
})
export class ReviewService {
  private reviewsSubject = new BehaviorSubject<Review[]>([]);
  public reviews$ = this.reviewsSubject.asObservable();

  private reviews: Review[] = [];
  private db: any;
  private dbReady: Promise<void>;

  constructor() {
    this.dbReady = this.initDB();
  }

  private async initDB(): Promise<void> {
    const SQL = await initSqlJs({
      locateFile: (file: string) => `/sql-wasm.wasm`
    });
    const dbData = localStorage.getItem('reviewsDB');
    if (dbData) {
      this.db = new SQL.Database(new Uint8Array(JSON.parse(dbData)));
    } else {
      this.db = new SQL.Database();
      this.db.run(`
        CREATE TABLE reviews (
          id TEXT PRIMARY KEY,
          eventId TEXT,
          userId TEXT,
          username TEXT,
          rating INTEGER,
          comment TEXT,
          createdDate TEXT
        )
      `);
    }
    this.loadReviews();
  }

  addReview(review: Review): Observable<Review> {
    return new Observable(observer => {
      this.dbReady.then(() => {
        const id = Date.now().toString();
        const newReview = { ...review, id, createdDate: new Date() };
        this.db.run(
          `INSERT INTO reviews (id, eventId, userId, username, rating, comment, createdDate)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [id, newReview.eventId, newReview.userId, newReview.username, newReview.rating, newReview.comment, newReview.createdDate.toISOString()]
        );
        this.saveDB();
        this.loadReviews();
        observer.next(newReview);
        observer.complete();
      }).catch(err => observer.error(err));
    });
  }

  getReviewsByEvent(eventId: string): Review[] {
    return this.reviews.filter(r => r.eventId === eventId);
  }

  getAverageRating(eventId: string): number {
    const eventReviews = this.getReviewsByEvent(eventId);
    if (eventReviews.length === 0) return 0;
    const sum = eventReviews.reduce((acc, r) => acc + r.rating, 0);
    return sum / eventReviews.length;
  }

  private saveDB(): void {
    const data = this.db.export();
    const buffer = Array.from(data);
    localStorage.setItem('reviewsDB', JSON.stringify(buffer));
  }

  private loadReviews(): void {
    const result = this.db.exec('SELECT * FROM reviews');
    if (result.length > 0) {
      this.reviews = result[0].values.map((row: any) => ({
        id: row[0],
        eventId: row[1],
        userId: row[2],
        username: row[3],
        rating: row[4],
        comment: row[5],
        createdDate: new Date(row[6])
      }));
    } else {
      this.reviews = [];
    }
    this.reviewsSubject.next(this.reviews);
  }
}