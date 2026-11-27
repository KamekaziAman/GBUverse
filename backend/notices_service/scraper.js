import axios from 'axios';
import * as cheerio from 'cheerio';

export const GBU_NOTICES_URL = 'https://www.gbu.ac.in/page/notices';
const GBU_BASE_URL = 'https://www.gbu.ac.in';

const MONTHS = {
  jan: '01',
  january: '01',
  feb: '02',
  february: '02',
  mar: '03',
  march: '03',
  apr: '04',
  april: '04',
  may: '05',
  jun: '06',
  june: '06',
  jul: '07',
  july: '07',
  aug: '08',
  august: '08',
  sep: '09',
  sept: '09',
  september: '09',
  oct: '10',
  october: '10',
  nov: '11',
  november: '11',
  dec: '12',
  december: '12',
};

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function parseGbuDate(rawDate) {
  const cleaned = String(rawDate || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return { isoDate: null, formattedDate: '' };

  // Matches "26 Nov 2026" or "6 November 2026" or "26-11-2026" or "26/11/2026"
  const textMatch = cleaned.match(/^(\d{1,2})\s+([A-Za-z]+),?\s+(\d{4})$/);
  if (textMatch) {
    const day = Number.parseInt(textMatch[1], 10);
    const monthNum = MONTHS[textMatch[2].toLowerCase()];
    const year = Number.parseInt(textMatch[3], 10);
    if (monthNum && day >= 1 && day <= 31 && year >= 2000) {
      const dd = String(day).padStart(2, '0');
      const monthIdx = Number.parseInt(monthNum, 10) - 1;
      return {
        isoDate: `${year}-${monthNum}-${dd}`,
        formattedDate: `${day} ${SHORT_MONTHS[monthIdx]} ${year}`,
      };
    }
  }

  const numericMatch = cleaned.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (numericMatch) {
    const day = Number.parseInt(numericMatch[1], 10);
    const month = Number.parseInt(numericMatch[2], 10);
    const year = Number.parseInt(numericMatch[3], 10);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && year >= 2000) {
      const mm = String(month).padStart(2, '0');
      const dd = String(day).padStart(2, '0');
      return {
        isoDate: `${year}-${mm}-${dd}`,
        formattedDate: `${day} ${SHORT_MONTHS[month - 1]} ${year}`,
      };
    }
  }

  return { isoDate: null, formattedDate: cleaned };
}

export function resolveNoticeUrl(href, baseUrl = GBU_BASE_URL) {
  const raw = String(href || '').trim();
  if (!raw) return '';
  const normalized = raw.startsWith('~/') ? `/${raw.slice(2)}` : raw;
  try {
    return new URL(normalized, baseUrl).toString();
  } catch {
    return '';
  }
}

export function inferNoticeCategory(title) {
  const text = String(title || '').toLowerCase();
  if (/\b(exam|examination|back paper|result|date\s*sheet|admit card|re-evaluation|reappear|mse|ese)\b/.test(text)) {
    return 'examination';
  }
  if (/\b(scholarship|fellowship|stipend|fee waiver|financial aid)\b/.test(text)) {
    return 'scholarship';
  }
  if (/\b(hostel|warden|mess|allotment)\b/.test(text)) {
    return 'hostel';
  }
  if (/\b(library|book bank)\b/.test(text)) {
    return 'library';
  }
  if (/\b(admission|counselling|counseling|entrance|merit list)\b/.test(text)) {
    return 'admissions';
  }
  if (/\b(academic|internship|ncc|semester|phd|thesis|convocation|calendar|workshop|seminar|training)\b/.test(text)) {
    return 'academic';
  }
  return 'general';
}

export function parseNoticesHtml(html, sourceUrl = GBU_NOTICES_URL) {
  const $ = cheerio.load(String(html || ''));
  const seen = new Set();
  const notices = [];

  $('table.table tr').each((idx, row) => {
    const cells = $(row).find('td');
    if (cells.length < 2) return;

    const rawDate = $(cells[0]).text().replace(/\s+/g, ' ').trim();
    const linkEl = $(cells[1]).find('a[href]').first();
    const title = (linkEl.length ? linkEl.text() : $(cells[1]).text()).replace(/\s+/g, ' ').trim();
    const href = linkEl.attr('href') || '';
    const documentUrl = resolveNoticeUrl(href, sourceUrl);

    if (!title || !documentUrl) return;

    const dedupeKey = `${documentUrl.toLowerCase()}::${title.toLowerCase()}`;
    if (seen.has(dedupeKey)) return;
    seen.add(dedupeKey);

    const { isoDate, formattedDate } = parseGbuDate(rawDate);
    notices.push({
      title,
      publishedDate: isoDate,
      formattedDate,
      documentUrl,
      sourceUrl,
      category: inferNoticeCategory(title),
      _order: idx,
    });
  });

  notices.sort((a, b) => {
    if (a.publishedDate && b.publishedDate && a.publishedDate !== b.publishedDate) {
      return b.publishedDate.localeCompare(a.publishedDate);
    }
    if (a.publishedDate && !b.publishedDate) return -1;
    if (!a.publishedDate && b.publishedDate) return 1;
    return a._order - b._order;
  });

  return notices.map(({ _order, ...rest }) => rest);
}

export async function fetchOfficialNotices({
  sourceUrl = GBU_NOTICES_URL,
  timeoutMs = 15000,
  httpClient = axios,
} = {}) {
  try {
    const response = await httpClient.get(sourceUrl, {
      timeout: timeoutMs,
      responseType: 'text',
      headers: {
        'User-Agent': 'GBUverse-CampusSync/1.0 (+https://www.gbu.ac.in/page/notices)',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    const notices = parseNoticesHtml(response.data, sourceUrl);
    return {
      ok: true,
      sourceUrl,
      count: notices.length,
      notices,
    };
  } catch (err) {
    return {
      ok: false,
      sourceUrl,
      count: 0,
      notices: [],
      error: err?.message || 'Unable to fetch notices from Gautam Buddha University website.',
    };
  }
}

