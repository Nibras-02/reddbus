import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TPipe } from '../core/i18n';
import { Empty } from '../shared/ui';

@Component({
  selector: 'app-not-found',
  imports: [Empty, RouterLink, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="wrap page narrow">
    <app-empty icon="route" heading="This stop does not exist" text="The page may have moved, or the link has a mistake.">
      <a routerLink="/" class="btn">{{ 'Go to the start page' | t }}</a>
    </app-empty>
  </div>`,
})
export class NotFoundPage {}
