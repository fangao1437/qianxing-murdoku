// node --max-old-space-size=8192 tools/build_759_v2.mjs [输出目录] [测试数据目录]
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {loadTree,writeGil,findScriptLeaf} from './gil/gilwrite.mjs';
import {asIdList,cloneField,textsOf,setChildList,pairOf,pairValue,setPair,writeVarint} from './gil/gilread.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)), title='759_星穹叽米动画优化';
const input=path.join(root,title,title+'.gil'), out=path.join(process.argv[2]||path.dirname(input),title+'_v2.gil');
assert(!fs.existsSync(out),'输出已存在');
const g=loadTree(input), field=(p,k)=>p?.sub?.find(v=>v.field===k);
const comp=(r,k)=>r.field.sub.filter(v=>v.field===505).map(v=>field(field(v,503),k)).find(Boolean);
const states=r=>field(comp(r,13),12).sub.filter(v=>v.field===501).map(v=>field(v,502));
const xy=(s,k)=>[0,1].map(i=>pairValue(pairOf(s,k),i));
const kids=r=>asIdList(r.childList.payload,true).map(Number);
const lookup=tree=>new Map(tree.recs.map(r=>[r.id,r]));
const db=lookup(g), prefix='econ.shop736.jimi.', motion=g.byName.get(prefix+'motion759');
const groups=Array.from({length:5},(_,i)=>g.byName.get(prefix+'pose0'+(i+1))), common=g.byName.get('shared759');
const originalParts=[...groups,common], leaves=r=>kids(r).map(id=>db.get(id));
const pool=originalParts.flatMap(leaves), unit=Math.min(...pool.map(r=>xy(states(r)[0],505)[0]));
function geometry(r,slot){const st=states(r)[slot],[cx,cy]=xy(st,504),[w,h]=xy(st,505);return [cx-w/2,cy-h/2,w,h,Number(field(comp(r,84),502).num)];}
const source=groups.map((r,i)=>[...leaves(r),...([1,2].includes(i)?leaves(common):[])]);
const origins=source.map(rs=>Math.min(...rs.map(r=>geometry(r,0)[0])));
function snap(n){assert(Math.abs(n-Math.round(n))<0.0002,'非整数网格 '+n);return Math.round(n);}
function grid(r,i,slot,dx=0,dy=0){const [x,y,w,h,c]=geometry(r,slot);return [snap((x+dx-origins[i])/unit),snap((y+dy)/unit),snap(w/unit),snap(h/unit),c];}
const W=Math.max(...source.flatMap((rs,i)=>rs.map(r=>{const [x,,w]=grid(r,i,0);return x+w;}))), H=80;
function raster(rs){const p=new Uint32Array(W*H);for(const [x,y,w,h,c] of rs){assert(w>0&&h>0&&x>=0&&y>=0&&x+w<=W&&y+h<=H);for(let j=y;j<y+h;j++)for(let k=x;k<x+w;k++){assert(!p[j*W+k],'矩形重叠');p[j*W+k]=c;}}return p;}
const baselines=source.map((rs,i)=>[0,1,2,3].map(slot=>raster(rs.map(r=>grid(r,i,slot)))));
const refs=baselines.map(slots=>slots[0]);
const channels=c=>[(c>>>16)&255,(c>>>8)&255,c&255];
const delta=(a,b)=>Math.max(...channels(a).map((v,i)=>Math.abs(v-channels(b)[i])));
// 在所有姿态之间统一近白羽面颜色：最多相差 5 级，完整保留描线、五官和半透明边缘。
const freq=new Map();for(const ref of refs)for(const c of ref)freq.set(c,(freq.get(c)||0)+1);
const palette=new Map(), retained=[];
for(const c of [...freq.keys()].sort((a,b)=>freq.get(b)-freq.get(a))){const rgb=channels(c);let dst=c;
 if((c>>>24)===255&&Math.min(...rgb)>=180&&Math.max(...rgb)-Math.min(...rgb)<=12){const matches=retained.filter(k=>delta(c,k)<=5);if(matches.length)dst=matches.sort((a,b)=>delta(c,a)-delta(c,b))[0];else retained.push(c);}palette.set(c,dst);}
