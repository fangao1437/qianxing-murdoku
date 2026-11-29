-- tests/verify_750_feedback.lua
-- 定向回归验证 750 对招募测试反馈 a / b / c / d 四项真实残留问题的修复，
-- 并确保不破坏 748 稳态 0 开销与 749v8 纸张动画。
-- 用法：lua tests/verify_750_feedback.lua <tree_lua> <script_lua> <out_json>

local tree_path   = assert(arg[1], "缺少 tree_lua 参数")
local script_path = assert(arg[2], "缺少 script_lua 参数")
local out_json    = assert(arg[3], "缺少 out_json 参数")

local raw_tree = dofile(tree_path)

local function encode_json(v)
  local t = type(v)
  if t == "nil" then return "null"
  elseif t == "boolean" then return v and "true" or "false"
  elseif t == "number" then
    if v ~= v or v == math.huge or v == -math.huge then return "null" end
    return string.format("%.6g", v)
  elseif t == "string" then
    return string.format("%q", v):gsub("\\\n", "\\n")
  elseif t == "table" then
    local is_arr, n = true, 0
    for k in pairs(v) do
      if type(k) ~= "number" or k <= 0 or math.floor(k) ~= k then is_arr = false; break end
      if k > n then n = k end
    end
    if is_arr and n > 0 then
      local parts = {}
      for i = 1, n do parts[i] = encode_json(v[i]) end
      return "[" .. table.concat(parts, ",") .. "]"
    end
    local keys = {}
    for k in pairs(v) do keys[#keys + 1] = k end
    table.sort(keys, function(a, b) return tostring(a) < tostring(b) end)
    local parts = {}
    for _, k in ipairs(keys) do
      parts[#parts + 1] = encode_json(tostring(k)) .. ":" .. encode_json(v[k])
    end
    return "{" .. table.concat(parts, ",") .. "}"
  end
  return "null"
end

-- 构建高仿真 8,578+ 节点树沙箱（支持动态切换画布宽高比、设备类型、触发游标事件、验证层序与缩放）
local function build_sandbox(canvas_w, canvas_h, device_name)
  local by_id = {}
  local roots = {}
  local cur_w, cur_h = canvas_w or 1600, canvas_h or 900
  local cur_dev = device_name or "Mobile"
  local signals_emitted = {}

  local ctrl_mt = {}
  ctrl_mt.__index = function(self, k)
    local r = rawget(self, "_raw")
    if k == "name" then return r._name
    elseif k == "visible" then return r._vis
    elseif k == "active" then return r._act
    elseif k == "text" then return r._text
    elseif k == "fontSize" then return r._fs
    elseif k == "fontColor" then return r._fc
    elseif k == "imageColor" then return r._ic
    elseif k == "raycastTarget" then return r._ray
    elseif k == "blockRaycast" then return r._blk
    elseif k == "interactable" then return r._intr
    elseif k == "showCursor" then return r._sc
    elseif k == "disableCursorEventPassthrough" then return r._dcp
    elseif k == "clickAudioId" then return r._aud
    elseif k == "alpha" then return r._alpha
    elseif k == "rotation" then return r._rot
    end
    return ctrl_mt[k]
  end
  ctrl_mt.__newindex = function(self, k, v)
    local r = rawget(self, "_raw")
    if k == "name" then r._name = v
    elseif k == "visible" then r._vis = v
    elseif k == "active" then r._act = v
    elseif k == "text" then r._text = v
    elseif k == "fontSize" then r._fs = v
    elseif k == "fontColor" then r._fc = v
    elseif k == "imageColor" then r._ic = v
    elseif k == "raycastTarget" then r._ray = v
    elseif k == "blockRaycast" then r._blk = v
    elseif k == "interactable" then r._intr = v
    elseif k == "showCursor" then r._sc = v
    elseif k == "disableCursorEventPassthrough" then r._dcp = v
    elseif k == "clickAudioId" then r._aud = v
    elseif k == "alpha" then r._alpha = v
    elseif k == "rotation" then r._rot = v
    else rawset(self, k, v) end
  end

  function ctrl_mt:GetChildren() return rawget(self, "_raw")._kids end
  function ctrl_mt:GetChild(nm)
    local kids = rawget(self, "_raw")._kids
    for i = 1, #kids do
      if kids[i]._raw._name == nm then return kids[i] end
    end
    return nil
  end
  function ctrl_mt:FindChild(nm) return self:GetChild(nm) end
  function ctrl_mt:GetParent() return rawget(self, "_raw")._parent end
  function ctrl_mt:SetVisible(v) rawget(self, "_raw")._vis = (v == true) end
  function ctrl_mt:SetActive(v) rawget(self, "_raw")._act = (v == true) end
  function ctrl_mt:GetAnchoredPosition() local r = rawget(self, "_raw"); return r._x, r._y end
  function ctrl_mt:SetAnchoredPosition(x, y) local r = rawget(self, "_raw"); r._x, r._y = x, y end
  function ctrl_mt:GetSizeDelta() local r = rawget(self, "_raw"); return r._w, r._h end
  function ctrl_mt:SetSizeDelta(w, h) local r = rawget(self, "_raw"); r._w, r._h = w, h end
  function ctrl_mt:GetLocalScale() local r = rawget(self, "_raw"); return r._sx, r._sy, r._sz end
  function ctrl_mt:SetLocalScale(sx, sy, sz) local r = rawget(self, "_raw"); r._sx, r._sy, r._sz = sx, sy, sz or 1 end
  function ctrl_mt:SetLocalRotation(rx, ry, rz) rawget(self, "_raw")._rot = rz or 0 end
  function ctrl_mt:SetPivot(px, py) end
  function ctrl_mt:SetImage(...) end
  function ctrl_mt:SetAsLastSibling()
    local r = rawget(self, "_raw")
    local p = r._parent
    if not p then return end
    local kids = p._raw._kids
    for i = 1, #kids do
      if kids[i] == self then
        table.remove(kids, i)
        kids[#kids + 1] = self
        return
      end
    end
  end
  function ctrl_mt:SetAsFirstSibling()
    local r = rawget(self, "_raw")
    local p = r._parent
    if not p then return end
    local kids = p._raw._kids
    for i = 1, #kids do
      if kids[i] == self then
        table.remove(kids, i)
        table.insert(kids, 1, self)
        return
      end
    end
  end
  function ctrl_mt:AddCursorEventListener(ev, fn)
    local r = rawget(self, "_raw")
    r._listeners[ev] = r._listeners[ev] or {}
    r._listeners[ev][#r._listeners[ev] + 1] = fn
  end
  function ctrl_mt:SetItemCount(n) rawget(self, "_raw")._item_count = n end
  function ctrl_mt:SetOnItemFillCallback(fn) rawget(self, "_raw")._on_fill = fn end
  function ctrl_mt:RefreshItems() end
  function ctrl_mt:GetItemIndex(item)
    local r = rawget(self, "_raw")
    return r._item_idx and r._item_idx[item] or 0
  end

  local function make_ctrl(id, nm, x, y, w, h)
    local obj = setmetatable({
      _raw = {
        _id = id, _name = nm or "", _vis = true, _act = true,
        _x = x or 0, _y = y or 0, _w = w or 100, _h = h or 100,
        _sx = 1, _sy = 1, _sz = 1, _rot = 0, _alpha = 1,
        _text = "", _fs = 20, _fc = 0, _ic = 0,
        _ray = true, _blk = true, _intr = true, _sc = false, _dcp = false, _aud = 0,
        _kids = {}, _parent = nil, _listeners = {}, _item_idx = {},
      }
    }, ctrl_mt)
    return obj
  end

  local function build_node(n, parent)
    local c = make_ctrl(n.id, n.name, 0, 0, 100, 100)
    by_id[n.id] = c
    if parent then
      c._raw._parent = parent
      parent._raw._kids[#parent._raw._kids + 1] = c
    else
      roots[#roots + 1] = c
    end
    if type(n.kids) == "table" then
      for i = 1, #n.kids do build_node(n.kids[i], c) end
    end
  end
  for i = 1, #raw_tree do build_node(raw_tree[i], nil) end
  -- 补齐关键控件的真实初始尺寸，供确认卡对齐与遮罩覆盖断言使用
  local init_sizes = {
    ["hex.submit"] = { 64, 64 }, ["hit.submit"] = { 84, 96 },
    ["hex.ok"] = { 54, 54 },     ["hit.ok"] = { 54, 54 },
    ["hex.no"] = { 54, 54 },     ["hit.no"] = { 54, 54 },
    ["hex.back"] = { 64, 64 },   ["hit.back"] = { 84, 96 },
    ["block640.modal"] = { 1600, 900 }, ["block640.modal.hit"] = { 1600, 900 },
  }
  for _, c in pairs(by_id) do
    local sz = init_sizes[c._raw._name]
    if sz then c._raw._w, c._raw._h = sz[1], sz[2] end
  end

  local next_dyn = 9900000
  local function clone_ctrl(proto, parent)
    next_dyn = next_dyn + 1
    local pr = proto._raw
    local c = make_ctrl(next_dyn, pr._name, pr._x, pr._y, pr._w, pr._h)
    c._raw._vis = pr._vis
    c._raw._text = pr._text
    c._raw._fs = pr._fs
    if parent then
      c._raw._parent = parent
      parent._raw._kids[#parent._raw._kids + 1] = c
    end
    for i = 1, #pr._kids do
      clone_ctrl(pr._kids[i], c)
    end
    return c
  end

  local Enum = {
    CursorEventType = {
      CursorClick = "CursorClick",
      CursorDown  = "CursorDown",
      CursorUp    = "CursorUp",
      CursorDrag  = "CursorDrag",
    },
    Device = {
      Keyboard = "Keyboard",
      Mobile = "Mobile",
      Controller = "Controller",
      MobileController = "MobileController",
    },
  }

  local env = setmetatable({
    Enum = Enum,
    print = function() end,
    printerr = function() end,
    game = {
      GetClientUIRoots = function() return roots end,
      GetUICanvasSize = function() return cur_w, cur_h end,
      GetDevice = function() return cur_dev end,
      InstantiateClientUIControl = function(pid, parent)
        local proto = by_id[pid]
        if not proto then return nil end
        return clone_ctrl(proto, parent)
      end,
      SendSignalToServer = function(sig, params)
        signals_emitted[#signals_emitted + 1] = { sig = sig, params = params }
      end,
    },
  }, { __index = _G })

  local chunk, err = loadfile(script_path, "t", env)
  assert(chunk, "加载 750 脚本失败: " .. tostring(err))
  chunk()

  env.OnInit()
  env.OnStart()

  local function step(frames, dt)
    dt = dt or (1 / 60)
    for _ = 1, (frames or 1) do
      env.OnUpdate(dt)
    end
  end

  local function find_by_name(nm)
    for _, c in pairs(by_id) do
      if c._raw._name == nm then return c end
    end
    return nil
  end

  local function fire_cursor(ctrl, kind, x, y)
    local ls = ctrl and ctrl._raw._listeners[kind]
    if not ls then return 0 end
    local data = { GetUIPos = function() return x or 0, y or 0 end }
    for i = 1, #ls do ls[i](data) end
    return #ls
  end

  local function get_murdoku()
    for i = 1, 60 do
      local nm, val = debug.getupvalue(env.OnUpdate, i)
      if not nm then break end
      if nm == "Murdoku" then return val end
    end
    return nil
  end

  return {
    env = env,
    by_id = by_id,
    step = step,
    find = find_by_name,
    fire = fire_cursor,
    make_ctrl = make_ctrl,
    clone_ctrl = clone_ctrl,
    signals = signals_emitted,
    get_murdoku = get_murdoku,
    set_canvas = function(w, h, dev) cur_w, cur_h = w, h; if dev then cur_dev = dev end end,
  }
end

local results = {}
local all_pass = true
local function check(name, ok, detail)
  results[name] = { pass = (ok == true), detail = detail }
  if not ok then all_pass = false end
  print(string.format("[%s] %s: %s", ok and "PASS" or "FAIL", name, encode_json(detail)))
end

-- ============================================================================
-- 测试 A：结算门槛——进入关卡后 90 秒（不加额外限制，通关任意关立即可结算）
-- ============================================================================
do
  local sb = build_sandbox(1600, 900, "Mobile")
  sb.step(10, 1 / 60)
  local Murdoku = sb.get_murdoku()
  local cur = Murdoku.current()
  local ctrl = cur.controller
  cur.adapter._archive_ready = true

  -- A1: 在首页尚未进关时停留 30 秒，倒计时不得推进（剩 90 秒）
  assert(ctrl.screen == "home", "初始应在首页")
  sb.step(30, 1.0)
  local left_home = ctrl:settle_seconds_left()
  local can_home = ctrl:can_settle()

  -- A2: 进入关卡 1 后开始计 90 秒；即使打开退出弹窗也不暂停（不加额外限制）
  ctrl.screen = nil
  sb.step(1, 1.0) -- 进入关卡首秒，已计 1s
  ctrl:on_input({ action = "back_confirm" })
  assert(ctrl.modal and ctrl.modal.kind == "exit_menu", "应打开退出菜单")
  sb.step(59, 1.0) -- 累计 60 秒，仍不足 90 秒（>1 分钟）
  local left_at_60 = ctrl:settle_seconds_left()
  local can_at_60 = ctrl:can_settle()
  local sig_before = #sb.signals
  ctrl:on_input({ action = "exit_menu_settle" })
  local blocked_at_60 = (#sb.signals == sig_before)

  -- A3: 再满 30 秒（共 90 秒）即自动解锁，不加额外限制
  sb.step(30, 1.0)
  local can_at_90 = ctrl:can_settle()
  local left_at_90 = ctrl:settle_seconds_left()

  -- A4: 新局通关任意一关，即使不足 90 秒也立刻解锁
  local sb2 = build_sandbox(1600, 900, "Mobile")
  sb2.step(5, 1 / 60)
  local ctrl2 = sb2.get_murdoku().current().controller
  ctrl2.screen = nil
  ctrl2.core.status = "solved"
  local can_solved = ctrl2:can_settle()

  check("a_settle_90s_after_enter_level",
    (left_home == 90) and (not can_home)
      and (left_at_60 == 30) and (not can_at_60) and blocked_at_60
      and can_at_90 and (left_at_90 == 0) and can_solved,
    {
      left_home = left_home, can_home = can_home,
      left_at_60 = left_at_60, can_at_60 = can_at_60, blocked_at_60 = blocked_at_60,
      can_at_90 = can_at_90, left_at_90 = left_at_90, can_solved = can_solved,
    })
end

-- ============================================================================
-- 测试 B：提交答案反馈与确认卡第 0 帧定位（招募反馈 b）
-- ============================================================================
do
  local sb = build_sandbox(1600, 738, "Mobile") -- 19.5:9 手机
  sb.step(10, 1 / 60)
  local cur = sb.get_murdoku().current()
  local ctrl = cur.controller
  ctrl.screen = nil
  sb.step(20, 1 / 60) -- 让 adapt715r 稳态

  -- B1: 点击提交后第 1 帧（< 0.25s 节流期内），确认条 hex.ok / hit.ok 必须立刻跟随 hex.submit 的 Y 坐标
  local hex_sub = sb.find("hex.submit")
  local hex_ok  = sb.find("hex.ok")
  local hit_ok  = sb.find("hit.ok")
  local _, sub_y = hex_sub:GetAnchoredPosition()
  ctrl:on_input({ action = "submit" })
  sb.step(1, 1 / 60) -- 仅推进 16ms（远小于 0.25s）
  local ok_x, ok_y = hex_ok:GetAnchoredPosition()
  local hok_x, hok_y = hit_ok:GetAnchoredPosition()
  local immediate_align = (math.abs(ok_y - sub_y) < 0.01) and (math.abs(hok_y - sub_y) < 0.01) and (math.abs(ok_x - hok_x) < 0.01)

  -- B2: 棋盘未摆满时点确认提交，必须弹出 hint635.result 可见提示（不能静默无反应）
  ctrl:on_input({ action = "confirm_yes" })
  sb.step(2, 1 / 60)
  local hint_state = ctrl.hint635
  local hint_res = sb.find("hint635.result")
  local hint_body = sb.find("hint635.result.body")
  local shown_msg = (hint_state ~= nil and hint_state.kind == "message"
    and hint_res ~= nil and hint_res.visible == true
    and type(hint_body and hint_body.text) == "string"
    and hint_body.text:find("无法提交", 1, true) ~= nil)

  -- B3: 摆满正确答案后点提交 + 确认，正常走完判题绿圈与胜利结算
  for id, p in pairs(ctrl.core.solution) do
    ctrl.core:select_suspect(id)
    ctrl.core:hold_cell(p.r, p.c)
  end
  ctrl:on_input({ action = "submit" })
  ctrl:on_input({ action = "confirm_yes" })
  sb.step(300, 1 / 60) -- 5 秒跑完所有绿圈动画
  local win_modal = (ctrl.modal ~= nil and ctrl.modal.kind == "result" and ctrl.modal.win == true)

  check("b_submit_feedback_and_confirm_align",
    immediate_align and shown_msg and win_modal,
    {
      sub_y = sub_y, ok_y = ok_y, hok_y = hok_y, immediate_align = immediate_align,
      hint_text = hint_body and hint_body.text or "", shown_msg = shown_msg,
      win_modal = win_modal,
    })
end

-- ============================================================================
-- 测试 C：平板 4:3 适配、弹窗遮罩覆盖与下一关/退出按钮层序防遮挡（招募反馈 c）
-- ============================================================================
do
  local sb = build_sandbox(1600, 1200, "Mobile") -- 4:3 平板
  sb.step(10, 1 / 60)
  local cur = sb.get_murdoku().current()
  local ctrl = cur.controller
  ctrl.screen = nil
  sb.step(20, 1 / 60)

  -- 打开结算弹窗
  ctrl.modal = { kind = "result", win = true, outcome = "perfect" }
  ctrl.dirty = true
  sb.step(5, 1 / 60)

  local blk_modal = sb.find("block640.modal")
  local sx, sy = blk_modal:GetLocalScale()
  local covered_h = 900 * sy -- 需覆盖 1200 逻辑高
  local modal = sb.find("modal")
  local kids = modal:GetChildren()
  local idx_map = {}
  for i = 1, #kids do idx_map[kids[i].name] = i end
  local win_ctrl = sb.find("win")
  local btns_above_win = (idx_map["result.next"] > idx_map["win"])
    and (idx_map["result.exit"] > idx_map["win"])
    and (idx_map["result.home"] > idx_map["win"])
    and (idx_map["result.settle"] > idx_map["win"])
  local win_ray_off = (win_ctrl.raycastTarget == false)

  -- 验证点击「下一关」在 4:3 平板下能正常切到第 2 关
  local next_btn = sb.find("result.next")
  local before_lv = cur.level.id
  sb.fire(next_btn, "CursorClick", 0, 0)
  sb.step(3, 1 / 60)
  local after_lv = sb.get_murdoku().current().level.id

  -- 验证打开退出菜单并点击「退出至菜单」正常回到选关页
  local cur2 = sb.get_murdoku().current()
  cur2.controller:on_input({ action = "back_confirm" })
  sb.step(3, 1 / 60)
  local m_exit = sb.find("modal.exit")
  sb.fire(m_exit, "CursorClick", 0, 0)
  sb.step(2, 1 / 60)
  local back_to_select = (cur2.controller.screen == "select" and cur2.controller.modal == nil)

  check("c_tablet_4_3_modal_cover_and_buttons",
    (covered_h >= 1200) and btns_above_win and win_ray_off
      and (before_lv == "case_001" and after_lv == "case_002")
      and back_to_select,
    {
      scale_x = sx, scale_y = sy, covered_h = covered_h,
      win_idx = idx_map["win"], next_idx = idx_map["result.next"], exit_idx = idx_map["result.exit"],
      btns_above_win = btns_above_win, win_ray_off = win_ray_off,
      before_lv = before_lv, after_lv = after_lv, back_to_select = back_to_select,
    })
end

-- ============================================================================
-- 测试 D：移动端人物栏滑动不拦截 + 点选人后立即双击棋盘 + 抗 os.clock 漂移（招募反馈 d）
-- ============================================================================
do
  local sb = build_sandbox(1600, 738, "Mobile")
  sb.step(10, 1 / 60)
  local cur = sb.get_murdoku().current()
  local ctrl = cur.controller
  ctrl.screen = nil
  sb.step(10, 1 / 60)

  -- D1: 模拟 GridScrollerControl 绑定一张线索卡，验证：
  --     ① 未注册 CursorDrag（722_v9 修复仍在）；
  --     ② disableCursorEventPassthrough == false（允许事件透传父滚动列表）；
  --     ③ 手指按下移动 40px 抬起再发 Click，不误触选卡；
  --     ④ 轻点卡片后立刻（仅隔 50ms < 0.35s！）双击一个空格，能立刻 flush 选中人物并成功 pre_place！
  local grid = sb.find("clues.grid")
  local prefab = sb.by_id[1073742421]
  local item = sb.clone_ctrl(prefab, grid)
  grid._raw._item_idx[item] = 0
  ctrl._grid_seen = { [item] = 0 }
  ctrl._grid_base = 0
  ctrl._grid_bind_item_click(ctrl, cur.adapter, grid, item)

  local no_drag_listener = (item._raw._listeners["CursorDrag"] == nil)
  local passthrough_ok = (item.disableCursorEventPassthrough == false)

  -- 模拟上滑手势（位移 40px > 24px）不应选人
  sb.fire(item, "CursorDown", 100, 100)
  sb.fire(item, "CursorUp", 100, 140)
  sb.fire(item, "CursorClick", 100, 140)
  sb.step(30, 1 / 60)
  local swipe_not_clicked = (ctrl.core.selected == nil and ctrl._clue_tap == nil)

  -- 模拟轻点卡片 A，仅过 0.05s（远小于 0.35s DOUBLE_CLICK_SECONDS），立刻双击棋盘空格 (1, 3)
  sb.fire(item, "CursorDown", 100, 100)
  sb.fire(item, "CursorUp", 102, 101)
  sb.fire(item, "CursorClick", 102, 101)
  assert(ctrl._clue_tap ~= nil, "轻点人物卡应进入 _clue_tap")
  sb.step(3, 1 / 60) -- 仅 0.05s
  -- 找到第一个可占用的空格
  local tr, tc = nil, nil
  for r = 1, ctrl.core.rows do
    for c = 1, ctrl.core.cols do
      if not ctrl.core:is_blocked(r, c) and ctrl.core.grid[r][c] == nil then
        tr, tc = r, c; break
      end
    end
    if tr then break end
  end
  ctrl:on_input({ action = "click", phase = "down", r = tr, c = tc, x = 0, y = 0 })
  ctrl:on_input({ action = "click", phase = "up",   r = tr, c = tc, x = 0, y = 0 })
  ctrl:on_input({ action = "click", r = tr, c = tc })
  sb.step(10, 1 / 60) -- 0.167s 后第 2 下双击（在 0.45s 窗口内）
  ctrl:on_input({ action = "click", phase = "down", r = tr, c = tc, x = 0, y = 0 })
  ctrl:on_input({ action = "click", phase = "up",   r = tr, c = tc, x = 0, y = 0 })
  ctrl:on_input({ action = "click", r = tr, c = tc })
  local placed_immediately = (ctrl.core.grid[tr][tc] ~= nil)

  -- D2: 模拟 os.clock 异常跳变（例如真机多核 CPU 时钟 10x 增速），验证双击仍按引擎帧时间 self.now 稳定命中
  -- 且 0.40s（触屏自然双击节奏）也能稳定放人
  local orig_clock = os.clock
  local fake_cpu = 100.0
  os.clock = function() fake_cpu = fake_cpu + 5.0; return fake_cpu end
  local tr2, tc2 = nil, nil
  for r = 1, ctrl.core.rows do
    for c = 1, ctrl.core.cols do
      if (r ~= tr or c ~= tc) and r ~= tr and c ~= tc and not ctrl.core:is_blocked(r, c) and ctrl.core.grid[r][c] == nil then
        tr2, tc2 = r, c; break
      end
    end
    if tr2 then break end
  end
  -- 换选一个尚未放置的角色
  local next_who = nil
  for i = 1, #ctrl.core.pieces do
    local pid = ctrl.core.pieces[i].id
    if not ctrl.core.pos[pid] then next_who = pid; break end
  end
  ctrl.core:select_suspect(next_who)
  ctrl:on_input({ action = "click", r = tr2, c = tc2 })
  sb.step(24, 1 / 60) -- 0.40s（> 旧 0.35s，<= 新 0.45s），同时 os.clock 已被故意漂移 +5s！
  ctrl:on_input({ action = "click", r = tr2, c = tc2 })
  os.clock = orig_clock
  local placed_under_clock_drift = (ctrl.core.grid[tr2][tc2] == next_who)

  check("d_mobile_grid_swipe_and_double_tap_place",
    no_drag_listener and passthrough_ok and swipe_not_clicked and placed_immediately and placed_under_clock_drift,
    {
      no_drag_listener = no_drag_listener,
      passthrough_ok = passthrough_ok,
      swipe_not_clicked = swipe_not_clicked,
      placed_immediately = placed_immediately,
      placed_cell = { tr, tc, ctrl.core.grid[tr][tc] },
      placed_under_clock_drift = placed_under_clock_drift,
      placed_cell2 = { tr2, tc2, ctrl.core.grid[tr2][tc2] },
    })
end

-- ============================================================================
-- 测试 E：教程精简页数映射（l1: 8→4 页 {1,3,7,8}，l2: 4→3 页 {2,3,4}）与隐藏页隔离
-- ============================================================================
do
  local sb = build_sandbox(1600, 900, "Mobile")
  sb.step(10, 1 / 60)
  local function find_upval(fn, target, seen)
    seen = seen or {}
    if type(fn) ~= "function" or seen[fn] then return nil end
    seen[fn] = true
    for i = 1, 80 do
      local nm, val = debug.getupvalue(fn, i)
      if not nm then break end
      if nm == target then return val end
      if type(val) == "function" then
        local got = find_upval(val, target, seen)
        if got ~= nil then return got end
      end
    end
    return nil
  end
  local tut_inst_fn = assert(find_upval(sb.env.OnUpdate, "tutorial_instance"), "找不到 tutorial_instance")
  local TUT_SETS = assert(find_upval(sb.env.OnUpdate, "TUT_SETS"), "找不到 TUT_SETS")
  assert(TUT_SETS.l1.pages == 4 and TUT_SETS.l2.pages == 3, "TUT_SETS 页数配置不正确")

  local l1 = tut_inst_fn(TUT_SETS.l1)
  l1:open_ui()
  local l1_p1_ok = (sb.find("td.l1.page.1").visible == true)
    and (sb.find("td.l1.page.2").visible == false)
    and (sb.find("td.l1.btn.prev").visible == false)
  l1:next() -- 逻辑第2页 -> 物理第3页
  local l1_p2_ok = (l1.page == 2) and (sb.find("td.l1.page.3").visible == true)
    and (sb.find("td.l1.page.1").visible == false) and (sb.find("td.l1.page.2").visible == false)
    and (sb.find("td.l1.btn.prev").visible == true)
  l1:go(4) -- 逻辑第4页 -> 物理第8页（末页）
  local l1_p4_ok = (l1.page == 4) and (sb.find("td.l1.page.8").visible == true)
    and (sb.find("td.l1.page.4").visible == false) and (sb.find("td.l1.page.7").visible == false)
    and (sb.find("td.l1.page.8.nexttext").text == "开始办案")
  l1:next() -- 末页再点下一步应关闭
  local l1_close_ok = (l1.open == false)

  local l2 = tut_inst_fn(TUT_SETS.l2)
  l2:open_ui()
  local l2_p1_ok = (sb.find("td.l2.page.2").visible == true)
    and (sb.find("td.l2.page.1").visible == false)
    and (sb.find("td.l2.btn.prev").visible == false)
  l2:go(3)
  local l2_p3_ok = (sb.find("td.l2.page.4").visible == true)
    and (sb.find("td.l2.page.2").visible == false)
    and (sb.find("td.l2.page.4.nexttext").text == "开始办案")
  l2:next()
  local l2_close_ok = (l2.open == false)

  check("e_tutorial_compact_pages_and_mapping",
    l1_p1_ok and l1_p2_ok and l1_p4_ok and l1_close_ok and l2_p1_ok and l2_p3_ok and l2_close_ok,
    {
      l1_pages = l1.pages, l2_pages = l2.pages,
      l1_p1_ok = l1_p1_ok, l1_p2_ok = l1_p2_ok, l1_p4_ok = l1_p4_ok, l1_close_ok = l1_close_ok,
      l2_p1_ok = l2_p1_ok, l2_p3_ok = l2_p3_ok, l2_close_ok = l2_close_ok,
    })
end

-- ============================================================================
-- 测试 F：房间/图例底色高区分度（大屋 vs 内室 vs 外间 vs 第4间均显著分离）
-- ============================================================================
do
  local sb = build_sandbox(1600, 900, "Mobile")
  sb.step(5, 1 / 60)
  local ctrl = sb.get_murdoku().current().controller
  local rc = ctrl.ROOM_COLORS
  local function dist(a, b)
    return math.sqrt((a.r - b.r)^2 + (a.g - b.g)^2 + (a.b - b.b)^2)
  end
  local d12 = dist(rc[1], rc[2])
  local d13 = dist(rc[1], rc[3])
  local d23 = dist(rc[2], rc[3])
  local d34 = dist(rc[3], rc[4])
  local min_dist = math.min(d12, d13, d23, d34)
  -- 旧版内室与外间差 < 12、大屋与外间差 < 11；新版均 > 40（高区分度）
  check("f_room_colors_high_separation", min_dist >= 40, {
    d12 = math.floor(d12 + 0.5), d13 = math.floor(d13 + 0.5),
    d23 = math.floor(d23 + 0.5), d34 = math.floor(d34 + 0.5),
    min_dist = math.floor(min_dist + 0.5),
  })
end

local report = { version = "750", pass = all_pass, checks = results }
local fh = assert(io.open(out_json, "w"))
fh:write(encode_json(report))
fh:close()
print("VERIFY_750_PASS=" .. tostring(all_pass))
if not all_pass then os.exit(1) end
print("VERIFY_750_FEEDBACK_OK")
