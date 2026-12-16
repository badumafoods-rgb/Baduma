const fs=require('node:fs'),assert=require('node:assert/strict');
const css=fs.readFileSync(require('node:path').join(__dirname,'../design-tokens.css'),'utf8');
for(const [token,value] of [['--bd-green','#164734'],['--bd-yellow','#ffc107'],['--bd-ivory','#f5f0e6'],['--bd-kraft','#c29c6c']])assert.ok(css.includes(`${token}:${value}`),`approved token ${token}`);
assert.match(css,/--bd-shadow-card:/);assert.match(css,/--bd-radius-md:/);assert.match(css,/prefers-reduced-motion/);assert.match(css,/focus-visible/);
for(const file of ['../index.html','../admin/index.html','../customer/index.html'])assert.match(fs.readFileSync(require('node:path').join(__dirname,file),'utf8'),/href="\/design-tokens\.css\?v=22"/,'shared tokens included: '+file);
const sw=fs.readFileSync(require('node:path').join(__dirname,'../sw.js'),'utf8');assert.match(sw,/baduma-customer-shell-v22/);assert.match(sw,/design-tokens\.css\?v=22/);assert.match(sw,/admin\.css\?v=22/);
console.log('Passed: shared design tokens include approved colors, elevation, radius, focus/reduced-motion behavior and all three entrypoints.');
