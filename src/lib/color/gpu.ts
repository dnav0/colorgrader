/**
 * The photo renderer (src/lib/color/render.ts) on the graphics chip, fast enough
 * for video and for sliders that respond while you drag. The maths is the same step for step, so a clip and a photo graded
 * with one look match. When one changes, the other has to change with it.
 *
 * Unlike the solved grade, the edge-aware base layer and the bloom follow the
 * picture, so they are rebuilt for every frame at a small size.
 */
import type { Grade } from "@/lib/color/grade"
import { BASE_SIZE, CURVE_SIZE, LUT_AB, LUT_SIZE } from "@/lib/color/grade"
import { GAMUT_H, GAMUT_L, KNEE, MAX_CHROMA } from "@/lib/color/oklab"
import { BASE_EPS, GRAIN_CELLS } from "@/lib/color/render"

const VERTEX = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`

const HEADER = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler3D;

vec3 toLinear(vec3 c) {
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c));
}
vec3 toOklab(vec3 c) {
  vec3 lms = vec3(
    dot(c, vec3(0.4122214708, 0.5363325363, 0.0514459929)),
    dot(c, vec3(0.2119034982, 0.6806995451, 0.1073969566)),
    dot(c, vec3(0.0883024619, 0.2817188376, 0.6299787005)));
  lms = pow(max(lms, 0.0), vec3(1.0 / 3.0));
  return vec3(
    dot(lms, vec3(0.2104542553, 0.793617785, -0.0040720468)),
    dot(lms, vec3(1.9779984951, -2.428592205, 0.4505937099)),
    dot(lms, vec3(0.0259040371, 0.7827717662, -0.808675766)));
}
`

/** Area-averaged downsample in linear light. Row 0 is the top of the picture. */
const PROXY = `
uniform sampler2D src;
uniform ivec2 dstSize;
out vec4 o;
void main() {
  ivec2 srcSize = textureSize(src, 0);
  ivec2 p = ivec2(gl_FragCoord.xy);
  ivec2 from = p * srcSize / dstSize;
  ivec2 to = max(from + 1, (p + 1) * srcSize / dstSize);
  ivec2 stride = max(ivec2(1), (to - from + 7) / 8);
  vec3 sum = vec3(0.0);
  float n = 0.0;
  for (int y = from.y; y < to.y; y += stride.y) {
    for (int x = from.x; x < to.x; x += stride.x) {
      sum += toLinear(texelFetch(src, ivec2(x, y), 0).rgb);
      n += 1.0;
    }
  }
  o = vec4(sum / n, 1.0);
}`

const STATS = `
uniform sampler2D src;
uniform vec3 gains;
layout(location = 0) out vec4 o0;
layout(location = 1) out vec4 o1;
void main() {
  vec3 lab = toOklab(texelFetch(src, ivec2(gl_FragCoord.xy), 0).rgb * gains);
  o0 = vec4(lab.x, lab.x * lab.x, lab.y, lab.x * lab.y);
  o1 = vec4(lab.z, lab.x * lab.z, 0.0, 0.0);
}`

/** Box blur along one axis, averaging only what lies inside the picture */
const blurShader = (targets: 1 | 2) => `
uniform sampler2D src;
${targets === 2 ? "uniform sampler2D src1;" : ""}
uniform ivec2 dir;
uniform int radius;
layout(location = 0) out vec4 o0;
${targets === 2 ? "layout(location = 1) out vec4 o1;" : ""}
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  ivec2 size = textureSize(src, 0);
  int at = dir.x == 1 ? p.x : p.y;
  int end = dir.x == 1 ? size.x : size.y;
  int from = max(-radius, -at);
  int to = min(radius, end - 1 - at);
  vec4 s0 = vec4(0.0);
  ${targets === 2 ? "vec4 s1 = vec4(0.0);" : ""}
  for (int i = from; i <= to; i++) {
    s0 += texelFetch(src, p + dir * i, 0);
    ${targets === 2 ? "s1 += texelFetch(src1, p + dir * i, 0);" : ""}
  }
  float n = float(to - from + 1);
  o0 = s0 / n;
  ${targets === 2 ? "o1 = s1 / n;" : ""}
}`

