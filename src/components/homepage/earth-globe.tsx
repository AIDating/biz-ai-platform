"use client";

import { useEffect, useRef } from "react";

const TEXTURE_SRC = "/earth-night.webp";
const ROTATION_PER_MS = (Math.PI * 2) / 180000;

type SphereSample = {
  nx: Float32Array;
  ny: Float32Array;
  nz: Float32Array;
  px: Uint16Array;
  py: Uint16Array;
  count: number;
};

function buildSphere(size: number): SphereSample {
  const radius = size * 0.5 - 1.5;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const max = size * size;
  const nx = new Float32Array(max);
  const ny = new Float32Array(max);
  const nz = new Float32Array(max);
  const px = new Uint16Array(max);
  const py = new Uint16Array(max);
  let count = 0;

  for (let y = 0; y < size; y += 1) {
    const fy = (y + 0.5 - cy) / radius;
    for (let x = 0; x < size; x += 1) {
      const fx = (x + 0.5 - cx) / radius;
      const rr = fx * fx + fy * fy;
      if (rr > 1) continue;
      nx[count] = fx;
      ny[count] = fy;
      nz[count] = Math.sqrt(Math.max(0, 1 - rr));
      px[count] = x;
      py[count] = y;
      count += 1;
    }
  }

  return {
    nx: nx.subarray(0, count),
    ny: ny.subarray(0, count),
    nz: nz.subarray(0, count),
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

function renderGlobe(
  ctx: CanvasRenderingContext2D,
  image: ImageData,
  tex: ImageData,
  sphere: SphereSample,
  rotation: number,
) {
  const out = image.data;
  out.fill(0);
  const { nx, ny, nz, px, py, count } = sphere;
  const tw = tex.width;
  const th = tex.height;
  const td = tex.data;
  const size = image.width;

  for (let i = 0; i < count; i += 1) {
    const x = nx[i];
    const y = ny[i];
    const z = nz[i];
    const lat = Math.asin(Math.max(-1, Math.min(1, -y)));
    let lon = Math.atan2(x, z) + rotation;
    lon = ((lon + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    const u = lon / (Math.PI * 2) + 0.5;
    const v = 0.5 - lat / Math.PI;
    const [tr, tg, tb] = sampleBilinear(td, tw, th, u, v);

    const light = 0.22 + 0.78 * Math.max(0, x * 0.42 + z * 0.9);
    const rim = Math.pow(1 - z, 2.4);
    const city = Math.max(tr, tg, tb);
    const nightBoost = city > 16 ? 1.55 : 1.05;
    let r = tr * light * nightBoost;
    let g = tg * light * nightBoost;
    let b = tb * light * nightBoost + 14 * (1 - Math.min(1, city / 180));

    r += 46 * rim;
    g += 118 * rim;
    b += 210 * rim;

    const idx = (py[i] * size + px[i]) * 4;
    out[idx] = Math.min(255, r);
    out[idx + 1] = Math.min(255, g);
    out[idx + 2] = Math.min(255, b);
    const edge = Math.min(1, (1 - Math.sqrt(x * x + y * y)) * size * 0.5);
    out[idx + 3] = Math.round(255 * Math.max(0, Math.min(1, edge)));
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
      const cssCap = window.innerWidth < 760 ? 420 : 640;
      const css = Math.min(cssCap, Math.max(280, canvas.clientWidth || cssCap));
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      return Math.round(css * dpr);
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
