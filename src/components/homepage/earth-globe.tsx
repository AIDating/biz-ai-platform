"use client";

import { useEffect, useRef } from "react";

const TEXTURE_SRC = "/earth-night.webp";
const ROTATION_PER_MS = (Math.PI * 2) / 50000;
const TWO_PI = Math.PI * 2;

type SphereSample = {
  lat: Float32Array;
  baseLon: Float32Array;
  light: Float32Array;
  rim: Float32Array;
  edge: Float32Array;
  px: Uint16Array;
  py: Uint16Array;
  count: number;
};

function buildSphere(size: number): SphereSample {
  const radius = size * 0.5 - 1.5;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const max = size * size;
  const lat = new Float32Array(max);
  const baseLon = new Float32Array(max);
  const light = new Float32Array(max);
  const rim = new Float32Array(max);
  const edge = new Float32Array(max);
  const px = new Uint16Array(max);
  const py = new Uint16Array(max);
  let count = 0;

  for (let y = 0; y < size; y += 1) {
    const fy = (y + 0.5 - cy) / radius;
    for (let x = 0; x < size; x += 1) {
      const fx = (x + 0.5 - cx) / radius;
      const rr = fx * fx + fy * fy;
      if (rr > 1) continue;
      const nz = Math.sqrt(Math.max(0, 1 - rr));
      lat[count] = Math.asin(Math.max(-1, Math.min(1, -fy)));
      baseLon[count] = Math.atan2(fx, nz);
      light[count] = 0.22 + 0.78 * Math.max(0, fx * 0.42 + nz * 0.9);
      rim[count] = Math.pow(1 - nz, 2.4);
      edge[count] = Math.min(1, (1 - Math.sqrt(rr)) * size * 0.5);
      px[count] = x;
      py[count] = y;
      count += 1;
    }
  }

  return {
    lat: lat.subarray(0, count),
    baseLon: baseLon.subarray(0, count),
    light: light.subarray(0, count),
    rim: rim.subarray(0, count),
    edge: edge.subarray(0, count),
    px: px.subarray(0, count),
    py: py.subarray(0, count),
    count,
  };
}

function sampleBilinear(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  u: number,
  v: number,
): [number, number, number] {
  const x = u * (width - 1);
  const y = Math.min(height - 1, Math.max(0, v * (height - 1)));
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = (x0 + 1) % width;
  const y1 = Math.min(height - 1, y0 + 1);
  const tx = x - x0;
  const ty = y - y0;
  const i00 = (y0 * width + x0) * 4;
  const i10 = (y0 * width + x1) * 4;
  const i01 = (y1 * width + x0) * 4;
  const i11 = (y1 * width + x1) * 4;
  const r =
    data[i00] * (1 - tx) * (1 - ty) +
    data[i10] * tx * (1 - ty) +
    data[i01] * (1 - tx) * ty +
    data[i11] * tx * ty;
  const g =
    data[i00 + 1] * (1 - tx) * (1 - ty) +
    data[i10 + 1] * tx * (1 - ty) +
    data[i01 + 1] * (1 - tx) * ty +
    data[i11 + 1] * tx * ty;
  const b =
    data[i00 + 2] * (1 - tx) * (1 - ty) +
    data[i10 + 2] * tx * (1 - ty) +
    data[i01 + 2] * (1 - tx) * ty +
    data[i11 + 2] * tx * ty;
  return [r, g, b];
}

function wrapLon(lon: number) {
  return ((lon + Math.PI) % TWO_PI + TWO_PI) % TWO_PI - Math.PI;
}

function renderGlobe(
  ctx: CanvasRenderingContext2D,
  image: ImageData,
  tex: ImageData,
  sphere: SphereSample,
  rotation: number,
) {
  const out = image.data;
  out.fill(0);
  const { lat, baseLon, light, rim, edge, px, py, count } = sphere;
  const tw = tex.width;
  const th = tex.height;
  const td = tex.data;
  const size = image.width;

  for (let i = 0; i < count; i += 1) {
    const lon = wrapLon(baseLon[i] + rotation);
    const u = lon / TWO_PI + 0.5;
    const v = 0.5 - lat[i] / Math.PI;
    const [tr, tg, tb] = sampleBilinear(td, tw, th, u, v);

    const shade = light[i];
    const limb = rim[i];
    const city = Math.max(tr, tg, tb);
    const nightBoost = city > 16 ? 1.78 : 1.12;
    let r = tr * shade * nightBoost;
    let g = tg * shade * nightBoost;
    let b = tb * shade * nightBoost + 14 * (1 - Math.min(1, city / 180));

    r += 46 * limb;
    g += 118 * limb;
    b += 210 * limb;

    const idx = (py[i] * size + px[i]) * 4;
    out[idx] = Math.min(255, r);
    out[idx + 1] = Math.min(255, g);
    out[idx + 2] = Math.min(255, b);
    out[idx + 3] = Math.round(255 * Math.max(0, Math.min(1, edge[i])));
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
    let texture: ImageData | null = null;
    let sphere: SphereSample | null = null;
    let frameImage: ImageData | null = null;
    let rotation = 0.85;
    let raf = 0;
    let last = 0;
    let running = false;
    let disposed = false;

    const sizeForViewport = () => {
      const cap = window.innerWidth < 760 ? 280 : 420;
      const css = canvas.clientWidth || cap;
      return Math.max(160, Math.min(cap, Math.round(css)));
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
    };

    const tick = (now: number) => {
      if (!running) return;
      if (!last) last = now;
      const delta = Math.min(48, now - last);
      last = now;
      rotation += delta * ROTATION_PER_MS;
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

    const onMotion = () => {
      if (reduceMotion.matches) {
        stop();
        draw();
      } else {
        start();
      }
    };

    const img = new Image();
    img.decoding = "async";
    img.src = TEXTURE_SRC;
    img.onload = () => {
      if (disposed) return;
      const off = document.createElement("canvas");
      off.width = img.naturalWidth;
      off.height = img.naturalHeight;
      const offCtx = off.getContext("2d", { willReadFrequently: true });
      if (!offCtx) return;
      offCtx.drawImage(img, 0, 0);
      texture = offCtx.getImageData(0, 0, off.width, off.height);
      resize();
      start();
    };

    const observer = new ResizeObserver(() => resize());
    observer.observe(canvas);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    reduceMotion.addEventListener("change", onMotion);

    return () => {
      disposed = true;
      stop();
      observer.disconnect();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
      reduceMotion.removeEventListener("change", onMotion);
    };
  }, []);

  return (
    <div className="rl-globe-stage" role="img" aria-label={label}>
      <div className="rl-stars" />
      <div className="rl-globe-wrap">
        <div className="rl-globe-halo" />
        <canvas ref={canvasRef} className="rl-globe-canvas" />
        <div className="rl-globe-atmosphere" />
        <div className="rl-globe-flare" />
      </div>
    </div>
  );
}
