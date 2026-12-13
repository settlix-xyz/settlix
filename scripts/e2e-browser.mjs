// Browser end-to-end runs (needs playwright and a local Chrome; run from a folder that has playwright).
//   mainnet:  the site built and started normally on :7280 (public endpoints). One-click trace, /tx page, wallet dialog with a
//             fake EIP-6963 MetaMask + Phantom, add chain, navbar chip/menu/disconnect, no overflow 360-1440, /deploy host rule.
//             node e2e-browser.mjs --mainnet
//   anvil:    1. node scripts/rpc-relay.mjs (DoH relay, :49411)  2. anvil --port 7281 --chain-id 4663 --fork-url http://127.0.0.1:49411
//             3. npx tsx scripts/e2e-setup.mts > e2e.json  4. build + start the site with NEXT_PUBLIC_ROBINHOOD_RPC_URL=http://127.0.0.1:7281
//             and NEXT_PUBLIC_SETTLIX_LOCAL_BEACON / NEXT_PUBLIC_SETTLIX_LOCAL_BLOCK from e2e.json (process environment only)
//             5. node e2e-browser.mjs --anvil e2e.json   (record Posted from the wallet, publisher moves finality, record Final)
// Playwright is loaded from PLAYWRIGHT_PATH when set (absolute path to the package), else from node resolution.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const MAINNET = process.argv.includes("--mainnet");
const E = MAINNET ? { wallet: "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65" } : JSON.parse(readFileSync(process.argv.find((a) => a.endsWith(".json")) ?? "e2e.json", "utf8"));
const BASE = process.env.E2E_BASE ?? "http://localhost:7280";
const ANVIL = "http://127.0.0.1:7281";
const results = [];
const ok = (name, cond, detail = "") => {
  results.push([cond ? "PASS" : "FAIL", name, detail]);
  console.log(cond ? "PASS" : "FAIL", name, detail);
};
const rpc = async (method, params = []) => {
  const j = await fetch(ANVIL, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }).then((r) => r.json());
  if (j.error) throw new Error(`anvil ${method}: ${j.error.message}`);
  return j.result;
};

const wallet = (acct) => `(() => {
  const ANVIL = ${JSON.stringify(ANVIL)}; const acct = ${JSON.stringify(acct)};
  let chain = "0x1"; const listeners = {};
  const emit = (ev, v) => (listeners[ev] || []).forEach((f) => f(v));
  const fwd = async (method, params) => { const r = await fetch(ANVIL, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }).then((x) => x.json()); if (r.error) throw Object.assign(new Error(r.error.message), { code: r.error.code, data: r.error.data }); return r.result; };
  const mm = { isMetaMask: true, on(ev, f) { (listeners[ev] = listeners[ev] || []).push(f); }, removeListener() {}, async request({ method, params }) {
    window.__log = window.__log || []; window.__log.push(method);
    if (method === "eth_requestAccounts" || method === "eth_accounts") return [acct];
    if (method === "eth_chainId") return chain;
    if (method === "wallet_switchEthereumChain") { if (params[0].chainId !== "0x1237" || !window.__added) throw Object.assign(new Error("Unrecognized chain"), { code: 4902 }); chain = "0x1237"; emit("chainChanged", chain); return null; }
    if (method === "wallet_addEthereumChain") { window.__added = params[0]; chain = params[0].chainId; emit("chainChanged", chain); return null; }
    if (method === "wallet_revokePermissions") return null;
    if (method === "wallet_getCapabilities") throw Object.assign(new Error("not supported"), { code: 4200 });
    if (method === "eth_sendTransaction") { window.__sent = (window.__sent || 0) + 1; return fwd(method, [{ ...params[0], from: acct }]); }
    return fwd(method, params || []);
  } };
  const ph = { isPhantom: true, on() {}, removeListener() {}, async request() { throw new Error("no"); } };
  const icon = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg'/>";
  const announce = () => {
    window.dispatchEvent(new CustomEvent("eip6963:announceProvider", { detail: Object.freeze({ info: { uuid: "1", name: "MetaMask", icon, rdns: "io.metamask" }, provider: mm }) }));
    window.dispatchEvent(new CustomEvent("eip6963:announceProvider", { detail: Object.freeze({ info: { uuid: "2", name: "Phantom", icon, rdns: "app.phantom" }, provider: ph }) }));
  };
  window.addEventListener("eip6963:requestProvider", announce); announce();
})();`;

