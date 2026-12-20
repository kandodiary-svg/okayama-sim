extends Node3D
# 岡山駅前の同じ形（今のブラウザ版から書き出した GLB）を描いて、1 秒あたりのコマ数を自動で測る。
# A: 今の版と同じ画素数（2520x1443 相当）・MSAA 4x・影あり・遠くを自動で粗く(LOD)
# B: A と同じで LOD なし（ブラウザと全く同じ三角形の数）
# C: A で画素を半分の縦横で描いて FSR で引き伸ばす
# D: A でカメラを 1 回転（いろいろな向き）
const RESULT_URL := "https://trial-godot-web.okayama-sim.pages.dev/result.html#"
var info := {}
var cam: Camera3D
var label: Label
var phases := []
var phase := -1
var t_phase := 0.0
var frames := []
var results := {}
var base_quat := Quaternion()
var started := false
var warm := 0.0

func _ready():
	var f := FileAccess.open("res://scene_info.json", FileAccess.READ)
	info = JSON.parse_string(f.get_as_text())
	var ps: PackedScene = load("res://okayama_eki.glb")
	add_child(ps.instantiate())
	cam = Camera3D.new()
	var c = info["cam"]
	cam.position = Vector3(c["pos"][0], c["pos"][1], c["pos"][2])
	base_quat = Quaternion(c["quat"][0], c["quat"][1], c["quat"][2], c["quat"][3])
	cam.quaternion = base_quat
	cam.fov = c["fov"]
	cam.near = max(0.1, c["near"])
	cam.far = c["far"]
	add_child(cam)
	cam.current = true
	var sun := DirectionalLight3D.new()
	var s = info["sun"][0] if info["sun"].size() > 0 else {"dir": [0.4, 0.8, 0.3], "color": 0xffffff, "i": 1.0}
	var d := Vector3(s["dir"][0], s["dir"][1], s["dir"][2]).normalized()
	add_child(sun)
	sun.look_at_from_position(d * 100.0, Vector3.ZERO, Vector3.UP if abs(d.y) < 0.99 else Vector3.FORWARD)
	sun.light_color = Color.hex((int(s["color"]) << 8) | 0xff)
	sun.light_energy = float(s["i"])
	sun.shadow_enabled = true
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
	sun.directional_shadow_max_distance = 100.0
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	var bg = info.get("bg")
	if bg == null and info.get("fog") != null: bg = info["fog"]["color"]
	if bg == null: bg = 0x9ec3e6
	env.background_color = Color.hex((int(bg) << 8) | 0xff)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	var h = info["hemi"][0] if info["hemi"].size() > 0 else {"sky": 0xcfe3ff, "i": 0.6}
	env.ambient_light_color = Color.hex((int(h["sky"]) << 8) | 0xff)
	env.ambient_light_energy = float(h["i"])
	if info.get("fog") != null:
		env.fog_enabled = true
		env.fog_light_color = Color.hex((int(info["fog"]["color"]) << 8) | 0xff)
		env.fog_density = 0.0008
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)
	label = Label.new()
	label.position = Vector2(16, 16)
	label.add_theme_font_size_override("font_size", 22)
	label.add_theme_color_override("font_outline_color", Color.BLACK)
	label.add_theme_constant_override("outline_size", 6)
	add_child(label)
	phases = [
		{"name": "A_same_pixels_LOD", "scale": 1.0, "fsr": false, "lod": true, "rot": false},
		{"name": "B_same_pixels_noLOD", "scale": 1.0, "fsr": false, "lod": false, "rot": false},
		{"name": "C_FSR_half", "scale": 0.5, "fsr": true, "lod": true, "rot": false},
		{"name": "D_rotate_LOD", "scale": 1.0, "fsr": false, "lod": true, "rot": true},
	]

func _base_scale() -> float:
	# 今のブラウザ版は 1440x825 の窓を 1.75 倍の 2520x1443 で描く。窓の実際の画素から同じ数に合わせる
	var w := float(get_viewport().get_visible_rect().size.x)
	var phys := float(DisplayServer.window_get_size().x)
	return clamp(2520.0 / max(phys, 1.0), 0.25, 2.0)

func _apply(p):
	var vp := get_viewport()
	vp.scaling_3d_mode = Viewport.SCALING_3D_MODE_FSR2 if p["fsr"] else Viewport.SCALING_3D_MODE_BILINEAR
	vp.scaling_3d_scale = _base_scale() * p["scale"]
	vp.mesh_lod_threshold = 1.0 if p["lod"] else 0.0
	cam.quaternion = base_quat

func _process(dt):
	if not started:
		warm += dt
		label.text = "準備中… %.0f 秒" % warm
		if warm > 8.0:
			started = true
			phase = 0
			_apply(phases[0])
			frames = []
			t_phase = 0.0
		return
	t_phase += dt
	if t_phase > 2.0:
		frames.append(dt)
	var p = phases[phase]
	if p["rot"]:
		cam.quaternion = Quaternion(Vector3.UP, TAU * min(t_phase / 12.0, 1.0)) * base_quat
	label.text = "測定中 %s  %.1f fps\n描画 %d 回  三角形 %d" % [p["name"], Engine.get_frames_per_second(), Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME), Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME)]
	if t_phase > 12.0:
		var s := frames.duplicate()
		s.sort()
		var sum := 0.0
		for x in s: sum += x
		var avg := sum / max(1, s.size())
		results[p["name"]] = {"fps": snappedf(1.0 / max(avg, 0.0001), 0.1), "p90ms": snappedf(s[int(s.size() * 0.9)] * 1000.0 if s.size() > 0 else 0.0, 0.1), "calls": Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME), "tris": Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME), "res": str(Vector2i(Vector2(DisplayServer.window_get_size()) * get_viewport().scaling_3d_scale))}
		phase += 1
		if phase >= phases.size():
			_finish()
			set_process(false)
			return
		_apply(phases[phase])
		frames = []
		t_phase = 0.0

func _finish():
	results["gpu"] = RenderingServer.get_video_adapter_name()
	results["api"] = RenderingServer.get_video_adapter_api_version()
	results["vram_mb"] = int(Performance.get_monitor(Performance.RENDER_VIDEO_MEM_USED) / 1e6)
	results["window"] = str(DisplayServer.window_get_size())
	results["engine"] = Engine.get_version_info()["string"]
	var txt := JSON.stringify(results)
	DisplayServer.clipboard_set(txt)
	var lines := "測り終わりました（結果はブラウザにも送りました）\n"
	for k in results.keys():
		lines += "%s: %s\n" % [k, str(results[k])]
	label.text = lines
	OS.shell_open(RESULT_URL + txt.uri_encode())
