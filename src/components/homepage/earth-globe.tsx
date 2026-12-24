"use client";

import { useEffect, useRef, type CSSProperties } from "react";

const TEXTURE_SRC = "/earth-night.webp";
const TEX_W = 1024;
const TEX_W_MASK = TEX_W - 1;
const TEX_H = 512;
const ROTATION_PER_MS = (Math.PI * 2) / 36000;
const INITIAL_ROTATION = -0.45;
const AXIAL_TILT = 0.22;
const TWO_PI = Math.PI * 2;
const INV_TWO_PI = 1 / TWO_PI;
const INV_255 = 1 / 255;

type StarSpec = {
  id: number;
  left: string;
  top: string;
  size: number;
  duration: string;
  delay: string;
  minOpacity: number;
  maxOpacity: number;
  tone: string;
  glint: boolean;
};

const STAR_TONES = [
  "rgba(255, 255, 255, 0.96)",
  "rgba(202, 232, 255, 0.94)",
  "rgba(164, 212, 255, 0.9)",
  "rgba(255, 244, 224, 0.9)",
] as const;

function buildStarfield(count: number): StarSpec[] {
  const stars: StarSpec[] = [];
  let seed = 1337421;
  const next = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < count; i += 1) {
    // Bias roughly half the stars toward the upper & left dark-space regions
    // so both desktop and mobile viewports frame the globe with delicate stars.
    const leftBias = i < count * 0.58 ? Math.pow(next(), 1.45) * 96 : next() * 98;
    const topBias = Math.pow(next(), 1.25) * 90;
    const rSize = next();
    const size = rSize > 0.84 ? 2.2 : rSize > 0.42 ? 1.5 : 1;
    const duration = (2.6 + next() * 4.2).toFixed(2);
    const delay = (-(next() * 6.5)).toFixed(2);
    const minOpacity = Number((0.14 + next() * 0.16).toFixed(2));
    const maxOpacity = Number((0.78 + next() * 0.22).toFixed(2));
    const tone = STAR_TONES[Math.floor(next() * STAR_TONES.length)];
    stars.push({
      id: i,
      left: `${(1 + leftBias).toFixed(2)}%`,
      top: `${(1 + topBias).toFixed(2)}%`,
      size,
      duration: `${duration}s`,
      delay: `${delay}s`,
      minOpacity,
      maxOpacity,
      tone,
      glint: size >= 2.2,
    });
  }

  return stars;
}

const STARS = buildStarfield(72);

const VERTEX_SHADER_SRC = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER_SRC = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

varying vec2 vUv;

uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uRotation;
uniform float uInvSize;
uniform float uPrebaked;

const float INV_TWO_PI = 0.15915494309189535;
const float INV_PI = 0.3183098861837907;
const float COS_TILT = 0.97589744933;
const float SIN_TILT = 0.21822962308;

vec4 sampleWrap(vec2 uv) {
  return texture2D(uTex, vec2(fract(uv.x), clamp(uv.y, 0.001, 0.999)));
}

float citySignal(vec3 c) {
  float warm = (c.r + c.g) * 0.5 - c.b * 0.78;
  float lum = c.r * 0.36 + c.g * 0.50 + c.b * 0.14;
  float w = clamp((warm - 0.015) / 0.175, 0.0, 1.0);
  float l = clamp((lum - 0.125) / 0.62, 0.0, 1.0);
  float raw = (warm > 0.015 && lum > 0.125) ? clamp(w * 0.68 + l * 0.56, 0.0, 1.0) : 0.0;
  return raw;
}

float landSignal(vec3 c, float city) {
  float nonCityBlue = max(0.0, c.b - city * 0.37);
  float landBase = clamp((nonCityBlue - 0.060) / 0.080, 0.0, 1.0);
  return max(landBase, city * 0.80);
}

