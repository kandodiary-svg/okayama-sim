# 焼いた絵のざらつきを Blender の Denoise（コンポジター）で消す。python dn.py 入力.npz 出力.npz
import bpy, sys, os, numpy as np, time
def denoise(a):
    H, W = a.shape[:2]; T0 = time.time()
    for n in ("dn_in",):
        if n in bpy.data.images: bpy.data.images.remove(bpy.data.images[n])
    im = bpy.data.images.new("dn_in", W, H, alpha=False, float_buffer=True); im.colorspace_settings.name = "Non-Color"; p = np.ones((H, W, 4), np.float32); p[:, :, :3] = a; im.pixels.foreach_set(p.ravel()); im.update()
    im.filepath_raw = os.path.abspath("dn_in.exr"); im.file_format = "OPEN_EXR"; im.save()
    sc = bpy.data.scenes.new("dn"); bpy.context.window.scene = sc if bpy.context.window else None
    im2 = bpy.data.images.load(os.path.abspath("dn_in.exr")); im2.colorspace_settings.name = "Non-Color"
    if hasattr(sc, "compositing_node_group"):
        ng = bpy.data.node_groups.new("dn", "CompositorNodeTree"); sc.compositing_node_group = ng; ng.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor"); out = ng.nodes.new("NodeGroupOutput"); osock = out.inputs[0]
    else:
        sc.use_nodes = True; ng = sc.node_tree; ng.nodes.clear(); out = ng.nodes.new("CompositorNodeComposite"); osock = out.inputs[0]
    i = ng.nodes.new("CompositorNodeImage"); i.image = im2; d = ng.nodes.new("CompositorNodeDenoise")
    for k in ("HDR",):
        if k in d.inputs: d.inputs[k].default_value = True
    if hasattr(d, "use_hdr"): d.use_hdr = True
    ng.links.new(i.outputs[0], d.inputs[0]); ng.links.new(d.outputs[0], osock)
    r = sc.render; r.resolution_x, r.resolution_y, r.resolution_percentage = W, H, 100; r.use_compositing = True; sc.view_settings.view_transform = "Raw"; r.image_settings.file_format = "OPEN_EXR"; r.image_settings.color_depth = "32"; r.image_settings.color_mode = "RGB"; r.filepath = os.path.abspath("dn_out.exr")
    cam = bpy.data.objects.new("dc", bpy.data.cameras.new("dc")); sc.collection.objects.link(cam); sc.camera = cam
    bpy.ops.render.render(write_still=True, scene=sc.name)
    o = bpy.data.images.load(os.path.abspath("dn_out.exr")); o.colorspace_settings.name = "Non-Color"; q = np.empty(W * H * 4, np.float32); o.pixels.foreach_get(q); q = q.reshape(H, W, 4)[:, :, :3]; print("denoise", a.shape, "mean", a.mean(), "->", q.mean(), "diff", np.abs(q - a).mean(), round(time.time() - T0, 1), "s", flush=True); return q
if __name__ == "__main__":
    a = np.load(sys.argv[1])["a"].astype(np.float32); np.savez_compressed(sys.argv[2], a=denoise(a).astype(np.float16))