const clippedText = (page, root) =>
  page.evaluate((sel) => {
    const out = [];
    for (const rootEl of document.querySelectorAll(sel)) {
      const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const text = n.textContent.trim();
        const el = n.parentElement;
        if (!text || !el || el.closest("[hidden],.sr-only,[aria-hidden=true]")) continue;
        const cs = getComputedStyle(el);
        if (cs.display === "none" || cs.visibility === "hidden") continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        const rects = [...range.getClientRects()].filter((r) => r.width > 0);
        if (!rects.length) continue;
        const box = { l: Math.min(...rects.map((r) => r.left)), r: Math.max(...rects.map((r) => r.right)), t: Math.min(...rects.map((r) => r.top)), b: Math.max(...rects.map((r) => r.bottom)) };
        for (let a = el; a && a !== document.documentElement; a = a.parentElement) {
          const s = getComputedStyle(a);
          if (s.textOverflow === "ellipsis" && a.scrollWidth > a.clientWidth) out.push(`ellipsis "${text.slice(0, 40)}" ${a.scrollWidth}>${a.clientWidth}`);
          const clipX = s.overflowX !== "visible";
          const clipY = s.overflowY !== "visible";
          if (!clipX && !clipY) continue;
          const c = a.getBoundingClientRect();
          const bl = c.left + a.clientLeft;
          const bt = c.top + a.clientTop;
          if ((clipX && (box.l < bl - 1 || box.r > bl + a.clientWidth + 1)) || (clipY && (box.t < bt - 1 || box.b > bt + a.clientHeight + 1)))
            out.push(`clipped "${text.slice(0, 40)}" text ${Math.round(box.l)}-${Math.round(box.r)} box ${Math.round(bl)}-${Math.round(bl + a.clientWidth)} (${a.className || a.tagName})`);
        }
      }
    }
    return [...new Set(out)];
  }, root);


const browser = await chromium.launch({ channel: "chrome" });
async function actor(width = 1280, withWallet = true) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, bypassCSP: !MAINNET });
  if (withWallet) await ctx.addInitScript(wallet(E.wallet));
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("pageerror", e.message));
  return { ctx, page };
}
const visibleConnect = (page) => page.locator("[data-testid=nav-connect]:visible").first();
async function connect(page) {
  await visibleConnect(page).click();
  await page.waitForSelector("[data-testid=wallet-dialog]");
  const phantom = page.locator('[data-testid="wallet-app.phantom"]');
  const phantomOff = (await phantom.count()) > 0 && (await phantom.first().isDisabled());
  await page.locator('[data-testid="wallet-io.metamask"]').click();
  await page.waitForSelector("[data-testid=account-chip]:visible", { timeout: 20000 });
  return phantomOff;
}

