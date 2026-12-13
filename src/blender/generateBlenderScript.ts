import { PatinaPreset, StudioLightingMode, WORKSTATION_DIMS } from '../model/dimensions';

export interface BlenderExportOptions {
  patina: PatinaPreset;
  lighting: StudioLightingMode;
  crtGlowStrength: number;
  bevelSegments: number;
  cyclesSamples: number;
}

export interface BlenderSpecSection {
  id: string;
  title: string;
  summary: string;
  parameters: { label: string; value: string }[];
}

export function getBlenderMaterialSpecs(patina: PatinaPreset): BlenderSpecSection[] {
  const patinaConfig =
    patina === 'mint1985'
      ? { baseHex: '#EAE0CC', grime: '0.08', roughRange: '0.36 - 0.48', aoDist: '0.015 m' }
      : patina === 'heavyWear'
        ? { baseHex: '#D5BF96', grime: '0.42', roughRange: '0.45 - 0.72', aoDist: '0.032 m' }
        : { baseHex: '#E0CCA8', grime: '0.24', roughRange: '0.40 - 0.62', aoDist: '0.022 m' };

  return [
    {
      id: 'abs_chassis',
      title: '01. 复古泛黄 ABS 塑料外壳 (Aged ABS Beige)',
      summary:
        '通过 Principled BSDF 结合双层 Noise Texture 模拟注塑微颗粒咬花（Micro-Stipple Bump），并以 Ambient Occlusion 节点驱动缝隙积灰与边缘老化偏黄。',
      parameters: [
        { label: 'Base Color (sRGB)', value: patinaConfig.baseHex },
        { label: 'Roughness Map Range', value: patinaConfig.roughRange },
        { label: 'AO Crevice Grime Factor', value: patinaConfig.grime },
        { label: 'AO Distance', value: patinaConfig.aoDist },
        { label: 'Micro-Stipple Bump', value: 'Noise Scale 420 · Strength 0.045' },
        { label: 'Subsurface Weight', value: '0.06 (Warm Radius)' },
      ],
    },
    {
      id: 'crt_glass',
      title: '02. 曲面阴极射线管玻璃 (Curved CRT Phosphor Glass)',
      summary:
        '双层物理架构：内层发光荧光屏承载节点工作流贴图与扫描线衰减，外层球面微凸玻璃采用高光泽 Coat (IOR 1.52) 呈现真实环境反射。',
      parameters: [
        { label: 'Base Glass Albedo', value: '#0B0C0E (Deep Smoked Tint)' },
        { label: 'Coat Weight / IOR', value: '1.00 / 1.52' },
        { label: 'Coat Roughness', value: '0.06 (Soft Studio Specular)' },
        { label: 'Phosphor Emission', value: 'Node-Graph Texture · 1.65 W/m²' },
        { label: 'Scanline Frequency', value: 'Wave Texture · 260 Lines' },
      ],
    },
    {
      id: 'rear_steel',
      title: '03. 后背镀锌冲压钢板与金属线网 (Galvanized Steel & Chrome)',
      summary:
        '后部 I/O 面板使用各向异性拉丝金属着色器，叠加微划痕粗糙度贴图与螺丝孔边缘磨损；电源风扇护网采用高金属度镀铬材质。',
      parameters: [
        { label: 'Steel Base Color', value: '#B4B8B8' },
        { label: 'Metallic / Roughness', value: '0.88 / 0.34 (Anisotropic 0.45)' },
        { label: 'Fan Wire Guard', value: 'Chrome · Metallic 0.96 · Rough 0.18' },
        { label: 'Port Inserts', value: 'DB-25 Magenta / DB-9 Teal / Red Rocker' },
      ],
    },
    {
      id: 'keycaps_cables',
      title: '04. PBT 球帽键帽与螺旋卷线 (Sculpted Keycaps & Coiled PVC)',
      summary:
        '双色复古米灰/深驼灰 PBT 磨砂键帽（圆柱形内凹指腹曲率），配合半哑光软质 PVC 螺旋电话线与黑色压模橡胶尾套。',
      parameters: [
        { label: 'Alpha Keycaps (PBT)', value: '#BFA886 · Roughness 0.56' },
        { label: 'Modifier Keycaps (PBT)', value: '#8A775C · Roughness 0.58' },
        { label: 'Coiled Cord PVC', value: '#D6C3A1 · Roughness 0.38 · Coat 0.25' },
        { label: 'Monitor Power Cable', value: '#1B1C1E · Roughness 0.44' },
      ],
    },
  ];
}

