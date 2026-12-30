import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { I18n, Params } from './i18n';

export interface Problem {
  message: string;
  field?: string;
  code?: string;
  status: number;
}

/** Turns a failed request into one sentence in the language of the reader. */
@Injectable({ providedIn: 'root' })
export class Errors {
  private readonly i18n = inject(I18n);

  read(error: unknown): Problem {
    if (error instanceof HttpErrorResponse) {
      const body = error.error as { template?: string; params?: Params; field?: string; code?: string } | null;
      if (body?.template) {
        const params = { ...body.params };
        if (typeof params['label'] === 'string') params['label'] = this.i18n.t(params['label']);
        return {
          message: this.i18n.t(body.template, params),
          field: body.field,
          code: body.code,
          status: error.status,
        };
      }
      return {
        message: this.i18n.t('ReddBus cannot be reached right now. Check your connection and try again.'),
        status: error.status,
      };
    }
    return { message: this.i18n.t('Something went wrong. Please try again.'), status: 0 };
  }
}
