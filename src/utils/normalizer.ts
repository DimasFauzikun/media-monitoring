import crypto from 'crypto';

export interface RawMention {
  external_id?: string;
  source?: string;
  title?: string;
  content?: string;
  url?: string;
  author?: string;
  published_at?: any;
  engagement?: any;
}

export interface NormalizedMention {
  external_id: string | null;
  source: string;
  title: string | null;
  content: string | null;
  url: string | null;
  author: string | null;
  published_at: Date | null;
  engagement: number;
  content_hash: string;
}

function stripHtml(text: string | null | undefined): string {
  if (!text) return '';
  return text.replace(/<[^>]*>?/gm, '').trim();
}

function normalizeSource(source: string | null | undefined): string {
  if (!source) return 'Unknown';
  const clean = source.trim().toLowerCase();
  if (clean === 'thestar' || clean === 'the star') return 'The Star';
  if (clean === 'twitter' || clean === 'tw') return 'Twitter';
  if (clean === 'malaysiakini') return 'Malaysiakini';
  if (clean === 'new straits times' || clean === 'nst') return 'New Straits Times';
  if (clean === 'facebook') return 'Facebook';
  if (clean === 'instagram') return 'Instagram';
  
  return clean.replace(/\b\w/g, (char: string) => char.toUpperCase());
}

function parseEngagement(engagement: any): number {
  if (typeof engagement === 'number') return engagement;
  if (typeof engagement === 'string') {
    const parsed = parseInt(engagement.replace(/,/g, ''), 10);
    return isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

function parseDate(publishedAt: any): Date | null {
  if (!publishedAt) return null;

  if (typeof publishedAt === 'number') {
    const timestamp = publishedAt < 10000000000 ? publishedAt * 1000 : publishedAt;
    return new Date(timestamp);
  }

  if (typeof publishedAt === 'string') {
    if (publishedAt.includes('/')) {
      const parts = publishedAt.split('/');
      if (parts.length === 3) {
        const day = parts[0];
        const month = parts[1];
        const year = parts[2];
        return new Date(`${year}-${month}-${day}`);
      }
    }
    const d = new Date(publishedAt);
    return isNaN(d.getTime()) ? null : d;
  }

  return null;
}

export function normalizeMention(raw: RawMention): NormalizedMention {
  const cleanTitle = raw.title ? stripHtml(raw.title) : null;
  const cleanContent = raw.content ? stripHtml(raw.content) : null;
  const cleanSource = normalizeSource(raw.source);
  const cleanUrl = raw.url ? raw.url.trim() : null;

  const titlePart = cleanTitle ? cleanTitle : '';
  const contentPart = cleanContent ? cleanContent : '';
  const uniquePayload = cleanUrl ? cleanUrl : (titlePart + ':' + contentPart);
  const contentHash = crypto.createHash('sha256').update(uniquePayload).digest('hex');

  return {
    external_id: raw.external_id ? raw.external_id : null,
    source: cleanSource,
    title: cleanTitle,
    content: cleanContent,
    url: cleanUrl,
    author: raw.author ? raw.author.trim() : null,
    published_at: parseDate(raw.published_at),
    engagement: parseEngagement(raw.engagement),
    content_hash: contentHash,
  };
}