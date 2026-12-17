
import { chromium } from "playwright";
import fs from "fs";
const share = fs.readFileSync("/workspace/launchpad-payload-test/.share-url","utf8").trim();
const B = new URL(share).origin;
const payload = JSON.parse(fs.readFileSync(process.argv[2],"utf8"));
const bronzes = [];
for (const f of payload.floors) for (const s of (f.silvers||[])) for (const b of (s.bronzes||[])) bronzes.push(b.id);
const DOG = /\b(dogs?|puppy|puppies|walks?|walking|walkers?|pets?|beagle|leash|leashes|owners?)\b/i;
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 400, height: 860 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", e => errors.push(String(e).slice(0,200)));
await page.goto(share, { waitUntil: "networkidle" });
const results = [];
async function visit(label, qs) {
  const before = errors.length;
  await page.goto(B + "/test-launchpad-venture?venture=lawn-mowing&draft=latest&" + qs, { waitUntil: "networkidle", timeout: 60000 });
  await page.waitForTimeout(800);
  const text = await page.evaluate(() => document.body.innerText);
  const dog = text.split("\n").filter(l => DOG.test(l) && !/walk-through|walk through/i.test(l)).slice(0,5);
  const bad = /isn't available right now|Application error|Something went wrong/i.test(text);
  results.push({ label, ok: !bad && errors.length === before && text.length > 50, chars: text.length, bad, newErrors: errors.slice(before), dog, head: text.replace(/\s+/g," ").slice(0,140) });
}
await visit("home", "");
for (let n=1;n<=7;n++) await visit("level "+n, "level="+n);
for (const b of bronzes) { const n = b.match(/^l(\d+)/)[1]; await visit("bronze "+b, "level="+n+"&bronze="+b); }
for (let n=1;n<=7;n++) await visit("workbook "+n, "rooftop=1&workbookLevel="+n);
await visit("rooftop", "rooftop=1");
await visit("templates", "rooftop=1&templates=1");
fs.writeFileSync("/workspace/launchpad-payload-test/preview-verify.json", JSON.stringify(results, null, 1));
const fails = results.filter(r => !r.ok), dogs = results.filter(r => r.dog.length);
console.log("visited", results.length, "fails", fails.length, "dogword pages", dogs.length);
for (const r of fails.slice(0,10)) console.log("FAIL", r.label, r.bad, r.newErrors, r.head);
for (const r of dogs.slice(0,15)) console.log("DOG", r.label, JSON.stringify(r.dog));
await browser.close();
