/* Signal Orb — Concierge Elisa.
   Faithful vanilla port of React Bits "SignalOrb" (micro component), adapted from
   sergiomonteiro-atlas/react-bits src/content/Micro/SignalOrb/SignalOrb.jsx.
   Copyright (c) 2026 David Haz, MIT + Commons Clause; see REACT-BITS-LICENSE.txt.
   WebGL2 organic sphere: fractal haze, speech ripples, damped state transitions
   (idle .065 / listening .44 / thinking .82 / speaking .94), pointer parallax.
   CSP-safe: same-origin module, no CDN, no unsafe-inline, no storage, no network.
   States map: responding -> speaking, dlp-blocked -> calm warn tint (real events only). */

const FRAGMENT = `#version 300 es
precision highp float;
uniform float time;
uniform vec2 resolution;
uniform vec3 tint;
uniform vec3 light;
uniform vec2 cursor;
uniform vec4 motion;
uniform float intensity;
out vec4 color;

float grain(vec2 p) {
  vec3 q = fract(p.xyx * vec3(0.1031, 0.103, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(grain(i), grain(i + vec2(1, 0)), f.x),
             mix(grain(i + vec2(0, 1)), grain(i + 1.0), f.x), f.y) - 0.5;
}

float haze(vec2 p) {
  mat2 m = mat2(1.69, 1.27, -1.27, 1.69);
  return noise(p) + 0.48 * noise(m*p) + 0.24 * noise(m*m*p) + 0.12 * noise(m*m*m*p);
}

float speechRipple(float a, float t, float energy) {
  float roll = sin(2.0*a + t*3.1 + 0.6*sin(2.4*t));
  float swell = sin(3.0*a - t*3.9 + 1.2*sin(1.9*t));
  float ripple = sin(5.0*a + t*5.8 + roll) + 0.5*sin(7.0*a - t*4.4 + swell);
  return (0.51 + 0.49*energy) * (0.038*roll + 0.045*swell + 0.019*ripple);
}

void main() {
  vec2 uv = gl_FragCoord.xy / resolution.x * 2.0 - 1.0;
  float t = time;
  float energy = motion.x, listen = motion.y, wave = motion.z, speak = motion.w;
  float small = 1.0 - smoothstep(36.0, 124.0, resolution.y);
  float radius = 0.84 + 0.024*listen + 0.006*sin(t*2.0) + energy*0.076 - 0.018*speak;
  float ripple = speechRipple(atan(uv.y, uv.x + 0.00001), t, energy);
  ripple *= speak * smoothstep(0.0, 0.68, length(uv));
  float peak = max(0.0, radius + ripple - 0.92);
  radius += ripple - peak * peak / (peak + 0.07);

  vec2 p = uv / radius;
  float phase = (5.1 - small*0.4)*p.x - 3.2*t + 0.34*sin(p.x*2.4 + t*1.6) - cursor.x*0.7;
  float crest = sin(phase);
  float swell = 0.5 + 0.5*sin(2.2*t);
  p /= vec2(1.0 + wave*0.032, 1.0 - wave*0.059);
  p.y -= wave * (0.03 + 0.019*swell) * crest;
  float d = length(p) - 1.0;
  float aa = max(1.0/resolution.x, 0.5*fwidth(d));
  float coverage = 1.0 - smoothstep(-aa, aa, d);
  if (coverage <= 0.0) { color = vec4(0.0); return; }

  vec3 mist = mix(light, vec3(1.0), 0.65);
  vec3 deep = tint * vec3(0.17, 0.14, 0.28);
  float z = sqrt(max(0.0, 1.0 - dot(p, p)));
  float arc = 1.0 - z;
  vec2 q = p - cursor * vec2(0.12, 0.16) * z;
  q *= 1.0 + 0.80*arc;
  float angle = (0.18 + 0.24*sin(0.82*t) + (0.56 + speak*0.32)*z) * (1.0 - 0.63*wave);
  q = mat2(cos(angle), sin(angle), -sin(angle), cos(angle)) * q;
  float band = (0.23 + 0.094*swell) * sin(phase + 2.1*arc);
  q.y -= 0.54*arc;
  q.y += mix(0.24*sin(q.x*3.6 - t*1.3), -0.46*band, wave) - energy*0.22 + ripple*0.85;

  vec2 drift = vec2(haze(q*1.45 - vec2(t*0.42, 0.7)), haze(q*1.15 + vec2(2.0, t*0.36)));
  vec2 flow = q + 0.62*drift;
  float vapor = haze(flow*1.7 - vec2(0.31*t, 0.0));
  float wisps = haze(flow*vec2(2.6, 6.4) + vapor*0.78 - t*0.16);
  float h = q.y - 0.54*wave*band + (0.44*drift.y + 0.36*vapor + (1.0-small)*0.092*wisps)*(1.0 - 0.30*wave);

  float shade = 0.26*vapor + 0.35*drift.x - 0.18*drift.y;
  float offset = p.x + 0.27 + shade;
  float beam = exp(-1.85*offset*offset);
  float cloud = h + 0.072*wisps*(1.0-small) + 0.10*drift.y;
  float height = p.y + 0.61*drift.y + 0.15*vapor;
  vec3 air = mix(tint, light, 0.49 + 0.41*beam);
  vec3 sky = mix(air, tint*0.54, smoothstep(0.06, 1.57, height)*(0.77 + 0.23*wave));
  float density = smoothstep(-0.15, 0.28 + 0.06*wave, cloud);
  float scatter = smoothstep(-0.41, 0.16, h)*(1.0 - smoothstep(0.12, 0.68, cloud));
  sky = mix(sky, mist, (0.22 + 0.69*beam - 0.08*wave + 0.09*small)*scatter);

  float wake = p.y + 0.25 - 0.23*sin(phase + 0.84 + 2.3*arc) + 0.26*vapor;
  float fold = mix(h + 0.34 + 0.37*drift.x - 0.14*flow.x, wake, 0.55*wave);
  float front = smoothstep(-0.32, 0.13, fold);
  vec3 base = mix(deep, tint*0.94, smoothstep(-0.95, 0.0, h - shade));
  base = mix(base, light, 0.52*front*smoothstep(-0.45, 0.21, h + shade + 0.16));
  vec3 col = mix(base, sky, density);
  col = mix(col, deep, 0.44*(1.0-front));
  float layer = 1.0 - smoothstep(0.0, 0.21, abs(fold + 0.07*vapor));
  col = mix(col, light, layer*(0.035 + 0.20*beam));

  vec3 keyDir = normalize(vec3(-0.50, 0.58, 0.64) + vec3(cursor*0.14, 0.0));
  float key = dot(vec3(p, z), keyDir);
  float fill = smoothstep(-0.12, 0.98, dot(p, vec2(0.76, -0.65)));
  float rim = arc*arc;
  float diffuse = smoothstep(-0.18, 0.88, key + 0.10*shade);
  col *= 0.23 + 0.85*diffuse;
  col = mix(col, mist, 0.18*smoothstep(0.62, 1.0, key + 0.11*shade));
  col += tint * fill * (0.17 + 0.65*arc);
  col = mix(col, light, rim*(0.2 + 0.46*fill + 0.52*smoothstep(-0.31, 0.65, key)));
  col = pow(max(col, vec3(0.001)), vec3(1.0 / max(0.01, intensity)));
  col += (grain(gl_FragCoord.xy) - 0.5) * 0.068 * (1.0-small);
  color = vec4(clamp(col, 0.0, 1.0) * coverage, coverage);
}`;

