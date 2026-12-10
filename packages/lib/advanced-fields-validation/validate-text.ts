import type { TTextFieldMeta as TextFieldMeta } from '../types/field-meta';

/**
 * Normalises a sentence for a forgiving comparison: trims, collapses inner whitespace, lowercases,
 * strips diacritics (NFD) and drops trailing punctuation (symbols such as currencies are kept).
 */
export const normalizeExpectedText = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[\p{P}\s]+$/u, '');

export const isExpectedTextValue = (value: string, expectedValue: string): boolean =>
  normalizeExpectedText(value) === normalizeExpectedText(expectedValue);

export const EXPECTED_VALUE_MISMATCH_ERROR = 'Value does not match the expected text';

export const validateTextField = (
  value: string,
  fieldMeta: TextFieldMeta,
  isSigningPage: boolean = false,
): string[] => {
  const errors = [];

  const { characterLimit, readOnly, required, fontSize, expectedValue } = fieldMeta;

  if (required && !value && isSigningPage) {
    errors.push('Value is required');
  }

  if (expectedValue && isSigningPage && !isExpectedTextValue(value, expectedValue)) {
    errors.push(`${EXPECTED_VALUE_MISMATCH_ERROR}: ${expectedValue}`);
  }

  if (characterLimit !== undefined && characterLimit > 0 && value.length > characterLimit) {
    errors.push(`Value length (${value.length}) exceeds the character limit (${characterLimit})`);
  }

  if (readOnly && value.length < 1) {
    errors.push('A read-only field must have text');
  }

  if (readOnly && required) {
    errors.push('A field cannot be both read-only and required');
  }

  if (readOnly && expectedValue) {
    errors.push('A read-only field cannot have an expected value');
  }

  if (expectedValue && characterLimit !== undefined && characterLimit > 0 && expectedValue.length > characterLimit) {
    errors.push(`Expected value length (${expectedValue.length}) exceeds the character limit (${characterLimit})`);
  }

  if (fontSize && (fontSize < 8 || fontSize > 96)) {
    errors.push('Font size must be between 8 and 96.');
  }

  return errors;
};
