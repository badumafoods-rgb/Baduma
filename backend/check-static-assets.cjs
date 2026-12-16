const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const pages=['index.html','customer/index.html','admin/index.html'];
const missing=[];
for(const page of pages){
 const html=fs.readFileSync(path.join(root,page),'utf8');
 for(const match of html.matchAll(/(?:src|href)=["'](\/[^"'#?]+)(?:\?[^"']*)?["']/g)){
  const urlPath=decodeURIComponent(match[1]);
  if(!fs.existsSync(path.join(root,urlPath.slice(1))))missing.push(`${page} -> ${urlPath}`);
 }
}
assert.deepEqual(missing,[],'Local root-relative assets must exist in the repository');
console.log(`Passed: ${pages.length} entrypoints; every local root-relative script, stylesheet, manifest and icon reference resolves.`);