void main() {
  // Slight 0.8% inset keeps the anti-aliased atmospheric limb clear of canvas edges.
  vec2 p = (vUv * 2.0 - 1.0) * 1.008;
  float r2 = dot(p, p);
  float dist = sqrt(r2);
  float aa = max(uInvSize * 2.0, 0.001);
  float edgeAlpha = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, dist);
  if (edgeAlpha <= 0.001) discard;

  float nz = sqrt(max(0.0, 1.0 - min(r2, 1.0)));
  // Screen vUv.y grows upward in WebGL, so screen-up ny is p.y.
  float ny = p.y;
  float sy = ny * COS_TILT + nz * SIN_TILT;
  float sz = -ny * SIN_TILT + nz * COS_TILT;

  float lat = asin(clamp(sy, -1.0, 1.0));
  float lon = atan(p.x, sz) - uRotation;
  float u = fract(lon * INV_TWO_PI + 0.5);
  float v = clamp(0.5 - lat * INV_PI, 0.001, 0.999);

  // Key light from front-upper-right (in GL space where +y is up).
  vec3 L = normalize(vec3(0.28, 0.24, 0.929));
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));

  vec3 baseCol;
  float cityCore;
  float cityHalo;
  float landMask;
  vec2 reliefGrad = vec2(0.0);

  if (uPrebaked > 0.5) {
    vec4 s0 = sampleWrap(vec2(u, v));
    baseCol = s0.rgb;
    cityCore = s0.a;
    cityHalo = s0.a * 0.4;
    landMask = s0.b < 0.62 ? 1.0 : 0.0;
  } else {
    vec2 uv = vec2(u, v);
    vec2 dx = vec2(uTexel.x, 0.0);
    vec2 dy = vec2(0.0, uTexel.y);

    vec3 c0 = sampleWrap(uv).rgb;
    vec3 cL = sampleWrap(uv - dx).rgb;
    vec3 cR = sampleWrap(uv + dx).rgb;
    vec3 cU = sampleWrap(uv - dy).rgb;
    vec3 cD = sampleWrap(uv + dy).rgb;

    float k0 = citySignal(c0);
    float kL = citySignal(cL);
    float kR = citySignal(cR);
    float kU = citySignal(cU);
    float kD = citySignal(cD);

    float l0 = landSignal(c0, k0);
    float lL = landSignal(cL, kL);
    float lR = landSignal(cR, kR);
    float lU = landSignal(cU, kU);
    float lD = landSignal(cD, kD);

    // Unsharp-masked coastlines for 4K crispness along bays, islands, and peninsulas.
    float lAvg = (lL + lR + lU + lD) * 0.25;
    landMask = clamp(l0 + (l0 - lAvg) * 0.52, 0.0, 1.0);
    float coast = clamp(abs(l0 - lAvg) * 2.4, 0.0, 1.0);
    reliefGrad = vec2(lR - lL, lU - lD);

    // Four wider diagonal taps for a silky golden atmospheric halo around urban clusters
    // while keeping pinpoint city centers crisp at full native texture resolution.
    vec2 d2 = uTexel * 1.85;
    float kDL = citySignal(sampleWrap(uv + vec2(-d2.x, d2.y)).rgb);
    float kDR = citySignal(sampleWrap(uv + vec2(d2.x, d2.y)).rgb);
    float kUL = citySignal(sampleWrap(uv + vec2(-d2.x, -d2.y)).rgb);
    float kUR = citySignal(sampleWrap(uv + vec2(d2.x, -d2.y)).rgb);

    float kCardMax = max(max(kL, kR), max(kU, kD));
    cityCore = pow(clamp(max(k0, kCardMax * 0.48), 0.0, 1.0), 0.92);
    cityHalo = (kL + kR + kU + kD) * 0.14 + (kDL + kDR + kUL + kUR) * 0.095;

    float latBoost = 1.0 - abs(v - 0.5) * 0.34;
    vec3 oceanCol = vec3(
      0.078 + 0.055 * latBoost,
      0.306 + 0.122 * latBoost,
      0.652 + 0.138 * latBoost
    );
    // Subtle turquoise-azure shelf brightening right along shallow coastlines.
    oceanCol += vec3(0.035, 0.105, 0.145) * coast * (1.0 - landMask);

    float nonCityBlue0 = max(0.0, c0.b - k0 * 0.37);
    float relief = clamp((nonCityBlue0 - 0.108) / 0.185, 0.0, 1.0);
    vec3 landCol = vec3(
      0.047 + 0.062 * relief,
      0.148 + 0.098 * relief,
      0.352 + 0.138 * relief
    );

    baseCol = mix(oceanCol, landCol, landMask);
  }

  vec3 N = normalize(vec3(p.x, p.y, nz) + vec3(reliefGrad * 0.065, 0.0));
  float ndotl = max(0.0, dot(N, L));
  float shade = 0.44 + 0.62 * ndotl;

  float spec = pow(max(0.0, dot(N, H)), 16.0) * mix(1.0, 0.18, landMask);
  float fresnel = pow(1.0 - nz, 2.3);
  float edgeRim = pow(1.0 - nz, 5.2);

  vec3 col = baseCol * shade;
  col += vec3(0.11, 0.22, 0.34) * spec;
  col += vec3(0.30, 0.68, 0.99) * fresnel + vec3(0.46, 0.84, 1.0) * edgeRim * 0.52;

  float cCore = cityCore * (1.28 - 0.20 * shade);
  float cHalo = cityHalo * (1.16 - 0.18 * shade);
  float totalCity = clamp(cCore + cHalo * 0.65, 0.0, 1.0);

  if (totalCity > 0.008) {
    // Dampen underlying blue under bright cities so lights glow warm gold & champagne-white.
    col *= (1.0 - totalCity * 0.64);
    col += vec3(1.0, 0.66, 0.18) * cHalo * 0.92;
    col += vec3(1.0, 0.86, 0.46) * cCore + vec3(0.45, 0.48, 0.44) * (cCore * cCore);
  }

  col = clamp(col, 0.0, 1.0);
  gl_FragColor = vec4(col * edgeAlpha, edgeAlpha);
}
`;

export type SphereSample = {
  baseU: Float32Array;
  baseLon: Float32Array;
  row0: Int32Array;
  row1: Int32Array;
  ty: Float32Array;
  shade: Float32Array;
  spec: Float32Array;
  rim: Float32Array;
  outIdx: Int32Array;
  alpha: Uint8Array;
  count: number;
};

export function buildSphere(size: number): SphereSample {
  const radius = size * 0.5 - 1.5;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const max = size * size;
  const baseU = new Float32Array(max);
  const baseLon = new Float32Array(max);
  const row0 = new Int32Array(max);
  const row1 = new Int32Array(max);
  const ty = new Float32Array(max);
  const shade = new Float32Array(max);
  const spec = new Float32Array(max);
  const rim = new Float32Array(max);
  const outIdx = new Int32Array(max);
  const alpha = new Uint8Array(max);

  const cosTilt = Math.cos(AXIAL_TILT);
  const sinTilt = Math.sin(AXIAL_TILT);

  // Key light from front-upper-right so both desktop and mobile visible faces stay bright.
  const lx = 0.28;
  const ly = -0.24;
  const lz = 0.929;
  const hLen = Math.hypot(lx, ly, lz + 1);
  const hx = lx / hLen;
  const hy = ly / hLen;
  const hz = (lz + 1) / hLen;

  let count = 0;

  for (let y = 0; y < size; y += 1) {
    const fy = (y + 0.5 - cy) / radius;
    const ny = -fy;
    for (let x = 0; x < size; x += 1) {
      const fx = (x + 0.5 - cx) / radius;
      const rr = fx * fx + fy * fy;
      if (rr > 1) continue;

      const nz = Math.sqrt(Math.max(0, 1 - rr));
      const sy = ny * cosTilt + nz * sinTilt;
      const sz = -ny * sinTilt + nz * cosTilt;
      const lat = Math.asin(Math.max(-1, Math.min(1, sy)));
      const lon = Math.atan2(fx, sz);

      const v = Math.min(1, Math.max(0, 0.5 - lat / Math.PI));
      const yf = v * (TEX_H - 1);
      const y0 = Math.floor(yf);
      const y1 = Math.min(TEX_H - 1, y0 + 1);

      const ndotl = Math.max(0, fx * lx + fy * ly + nz * lz);
      const ndoth = Math.max(0, fx * hx + fy * hy + nz * hz);
      const edge = Math.max(0, Math.min(1, (1 - Math.sqrt(rr)) * radius));

      baseLon[count] = lon;
      baseU[count] = lon * INV_TWO_PI + 0.5;
      row0[count] = y0 * TEX_W;
      row1[count] = y1 * TEX_W;
      ty[count] = yf - y0;
      shade[count] = 0.44 + 0.62 * ndotl;
      spec[count] = Math.pow(ndoth, 12);
      rim[count] = Math.pow(1 - nz, 2.25);
      outIdx[count] = (y * size + x) * 4;
      alpha[count] = Math.round(255 * edge);
      count += 1;
    }
  }

  return {
    baseU: baseU.subarray(0, count),
    baseLon: baseLon.subarray(0, count),
    row0: row0.subarray(0, count),
    row1: row1.subarray(0, count),
    ty: ty.subarray(0, count),
    shade: shade.subarray(0, count),
    spec: spec.subarray(0, count),
    rim: rim.subarray(0, count),
    outIdx: outIdx.subarray(0, count),
    alpha: alpha.subarray(0, count),
    count,
  };
}

function buildEnhancedTexture(img: HTMLImageElement): Uint8Array | null {
  const srcW = img.naturalWidth;
  const srcH = img.naturalHeight;
  if (!srcW || !srcH) return null;

  const strips = 4;
  const outRowsPerStrip = TEX_H / strips;
  const srcStripH = Math.ceil(srcH / strips);

  const stripCanvas = document.createElement("canvas");
  stripCanvas.width = srcW;
  stripCanvas.height = srcStripH;
  const stripCtx = stripCanvas.getContext("2d", { willReadFrequently: true });
  if (!stripCtx) return null;

  const tex = new Uint8Array(TEX_W * TEX_H * 4);
  const cityRaw = new Float32Array(TEX_W * TEX_H);

  const scaleX = srcW / TEX_W;
  const scaleY = srcH / TEX_H;

  for (let s = 0; s < strips; s += 1) {
    const outYStart = s * outRowsPerStrip;
    const outYEnd = outYStart + outRowsPerStrip;
    const srcY0 = Math.floor(outYStart * scaleY);
    const srcY1 = Math.min(srcH, Math.ceil(outYEnd * scaleY));
    const copyH = Math.max(1, srcY1 - srcY0);

    stripCtx.clearRect(0, 0, srcW, srcStripH);
    stripCtx.drawImage(img, 0, srcY0, srcW, copyH, 0, 0, srcW, copyH);
    const srcData = stripCtx.getImageData(0, 0, srcW, copyH).data;

    for (let oy = outYStart; oy < outYEnd; oy += 1) {
      const sy0 = Math.max(0, Math.floor(oy * scaleY) - srcY0);
      const sy1 = Math.min(copyH, Math.max(sy0 + 1, Math.ceil((oy + 1) * scaleY) - srcY0));
      const v = oy / (TEX_H - 1);
      const latBoost = 1 - Math.abs(v - 0.5) * 0.32;

      for (let ox = 0; ox < TEX_W; ox += 1) {
        const sx0 = Math.floor(ox * scaleX);
        const sx1 = Math.min(srcW, Math.max(sx0 + 1, Math.ceil((ox + 1) * scaleX)));

        let sumB = 0;
        let cityMax = 0;
        let citySum = 0;
        let samples = 0;

        for (let sy = sy0; sy < sy1; sy += 1) {
          let pIdx = (sy * srcW + sx0) * 4;
          for (let sx = sx0; sx < sx1; sx += 1) {
            const r = srcData[pIdx];
            const g = srcData[pIdx + 1];
            const b = srcData[pIdx + 2];
            sumB += b;

            const warm = (r + g) * 0.5 - b * 0.78;
            if (warm > 4) {
              const lum = r * 0.36 + g * 0.5 + b * 0.14;
              if (lum > 34) {
                const c = Math.min(
                  1,
                  ((warm - 4) / 46) * 0.68 + ((lum - 34) / 165) * 0.56,
                );
                if (c > cityMax) cityMax = c;
                citySum += c;
              }
            }
            samples += 1;
            pIdx += 4;
          }
        }

        const inv = 1 / samples;
        const avgB = sumB * inv;
        const cityAvg = citySum * inv;
        const cityCore = Math.min(1, cityMax * 0.78 + cityAvg * 0.36);
        const cityBoosted = cityCore > 0.04 ? Math.pow(cityCore, 1.08) : 0;

        const nonCityBlue = Math.max(0, avgB - cityAvg * 95);
        const landBase = Math.max(0, Math.min(1, (nonCityBlue - 15.5) / 21));
        const land = Math.min(1, Math.max(landBase, cityMax * 0.8));
        const relief = Math.max(0, Math.min(1, (nonCityBlue - 28) / 46));

        const oceanR = 20 + 14 * latBoost;
        const oceanG = 78 + 30 * latBoost;
        const oceanB = 166 + 34 * latBoost;

        const landR = 12 + 15 * relief;
        const landG = 38 + 24 * relief;
        const landB = 90 + 34 * relief;

        const rOut = oceanR + (landR - oceanR) * land;
        const gOut = oceanG + (landG - oceanG) * land;
        const bOut = oceanB + (landB - oceanB) * land;

        const cell = oy * TEX_W + ox;
        const oIdx = cell * 4;
        tex[oIdx] = Math.round(rOut);
        tex[oIdx + 1] = Math.round(gOut);
        tex[oIdx + 2] = Math.round(bOut);
        cityRaw[cell] = cityBoosted;
      }
    }
  }

  stripCanvas.width = 0;
  stripCanvas.height = 0;

  for (let y = 0; y < TEX_H; y += 1) {
    const yUp = y > 0 ? y - 1 : 0;
    const yDn = y < TEX_H - 1 ? y + 1 : TEX_H - 1;
    const row = y * TEX_W;
    const rowUp = yUp * TEX_W;
    const rowDn = yDn * TEX_W;
    for (let x = 0; x < TEX_W; x += 1) {
      const cell = row + x;
      const core = cityRaw[cell];
      const halo =
        (cityRaw[row + ((x - 1) & TEX_W_MASK)] +
          cityRaw[row + ((x + 1) & TEX_W_MASK)] +
          cityRaw[rowUp + x] +
          cityRaw[rowDn + x]) *
        0.25;
      const glow = Math.min(1, core * 0.92 + halo * 0.22);
      tex[cell * 4 + 3] = Math.round(glow * 255);
    }
  }

  return tex;
}

function buildFallbackTexture(): Uint8Array {
  const tex = new Uint8Array(TEX_W * TEX_H * 4);
  for (let y = 0; y < TEX_H; y += 1) {
    const lat = (0.5 - y / (TEX_H - 1)) * Math.PI;
    const latBoost = Math.cos(lat);
    for (let x = 0; x < TEX_W; x += 1) {
      const lon = (x / TEX_W - 0.5) * TWO_PI;
      const wave =
        Math.sin(lon * 2.4 + 0.6) * Math.cos(lat * 2.1) +
        0.5 * Math.cos(lon * 4.7 - lat * 3.1);
      const land = wave > 0.35 ? Math.min(1, (wave - 0.35) * 2.2) : 0;
      const city = land > 0.55 && Math.sin(lon * 29) * Math.cos(lat * 23) > 0.86 ? 215 : 0;
      const idx = (y * TEX_W + x) * 4;
      tex[idx] = Math.round(30 * (1 - land) + 18 * land);
      tex[idx + 1] = Math.round((102 + 24 * latBoost) * (1 - land) + 52 * land);
      tex[idx + 2] = Math.round((188 + 24 * latBoost) * (1 - land) + 112 * land);
      tex[idx + 3] = city;
    }
  }
  return tex;
}

export function renderGlobe(
  ctx: CanvasRenderingContext2D,
  image: ImageData,
  tex: Uint8Array,
  sphere: SphereSample,
  rotation: number,
) {
  const out = image.data;
  const { baseU, row0, row1, ty, shade, spec, rim, outIdx, alpha, count } = sphere;
  const rotU = (((-rotation * INV_TWO_PI) % 1) + 1) % 1;

  for (let i = 0; i < count; i += 1) {
    const xf = (baseU[i] + rotU) * TEX_W;
    const x0 = xf | 0;
    const tx = xf - x0;
    const itx = 1 - tx;
    const x0w = x0 & TEX_W_MASK;
    const x1w = (x0 + 1) & TEX_W_MASK;

    const tyi = ty[i];
    const ity = 1 - tyi;
    const w00 = itx * ity;
    const w10 = tx * ity;
    const w01 = itx * tyi;
    const w11 = tx * tyi;

    const r0 = row0[i];
    const r1 = row1[i];
    const i00 = (r0 + x0w) << 2;
    const i10 = (r0 + x1w) << 2;
    const i01 = (r1 + x0w) << 2;
    const i11 = (r1 + x1w) << 2;

    const sr = tex[i00] * w00 + tex[i10] * w10 + tex[i01] * w01 + tex[i11] * w11;
    const sg = tex[i00 + 1] * w00 + tex[i10 + 1] * w10 + tex[i01 + 1] * w01 + tex[i11 + 1] * w11;
    const sb = tex[i00 + 2] * w00 + tex[i10 + 2] * w10 + tex[i01 + 2] * w01 + tex[i11 + 2] * w11;
    const sc =
      (tex[i00 + 3] * w00 + tex[i10 + 3] * w10 + tex[i01 + 3] * w01 + tex[i11 + 3] * w11) * INV_255;

    const sh = shade[i];
    const sp = spec[i] * (sb > 145 ? 1 : 0.25);
    const rm = rim[i];

    let r = sr * sh + sp * 26 + rm * 78;
    let g = sg * sh + sp * 54 + rm * 174;
    let b = sb * sh + sp * 84 + rm * 250;

    if (sc > 0.015) {
      const cGlow = sc * (1.26 - 0.22 * sh);
      const cCore = sc * sc;
      const damp = 1 - Math.min(0.65, cGlow * 0.72);
      r = r * damp + cGlow * 255 + cCore * 70;
      g = g * damp + cGlow * 184 + cCore * 90;
      b = b * damp + cGlow * 54 + cCore * 95;
    }

    const o = outIdx[i];
    out[o] = r > 255 ? 255 : r;
    out[o + 1] = g > 255 ? 255 : g;
    out[o + 2] = b > 255 ? 255 : b;
    out[o + 3] = alpha[i];
  }

  ctx.putImageData(image, 0, 0);
}

type GlobeRenderer = {
  kind: "webgl" | "2d";
  resize: () => void;
  setImage: (img: HTMLImageElement) => void;
  setFallback: () => void;
  draw: (rotation: number) => void;
  dispose: () => void;
};

function compileShader(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createWebGLRenderer(canvas: HTMLCanvasElement): GlobeRenderer | null {
  const attrs: WebGLContextAttributes = {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: true,
    preserveDrawingBuffer: false,
    powerPreference: "high-performance",
  };

  let isWebGL2 = false;
  let gl: WebGLRenderingContext | WebGL2RenderingContext | null = null;
  try {
    const gl2 = canvas.getContext("webgl2", attrs);
    if (gl2) {
      gl = gl2;
      isWebGL2 = true;
    } else {
      gl =
        canvas.getContext("webgl", attrs) ??
        (canvas.getContext("experimental-webgl", attrs) as WebGLRenderingContext | null);
    }
  } catch {
    return null;
  }
  if (!gl) return null;

  const glCtx = gl;
  let program: WebGLProgram | null = null;
  let vbo: WebGLBuffer | null = null;
  let texture: WebGLTexture | null = null;
  let uTexLoc: WebGLUniformLocation | null = null;
  let uTexelLoc: WebGLUniformLocation | null = null;
  let uRotationLoc: WebGLUniformLocation | null = null;
  let uInvSizeLoc: WebGLUniformLocation | null = null;
  let uPrebakedLoc: WebGLUniformLocation | null = null;

  let ready = false;
  let texW = TEX_W;
  let texH = TEX_H;
  let prebaked = 0;
  let lastSourceImg: HTMLImageElement | null = null;
  let lastRotation = INITIAL_ROTATION;

  const initPipeline = (): boolean => {
    const vs = compileShader(glCtx, glCtx.VERTEX_SHADER, VERTEX_SHADER_SRC);
    const fs = compileShader(glCtx, glCtx.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
    if (!vs || !fs) {
      if (vs) glCtx.deleteShader(vs);
      if (fs) glCtx.deleteShader(fs);
      return false;
    }

    const prog = glCtx.createProgram();
    if (!prog) {
      glCtx.deleteShader(vs);
      glCtx.deleteShader(fs);
      return false;
    }
    glCtx.attachShader(prog, vs);
    glCtx.attachShader(prog, fs);
    glCtx.linkProgram(prog);
    glCtx.deleteShader(vs);
    glCtx.deleteShader(fs);

    if (!glCtx.getProgramParameter(prog, glCtx.LINK_STATUS)) {
      glCtx.deleteProgram(prog);
      return false;
    }

    const buf = glCtx.createBuffer();
    const tex = glCtx.createTexture();
    if (!buf || !tex) {
      glCtx.deleteProgram(prog);
      if (buf) glCtx.deleteBuffer(buf);
      if (tex) glCtx.deleteTexture(tex);
      return false;
    }

    glCtx.bindBuffer(glCtx.ARRAY_BUFFER, buf);
    glCtx.bufferData(
      glCtx.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      glCtx.STATIC_DRAW,
    );

    const aPos = glCtx.getAttribLocation(prog, "aPos");
    glCtx.enableVertexAttribArray(aPos);
    glCtx.vertexAttribPointer(aPos, 2, glCtx.FLOAT, false, 0, 0);

    program = prog;
    vbo = buf;
    texture = tex;
    uTexLoc = glCtx.getUniformLocation(prog, "uTex");
    uTexelLoc = glCtx.getUniformLocation(prog, "uTexel");
    uRotationLoc = glCtx.getUniformLocation(prog, "uRotation");
    uInvSizeLoc = glCtx.getUniformLocation(prog, "uInvSize");
    uPrebakedLoc = glCtx.getUniformLocation(prog, "uPrebaked");

    glCtx.useProgram(prog);
    glCtx.uniform1i(uTexLoc, 0);
    glCtx.clearColor(0, 0, 0, 0);
    return true;
  };

  if (!initPipeline()) return null;

  const uploadImage = (img: HTMLImageElement) => {
    if (!texture || glCtx.isContextLost()) return;
    lastSourceImg = img;
    const maxTex = (glCtx.getParameter(glCtx.MAX_TEXTURE_SIZE) as number) || 2048;
    let source: TexImageSource = img;
    let w = img.naturalWidth;
    let h = img.naturalHeight;
    let tempCanvas: HTMLCanvasElement | null = null;

    if (w > maxTex || h > maxTex) {
      const scale = Math.min(maxTex / w, maxTex / h);
      w = Math.max(256, Math.floor(w * scale));
      h = Math.max(128, Math.floor(h * scale));
      tempCanvas = document.createElement("canvas");
      tempCanvas.width = w;
      tempCanvas.height = h;
      const tCtx = tempCanvas.getContext("2d");
      if (tCtx) {
        tCtx.drawImage(img, 0, 0, w, h);
        source = tempCanvas;
      }
    }

    glCtx.activeTexture(glCtx.TEXTURE0);
    glCtx.bindTexture(glCtx.TEXTURE_2D, texture);
    glCtx.pixelStorei(glCtx.UNPACK_FLIP_Y_WEBGL, 0);
    glCtx.texParameteri(
      glCtx.TEXTURE_2D,
      glCtx.TEXTURE_WRAP_S,
      isWebGL2 ? glCtx.REPEAT : glCtx.CLAMP_TO_EDGE,
    );
    glCtx.texParameteri(glCtx.TEXTURE_2D, glCtx.TEXTURE_WRAP_T, glCtx.CLAMP_TO_EDGE);
    glCtx.texParameteri(glCtx.TEXTURE_2D, glCtx.TEXTURE_MIN_FILTER, glCtx.LINEAR);
    glCtx.texParameteri(glCtx.TEXTURE_2D, glCtx.TEXTURE_MAG_FILTER, glCtx.LINEAR);
    glCtx.texImage2D(glCtx.TEXTURE_2D, 0, glCtx.RGBA, glCtx.RGBA, glCtx.UNSIGNED_BYTE, source);

    if (tempCanvas) {
      tempCanvas.width = 0;
      tempCanvas.height = 0;
    }

    texW = w;
    texH = h;
    prebaked = 0;
    ready = true;
  };

  const uploadFallback = () => {
    if (!texture || glCtx.isContextLost()) return;
    const fb = buildFallbackTexture();
    glCtx.activeTexture(glCtx.TEXTURE0);
    glCtx.bindTexture(glCtx.TEXTURE_2D, texture);
    glCtx.pixelStorei(glCtx.UNPACK_FLIP_Y_WEBGL, 0);
    glCtx.texParameteri(glCtx.TEXTURE_2D, glCtx.TEXTURE_WRAP_S, glCtx.REPEAT);
    glCtx.texParameteri(glCtx.TEXTURE_2D, glCtx.TEXTURE_WRAP_T, glCtx.CLAMP_TO_EDGE);
    glCtx.texParameteri(glCtx.TEXTURE_2D, glCtx.TEXTURE_MIN_FILTER, glCtx.LINEAR);
    glCtx.texParameteri(glCtx.TEXTURE_2D, glCtx.TEXTURE_MAG_FILTER, glCtx.LINEAR);
    glCtx.texImage2D(
      glCtx.TEXTURE_2D,
      0,
      glCtx.RGBA,
      TEX_W,
      TEX_H,
      0,
      glCtx.RGBA,
      glCtx.UNSIGNED_BYTE,
      fb,
    );
    texW = TEX_W;
    texH = TEX_H;
    prebaked = 1;
    ready = true;
  };

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const cap = window.innerWidth < 760 ? 1280 : 2048;
    const css = canvas.clientWidth || (window.innerWidth < 760 ? 480 : 1024);
    const size = Math.max(320, Math.min(cap, Math.round(css * dpr)));
    if (canvas.width !== size || canvas.height !== size) {
      canvas.width = size;
      canvas.height = size;
    }
    if (!glCtx.isContextLost()) {
      glCtx.viewport(0, 0, canvas.width, canvas.height);
    }
  };

  const draw = (rotation: number) => {
    lastRotation = rotation;
    if (!ready || !program || glCtx.isContextLost()) return;
    glCtx.useProgram(program);
    glCtx.uniform2f(uTexelLoc, 1 / texW, 1 / texH);
    glCtx.uniform1f(uRotationLoc, rotation);
    glCtx.uniform1f(uInvSizeLoc, 1 / Math.max(1, canvas.width));
    glCtx.uniform1f(uPrebakedLoc, prebaked);
    glCtx.clear(glCtx.COLOR_BUFFER_BIT);
    glCtx.drawArrays(glCtx.TRIANGLE_STRIP, 0, 4);
  };

  const onContextLost = (event: Event) => {
    event.preventDefault();
    ready = false;
  };

  const onContextRestored = () => {
    if (!initPipeline()) return;
    resize();
    if (lastSourceImg && lastSourceImg.complete && lastSourceImg.naturalWidth > 0) {
      uploadImage(lastSourceImg);
    } else {
      uploadFallback();
    }
    draw(lastRotation);
  };

  canvas.addEventListener("webglcontextlost", onContextLost);
  canvas.addEventListener("webglcontextrestored", onContextRestored);

  return {
    kind: "webgl",
    resize,
    setImage: uploadImage,
    setFallback: uploadFallback,
    draw,
    dispose: () => {
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      if (!glCtx.isContextLost()) {
        if (texture) glCtx.deleteTexture(texture);
        if (vbo) glCtx.deleteBuffer(vbo);
        if (program) glCtx.deleteProgram(program);
      }
      texture = null;
      vbo = null;
      program = null;
      ready = false;
    },
  };
}

function createCanvas2DRenderer(canvas: HTMLCanvasElement): GlobeRenderer | null {
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return null;

  let texture: Uint8Array | null = null;
  let sphere: SphereSample | null = null;
  let frameImage: ImageData | null = null;

  const resize = () => {
    const cap = window.innerWidth < 760 ? 380 : 600;
    const css = canvas.clientWidth || cap;
    const size = Math.max(180, Math.min(cap, Math.round(css)));
    if (canvas.width !== size || canvas.height !== size) {
      canvas.width = size;
      canvas.height = size;
      sphere = buildSphere(size);
      frameImage = ctx.createImageData(size, size);
    }
  };

  return {
    kind: "2d",
    resize,
    setImage: (img) => {
      texture = buildEnhancedTexture(img) ?? buildFallbackTexture();
    },
    setFallback: () => {
      texture = buildFallbackTexture();
    },
    draw: (rotation) => {
      if (!texture || !sphere || !frameImage) return;
      renderGlobe(ctx, frameImage, texture, sphere, rotation);
    },
    dispose: () => {
      texture = null;
      sphere = null;
      frameImage = null;
    },
  };
}

export function EarthGlobe({ label }: { label: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const renderer = createWebGLRenderer(canvas) ?? createCanvas2DRenderer(canvas);
    if (!renderer) return;

    canvas.dataset.globeRenderer = renderer.kind;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let rotation = INITIAL_ROTATION;
    let raf = 0;
    let last = 0;
    let running = false;
    let disposed = false;
    let textureReady = false;

    const draw = () => {
      if (!textureReady) return;
      renderer.draw(rotation);
    };

    const resize = () => {
      renderer.resize();
      draw();
    };

    const stop = () => {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
    };

    const tick = (now: number) => {
      if (!running || disposed) return;
      const delta = last ? Math.min(64, Math.max(0, now - last)) : 16.67;
      last = now;
      rotation = (rotation + delta * ROTATION_PER_MS) % TWO_PI;
      draw();
      raf = requestAnimationFrame(tick);
    };

    const start = () => {
      if (disposed || reduceMotion.matches || document.hidden || !textureReady) {
        stop();
        draw();
        return;
      }
      if (running) return;
      running = true;
      last = 0;
      raf = requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };

    const onPageShow = () => {
      if (!document.hidden) start();
    };

    const onMotion = () => {
      if (reduceMotion.matches) {
        stop();
        draw();
      } else {
        start();
      }
    };

    const onTextureLoaded = (img: HTMLImageElement) => {
      if (disposed || textureReady) return;
      textureReady = true;
      renderer.setImage(img);
      resize();
      start();
    };

    const onTextureError = () => {
      if (disposed || textureReady) return;
      textureReady = true;
      renderer.setFallback();
      resize();
      start();
    };

    const img = new Image();
    img.decoding = "async";
    img.onload = () => onTextureLoaded(img);
    img.onerror = () => onTextureError();
    img.src = TEXTURE_SRC;
    if (img.complete && img.naturalWidth > 0) {
      onTextureLoaded(img);
    }

    const observer =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => resize()) : null;
    observer?.observe(canvas);
    window.addEventListener("resize", resize);
    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("visibilitychange", onVisibility);
    if (typeof reduceMotion.addEventListener === "function") {
      reduceMotion.addEventListener("change", onMotion);
    } else if (typeof reduceMotion.addListener === "function") {
      reduceMotion.addListener(onMotion);
    }

    return () => {
      disposed = true;
      stop();
      observer?.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onVisibility);
      if (typeof reduceMotion.removeEventListener === "function") {
        reduceMotion.removeEventListener("change", onMotion);
      } else if (typeof reduceMotion.removeListener === "function") {
        reduceMotion.removeListener(onMotion);
      }
      renderer.dispose();
    };
  }, []);

  return (
    <div className="rl-globe-stage" role="img" aria-label={label}>
      <div className="rl-stars" aria-hidden="true">
        {STARS.map((star) => (
          <span
            key={star.id}
            className={`rl-star${star.glint ? " rl-star-glint" : ""}`}
            style={
              {
                left: star.left,
                top: star.top,
                width: `${star.size}px`,
                height: `${star.size}px`,
                backgroundColor: star.tone,
                animationDuration: star.duration,
                animationDelay: star.delay,
                "--star-min": star.minOpacity,
                "--star-max": star.maxOpacity,
              } as CSSProperties
            }
          />
        ))}
      </div>
      <div className="rl-globe-wrap">
        <div className="rl-globe-halo" />
        <canvas ref={canvasRef} className="rl-globe-canvas" />
        <div className="rl-globe-atmosphere" />
        <div className="rl-globe-flare" />
      </div>
    </div>
  );
}
