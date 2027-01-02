import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { WhenPipe } from '../../core/dates';
import { Errors } from '../../core/errors';
import { CountPipe, I18n, LANGUAGES, TPipe, messageSignal } from '../../core/i18n';
import { Languages } from '../../core/languages';
import { Channel, NotificationSettings, Notifications, SettingsChange, Topic } from '../../core/notifications';
import { Icon } from '../../shared/icon';
import { Toasts } from '../../shared/ui';
import { TOPICS } from './labels';

@Component({
  selector: 'app-notification-settings',
  imports: [FormsModule, RouterLink, Icon, TPipe, CountPipe, WhenPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="wrap page narrow stack">
    <a routerLink="/notifications" class="back"><app-icon name="arrow-left" />{{ 'Notifications' | t }}</a>
    <h1>{{ 'Notification settings' | t }}</h1>
    @if (problem()) {
      <p class="problem" role="alert">{{ problem() }}</p>
    }
    @if (settings(); as s) {
      <section class="card">
        <h2>{{ 'How we reach you' | t }}</h2>
        <label class="switch-row">
          <span>
            <strong>{{ 'Email' | t }}</strong>
            <small>{{ 'Offers go to {email}. Ticket messages go to the email you gave for the booking.' | t: { email: s.emailAddress } }}</small>
          </span>
          <input type="checkbox" class="switch" name="email" [checked]="s.email" (change)="save({ email: on($event) })" />
        </label>
        <label class="switch-row">
          <span>
            <strong>{{ 'Push messages' | t }}</strong>
            <small>{{ 'Shown on your computer or phone, even when ReddBus is closed.' | t }}</small>
          </span>
          <input type="checkbox" class="switch" name="push" [checked]="s.push" (change)="save({ push: on($event) })" />
        </label>

        @if (s.push) {
          <div class="device-box">
            @if (!s.pushKey) {
              <p class="note"><app-icon name="info" /><span>{{ 'Push messages are not set up on the server yet.' | t }}</span></p>
            } @else if (support === 'no') {
              <p class="note"><app-icon name="info" /><span>{{ 'This browser cannot receive push messages.' | t }}</span></p>
            } @else if (support === 'home-screen') {
              <p class="note"><app-icon name="info" /><span>{{ 'On an iPhone, first add ReddBus to the Home Screen from the Share menu, then open it from there.' | t }}</span></p>
            } @else if (blocked()) {
              <p class="note bad"><app-icon name="ban" /><span>{{ 'This browser blocks notifications from ReddBus. Allow them with the icon beside the web address, then reload the page.' | t }}</span></p>
            } @else if (!connected()) {
              <button type="button" class="btn" [disabled]="busy()" (click)="enable()">
                <app-icon name="bell-ring" />{{ 'Turn on push on this device' | t }}
              </button>
            }
            @if (s.devices.length) {
              <ul class="devices">
                @for (device of s.devices; track device.id) {
                  <li>
                    <app-icon name="smartphone" />
                    <span>
                      {{ device.name || ('Browser' | t) }}
                      @if (device.endpoint === endpoint()) {
                        <span class="tag good">{{ 'This device' | t }}</span>
                      }
                      <small class="muted">{{ 'Since {date}' | t: { date: (device.since | when: 'date') } }}</small>
                    </span>
                    <button type="button" class="link-btn push" [disabled]="busy()" (click)="remove(device)">{{ 'Remove' | t }}</button>
                  </li>
                }
              </ul>
            }
          </div>
        }
      </section>

      <section class="card">
        <h2>{{ 'What we tell you' | t }}</h2>
        <table class="topics">
          <thead>
            <tr><td></td><th scope="col">{{ 'Email' | t }}</th><th scope="col">{{ 'Push' | t }}</th></tr>
          </thead>
          <tbody>
            @for (topic of topics; track topic.id) {
              @if (topic.id !== 'offer' || s.offers) {
                <tr>
                  <th scope="row">{{ topic.name | t }}<small>{{ topic.text | t }}</small></th>
                  @for (channel of channels; track channel) {
                    <td>
                      <input
                        type="checkbox"
                        [name]="topic.id + '-' + channel"
                        [attr.aria-label]="(topic.name | t) + ', ' + ((channel === 'email' ? 'Email' : 'Push') | t)"
                        [checked]="s.topics[topic.id][channel]"
                        [disabled]="!s[channel]"
                        (change)="saveTopic(topic.id, channel, on($event))"
                      />
                    </td>
                  }
                </tr>
              }
            }
          </tbody>
        </table>
        <p class="muted">{{ 'Everything also stays in your notification history on this website.' | t }}</p>
      </section>

      <section class="card">
        <h2>{{ 'Offers' | t }}</h2>
        <label class="switch-row">
          <span>
            <strong>{{ 'Send me offers' | t }}</strong>
            <small>{{ 'Off unless you want them. You can stop at any time, also with the link in each email.' | t }}</small>
          </span>
          <input type="checkbox" class="switch" name="offers" [checked]="s.offers" (change)="save({ offers: on($event) })" />
        </label>
      </section>

      <section class="card">
        <h2>{{ 'Remind me before the bus leaves' | t }}</h2>
        <div class="row hours">
          @for (hours of s.reminderChoices; track hours) {
            <label class="check">
              <input type="checkbox" [name]="'hours-' + hours" [checked]="s.reminderHours.includes(hours)" (change)="saveHours(hours, on($event))" />
              <span>{{ hours | count: '{n} hour' : '{n} hours' }}</span>
            </label>
          }
        </div>
      </section>

      <section class="card">
        <label class="field">
          <span>{{ 'Language' | t }}</span>
          <select name="language" [ngModel]="i18n.lang()" (ngModelChange)="chooseLanguage($event)">
            @for (language of languageList; track language.code) {
              <option [value]="language.code" [attr.lang]="language.code">{{ language.name }}</option>
            }
          </select>
          <small>{{ 'For the whole website, your emails and push messages, on every device where you log in.' | t }}</small>
        </label>
      </section>

      <section class="card row">
        <span>{{ 'Check that everything reaches you.' | t }}</span>
        <button type="button" class="btn quiet push" [disabled]="busy()" (click)="test()">
          <app-icon name="send" />{{ 'Send a test notification' | t }}
        </button>
      </section>
    } @else if (!problem()) {
      <p class="loading">{{ 'Loading' | t }}</p>
    }
  </div>`,
})
export class NotificationSettingsPage {
  private readonly service = inject(Notifications);
  private readonly errors = inject(Errors);
  private readonly toasts = inject(Toasts);

  private readonly languages = inject(Languages);
  protected readonly i18n = inject(I18n);

  protected readonly languageList = LANGUAGES;
  protected readonly topics = TOPICS;
  protected readonly channels: Channel[] = ['email', 'push'];
  protected readonly support = this.service.pushSupport();
  protected readonly settings = signal<NotificationSettings | null>(null);
  protected readonly endpoint = signal('');
  protected readonly blocked = signal(this.support === 'blocked');
  protected readonly problem = messageSignal();
  protected readonly busy = signal(false);
  protected readonly connected = computed(() =>
    Boolean(this.settings()?.devices.some((device) => device.endpoint === this.endpoint())),
  );

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      this.endpoint.set(await this.service.thisDevice().catch(() => ''));
      this.settings.set(await this.service.settings());
    } catch (error) {
      this.problem.set(this.errors.read(error));
    }
  }

  protected async chooseLanguage(code: string): Promise<void> {
    try {
      await this.languages.choose(code);
      this.toasts.show('Saved');
    } catch (error) {
      this.toasts.fail(error);
    }
  }

  protected on = (event: Event): boolean => (event.target as HTMLInputElement).checked;

  protected async save(change: SettingsChange): Promise<void> {
    try {
      this.settings.set(await this.service.save(change));
      this.toasts.show('Saved');
    } catch (error) {
      this.toasts.fail(error);
      await this.load(); // show again what is really stored
    }
  }

  protected saveTopic(topic: Topic, channel: Channel, value: boolean): void {
    void this.save({ topics: { [topic]: { [channel]: value } } });
  }

  protected saveHours(hours: number, value: boolean): void {
    const chosen = this.settings()!.reminderHours.filter((h) => h !== hours);
    void this.save({ reminderHours: value ? [...chosen, hours] : chosen });
  }

  protected enable(): Promise<void> {
    return this.work(async () => {
      let settings: NotificationSettings | null;
      try {
        settings = await this.service.enablePush(this.settings()!.pushKey);
      } catch (error) {
        // The browser itself could not connect, for example in a private window.
        if (!(error instanceof DOMException)) throw error;
        this.toasts.show('This browser could not turn on push messages. Try a normal window of Chrome, Edge or Firefox.');
        return;
      }
      if (!settings) {
        this.blocked.set(this.service.pushSupport() === 'blocked');
        return;
      }
      this.endpoint.set(await this.service.thisDevice());
      this.settings.set(settings);
      this.toasts.show('This device now receives push messages');
    });
  }

  protected remove(device: { id: string; endpoint: string }): Promise<void> {
    return this.work(async () => {
      const own = device.endpoint === this.endpoint();
      const settings = own ? await this.service.forgetThisDevice() : await this.service.removeDevice(device.id);
      if (own) this.endpoint.set('');
      if (settings) this.settings.set(settings);
    });
  }

  protected test(): Promise<void> {
    return this.work(async () => {
      await this.service.sendTest();
      this.toasts.show('Test sent. Open Notifications to see how it went.');
      await this.service.refresh();
    });
  }

  private async work(task: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    try {
      await task();
    } catch (error) {
      this.toasts.fail(error);
    } finally {
      this.busy.set(false);
    }
  }
}
