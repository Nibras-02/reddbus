import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import hi from '../i18n/hi';
import ml from '../i18n/ml';
import ta from '../i18n/ta';
import te from '../i18n/te';
import { I18n, messageSignal } from './i18n';

describe('I18n', () => {
  it('falls back to the English sentence and fills in values', () => {
    const i18n = TestBed.inject(I18n);
    expect(i18n.t('Search buses')).toBe('Search buses');
    expect(i18n.t('{n} seats left', { n: 4 })).toBe('4 seats left');
    expect(i18n.t('{unknown} stays', { n: 4 })).toBe('{unknown} stays');
  });

  it('shows English for one missing sentence, and for a language that does not exist', async () => {
    const i18n = TestBed.inject(I18n);
    await i18n.use('ta');
    expect(i18n.t('Search buses')).toBe(ta['Search buses']);
    expect(i18n.t('A sentence without a translation')).toBe('A sentence without a translation');
    await i18n.use('xx');
    expect(i18n.lang()).toBe('en');
    expect(i18n.t('Search buses')).toBe('Search buses');
  });

  it('translates a message that is already on the page', async () => {
    const i18n = TestBed.inject(I18n);
    const problem = messageSignal();
    problem.set(i18n.phrase('{n} seats left', { n: 4 }));
    expect(problem()).toBe('4 seats left');
    await i18n.use('hi');
    expect(problem()).toBe(hi['{n} seats left'].replace('{n}', '4'));
  });

  it('has the same sentences and the same values in every language', () => {
    const values = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
    const sentences = Object.keys(hi);
    expect(sentences.length).toBeGreaterThan(600);
    for (const dictionary of [hi, ta, te, ml]) {
      expect(Object.keys(dictionary)).toEqual(sentences);
      for (const sentence of sentences) {
        expect(dictionary[sentence].trim(), sentence).not.toBe('');
        expect(values(dictionary[sentence]), sentence).toEqual(values(sentence));
      }
    }
  });
});
