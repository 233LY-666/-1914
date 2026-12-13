// Check that every source URL in the event packs actually resolves.
// Run: node check-links.js   (network required)
const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, 'events');
const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^events-\d{4}\.js$/.test(f)) : [];
const urls = new Map();

for (const file of files) {
  const text = fs.readFileSync(path.join(dir, file), 'utf8');
  const re = /'(https?:\/\/[^']+)'/g;
  let m;
  while ((m = re.exec(text))) {
    const url = m[1];
    if (!urls.has(url)) urls.set(url, new Set());
    urls.get(url).add(file);
  }
}

const list = [...urls.keys()];
console.log('distinct urls', list.length);

const CONCURRENCY = 8;
const results = [];
let index = 0;

async function check(url) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    let res = await fetch(url, {
      method: 'HEAD',
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'user-agent': 'jiyuan-1914-linkcheck' },
    });
    if (res.status === 405 || res.status === 403 || res.status === 400) {
      res = await fetch(url, {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
        headers: { 'user-agent': 'jiyuan-1914-linkcheck' },
      });
    }
    clearTimeout(timer);
    return { url, status: res.status, ok: res.status >= 200 && res.status < 400 };
  } catch (error) {
    return { url, status: 0, ok: false, error: String(error.message || error) };
  }
}

async function worker() {
  while (index < list.length) {
    const url = list[index++];
    results.push(await check(url));
  }
}

(async () => {
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  const bad = results.filter((r) => !r.ok);
  console.log('checked', results.length, 'failed', bad.length);
  for (const b of bad.slice(0, 40)) {
    console.log('  BAD', b.status, b.url, b.error || '');
  }
  fs.writeFileSync(path.join(__dirname, 'link-report.json'), JSON.stringify(results, null, 1));
  console.log('report written to link-report.json');
})();
