import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluatePasswordStrength,
  formatCountdown,
  formatInputWithCommas,
  getServiceDefinition,
  normalizeEmail,
  parsePriceValue,
  sanitizeOtpCode,
  toEnglishDigits,
  validateFullName,
  validateOrderInput,
  validatePasswordPair,
} from './authLogic';

test('converts Persian and Arabic digits to ASCII', () => {
  assert.equal(toEnglishDigits('۰۱۲۳۴۵۶۷۸۹'), '0123456789');
  assert.equal(toEnglishDigits('٠١٢٣٤٥٦٧٨٩'), '0123456789');
});

test('normalizes valid email addresses and rejects invalid ones', () => {
  assert.equal(normalizeEmail('  User@Example.COM '), 'user@example.com');
  assert.equal(normalizeEmail('not-an-email'), null);
  assert.equal(normalizeEmail('user@domain'), null);
  assert.equal(normalizeEmail(''), null);
});

test('sanitizes OTP codes and formats prices with commas', () => {
  assert.equal(sanitizeOtpCode('۱۲-۳۴ab۵۶۷۸'), '123456');
  assert.equal(parsePriceValue('۵٬۵۰۰٬۰۰۰'), 5500000);
  assert.equal(formatInputWithCommas('1250000'), '1,250,000');
});

test('returns correct service prompt and validates order fields', () => {
  assert.equal(getServiceDefinition('bot').promptLabel, 'لطفاً نوع بات خود را وارد کنید');
  assert.equal(getServiceDefinition('website').promptLabel, 'لطفاً نوع سایت خود را وارد کنید');
  assert.equal(
    validateOrderInput({
      projectType: 'ا',
      details: 'توضیحات کامل برای سفارش بات تلگرام',
      priceRaw: '5000000',
      proposedDuration: '۷ روز',
    }),
    'لطفاً نوع پروژه خود را مشخص کنید.',
  );
  assert.equal(
    validateOrderInput({
      projectType: 'بات تلگرام',
      details: 'توضیحات کوتاه',
      priceRaw: '0',
      proposedDuration: '۷ روز',
    }),
    'قیمت پیشنهادی معتبر وارد کنید.',
  );
  assert.equal(
    validateOrderInput({
      projectType: 'بات تلگرام',
      details: 'بات فروشگاهی با پنل مدیریت و اتصال به درگاه پرداخت',
      priceRaw: '5000000',
      proposedDuration: '۷ روز',
    }),
    null,
  );
});

test('evaluates password strength, full name, and countdown', () => {
  assert.equal(evaluatePasswordStrength('').score, 0);
  assert.equal(evaluatePasswordStrength('123456').score, 1);
  assert.equal(evaluatePasswordStrength('atxteam99').score, 2);
  assert.equal(evaluatePasswordStrength('AtxTeam@2026').score, 3);
  assert.equal(validatePasswordPair('12345', '12345'), 'رمز عبور باید حداقل ۶ کاراکتر باشد.');
  assert.equal(validatePasswordPair('123456', '654321'), 'تکرار رمز عبور یکسان نیست.');
  assert.equal(validatePasswordPair('atx12345', 'atx12345'), null);
  assert.equal(validateFullName('ا'), 'نام و نام خانوادگی را وارد کنید.');
  assert.equal(validateFullName('آرش رضایی'), null);
  assert.equal(formatCountdown(65), '01:05');
});
