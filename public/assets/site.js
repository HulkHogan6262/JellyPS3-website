// Tout ici est un plus : sans JavaScript, la page reste complète.
const root = document.documentElement;
root.classList.add("js");

const store = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch {} },
};

/* Langue : on ne retient que le choix explicite. */
for (const a of document.querySelectorAll(".lang a")) {
  a.addEventListener("click", () => { store.set("lang", a.lang); a.hash = location.hash; });
}

/* Horloge */
const clock = document.querySelector(".clock");
const pad = (n) => String(n).padStart(2, "0");
function tick() {
  const d = new Date();
  const day = root.lang === "fr" ? `${d.getDate()}/${d.getMonth() + 1}` : `${d.getMonth() + 1}/${d.getDate()}`;
  clock.textContent = `${day}  ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
tick();
clock.hidden = false;
setInterval(tick, 5000);

/* Barre des rubriques */
const bar = document.querySelector(".bar");
const list = bar.querySelector("ul");
const links = [...bar.querySelectorAll("a")];
const sections = links.map((a) => document.getElementById(a.hash.slice(1)));
const items = [...document.querySelectorAll(".items li")];
let active = -1;

function show(index) { list.style.setProperty("--at", index); }

function update() {
  const line = innerHeight * 0.45;
  let index = 0;
  sections.forEach((s, i) => { if (s.getBoundingClientRect().top <= line) index = i; });
  if (scrollY > 0 && innerHeight + scrollY >= root.scrollHeight - 4) index = sections.length - 1;
  root.classList.toggle("stuck", bar.getBoundingClientRect().top <= 0);

  if (index !== active) {
    active = index;
    links.forEach((a, i) => i === index ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"));
    if (!bar.contains(document.activeElement) || !document.activeElement.matches(":focus-visible")) show(index);
  }

  // L'élément le plus proche de la ligne de lecture s'allume.
  let best = null, distance = innerHeight * 0.3;
  for (const li of items) {
    const box = li.getBoundingClientRect();
    const d = Math.abs(box.top + box.height / 2 - line);
    if (d < distance) { distance = d; best = li; }
  }
  for (const li of items) li.classList.toggle("on", li === best);
}
let queued = false;
function queue() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; update(); });
}
addEventListener("scroll", queue, { passive: true });
addEventListener("resize", queue);
update();

// Au clavier, la barre suit le focus pour que le lien visé soit toujours visible.
links.forEach((a, i) => a.addEventListener("focus", () => { if (a.matches(":focus-visible")) show(i); }));
bar.addEventListener("focusout", (e) => { if (!bar.contains(e.relatedTarget)) show(active); });

let target = null, settle;
addEventListener("keydown", (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
  e.preventDefault();
  // Pendant un défilement, on repart de la rubrique visée pour pouvoir enchaîner les appuis.
  const next = Math.min(links.length - 1, Math.max(0, (target ?? active) + (e.key === "ArrowRight" ? 1 : -1)));
  target = next;
  clearTimeout(settle);
  settle = setTimeout(() => { target = null; }, 700);
  if (next === 0) scrollTo({ top: 0 }); else sections[next].scrollIntoView();
});

/* Vagues */
const button = document.querySelector(".motion");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
let moving = store.get("waves") !== "off" && !calm.matches;
const waves = startWaves(document.querySelector(".sky"));

function apply() {
  root.classList.toggle("still", !moving);
  button.textContent = moving ? button.dataset.stop : button.dataset.start;
  waves?.run(moving);
}
button.hidden = calm.matches;
button.addEventListener("click", () => { moving = !moving; store.set("waves", moving ? "on" : "off"); apply(); });
calm.addEventListener("change", () => { moving = !calm.matches; button.hidden = calm.matches; apply(); });
apply();

function startWaves(sky) {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "low-power" });
  if (!gl) return null;

  const COLS = 180, ROWS = 36, DOTS = 70;
  const ribbonVertex = `#version 300 es
    precision highp float;
    layout(location=0) in vec2 grid;
    uniform float time, layer;
    out vec3 normal;
    out vec2 at;
    vec3 surface(vec2 g) {
      float x = g.x * 1.1, v = g.y, t = time * .16 + layer * 9.;
      float y = .20 * sin(x * 1.7 + t) + .09 * sin(x * 3.1 - t * 1.4 + v * 1.3);
      float width = .30 + .16 * sin(x * 1.3 - t * .8);
      y += (v - .5) * width + .05 * sin(v * 5. + x * 2.3 + t * 1.7);
      float z = .34 * sin(v * 3.6 + x * 2.1 + t * 1.2) + .16 * sin(x * 4.2 - t + v * 2.);
      return vec3(x, y - .22 - layer * .05, z);
    }
    void main() {
      vec3 p = surface(grid);
      vec3 dx = surface(grid + vec2(.01, 0.)) - p, dv = surface(grid + vec2(0., .01)) - p;
      normal = cross(dx, dv);
      at = grid;
      gl_Position = vec4(p.xy, 0., 1.);
    }`;
  const ribbonFragment = `#version 300 es
    precision highp float;
    in vec3 normal;
    in vec2 at;
    uniform float layer, quiet;
    out vec4 color;
    void main() {
      vec3 n = normalize(normal);
      float rim = pow(1. - abs(n.z), 2.2);
      float edge = smoothstep(0., .22, at.y) * smoothstep(1., .78, at.y);
      vec3 tint = mix(vec3(.60, .40, 1.), vec3(.30, .60, 1.), at.x * .5 + .5);
      // Plus discret derrière le texte, qui occupe la gauche (et toute la largeur sur mobile).
      float shine = mix(.36, .065, max(quiet, smoothstep(.62, .2, at.x)));
      float a = (.04 + rim * shine) * edge * (1. - layer * .35);
      color = vec4(mix(tint, vec3(1.), rim * .35) * a, a * .5);
    }`;
  const dotVertex = `#version 300 es
    precision highp float;
    layout(location=0) in vec2 seed;
    uniform float time, scale;
    out float glow;
    void main() {
      float x = fract(seed.x + time * .004 * (.4 + seed.y)) * 2.2 - 1.1;
      float y = .24 * sin(x * 1.7 + time * .16) - .22 + (seed.y - .5) * .7 + .03 * sin(time * .5 + seed.x * 40.);
      glow = pow(.5 + .5 * sin(time * (.6 + seed.y) + seed.x * 90.), 3.);
      gl_Position = vec4(x, y, 0., 1.);
      gl_PointSize = (1.5 + 2.5 * fract(seed.x * 17.)) * scale;
    }`;
  const dotFragment = `#version 300 es
    precision highp float;
    in float glow;
    out vec4 color;
    void main() {
      float a = smoothstep(.5, .1, length(gl_PointCoord - .5)) * glow * .6;
      color = vec4(vec3(.88, .84, 1.) * a, a);
    }`;

  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, source);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
  }
  const ribbon = program(ribbonVertex, ribbonFragment), dots = program(dotVertex, dotFragment);
  if (!ribbon || !dots) return null;

  const grid = [], order = [], seeds = [];
  for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= COLS; c++) grid.push(c / COLS * 2 - 1, r / ROWS);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const a = r * (COLS + 1) + c, b = a + COLS + 1;
    order.push(a, a + 1, b, b, a + 1, b + 1);
  }
  for (let i = 0; i < DOTS; i++) seeds.push(Math.random(), Math.random());

  function vao(data, indices) {
    const v = gl.createVertexArray();
    gl.bindVertexArray(v);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    if (indices) {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    }
    return v;
  }
  const ribbonShape = vao(grid, order), dotShape = vao(seeds);
  const where = (p, name) => gl.getUniformLocation(p, name);
  const u = { time: where(ribbon, "time"), layer: where(ribbon, "layer"), quiet: where(ribbon, "quiet"), dotTime: where(dots, "time"), scale: where(dots, "scale") };
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let time = 20, last = 0, frame = 0, running = false, ratio = 1;

  function draw() {
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(ribbon);
    gl.bindVertexArray(ribbonShape);
    gl.uniform1f(u.time, time);
    gl.uniform1f(u.quiet, innerWidth <= 900 ? 1 : 0);
    for (let layer = 0; layer < 2; layer++) {
      gl.uniform1f(u.layer, layer);
      gl.drawElements(gl.TRIANGLES, order.length, gl.UNSIGNED_SHORT, 0);
    }
    gl.useProgram(dots);
    gl.bindVertexArray(dotShape);
    gl.uniform1f(u.dotTime, time);
    gl.uniform1f(u.scale, ratio);
    gl.drawArrays(gl.POINTS, 0, DOTS);
  }
  function resize() {
    ratio = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(sky.clientWidth * ratio);
    canvas.height = Math.round(sky.clientHeight * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    draw();
  }
  function loop(now) {
    time += Math.min(now - last, 100) / 1000;
    last = now;
    draw();
    frame = requestAnimationFrame(loop);
  }
  function run(on) {
    running = on;
    cancelAnimationFrame(frame);
    if (on) { last = performance.now(); frame = requestAnimationFrame(loop); } else draw();
  }

  sky.append(canvas);
  root.classList.add("gl");
  resize();
  new ResizeObserver(resize).observe(sky);
  // Carte graphique réinitialisée : on revient au fond fixe.
  canvas.addEventListener("webglcontextlost", () => { cancelAnimationFrame(frame); canvas.remove(); root.classList.remove("gl"); });
  return { run };
}