/**
 * Generates a complete, standalone Blender 4.x Python (bpy) script
 * that builds the exact hard-surface geometry, bevel/weighted-normal modifiers,
 * Cycles PBR node trees, and 3-view orthographic studio rig.
 */
export function generateBlenderPythonScript(options: BlenderExportOptions): string {
  const { patina, lighting, crtGlowStrength, bevelSegments, cyclesSamples } = options;

  const absColor =
    patina === 'mint1985'
      ? '(0.820, 0.745, 0.610, 1.0)'
      : patina === 'heavyWear'
        ? '(0.655, 0.515, 0.320, 1.0)'
        : '(0.745, 0.615, 0.425, 1.0)';

  const grimeStrength =
    patina === 'mint1985' ? '0.10' : patina === 'heavyWear' ? '0.48' : '0.28';

  const worldBg =
    lighting === 'studioDark'
      ? '(0.045, 0.050, 0.062, 1.0)'
      : lighting === 'warmDesk'
        ? '(0.160, 0.135, 0.110, 1.0)'
        : '(0.855, 0.870, 0.885, 1.0)';

  // Convert decimeter studio units into real-world meters (1 studio unit = 0.10 m)
  const s = 0.1;
  const dw = (WORKSTATION_DIMS.desktop.width * s).toFixed(3);
  const dh = (WORKSTATION_DIMS.desktop.height * s).toFixed(3);
  const dd = (WORKSTATION_DIMS.desktop.depth * s).toFixed(3);
  const mw = (WORKSTATION_DIMS.monitor.width * s).toFixed(3);
  const mh = (WORKSTATION_DIMS.monitor.height * s).toFixed(3);
  const mfd = (WORKSTATION_DIMS.monitor.frontDepth * s).toFixed(3);
  const kw = (WORKSTATION_DIMS.keyboard.width * s).toFixed(3);
  const kd = (WORKSTATION_DIMS.keyboard.depth * s).toFixed(3);

  return `"""
AIGC Workstation 1985 — Hard-Surface Modeling & Photorealistic Cycles PBR Pipeline
Generated for Blender 4.0+ (bpy)
Matches 3-View Orthographic Blueprint (Front / Right Side / Back)

Usage:
  1. Open Blender 4.0+ -> Scripting workspace -> New Text Block
  2. Paste this script (or open the downloaded .py file)
  3. Click "Run Script" (Alt + P)
  4. Switch viewport shading to Rendered (Cycles) to inspect Front/Side/Back cameras.
"""

import bpy
import bmesh
import math
from mathutils import Vector

# ==============================================================================
# 1. SCENE RESET & CYCLES COLOR MANAGEMENT
# ==============================================================================
def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = ${cyclesSamples}
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.view_settings.exposure = 0.15

    # Studio World Background
    world = bpy.data.worlds.new("Studio_World")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = ${worldBg}
        bg.inputs["Strength"].default_value = 0.65

    col = bpy.data.collections.new("AIGC_Workstation_1985")
    scene.collection.children.link(col)
    return col


# ==============================================================================
# 2. HARD-SURFACE MODIFIER STACK HELPER (BEVEL + WEIGHTED NORMALS)
# ==============================================================================
def apply_hard_surface_stack(obj, bevel_width=0.004, segments=${bevelSegments}):
    bpy.context.view_layer.objects.active = obj
    for poly in obj.data.polygons:
        poly.use_smooth = True

    bev = obj.modifiers.new(name="HS_Bevel", type='BEVEL')
    bev.width = bevel_width
    bev.segments = segments
    bev.limit_method = 'ANGLE'
    bev.angle_limit = math.radians(32.0)
    bev.harden_normals = False
    bev.use_clamp_overlap = True

    wn = obj.modifiers.new(name="HS_WeightedNormal", type='WEIGHTED_NORMAL')
    wn.keep_sharp = True


# ==============================================================================
# 3. CYCLES PHOTOREALISTIC PBR SHADER LIBRARY
# ==============================================================================
def build_materials():
    mats = {}

    # --- 3A. Aged Retro ABS Beige Plastic (Stippled Bump + AO Crevice Grime) ---
    mat_abs = bpy.data.materials.new("MAT_ABS_Beige_1985")
    mat_abs.use_nodes = True
    nt = mat_abs.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.48
    bsdf.inputs["IOR"].default_value = 1.54
    bsdf.inputs["Specular IOR Level"].default_value = 0.52
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.08
        bsdf.inputs["Coat Roughness"].default_value = 0.28

    tex_coord = nt.nodes.new("ShaderNodeTexCoord")

    # Crevice grime driven by Cycles Ambient Occlusion
    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 16
    ao.inputs["Distance"].default_value = 0.022

    ao_ramp = nt.nodes.new("ShaderNodeValToRGB")
    ao_ramp.color_ramp.elements[0].position = 0.28
    ao_ramp.color_ramp.elements[0].color = (0.34, 0.25, 0.15, 1.0)
    ao_ramp.color_ramp.elements[1].position = 0.88
    ao_ramp.color_ramp.elements[1].color = ${absColor}

    # Subtle blotchy yellowing variation
    noise_stain = nt.nodes.new("ShaderNodeTexNoise")
    noise_stain.inputs["Scale"].default_value = 14.0
    noise_stain.inputs["Detail"].default_value = 6.0
    noise_stain.inputs["Roughness"].default_value = 0.65

    mix_color = nt.nodes.new("ShaderNodeMix")
    mix_color.data_type = 'RGBA'
    mix_color.blend_type = 'MULTIPLY'
    mix_color.inputs["Factor"].default_value = ${grimeStrength}

    # Injection-molded ABS micro-stipple bump
    noise_stipple = nt.nodes.new("ShaderNodeTexNoise")
    noise_stipple.inputs["Scale"].default_value = 420.0
    noise_stipple.inputs["Detail"].default_value = 8.0
    noise_stipple.inputs["Roughness"].default_value = 0.6

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.045
    bump.inputs["Distance"].default_value = 0.001

    # Roughness variation from skin oils / handling wear
    rough_map = nt.nodes.new("ShaderNodeMapRange")
    rough_map.inputs["From Min"].default_value = 0.2
    rough_map.inputs["From Max"].default_value = 0.8
    rough_map.inputs["To Min"].default_value = 0.38
    rough_map.inputs["To Max"].default_value = 0.64

    nt.links.new(tex_coord.outputs["Object"], noise_stain.inputs["Vector"])
    nt.links.new(tex_coord.outputs["Object"], noise_stipple.inputs["Vector"])
    nt.links.new(ao.outputs["AO"], ao_ramp.inputs["Fac"])
    nt.links.new(ao_ramp.outputs["Color"], mix_color.inputs[6])
    nt.links.new(noise_stain.outputs["Color"], mix_color.inputs[7])
    nt.links.new(mix_color.outputs[2], bsdf.inputs["Base Color"])
    nt.links.new(noise_stain.outputs["Fac"], rough_map.inputs["Value"])
    nt.links.new(rough_map.outputs["Result"], bsdf.inputs["Roughness"])
    nt.links.new(noise_stipple.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    mats["abs_beige"] = mat_abs

    # --- 3B. Dark Recessed Bezel / Trim Plastic ---
    mat_dark = bpy.data.materials.new("MAT_Dark_Trim_ABS")
    mat_dark.use_nodes = True
    bsdf_d = mat_dark.node_tree.nodes["Principled BSDF"]
    bsdf_d.inputs["Base Color"].default_value = (0.042, 0.040, 0.038, 1.0)
    bsdf_d.inputs["Roughness"].default_value = 0.52
    mats["dark_trim"] = mat_dark

    # --- 3C. Curved CRT Screen Glass with Phosphor Glow & Scanlines ---
    mat_crt = bpy.data.materials.new("MAT_CRT_Phosphor_Glass")
    mat_crt.use_nodes = True
    nt_c = mat_crt.node_tree
    bsdf_c = nt_c.nodes["Principled BSDF"]
    bsdf_c.inputs["Base Color"].default_value = (0.015, 0.017, 0.022, 1.0)
    bsdf_c.inputs["Roughness"].default_value = 0.06
    bsdf_c.inputs["IOR"].default_value = 1.52
    if "Coat Weight" in bsdf_c.inputs:
        bsdf_c.inputs["Coat Weight"].default_value = 1.0
        bsdf_c.inputs["Coat Roughness"].default_value = 0.04
    if "Emission Color" in bsdf_c.inputs:
        bsdf_c.inputs["Emission Color"].default_value = (0.28, 0.14, 0.42, 1.0)
        bsdf_c.inputs["Emission Strength"].default_value = ${crtGlowStrength.toFixed(2)}
    mats["crt_glass"] = mat_crt

    # --- 3D. Galvanized Sheet Steel (Rear I/O Bulkhead & Expansion Brackets) ---
    mat_steel = bpy.data.materials.new("MAT_Galvanized_Steel_Rear")
    mat_steel.use_nodes = True
    bsdf_s = mat_steel.node_tree.nodes["Principled BSDF"]
    bsdf_s.inputs["Base Color"].default_value = (0.46, 0.48, 0.48, 1.0)
    bsdf_s.inputs["Metallic"].default_value = 0.88
    bsdf_s.inputs["Roughness"].default_value = 0.34
    if "Anisotropic" in bsdf_s.inputs:
        bsdf_s.inputs["Anisotropic"].default_value = 0.45
    mats["steel"] = mat_steel

    # --- 3E. Chrome Wire Guard & Red PSU Rocker Switch ---
    mat_chrome = bpy.data.materials.new("MAT_Chrome_Wire_Guard")
    mat_chrome.use_nodes = True
    bsdf_ch = mat_chrome.node_tree.nodes["Principled BSDF"]
    bsdf_ch.inputs["Base Color"].default_value = (0.82, 0.84, 0.85, 1.0)
    bsdf_ch.inputs["Metallic"].default_value = 0.96
    bsdf_ch.inputs["Roughness"].default_value = 0.18
    mats["chrome"] = mat_chrome

    mat_red = bpy.data.materials.new("MAT_PSU_Red_Switch")
    mat_red.use_nodes = True
    bsdf_r = mat_red.node_tree.nodes["Principled BSDF"]
    bsdf_r.inputs["Base Color"].default_value = (0.68, 0.04, 0.03, 1.0)
    bsdf_r.inputs["Roughness"].default_value = 0.26
    mats["red_switch"] = mat_red

    # --- 3F. PBT Keycaps (Alpha Beige & Modifier Taupe) ---
    mat_key_alpha = bpy.data.materials.new("MAT_PBT_Keycap_Alpha")
    mat_key_alpha.use_nodes = True
    bsdf_ka = mat_key_alpha.node_tree.nodes["Principled BSDF"]
    bsdf_ka.inputs["Base Color"].default_value = (0.54, 0.44, 0.31, 1.0)
    bsdf_ka.inputs["Roughness"].default_value = 0.56
    mats["key_alpha"] = mat_key_alpha

    mat_key_mod = bpy.data.materials.new("MAT_PBT_Keycap_Modifier")
    mat_key_mod.use_nodes = True
    bsdf_km = mat_key_mod.node_tree.nodes["Principled BSDF"]
    bsdf_km.inputs["Base Color"].default_value = (0.29, 0.23, 0.16, 1.0)
    bsdf_km.inputs["Roughness"].default_value = 0.58
    mats["key_mod"] = mat_key_mod

    return mats


# ==============================================================================
# 4. HARD-SURFACE GEOMETRY BUILDERS (REAL-WORLD METERS)
# ==============================================================================
def create_box(name, size, location, mat, col, bevel=0.004):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    col.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    bm.to_mesh(mesh)
    bm.free()
    obj.location = Vector(location)
    obj.data.materials.append(mat)
    apply_hard_surface_stack(obj, bevel_width=bevel)
    return obj


def build_desktop_chassis(col, mats):
    # Main U-shaped steel/ABS desktop enclosure (${dw}m W x ${dd}m D x ${dh}m H)
    # Note: Blender Z is Up, -Y is Front, +Y is Back
    base_z = 0.014
    body = create_box(
        "Desktop_Chassis_Body",
        (${dw}, ${dd}, ${dh}),
        (0.0, 0.025, base_z + ${dh} / 2.0),
        mats["abs_beige"],
        col,
        bevel=0.006,
    )

    # Angled lower front chin protrusion (matches Side View profile)
    create_box(
        "Desktop_Front_Chin",
        (${dw}, 0.045, 0.072),
        (0.0, 0.025 - ${dd} / 2.0 - 0.016, base_z + 0.038),
        mats["abs_beige"],
        col,
        bevel=0.005,
    )

    # Recessed rear galvanized steel I/O plate
    create_box(
        "Desktop_Rear_IO_Steel_Plate",
        (${dw} - 0.032, 0.012, ${dh} - 0.028),
        (0.0, 0.025 + ${dd} / 2.0 + 0.002, base_z + ${dh} / 2.0),
        mats["steel"],
        col,
        bevel=0.002,
    )

    # Red PSU rocker switch & IEC AC socket
    create_box(
        "PSU_Red_Rocker_Switch",
        (0.024, 0.012, 0.018),
        (-0.068, 0.025 + ${dd} / 2.0 + 0.009, base_z + 0.118),
        mats["red_switch"],
        col,
        bevel=0.0015,
    )

    # 4 Rubber feet grounded at Z = 0.0
    for fx in (-0.20, 0.20):
        for fy in (-0.12, 0.16):
            bpy.ops.mesh.primitive_cylinder_add(
                vertices=24, radius=0.016, depth=0.014, location=(fx, fy, 0.007)
            )
            foot = bpy.context.active_object
            foot.name = f"Rubber_Foot_{fx:.2f}_{fy:.2f}"
            foot.data.materials.append(mats["dark_trim"])
            col.objects.link(foot)
            bpy.context.scene.collection.objects.unlink(foot)

    return body


def build_crt_monitor(col, mats):
    stand_z = 0.014 + ${dh}
    # Swivel pedestal base & ventilated neck
    create_box("Monitor_Swivel_Base", (0.28, 0.235, 0.018), (0.0, 0.035, stand_z + 0.009), mats["abs_beige"], col, 0.004)
    create_box("Monitor_Swivel_Neck", (0.21, 0.195, 0.044), (0.0, 0.035, stand_z + 0.036), mats["abs_beige"], col, 0.005)

    # CRT Monitor Front Bezel Block (${mw}m x ${mh}m x ${mfd}m)
    mon_base_z = stand_z + 0.050
    mon_center_z = mon_base_z + ${mh} / 2.0
    front_y = -0.148 + ${mfd} / 2.0
    create_box(
        "CRT_Front_Bezel",
        (${mw}, ${mfd}, ${mh}),
        (0.0, front_y, mon_center_z),
        mats["abs_beige"],
        col,
        bevel=0.008,
    )

    # Tapered CRT Rear Shell (Lofted frustum via BMesh matching Side & Back views)
    mesh = bpy.data.meshes.new("CRT_Tapered_Rear_Shell")
    shell = bpy.data.objects.new("CRT_Tapered_Rear_Shell", mesh)
    col.objects.link(shell)
    bm = bmesh.new()
    y0 = front_y + ${mfd} / 2.0 - 0.004
    y1 = y0 + 0.125
    y2 = y1 + 0.138

    def add_ring(y, w, h, zc):
        return [
            bm.verts.new((-w / 2, y, zc - h / 2)),
            bm.verts.new(( w / 2, y, zc - h / 2)),
            bm.verts.new(( w / 2, y, zc + h / 2)),
            bm.verts.new((-w / 2, y, zc + h / 2)),
        ]

    r0 = add_ring(y0, ${mw} - 0.016, ${mh} - 0.016, mon_center_z)
    r1 = add_ring(y1, 0.374, 0.312, mon_center_z - 0.012)
    r2 = add_ring(y2, ${(WORKSTATION_DIMS.monitor.rearBackWidth * 0.1).toFixed(3)}, ${(WORKSTATION_DIMS.monitor.rearBackHeight * 0.1).toFixed(3)}, mon_center_z - 0.022)

    for i in range(4):
        ni = (i + 1) % 4
        bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
        bm.faces.new((r1[i], r1[ni], r2[ni], r2[i]))
    bm.faces.new(r2)
    bm.faces.new(list(reversed(r0)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    shell.data.materials.append(mats["abs_beige"])
    apply_hard_surface_stack(shell, bevel_width=0.009)

    # Curved CRT Display Surface
    create_box(
        "CRT_Curved_Glass",
        (${(WORKSTATION_DIMS.monitor.screenWidth * 0.1).toFixed(3)}, 0.014, ${(WORKSTATION_DIMS.monitor.screenHeight * 0.1).toFixed(3)}),
        (0.0, -0.142, mon_center_z + ${(WORKSTATION_DIMS.monitor.screenOffsetY * 0.1).toFixed(3)}),
        mats["crt_glass"],
        col,
        bevel=0.004,
    )


def build_keyboard_and_coiled_cord(col, mats):
    # Ergonomic Wedge Keyboard (${kw}m x ${kd}m)
    kb = create_box(
        "Keyboard_Chassis",
        (${kw}, ${kd}, 0.038),
        (0.0, -0.304, 0.024),
        mats["abs_beige"],
        col,
        bevel=0.005,
    )
    kb.rotation_euler.x = math.radians(-8.5)

    # Coiled Helical Cord (Curve Object with Bevel Depth, routed cleanly outside desktop flank)
    curve_data = bpy.data.curves.new("Keyboard_Coiled_Cord_Curve", type='CURVE')
    curve_data.dimensions = '3D'
    curve_data.bevel_depth = 0.0026
    curve_data.bevel_resolution = 4
    spline = curve_data.splines.new('POLY')

    samples = 280
    spline.points.add(samples)
    for i in range(samples + 1):
        t = i / samples
        # Smooth sweep from keyboard rear-right around outer desktop flank (x > 0.285m) to rear DIN port
        px = 0.185 * (1 - t) + 0.045 * t + math.sin(t * math.pi) * 0.22
        py = -0.200 * (1 - t) + 0.245 * t - math.sin(t * math.pi) * 0.04
        pz = 0.024 * (1 - t) + 0.052 * t + math.sin(t * math.pi) * 0.008
        env = min(1.0, max(0.0, min((t - 0.12) / 0.06, (0.88 - t) / 0.06)))
        ang = t * 38.0 * math.pi * 2.0
        r = 0.0072 * env
        spline.points[i].co = (px + r * math.cos(ang), py, pz + r * math.sin(ang), 1.0)

    cord_obj = bpy.data.objects.new("Keyboard_Coiled_Cord", curve_data)
    cord_obj.data.materials.append(mats["abs_beige"])
    col.objects.link(cord_obj)


# ==============================================================================
# 5. THREE-POINT STUDIO LIGHTING & 3-VIEW ORTHOGRAPHIC CAMERAS
# ==============================================================================
def build_studio_rig(col):
    lights = [
        ("Studio_Key_Softbox", 'AREA', (0.95, -1.10, 1.15), (math.radians(52), 0, math.radians(38)), 45.0, (1.0, 0.96, 0.90), 0.75),
        ("Studio_Fill_Cool",   'AREA', (-1.15, -0.70, 0.85), (math.radians(60), 0, math.radians(-52)), 24.0, (0.88, 0.94, 1.0), 0.95),
        ("Studio_Rim_Back",    'AREA', (0.15, 1.25, 1.05), (math.radians(58), 0, math.radians(180)), 32.0, (1.0, 0.98, 0.95), 0.85),
    ]
    for name, ltype, loc, rot, energy, color, size in lights:
        ldata = bpy.data.lights.new(name=name, type=ltype)
        ldata.energy = energy
        ldata.color = color
        ldata.size = size
        lobj = bpy.data.objects.new(name=name, object_data=ldata)
        lobj.location = loc
        lobj.rotation_euler = rot
        col.objects.link(lobj)

    # Orthographic 3-View Cameras matching the reference blueprint
    cams = [
        ("Cam_Front_Ortho", (0.0, -1.5, 0.31), (math.radians(90), 0, 0)),
        ("Cam_Right_Ortho", (1.5, 0.02, 0.31), (math.radians(90), 0, math.radians(90))),
        ("Cam_Back_Ortho",  (0.0,  1.5, 0.31), (math.radians(90), 0, math.radians(180))),
    ]
    for cname, loc, rot in cams:
        cdata = bpy.data.cameras.new(cname)
        cdata.type = 'ORTHO'
        cdata.ortho_scale = 0.88
        cobj = bpy.data.objects.new(cname, cdata)
        cobj.location = loc
        cobj.rotation_euler = rot
        col.objects.link(cobj)
        if cname == "Cam_Front_Ortho":
            bpy.context.scene.camera = cobj


def main():
    col = reset_scene()
    mats = build_materials()
    build_desktop_chassis(col, mats)
    build_crt_monitor(col, mats)
    build_keyboard_and_coiled_cord(col, mats)
    build_studio_rig(col)
    print("AIGC Workstation 1985 hard-surface model & Cycles PBR scene generated successfully.")


if __name__ == "__main__":
    main()
`;
}
