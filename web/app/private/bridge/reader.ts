// Keep the offline course intact. Only replace its storage adapter on the server.
export function reader(html: string, progress: unknown, revision: number) {
  const initial = JSON.stringify(progress).replaceAll("<", "\\u003c");
  const start = html.indexOf("let saved;\ntry{saved=JSON.parse(localStorage.getItem(key))");
  const end = html.indexOf("function btn(", start);
  if (start < 0 || end < start) throw new Error("Unsupported Bridge reader");
  const sync = `
let saved=${initial}, rev=${revision}, pending=null, busy=false, timer, conflict=false;
const cacheKey=key+'-pending', badge=document.getElementById('cloud');
function statusText(text){badge.textContent=text}
try {
 const cached=JSON.parse(localStorage.getItem(cacheKey));
 if(cached && cached.revision===rev){pending=cached.progress;saved=pending}
 else if(cached){statusText('已载入新版 · 旧草稿留在本机')}
} catch {}
if(saved) Object.assign(state,saved);
function cacheProgress(){
 try{localStorage.setItem(cacheKey,JSON.stringify({revision:rev,progress:pending}))}catch{}
}
function save(){
 if(state.started==null)state.started=started;
 pending=JSON.parse(JSON.stringify(state));
 cacheProgress();
 if(conflict)return;
 statusText('待同步');
 clearTimeout(timer);timer=setTimeout(flush,450);
}
async function flush(){
 if(!pending||busy||conflict)return;
 busy=true;
 const snapshot=pending;
 try {
  const res=await fetch('/private/bridge',{method:'POST',keepalive:true,
   headers:{'Content-Type':'application/json'},body:JSON.stringify({revision:rev,progress:snapshot})});
  if(res.status===409){conflict=true;statusText('云端有更新 · 点击重新载入');return}
  if(!res.ok)throw Error();
  rev=(await res.json()).revision;
  if(snapshot===pending){
   pending=null;
   try{if(JSON.parse(localStorage.getItem(cacheKey))?.revision===rev-1)localStorage.removeItem(cacheKey)}catch{}
   statusText('已同步 ✓');
  }else{cacheProgress();timer=setTimeout(flush,100)}
 }catch{statusText('同步失败 · 点击重试');clearTimeout(timer);timer=setTimeout(flush,15000)}
 finally{busy=false}
}
badge.onclick=()=>{if(conflict){if(confirm('重新加载云端进度？未同步的修改不会合并。'))location.reload()}else flush()};
window.addEventListener('online',flush);
document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
window.addEventListener('pagehide',flush);
if(pending)flush();
document.getElementById('importBridge').onchange=async e=>{
 const file=e.target.files[0];if(!file||file.size>50000)return;
 try{
  const data=JSON.parse(await file.text());
  if(!Array.isArray(data.read)||!Array.isArray(data.master)||!Array.isArray(data.wrong))throw Error();
  if(!confirm('用离线文件中的进度替换云端记录？'))return;
  if(busy||pending){alert('请先完成同步');return}
  const r=await fetch('/private/bridge',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision:rev,progress:data})});
  if(!r.ok)throw Error();
  location.replace('/private/bridge#home');location.reload();
 }catch{alert('导入失败，请检查文件或刷新后重试。')}
};
`;
  return (html.slice(0,start)+sync+html.slice(end))
    .replace("default-src 'none';", "default-src 'none'; connect-src 'self';")
    .replace('<div class="welcome">', `<nav style="display:flex;align-items:center;gap:14px;font-size:14px;margin-bottom:22px"><a href="/private/study" style="color:var(--muted)">Study</a><b style="color:var(--accent);border-bottom:2px solid">Bridge</b><label style="cursor:pointer;margin-left:auto">导入离线进度<input id="importBridge" type="file" accept=".json" hidden></label></nav><div class="welcome">`)
    .replace('<body>', '<body><button id="cloud" style="position:fixed;bottom:8px;right:10px;z-index:7;font-size:12px;background:var(--surface);color:var(--accent)" aria-live="polite">已同步 ✓</button>');
}