if (MAINNET) {
  // 1. One-click trace without a wallet: a recent final transaction, three timestamps, nothing sent.
  {
    const { ctx, page } = await actor(1280, false);
    await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
    const t0 = Date.now();
    await page.click("[data-testid=hero-trace-real]");
    const done = await page.waitForSelector("[data-testid=trace-done]", { timeout: 120000 }).then(() => true, () => false);
    ok("Trace a real tx finishes in the browser, no wallet", done, `${Date.now() - t0} ms`);
    const states = await page.locator("[data-testid=stage-cards] article").evaluateAll((els) => els.map((e) => e.getAttribute("data-state")));
    ok("sequenced, posted and final all read", states.slice(0, 3).every((s) => s === "done"), states.join(","));
    const etherscan = await page.locator("[data-testid=stage-cards] a[href^='https://etherscan.io/tx/0x']").count();
    ok("the Ethereum batch transaction is linked", etherscan === 1);
    const href = await page.locator("[data-testid=trace-done] a").getAttribute("href");
    // 2. The same transaction on its own page, read on the server.
    await page.goto(BASE + href, { waitUntil: "domcontentloaded" });
    ok("/tx page reads final on the server", (await page.locator("[data-testid=tx-result]").getAttribute("data-final")) === "yes", href);
    ok("record panel says the beacon is not deployed", (await page.locator("[data-testid=record-off]").count()) === 1);
    await page.click("[data-testid=recheck]");
    await page.waitForFunction(() => !document.querySelector("[data-testid=recheck]")?.hasAttribute("disabled"), null, { timeout: 90000 });
    const st2 = await page.locator("[data-testid=stage-cards] article").evaluateAll((els) => els.map((e) => e.getAttribute("data-state")));
    ok("browser re-read agrees", st2.slice(0, 3).every((s) => s === "done"), st2.join(","));
    await page.goto(BASE + "/tx/0x" + "0".repeat(63) + "1", { waitUntil: "domcontentloaded" });
    ok("an unknown hash reads as not found", /Not found/.test(await page.locator("h1").first().textContent()));
    ok("no transaction sent by any read", (await page.evaluate(() => window.__sent ?? 0)) === 0);
    await ctx.close();
  }
  // 3. Wallet: Phantom disabled, add chain, chip, menu, disconnect.
  {
    const { ctx, page } = await actor(1280, true);
    await page.goto(BASE + "/board", { waitUntil: "domcontentloaded" });
    const phantomOff = await connect(page);
    ok("Phantom listed and disabled", phantomOff);
    ok("chain added on connect (0x1237)", await page.evaluate(() => Boolean(window.__added && window.__added.chainId === "0x1237")));
    await page.locator("[data-testid=account-chip]:visible").first().click();
    ok("account menu opens", await page.locator("[data-testid=account-menu]").waitFor({ state: "visible", timeout: 5000 }).then(() => true, () => false));
    await page.locator("[data-testid=account-disconnect]").click();
    ok("disconnect returns the Connect button", await visibleConnect(page).isVisible().catch(() => false));
    await ctx.close();
  }
  // 4. Mobile menu.
  {
    const { ctx, page } = await actor(390, false);
    await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
    await page.locator("[data-testid=menu-open]").click();
    ok("mobile menu opens", await page.locator("[data-testid=mobile-menu]").isVisible());
    await page.keyboard.press("Escape");
    ok("Escape closes it", (await page.locator("[data-testid=mobile-menu]").count()) === 0);
    await ctx.close();
  }
  // 5. Fit at 360-1440 before and after connect; no clipped text on main pages.
  for (const w of [360, 390, 768, 1024, 1280, 1440]) {
    const { ctx, page } = await actor(w);
    for (const path of ["/", "/board", "/batches", "/method", "/evidence", "/roadmap", "/token"]) {
      await page.goto(BASE + path, { waitUntil: "domcontentloaded" });
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (over > 0) ok(`no sideways scroll ${path} @${w}`, false, `${over}px`);
      const clip = await clippedText(page, "main");
      if (clip.length) ok(`no clipped text ${path} @${w}`, false, clip.slice(0, 3).join(" | "));
    }
    ok(`all pages fit @${w}`, true);
    if (w === 360 || w === 1440) {
      await page.goto(BASE + "/board", { waitUntil: "domcontentloaded" });
      if (w === 360) {
        await page.locator("[data-testid=menu-open]").click();
        await page.locator("[data-testid=mobile-menu] [data-testid=nav-connect]").click();
        await page.locator('[data-testid="wallet-io.metamask"]').click();
        await page.waitForSelector("[data-testid=mobile-menu] [data-testid=account-chip]", { timeout: 20000 });
        await page.keyboard.press("Escape");
      } else await connect(page);
      const after = await page.evaluate(() => {
        const hs = [...document.querySelectorAll("header, .sx-fixednav")];
        return Math.max(0, ...hs.map((h) => h.scrollWidth - h.clientWidth), document.documentElement.scrollWidth - document.documentElement.clientWidth);
      });
      ok(`header fits after connect @${w}`, after <= 0, `${after}px`);
    }
    await ctx.close();
  }
  // 6. /deploy only on localhost.
  const http = await import("node:http");
  const status = (host) => new Promise((res) => http.get(BASE + "/deploy", host ? { headers: { host } } : {}, (r) => (r.resume(), res(r.statusCode))).on("error", () => res(0)));
  const local = await status(null);
  const pub = await status("settlix.xyz");
  ok("/deploy 200 on localhost, 404 on the public host", local === 200 && pub === 404, `${local}/${pub}`);
} else {
  const snapshot = await rpc("evm_snapshot");
  await rpc("anvil_setBalance", [E.wallet, "0x8ac7230489e80000"]);
  await rpc("anvil_setBalance", [E.publisher, "0x8ac7230489e80000"]);
  await rpc("anvil_impersonateAccount", [E.wallet]);
  try {
  const { ctx, page } = await actor(1280, true);
  await page.goto(BASE + "/batches#beacon", { waitUntil: "domcontentloaded" });
  ok("/batches lists the checkpoint written from real mainnet data", (await page.locator("[data-testid=checkpoints] tbody tr").count()) === 1);
  const phantomOff = await connect(page);
  ok("Phantom disabled, MetaMask connected, chain added", phantomOff && (await page.evaluate(() => window.__added?.chainId === "0x1237")));
  const readStage = async () => {
    await page.fill("[data-testid=record-block-input]", String(E.recordBlock));
    await page.click("[data-testid=record-block-go]");
    await page.waitForFunction(() => /checkpoints put/.test(document.querySelector("[data-testid=record-panel]")?.textContent ?? ""), null, { timeout: 30000 });
    return page.locator("[data-testid=record-panel] p").first().textContent();
  };
  const recordNow = async () => {
    await page.click("[data-testid=record-btn]");
    await page.waitForFunction(() => /Recorded|failed|declined|refused|revert/i.test(document.querySelector("[data-testid=record-status]")?.textContent ?? ""), null, { timeout: 120000 });
    return page.locator("[data-testid=record-status]").textContent();
  };
  const s1 = await readStage();
  ok("before finality the block reads Posted, record none", /at Posted; its record says none/.test(s1), s1);
  const r1 = await recordNow();
  ok("record Posted from the wallet", /Recorded/.test(r1), r1);
  // The publisher moves finality to Ethereum's real finalized block (from e2e-setup), then the same block upgrades to Final.
  const fin = await rpc("eth_sendTransaction", [{ from: E.publisher, to: E.beacon, data: E.finalizeData }]);
  await rpc("eth_getTransactionReceipt", [fin]);
  const s2 = await readStage();
  const expectFinal = E.finalIsAfterCheckpoint;
  ok("after finality the record can move up", expectFinal ? /at Final; its record says Posted/.test(s2) : /at Posted; its record says Posted/.test(s2), s2);
  if (expectFinal) {
    const r2 = await recordNow();
    ok("record Final from the wallet (upgrade, the earlier Posted did not block it)", /Recorded/.test(r2), r2);
    await readStage();
    ok("a third record has nothing new and the button is disabled", await page.locator("[data-testid=record-btn]").isDisabled());
  }
  ok("wallet sent exactly the records", (await page.evaluate(() => window.__sent ?? 0)) === (expectFinal ? 2 : 1));
  await ctx.close();
  } finally {
    // Leave the chain as it was found, even when a step fails.
    const back = await rpc("evm_revert", [snapshot]).catch(() => false);
    if (!back) console.log("note: evm_revert did not apply; restart anvil before the next run");
  }
}

await browser.close();
const fails = results.filter((r) => r[0] === "FAIL").length;
console.log(`\n${results.length - fails} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
