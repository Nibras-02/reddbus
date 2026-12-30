import { Routes } from '@angular/router';
import { adminGuard, loginGuard, moderatorGuard, verifiedGuard } from './core/auth';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./pages/travel/home').then((m) => m.HomePage) },
  { path: 'search', title: 'Buses', loadComponent: () => import('./pages/travel/search').then((m) => m.SearchPage) },
  { path: 'trip/:id', title: 'Choose seats', loadComponent: () => import('./pages/travel/trip').then((m) => m.TripPage) },
  {
    path: 'pay/:id',
    title: 'Payment',
    canActivate: [loginGuard],
    loadComponent: () => import('./pages/travel/pay').then((m) => m.PayPage),
  },
  {
    path: 'trips',
    title: 'My trips',
    canActivate: [loginGuard],
    loadComponent: () => import('./pages/travel/my-trips').then((m) => m.MyTripsPage),
  },
  {
    path: 'booking/:id',
    title: 'Ticket',
    canActivate: [loginGuard],
    loadComponent: () => import('./pages/travel/booking').then((m) => m.BookingPage),
  },

  { path: 'login', title: 'Log in', loadComponent: () => import('./pages/account/login').then((m) => m.LoginPage) },
  { path: 'register', title: 'Sign up', loadComponent: () => import('./pages/account/register').then((m) => m.RegisterPage) },
  {
    path: 'verify',
    title: 'Verify your email',
    canActivate: [loginGuard],
    loadComponent: () => import('./pages/account/verify').then((m) => m.VerifyPage),
  },
  {
    path: 'forgot-password',
    title: 'Reset password',
    loadComponent: () => import('./pages/account/forgot').then((m) => m.ForgotPage),
  },
  {
    path: 'account',
    title: 'Account settings',
    canActivate: [loginGuard],
    loadComponent: () => import('./pages/account/account').then((m) => m.AccountPage),
  },

  {
    path: 'notifications',
    title: 'Notifications',
    canActivate: [loginGuard],
    loadComponent: () => import('./pages/notifications/history').then((m) => m.NotificationsPage),
  },
  {
    path: 'notifications/settings',
    title: 'Notification settings',
    canActivate: [loginGuard],
    loadComponent: () => import('./pages/notifications/settings').then((m) => m.NotificationSettingsPage),
  },
  {
    path: 'stop-offers',
    title: 'Stop offers',
    loadComponent: () => import('./pages/notifications/stop-offers').then((m) => m.StopOffersPage),
  },

  { path: 'community', title: 'Community', loadComponent: () => import('./pages/community/feed').then((m) => m.FeedPage) },
  { path: 'community/board/:board', title: 'Community', loadComponent: () => import('./pages/community/feed').then((m) => m.FeedPage) },
  {
    path: 'community/new',
    title: 'New post',
    canActivate: [verifiedGuard],
    loadComponent: () => import('./pages/community/editor').then((m) => m.EditorPage),
  },
  {
    path: 'community/edit/:id',
    title: 'Edit post',
    canActivate: [verifiedGuard],
    loadComponent: () => import('./pages/community/editor').then((m) => m.EditorPage),
  },
  { path: 'community/post/:id', title: 'Community', loadComponent: () => import('./pages/community/post').then((m) => m.PostPage) },
  { path: 'u/:id', title: 'Profile', loadComponent: () => import('./pages/community/profile').then((m) => m.ProfilePage) },

  {
    path: 'moderation',
    title: 'Moderation',
    canActivate: [moderatorGuard],
    loadComponent: () => import('./pages/manage/moderation').then((m) => m.ModerationPage),
  },
  {
    path: 'admin',
    title: 'Admin',
    canActivate: [adminGuard],
    loadComponent: () => import('./pages/manage/admin').then((m) => m.AdminPage),
  },
  { path: '**', title: 'Page not found', loadComponent: () => import('./pages/not-found').then((m) => m.NotFoundPage) },
];
