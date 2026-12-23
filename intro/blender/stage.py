"""Bühne: Licht, Boden, Rendereinstellungen"""
from scene import *
def setup(parts):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = C.scene; s.render.fps = FPS
    materials(wave_center=(X(29), -D, Y0+4.5*P)); load(parts); kit(); return s
def area(name, loc, target, sx, sy, power, col=(1, 1, 1), spread=180):
    l = bpy.data.lights.new(name, 'AREA'); l.shape = 'RECTANGLE'; l.size = sx; l.size_y = sy; l.energy = power; l.color = col; l.spread = math.radians(spread)
    o = bpy.data.objects.new(name, l); C.scene.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(target)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False; return o
def stage():
    cx = X(15); s = C.scene
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.010, .014, .024, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .6
    def plane(name, size, m, k):
        me = bpy.data.meshes.new(name); x, y = size[0]/2, size[1]/2; me.from_pydata([(-x, -y, 0), (x, -y, 0), (x, y, 0), (-x, y, 0)], [], [(0, 1, 2, 3)]); me.materials.append(MAT[k]); o = bpy.data.objects.new(name, me); s.collection.objects.link(o); o.matrix_world = m; return o
    plane('Boden', (270, 60), T(cx, 0, 0), 'floor'); plane('Wand', (270, 120), T(cx, 13, 0) @ Rx(PI/2), 'wall')
    top = [area('Himmel', (cx, 0, 8.5), (cx, 0, 0), 17, 4, 620, (1, .97, .94)),
           area('Front', (cx, -6.2, 8.2), (cx, 0, 1.4), 20, 2.6, 1280, (1, .975, .945))]
    area('Schluessel', (cx-11, -6.5, 5.2), (cx-3, 0, 1.8), 4, 4, 780, (1, .955, .89))
    area('Fuell', (cx+12.5, -6, 3.4), (cx+3, 0, 1.6), 2.6, 5, 300, (.74, .85, 1))
    rim = [area('KanteL', (cx-9.5, 5.5, 5.2), (cx, 0, 1.8), 1.2, 7, 620, (.72, .84, 1)), area('KanteR', (cx+10, 5.5, 5.2), (cx, 0, 1.8), 1.2, 7, 700, (1, .86, .66))]
    area('Hof', (cx, 9, .4), (cx, 13, 2.8), 12, 1, 300, (.56, .70, 1), 170)
    ex = bpy.data.collections.new('ohneBoden'); ex.objects.link(bpy.data.objects['Boden']); ex.collection_objects[0].light_linking.link_state = 'EXCLUDE'      # Kantenlichter spiegeln sich nicht im Boden
    for o in rim+top: o.light_linking.receiver_collection = ex
def camera(pos, target, lens, fstop=None, focus=None):
    c = bpy.data.cameras.new('Kamera'); o = bpy.data.objects.new('Kamera', c); C.scene.collection.objects.link(o); C.scene.camera = o; o.rotation_mode = 'QUATERNION'
    o.location = pos; o.rotation_quaternion = (Vector(target)-Vector(pos)).to_track_quat('-Z', 'Y'); c.lens = lens; c.sensor_width = 36; c.sensor_fit = 'HORIZONTAL'; c.clip_start = .02; c.clip_end = 200
    if fstop: c.dof.use_dof = True; c.dof.aperture_fstop = fstop; c.dof.focus_distance = focus
    return o
def render(w, h, spp, path=None, pct=100, blur=True):
    s = C.scene; r = s.render; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, pct; c = s.cycles; c.device = 'CPU'
    c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .03; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    c.max_bounces = 7; c.diffuse_bounces = 3; c.glossy_bounces = 5; c.transmission_bounces = 0; c.caustics_reflective = False; c.caustics_refractive = False; c.sample_clamp_indirect = 4; c.blur_glossy = .6; c.use_light_tree = True
    r.use_persistent_data = True; r.use_motion_blur = blur; r.motion_blur_shutter = .5; s.view_settings.view_transform = 'Khronos PBR Neutral'; s.view_settings.look = 'None'; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGB'
    if path: r.filepath = path
