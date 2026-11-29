// 用 v3 播放器打包的真实首帧替换三个商城静态入口。
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { loadTree, writeGil, findScriptLeaf } from './gil/gilwrite.mjs';
import { asIdList, cloneField, pairOf, pairValue, setPair, setChildList, writeVarint } from './gil/gilread.mjs';
const title='759_星穹叽米动画优化';
const file=v=>fileURLToPath(new URL(`../${title}/${title}_v${v}.gil`,import.meta.url));
assert(!fs.existsSync(file(4)));
const g=loadTree(file(3)), script=findScriptLeaf(g);
let lua=script.buf.toString();
const by=new Map(g.recs.map(r=>[r.id,r]));
const F=(f,k)=>f?.sub?.find(s=>s.field===k);
const comp=(r,k)=>r.field.sub.filter(s=>s.field===505).map(s=>F(F(s,503),k)).find(Boolean);
const states=r=>F(comp(r,13),12).sub.filter(s=>s.field===501).map(s=>F(s,502));
const ids=r=>asIdList(r.childList.payload,true).map(Number);
const xy=(r,k)=>[0,1].map(i=>pairValue(pairOf(states(r)[0],k),i));
function walk(fields,fn){for(const f of fields){fn(f);if(f.sub)walk(f.sub,fn);}}
function patch(re,text){const m=typeof re==='string'?lua.split(re).length-1:[...lua.matchAll(new RegExp(re.source,'gm'))].length;assert.equal(m,1,String(re).slice(0,100));lua=lua.replace(re,()=>text);}
const resources=lua.match(/local function resources\(\) return \{([\s\S]*?)\}, \{([\d,]+)\} end/);
const packed=[...resources[1].matchAll(/\{([-\d.]+),'([a-f\d]+)'\}/g)],colors=resources[2].split(',').map(Number);
const shared=[...lua.match(/local sharedSpec=([\s\S]*?)local unit/)[1].matchAll(/\{'[^']+',(\d+),(\d+),([-\d.]+),([-\d.]+)\}/g)];
assert.equal(packed.length,5+shared.length);
const pose=Number(lua.match(/local t=a.t\s+local pose=(\d+)/)[1]);assert.equal(pose,2);
const motion=lua.match(/a.motion:SetAnchoredPosition\(([-\d.]+),([-\d.]+)\+lift\)/).slice(1).map(Number);
const unit=Number(lua.match(/local unit=([\d.]+)/)[1]),frame=[];
for(const [i,layer] of packed.entries()){
  let dx=0,dy=0;
  if(i<5){if(i+1!==pose)continue;}else{const [,a,b,x,y]=shared[i-5];if(+a!==pose){if(+b!==pose)continue;dx=+x;dy=+y;}}
  const [,origin,hex]=layer;assert.equal(hex.length%10,0);
  for(let j=0;j<hex.length;j+=10){const [x,y,w,h,c]=[0,2,4,6,8].map(k=>parseInt(hex.slice(j+k,j+k+2),16));assert(colors[c]!==undefined);frame.push([+origin+(x+w/2)*unit+dx,(y+h/2)*unit+dy,w*unit,h*unit,colors[c]]);}
}
const extent=(axis,sign)=>Math[sign<0?'min':'max'](...frame.map(r=>r[axis]+sign*r[axis+2]/2));
const bounds=[extent(0,-1),extent(1,-1),extent(0,1),extent(1,1)];
const root=g.byName.get('econ.ui742'),under=g.byName.get('econ.shop736.anim.under'),stage=g.byName.get('econ.shop736.jimi.stage');
const poster=by.get(ids(stage)[0]),pixel=by.get(ids(poster)[0]);
const used=new Set();walk(g.tree,f=>{if(f.wt===0)used.add(Number(f.num));});let next=1073970000,added=0;
function clone(src,parent,name){while(used.has(next))next++;const id=next++,field=cloneField(src.field),old=writeVarint(src.id);let renamed=0;
  walk(field.sub,f=>{if(f.wt===0&&Number(f.num)===src.id)f.num=BigInt(id);else if(!f.sub&&f.payload?.equals(old)){f.payload=writeVarint(id);f.len=f.payload.length;}else if(!f.sub&&f.payload?.equals(Buffer.from(src.name))){f.payload=Buffer.from(name);f.len=f.payload.length;renamed++;}});
  assert.equal(renamed,1);F(field,504).num=BigInt(parent.id);parent.holder.push(field);added++;
  return {id,field,name,holder:parent.holder,childList:F(field,503)};
}
function transform(r,x,y,w,h){for(const s of states(r)){setPair(pairOf(s,504),x,y);setPair(pairOf(s,505),w,h);const rot=F(s,508);if(rot){rot.sub=[];rot.payload=null;rot.len=0;}}}
const remove=new Set();function replaceIcons(parent,prefix,name){const group=clone(poster,parent,name),before=ids(parent),old=before.filter(id=>by.get(id).name.startsWith(prefix));assert.equal(old.length,58);old.forEach(id=>remove.add(by.get(id).field));setChildList(parent.childList,before.flatMap(id=>id===old[0]?[group.id]:old.includes(id)?[]:[id]));return group;}
const shelf=replaceIcons(root,'econ.shop736.jimi.shelf.','econ.shop736.jimi.cover');
const shelfOrder=ids(root).filter(id=>id!==shelf.id);
const highlightEnd=Math.max(...['econ.shop736.jimi.sel','econ.shop736.jimi.sel.side'].map(name=>shelfOrder.indexOf(g.byName.get(name).id)));
assert(highlightEnd>=0);shelfOrder.splice(highlightEnd+1,0,shelf.id);setChildList(root.childList,shelfOrder);
const paper=replaceIcons(under,'econ.shop736.anim.u.jimi.','econ.shop736.anim.u.cover');
ids(poster).forEach(id=>remove.add(by.get(id).field));
const top=by.get(stage.parentId),sp=xy(stage,504),tp=xy(top,504);
const scale=145*5/6/(bounds[3]-bounds[1]);
const specs=[{r:shelf,k:scale,dx:-(bounds[0]+bounds[2])/2,dy:-(bounds[1]+bounds[3])/2,x:(957-960)*5/6,y:(540-322)*5/6,w:230*5/6,h:170*5/6},
  {r:poster,k:1,dx:0,dy:0,x:motion[0],y:motion[1],w:170,h:130},
  {r:paper,k:1,dx:0,dy:0,x:tp[0]+sp[0]+motion[0],y:tp[1]+sp[1]+motion[1],w:170,h:130}];
for(const [index,{r,k,dx,dy,x,y,w,h}] of specs.entries()){
  transform(r,x,y,w,h);const children=frame.map(([px,py,pw,ph,color],i)=>{const leaf=clone(pixel,r,`jf${index}.${i}`);transform(leaf,(px+dx)*k,(py+dy)*k,pw*k,ph*k);F(comp(leaf,84),502).num=BigInt(color);F(comp(leaf,84),503).num=100001n;return leaf.id;});setChildList(r.childList,children);
}
for(let i=stage.holder.length-1;i>=0;i--)if(remove.has(stage.holder[i]))stage.holder.splice(i,1);
patch(/(?:^      push\(\{id='econ\.shop736\.jimi\.shelf\.\d+'[^\n]+\n){58}/m,`      push({id='${shelf.name}',parent='econ.ui742',kind='container',rect={x=842,y=237,w=230,h=170},visible=true})\n`);
for(const [prefix,r] of [['econ.shop736.jimi.shelf.',shelf],['econ.shop736.anim.u.jimi.',paper]])patch(Array.from({length:58},(_,i)=>prefix+(i+1)).join('\n'),r.name);
patch(/local ECON749_SHOP_JIMI_ICONS = \{[^\n]+\}/,`local ECON749_SHOP_JIMI_ICONS = { '${paper.name}' }`);
assert(!lua.includes('econ.shop736.jimi.shelf.')&&!lua.includes('econ.shop736.anim.u.jimi.'));
assert(lua.includes('a.ready=true; play(0); a.motion:SetVisible(true); a.poster:SetVisible(false)'));
lua=lua.replaceAll('v759_v3 /','v759_v4 /');script.field.payload=Buffer.from(lua);
writeGil(g,file(4),{label:'759_v4',expectMarker:'v759',expectRecs:g.recs.length+added-remove.size,assert(disk){
  const recs=new Map(disk.recs.map(r=>[r.id,r]));assert(findScriptLeaf(disk).buf.equals(script.field.payload));
  for(const {r,k,dx,dy,x,y,w,h} of specs){const group=recs.get(r.id),children=ids(group);assert.equal(children.length,frame.length);assert(ids(recs.get(group.parentId)).includes(group.id));
    for(const s of states(group))for(const [key,val] of [[504,[x,y]],[505,[w,h]]])for(let j=0;j<2;j++)assert.equal(pairValue(pairOf(s,key),j),Math.fround(val[j]));
    children.forEach((id,i)=>{const leaf=recs.get(id),[px,py,pw,ph,col]=frame[i];assert.equal(leaf.parentId,r.id);assert.equal(Number(F(comp(leaf,84),502).num),col);assert.equal(Number(F(comp(leaf,84),503).num),100001);assert.equal(states(leaf).length,4);assert(!(F(comp(leaf,14),17)?.sub||[]).length);
      for(const s of states(leaf))for(const [key,val] of [[504,[(px+dx)*k,(py+dy)*k]],[505,[pw*k,ph*k]]])for(let j=0;j<2;j++)assert.equal(pairValue(pairOf(s,key),j),Math.fround(val[j]));});}
  const siblings=ids(recs.get(root.id));assert(siblings.indexOf(shelf.id)>siblings.indexOf(g.byName.get('econ.shop736.jimi.sel').id));
}});
console.log('首帧矩形',frame.length,'三处静态展示的四布局逐图元校验通过，文件字节',fs.statSync(file(4)).size);
