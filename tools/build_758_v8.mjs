// node --max-old-space-size=8192 tools/build_758_v8.mjs [输出目录]
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {loadTree,writeGil,findScriptLeaf} from './gil/gilwrite.mjs';
import {cloneField,asIdList,setChildList,textsOf,pairOf,setPair,writeVarint} from './gil/gilread.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const title='758_星穹叽米动画上架商城';
const out=path.join(process.argv[2]||path.join(root,title),title+'_v8.gil');
assert(!fs.existsSync(out),'目标 v8 已存在，请指定新输出目录');
const poses=JSON.parse(execFileSync('python',[path.join(root,'tools/poses_758_v8.py')],{encoding:'utf8',maxBuffer:8e6}));
const g=loadTree(path.join(root,title,title+'_v7.gil'));
const stage=g.byName.get('econ.shop736.jimi.stage');
const group=g.byName.get('art641.home'), image=g.byName.get('econ.shop736.s9');
const field=(p,k)=>p?.sub?.find(f=>f.field===k);
const comp=(p,k)=>p.sub.filter(f=>f.field===505).map(f=>field(field(f,503),k)).find(Boolean);
function walk(fields,fn){for(const f of fields){fn(f);if(f.sub)walk(f.sub,fn);}}
const used=new Set();walk(g.tree,f=>{if(f.wt===0)used.add(Number(f.num))});
let next=1073900000,added=0;
function node(proto,parent,name,x,y,w,h,hidden,color){
  while(used.has(next))next++;const id=next++;
  const f=cloneField(proto.field),oldId=writeVarint(proto.id);
  walk(f.sub,v=>{if(v.wt===0&&Number(v.num)===proto.id)v.num=BigInt(id);else if(!v.sub&&v.wt===2&&v.payload?.equals(oldId)){v.payload=writeVarint(id);v.len=v.payload.length;}});
  const names=textsOf(f.sub,[]).filter(v=>v.payload.toString()===proto.name);assert.equal(names.length,1);
  names[0].payload=Buffer.from(name);names[0].len=names[0].payload.length;
  field(f,504).num=BigInt(parent.id);
  for(const st of field(comp(f,13),12).sub.filter(v=>v.field===501).map(v=>field(v,502))){
    for(const k of [502,503,506])assert(setPair(pairOf(st,k),0.5,0.5));
    assert(setPair(pairOf(st,504),x,y));assert(setPair(pairOf(st,505),w,h));
    const rot=field(st,508);if(rot){rot.sub=[];rot.payload=null;rot.len=0;}
  }
  const ui=comp(f,14);let flag=field(ui,17);if(!flag){flag={field:17,wt:2};ui.sub.push(flag);}
  flag.sub=hidden?[{field:503,wt:0,num:1n}]:[];flag.payload=null;flag.len=0;
  if(color!=null){const im=comp(f,84);for(const [k,n] of [[502,color],[503,100001],[504,1]]){let v=field(im,k);if(!v){v={field:k,wt:0};im.sub.push(v);}v.num=BigInt(n);}}
  added++;stage.holder.push(f);return {id,field:f};
}
const prefix='econ.shop736.jimi.pose';
const groups=[],scale=Math.min(...poses.map(p=>166/p.w),1.6);
// 舞台宽 174，以脚底为旋转基点。根据全部姿态的左右极值共同平移。
const left=Math.max(...poses.map(p=>p.pivot)),right=Math.max(...poses.map(p=>p.w-p.pivot));
const anchor=(left-right)*scale/2;
for(const p of poses){
  const name=prefix+p.id, parent=node(group,stage,name,anchor,-52,170,130,true);
  const ids=p.rects.map(([x,y,w,h,argb],i)=>node(image,parent,'j8.'+p.id+'.'+i,(x+w/2-p.pivot)*scale,(p.h-y-h/2)*scale,w*scale,h*scale,false,argb).id);
  setChildList(field(parent.field,503),ids);groups.push(parent.id);
}
const original=asIdList(stage.childList.payload,true).map(Number);
setChildList(stage.childList,[...original,...groups]);
const leaf=findScriptLeaf(g);let lua=leaf.buf.toString('utf8');
// 通过舞台的直接子节点寻址，组内矩形随父控件显隐。
const player=`-- JIMI758 V8 BEGIN
local j8 = {gen=-1, t=0, pose=0}
local function sync_jimi_anim758(dt)
  local ctrl = Murdoku.current() and Murdoku.current().controller
  local on = ctrl and ctrl.screen == 'shop' and ctrl.econ_pick == 'jimi'
  if not on then
    if j8.stage then j8.stage:SetVisible(false); j8.stage=nil; j8.pose=0; j8.t=0 end
    return
  end
  if not j8.stage or j8.gen ~= adapter._lookup_gen then
    local stage = adapter:find('econ.shop736.jimi.stage')
    if not stage then return end
    local poses = {}
    for i=1,5 do
      local c = stage:GetChild('econ.shop736.jimi.pose0'..i)
      if not c then return end
      poses[i]=c
    end
    for _,c in ipairs(stage:GetChildren()) do c:SetVisible(false) end
    stage:SetActive(true); stage:SetVisible(true)
    j8.stage=stage; j8.groups=poses; j8.gen=adapter._lookup_gen; j8.t=0; j8.pose=0
  else
    j8.t=(j8.t+math.max(0,tonumber(dt) or 0))%10
  end
  local t=j8.t
  local pose=2
  if (t>=0.45 and t<1.65) or (t>=6.6 and t<8) then pose=5
  elseif t>=4.4 and t<6.6 then pose=4
  elseif t>=8 and t<9.16 then pose=1
  elseif t>=9.16 and t<9.8 then pose=3 end
  local c=j8.groups[pose]
  if pose~=j8.pose then
    if j8.pose>0 then j8.groups[j8.pose]:SetVisible(false) end
    c:SetActive(true); c:SetVisible(true)
    for _,leaf in ipairs(c:GetChildren()) do if leaf.visible~=true then leaf:SetVisible(true) end end
    j8.pose=pose
  end
  local wave=math.sin(math.pi*t);local lift=0; local tilt=0
  if pose==4 then local u=(t-4.4)/2.2; lift=5*math.sin(math.pi*u)*math.abs(math.sin(2*math.pi*u));tilt=1.8*math.sin(4*math.pi*u)
  elseif pose==3 then tilt=2*math.sin(math.pi*(t-9.16)/0.64)
  elseif pose==2 and t>2.2 and t<4.4 then tilt=1.4*math.sin((t-2.2)*math.pi/0.275) end
  c:SetAnchoredPosition(${anchor.toFixed(4)},-52+lift); c:SetLocalScale(1-0.006*wave,1+0.012*wave,1); c:SetLocalRotation(0,0,tilt)
end
-- JIMI758 V8 END`;
const old=/-- JIMI758 COMPLEX ANIM BEGIN[\s\S]*?-- JIMI758 COMPLEX ANIM END/g;
assert.equal([...lua.matchAll(old)].length,1);lua=lua.replace(old,player).replaceAll('v758_v7 / 星穹叽米官方前瞻官方素材重拟合动画上架商城','v758_v8 / 星穹叽米五姿态动画');
leaf.field.payload=Buffer.from(lua);
console.log('五姿态矩形数',poses.map(p=>p.rects.length));
writeGil(g,out,{label:'758_v8 五姿态',expectMarker:'v758',expectRecs:g.recs.length+added,assert(disk){
  assert(findScriptLeaf(disk).buf.equals(leaf.field.payload));
  for(const p of poses){const grp=disk.byName.get(prefix+p.id);assert.equal(grp.parentId,stage.id);assert.equal(asIdList(grp.childList.payload,true).length,p.rects.length);}
}});
