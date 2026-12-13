// Re-check only the failures from link-report.json, one at a time with a delay,
// so rate limiting is not mistaken for a dead link.
const fs = require('fs');
const path = require('path');

const report = JSON.parse(fs.readFileSync(path.join(__dirname, 'link-report.json'), 'utf8'));
const bad = report.filter((r) => !r.ok);
console.log('rechecking', bad.length, 'sequentially');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function probe(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'user-agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125 Safari/537.36',
        'accept-language': 'en-US,en;q=0.9',
      },
    });
    clearTimeout(timer);
    return res.status;
  } catch (error) {
    clearTimeout(timer);
    return 0;
  }
}

(async () => {
  const verdict = [];
  for (const item of bad) {
    let status = await probe(item.url);
    if (status === 503 || status === 429) {
      await sleep(4000);
      status = await probe(item.url);
    }
    verdict.push({ url: item.url, status, alive: status >= 200 && status < 400 });
    console.log(status, item.url);
    await sleep(1200);
  }
  const dead = verdict.filter((v) => !v.alive);
  console.log('---');
  console.log('alive after retry', verdict.length - dead.length, 'still failing', dead.length);
  for (const d of dead) console.log('DEAD', d.status, d.url);
  fs.writeFileSync(path.join(__dirname, 'link-recheck.json'), JSON.stringify(verdict, null, 1));
})();
