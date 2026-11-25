import test from 'node:test';
import assert from 'node:assert/strict';
import { slugify, truncateText, calculateReadingTime, formatNewsDate, matchesFilter, validateNewsInput } from './newsUtils';

test('slugify produces valid url-friendly slugs with Marathi and English', () => {
  const enSlug = slugify('Maharashtra Budget 2026: Key Highlights & Updates!');
  assert.equal(enSlug, 'maharashtra-budget-2026-key-highlights-updates');

  const mrSlug = slugify('पुणे मेट्रो स्वारगेट ते कात्रज काम सुरू');
  assert.equal(mrSlug, 'पुणे-मेट्रो-स्वारगेट-ते-कात्रज-काम-सुरू');
});

test('truncateText truncates with ellipsis appropriately', () => {
  assert.equal(truncateText('Hello world', 5), 'Hello...');
  assert.equal(truncateText('Short', 10), 'Short');
});

test('calculateReadingTime returns sensible positive integers', () => {
  assert.equal(calculateReadingTime(''), 1);
  const words = Array(360).fill('word').join(' ');
  assert.equal(calculateReadingTime(words), 2);
});

test('formatNewsDate formats dates for mr and en', () => {
  const dateStr = '2026-10-30T10:30:00Z';
  const mr = formatNewsDate(dateStr, 'mr');
  assert.ok(mr.includes('२०२६') || mr.includes('2026') || mr.includes('ऑक्टोबर'));

  const en = formatNewsDate(dateStr, 'en');
  assert.ok(en.includes('2026') || en.includes('Oct'));
});

test('matchesFilter accurately filters articles', () => {
  const article = {
    category_slug: 'politics',
    district: 'पुणे',
    title_mr: 'पुणे जिल्ह्यातील राजकीय घडामोडी',
    title_en: 'Political updates in Pune district',
    description_mr: 'सविस्तर बातमी',
    description_en: 'Detailed news',
    tags: 'पुणे, राजकारण',
    is_published: 1,
  };

  assert.equal(matchesFilter(article, { categorySlug: 'politics' }), true);
  assert.equal(matchesFilter(article, { categorySlug: 'sports' }), false);
  assert.equal(matchesFilter(article, { district: 'पुणे' }), true);
  assert.equal(matchesFilter(article, { district: 'मुंबई' }), false);
  assert.equal(matchesFilter(article, { searchQuery: 'राजकीय' }), true);
  assert.equal(matchesFilter(article, { searchQuery: 'cricket' }), false);
});

test('validateNewsInput enforces required fields', () => {
  const invalid = validateNewsInput({});
  assert.equal(invalid.isValid, false);
  assert.ok(invalid.errors.length >= 3);

  const valid = validateNewsInput({
    title_mr: 'मराठी शीर्षक बातमी',
    title_en: 'Valid English Title Headline',
    content_mr: 'सविस्तर बातमी मजकूर येथे दिला आहे.',
    category_slug: 'maharashtra'
  });
  assert.equal(valid.isValid, true);
  assert.equal(valid.errors.length, 0);
});
