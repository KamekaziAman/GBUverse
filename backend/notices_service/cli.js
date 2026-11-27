import { fetchOfficialNotices } from './scraper.js';

async function main() {
  const result = await fetchOfficialNotices();
  process.stdout.write(JSON.stringify(result));
  process.exit(result.ok ? 0 : 1);
}

main();