const images=refs.map(p=>p.map(c=>palette.get(c))), layers=images.map(p=>p.slice());
const shared=new Uint32Array(W*H);assert(Math.abs(origins[1]-origins[2])<0.0001);
for(let k=0;k<shared.length;k++)if(layers[1][k]===layers[2][k]){shared[k]=layers[1][k];layers[1][k]=layers[2][k]=0;}
// 分颜色比较八个扫描方向、两种矩形选择策略；分区之间始终无重叠。
function pack(img){const best=new Map();for(let dir=0;dir<8;dir++)for(const strict of [false,true]){
 const transpose=dir&1, w=transpose?H:W,h=transpose?W:H;
 function point(i,j){const u=dir&2?w-1-i:i,v=dir&4?h-1-j:j;return transpose?[v,u]:[u,v];}
 const p=Uint32Array.from({length:w*h},(_,k)=>{const [x,y]=point(k%w,Math.floor(k/w));return img[y*W+x];}),sets=new Map();
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){const c=p[j*w+i];if(!c)continue;let span=w-i,bw=1,bh=1;
  for(let row=j;row<h;row++){let n=0;while(n<span&&p[row*w+i+n]===c)n++;if(!n||(strict&&row>j&&n<span))break;span=n;if(n*(row-j+1)>=bw*bh){bw=n;bh=row-j+1;}}
  for(let r=j;r<j+bh;r++)p.fill(0,r*w+i,r*w+i+bw);
  const [x,y]=point(i,j),[X,Y]=point(i+bw-1,j+bh-1);if(!sets.has(c))sets.set(c,[]);sets.get(c).push([Math.min(x,X),Math.min(y,Y),Math.abs(X-x)+1,Math.abs(Y-y)+1,c]);}
 for(const [c,rs] of sets)if(!best.has(c)||rs.length<best.get(c).length)best.set(c,rs);
 }const rs=[...best.values()].flat();assert.deepEqual(raster(rs),img);return rs;}
const parts=[...layers,shared].map((img,i)=>({rs:pack(img),poses:i===5?[1,2]:[i],base:i===5?1:i,dx:0,dy:0}));
// 从整块完全相同的矩形中查找可平移复用的集合。限制切姿态的引擎调用上限。
function match(a,b){const buckets=new Map(),votes=new Map();for(const [x,y,w,h,c] of b){const key=[w,h,c].join();if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push([x,y]);}
 let top=0,shift;for(const [x,y,w,h,c] of a)for(const [X,Y] of buckets.get([w,h,c].join())||[]){const dx=X-x,dy=Y-y;if(Math.abs(dy)>12||Math.abs(dx)>W/2)continue;const key=(dy+128)*1024+dx+512,n=(votes.get(key)||0)+1;votes.set(key,n);if(n>top){top=n;shift=[dx,dy];}}return {top,shift};}
for(let pass=0;pass<12;pass++){let best={top:39};for(let i=0;i<5;i++)for(let j=i+1;j<5;j++){const m=match(parts[i].rs,parts[j].rs);if(m.top>best.top)best={...m,i,j};}if(!best.shift)break;
 const {i,j,shift:[dx,dy]}=best,remA=new Set(),remB=new Set(),index=new Map(parts[j].rs.map(r=>[r.join(),r]));
 for(const r of parts[i].rs){const [x,y,...tail]=r,b=index.get([x+dx,y+dy,...tail].join());if(b){remA.add(r);remB.add(b);}}
 assert.equal(remA.size,best.top);parts.push({rs:[...remA],poses:[i,j],base:i,dx:dx*unit+origins[j]-origins[i],dy:dy*unit});parts[i].rs=parts[i].rs.filter(r=>!remA.has(r));parts[j].rs=parts[j].rs.filter(r=>!remB.has(r));}
