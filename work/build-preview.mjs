// SPDX-License-Identifier: AGPL-3.0-only
// Packs SuperSgdk's fixture and runtime. No changes to the desktop bundle.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {Script} from 'node:vm';
import {createHash} from 'node:crypto';
const read = file=>readFile(new URL('liquid-src/'+file, import.meta.url),'utf8');
const [page,css,app,js,notice,license] = await Promise.all(['web/index.html','web/style.css','web/app.js','dist/codex-glass.runtime.js','NOTICE','LICENSE'].map(read));
const sha = createHash('sha256').update(js).digest('hex');
const source = 'https://github.com/SuperSgdk/codex-liquid-glass/tree/a03a8d059f97668955a09766ca8cee8f2d6f1ce8';
const runtime = js.replace(/  var native = location.protocol[^\n]+\n  var fixture = [^\n]+\n  if \(!native && !fixture\)[^\n]+/,
  '  if (!(location.protocol === "file:" || (location.protocol === "http:" && location.hostname === "127.0.0.1")) || !document.body.hasAttribute("data-codex-glass-fixture")) throw new Error("Local demo only.");')
  .replaceAll('codex.glass.skin.v1','codex.glass.preview.v1');
if(!runtime.includes('Local demo only.') || !runtime.includes('codex.glass.preview.v1')) throw new Error('Unexpected build');
const extraCss = `
:root{color-scheme:dark}
html[data-codex-glass-scheme=light]{color-scheme:light}
html:not([data-codex-glass]){
  --app-color-text-foreground:#e3e5e9; --app-color-text-secondary:#acb4c1;
  --app-color-background-elevated:#24262c; --color-surface:#191b1f; --color-surface-elevated-secondary:#2b2e35;
}
html:not([data-codex-glass]) :is(body,aside[data-app-shell-left-panel-appearance]){background:#222429}
html:not([data-codex-glass]) main[data-app-shell-main-surface]{background:#191b1f}
.window-menu{padding:0 14px;flex-basis:48px;gap:12px}
.window-navigation{align-items:center;min-width:0}
.window-navigation>button:not([aria-label="切换侧边栏"]){display:none}
.window-navigation strong{font-size:14px;font-weight:600;white-space:nowrap}
.fixture-tools{align-items:center}
.fixture-settings{font-size:12px;padding:6px 11px;border-radius:14px;color:inherit;border-color:var(--cg-border,#6c778573)}
.fixture-settings:hover,.fixture-settings#open-settings{background:var(--cg-input-fill,#384351)}
.fixture-settings#open-settings:hover{border-color:currentColor}
.validation-caption{font-size:12px}
.validation-caption a{color:inherit;text-decoration:none}
.validation-caption a:hover{text-decoration:underline}
.conversation-scroll{padding-top:clamp(16px,4vh,38px)}
.conversation-content{font-size:14px}
.user-message{margin-bottom:16px}
.assistant-message p{margin-bottom:8px}
.fixture-footer-scrim{inset:0}
.composer-tools,.settings-column,.settings-content,.settings-row>div{min-width:0}
.settings-column h1{line-height:1.35}
.settings-content>.settings-search{width:100%;margin:0 auto 14px;padding:10px 18px;background:var(--cg-input-fill,#2b2e35);max-width:860px;flex:none}
.settings-row button{white-space:nowrap}
.cg-settings-panel select option{color:CanvasText;background:Canvas}
body.preview-hide-sidebar aside[data-app-shell-left-panel-appearance]{display:none}
.fixture-window{min-width:0}
#root{overflow:hidden}
.app-rail{overflow:hidden}
.menu-items,.chat-header-tools{display:none}
.composer-input{font-size:14px}
.composer-tools{pointer-events:none}
.quiet{font-size:12px;line-height:1.6}
@media(max-width:850px){
 .app-rail{display:none}
 aside[data-app-shell-left-panel-appearance]{width:220px;flex-basis:220px}
 .validation-caption{max-width:none}
}
@media(max-width:720px){
 .window-menu{gap:4px;flex-basis:48px;padding:0 9px}
 .window-navigation{gap:4px}
 .window-navigation strong{font-size:13px}
 .window-navigation button{width:27px;padding:3px}
 .fixture-tools{gap:6px}
 .fixture-settings{font-size:12px;padding:5px 9px}
 .chat-header{flex-basis:56px}
 .chat-header,.conversation-scroll{padding-inline:16px}
 .conversation-content{font-size:13px}
 .assistant-message{line-height:1.7}
 .composer-dock{padding:0 10px 12px}
 .composer-tools{gap:4px}
 .settings-content{padding:22px 14px}
 .settings-column h1{margin:0 0 18px;font-size:21px}
 .settings-column h2{margin:20px 0 10px}
 .settings-row{padding:16px 0;gap:10px}
 .settings-card{padding:0 14px}
 html body .cg-settings-panel{top:52px;bottom:10px;right:10px;width:calc(100vw - 20px);padding:16px}
 body:not(.preview-hide-sidebar) main[data-app-shell-main-surface]{display:none}
 aside[data-app-shell-left-panel-appearance]{width:100%;flex-basis:100%}
}
@media(max-width:440px){
 .model-effort,.permission-picker .icon{display:none}
 .composer-tools .icon-button{width:25px;padding:2px}
 .composer-tools .permission-picker,.composer-tools .model-picker{padding:3px;font-size:11px;gap:3px}
}
@media(max-width:359px){
 .fixture-settings{padding:5px 6px;font-size:11px}
 .window-navigation strong{font-size:12px}
 .composer-tools .permission-picker,.validation-caption span{display:none}
}
`;
const demo = `
(() => {
  const sidebar = document.querySelector('[aria-label="切换侧边栏"]');
  const small = matchMedia('(max-width:720px)');
  function setSidebar(hidden) {
    document.body.classList.toggle('preview-hide-sidebar',hidden);
    sidebar.setAttribute('aria-expanded',String(!hidden));
    const search=document.getElementById('settings-search');
    if(search && hidden) document.querySelector('.settings-content')?.prepend(search);
    else if(search) document.querySelector('.settings-sidebar-title')?.after(search);
    window.dispatchEvent(new Event('resize'));
  }
  small.addEventListener('change',()=>setSidebar(small.matches));
  sidebar.onclick=()=>setSidebar(!document.body.classList.contains('preview-hide-sidebar'));
  const convo = document.querySelector('.conversation-content');
  const title = document.querySelector('.chat-heading h1');
  const identity = document.querySelector('[data-above-composer-conversation-id]');
  const project = document.querySelector('.chat-project');
  const rows = Array.from(document.querySelectorAll('.chat-row'));
  rows.forEach((row,i) => row.onclick=()=>{
    rows.forEach(b=>{ b.classList.toggle('active',b===row); if(b===row)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current'); });
    title.textContent=row.firstChild.textContent.trim();
    project.textContent=row.closest('.project-group').querySelector('.project-row span').textContent;
    convo.hidden=i!==0;
    identity.dataset.aboveComposerConversationId='fixture-chat-'+i;
    if(small.matches)setSidebar(true);
  });
  document.querySelector('#show-app-settings').addEventListener('click',()=>setSidebar(small.matches || document.body.classList.contains('preview-hide-sidebar')));
  document.querySelector('.sidebar-actions button').onclick=()=>{rows[1].click();title.textContent='新聊天示例'};
  document.querySelectorAll('.composer-tools button').forEach(b=>{b.disabled=true;b.tabIndex=-1});
})();`;
const first = "if (matchMedia('(max-width:720px)').matches) document.body.classList.add('preview-hide-sidebar');";
const script = source=>{new Script(source); if(/<\/script/i.test(source))throw new Error('Inline script boundary');return '<script>'+source+'</script>'};
const credit = `<!--
Codex Liquid Glass by SuperSgdk. Upstream ${source}
Desktop runtime SHA256 ${sha}
Local preview adaptation 2026-12-31. Single-file packaging, file/loopback fixture,
preview-only storage key, responsive dark layout, sample content and chat navigation.
${notice+'\n'+license}
-->`;
const html = page.replace('class="light"','class="dark"')
 .replace('<title>流体玻璃 · 布局验证</title>',`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>哈夫克 · 液态玻璃预览</title>`)
 .replace('<link rel="stylesheet" href="/style.css">',()=>'<style>'+css+'\n'+extraCss+'</style>')
 .replace(/(<button [^>]*aria-label="切换侧边栏".*?<\/button>)/,'$1<strong>HAAVK · 液态玻璃</strong>')
 .replace('皮肤设置 · 验证工具','皮肤设置')
 .replaceAll('皮肤布局验证','液态玻璃体验')
 .replace('布局验证页 · 非真实 Codex',`<span>示例界面 · </span><a href="${source}" rel="noreferrer noopener" target="_blank" title="Codex Liquid Glass · AGPL-3.0">SuperSgdk ↗</a>`)
 .replace('保持侧栏、聊天区和底部输入框原来的位置，只改变皮肤。','怎样体验液态玻璃？')
 .replace('这里是聊天页的布局验证示意。','移动鼠标拨开哈夫克标志上的粒子，移开后它们会回到原位。')
 .replace('流动背景放在界面底层，原有菜单、项目列表、聊天内容和输入框继续占据原来的区域。中央装饰使用哈夫克粒子标志，输入框仍在聊天区底部。','按 Ctrl + Alt + Shift + G 打开皮肤设置，重播开场或调整标志。')
 .replace('示例项目和对话用于验证布局，不代表实际 Codex 已接入皮肤。','这里的设置只影响预览。')
 .replace('设置布局示例；这里的控件仅供本地视觉检查。','本地预览中的设置不会影响 Codex。')
 .replace('placeholder="随心输入"','placeholder="示例输入框，内容不会发送"')
 .replace('GPT-6.1 Sol','示例模型')
 .replace('<script src="/skin.js"></script>',()=>script(first)+'\n'+script(runtime))
 .replace('<script src="/app.js"></script>',()=>script(app)+'\n'+script(demo)+'\n'+credit);
if(/<(script|link) [^>]*(src|href)="\//.test(html))throw new Error('Unpacked external resource');
await mkdir(new URL('../outputs/',import.meta.url),{recursive:true});
await writeFile(new URL('../outputs/哈夫克预览.html',import.meta.url),html);
console.log('Bundled local preview',Buffer.byteLength(html),'bytes. Source runtime',sha);