const MODEL = `
uniform sampler2D src, src1;
layout(location = 0) out vec4 o0;
layout(location = 1) out vec4 o1;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 m = texelFetch(src, p, 0);
  vec4 n = texelFetch(src1, p, 0);
  float variance = max(0.0, m.y - m.x * m.x);
  vec3 mean = vec3(m.x, m.z, n.x);
  vec3 slope = (vec3(m.y, m.w, n.y) - m.x * mean) / (variance + ${BASE_EPS});
  vec3 offset = mean - slope * m.x;
  o0 = vec4(slope.x, offset.x, slope.y, offset.y);
  o1 = vec4(slope.z, offset.z, 0.0, 0.0);
}`

/** Linear RGB with lightness in alpha, at half the base layer's size */
const GLOW_INPUT = `
uniform sampler2D src;
uniform vec3 gains;
uniform vec2 dstSize;
out vec4 o;
void main() {
  vec3 c = texture(src, gl_FragCoord.xy / dstSize).rgb;
  o = vec4(c, toOklab(c * gains).x);
}`

const GLOW_LIGHTS = `
uniform sampler2D src, near, wide;
out vec4 o;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 c = texelFetch(src, p, 0);
  float light =
    smoothstep(0.78, 0.95, c.a) *
    smoothstep(0.14, 0.38, c.a - texelFetch(near, p, 0).a) *
    (1.0 - smoothstep(0.5, 0.68, texelFetch(wide, p, 0).a));
  o = vec4(c.rgb * light, 1.0);
}`

const GLOW_MIX = `
uniform sampler2D near, wide;
uniform float amount;
out vec4 o;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec3 rim = vec3(1.0, 0.62, 0.42);
  o = vec4(amount * (0.4 * texelFetch(near, p, 0).rgb * rim + 0.9 * texelFetch(wide, p, 0).rgb), 1.0);
}`

const GRADE = `
uniform sampler2D src, baseA, baseB, around, glow, curve, gamut;
uniform sampler3D lut;
uniform vec2 size;
uniform vec3 gains;
uniform float vignette, depth, intensity, hasGlow, bottomUp, grain, grainScale;
uniform int seed;
out vec4 o;

float hash(ivec2 p) {
  uint h = uint(p.x) * 374761393u + uint(p.y) * 668265263u + uint(seed) * 1274126177u;
  h = (h ^ (h >> 13u)) * 1103515245u;
  return float((h ^ (h >> 16u)) & 0xffffu) / 32767.5 - 1.0;
}
float grainAt(vec2 xy) {
  vec2 g = xy * grainScale;
  ivec2 p = ivec2(floor(g));
  vec2 f = fract(g);
  return mix(mix(hash(p), hash(p + ivec2(1, 0)), f.x),
             mix(hash(p + ivec2(0, 1)), hash(p + ivec2(1, 1)), f.x), f.y);
}
float lutPosition(float v) {
  return 0.5 + 0.5 * sign(v) * sqrt(min(1.0, abs(v) / ${LUT_AB}));
}
float gamutScale(vec3 lab) {
  float c = length(lab.yz);
  if (c < 1e-5) return 1.0;
  vec2 at = vec2(atan(lab.z, lab.y) / 6.283185307 + 0.5 / ${GAMUT_H}.0,
                 (clamp(lab.x, 0.0, 1.0) * ${GAMUT_L}.0 + 0.5) / ${GAMUT_L + 1}.0);
  float most = texture(gamut, at).r;
  float knee = most * ${KNEE};
  if (c <= knee) return 1.0;
  float room = most - knee;
  if (room <= 1e-6) return most / c;
  float over = c - knee;
  return (knee + room * over / (over + room)) / c;
}
vec3 fromOklab(vec3 lab) {
  vec3 lms = vec3(
    dot(lab, vec3(1.0, 0.3963377774, 0.2158037573)),
    dot(lab, vec3(1.0, -0.1055613458, -0.0638541728)),
    dot(lab, vec3(1.0, -0.0894841775, -1.291485548)));
  lms = lms * lms * lms;
  return vec3(
    dot(lms, vec3(4.0767416621, -3.3077115913, 0.2309699292)),
    dot(lms, vec3(-1.2684380046, 2.6097574011, -0.3413193965)),
    dot(lms, vec3(-0.0041960863, -0.7034186147, 1.707614701)));
}
vec3 encode(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
}

void main() {
  // Canvases count rows from the bottom, textures here from the top
  vec2 xy = vec2(gl_FragCoord.x, bottomUp > 0.5 ? size.y - gl_FragCoord.y : gl_FragCoord.y);
  vec2 uv = xy / size;
  vec3 original = texture(src, uv).rgb;
  vec3 lab = toOklab(toLinear(original) * gains);
  float L = lab.x;

  vec4 mA = texture(baseA, uv);
  vec4 mB = texture(baseB, uv);
  float B = clamp(mA.x * L + mA.y, 0.0, 1.0);

  vec2 clean = vec2(mA.z * L + mA.w, mB.x * L + mB.y);
  vec2 off = lab.yz - clean;
  float noise = 0.005 + 0.02 * (1.0 - smoothstep(0.1, 0.55, L));
  vec2 ab = clean + off * smoothstep(0.3 * noise, 1.8 * noise, length(off));

  float cp = B * ${CURVE_SIZE - 1}.0;
  int ci = min(${CURVE_SIZE - 2}, int(cp));
  vec2 c0 = texelFetch(curve, ivec2(ci, 0), 0).rg;
  vec2 c1 = texelFetch(curve, ivec2(ci + 1, 0), 0).rg;
  float toned = mix(c0.x, c1.x, cp - float(ci)) + (L - B) * c0.y;

  vec2 centred = uv * 2.0 - 1.0;
  float shade = 1.0 - vignette * smoothstep(0.3, 1.0, sqrt(dot(centred, centred) / 2.0)) *
    (1.0 - smoothstep(0.55, 0.9, toned));
  float away = B - texture(around, uv).x;
  float relief = depth * (away < 0.0 ? away : 0.15 * away) * 4.0 * B * (1.0 - B);
  float L1 = clamp(toned * shade * (1.0 + relief), 0.0, 1.0);
  float k = L > 0.02 ? clamp(L1 / L, 0.1, 1.7) : 1.0;

  vec3 at = vec3(L1, lutPosition(ab.x * k), lutPosition(ab.y * k));
  vec3 graded = texture(lut, (at * ${LUT_SIZE - 1}.0 + 0.5) / ${LUT_SIZE}.0).xyz;
  graded.yz *= gamutScale(graded);

  vec3 rgb = fromOklab(graded);
  if (hasGlow > 0.5) rgb += texture(glow, uv).rgb * max(vec3(0.0), 1.0 - rgb);

  vec2 px = floor(xy);
  float dither = fract(52.9829189 * fract(0.06711056 * px.x + 0.00583715 * px.y)) - 0.5;
  vec3 done = encode(rgb);
  if (grain > 0.0) {
    float Y = dot(done, vec3(0.2126, 0.7152, 0.0722));
    dither += grainAt(xy) * grain * intensity * (14.0 + 90.0 * Y * (1.0 - Y));
  }
  o = vec4(mix(original, done, intensity) + dither / 255.0, 1.0);
}`

