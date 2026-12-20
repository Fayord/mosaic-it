export interface SampleAsset {
  id: string;
  name: string;
  tag: string;
  width: number;
  height: number;
  render: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
}

export const SAMPLE_ASSETS: SampleAsset[] = [
  {
    id: "portrait-neon",
    name: "Neon Rim Portrait",
    tag: "Portrait",
    width: 1080,
    height: 1350,
    render(ctx, w, h) {
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "#090d24");
      bg.addColorStop(0.55, "#1d1038");
      bg.addColorStop(1, "#071a26");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Ambient neon halos
      const glowCyan = ctx.createRadialGradient(w * 0.25, h * 0.34, 20, w * 0.25, h * 0.34, w * 0.55);
      glowCyan.addColorStop(0, "rgba(0, 240, 255, 0.72)");
      glowCyan.addColorStop(1, "rgba(0, 240, 255, 0)");
      ctx.fillStyle = glowCyan;
      ctx.fillRect(0, 0, w, h);

      const glowPink = ctx.createRadialGradient(w * 0.78, h * 0.42, 20, w * 0.78, h * 0.42, w * 0.55);
      glowPink.addColorStop(0, "rgba(255, 52, 148, 0.78)");
      glowPink.addColorStop(1, "rgba(255, 52, 148, 0)");
      ctx.fillStyle = glowPink;
      ctx.fillRect(0, 0, w, h);

      // Shoulders
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(w * 0.12, h);
      ctx.quadraticCurveTo(w * 0.22, h * 0.72, w * 0.5, h * 0.72);
      ctx.quadraticCurveTo(w * 0.78, h * 0.72, w * 0.88, h);
      ctx.closePath();
      const bodyGrad = ctx.createLinearGradient(w * 0.15, h * 0.7, w * 0.85, h);
      bodyGrad.addColorStop(0, "#0bc5ea");
      bodyGrad.addColorStop(0.35, "#15162c");
      bodyGrad.addColorStop(0.72, "#241336");
      bodyGrad.addColorStop(1, "#ff3b9a");
      ctx.fillStyle = bodyGrad;
      ctx.fill();
      ctx.restore();

      // Neck & Head silhouette with dual-rim lighting
      ctx.fillStyle = "#161329";
      ctx.fillRect(w * 0.43, h * 0.56, w * 0.14, h * 0.2);

      ctx.save();
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.41, w * 0.19, h * 0.18, 0, 0, Math.PI * 2);
      const faceGrad = ctx.createLinearGradient(w * 0.3, h * 0.26, w * 0.7, h * 0.55);
      faceGrad.addColorStop(0, "#00f2fe");
      faceGrad.addColorStop(0.22, "#1c2548");
      faceGrad.addColorStop(0.55, "#18132c");
      faceGrad.addColorStop(0.82, "#6a1b5d");
      faceGrad.addColorStop(1, "#ff5e9c");
      ctx.fillStyle = faceGrad;
      ctx.fill();
      ctx.restore();

      // Luminous visor strip
      ctx.save();
      const visor = ctx.createLinearGradient(w * 0.33, h * 0.39, w * 0.68, h * 0.41);
      visor.addColorStop(0, "#e5ff00");
      visor.addColorStop(0.5, "#ffffff");
      visor.addColorStop(1, "#00f5d4");
      ctx.fillStyle = visor;
      ctx.beginPath();
      ctx.roundRect(w * 0.34, h * 0.375, w * 0.32, h * 0.048, 28);
      ctx.fill();
      ctx.restore();
    },
  },
  {
    id: "chrome-orb",
    name: "Iridescent Sphere",
    tag: "3D Form",
    width: 1200,
    height: 1200,
    render(ctx, w, h) {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, "#0b0f29");
      sky.addColorStop(0.52, "#3b185f");
      sky.addColorStop(0.53, "#120c1c");
      sky.addColorStop(1, "#05060a");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Horizon sun glow
      const sun = ctx.createRadialGradient(w * 0.5, h * 0.52, 10, w * 0.5, h * 0.52, w * 0.42);
      sun.addColorStop(0, "#ffe66d");
      sun.addColorStop(0.35, "#ff6b35");
      sun.addColorStop(0.75, "rgba(214, 40, 114, 0.35)");
      sun.addColorStop(1, "rgba(11, 15, 41, 0)");
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, w, h);

      // Perspective floor bands
      ctx.strokeStyle = "rgba(229, 255, 0, 0.32)";
      ctx.lineWidth = 5;
      for (let i = 1; i <= 8; i++) {
        const y = h * 0.53 + Math.pow(i / 8, 1.8) * (h * 0.46);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Central chrome/iridescent sphere
      const r = w * 0.29;
      ctx.save();
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.46, r, 0, Math.PI * 2);
      ctx.clip();

      const orb = ctx.createRadialGradient(w * 0.41, h * 0.34, r * 0.08, w * 0.52, h * 0.48, r * 1.05);
      orb.addColorStop(0, "#ffffff");
      orb.addColorStop(0.22, "#7bf1a8");
      orb.addColorStop(0.48, "#3a86ff");
      orb.addColorStop(0.76, "#8338ec");
      orb.addColorStop(1, "#10002b");
      ctx.fillStyle = orb;
      ctx.fillRect(w * 0.2, h * 0.15, r * 2.2, r * 2.2);

      // Internal chrome horizon reflection
      const band = ctx.createLinearGradient(0, h * 0.46, 0, h * 0.62);
      band.addColorStop(0, "#ff9f1c");
      band.addColorStop(0.4, "#240046");
      band.addColorStop(1, "#e5ff00");
      ctx.fillStyle = band;
      ctx.fillRect(w * 0.2, h * 0.49, r * 2.2, r * 0.65);
      ctx.restore();
    },
  },
  {
    id: "bauhaus-arch",
    name: "Bauhaus Geometry",
    tag: "Graphic",
    width: 1080,
    height: 1350,
    render(ctx, w, h) {
      ctx.fillStyle = "#f2e9dc";
      ctx.fillRect(0, 0, w, h);

      // Cobalt block
      ctx.fillStyle = "#1d3557";
      ctx.fillRect(0, 0, w * 0.56, h * 0.62);

      // Terracotta arch
      ctx.fillStyle = "#e63946";
      ctx.beginPath();
      ctx.arc(w * 0.54, h * 0.56, w * 0.32, Math.PI, 0);
      ctx.lineTo(w * 0.86, h);
      ctx.lineTo(w * 0.22, h);
      ctx.closePath();
      ctx.fill();

      // Mustard solar circle
      ctx.fillStyle = "#ffb703";
      ctx.beginPath();
      ctx.arc(w * 0.32, h * 0.3, w * 0.19, 0, Math.PI * 2);
      ctx.fill();

      // Deep charcoal quarter wave & steps
      ctx.fillStyle = "#111317";
      ctx.beginPath();
      ctx.moveTo(0, h * 0.62);
      ctx.lineTo(w * 0.44, h * 0.62);
      ctx.lineTo(w * 0.44, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#2a9d8f";
      ctx.beginPath();
      ctx.arc(w * 0.72, h * 0.24, w * 0.14, 0, Math.PI * 2);
      ctx.fill();
    },
  },
  {
    id: "botanical-leaf",
    name: "Emerald Canopy",
    tag: "Organic",
    width: 1080,
    height: 1350,
    render(ctx, w, h) {
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "#061a14");
      bg.addColorStop(0.6, "#0d2e22");
      bg.addColorStop(1, "#04110c");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const leaves = [
        { cx: 0.28, cy: 0.32, rx: 0.26, ry: 0.36, rot: -0.45, c1: "#52b788", c2: "#1b4332" },
        { cx: 0.72, cy: 0.38, rx: 0.28, ry: 0.38, rot: 0.52, c1: "#95d5b2", c2: "#2d6a4f" },
        { cx: 0.48, cy: 0.68, rx: 0.31, ry: 0.4, rot: 0.12, c1: "#d8f3dc", c2: "#40916c" },
        { cx: 0.22, cy: 0.82, rx: 0.22, ry: 0.3, rot: -0.6, c1: "#74c69d", c2: "#1b4332" },
      ];

      for (const lf of leaves) {
        ctx.save();
        ctx.translate(w * lf.cx, h * lf.cy);
        ctx.rotate(lf.rot);
        const g = ctx.createLinearGradient(-w * lf.rx, -h * lf.ry, w * lf.rx, h * lf.ry);
        g.addColorStop(0, lf.c1);
        g.addColorStop(1, lf.c2);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(0, 0, w * lf.rx, h * lf.ry, 0, 0, Math.PI * 2);
        ctx.fill();

        // Central vein
        ctx.strokeStyle = "rgba(229, 255, 0, 0.45)";
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(0, -h * lf.ry * 0.85);
        ctx.lineTo(0, h * lf.ry * 0.85);
        ctx.stroke();
        ctx.restore();
      }
    },
  },
  {
    id: "street-glow",
    name: "Night Rain Bokeh",
    tag: "Street",
    width: 1350,
    height: 1080,
    render(ctx, w, h) {
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#050714");
      bg.addColorStop(0.58, "#101935");
      bg.addColorStop(1, "#090b14");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const bokeh = [
        { x: 0.18, y: 0.34, r: 0.13, c: "rgba(255, 59, 92, 0.88)" },
        { x: 0.34, y: 0.42, r: 0.09, c: "rgba(255, 190, 11, 0.9)" },
        { x: 0.52, y: 0.28, r: 0.15, c: "rgba(0, 245, 212, 0.82)" },
        { x: 0.71, y: 0.38, r: 0.12, c: "rgba(229, 255, 0, 0.85)" },
        { x: 0.84, y: 0.3, r: 0.14, c: "rgba(181, 23, 158, 0.85)" },
      ];

      for (const b of bokeh) {
        const g = ctx.createRadialGradient(w * b.x, h * b.y, 4, w * b.x, h * b.y, w * b.r);
        g.addColorStop(0, "#ffffff");
        g.addColorStop(0.35, b.c);
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);

        // Wet road vertical streak reflection
        const refl = ctx.createLinearGradient(0, h * 0.58, 0, h);
        refl.addColorStop(0, b.c);
        refl.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = refl;
        ctx.fillRect(w * (b.x - b.r * 0.35), h * 0.58, w * b.r * 0.7, h * 0.42);
      }

      // Umbrella figure silhouette
      ctx.fillStyle = "#060811";
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.62, w * 0.14, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(w * 0.465, h * 0.62, w * 0.07, h * 0.32);
    },
  },
  {
    id: "solar-wave",
    name: "Crimson Horizon",
    tag: "Landscape",
    width: 1080,
    height: 1350,
    render(ctx, w, h) {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, "#1a0933");
      sky.addColorStop(0.45, "#9b2226");
      sky.addColorStop(0.7, "#ee9b00");
      sky.addColorStop(1, "#001219");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Giant solar disc
      ctx.fillStyle = "#fff3b0";
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.44, w * 0.27, 0, Math.PI * 2);
      ctx.fill();

      // Layered ridges
      const ridges = [
        { y: 0.56, amp: 0.06, freq: 3.2, phase: 0.4, color: "#5f0f40" },
        { y: 0.68, amp: 0.05, freq: 4.5, phase: 1.7, color: "#310a31" },
        { y: 0.8, amp: 0.04, freq: 5.5, phase: 2.9, color: "#0a0918" },
      ];

      for (const r of ridges) {
        ctx.fillStyle = r.color;
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 24) {
          const nx = x / w;
          const y = h * r.y + Math.sin(nx * r.freq * Math.PI + r.phase) * h * r.amp;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();
      }
    },
  },
];

