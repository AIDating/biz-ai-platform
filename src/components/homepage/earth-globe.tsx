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

type SphereSample = {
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
  // Half-vector between light and viewer (0, 0, 1) for soft ocean specular sheen.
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

        // Lighter sapphire/cerulean oceans vs deeper twilight-cobalt continents
        // so Earth stands out clearly from space and golden city lights stay razor-crisp.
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

  // Release temporary strip canvas memory immediately (important on mobile Safari).
  stripCanvas.width = 0;
  stripCanvas.height = 0;

  // Add a tight 4-neighbor micro-bloom around bright city cores so clusters read
  // cleanly without blurring individual cities together.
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
      tex[idx] = Math.round(44 * (1 - land) + 24 * land);
      tex[idx + 1] = Math.round((122 + 24 * latBoost) * (1 - land) + 66 * land);
      tex[idx + 2] = Math.round((220 + 24 * latBoost) * (1 - land) + 134 * land);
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
      // Warm amber-gold outer glow with crisp champagne-white city cores.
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

export function EarthGlobe({ label }: { label: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let texture: Uint8Array | null = null;
    let sphere: SphereSample | null = null;
    let frameImage: ImageData | null = null;
    let rotation = INITIAL_ROTATION;
    let raf = 0;
    let last = 0;
    let running = false;
    let disposed = false;

    const sizeForViewport = () => {
      const cap = window.innerWidth < 760 ? 380 : 600;
      const css = canvas.clientWidth || cap;
      return Math.max(180, Math.min(cap, Math.round(css)));
    };

    const draw = () => {
      if (!texture || !sphere || !frameImage) return;
      renderGlobe(ctx, frameImage, texture, sphere, rotation);
    };

    const resize = () => {
      const size = sizeForViewport();
      if (canvas.width !== size || canvas.height !== size) {
        canvas.width = size;
        canvas.height = size;
        sphere = buildSphere(size);
        frameImage = ctx.createImageData(size, size);
      }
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
      if (disposed || reduceMotion.matches || document.hidden || !texture) {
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

    let textureReady = false;
    const applyTexture = (nextTex: Uint8Array) => {
      if (disposed || textureReady) return;
      textureReady = true;
      texture = nextTex;
      resize();
      start();
    };

    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      if (disposed) return;
      const enhanced = buildEnhancedTexture(img) ?? buildFallbackTexture();
      applyTexture(enhanced);
    };
    img.onerror = () => {
      if (disposed) return;
      applyTexture(buildFallbackTexture());
    };
    img.src = TEXTURE_SRC;
    if (img.complete && img.naturalWidth > 0) {
      const enhanced = buildEnhancedTexture(img) ?? buildFallbackTexture();
      applyTexture(enhanced);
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
