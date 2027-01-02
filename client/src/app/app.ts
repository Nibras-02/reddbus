import { ChangeDetectionStrategy, Component, ElementRef, HostListener, inject, signal, viewChild } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { Auth } from './core/auth';
import { TPipe } from './core/i18n';
import { Notifications } from './core/notifications';
import { Icon } from './shared/icon';
import { LanguageMenu } from './shared/language-menu';
import { Avatar, DialogHost, ToastList } from './shared/ui';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, Avatar, LanguageMenu, ToastList, DialogHost, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="site-header">
      <div class="wrap">
        <a routerLink="/" class="logo" aria-label="ReddBus">
          <img src="favicon.svg" alt="" width="34" height="34" />
          <span>Re<b>dd</b>Bus</span>
        </a>
        <button
          type="button"
          class="icon-btn nav-toggle"
          [attr.aria-expanded]="navOpen()"
          [attr.aria-label]="'Menu' | t"
          (click)="navOpen.set(!navOpen())"
        >
          <app-icon [name]="navOpen() ? 'x' : 'menu'" />
        </button>
        <nav class="site-nav" [class.open]="navOpen()" [attr.aria-label]="'Main' | t">
          <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">
            <app-icon name="bus" />{{ 'Bus tickets' | t }}
          </a>
          <a routerLink="/community" routerLinkActive="active">
            <app-icon name="message-square-text" />{{ 'Community' | t }}
          </a>
          @if (auth.user()) {
            <a routerLink="/trips" routerLinkActive="active"><app-icon name="ticket" />{{ 'My trips' | t }}</a>
          }
          @if (auth.user(); as user) {
            <div class="menu push" #menu>
              <button
                type="button"
                class="menu-button"
                aria-haspopup="true"
                [attr.aria-expanded]="menuOpen()"
                (click)="menuOpen.set(!menuOpen())"
              >
                <app-avatar [name]="user.name" />
                <span>{{ user.name.split(' ')[0] }}</span>
                <app-icon name="chevron-down" />
              </button>
              @if (menuOpen()) {
                <div class="menu-panel">
                  <a [routerLink]="['/u', user.id]"><app-icon name="user" />{{ 'My profile' | t }}</a>
                  <a routerLink="/account"><app-icon name="settings" />{{ 'Account settings' | t }}</a>
                  <a routerLink="/notifications/settings"><app-icon name="bell" />{{ 'Notification settings' | t }}</a>
                  @if (!user.verified) {
                    <a routerLink="/verify"><app-icon name="shield-check" />{{ 'Verify your email' | t }}</a>
                  }
                  @if (auth.isModerator()) {
                    <a routerLink="/moderation"><app-icon name="shield" />{{ 'Moderation' | t }}</a>
                  }
                  @if (auth.isAdmin()) {
                    <a routerLink="/admin"><app-icon name="layout-dashboard" />{{ 'Admin' | t }}</a>
                  }
                  <button type="button" (click)="auth.logout()"><app-icon name="log-out" />{{ 'Log out' | t }}</button>
                </div>
              }
            </div>
          } @else {
            <a routerLink="/login" class="push">{{ 'Log in' | t }}</a>
            <a routerLink="/register" class="btn small">{{ 'Sign up' | t }}</a>
          }
        </nav>
        <app-language-menu />
        @if (auth.user()) {
          <a
            routerLink="/notifications"
            routerLinkActive="active"
            class="icon-btn bell"
            [attr.aria-label]="(notifications.unread() ? 'Notifications, {n} unread' : 'Notifications') | t: { n: notifications.unread() }"
          >
            <app-icon name="bell" />
            @if (notifications.unread(); as unread) {
              <span class="bell-count">{{ unread > 99 ? '99+' : unread }}</span>
            }
          </a>
        }
      </div>
    </header>

    <main><router-outlet /></main>

    <footer class="site-footer">
      <div class="wrap">
        <span>ReddBus</span>
        <span>{{ 'A student project. Buses, tickets and payments are not real.' | t }}</span>
        <a routerLink="/community" class="push">{{ 'Community' | t }}</a>
      </div>
    </footer>

    <app-toasts />
    <app-dialogs />
  `,
})
export class App {
  protected readonly auth = inject(Auth);
  protected readonly notifications = inject(Notifications);
  protected readonly navOpen = signal(false);
  protected readonly menuOpen = signal(false);
  private readonly menu = viewChild<ElementRef<HTMLElement>>('menu');

  constructor() {
    inject(Router)
      .events.pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        this.navOpen.set(false);
        this.menuOpen.set(false);
        void this.notifications.refresh();
      });
  }

  @HostListener('document:click', ['$event'])
  protected closeMenu(event: Event): void {
    if (this.menuOpen() && !this.menu()?.nativeElement.contains(event.target as Node)) this.menuOpen.set(false);
  }

  @HostListener('document:keydown.escape')
  protected escape(): void {
    this.menuOpen.set(false);
  }
}
