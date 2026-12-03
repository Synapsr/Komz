#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DESIGN_DIR = path.resolve(__dirname, '..');
const SKY_DIR = path.join(DESIGN_DIR, 'sky');
const FRAMES_DIR = path.join(SKY_DIR, 'frames');
const PREVIEW_DIR = path.join(SKY_DIR, 'preview');

const VERT_SRC = fs.readFileSync(path.join(SKY_DIR, 'komz-sky.vert.glsl'), 'utf8');
const FRAG_SRC = fs.readFileSync(path.join(SKY_DIR, 'komz-sky.frag.glsl'), 'utf8');

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

function findFfmpeg() {
  const candidates = [
    process.env.FFMPEG_PATH,
    path.join(os.homedir(), '.local/bin/ffmpeg'),
    '/usr/bin/ffmpeg',
    '/usr/local/bin/ffmpeg',
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return 'ffmpeg';
}

const STATIC_FRAMES = [
  // Website / blog / social covers (light + dark)
  { out: 'komz-sky-1200x630-light.png', width: 1200, height: 630, dark: 0, time: 2.1, grain: 0.056 },
  { out: 'komz-sky-1200x630-dark.png', width: 1200, height: 630, dark: 1, time: 2.1, grain: 0.056 },
  { out: 'komz-sky-1600x900-light.png', width: 1600, height: 900, dark: 0, time: 1.7, grain: 0.056 },
  { out: 'komz-sky-1600x900-dark.png', width: 1600, height: 900, dark: 1, time: 1.7, grain: 0.056 },
  { out: 'komz-sky-1080x1080-light.png', width: 1080, height: 1080, dark: 0, time: 2.4, grain: 0.056 },
  { out: 'komz-sky-1080x1080-dark.png', width: 1080, height: 1080, dark: 1, time: 2.4, grain: 0.056 },
  { out: 'komz-sky-readme-light.png', width: 1280, height: 420, dark: 0, time: 1.9, grain: 0.056 },
  { out: 'komz-sky-readme-dark.png', width: 1280, height: 420, dark: 1, time: 1.9, grain: 0.056 },

  // App UI & Icon static shader frames
  { out: 'komz-sky-icon-1024.png', width: 1024, height: 1024, dark: 0, time: 2.4, grain: 0.058, halfScale: 0.35 },
  { out: 'komz-sky-hero-phone-light.png', width: 684, height: 512, dark: 0, time: 2.1, grain: 0.056 },
  { out: 'komz-sky-hero-phone-dark.png', width: 684, height: 512, dark: 1, time: 2.1, grain: 0.056 },
  { out: 'komz-sky-hero-desktop-light.png', width: 880, height: 880, dark: 0, time: 2.1, grain: 0.056 },
  { out: 'komz-sky-hero-desktop-dark.png', width: 880, height: 880, dark: 1, time: 2.1, grain: 0.056 },
  {
    out: 'komz-sky-halo-light.png',
    width: 296,
    height: 296,
    dark: 0,
    time: 2.6,
    grain: 0.06,
    vignette: 1.0,
    intensity: 0.55,
    omitBackground: true,
  },
  {
    out: 'komz-sky-halo-dark.png',
    width: 296,
    height: 296,
    dark: 1,
    time: 2.6,
    grain: 0.06,
    vignette: 1.0,
    intensity: 0.55,
    omitBackground: true,
  },
];

const HARNESS_HTML = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
  html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: transparent; }
  canvas { display: block; width: 100%; height: 100%; image-rendering: auto; }
