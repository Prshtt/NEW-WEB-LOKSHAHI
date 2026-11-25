export function slugify(text: string): string {
  if (!text) return '';
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{M}\p{N}\s-]/gu, '') // Keep Unicode letters, combining marks (Devanagari matras/virama), and numbers
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function stripHtml(str: string | undefined | null): string {
  if (!str) return '';
  return String(str)
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function truncateText(text: string, maxLength: number): string {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength).trim() + '...';
}

export function calculateReadingTime(text: string): number {
  if (!text) return 1;
  const words = text.trim().split(/\s+/).length;
  const wpm = 180; // Marathi/English reading speed
  return Math.max(1, Math.ceil(words / wpm));
}

export function formatNewsDate(dateString: string, lang: 'mr' | 'en' = 'mr'): string {
  if (!dateString) return '';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return '';

  if (lang === 'mr') {
    const marathiMonths = [
      'जानेवारी', 'फेब्रुवारी', 'मार्च', 'एप्रिल', 'मे', 'जून',
      'जुलै', 'ऑगस्ट', 'सप्टेंबर', 'ऑक्टोबर', 'नोव्हेंबर', 'डिसेंबर'
    ];
    const day = date.getDate();
    const month = marathiMonths[date.getMonth()];
    const year = date.getFullYear();
    const hours = date.getHours();
    const minutes = date.getMinutes().toString().padStart(2, '0');
    const ampm = hours >= 12 ? 'दु.' : 'स.';
    const displayHours = hours % 12 || 12;

    return `${day} ${month} ${year}, ${ampm} ${displayHours}:${minutes}`;
  } else {
    return date.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
}

export interface NewsFilterOptions {
  categorySlug?: string;
  district?: string;
  searchQuery?: string;
  isPublishedOnly?: boolean;
}

export function matchesFilter(
  article: {
    category_slug: string;
    district?: string;
    title_mr: string;
    title_en: string;
    description_mr: string;
    description_en: string;
    tags?: string;
    is_published: number | boolean;
  },
  filters: NewsFilterOptions
): boolean {
  if (filters.isPublishedOnly && !article.is_published) {
    return false;
  }
  if (filters.categorySlug && filters.categorySlug !== 'all' && article.category_slug !== filters.categorySlug) {
    return false;
  }
  if (filters.district && filters.district !== 'all' && article.district !== filters.district) {
    return false;
  }
  if (filters.searchQuery) {
    const q = filters.searchQuery.toLowerCase().trim();
    const haystack = [
      article.title_mr,
      article.title_en,
      article.description_mr,
      article.description_en,
      article.tags || '',
      article.district || ''
    ].join(' ').toLowerCase();

    if (!haystack.includes(q)) {
      return false;
    }
  }
  return true;
}

export function validateNewsInput(input: {
  title_mr?: string;
  title_en?: string;
  content_mr?: string;
  category_slug?: string;
}): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!input.title_mr || input.title_mr.trim().length < 5) {
    errors.push('Marathi title must be at least 5 characters');
  }
  if (!input.title_en || input.title_en.trim().length < 5) {
    errors.push('English title must be at least 5 characters');
  }
  if (!input.content_mr || input.content_mr.trim().length < 10) {
    errors.push('Marathi content must be at least 10 characters');
  }
  if (!input.category_slug || input.category_slug.trim() === '') {
    errors.push('Category is required');
  }
  return { isValid: errors.length === 0, errors };
}