/**
 * Packs the picture as NV12, the layout video encoders work in: all brightness
 * bytes, then colour at half resolution, four bytes to a pixel. Doing this here
 * instead of leaving it to the browser gives standard-range BT.709 everywhere;
 * some browsers write full range, which other apps can show too dark or too grey.
 */
const PACK_NV12 = `
uniform sampler2D src;
out vec4 o;
vec3 at(ivec2 p) {
  return texelFetch(src, clamp(p, ivec2(0), textureSize(src, 0) - 1), 0).rgb;
}
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec2 chroma(ivec2 p) {
  // Video colour samples sit on the left pixel of each pair
  vec3 c = vec3(0.0);
  for (int y = 0; y < 2; y++) {
    c += at(p + ivec2(-1, y)) + 2.0 * at(p + ivec2(0, y)) + at(p + ivec2(1, y));
  }
  c /= 8.0;
  float Y = luma(c);
  return (128.0 + 224.0 * vec2((c.b - Y) / 1.8556, (c.r - Y) / 1.5748)) / 255.0;
}
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  int height = textureSize(src, 0).y;
  int x = p.x * 4;
  if (p.y < height) {
    vec4 Y = vec4(luma(at(ivec2(x, p.y))), luma(at(ivec2(x + 1, p.y))),
                  luma(at(ivec2(x + 2, p.y))), luma(at(ivec2(x + 3, p.y))));
    o = (16.0 + 219.0 * Y) / 255.0;
  } else {
    int y = (p.y - height) * 2;
    o = vec4(chroma(ivec2(x, y)), chroma(ivec2(x + 2, y)));
  }
}`

interface Program {
  handle: WebGLProgram
  uniforms: Map<string, WebGLUniformLocation>
}

/** A framebuffer with one or two float textures to draw into */
interface Target {
  framebuffer: WebGLFramebuffer
  textures: WebGLTexture[]
  width: number
  height: number
}

