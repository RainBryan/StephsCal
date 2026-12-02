/**
 * The liquid glass shader. One WebGL context per window, off screen: each
 * glass widget hands it a picture of what's behind it (wallpaper and/or its
 * own photo, at the widget's size) and gets back the glass drawn into its own
 * 2D canvas. Nothing runs between draws; widgets redraw only when they move,
 * resize, or their picture or settings change.
 *
 * The rim is modeled as a rounded glass bevel `bezel` px wide all the way
 * round (a quarter-circle profile from the rounded-rectangle edge inward):
 * its slope bends the view inward (refraction, more at the edge; red and blue
 * a little more and less for the color fringe), frost blurs with a 24-tap
 * disk, and a light from the top left adds a specular highlight, Fresnel rim
 * light, a crisp edge glint and a faint shade on the far side. Written for
 * StephsCal in the style of liquid-glass-studio (MIT).
 *
 * Clear glass (`clear`): with nothing to bend (a live wallpaper app draws the
 * desktop and StephsCal never gets its pixels), the shader draws only the
 * glass itself, the rim's light and shade plus a tint, as see-through color,
 * so the real moving wallpaper shows through the window, lined up exactly.
 */
import type { ShaderParams } from "./compose";

const VERTEX = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;

const FRAGMENT = `precision highp float;
uniform sampler2D src;
uniform vec2 res;
uniform float radius, bezel, refr, frost, disp, shine, tint, clear;
float sdr(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
vec3 tap(vec2 px, float rad) {
  vec3 acc = vec3(0.);
  for (int i = 0; i < 24; i++) {
    float an = float(i) * 2.39996;
    float rr = sqrt((float(i) + .5) / 24.) * rad;
    acc += texture2D(src, (px + vec2(cos(an), sin(an)) * rr) / res).rgb;
  }
  return acc / 24.;
}
void main() {
  vec2 px = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y);
  vec2 hb = res * .5;
  vec2 p = px - hb;
  float r = min(radius, min(hb.x, hb.y));
  float sd = sdr(p, hb, r);
  float d = -sd;
  float alpha = clamp(d + .5, 0., 1.);
  if (alpha <= 0.) { gl_FragColor = vec4(0.); return; }
  float bz = max(1., min(bezel, min(hb.x, hb.y)));
  // The rim follows a rounded rectangle at least as round as the rim is thick, so
  // its curve never folds along the corner diagonals (no creases at the corners).
  float rb = min(max(r, bz), min(hb.x, hb.y));
  vec2 e = vec2(.5, 0.);
  vec2 g = normalize(vec2(sdr(p + e.xy, hb, rb) - sdr(p - e.xy, hb, rb), sdr(p + e.yx, hb, rb) - sdr(p - e.yx, hb, rb)) + 1e-6);
  float x = clamp(-sdr(p, hb, rb) / bz, 0., 1.);
  float s = 1. - x;
  float h = sqrt(max(1. - s * s, 1e-4));
  float slope = min(s / h, 6.);
  vec3 n = normalize(vec3(g * slope, 1.));
  vec3 L = normalize(vec3(-.55, -.75, .6));
  float spec = pow(max(dot(reflect(-L, n), vec3(0., 0., 1.)), 0.), 18.) * s;
  float fres = pow(1. - n.z, 2.5);
  float glint = smoothstep(1.6, 0., d);
  float facing = max(dot(-g, L.xy), 0.);
  float light = shine * (spec * .85 + fres * .3 + glint * (.25 + .55 * facing));
  float shade = shine * s * .14 * max(dot(g, -L.xy), 0.);
  if (clear > .5) {
    // See-through: white light and a milky tint over the window, a darker band where the rim turns away.
    float milk = tint + clamp(frost * .012, 0., .22); // Frost makes it milkier
    float white = clamp(milk + light, 0., 1.);
    float dark = clamp(shade * 1.6 + pow(s, 3.) * .16, 0., 1.);
    float a = white + dark * (1. - white);
    gl_FragColor = vec4(vec3(white), a) * alpha;
    return;
  }
  vec2 off = -g * refr * bz * (1. - h);
  vec3 col;
  col.r = tap(px + off * (1. + disp), frost).r;
  col.g = tap(px + off, frost).g;
  col.b = tap(px + off * (1. - disp), frost).b;
  float l = dot(col, vec3(.299, .587, .114));
  col = mix(vec3(l), col, 1.25);
  col = mix(col, vec3(1.), tint);
  col += light;
  col -= shade;
  col = clamp(col, 0., 1.);
  gl_FragColor = vec4(col * alpha, alpha);
}`;

interface Renderer {
  gl: WebGLRenderingContext;
  canvas: HTMLCanvasElement;
  texture: WebGLTexture;
  uniforms: Record<string, WebGLUniformLocation | null>;
}

let renderer: Renderer | null | undefined;

function create(): Renderer | null {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false, preserveDrawingBuffer: false });
    if (!gl) return null;
    const shader = (type: number, source: string) => {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, source);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? "shader");
      return sh;
    };
    const program = gl.createProgram()!;
    gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(program, "a");
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const uniforms: Renderer["uniforms"] = {};
    for (const name of ["src", "res", "radius", "bezel", "refr", "frost", "disp", "shine", "tint", "clear"]) uniforms[name] = gl.getUniformLocation(program, name);
    canvas.addEventListener("webglcontextlost", () => {
      // The GPU reset: glass goes back to the plain version until the window reloads.
      renderer = null;
      listeners.forEach((f) => f());
    });
    return { gl, canvas, texture, uniforms };
  } catch {
    return null;
  }
}

const listeners = new Set<() => void>();
/** Called if the GPU drops the context, so widgets can switch to the plain glass. */
export function onGlassLost(f: () => void): () => void {
  listeners.add(f);
  return () => void listeners.delete(f);
}

/** Whether liquid glass can use the shader in this window. */
export function glassShaderAvailable(): boolean {
  if (renderer === undefined) renderer = create();
  return renderer !== null;
}

/**
 * Draws the glass for `source` (the picture behind the widget, the same pixel
 * size as `target`) into `target`, or clear glass when `clear`. `dpr` turns
 * the CSS px params into pixels. Returns false if the shader isn't available.
 */
export function drawGlass(target: HTMLCanvasElement, source: TexImageSource, p: ShaderParams, dpr: number, clear = false): boolean {
  if (!glassShaderAvailable() || !renderer) return false;
  const { gl, canvas, texture, uniforms: u } = renderer;
  const w = target.width;
  const h = target.height;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  gl.viewport(0, 0, w, h);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  try {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  } catch {
    return false; // a picture WebGL may not read (no CORS)
  }
  gl.uniform1i(u.src, 0);
  gl.uniform2f(u.res, w, h);
  gl.uniform1f(u.radius, p.radius * dpr);
  gl.uniform1f(u.bezel, p.bezel * dpr);
  gl.uniform1f(u.refr, p.refraction);
  gl.uniform1f(u.frost, p.frost * dpr);
  gl.uniform1f(u.disp, p.dispersion);
  gl.uniform1f(u.shine, p.shine);
  gl.uniform1f(u.tint, p.tint);
  gl.uniform1f(u.clear, clear ? 1 : 0);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  const ctx = target.getContext("2d");
  if (!ctx) return false;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(canvas, 0, 0);
  return true;
}
