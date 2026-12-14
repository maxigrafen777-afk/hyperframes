/* eslint-disable */
// usage: node render.cjs test out_prefix t1 t2 ...   |  node render.cjs video out.mp4 start end fps [shard nshards]
const http = require("http"),
  fs = require("fs"),
  path = require("path"),
  { spawn } = require("child_process");
const { chromium } = require("playwright");
const ROOT = __dirname;
const types = {
  ".js": "text/javascript",
  ".html": "text/html",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".json": "application/json",
};
const srv = http.createServer((q, r) => {
  const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]));
  fs.readFile(p, (e, d) => {
    if (e) {
      r.writeHead(404);
      r.end();
      return;
    }
    r.writeHead(200, { "Content-Type": types[path.extname(p)] || "application/octet-stream" });
    r.end(d);
  });
});
(async () => {
  await new Promise((r) => srv.listen(0, r));
  const port = srv.address().port;
  const browser = await chromium.launch({
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning")
      console.log("[page]", m.text().slice(0, 300));
  });
  page.on("pageerror", (e) => console.log("[pageerror]", e.message));
  await page.goto(`http://localhost:${port}/scene.html`);
  await page.waitForFunction(() => window.READY === true, null, { timeout: 120000 });
  const mode = process.argv[2];
  if (mode === "test") {
    const pre = process.argv[3];
    for (const t of process.argv.slice(4)) {
      const t0 = Date.now();
      await page.evaluate((t) => window.renderAt(t), parseFloat(t));
      await page.locator("#c").screenshot({ path: `${pre}_${t}.png` });
      console.log("frame", t, Date.now() - t0, "ms");
    }
  } else {
    const [out, a, b, fps] = [
      process.argv[3],
      parseFloat(process.argv[4]),
      parseFloat(process.argv[5]),
      parseFloat(process.argv[6]),
    ];
    const ff = spawn(
      "ffmpeg",
      [
        "-y",
        "-loglevel",
        "error",
        "-f",
        "image2pipe",
        "-framerate",
        String(fps),
        "-i",
        "-",
        "-c:v",
        "libx264",
        "-crf",
        "15",
        "-preset",
        "medium",
        "-pix_fmt",
        "yuv420p",
        out,
      ],
      { stdio: ["pipe", "inherit", "inherit"] },
    );
    const n0 = Math.round(a * fps),
      n1 = Math.round(b * fps);
    const T0 = Date.now();
    for (let i = n0; i < n1; i++) {
      await page.evaluate((t) => window.renderAt(t), i / fps);
      const buf = await page.locator("#c").screenshot({ type: "png" });
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
      if ((i - n0) % 60 === 0)
        console.log(out, i - n0, "/", n1 - n0, ((Date.now() - T0) / 1000).toFixed(0) + "s");
    }
    ff.stdin.end();
    await new Promise((r) => ff.on("close", r));
  }
  await browser.close();
  srv.close();
})();