const fullCanvasCache = new Map<string, HTMLCanvasElement>();
const thumbUrlCache = new Map<string, string>();

export function renderSampleCanvas(id: string): HTMLCanvasElement {
  const cached = fullCanvasCache.get(id);
  if (cached) return cached;
  const asset = SAMPLE_ASSETS.find((a) => a.id === id) ?? SAMPLE_ASSETS[0];
  const canvas = document.createElement("canvas");
  canvas.width = asset.width;
  canvas.height = asset.height;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    asset.render(ctx, asset.width, asset.height);
  }
  fullCanvasCache.set(asset.id, canvas);
  return canvas;
}

export function getSampleThumbnailUrl(id: string): string {
  const cached = thumbUrlCache.get(id);
  if (cached) return cached;
  const asset = SAMPLE_ASSETS.find((a) => a.id === id) ?? SAMPLE_ASSETS[0];
  const thumbW = 216;
  const thumbH = Math.round((asset.height / asset.width) * thumbW);
  const canvas = document.createElement("canvas");
  canvas.width = thumbW;
  canvas.height = thumbH;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    asset.render(ctx, thumbW, thumbH);
  }
  const url = canvas.toDataURL("image/jpeg", 0.82);
  thumbUrlCache.set(asset.id, url);
  return url;
}
