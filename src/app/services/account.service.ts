import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
// @ts-ignore
import initSqlJs from 'sql.js';

export interface User {
  id?: string;
  username: string;
  email: string;
  password: string;
  profile?: {
    firstName?: string;
    lastName?: string;
    phone?: string;
    address?: string;
  };
}

@Injectable({
  providedIn: 'root'
})
export class AccountService {
  private currentUserSubject = new BehaviorSubject<User | null>(null);
  public currentUser$ = this.currentUserSubject.asObservable();
  private users: User[] = [];
  private db: any;
  private dbReady: Promise<void>;

  constructor() {
    this.dbReady = this.initDB();
  }

  private async initDB(): Promise<void> {
    try {
      const SQL = await initSqlJs({
        locateFile: (file: string) => `/sql-wasm.wasm`
      });
      const dbData = localStorage.getItem('accountsDB');
      if (dbData) {
        try {
          this.db = new SQL.Database(new Uint8Array(JSON.parse(dbData)));
          // Verify the database has the users table
          const result = this.db.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='users'");
          if (result.length === 0 || result[0].values.length === 0) {
            throw new Error('Database corrupted - missing users table');
          }
        } catch (error) {
          console.warn('Failed to load existing database, creating new one:', error);
          this.db = new SQL.Database();
          this.db.run(`
            CREATE TABLE users (
              id TEXT PRIMARY KEY,
              username TEXT UNIQUE,
              email TEXT,
              password TEXT,
              profile TEXT
            )
          `);
        }
      } else {
        this.db = new SQL.Database();
        this.db.run(`
          CREATE TABLE users (
            id TEXT PRIMARY KEY,
            username TEXT UNIQUE,
            email TEXT,
            password TEXT,
            profile TEXT
          )
        `);
      }
      this.loadUsers();
    } catch (error) {
      console.error('Failed to initialize SQL.js database:', error);
      // Fallback: create an in-memory database without persistence
      console.warn('Using in-memory database - data will not persist');
      this.db = {
        run: () => {},
        exec: () => [],
        export: () => new ArrayBuffer(0)
      } as any;
      this.users = [];
    }
  }

  signup(user: User): Observable<User> {
    return new Observable(observer => {
      this.dbReady.then(() => {
        if (!this.db || typeof this.db.run !== 'function') {
          observer.error('Database not available - please refresh the page');
          observer.complete();
          return;
        }

        const existingUser = this.users.find(u => u.username === user.username);
        if (existingUser) {
          observer.error('Username already exists');
          observer.complete();
          return;
        }

        const id = Date.now().toString();
        const newUser = { ...user, id };
        try {
          this.db.run(
            `INSERT INTO users (id, username, email, password, profile)
             VALUES (?, ?, ?, ?, ?)`,
            [id, newUser.username, newUser.email, newUser.password, JSON.stringify(newUser.profile || {})]
          );
          this.saveDB();
          this.loadUsers();
          observer.next(newUser);
          observer.complete();
        } catch (dbError: any) {
          if (dbError.message && dbError.message.includes('UNIQUE constraint failed')) {
            observer.error('Username already exists');
          } else {
            observer.error('Database error: ' + dbError.message);
          }
          observer.complete();
        }
      }).catch(err => observer.error('Database initialization failed: ' + err.message));
    });
  }

  login(username: string, password: string): Observable<User> {
    return new Observable(observer => {
      this.dbReady.then(() => {
        this.loadUsers();

        if (!username || !username.trim()) {
          observer.error('Username is required');
          observer.complete();
          return;
        }
        if (!password || !password.trim()) {
          observer.error('Password is required');
          observer.complete();
          return;
        }

        const user = this.users.find(u => u.username === username.trim() && u.password === password);
        if (user) {
          this.currentUserSubject.next(user);
          try { localStorage.setItem('currentUser', JSON.stringify(user)); } catch {}
          observer.next(user);
        } else {
          observer.error('Invalid credentials');
        }
        observer.complete();
      }).catch(err => observer.error('Database error: ' + err.message));
    });
  }

  logout(): void {
    this.currentUserSubject.next(null);
    localStorage.removeItem('currentUser');
  }

  updateProfile(profile: any): Observable<User> {
    return new Observable(observer => {
      this.dbReady.then(() => {
        const currentUser = this.currentUserSubject.value;
        if (currentUser) {
          currentUser.profile = profile;
          this.db.run(
            `UPDATE users SET profile=? WHERE id=?`,
            [JSON.stringify(profile), currentUser.id]
          );
          this.saveDB();
          this.loadUsers();
          this.currentUserSubject.next(currentUser);
          observer.next(currentUser);
        } else {
          observer.error('No user logged in');
        }
        observer.complete();
      }).catch(err => observer.error(err));
    });
  }

  getCurrentUser(): User | null {
    return this.currentUserSubject.value;
  }

  userExists(username: string): boolean {
    return this.users.some(u => u.username === username);
  }

  getAllUsers(): User[] {
    return [...this.users];
  }

  private saveDB(): void {
    const data = this.db.export();
    const buffer = Array.from(data);
    localStorage.setItem('accountsDB', JSON.stringify(buffer));
  }

  private loadUsers(): void {
    const result = this.db.exec('SELECT * FROM users');
    if (result.length > 0) {
      this.users = result[0].values.map((row: any) => ({
        id: row[0],
        username: row[1],
        email: row[2],
        password: row[3],
        profile: JSON.parse(row[4] || '{}')
      }));
    } else {
      this.users = [];
    }
  }
}
