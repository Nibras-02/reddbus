import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { I18n } from './i18n';

describe('I18n', () => {
  it('falls back to the English sentence and fills in values', () => {
    const i18n = TestBed.inject(I18n);
    expect(i18n.t('Search buses')).toBe('Search buses');
    expect(i18n.t('{n} seats left', { n: 4 })).toBe('4 seats left');
    expect(i18n.t('{unknown} stays', { n: 4 })).toBe('{unknown} stays');
  });
});
