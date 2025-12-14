import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { AccountService, User } from '../../services/account.service';
import { Router } from '@angular/router';

@Component({
  selector: 'app-account-management',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './account-management.component.html',
  styleUrls: ['./account-management.component.css']
})
export class AccountManagementComponent implements OnInit {
  isLoginMode = true;
  currentUser: User | null = null;

  loginForm: FormGroup;
  signupForm: FormGroup;
  profileForm: FormGroup;

  constructor(
    private accountService: AccountService,
    private router: Router,
    private fb: FormBuilder
  ) {
    this.loginForm = this.fb.group({
      username: ['', Validators.required],
      password: ['', Validators.required]
    });

    this.signupForm = this.fb.group({
      username: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', Validators.required],
      firstName: [''],
      lastName: [''],
      phone: [''],
      address: ['']
    }, { validators: this.passwordMatchValidator });

    this.profileForm = this.fb.group({
      firstName: [''],
      lastName: [''],
      phone: [''],
      address: ['']
    });
  }

  ngOnInit(): void {
    this.currentUser = this.accountService.getCurrentUser();
    if (this.currentUser?.profile) {
      this.profileForm.patchValue(this.currentUser.profile);
    }

    // Subscribe to current user changes
    this.accountService.currentUser$.subscribe(user => {
      this.currentUser = user;
      if (user?.profile) {
        this.profileForm.patchValue(user.profile);
      } else {
        this.profileForm.reset();
      }
    });
  }

  passwordMatchValidator(group: FormGroup): { [key: string]: any } | null {
    const password = group.get('password');
    const confirmPassword = group.get('confirmPassword');
    return password && confirmPassword && password.value !== confirmPassword.value
      ? { passwordMismatch: true }
      : null;
  }

  toggleMode(): void {
    this.isLoginMode = !this.isLoginMode;
    this.loginForm.reset();
    this.signupForm.reset();
  }

  login(): void {
    if (this.loginForm.valid) {
      const { username, password } = this.loginForm.value;
      this.accountService.login(username, password).subscribe({
        next: (user: User) => {
          this.currentUser = user;
          this.loginForm.reset();
          this.router.navigate(['/dashboard']);
        },
        error: (err: any) => alert(err)
      });
    }
  }

  signup(): void {
    if (this.signupForm.valid) {
      const formValue = this.signupForm.value;
      const newUser: User = {
        username: formValue.username,
        email: formValue.email,
        password: formValue.password,
        profile: {
          firstName: formValue.firstName,
          lastName: formValue.lastName,
          phone: formValue.phone,
          address: formValue.address
        }
      };

      this.accountService.signup(newUser).subscribe({
        next: (user: User) => {
          alert('Account created successfully');
          this.isLoginMode = true;
          this.signupForm.reset();
        },
        error: (err: any) => alert('Error creating account: ' + err)
      });
    }
  }

  updateProfile(): void {
    if (this.profileForm.valid && this.currentUser) {
      const profile = this.profileForm.value;
      this.accountService.updateProfile(profile).subscribe({
        next: () => alert('Profile updated successfully'),
        error: (err: any) => alert('Error updating profile: ' + err)
      });
    }
  }

  logout(): void {
    this.accountService.logout();
    this.currentUser = null;
    this.loginForm.reset();
    this.signupForm.reset();
    this.profileForm.reset();
    this.router.navigate(['/account']);
  }
}
