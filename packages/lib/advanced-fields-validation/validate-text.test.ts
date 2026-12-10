import { describe, expect, it } from 'vitest';

import type { TTextFieldMeta } from '../types/field-meta';
import { isExpectedTextValue, validateTextField } from './validate-text';

const meta = (overrides: Partial<TTextFieldMeta> = {}): TTextFieldMeta => ({
  type: 'text',
  expectedValue: 'Lu et approuvé',
  ...overrides,
});

describe('validateTextField expectedValue', () => {
  it.each([
    ['exact', 'Lu et approuvé'],
    ['casing', 'LU ET APPROUVÉ'],
    ['casing lower', 'lu et approuvé'],
    ['missing accents', 'lu et approuve'],
    ['repeated spaces', '  Lu   et  approuvé  '],
    ['trailing period', 'lu et approuvé.'],
    ['trailing punctuation mix', 'Lu et approuvé !!'],
  ])('accepts %s on the signing page', (_label, value) => {
    expect(validateTextField(value, meta(), true)).toEqual([]);
  });

  it.each([
    ['missing word', 'lu approuvé'],
    ['extra word', 'lu et bien approuvé'],
    ['different text', 'bon pour accord'],
    ['empty', ''],
  ])('refuses %s on the signing page and restates the sentence', (_label, value) => {
    const errors = validateTextField(value, meta(), true);

    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('Lu et approuvé');
  });

  it('does not enforce expectedValue outside the signing page', () => {
    expect(validateTextField('anything', meta())).toEqual([]);
  });

  it('behaves as before without expectedValue', () => {
    expect(validateTextField('anything', meta({ expectedValue: undefined }), true)).toEqual([]);
    expect(validateTextField('', meta({ expectedValue: undefined, required: true }), true)).toEqual([
      'Value is required',
    ]);
  });

  it('compares leniently via isExpectedTextValue', () => {
    expect(isExpectedTextValue('Lu, et approuvé.', 'Lu, et approuvé')).toBe(true);
    expect(isExpectedTextValue('lu et approuvé', 'Lu et approuvé !')).toBe(true);
  });

  it('keeps meaningful trailing symbols such as currencies', () => {
    expect(isExpectedTextValue('Bon pour accord de 100 €', 'Bon pour accord de 100 €.')).toBe(true);
    expect(isExpectedTextValue('Bon pour accord de 100 $', 'Bon pour accord de 100 €')).toBe(false);
    expect(isExpectedTextValue('Bon pour accord de 100', 'Bon pour accord de 100 €')).toBe(false);
  });

  it('rejects a read-only field that also has an expectedValue', () => {
    const errors = validateTextField('Lu et approuvé', meta({ readOnly: true }));

    expect(errors).toContain('A read-only field cannot have an expected value');
  });

  it('rejects an expectedValue longer than the character limit', () => {
    const errors = validateTextField('', meta({ characterLimit: 5 }));

    expect(errors.some((error) => error.includes('Expected value length'))).toBe(true);
  });
});