type GL = WebGL2RenderingContext

export function isGpuGradingSupported(): boolean {
  try {
    const gl = new OffscreenCanvas(1, 1).getContext("webgl2")
    const ok = !!gl && !!gl.getExtension("EXT_color_buffer_float")
    gl?.getExtension("WEBGL_lose_context")?.loseContext()
    return ok
  } catch {
    return false
  }
}

export class GradeRenderer {
  readonly canvas: HTMLCanvasElement | OffscreenCanvas
  private gl: GL
  private programs: Record<
    "proxy" | "stats" | "blur1" | "blur2" | "model" | "glowInput" | "glowLights" | "glowMix" | "grade" | "pack",
    Program
  >
  private source: WebGLTexture
  private curve: WebGLTexture
  private lut: WebGLTexture
  private gamut: WebGLTexture
  private targets = new Map<string, Target>()
  private grade: Grade | null = null

  constructor(canvas: HTMLCanvasElement | OffscreenCanvas) {
    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      powerPreference: "high-performance",
    }) as GL | null
    if (!gl || !gl.getExtension("EXT_color_buffer_float")) {
      throw new Error("This device cannot grade video")
    }
    this.canvas = canvas
    this.gl = gl
    this.programs = {
      proxy: this.compile(PROXY),
      stats: this.compile(STATS),
      blur1: this.compile(blurShader(1)),
      blur2: this.compile(blurShader(2)),
      model: this.compile(MODEL),
      glowInput: this.compile(GLOW_INPUT),
      glowLights: this.compile(GLOW_LIGHTS),
      glowMix: this.compile(GLOW_MIX),
      grade: this.compile(GRADE),
      pack: this.compile(PACK_NV12),
    }
    this.source = this.texture(gl.TEXTURE_2D, gl.LINEAR)
    this.curve = this.texture(gl.TEXTURE_2D, gl.NEAREST)
    this.lut = this.texture(gl.TEXTURE_3D, gl.LINEAR)
    this.gamut = this.texture(gl.TEXTURE_2D, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT)
    gl.texImage2D(
      gl.TEXTURE_2D, 0, gl.R16F, GAMUT_H, GAMUT_L + 1, 0, gl.RED, gl.FLOAT, MAX_CHROMA
    )
    gl.bindVertexArray(gl.createVertexArray())
  }

  setGrade(grade: Grade): void {
    const { gl } = this
    const { curve, detail, lut } = grade
    this.grade = grade

    const tone = new Float32Array(CURVE_SIZE * 2)
    for (let i = 0; i < CURVE_SIZE; i++) {
      tone[i * 2] = curve[i]
      tone[i * 2 + 1] = detail[i]
    }
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.curve)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, CURVE_SIZE, 1, 0, gl.RG, gl.FLOAT, tone)

    const n = LUT_SIZE ** 3
    const table = new Float32Array(n * 4)
    for (let i = 0; i < n; i++) table.set(lut.subarray(i * 3, i * 3 + 3), i * 4)
    gl.bindTexture(gl.TEXTURE_3D, this.lut)
    gl.texImage3D(
      gl.TEXTURE_3D, 0, gl.RGBA16F, LUT_SIZE, LUT_SIZE, LUT_SIZE, 0, gl.RGBA, gl.FLOAT, table
    )
  }

  /**
   * Draw one frame, graded, onto the canvas. `width` and `height` are the
   * frame's own size; the canvas may be smaller. Pass null to draw the previous
   * frame again. `intensity` runs from 0 to 1; `seed` moves the grain.
   */
  render(
    frame: TexImageSource | null,
    width: number,
    height: number,
    intensity: number,
    seed = 0
  ): void {
    this.drawGraded(frame, width, height, intensity, seed, null)
  }

  /**
   * Grade one frame at the canvas size and return it as standard-range BT.709
   * NV12, ready for a video encoder. The width must be a multiple of 4 and the
   * height even.
   */
  renderNV12(frame: TexImageSource, width: number, height: number, seed: number): Uint8Array {
    const { gl } = this
    const { width: w, height: h } = this.canvas
    const picture = this.target("picture", w, h, 1, gl.RGBA8)
    this.drawGraded(frame, width, height, 1, seed, picture)
    const packed = this.target("packed", w / 4, h * 1.5, 1, gl.RGBA8)
    this.draw(this.programs.pack, packed, { src: picture.textures[0] })
    const bytes = new Uint8Array(w * h * 1.5)
    gl.readPixels(0, 0, w / 4, h * 1.5, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
    return bytes
  }

  private drawGraded(
    frame: TexImageSource | null,
    width: number,
    height: number,
    intensity: number,
    seed: number,
    output: Target | null
  ): void {
    const { gl, grade, programs } = this
    if (!grade) throw new Error("No grade set")
    if (frame) {
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, this.source)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, frame)
    }

    const scale = Math.min(1, BASE_SIZE / Math.max(width, height))
    const w = Math.max(1, Math.round(width * scale))
    const h = Math.max(1, Math.round(height * scale))
    const { gains, vignette, depth, grain } = grade

    const proxy = this.target("proxy", w, h, 1)
    this.draw(programs.proxy, proxy, { src: this.source }, (u) => {
      gl.uniform2i(u("dstSize"), w, h)
    })

    // Edge-aware base layer: a guided filter, as in buildBaseLayer
    const a = this.target("a", w, h, 2)
    const b = this.target("b", w, h, 2)
    const r = Math.max(2, Math.round(Math.max(w, h) / 32))
    this.draw(programs.stats, a, { src: proxy.textures[0] }, (u) => gl.uniform3fv(u("gains"), gains))
    this.blur(a, b, r)
    const around = this.target("around", w, h, 1)
    const spare = this.target("spare", w, h, 1)
    const wide = Math.max(3, Math.round(Math.max(w, h) * 0.07))
    this.blurAxis(a.textures, spare, 1, 0, wide)
    this.blurAxis(spare.textures, around, 0, 1, wide)
    this.blur(around, spare, wide)
    this.draw(programs.model, b, { src: a.textures[0], src1: a.textures[1] })
    this.blurAxis(b.textures, a, 1, 0, r)
    this.blurAxis(a.textures, b, 0, 1, r)

    const glow = grade.glow > 0 ? this.buildGlow(proxy, w, h, grade.glow, gains) : null

    this.draw(
      programs.grade,
      output,
      {
        src: this.source,
        baseA: b.textures[0],
        baseB: b.textures[1],
        around: around.textures[0],
        glow: glow ?? around.textures[0],
        curve: this.curve,
        gamut: this.gamut,
        lut: this.lut,
      },
      (u) => {
        gl.uniform2f(u("size"), this.canvas.width, this.canvas.height)
        gl.uniform3fv(u("gains"), gains)
        gl.uniform1f(u("vignette"), vignette)
        gl.uniform1f(u("depth"), depth)
        gl.uniform1f(u("intensity"), intensity)
        gl.uniform1f(u("hasGlow"), glow ? 1 : 0)
        gl.uniform1f(u("bottomUp"), output ? 0 : 1)
        gl.uniform1f(u("grain"), grain)
        gl.uniform1f(
          u("grainScale"),
          Math.min(1, GRAIN_CELLS / Math.max(this.canvas.width, this.canvas.height))
        )
        gl.uniform1i(u("seed"), seed)
      }
    )
  }

  dispose(): void {
    this.gl.getExtension("WEBGL_lose_context")?.loseContext()
  }

  /** Bloom around lamps, as in buildGlow, at half size because it is so soft */
  private buildGlow(proxy: Target, pw: number, ph: number, amount: number, gains: number[]) {
    const { gl, programs } = this
    const w = Math.max(1, pw >> 1)
    const h = Math.max(1, ph >> 1)
    const size = Math.max(w, h)
    const radius = (f: number) => Math.max(1, Math.round(size * f))
    const input = this.target("glowInput", w, h, 1)
    const lights = this.target("glowLights", w, h, 1)
    const near = this.target("glowNear", w, h, 1)
    const wide = this.target("glowWide", w, h, 1)
    const spare = this.target("glowSpare", w, h, 1)
    const soften = (from: Target, to: Target, r: number) => {
      this.blurAxis(from.textures, spare, 1, 0, r)
      this.blurAxis(spare.textures, to, 0, 1, r)
      this.blur(to, spare, r)
      this.blur(to, spare, r)
    }
    this.draw(programs.glowInput, input, { src: proxy.textures[0] }, (u) => {
      gl.uniform3fv(u("gains"), gains)
      gl.uniform2f(u("dstSize"), w, h)
    })
    soften(input, near, radius(0.04))
    soften(input, wide, radius(0.09))
    this.draw(programs.glowLights, lights, {
      src: input.textures[0],
      near: near.textures[0],
      wide: wide.textures[0],
    })
    soften(lights, near, radius(0.006))
    soften(lights, wide, radius(0.03))
    this.draw(
      programs.glowMix,
      input,
      { near: near.textures[0], wide: wide.textures[0] },
      (u) => gl.uniform1f(u("amount"), amount)
    )
    return input.textures[0]
  }

  /** Blur `target` in place, using `spare` in between */
  private blur(target: Target, spare: Target, radius: number): void {
    this.blurAxis(target.textures, spare, 1, 0, radius)
    this.blurAxis(spare.textures, target, 0, 1, radius)
  }

  private blurAxis(from: WebGLTexture[], to: Target, dx: number, dy: number, radius: number) {
    const two = to.textures.length === 2
    this.draw(
      two ? this.programs.blur2 : this.programs.blur1,
      to,
      two ? { src: from[0], src1: from[1] } : { src: from[0] },
      (u) => {
        this.gl.uniform2i(u("dir"), dx, dy)
        this.gl.uniform1i(u("radius"), radius)
      }
    )
  }

  private draw(
    program: Program,
    target: Target | null,
    textures: Record<string, WebGLTexture>,
    setUniforms?: (location: (name: string) => WebGLUniformLocation | null) => void
  ): void {
    const { gl } = this
    gl.useProgram(program.handle)
    let unit = 0
    for (const [name, texture] of Object.entries(textures)) {
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(texture === this.lut ? gl.TEXTURE_3D : gl.TEXTURE_2D, texture)
      gl.uniform1i(program.uniforms.get(name) ?? null, unit++)
    }
    setUniforms?.((name) => program.uniforms.get(name) ?? null)
    gl.bindFramebuffer(gl.FRAMEBUFFER, target?.framebuffer ?? null)
    gl.viewport(0, 0, target?.width ?? this.canvas.width, target?.height ?? this.canvas.height)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  private target(
    name: string,
    width: number,
    height: number,
    count: 1 | 2,
    format: number = this.gl.RGBA16F
  ): Target {
    const { gl } = this
    const existing = this.targets.get(name)
    if (existing && existing.width === width && existing.height === height) return existing
    if (existing) {
      gl.deleteFramebuffer(existing.framebuffer)
      existing.textures.forEach((t) => gl.deleteTexture(t))
    }
    const framebuffer = gl.createFramebuffer()
    gl.activeTexture(gl.TEXTURE0)
    const textures = Array.from({ length: count }, () => {
      const texture = this.texture(gl.TEXTURE_2D, gl.LINEAR)
      gl.texStorage2D(gl.TEXTURE_2D, 1, format, width, height)
      return texture
    })
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
    textures.forEach((texture, i) =>
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, texture, 0)
    )
    gl.drawBuffers(textures.map((_, i) => gl.COLOR_ATTACHMENT0 + i))
    const target = { framebuffer, textures, width, height }
    this.targets.set(name, target)
    return target
  }

  private texture(kind: number, filter: number): WebGLTexture {
    const { gl } = this
    const texture = gl.createTexture()
    gl.bindTexture(kind, texture)
    gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, filter)
    gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, filter)
    gl.texParameteri(kind, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(kind, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    if (kind === gl.TEXTURE_3D) gl.texParameteri(kind, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE)
    return texture
  }

  private compile(fragment: string): Program {
    const { gl } = this
    const handle = gl.createProgram()
    for (const [type, code] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, HEADER + fragment],
    ] as const) {
      const shader = gl.createShader(type)
      if (!shader) throw new Error("Could not create shader")
      gl.shaderSource(shader, code)
      gl.compileShader(shader)
      gl.attachShader(handle, shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
        throw new Error(`Shader failed to compile: ${gl.getShaderInfoLog(shader)}`)
      }
    }
    gl.linkProgram(handle)
    if (!gl.getProgramParameter(handle, gl.LINK_STATUS) && !gl.isContextLost()) {
      throw new Error(`Shader failed to link: ${gl.getProgramInfoLog(handle)}`)
    }
    const uniforms = new Map<string, WebGLUniformLocation>()
    const count = gl.getProgramParameter(handle, gl.ACTIVE_UNIFORMS) as number
    for (let i = 0; i < count; i++) {
      const info = gl.getActiveUniform(handle, i)
      const location = info && gl.getUniformLocation(handle, info.name)
      if (info && location) uniforms.set(info.name, location)
    }
    return { handle, uniforms }
  }
}