</style>
</head>
<body>
<canvas id="sky"></canvas>
<script>
window.__initSky = (vertSrc, fragSrc) => {
  const canvas = document.getElementById('sky');
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: true,
    preserveDrawingBuffer: true
  });
  if (!gl) throw new Error('WebGL2 unavailable');

  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(s) || 'Shader compile error');
    }
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, vertSrc));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fragSrc));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(prog) || 'Program link error');
  }
  const vao = gl.createVertexArray();
  const locs = {
    res: gl.getUniformLocation(prog, 'uResolution'),
    time: gl.getUniformLocation(prog, 'uTime'),
    loop: gl.getUniformLocation(prog, 'uLoopSeconds'),
    dark: gl.getUniformLocation(prog, 'uDark'),
    intensity: gl.getUniformLocation(prog, 'uIntensity'),
    grain: gl.getUniformLocation(prog, 'uGrain'),
    vignette: gl.getUniformLocation(prog, 'uVignette'),
  };

  window.__drawSky = ({ cssW, cssH, halfScale = 0.5, time = 2.0, loopSeconds = 0.0, dark = 0.0, intensity = 0.0, grain = 0.056, vignette = 0.0 }) => {
    const bw = Math.max(1, Math.round(cssW * halfScale));
    const bh = Math.max(1, Math.round(cssH * halfScale));
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    gl.viewport(0, 0, bw, bh);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(prog);
    gl.bindVertexArray(vao);
    gl.uniform2f(locs.res, bw, bh);
    gl.uniform1f(locs.time, time);
    gl.uniform1f(locs.loop, loopSeconds);
    gl.uniform1f(locs.dark, dark);
    gl.uniform1f(locs.intensity, intensity);
    gl.uniform1f(locs.grain, grain);
    gl.uniform1f(locs.vignette, vignette);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.finish();
  };
};
</script>
</body>
</html>`;

async function renderGrainCrop400(browser) {
  const lightB64 = fs.readFileSync(path.join(FRAMES_DIR, 'komz-sky-1200x630-light.png')).toString('base64');
  const darkB64 = fs.readFileSync(path.join(FRAMES_DIR, 'komz-sky-1200x630-dark.png')).toString('base64');
  const page = await browser.newPage();
  await page.setViewportSize({ width: 1200, height: 640 });
  await page.setContent(`<!doctype html><html><body style="margin:0;background:#141416;"><canvas id="c" width="1200" height="640"></canvas></body></html>`);
  await page.evaluate(async ({ lightUri, darkUri }) => {
    const load = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
    const [imgL, imgD] = await Promise.all([load(lightUri), load(darkUri)]);
    const c = document.getElementById('c');
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    // 150x160 source pixels * 400% = 600x640 per half -> 1200x640 side-by-side 400% grain crop
    ctx.drawImage(imgL, 520, 220, 150, 160, 0, 0, 600, 640);
    ctx.drawImage(imgD, 520, 220, 150, 160, 600, 0, 600, 640);
    // Crisp 2px center divider
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(599, 0, 2, 640);
    // Clean minimal corner labels
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(10,10,11,0.72)';
    ctx.fillRect(20, 20, 200, 36);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('400% grain · Light', 34, 44);
    ctx.fillStyle = 'rgba(20,20,22,0.78)';
    ctx.fillRect(620, 20, 196, 36);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('400% grain · Dark', 634, 44);
  }, {
    lightUri: `data:image/png;base64,${lightB64}`,
    darkUri: `data:image/png;base64,${darkB64}`,
  });
  const out = path.join(PREVIEW_DIR, 'grain-crop-400pct.png');
  await page.screenshot({ path: out, type: 'png' });
  await page.close();
  console.log(`Rendered 400% grain close-up: sky/preview/grain-crop-400pct.png`);
}

async function renderLoopingVideos(page) {
  const ffmpeg = findFfmpeg();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'komz-sky-seq-'));
  const width = 720;
  const height = 450;
  const fps = 30;
  const durationSec = 6;
  const totalFrames = fps * durationSec; // 180 frames

  try {
    await page.setViewportSize({ width, height });
    console.log(`Rendering ${totalFrames} sequential frames (${width}x${height} @ ${fps}fps, 6s seamless loop)...`);
    for (let i = 0; i < totalFrames; i++) {
      const time = i / fps;
      await page.evaluate(
        ({ cssW, cssH, t, loop }) =>
          window.__drawSky({
            cssW,
            cssH,
            halfScale: 0.5,
            time: t,
            loopSeconds: loop,
            dark: 0.0,
            intensity: 0.15 + 0.15 * Math.sin((t / loop) * Math.PI * 2),
            grain: 0.056,
            vignette: 0.0,
          }),
        { cssW: width, cssH: height, t: time, loop: durationSec }
      );
      const framePath = path.join(tmpDir, `frame-${String(i).padStart(4, '0')}.png`);
      await page.screenshot({ path: framePath, type: 'png' });
    }

    const inputPattern = path.join(tmpDir, 'frame-%04d.png');
    const mp4Path = path.join(PREVIEW_DIR, 'komz-sky-loop.mp4');
    const webmPath = path.join(PREVIEW_DIR, 'komz-sky-loop.webm');
    const gifPath = path.join(PREVIEW_DIR, 'komz-sky-loop.gif');
    const palettePath = path.join(tmpDir, 'palette.png');

    execFileSync(ffmpeg, [
      '-y', '-framerate', String(fps), '-i', inputPattern,
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '19', '-preset', 'medium', '-movflags', '+faststart',
      mp4Path,
    ], { stdio: 'pipe' });

    execFileSync(ffmpeg, [
      '-y', '-framerate', String(fps), '-i', inputPattern,
      '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuv420p', '-crf', '28', '-b:v', '0', '-deadline', 'good', '-cpu-used', '3',
      webmPath,
    ], { stdio: 'pipe' });

    // GIF strictly under 5 MB (12 fps, 480px wide, clean sierra2_4a dither preserving grain!)
    execFileSync(ffmpeg, [
      '-y', '-framerate', String(fps), '-i', inputPattern,
      '-vf', 'fps=12,scale=480:-1:flags=lanczos,palettegen=max_colors=128:stats_mode=diff',
      palettePath,
    ], { stdio: 'pipe' });

    execFileSync(ffmpeg, [
      '-y', '-framerate', String(fps), '-i', inputPattern, '-i', palettePath,
      '-lavfi', 'fps=12,scale=480:-1:flags=lanczos [x]; [x][1:v] paletteuse=dither=sierra2_4a:diff_mode=rectangle',
      gifPath,
    ], { stdio: 'pipe' });

    const mp4Size = fs.statSync(mp4Path).size;
    const webmSize = fs.statSync(webmPath).size;
    const gifSize = fs.statSync(gifPath).size;
    console.log(`Encoded MP4:  sky/preview/komz-sky-loop.mp4  (${(mp4Size / 1024).toFixed(0)} KB)`);
    console.log(`Encoded WebM: sky/preview/komz-sky-loop.webm (${(webmSize / 1024).toFixed(0)} KB)`);
    console.log(`Encoded GIF:  sky/preview/komz-sky-loop.gif  (${(gifSize / 1024).toFixed(0)} KB)`);
    if (gifSize >= 5 * 1024 * 1024) {
      throw new Error(`GIF exceeded 5 MB limit: ${gifSize} bytes`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function main() {
  fs.mkdirSync(FRAMES_DIR, { recursive: true });
  fs.mkdirSync(PREVIEW_DIR, { recursive: true });

  const browser = await chromium.launch({
    executablePath: findChrome(),
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
    ],
  });

  try {
    const page = await browser.newPage({ deviceScaleFactor: 1 });
    await page.setContent(HARNESS_HTML);
    await page.evaluate(({ v, f }) => window.__initSky(v, f), { v: VERT_SRC, f: FRAG_SRC });

    for (const spec of STATIC_FRAMES) {
      await page.setViewportSize({ width: spec.width, height: spec.height });
      await page.evaluate(
        (s) =>
          window.__drawSky({
            cssW: s.width,
            cssH: s.height,
            halfScale: s.halfScale ?? 0.5,
            time: s.time,
            loopSeconds: 0.0,
            dark: s.dark,
            intensity: s.intensity ?? 0.0,
            grain: s.grain,
            vignette: s.vignette ?? 0.0,
          }),
        spec
      );
      const outPath = path.join(FRAMES_DIR, spec.out);
      await page.screenshot({
        path: outPath,
        type: 'png',
        omitBackground: Boolean(spec.omitBackground),
      });
      console.log(`Rendered sky/frames/${spec.out} (${spec.width}x${spec.height})`);
    }

    await renderGrainCrop400(browser);
    if (!process.argv.includes('--frames-only')) {
      await renderLoopingVideos(page);
    }
    await page.close();
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
