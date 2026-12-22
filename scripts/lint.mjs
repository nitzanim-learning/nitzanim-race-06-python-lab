import {readFile, readdir} from 'node:fs/promises';
import hint from 'htmlhint';
const {HTMLHint} = hint;
import stylelint from 'stylelint';
import {Linter} from 'eslint';

const page = await readFile('index.html','utf8');
const htmlRules = {'doctype-first':true,'tag-pair':true,'attr-value-double-quotes':true,'attr-no-duplication':true,'id-unique':true,'src-not-empty':true,'spec-char-escape':true,'alt-require':true};
const cssRules = {'block-no-empty':true,'color-no-invalid-hex':true,'property-no-unknown':[true,{ignoreProperties:['-webkit-touch-callout']}],'selector-pseudo-class-no-unknown':true};
const linter = new Linter();
const jsRules = {'no-unreachable':'error','no-dupe-keys':'error','no-invalid-regexp':'error','no-sparse-arrays':'error','no-constant-binary-expression':'error','no-redeclare':'error'};
let errors = 0;
function report(file, issues) {
  for(const issue of issues) {
    errors++;
    console.error(`${file}:${issue.line || 1}:${issue.col || issue.column || 1} ${issue.message || issue.text}`);
  }
}
report('index.html', HTMLHint.verify(page,htmlRules));
const cssBlocks = [...page.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m,i)=>[`inline-${i+1}.css`,m[1]]);
for(const file of (await readdir('css')).filter(f=>f.endsWith('.css'))) {
  cssBlocks.push([`css/${file}`,await readFile(`css/${file}`,'utf8')]);
}
for(const [name,code] of cssBlocks){
  const result=await stylelint.lint({code,codeFilename:name,config:{rules:cssRules}});
  for(const item of result.results)report(name,[...item.parseErrors,...item.warnings]);
}
const scripts = [...page.matchAll(/<script(?: id="([^"]+)")?>([\s\S]*?)<\/script>/g)].map((m,i)=>[`index.html:${m[1] || i+1}`,m[2]]);
for(const file of ['sw.js','playwright.config.js',...(await readdir('js')).filter(f=>f.endsWith('.js')).map(f=>`js/${f}`),...(await readdir('tests/e2e')).filter(f=>f.endsWith('.js')).map(f=>`tests/e2e/${f}`)]){
  scripts.push([file,await readFile(file,'utf8')]);
}
for(const [name,code] of scripts)report(name,linter.verify(code,{languageOptions:{ecmaVersion:'latest',sourceType:'script'},rules:jsRules}));
if(errors)process.exitCode=1;
else console.log('HTMLHint, Stylelint and ESLint passed.');
