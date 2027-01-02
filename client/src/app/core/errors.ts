import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { I18n, Params, Phrase } from './i18n';

export interface Problem extends Phrase {
  field?: string;
  code?: string;
  status: number;
}

/** Turns a failed request into one sentence, which follows the language of the reader. */
@Injectable({ providedIn: 'root' })
export class Errors {
  private readonly i18n = inject(I18n);

  read(error: unknown): Problem {
    if (error instanceof HttpErrorResponse) {
      const body = error.error as { template?: string; params?: Params; field?: string; code?: string } | null;
      const { status } = error;
      if (body?.template) return this.problem(body.template, { ...body, status });
      return this.problem('ReddBus cannot be reached right now. Check your connection and try again.', { status });
    }
    return this.problem('Something went wrong. Please try again.', { status: 0 });
  }

  problem(
    template: string,
    { params, field, code, status }: { params?: Params; field?: string; code?: string; status: number },
  ): Problem {
    const { i18n } = this;
    return {
      get message() {
        // The name of a field, such as "Distance", is a text of its own.
        const label = params?.['label'];
        return i18n.t(template, typeof label === 'string' ? { ...params, label: i18n.t(label) } : params);
      },
      field,
      code,
      status,
    };
  }
}
