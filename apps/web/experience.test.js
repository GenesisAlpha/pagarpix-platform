import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {parseAmount} from './amount.js';
import {getBrand} from './brand-config.js';
test('integer-cent demo amount, locale decimal syntax and bounds',()=>{assert.equal(parseAmount('25,50'),2550);assert.equal(parseAmount('25.50'),2550);for(const v of ['0','9,99','1e3','5000,01','100.999','-10'])assert.throws(()=>parseAmount(v))});
test('brand and offline demonstration routes',async()=>{const html=await readFile('index.html','utf8'),js=await readFile('experience.js','utf8'),build=await readFile('build.mjs','utf8');const key=html.match(/data-brand="([^"]+)"/)[1];assert.ok(getBrand(key));assert.match(html,/noindex,nofollow/);for(const p of ['login','registo','app','recuperar'])assert.ok(build.includes(p));assert.match(js,/Não introduza dados reais/);assert.doesNotMatch(js,/\bfetch\s*\(|XMLHttpRequest|WebSocket|localStorage|document\.cookie/);assert.ok((await stat('assets/hero.webp')).size<200000)});
test('reduced motion and visibility awareness',async()=>{const css=await readFile('experience.css','utf8'),js=await readFile('motion.js','utf8');assert.match(css,/prefers-reduced-motion/);assert.match(js,/visibilitychange/);assert.match(js,/IntersectionObserver/);assert.match(js,/cancelAnimationFrame/)});
