#!/usr/bin/env node
// Brand art. Until the owner sends files, everything is drawn from the SETTLIX mark in code (the same shapes as
// src/components/site/Mark.tsx). Two modes:
//   node scripts/make-assets.mjs --from "<folder with SETTLIX.png (mark, transparent) and SETTLIX.jpg (logo tile)>"
//     converts the owner's originals (never edited) into public/brand/*.webp, then builds the icons from them;
//   node scripts/make-assets.mjs
//     builds public/brand/*.webp from the drawn mark, then the favicon set and the share image, and prints OG_V for src/lib/seo.ts.
import sharp from "sharp";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const p = (x) => fileURLToPath(new URL(`../${x}`, import.meta.url));
mkdirSync(p("public/brand"), { recursive: true });
const INK = "#0b0b0b";

const markSvg = (fill, size = 1024) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 32 32" fill="${fill}">
  <rect x="3" y="6" width="11" height="3.2" rx="1.6"/><rect x="3" y="14.4" width="17" height="3.2" rx="1.6"/><rect x="3" y="22.8" width="19" height="3.2" rx="1.6"/>
  <circle cx="26" cy="24.4" r="3.4" fill="none" stroke="${fill}" stroke-width="2.2"/></svg>`;
const tileSvg = (size, pad) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" fill="${INK}"/>
  <svg x="${pad}" y="${pad}" width="${size - 2 * pad}" height="${size - 2 * pad}" viewBox="1.5 3.5 30 26" fill="#ffffff">
  <rect x="3" y="6" width="11" height="3.2" rx="1.6"/><rect x="3" y="14.4" width="17" height="3.2" rx="1.6"/><rect x="3" y="22.8" width="19" height="3.2" rx="1.6"/>
  <circle cx="26" cy="24.4" r="3.4" fill="none" stroke="#ffffff" stroke-width="2.2"/></svg></svg>`;

const fromIdx = process.argv.indexOf("--from");
if (fromIdx > 0) {
  const src = process.argv[fromIdx + 1];
  await sharp(`${src}/SETTLIX.png`).ensureAlpha().trim({ threshold: 1 }).resize({ height: 1024 }).webp({ quality: 92, alphaQuality: 100 }).toFile(p("public/brand/settlix-mark.webp"));
  await sharp(`${src}/SETTLIX.jpg`).resize(1024, 1024).webp({ quality: 90 }).toFile(p("public/brand/settlix-logo.webp"));
  console.log("brand .webp written from the owner's files");
} else if (!existsSync(p("public/brand/settlix-logo.webp")) || process.argv.includes("--redraw")) {
  await sharp(Buffer.from(markSvg(INK))).webp({ quality: 92, alphaQuality: 100 }).toFile(p("public/brand/settlix-mark.webp"));
  await sharp(Buffer.from(tileSvg(1024, 200))).webp({ quality: 92 }).toFile(p("public/brand/settlix-logo.webp"));
  console.log("brand .webp drawn from the code mark");
}

const logo = readFileSync(p("public/brand/settlix-logo.webp"));
const { width: LW } = await sharp(logo).metadata();
const cropIcon = (keep) => {
  const side = Math.round(LW * keep);
  const off = Math.round((LW - side) / 2);
  return sharp(logo).extract({ left: off, top: off, width: side, height: side });
};
await cropIcon(0.86).resize(192, 192).png().toFile(p("src/app/icon.png"));
await cropIcon(0.86).resize(180, 180).png().toFile(p("src/app/apple-icon.png"));

// favicon.ico with 16, 32 and 48 px PNG images, cropped tighter (the mark fills most of the square).
const sizes = [16, 32, 48];
const icoSrc = await cropIcon(0.8).png().toBuffer();
const pngs = await Promise.all(sizes.map((s) => sharp(icoSrc).resize(s, s, { kernel: "lanczos3" }).ensureAlpha().png().toBuffer()));
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(0, 0);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(sizes.length, 4);
let offset = head.length;
sizes.forEach((s, i) => {
  const o = 6 + 16 * i;
  head.writeUInt8(s, o);
  head.writeUInt8(s, o + 1);
  head.writeUInt16LE(1, o + 4);
  head.writeUInt16LE(32, o + 6);
  head.writeUInt32LE(pngs[i].length, o + 8);
  head.writeUInt32LE(offset, o + 12);
  offset += pngs[i].length;
});
writeFileSync(p("src/app/favicon.ico"), Buffer.concat([head, ...pngs]));
// Previews for checking the small sizes by eye.
if (process.argv.includes("--preview")) for (const [i, s] of sizes.entries()) writeFileSync(p(`../referensi/recon-ui-1-1/favicon-${s}.png`), pngs[i]);

// Share image 1200x630: a rounded black frame on white (the site's hero), mark + wordmark, the question. No numbers.
const og = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#ffffff"/>
  <rect x="12" y="12" width="1176" height="606" rx="24" fill="${INK}"/>
  <g transform="translate(72 70)"><svg width="72" height="72" viewBox="0 0 32 32" fill="#f5f5f5">
  <rect x="3" y="6" width="11" height="3.2" rx="1.6"/><rect x="3" y="14.4" width="17" height="3.2" rx="1.6"/><rect x="3" y="22.8" width="19" height="3.2" rx="1.6"/>
  <circle cx="26" cy="24.4" r="3.4" fill="none" stroke="#f5f5f5" stroke-width="2.2"/></svg></g>
  <text x="160" y="124" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-size="54" letter-spacing="-1" fill="#f5f5f5">SETTLIX</text>
  <text x="72" y="330" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-size="78" letter-spacing="-2" fill="#f5f5f5">Is your trade posted?</text>
  <text x="72" y="418" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-size="78" letter-spacing="-2" fill="#f5f5f5">Is it final?</text>
  <text x="72" y="540" font-family="Menlo, monospace" font-size="22" fill="#bdbdbd">SEQUENCED  ·  POSTED TO ETHEREUM  ·  FINAL  —  ROBINHOOD CHAIN</text>
  ${Array.from({ length: 16 }, (_, i) => { const a = -90 + 22.5 * i; return `<rect x="1056" y="292" width="${46 + ((i * 37) % 44)}" height="16" fill="none" stroke="#f5f5f5" stroke-opacity="0.5" transform="rotate(${a} 1006 300)" />`; }).join("")}
  <circle cx="1006" cy="300" r="42" fill="none" stroke="#f5f5f5" stroke-opacity="0.6"/>
</svg>`);
await sharp(og).jpeg({ quality: 88 }).toFile(p("src/app/opengraph-image.jpg"));
const v = createHash("sha256").update(readFileSync(p("src/app/opengraph-image.jpg"))).digest("hex").slice(0, 8);
console.log(`assets written; OG_V = "${v}"`);
