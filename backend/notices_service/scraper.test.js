import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseGbuDate,
  resolveNoticeUrl,
  parseNoticesHtml,
  fetchOfficialNotices,
} from './scraper.js';

test('parseGbuDate formats GBU notice dates into ISO and readable format', () => {
  assert.deepEqual(parseGbuDate(' 26 Nov 2026 '), {
    isoDate: '2026-11-26',
    formattedDate: '26 Nov 2026',
  });
  assert.deepEqual(parseGbuDate('03-11-2026'), {
    isoDate: '2026-11-03',
    formattedDate: '3 Nov 2026',
  });
});

test('resolveNoticeUrl resolves relative and tilde paths against gbu.ac.in', () => {
  assert.equal(
    resolveNoticeUrl('/Admissions/DownloadFile?nName=test.pdf'),
    'https://www.gbu.ac.in/Admissions/DownloadFile?nName=test.pdf'
  );
  assert.equal(
    resolveNoticeUrl('~/Content/gbudata/notice.pdf'),
    'https://www.gbu.ac.in/Content/gbudata/notice.pdf'
  );
});

test('parseNoticesHtml extracts, deduplicates, and sorts official notices descending by date', () => {
  const html = `
    <table class="table table-condensed table-striped">
      <tr><th>Date</th><th>Title</th></tr>
      <tr>
        <td> 10 Nov 2026 </td>
        <td><a href="/Admissions/DownloadFile?nName=exam.pdf">Notice regarding Back Paper Examination</a></td>
      </tr>
      <tr>
        <td> 26 Nov 2026 </td>
        <td><a href="/Admissions/DownloadFile?nName=isl.pdf">India Space Lab Winter Internship 2026-27</a></td>
      </tr>
      <tr>
        <td> 26 Nov 2026 </td>
        <td><a href="/Admissions/DownloadFile?nName=isl.pdf">India Space Lab Winter Internship 2026-27</a></td>
      </tr>
    </table>
  `;

  const notices = parseNoticesHtml(html);
  assert.equal(notices.length, 2);
  assert.equal(notices[0].title, 'India Space Lab Winter Internship 2026-27');
  assert.equal(notices[0].publishedDate, '2026-11-26');
  assert.equal(notices[0].formattedDate, '26 Nov 2026');
  assert.equal(notices[0].documentUrl, 'https://www.gbu.ac.in/Admissions/DownloadFile?nName=isl.pdf');
  assert.equal(notices[1].category, 'examination');
});

test('fetchOfficialNotices handles network failure cleanly without throwing', async () => {
  const failingClient = {
    async get() {
      throw new Error('ECONNREFUSED');
    },
  };
  const res = await fetchOfficialNotices({ httpClient: failingClient });
  assert.equal(res.ok, false);
  assert.equal(res.count, 0);
  assert.match(res.error, /ECONNREFUSED/);
});

