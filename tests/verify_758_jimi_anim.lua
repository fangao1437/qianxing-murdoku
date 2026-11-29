-- tests/verify_758_jimi_anim.lua —— 758 星穹叽米复杂动画、商城上架、存档编码与背包联动高仿真端到端验证
-- 用法：lua qianxing-murdoku/tests/verify_758_jimi_anim.lua <tree758.lua> <758_内嵌脚本.lua> <out.json>
local tree_path = assert(arg[1], "missing tree_path")
local script_path = assert(arg[2], "missing script_path")
local out_json = assert(arg[3], "missing out_json")

local TREE_SPEC = assert(dofile(tree_path))

local function make_sandbox(lua_path)
  local by_name = {}
  local stats = { set_pos = 0, set_vis = 0, set_scale = 0, set_rot = 0, set_text = 0, jimi_writes = 0 }
  local function track_jimi(s)
    if s._raw._name:find("%.jimi%.") or s._raw._name:find("%.u%.jimi%.") then
      stats.jimi_writes = stats.jimi_writes + 1
    end
  end
  local ctrl_mt
  local function new_node(id, name, hidden)
    local raw = {
      _id = id, _name = name or "",
      _visible = not hidden, _active = true,
      _px = 0, _py = 0, _w = 100, _h = 100,
      _sx = 1, _sy = 1, _sz = 1,
      _rx = 0, _ry = 0, _rz = 0,
      _text = "", _imageColor = 0xFFFFFFFF,
      _parent = nil, _kids = {},
    }
    local obj = setmetatable({ _raw = raw }, ctrl_mt)
    if name and name ~= "" and not by_name[name] then by_name[name] = obj end
    return obj
  end

  local methods = {
    GetName = function(s) return s._raw._name end,
    GetParent = function(s) return s._raw._parent end,
    GetChildren = function(s) return s._raw._kids end,
    GetChild = function(s, nm)
      local k = s._raw._kids
      for i = 1, #k do if k[i]._raw._name == nm then return k[i] end end
      return nil
    end,
    SetVisible = function(s, v) stats.set_vis = stats.set_vis + 1; track_jimi(s); s._raw._visible = (v == true) end,
    SetActive = function(s, v) track_jimi(s); s._raw._active = (v == true) end,
    SetAnchoredPosition = function(s, x, y) stats.set_pos = stats.set_pos + 1; track_jimi(s); s._raw._px = x; s._raw._py = y end,
    GetAnchoredPosition = function(s) return s._raw._px, s._raw._py end,
    SetSize = function(s, w, h) s._raw._w = w; s._raw._h = h end,
    GetSize = function(s) return s._raw._w, s._raw._h end,
    SetLocalScale = function(s, sx, sy, sz) stats.set_scale = stats.set_scale + 1; track_jimi(s); s._raw._sx = sx; s._raw._sy = sy; s._raw._sz = sz or 1 end,
    SetLocalRotation = function(s, rx, ry, rz) stats.set_rot = stats.set_rot + 1; track_jimi(s); s._raw._rx = rx; s._raw._ry = ry; s._raw._rz = rz end,
    SetText = function(s, t) stats.set_text = stats.set_text + 1; s._raw._text = tostring(t or "") end,
    SetImageColor = function(s, c) s._raw._imageColor = c end,
    SetColor = function() end,
    SetClickEvent = function() end,
    SetCursorEvent = function() end,
    SetKeyEvent = function() end,
    SetFontColor = function() end,
    SetImage = function() end,
  }
  local prop_map = {
    name = "_name", visible = "_visible", active = "_active",
    text = "_text", imageColor = "_imageColor",
    anchoredPositionX = "_px", anchoredPositionY = "_py",
    localScaleX = "_sx", localScaleY = "_sy", localScaleZ = "_sz",
    localRotationX = "_rx", localRotationY = "_ry", localRotationZ = "_rz",
  }
  ctrl_mt = {
    __index = function(self, k)
      local m = methods[k]
      if m ~= nil then return m end
      local fk = prop_map[k]
      if fk ~= nil then return self._raw[fk] end
      return nil
    end,
    __newindex = function(self, k, v)
      local fk = prop_map[k]
      if fk ~= nil then
        if k == "text" then stats.set_text = stats.set_text + 1 end
        self._raw[fk] = v
      else
        rawset(self, k, v)
      end
    end,
  }

  local function build_tree(spec, parent)
    local node = new_node(spec.id, spec.name, spec.hidden)
    node._raw._parent = parent
    if parent then parent._raw._kids[#parent._raw._kids + 1] = node end
    if spec.kids then
      for i = 1, #spec.kids do build_tree(spec.kids[i], node) end
    end
    return node
  end
  local roots = {}
  for i = 1, #TREE_SPEC do roots[i] = build_tree(TREE_SPEC[i], nil) end

  local env = setmetatable({
    print = function() end,
    printerr = function() end,
    script = { EnableUpdate = function() end },
    Enum = {
      CursorEventType = { Click = 1, Down = 2, Up = 3, Drag = 4 },
      KeyEventType = {},
      TextHorizontalAlignment = { Left = 0, Middle = 1, Right = 2 },
      TextVerticalAlignment = { Top = 0, Middle = 1, Bottom = 2 },
      ImageSource = { Currency = 1 },
      EaseType = { Linear = 0, OutCubic = 1, OutQuad = 2, OutBack = 3, InQuad = 4 },
    },
    game = {
      GetClientUIRoots = function() return roots end,
      GetUICanvasSize = function() return 1600, 900 end,
      GetCurrentDevice = function() return "PC" end,
      GetCustomVariable = function() return nil end,
      SetCustomVariable = function() end,
      InstantiateClientUIControl = function() return nil end,
      DestroyClientUIControl = function() end,
      Tween = function() error("FORBIDDEN: game.Tween called!") end,
      TweenSequence = function() error("FORBIDDEN: game.TweenSequence called!") end,
    },
  }, { __index = _G })

  local chunk = assert(loadfile(lua_path, "t", env))
  chunk()
  env.OnInit()
  env.OnStart()

  local sb = { env = env, stats = stats, by_name = by_name }
  function sb:get_murdoku()
    local M, ad
    local i = 1
    while true do
      local nm, val = debug.getupvalue(env.OnUpdate, i)
      if not nm then break end
      if nm == "Murdoku" then M = val
      elseif nm == "adapter" then ad = val end
      i = i + 1
    end
    return M, ad
  end
  function sb:find(nm) return by_name[nm] end
  function sb:step(n, dt)
    dt = dt or (1 / 60)
    for _ = 1, (n or 1) do env.OnUpdate(dt) end
  end
  function sb:action(ev)
    local M = self:get_murdoku()
    M.current().adapter.on_input(ev)
  end
  function sb:total_writes()
    return stats.set_pos + stats.set_vis + stats.set_scale + stats.set_rot + stats.set_text
  end
  return sb
end

local sb = make_sandbox(script_path)
local M, ad = sb:get_murdoku()
assert(M and ad, "failed to get Murdoku / adapter upvalues")

local checks = {}
local function check(name, ok, detail)
  checks[#checks + 1] = { name = name, ok = (ok == true), detail = tostring(detail or "") }
  if not ok then error("CHECK FAILED [" .. name .. "]: " .. tostring(detail)) end
end

-- 1. 首页稳态 15 帧（触发 _enforce_hidden_subtrees），核验所有叽米舞台/旧纸图标不泄漏
sb:step(15)
local old_m740 = "M740~T7~@tutorial~E127,1,0,-,1,0,-,0"
ad._archive_ready = true
ad._confirmed = { level_id = "@tutorial", state_code = old_m740, moves = 0, elapsed = 0, solved = false }

local coins0, clues0, _, _, pos0, _, _, _, _, jimi0 = M.wallet()
check("legacy_M740_compat_wallet",
  coins0 == 61 and clues0 == 1 and pos0 == 1 and jimi0 == 0,
  string.format("coins=%s clues=%s pos=%s jimi=%s", tostring(coins0), tostring(clues0), tostring(pos0), tostring(jimi0)))

-- 2. 进入调查商城，验证第 3 货架图标与点击热区点亮，右侧叽米动态舞台保持关闭
sb:action({ action = "shop" })
sb:step(2)
check("shop_shelf_jimi_visible",
  sb:find("econ.shop736.jimi.shelf.1")._raw._visible == true
  and sb:find("econ.shop736.jimi.shelf.58")._raw._visible == true
  and sb:find("econ.shop736.hit.jimi")._raw._visible == true,
  "58 shelf leaves + hit.jimi lit")
check("jimi_stage_hidden_before_pick",
  sb:find("econ.shop736.jimi.stage")._raw._visible == false,
  "stage off before pick")

-- 3. 点击第 3 货架「星穹叽米」，验证售价/持有数/选中高亮/舞台启动与 Act1 初始表情
sb:action({ action = "store_jimi" })
sb:step(2)
check("jimi_picked_ui_and_price",
  sb:find("econ.shop736.price")._raw._text == "5 调查币"
  and sb:find("econ.shop736.owned")._raw._text == "持有 0 只"
  and sb:find("econ.shop736.jimi.sel")._raw._visible == true,
  "price=" .. sb:find("econ.shop736.price")._raw._text .. " owned=" .. sb:find("econ.shop736.owned")._raw._text)
check("jimi_stage_active_act1",
  sb:find("econ.shop736.jimi.stage")._raw._visible == true
  and sb:find("econ.shop736.jimi.body.p1")._raw._visible == true
  and sb:find("econ.shop736.jimi.kf.eye_calm.1")._raw._visible == true
  and sb:find("econ.shop736.jimi.kf.eye_smile.1")._raw._visible == false,
  "stage=on, body.p1=on, eye_calm=on")

-- 4. 连续步进完整 10.0s 周期（250 × 0.04s），验证全部 5 幕前瞻直播动作、5 眼型互斥律、流汗配半睁斜视(eye_deadpan)及有效跳动/翼展
local seen = {
  calm = false, deadpan = false, smile = false, wide = false, think = false,
  beakOpen = false, beakClosed = false, sparkOn = false, sweatOn = false,
  sweatWithDeadpan = false, sweatWithThink = false,
  minBodyY = 1e9, maxBodyY = -1e9, maxWingR = -1e9, minWingL = 1e9, maxHatY = -1e9,
}
local bBody = sb:find("econ.shop736.jimi.body")._raw
local bWingL = sb:find("econ.shop736.jimi.wingL")._raw
local bWingR = sb:find("econ.shop736.jimi.wingR")._raw
local bHat = sb:find("econ.shop736.jimi.hat")._raw
local eyeKeys = {"eye_calm", "eye_deadpan", "eye_smile", "eye_wide", "eye_think"}
for step = 1, 250 do
  sb:step(1, 0.04)
  local isCalm    = sb:find("econ.shop736.jimi.kf.eye_calm.1")._raw._visible
  local isDeadpan = sb:find("econ.shop736.jimi.kf.eye_deadpan.1")._raw._visible
  local isSmile   = sb:find("econ.shop736.jimi.kf.eye_smile.1")._raw._visible
  local isWide    = sb:find("econ.shop736.jimi.kf.eye_wide.1")._raw._visible
  local isThink   = sb:find("econ.shop736.jimi.kf.eye_think.1")._raw._visible
  local isSweat   = sb:find("econ.shop736.jimi.fxSweat.p1")._raw._visible
  if isCalm then seen.calm = true end
  if isDeadpan then seen.deadpan = true end
  if isSmile then seen.smile = true end
  if isWide then seen.wide = true end
  if isThink then seen.think = true end
  if sb:find("econ.shop736.jimi.kf.beak_open.1")._raw._visible then seen.beakOpen = true end
  if sb:find("econ.shop736.jimi.kf.beak_closed.1")._raw._visible then seen.beakClosed = true end
  if sb:find("econ.shop736.jimi.fxSparkL.p1")._raw._visible then seen.sparkOn = true end
  if isSweat then
    seen.sweatOn = true
    if isDeadpan then seen.sweatWithDeadpan = true end
    if isThink then seen.sweatWithThink = true end
  end
  if bBody._py < seen.minBodyY then seen.minBodyY = bBody._py end
  if bBody._py > seen.maxBodyY then seen.maxBodyY = bBody._py end
  if bWingR._rz > seen.maxWingR then seen.maxWingR = bWingR._rz end
  if bWingL._rz < seen.minWingL then seen.minWingL = bWingL._rz end
  if bHat._py > seen.maxHatY then seen.maxHatY = bHat._py end
  local lit = 0
  for _, ek in ipairs(eyeKeys) do
    if sb:find("econ.shop736.jimi.kf." .. ek .. ".1")._raw._visible then lit = lit + 1 end
  end
  assert(lit == 1, "eye keyframes not mutually exclusive at step=" .. step .. " lit=" .. lit)
end
check("all_5_acts_and_keyframes_verified",
  seen.calm and seen.deadpan and seen.smile and seen.wide and seen.think
  and seen.beakOpen and seen.beakClosed and seen.sparkOn and seen.sweatOn
  and seen.sweatWithDeadpan and (not seen.sweatWithThink)
  and (seen.maxBodyY - seen.minBodyY) > 6.5 and (seen.maxBodyY - seen.minBodyY) < 12.0
  and seen.maxWingR > 60 and seen.minWingL < -60,
  string.format("bodySpan=%.2f maxWingR=%.1f minWingL=%.1f maxHatY=%.2f sweatDeadpan=%s sweatThink=%s",
    seen.maxBodyY - seen.minBodyY, seen.maxWingR, seen.minWingL, seen.maxHatY,
    tostring(seen.sweatWithDeadpan), tostring(seen.sweatWithThink)))

-- 5. 从星穹叽米切换至线索核验券：确认叽米舞台彻底熄灭 + 749 覆纸动画旧纸呈现叽米定格图标，落平后自动熄灭
sb:action({ action = "store_clue" })
sb:step(2, 1/60)
check("switch_to_clue_749_under_jimi_on",
  sb:find("econ.shop736.jimi.stage")._raw._visible == false
  and sb:find("econ.shop736.jimi.body.p1")._raw._visible == false
  and sb:find("econ.shop736.anim.u.jimi.1")._raw._visible == true,
  "stage=off, body.p1=off, under.jimi.1=on")
sb:step(45, 1/60)
check("after_749_settle_under_jimi_off",
  sb:find("econ.shop736.anim.u.jimi.1")._raw._visible == false,
  "under.jimi.1=off after settle")

-- 6. 非活跃稳态零开销校验（验证 758 星穹叽米动画模块在非选中态 20 帧内对任何 jimi 控件的引擎写入严格为 0）
local w0 = sb.stats.jimi_writes
sb:step(20, 1/60)
check("inactive_steady_zero_jimi_writes", sb.stats.jimi_writes == w0, "jimi_writes_delta=" .. tostring(sb.stats.jimi_writes - w0))

-- 7. 切回星穹叽米并完成购买闭环（弹窗单位「只」 -> 扣 5 币 -> 存档编码 J1 -> 确认后入包）
sb:action({ action = "store_jimi" })
sb:step(2)
sb:action({ action = "store_buy" })
sb:step(1)
check("buy_confirm_popup_unit",
  sb:find("econ.shop736.amount")._raw._text == "花费 5 调查币　·　购买 1 只",
  sb:find("econ.shop736.amount")._raw._text)

local ok_buy, msg_buy = M.trade("buy", "jimi")
check("trade_buy_jimi_accepted", ok_buy == true and ad._save_pending ~= nil,
  "ok=" .. tostring(ok_buy) .. " msg=" .. tostring(msg_buy))
local encoded = ad._save_pending.state_code
check("archive_encoded_with_J1", encoded:find("J1$") ~= nil, "state_code=" .. tostring(encoded))

-- 模拟存档回执确认（走真实 Murdoku.restore 闭环）并核对钱包余额与叽米数量
local saved_copy = {
  level_id = ad._save_pending.level_id,
  state_code = ad._save_pending.state_code,
  moves = ad._save_pending.moves,
  elapsed = ad._save_pending.elapsed,
  solved = ad._save_pending.solved,
}
M.restore(saved_copy)
sb:step(1)
local coins1, clues1, _, _, pos1, _, _, _, _, jimi1 = M.wallet()
check("wallet_after_buy_jimi",
  coins1 == coins0 - 5 and clues1 == 1 and pos1 == 1 and jimi1 == 1
  and sb:find("econ.shop736.status")._raw._text == "星穹叽米已入包",
  string.format("coins=%d clues=%d pos=%d jimi=%d status=%s", coins1, clues1, pos1, jimi1, sb:find("econ.shop736.status")._raw._text))

-- 8. 退出商城进入调查背包，确认叽米自动出现在第 3 槽（slot02）、×1、详情与高亮正确，且离开商城后叽米舞台全部关闭
sb:action({ action = "store_leave" })
sb:action({ action = "bag" })
sb:step(2)
check("bag_jimi_slot_visible",
  sb:find("econ.bag741.item.jimi.1")._raw._visible == true
  and sb:find("econ.bag741.qty.jimi")._raw._visible == true
  and sb:find("econ.bag741.qty.jimi")._raw._text == "×1"
  and sb:find("econ.shop736.jimi.stage")._raw._visible == false,
  "qty=" .. sb:find("econ.bag741.qty.jimi")._raw._text)

sb:action({ action = "econ_jimi" })
sb:step(2)
check("bag_jimi_selected_detail",
  sb:find("econ.bag741.art742.slot02.select.face")._raw._visible == true
  and sb:find("econ.bag741.title")._raw._text == "星穹叽米"
  and sb:find("econ.bag741.meta")._raw._text == "持有 1 只",
  "title=" .. sb:find("econ.bag741.title")._raw._text .. " meta=" .. sb:find("econ.bag741.meta")._raw._text)

local f = assert(io.open(out_json, "w"))
f:write("{\n  \"passed\": true,\n  \"totalChecks\": " .. #checks .. ",\n  \"checks\": [\n")
for i, c in ipairs(checks) do
  local esc = c.detail:gsub("\\", "\\\\"):gsub('"', '\\"')
  f:write(string.format('    {"name": "%s", "ok": %s, "detail": "%s"}%s\n', c.name, c.ok and "true" or "false", esc, i < #checks and "," or ""))
end
f:write("  ]\n}\n")
f:close()
io.write("VERIFY_758_ALL_PASSED (" .. #checks .. " checks)\n")
for _, c in ipairs(checks) do
  io.write(string.format("  [OK] %-38s %s\n", c.name, c.detail))
end