const count=parts.reduce((n,p)=>n+p.rs.length,0);console.log('网格/单位/原图元/新图元/各层',W,H,unit,pool.length,count,parts.map(p=>p.rs.length));assert(count<pool.length);
function walk(fs,fn){for(const f of fs){fn(f);if(f.sub)walk(f.sub,fn);}}
const used=new Set();walk(g.tree,f=>{if(f.wt===0)used.add(Number(f.num));});let next=1073960000;
function makeGroup(name){while(used.has(next))next++;const id=next++,f=cloneField(common.field),old=writeVarint(common.id);walk(f.sub,v=>{if(v.wt===0&&Number(v.num)===common.id)v.num=BigInt(id);else if(!v.sub&&v.wt===2&&v.payload?.equals(old)){v.payload=writeVarint(id);v.len=v.payload.length;}});const labels=textsOf(f.sub,[]).filter(v=>v.payload.toString()===common.name);assert.equal(labels.length,1);labels[0].payload=Buffer.from(name);labels[0].len=labels[0].payload.length;motion.holder.push(f);return {field:f,id,name,childList:field(f,503)};}
let cursor=0;for(const [n,p] of parts.entries()){p.node=originalParts[n]||makeGroup('j759v2.share'+n);const ids=[];for(const [x,y,w,h,c] of p.rs){const r=pool[cursor++];ids.push(r.id);field(r.field,504).num=BigInt(p.node.id);field(comp(r,84),502).num=BigInt(c);for(const s of states(r)){setPair(pairOf(s,504),origins[p.base]+(x+w/2)*unit,(y+h/2)*unit);setPair(pairOf(s,505),w*unit,h*unit);}}setChildList(p.node.childList,ids);}
setChildList(motion.childList,parts.map(p=>p.node.id));const remove=new Set(pool.slice(cursor).map(r=>r.field));for(let k=motion.holder.length-1;k>=0;k--)if(remove.has(motion.holder[k]))motion.holder.splice(k,1);
const script=findScriptLeaf(g), src=script.buf.toString();const old=src.match(/-- JIMI759 BEGIN[\s\S]*?-- JIMI759 END/)[0];
const specs=parts.slice(5).map(p=>`{'${p.node.name}',${p.poses[0]+1},${p.poses[1]+1},${p.dx},${p.dy}}`).join(',\n  ');
let player=old.replace('local a={}',`local sharedSpec={${specs}}\nlocal a={}`).replace(/    local common=motion[\s\S]*?    local parts=\{\}/,`    if not motion then return end\n    local shared={}\n    for k,s in ipairs(sharedSpec) do\n      shared[k]=motion:GetChild(s[1]); if not shared[k] then return end\n    end\n    local parts={}`).replace('common:SetActive(true); common:SetVisible(false)',`for _,c in ipairs(shared) do c:SetActive(true); c:SetVisible(false) end`).replace('common=common','layers=shared').replace('shared=false','modes={}').replace(/    local shared=pose==2[\s\S]*?a.shared=shared end/,`    for k,s in ipairs(sharedSpec) do\n      local mode=pose==s[2] and 1 or (pose==s[3] and 2 or 0)\n      if mode==2 and s[4]==0 and s[5]==0 then mode=1 end\n      local was=a.modes[k] or 0\n      if mode~=was then\n        local c=a.layers[k]\n        if mode>0 and (s[4]~=0 or s[5]~=0) then c:SetAnchoredPosition(mode==2 and s[4] or 0,mode==2 and s[5] or 0) end\n        if (mode==0)~=(was==0) then c:SetVisible(mode~=0) end\n        a.modes[k]=mode\n      end\n    end`);
script.field.payload=Buffer.from(src.replace(old,()=>player).replaceAll('v759 / 星穹叽米动画优化','v759_v2 / 星穹叽米动画优化'));
writeGil(g,out,{label:'759_v2',expectMarker:'v759',expectRecs:g.recs.length-remove.size+parts.length-originalParts.length,assert(disk){
 assert(findScriptLeaf(disk).buf.equals(script.field.payload));assert(disk.src.length<g.src.length);const by=lookup(disk);assert.deepEqual(kids(by.get(motion.id)),parts.map(p=>p.node.id));
 for(let i=0;i<5;i++){let changed=0,max=0;for(let slot=0;slot<4;slot++){const baseline=baselines[i][slot];const rs=[];for(const p of parts.filter(p=>p.poses.includes(i))){const n=by.get(p.node.id);assert.equal(n.parentId,motion.id);const shift=p.poses[1]===i;for(const id of kids(n)){const r=by.get(id);assert.equal(r.parentId,n.id);rs.push(grid(r,i,slot,shift?p.dx:0,shift?p.dy:0));}}const got=raster(rs);assert.deepEqual(got,images[i]);for(let k=0;k<got.length;k++){const a=baseline[k],b=got[k];assert.equal(a>>>24,b>>>24);if(a!==b&&slot===0){changed++;max=Math.max(max,delta(a,b));}assert(delta(a,b)<=5);}}
 console.log('姿态',i+1,'变色网格',changed,'最大通道差',max);}
 if(process.argv[3]){const dir=process.argv[3];fs.writeFileSync(path.join(dir,'before.lua'),src);fs.writeFileSync(path.join(dir,'after.lua'),findScriptLeaf(disk).buf);fs.writeFileSync(path.join(dir,'scales.json'),JSON.stringify({unit,W,H,origins,refs:refs.map(a=>[...a]),images:images.map(a=>[...a]),parts:parts.map(p=>({name:p.node.name,poses:p.poses,dx:p.dx,dy:p.dy}))}));}
}});
