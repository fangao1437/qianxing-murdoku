// 商城只驱动已有首帧；后续场景可从 v4 重新接入完整播放器。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadTree, findScriptLeaf, writeGil } from './gil/gilwrite.mjs';
import { asIdList } from './gil/gilread.mjs';

const title = '759_星穹叽米动画优化';
const versionFile = n => fileURLToPath(new URL(`../${title}/${title}_v${n}.gil`, import.meta.url));
const output = versionFile(5);
assert(!fs.existsSync(output));
const tree = loadTree(versionFile(4));
const stageName = 'econ.shop736.jimi.stage';
const stage = tree.byName.get(stageName);
const children = asIdList(stage.childList.payload, true).map(Number);
assert.equal(children.length, 1);
const poster = tree.recs.find(r => r.id === children[0]);
const script = findScriptLeaf(tree);
const original = script.buf.toString();
const block = /-- JIMI759 BEGIN[\s\S]*?-- JIMI759 END/g;
const blocks = original.match(block);
assert.equal(blocks.length, 1);
assert(blocks[0].includes(`stage:GetChild('${poster.name}')`));
assert(original.includes("if page=='shop' and ctrl.econ_pick=='jimi' and not ctrl.shop_confirm then"));
const preview = `-- JIMI759 BEGIN
do
local stage, poster, generation
local elapsed, previousStep = 0, 0
local function tick(dt)
  if generation ~= adapter._lookup_gen then
    jimiStop(); jimiOpen(); return
  end
  if not poster then return end
  elapsed = (elapsed + math.max(0, tonumber(dt) or 0)) % 3
  local step = math.floor(elapsed * 12)
  if step == previousStep then return end
  previousStep = step
  local breath = (1 - math.cos(step * math.pi / 18)) * 0.5
  poster:SetLocalScale(1 - 0.004 * breath, 1 + 0.012 * breath, 1)
end
jimiStop = function()
  jimiTick = nil
  if generation == adapter._lookup_gen then
    if poster and previousStep ~= 0 then poster:SetLocalScale(1, 1, 1) end
    if stage then stage:SetVisible(false); stage:SetActive(false) end
  end
  stage, poster, generation = nil, nil, nil
end
jimiOpen = function()
  generation = adapter._lookup_gen
  elapsed, previousStep = 0, 0
  stage = adapter:find('${stageName}')
  poster = stage and stage:GetChild('${poster.name}')
  if poster then
    poster:SetLocalScale(1, 1, 1); poster:SetActive(true); poster:SetVisible(true)
    stage:SetActive(true); stage:SetVisible(true)
  end
  jimiTick = tick
end
end
-- JIMI759 END`;
const updated = original.replace(block, () => preview).replaceAll('v759_v4 /', 'v759_v5 /');
script.field.payload = Buffer.from(updated);
writeGil(tree, output, { label: '759_v5', expectMarker: 'v759', assert(disk) {
  const reread = findScriptLeaf(disk).buf;
  assert(reread.equals(script.field.payload));
  assert.equal(asIdList(disk.byName.get(poster.name).childList.payload, true).length, 1564);
  if (process.argv[2]) fs.writeFileSync(path.join(process.argv[2], 'v5.lua'), reread);
}});