const VERTEX = `#version 300 es
void main(){
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

function createProgram(gl) {
  const program = gl.createProgram();
  if (!program) return null;
  const attach = (type, source) => {
    const shader = gl.createShader(type);
    if (!shader) return;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  };
  attach(gl.VERTEX_SHADER, VERTEX);
  attach(gl.FRAGMENT_SHADER, FRAGMENT);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  return program;
}

const channel = hex => {
  const raw = hex.replace('#', '');
  const n = parseInt(raw.length === 3 ? Array.from(raw, c => c + c).join('') : raw, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

const rates = { idle: 0.065, listening: 0.44, thinking: 0.82, speaking: 0.94 };

const PALETTES = {
  wallet: { color: '#2852f5', highlight: '#7ec9ff' },
  depix: { color: '#00756b', highlight: '#4ef0e0' },
  pagar: { color: '#067a5b', highlight: '#52f2ae' },
};
const BLOCKED_PALETTE = { color: '#8f2020', highlight: '#ff9d94' };

const STATE_MODEL = {
  idle: { rate: rates.idle, listening: 0, thinking: 0, speaking: 0 },
  listening: { rate: rates.listening, listening: 1, thinking: 0, speaking: 0 },
  thinking: { rate: rates.thinking, listening: 0, thinking: 1, speaking: 0 },
  responding: { rate: rates.speaking, listening: 0, thinking: 0, speaking: 1 },
  'dlp-blocked': { rate: rates.idle * 1.4, listening: 0, thinking: 0, speaking: 0 },
};

const STATE_LABELS = {
  idle: 'Disponível', listening: 'Ouvindo', thinking: 'Preparando resposta',
  responding: 'Respondendo', 'dlp-blocked': 'Mensagem não permitida',
};

export function createSignalOrb({
  brand = 'wallet',
  state = 'idle',
  color,
  highlight,
  speed = 1,
  intensity = 1,
  sensitivity = 1,
  followPointer = true,
  onClick,
  onStateChange,
  ariaLabel,
} = {}) {
  const palette = PALETTES[brand] || PALETTES.wallet;
  const settings = {
    state: STATE_MODEL[state] ? state : 'idle',
    color: color || palette.color,
    highlight: highlight || palette.highlight,
    speed, intensity, sensitivity, followPointer,
  };
  const clickable = typeof onClick === 'function';

  const el = document.createElement(clickable ? 'button' : 'div');
  if (clickable) el.type = 'button';
  el.className = 'signal-orb';
  el.dataset.state = settings.state;
  el.setAttribute('aria-label', ariaLabel || 'Concierge Elisa · ' + (STATE_LABELS[settings.state] || STATE_LABELS.idle));
  el.style.setProperty('--so-low', settings.color);
  el.style.setProperty('--so-high', settings.highlight);

  const glow = document.createElement('span');
  glow.className = 'signal-orb__glow';
  glow.setAttribute('aria-hidden', 'true');
  const canvas = document.createElement('canvas');
  canvas.className = 'signal-orb__surface';
  canvas.setAttribute('aria-hidden', 'true');
  el.append(glow, canvas);
  if (clickable) el.addEventListener('click', onClick);

  let state_ = settings.state;
  const setState = (next) => {
    if (!STATE_MODEL[next] || next === state_) return;
    state_ = next;
    settings.state = next;
    el.dataset.state = next;
    const blocked = next === 'dlp-blocked';
    settings.color = blocked ? BLOCKED_PALETTE.color : palette.color;
    settings.highlight = blocked ? BLOCKED_PALETTE.highlight : palette.highlight;
    el.style.setProperty('--so-low', settings.color);
    el.style.setProperty('--so-high', settings.highlight);
    el.setAttribute('aria-label', 'Concierge Elisa · ' + (STATE_LABELS[next] || STATE_LABELS.idle));
    sync();
    if (onStateChange) onStateChange(next);
  };

  const gl = canvas.getContext('webgl2', { antialias: false, depth: false });
  const media = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  let visible = true;
  let frame = 0, previous = 0, time = 0;
  let x = 0, y = 0, px = 0, py = 0;
  let program = null;
  let uniforms = {};
  let velocity = rates.idle;
  let listening = 0, thinking = 0, speaking = 0, energy = 0;
  let disposed = false;

  const stop = () => { cancelAnimationFrame(frame); frame = 0; previous = 0; };

  const paint = now => {
    frame = 0;
    if (disposed || !visible || !program) return;
    const still = media && media.matches;
    const dt = previous ? Math.min(0.05, (now - previous) / 1000) : 0.016;
    const k = still ? 1 : 1 - Math.exp(-dt * 7.5);
    previous = now;
    const model = STATE_MODEL[settings.state] || STATE_MODEL.idle;
    velocity += (model.rate - velocity) * k;
    listening += (model.listening - listening) * k;
    thinking += (model.thinking - thinking) * k;
    speaking += (model.speaking - speaking) * k;
    const speech = 0.16 + 0.68 * Math.abs(Math.sin(8 * time) * Math.sin(5.4 * time + 0.72));
    const signal = speaking * speech + listening * (0.24 + 0.15 * Math.sin(time * 5));
    const amplitude = Math.max(0, Math.min(1, signal * settings.sensitivity));
    energy += (amplitude - energy) * (still ? 1 : 1 - Math.exp(-dt * 16));
    if (!still) time += dt * velocity * settings.speed;
    px += ((settings.followPointer && !still ? x : 0) - px) * k;
    py += ((settings.followPointer && !still ? y : 0) - py) * k;
    gl.uniform1f(uniforms.time, time);
    gl.uniform2f(uniforms.cursor, px, py);
    gl.uniform4f(uniforms.motion, energy, listening, thinking, speaking);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!still) frame = requestAnimationFrame(paint);
  };

  const sync = () => {
    if (!program) return;
    gl.uniform1f(uniforms.intensity, settings.intensity);
    gl.uniform3fv(uniforms.tint, channel(settings.color));
    gl.uniform3fv(uniforms.light, channel(settings.highlight));
    if (visible && !frame) frame = requestAnimationFrame(paint);
  };

  const resize = () => {
    if (!program) return;
    const size = el.clientWidth;
    const density = size < 100 ? 3 : Math.min(devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.min(900, Math.round(size * density)));
    canvas.width = canvas.height = width;
    gl.viewport(0, 0, width, width);
    gl.uniform2f(uniforms.resolution, width, size);
    sync();
  };

  const init = () => {
    program = createProgram(gl);
    if (!program) return;
    uniforms = {};
    for (const name of ['time', 'intensity', 'resolution', 'tint', 'light', 'cursor', 'motion'])
      uniforms[name] = gl.getUniformLocation(program, name);
    resize();
    canvas.dataset.ready = '';
  };

  const lost = e => { e.preventDefault(); stop(); program = null; delete canvas.dataset.ready; };
  const restored = () => init();

  const move = e => {
    if (!settings.followPointer || (media && media.matches)) return;
    const rect = el.getBoundingClientRect();
    x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    y = 1 - ((e.clientY - rect.top) / rect.height) * 2;
  };
  const leave = () => { x = 0; y = 0; };

  const resizeObserver = new ResizeObserver(resize);
  const visibility = new IntersectionObserver(entries => {
    visible = entries[entries.length - 1].isIntersecting;
    if (visible) sync(); else stop();
  });
  const onMediaChange = () => sync();

  init();
  resizeObserver.observe(el);
  visibility.observe(el);
  if (media) media.addEventListener('change', onMediaChange);
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restored);
  el.addEventListener('pointermove', move, { passive: true });
  el.addEventListener('pointerleave', leave);

  const destroy = () => {
    disposed = true;
    stop();
    resizeObserver.disconnect();
    visibility.disconnect();
    if (media) media.removeEventListener('change', onMediaChange);
    canvas.removeEventListener('webglcontextlost', lost);
    canvas.removeEventListener('webglcontextrestored', restored);
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerleave', leave);
    if (clickable) el.removeEventListener('click', onClick);
    if (program) { gl.useProgram(null); gl.deleteProgram(program); program = null; }
    el.remove();
  };

  return Object.freeze({ element: el, setState, state: () => state_, destroy });
}
