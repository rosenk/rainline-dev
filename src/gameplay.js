import * as THREE from "three";
import { rockNormalUrl, barkNormalUrl, rockAlbedoUrl, barkAlbedoUrl, OST_URL, MIX_FILM_URL } from "./assets.js";
import { trailBank, BRIDGE_LIP_DISTANCE, trailPoint3D, trailPointXZ, groundHeight, vec3, distanceAtTime, smoothstep, riderLineOffset, speedAtTime, headingAt, riderPose } from "./track.js";
import { mergeGroupByMaterial, addMesh, loadTexture, makePrng, addGroup, rightBankOffset, makeStandardMaterial, leftBankOffset, addBox } from "./geometry.js";

var clamp = (n, i, e) => Math.max(i, Math.min(n, e)), mix = (n, i, e) => n + (i - n) * e, damp = (n, i, e, t) => mix(n, i, 1 - Math.exp(-t * e)), IS_DEBUG = false;
async function setLoadProgress(n, i) {
  window.progress(n, i), await new Promise((e) => setTimeout(e, 22));
}
function createRenderer() {
  let n = new THREE.WebGLRenderer({ canvas: document.querySelector("canvas"), antialias: false, preserveDrawingBuffer: false, alpha: false, stencil: false, depth: false, powerPreference: "high-performance" });
  if (!n.extensions.has("EXT_color_buffer_float"))
    throw Error("Use a browser with WebGL 2 and floating-point textures enabled.");
  n.toneMapping = THREE.ACESFilmicToneMapping, n.outputColorSpace = THREE.SRGBColorSpace, n.toneMappingExposure = IS_DEBUG ? 0.956 : 0.923, n.shadowMap.enabled = true, n.shadowMap.type = THREE.PCFSoftShadowMap;
  let i = matchMedia("(pointer:coarse)").matches || innerWidth < 760, e = n.getContext(), t = e.getExtension("WEBGL_debug_renderer_info"), o = t ? e.getParameter(t.UNMASKED_RENDERER_WEBGL) : "", m = !i && /RTX|Radeon (RX|Pro)|Apple M[2345]/i.test(o);
  window.__fine = m, window.__compact = i;
  let s = window.__budget = i ? 1200000 : m ? 3840 * 2160 : 2304000, r = Math.min(devicePixelRatio || 1, Math.sqrt(s / (innerWidth * innerHeight)));
  return window.__samples = i ? 0 : Math.min(2, n.capabilities.maxSamples), n.setSize(Math.round(innerWidth * r), Math.round(innerHeight * r), false), n;
}
function createContactShadow(n, i, e, t) {
  let o = addGroup(n, ...i), m = makeStandardMaterial(16775647), s = makeStandardMaterial(15553571), r = makeStandardMaterial(1188135);
  o.scale.setScalar(e);
  let u = addMesh(o, new THREE.CylinderGeometry(0.02, 0.031, 2.44, 9), r, 0, 1.22, 0);
  for (let a = 0;a < 5; a++)
    addMesh(o, new THREE.CylinderGeometry(0.035, 0.035, 0.15, 9), a % 2 ? m : s, 0, 0.33 + 0.15 * a, 0);
  addBox(o, s, 0.154 * t, 1.78, 0, 0.29, 1.29, 0.032);
  for (let a = 0;a < 6; a++)
    for (let c = 0;c < 2; c++)
      addBox(o, (a + c) % 2 ? r : m, (0.084 + 0.139 * c) * t, 1.57 + a * 0.139, 0.002, 0.139, 0.139, 0.037);
  return IS_DEBUG && (addMesh(o, new THREE.CylinderGeometry(0.1, 0.24, 0.34, 18), s, 0, 0.18, 0), addMesh(o, new THREE.CylinderGeometry(0.26, 0.26, 0.12, 18), m, 0, 0.08, 0)), o;
}
function buildShadowHelpers(n, i) {
  let e = IS_DEBUG ? 760 : 485, t = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), makeStandardMaterial(16777215, 0.52, 0.06), e), o = new THREE.Object3D, m = makePrng(2901), s = [], r = new THREE.Color, u = vec3(), a = new THREE.Matrix4;
  t.visible = false, t.frustumCulled = false, t.castShadow = true, t.receiveShadow = true, n.add(t);
  let c = IS_DEBUG ? [16085798, 16402203, 2301473, 16746529, 12985870, 16756040] : [16229132, 2171690, 16434207, 2499876];
  function k(x, j, f) {
    u.copy(x), s.length = 0, i.updateMatrixWorld(true);
    let h = [], Z = 0;
    i.traverseVisible((y) => {
      if (!y.isMesh || y.isInstancedMesh || !y.geometry.attributes.position || y.material.transparent && y.material.opacity < 0.42)
        return;
      let d = y.geometry;
      d.boundingSphere || d.computeBoundingSphere();
      let V = d.boundingSphere.radius * y.matrixWorld.getMaxScaleOnAxis();
      if (!isFinite(V) || V < 0.018)
        return;
      let M = y.name === "Ripstop" ? 0 : Math.min(0.5, V * V);
      M > 0 && (Z += M, h.push([Z, y]));
    });
    for (let y = 0;y < e; y++) {
      let d = m() * Z, V = h.find((R) => R[0] >= d)?.[1], M = IS_DEBUG && y < e * 0.56;
      M && (V = i.getObjectByName("Ripstop"));
      let p = vec3();
      if (V) {
        let R = V.geometry.attributes.position;
        p.fromBufferAttribute(R, Math.floor(m() * R.count)), p.applyMatrix4(V.matrixWorld), (!Number.isFinite(p.x) || p.distanceTo(x) > (IS_DEBUG ? 7.6 : 2.4)) && p.copy(x);
      } else
        p.copy(x);
      let K = p.clone().sub(x), q = vec3((m() - 0.5) * 5, 1.1 + 3.9 * m(), -1.6 + (m() - 0.5) * 4.3).addScaledVector(K, 0.7);
      f && (q.y += 1);
      let I = (M ? 0.083 : 0.048) + (M ? 0.123 : 0.081) * m();
      M || !V?.material?.color ? r.set(c[Math.floor(m() * c.length)]) : r.copy(V.material.color), !IS_DEBUG && y % 7 === 0 && r.set(16167703), IS_DEBUG && !M && y % 9 === 0 && r.set(y % 2 ? 16053223 : 13381662), r.multiplyScalar(0.62 + 0.56 * m()), t.setColorAt(y, r), s.push({ pos: p, vel: q, size: I, angle: vec3(m() * 8, m() * 8, m() * 8), floor: j + I * 0.5 });
    }
    t.instanceColor.needsUpdate = true, i.visible = false, t.visible = true, l(0, 0);
  }
  function l(x, j) {
    for (let f = 0;f < s.length; f++) {
      let h = s[f];
      h.vel.y -= 13.7 * x, h.pos.addScaledVector(h.vel, x), h.pos.y < h.floor && h.vel.y < 0 && (h.pos.y = h.floor, h.vel.y *= -0.33, h.vel.x *= 0.76, h.vel.z *= 0.74), o.position.copy(h.pos), o.rotation.set(h.angle.x * j, h.angle.y * j, h.angle.z * j), o.scale.setScalar(h.size * (1 - clamp((j - 1.06) / 0.41, 0, 1) ** 2)), o.updateMatrix(), t.setMatrixAt(f, o.matrix);
    }
    t.instanceMatrix.needsUpdate = true;
  }
  return { start: k, step: l, clear() {
    t.visible = false, i.visible = true;
  } };
}
function createAudio() {
  let n = new Audio, i = new Audio;
  n.src = OST_URL, i.src = MIX_FILM_URL, n.loop = true;
  let e, t, o, m, s, r, u, a = false, c = 0;
  function k() {
    if (!e) {
      let h = function(Z, y) {
        let d = e.createBufferSource(), V = e.createBiquadFilter(), M = e.createGain();
        return d.buffer = o, d.loop = true, V.type = y, V.frequency.value = Z, M.gain.value = 0, d.connect(V), V.connect(M), M.connect(t), d.start(0, Math.random() * 2), { f: V, v: M };
      };
      e = new AudioContext, t = e.createGain(), t.connect(e.destination), o = e.createBuffer(1, e.sampleRate * 3, e.sampleRate);
      let f = o.getChannelData(0);
      for (let Z = 0;Z < f.length; Z++)
        f[Z] = Math.random() * 2 - 1;
      m = h(103, "lowpass"), s = h(830, "bandpass"), r = h(2910, "highpass");
    }
    e.state === "suspended" && e.resume().catch(() => {});
  }
  function l(f, h = 0, Z = false) {
    try {
      k();
    } catch {}
    if (!(f === "live" || f === "replay" || f === "crash")) {
      n.pause(), i.pause(), t && t.gain.setTargetAtTime(0, e.currentTime, 0.055);
      return;
    }
    let d = f === "replay", V = d ? i : n, M = d ? n : i;
    if (V.muted = a, M.pause(), !Z && f !== "crash")
      try {
        V.currentTime = h;
      } catch {}
    t && t.gain.setTargetAtTime(a || d ? 0 : 1, e.currentTime, 0.04), V.volume = d ? 0.96 : 0.61, V.paused && V.play().catch(() => {});
  }
  function x(f, h) {
    if (h === "replay") {
      !i.paused && Math.abs(f.t - i.currentTime) > 0.38 && i.readyState >= 2 && (i.currentTime = f.t);
      return;
    }
    if (!s || h !== "live")
      return;
    let Z = e.currentTime, y = f.rate, d = Math.min(1, Math.exp(-((f.t - 27.9) ** 2) / 6.7) + Math.exp(-((f.t - 0.85) ** 2) / 0.4));
    s.v.gain.setTargetAtTime(0.034 * y + 0.045 * d, Z, 0.094), s.f.frequency.setTargetAtTime(374 + y * 280 + Math.abs(f.lean) * 516 + d * 460, Z, 0.095), m.v.gain.setTargetAtTime(0.223 * y + 0.32 * d, Z, 0.106), r.v.gain.setTargetAtTime(f.lift > 0.03 ? 0 : (0.013 + 0.003 * Math.sin(f.t * 53)) * y + 0.021 * d, Z, 0.037);
  }
  function j(f) {
    if (!e || a)
      return;
    function h(Z, y, d, V = 0, M = false) {
      let p = e.currentTime + V, K = M ? e.createOscillator() : e.createBufferSource(), q = e.createBiquadFilter(), I = e.createGain();
      M ? (K.frequency.setValueAtTime(y, p), K.frequency.exponentialRampToValueAtTime(y * 0.31, p + Z)) : K.buffer = o, q.frequency.value = M ? 1850 : y, q.type = "lowpass", I.gain.setValueAtTime(0.0001, p), I.gain.linearRampToValueAtTime(d, p + 0.006), I.gain.exponentialRampToValueAtTime(0.0001, p + Z), K.connect(q), q.connect(I), I.connect(t), K.start(p), K.stop(p + Z + 0.02);
    }
    if (f === "crash") {
      h(0.49, 139, 0.23, 0, true), h(0.67, 1440, 0.62);
      for (let Z = 0;Z < 17; Z++)
        h(0.084 + Math.random() * 0.054, 1100 + Math.random() * 5700, 0.11 / (1 + Z * 0.11), 0.04 + Z * 0.023 + Math.random() * 0.026);
    }
    f === "jump" && h(0.235, 1060, 0.16), f === "land" && (h(0.34, 162, 0.09, 0, true), h(0.24, 1970, 0.19)), f === "pass" && h(0.24, 2900, 0.034), f === "win" && h(0.46, 450, 0.092, 0, true);
  }
  return { sound: l, tick: x, fx: j, mute() {
    return a = !a, i.muted = n.muted = a, t && t.gain.setTargetAtTime(a || !i.paused || n.paused ? 0 : 1, e.currentTime, 0.03), a;
  } };
}
var IS_FLIGHT_MODE = false, byId = (n) => document.getElementById(n), KEY_MAP = { KeyA: "left", KeyD: "right", KeyS: "down", KeyW: "up", ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", Space: "space" }, FIXED_DT = 1 / 100, formatTime = (n) => n.toFixed(3).padStart(6, "0");
function createGameController({ draw: n, track: i, bits: e, r: t, cam: o, scene: m, duration: s, root: r, world: u }) {
  let a = createAudio(), c = new Set, k = new Map, l = "crossings-" + (IS_FLIGHT_MODE ? "needle" : "rain") + "-1", x = IS_FLIGHT_MODE ? "Needle<br>Strait" : "Rainline", j = IS_FLIGHT_MODE ? "Ride the crosswind through the stone arch. Keep the whole wing clear, then fly low between the two flags." : "Dodge five boulders and hop four fallen cedars. Ride from the top to set a time, or take control during the film.", f = IS_FLIGHT_MODE ? "Bank with the arrows. Dive to gain speed, lift for clearance." : "Tap left or right to steer. Hold Brake for tight turns and tap Hop before a log.", h = "menu", Z = "", y = 0, d = i.initial(), V = 0, M = 0, p = 0, K = 0, q = "", I = "", R = 0, g = false, S = false, Y = false, _ = 1, T = 0, O = true;
  try {
    K = Number(localStorage.getItem(l)) || 0;
  } catch {}
  for (let [N, Y0] of [["up", IS_FLIGHT_MODE ? "Dive" : "Push"], ["down", IS_FLIGHT_MODE ? "Lift" : "Brake"], ["space", IS_FLIGHT_MODE ? "Tuck" : "Hop"]])
    document.querySelector("[data-key=" + N + "]").textContent = Y0;
  function b() {
    c.clear(), k.clear(), g = false;
    for (let N of document.querySelectorAll(".down"))
      N.classList.remove("down");
  }
  function W() {
    let N = h === "paused", Y0 = h === "win", b0 = h === "filmEnd", i5 = N || Y0 || h === "menu" || b0;
    byId("menu").hidden = !i5, byId("play").hidden = i5 || h === "crash", byId("dead").hidden = h !== "crash", byId("take").hidden = h !== "replay", byId("touch").hidden = byId("hud").hidden = h !== "live", byId("practice").hidden = !Y, byId("pause").hidden = i5 || h === "crash", byId("retryNow").hidden = i5, byId("cue").hidden = true, I = "", i5 && (byId("title").innerHTML = Y0 ? "Clean<br>run" : N ? "Paused" : x, byId("label").textContent = Y0 ? Y ? "Practice complete" : S ? "New personal best" : "Finish time" : IS_FLIGHT_MODE ? "Crossings   /   03     ·     Speed flying" : "Crossings   /   02     ·     Downhill MTB", byId("detail").innerHTML = Y0 ? '<span class="stat">' + formatTime(y) + " s</span>" + (Y ? "Takeovers are practice runs. Start at the top to set a best time." : IS_FLIGHT_MODE ? "Through the arch and clean past the flags." : "Five boulders. Four fallen cedars. One clean descent.") : N && Z === "replay" ? "Resume the film or start your own run." : j, byId("controls").hidden = Y0, byId("controls").innerHTML = '<span class="deck"><kbd>A</kbd><kbd>D</kbd> ' + (IS_FLIGHT_MODE ? "Bank" : "Steer") + '</span><span class="deck"><kbd>W</kbd><kbd>S</kbd> ' + (IS_FLIGHT_MODE ? "Dive / lift" : "Push / brake") + '</span><span class="deck"><kbd>Space</kbd> ' + (IS_FLIGHT_MODE ? "Tuck" : "Hop") + '</span><span class="mobile">' + f + "</span>", byId("go").textContent = N ? "Resume" : Y0 ? "Race again" : IS_FLIGHT_MODE ? "Launch" : "Ride trail", byId("watch").textContent = N ? "Start over" : "Watch film", byId("best").textContent = K ? "Best  /  " + formatTime(K) + " s" : b0 ? "Film complete" : Y0 ? "" : IS_FLIGHT_MODE ? "Bell Coast   ·   46 s film" : "Creek descent   ·   50 s film");
  }
  let z = ["t", "x", "vx", "yaw", "turn", "lean", "lift", "rate", "nose", "load", "brake", "speed"], G = null;
  function L() {
    if (!G || h !== "live" && h !== "replay")
      return d;
    let N = Math.max(0, Math.min(1, p / FIXED_DT)), Y0 = { ...d };
    for (let b0 of z)
      Number.isFinite(G[b0]) && (Y0[b0] = G[b0] + N * (d[b0] - G[b0]));
    return Y0;
  }
  function A(N = false, Y0 = 0, b0 = false) {
    b(), V = 0, e.clear(), p = 0, G = null, h = N ? "replay" : "live", Y = b0, i.prepare(Y0, Y), y = Y0, d = i.initial(Y0), S = false, M = performance.now(), a.sound(h, Y0), W(), O = true, q = "";
  }
  function s0(N) {
    q = N, V = 0, h = "crash", n(d, "live", 0), e.start(d.origin, d.floor ?? 0, q === "Sea impact"), a.fx("crash"), b(), W(), byId("why").textContent = N, byId("retry").textContent = "Restarting   /   Run " + String(_ + 1).padStart(2, "0");
  }
  function P() {
    if (h = h === "replay" ? "filmEnd" : "win", b(), h === "win") {
      if (S = !Y && (!K || y < K), S) {
        K = y;
        try {
          localStorage.setItem(l, String(K));
        } catch {}
      }
      a.fx("win");
    }
    setTimeout(() => {
      (h === "win" || h === "filmEnd") && a.sound("menu");
    }, 380), W();
  }
  function t0() {
    h === "replay" && A(false, d.t, true);
  }
  function k0() {
    h === "crash" || h === "menu" || h === "filmEnd" || h === "win" || (b(), h === "paused" ? (h = Z, M = performance.now(), a.sound(h, d.t, true)) : (Z = h, h = "paused", a.sound("menu")), W());
  }
  function r0() {
    let N = a.mute();
    byId("sound").setAttribute("aria-label", N ? "Unmute" : "Mute"), byId("speaking").setAttribute("d", N ? "M13 7l5 6M18 7l-5 6" : "M13 7q3 3 0 6M16 4q5 6 0 12");
  }
  byId("go").onclick = () => h === "paused" ? k0() : A(), document.addEventListener("pointerup", () => {
    document.activeElement?.tagName === "BUTTON" && document.activeElement.blur();
  }), byId("watch").onclick = () => A(h !== "paused"), byId("pause").onclick = k0, byId("retryNow").onclick = () => A(), byId("sound").onclick = r0, byId("take").onclick = t0, window.addEventListener("keydown", (N) => {
    if (N.ctrlKey || N.altKey || N.metaKey || ((N.code === "Space" || N.code.startsWith("Arrow")) && N.preventDefault(), N.repeat) || N.code === "Enter" && document.activeElement?.tagName === "BUTTON")
      return;
    if (N.code === "KeyR") {
      A();
      return;
    }
    if (N.code === "KeyP" || N.code === "Escape") {
      k0();
      return;
    }
    if (N.code === "KeyT") {
      t0();
      return;
    }
    if (N.code === "KeyM") {
      r0();
      return;
    }
    if ((N.code === "Enter" || N.code === "Space") && ["menu", "win", "paused", "filmEnd"].includes(h)) {
      N.preventDefault(), byId("go").click();
      return;
    }
    let Y0 = KEY_MAP[N.code];
    Y0 && h === "live" && (c.add(Y0), Y0 === "space" && (g = true));
  }), window.addEventListener("keyup", (N) => c.delete(KEY_MAP[N.code]));
  for (let N of document.querySelectorAll("[data-key]"))
    N.onpointerdown = (Y0) => {
      Y0.preventDefault(), h === "live" && (N.setPointerCapture(Y0.pointerId), k.set(Y0.pointerId, N.dataset.key), N.classList.add("down"), N.dataset.key === "space" && (g = true));
    }, N.onpointerup = N.onlostpointercapture = N.onpointercancel = (Y0) => {
      k.delete(Y0.pointerId), N.classList.remove("down");
    };
  window.addEventListener("blur", () => {
    b(), (h === "live" || h === "replay") && k0();
  }), document.addEventListener("visibilitychange", () => {
    document.hidden && (h === "live" || h === "replay") && k0();
  });
  let S0 = (N) => c.has(N) || [...k.values()].includes(N);
  function X0() {
    let N = { x: Number(S0("right")) - Number(S0("left")), y: Number(S0("up")) - Number(S0("down")), space: S0("space") || g };
    return g = false, N;
  }
  function D0(N) {
    if (h === "crash") {
      V += FIXED_DT, O && e.step(FIXED_DT, V), V >= 1.48 && (_++, A());
      return;
    }
    if (h === "replay") {
      d.t = Math.min(s, d.t + FIXED_DT), d.t >= s - 0.000001 && P();
      return;
    }
    if (h !== "live")
      return;
    y += FIXED_DT;
    let Y0 = i.advance(d, FIXED_DT, N, a.fx);
    Y0 ? s0(Y0) : d.t >= s - 0.000001 && P();
  }
  function M5() {
    if (h === "live") {
      byId("fill").style.transform = "scaleX(" + d.t / s + ")", byId("time").textContent = formatTime(y), byId("speed").textContent = Math.round(3.6 * d.speed) + " KM/H";
      let N = i.hint(d), Y0 = N ? N.join("") : "";
      Y0 !== I && (byId("cue").hidden = !N, N && (byId("cue").innerHTML = N[0] + "<b>" + N[1] + "</b>"), I = Y0);
    }
    a.tick(d, h), n(L(), h === "filmEnd" ? "replay" : h, V);
  }
  function r5(N) {
    if (T = requestAnimationFrame(r5), !["live", "replay", "crash"].includes(h))
      return;
    let Y0 = Math.max(0, Math.min(0.115, (N - M) / 1000));
    for (M = N, p += Y0;p >= FIXED_DT; )
      p -= FIXED_DT, (h === "live" || h === "replay") && (G = { ...d }), D0(X0());
    M5();
  }
  function k5() {
    let N = innerWidth, Y0 = innerHeight;
    o.aspect = N / Y0, o.updateProjectionMatrix();
    let b0 = Math.min(devicePixelRatio, Math.sqrt(window.__budget / (N * Y0)));
    t.setSize(Math.round(N * b0), Math.round(Y0 * b0), false), n(IS_FLIGHT_MODE && h === "menu" ? i.initial(4.1) : d, h === "paused" ? Z : h, V);
  }
  window.addEventListener("resize", () => {
    clearTimeout(R), R = setTimeout(k5, 160);
  }), n(IS_FLIGHT_MODE ? i.initial(4.1) : d, "menu", 0), W(), byId("load").hidden = true, byId("buttons").hidden = false, byId("poster").hidden = true, window.ready = true, M = performance.now(), T = requestAnimationFrame(r5);
}
var COURSE_DURATION = 50, FINISH_DISTANCE = distanceAtTime(COURSE_DURATION), HAZARD_SPECS = [[5.65, "rock", -0.43], [10.61, "log"], [14.9, "rock", 0.48], [19.41, "log"], [24.35, "rock", -0.43], [33.5, "log"], [37.52, "rock", 0.42], [41.81, "rock", -0.46], [47.72, "log"]], COURSE_HAZARDS = HAZARD_SPECS.map(([n, i, e = 0]) => ({ s: distanceAtTime(n), type: i, x: e, t: n })), CHEVRON_ORANGE_MAT = makeStandardMaterial(16750631, 0.52, 0.06), CHEVRON_CREAM_MAT = makeStandardMaterial(16772820, 0.62), POST_DARK_MAT = makeStandardMaterial(3154720), SIGN_BACK_MAT = makeStandardMaterial(12419920, 0.88);
function buildChevronSign(n, i, e) {
  let m = (s, r, u, a) => {
    let c = addMesh(n, new THREE.CylinderGeometry(r, r * 0.995, a, 22, 1), s, u, 0.163, 0);
    return c.rotation.z = Math.PI / 2, c;
  };
  m(i, 0.175, 0, 2.86);
  for (let s of [-1, 1]) {
    for (let r = 0;r < 5; r++)
      m(r % 2 ? SIGN_BACK_MAT : POST_DARK_MAT, 0.175 * (0.96 - 0.19 * r), s * (2.86 * 0.5 + 0.0009 * (r + 1)), 0.005);
    for (let r = 0;r < 3; r++)
      m(r === 1 ? CHEVRON_CREAM_MAT : CHEVRON_ORANGE_MAT, 0.175 + 0.004, s * (0.995 - 0.075 * r), 0.071);
  }
  for (let s = 0;s < 7; s++) {
    let r = m(i, 0.028, e() * 2.2 - 1.1, 0.19);
    r.position.y += 0.135, r.position.z = e() * 0.125, r.rotation.z = e() * 0.85 - 0.4, r.rotation.x = e() * 0.7;
  }
}
function buildFinishGate(n, i, e) {
  let t = e() * 6.28, o = e() * 14.1, m = new THREE.IcosahedronGeometry(1, 9), s = m.attributes.position;
  for (let c = 0;c < s.count; c++) {
    let k = s.getX(c), l = s.getY(c), x = s.getZ(c), j = Math.max(0.76, 0.99 * k + 0.28 * l - 0.117 * x, -0.95 * k - 0.14 * l + 0.335 * x, 0.91 * l - 0.311 * k + 0.22 * x, 0.94 * x - 0.225 * l, -0.956 * x + 0.301 * l), f = 0.051 * Math.sin(8.13 * l + 3.46 * k + t) * Math.cos(x * 7 + k) + 0.027 * Math.sin(17.2 * k + o) * Math.cos(14.2 * x + 0.75 * l), h = 0.43 + 0.53 / j + f;
    s.setXYZ(c, 0.657 * (k * h - 0.128 * l), 0.53 + 0.708 * (Math.min(l, 0.89) * h + 0.125 * x), 0.628 * x * h);
  }
  m.computeVertexNormals();
  let r = m.attributes.uv;
  for (let c = 0;c < s.count; c++)
    r.setXY(c, s.getX(c) + s.getZ(c) * 0.41, s.getY(c) + s.getZ(c) * 0.431);
  let u = [];
  for (let c = 0;c < s.count; c++) {
    let k = s.getY(c), l = s.getX(c), x = s.getZ(c), j = smoothstep(0.69, 1.34, k + 0.085 * Math.sin(17 * l + o) + 0.04 * Math.sin(x * 23)), f = 0.51 + 0.59 * smoothstep(0.018, 0.73, k);
    u.push(f * (1 - 0.41 * j), f * (1 - 0.19 * j), f * (1 - 0.64 * j));
  }
  m.setAttribute("color", new THREE.Float32BufferAttribute(u, 3));
  let a = i.clone();
  a.vertexColors = true, addMesh(n, m, a);
  for (let c = 0;c < 7; c++) {
    let k = addMesh(n, new THREE.DodecahedronGeometry(0.043 + 0.112 * e()), i, e() * 0.97 - 0.5, 0.037, 0.58 + e() * 0.269);
    k.scale.y = 0.64, k.rotation.y = e() * 6.28;
  }
}
function buildHazardMesh(n, i) {
  let e = i.type === "rock" ? Math.sign(i.x) : -1, t = i.s - 3.7, o = e * (e > 0 ? 1.31 : 1.34), m = addGroup(n, ...trailPoint3D(t, o));
  m.rotation.y = -headingAt(t), addBox(m, POST_DARK_MAT, 0, 0.37, 0, 0.04, 0.84, 0.05), addBox(m, POST_DARK_MAT, 0, 0.85, -0.006, 0.403, 0.403, 0.038, 0.007).rotation.z = Math.PI * 0.25, addBox(m, CHEVRON_CREAM_MAT, 0, 0.85, 0.009, 0.38, 0.38, 0.018, 0.006).rotation.z = Math.PI * 0.25, addBox(m, CHEVRON_ORANGE_MAT, 0, 0.85, 0.017, 0.357, 0.357, 0.012, 0.005).rotation.z = Math.PI * 0.25;
  for (let r of [0.68, 1.02])
    addMesh(m, new THREE.SphereGeometry(0.012, 8, 5), POST_DARK_MAT, 0, r, 0.024);
  let s = addGroup(m, 0, 0.85, 0.026);
  s.rotation.z = i.type === "rock" ? e * Math.PI / 2 : 0;
  for (let r of [-1, 1])
    addBox(s, POST_DARK_MAT, r * 0.057, 0.001, 0.005, 0.056, 0.177, 0.024).rotation.z = r * 0.811;
  mergeGroupByMaterial(m);
}
async function createCourseSimulation(n) {
  let i = addGroup(n), e = makePrng(3842), t = [], [o, m, s, r] = await Promise.all([loadTexture(barkAlbedoUrl), loadTexture(barkNormalUrl, false), loadTexture(rockAlbedoUrl), loadTexture(rockNormalUrl, false)]), u = makeStandardMaterial(12030324, 0.748, 0, { map: o, normalMap: m }), a = makeStandardMaterial(12632247, 0.699, 0, { map: s, normalMap: r });
  for (let f of COURSE_HAZARDS) {
    let h = addGroup(i);
    t.push([f, h]);
    let Z = addGroup(h, ...trailPoint3D(f.s, f.x));
    Z.rotation.y = -headingAt(f.s), Z.rotateZ(Math.atan(trailBank(f.s))), f.type === "log" ? buildChevronSign(Z, u, e) : buildFinishGate(Z, a, e), buildHazardMesh(h, f);
  }
  for (let f of [-1, 1])
    createContactShadow(i, trailPoint3D(FINISH_DISTANCE, f * 1.35), 1.25, f).rotation.y = -headingAt(FINISH_DISTANCE);
  let c = addGroup(i, ...trailPoint3D(FINISH_DISTANCE));
  c.rotation.y = -headingAt(FINISH_DISTANCE), c.rotateZ(Math.atan(trailBank(FINISH_DISTANCE)));
  for (let f = 0;f < 16; f++)
    for (let h = 0;h < 2; h++)
      addBox(c, (f + h) % 2 ? CHEVRON_CREAM_MAT : POST_DARK_MAT, (f - 7.5) * 0.167, 0.048, h * 0.165, 0.167, 0.017, 0.165);
  mergeGroupByMaterial(c);
  function k(f, h) {
    for (let [Z, y] of t)
      Z.skipped = h && Z.t < f + 1.23, y.visible = !Z.skipped;
  }
  function l(f = 0) {
    let h = distanceAtTime(f);
    return { t: f, x: riderLineOffset(h), vx: 0, yaw: 0, turn: 0, lean: 0, rate: 1, load: 0, lift: 0, nose: 0, age: 2, span: 0.824, hold: false, origin: trailPoint3D(h, riderLineOffset(h), 0.34), floor: groundHeight(h, riderLineOffset(h)), speed: speedAtTime(f), passed: 0 };
  }
  function x(f, h, Z, y) {
    let d = f.t, V = f.age > f.span, M = Z.x;
    f.brake = damp(f.brake || 0, Z.y < 0 ? 1 : 0, 10, h);
    let p = 1 + (Z.y < 0 ? 0.45 : 0.31) * Z.y;
    f.rate = damp(f.rate, p, V ? 3.5 : 0.22, h), f.t = Math.min(COURSE_DURATION, f.t + h * f.rate);
    let K = distanceAtTime(f.t), q = speedAtTime(f.t) * f.rate;
    f.speed = q, Z.space && !f.hold && f.age > f.span + 0.07 && Math.abs(K - BRIDGE_LIP_DISTANCE - 2.6) > 5.11 && (f.age = 0, y("jump")), f.hold = Z.space, f.age += h;
    let I = clamp((f.age - 0.054) / f.span, 0, 1);
    I >= 1 && !f.landed && (f.age < 1.38 && y("land"), f.landed = true), I < 1 && (f.landed = false), f.lift = 3.63 * I * (1 - I), f.nose = 1 - I * 2, f.load = f.age < 0.14 ? Math.sin(Math.PI * f.age / 0.14) : f.age < f.span + 0.054 ? 0 : Math.exp(-((f.age - f.span - 0.102) ** 2) / 0.0056);
    let R = clamp(M, -1, 1);
    f.vx = damp(f.vx, R * Math.min(3.38, 1.91 + 0.068 * q), f.lift > 0.12 ? 3.3 : 10.1, h), f.x += h * f.vx, f.yaw = damp(f.yaw, Math.atan(f.vx / q), 13.5, h), f.lean = damp(f.lean, R * 0.241 - 0.034 * f.vx, 7.2, h), f.turn = damp(f.turn, 0.11 * R - 0.022 * f.vx, 13, h);
    let g = riderPose(f.t, f);
    f.origin = g.origin, f.floor = groundHeight(K, f.x);
    let S = [g.front, g.rear];
    for (let Y of S) {
      if (Y.x > rightBankOffset(Y.u) - 0.081)
        return "Over the edge";
      if (Y.x < leftBankOffset(Y.u) + 0.06)
        return "Gutter strike";
    }
    if (K > FINISH_DISTANCE - 0.86 && Math.abs(f.x + f.yaw * 0.58 + Math.sin(g.roll) * 0.43) > 0.952)
      return "Finish post";
    for (let Y of COURSE_HAZARDS) {
      if (Y.skipped)
        continue;
      let _ = Y.type === "rock" ? Math.sign(Y.x) : -1, T = f.x + f.yaw * 0.59 + Math.sin(g.roll) * 0.41;
      if (Math.abs(Y.s - K - 4.29) < 0.145 && Math.abs(T - _ * (_ > 0 ? 1.31 : 1.34)) < 0.47 && f.lift < 0.32)
        return "Trail sign";
      if (Math.abs(Y.s - K) > 2.17)
        continue;
      let O = Y.x;
      if (Y.type === "log") {
        for (let b of S) {
          let W = b.p.y - groundHeight(Y.s, b.x) - 0.163;
          if ((b.u - Y.s) ** 2 + W ** 2 < 0.54 ** 2)
            return "Fallen cedar";
        }
        if (Math.abs(Y.s - K) < 0.17 && g.origin.y < groundHeight(Y.s, f.x) + 0.454)
          return "Frame strike";
      } else {
        for (let b of S)
          if (((b.u - Y.s) / 0.995) ** 2 + ((b.x - O) / 0.766) ** 2 + ((b.p.y - groundHeight(Y.s, O) - 0.59) / 0.966) ** 2 < 1)
            return "Boulder strike";
        if (((K - Y.s) / 0.87) ** 2 + ((f.x - O) / 0.958) ** 2 + (f.lift / 0.997) ** 2 < 1)
          return "Rock strike";
      }
      Y.s + 0.995 < K && f.passed < Y.s && (f.passed = Y.s, y("pass"));
    }
  }
  function j(f) {
    let h = distanceAtTime(f.t), Z = COURSE_HAZARDS.find((y) => !y.skipped && y.s - h > -0.04 && y.s - h < Math.max(15, f.speed * 1.9));
    if (Z) {
      let y = Z.x, d = Z.type === "log", V = Z.s - h;
      return [(d ? "Fallen cedar" : "Boulder") + "   ·   " + Math.ceil(V) + " m", d ? f.lift > 0.07 ? "In the air" : V < 0.74 * f.speed ? "Hop  ↑" : "Get ready to hop" : y > 0 ? "← Keep left" : "Keep right →"];
    }
    return h > FINISH_DISTANCE - 16 ? ["Finish", Math.round(FINISH_DISTANCE - h) + " m"] : inRange(f.t, 43.32, 44.92) ? ["Broken span", "Stay straight"] : null;
  }
  return { initial: l, advance: x, gate: i, hint: j, place: COURSE_HAZARDS, prepare: k };
}
function inRange(n, i, e) {
  return n > i && n < e;
}
function applyChaseCamera(n, i, e, t) {
  let o = i.s, { t: m, x: s } = e, r = n.aspect < 1, u = 1 + 0.06 * Math.sin(0.55 * m) + 0.18 * smoothstep(22, 25, m) * (1 - smoothstep(31, 35, m)), a = (r ? 5.3 : 4.67) * u + t, c = (x, j) => (groundHeight(x - j, s) + 2 * groundHeight(x, s) + groundHeight(x + j, s)) * 0.25, k = trailPointXZ(o - a, s * 0.54 - 0.14 * e.yaw);
  k.y = c(o - a, 0.85) + 2.67 + 0.12 * Math.sin(m * 0.71) + 0.37 * e.lift + t * 0.36;
  let l = trailPointXZ(o + 2.35, s * 0.84 + e.yaw * 0.82);
  l.y = mix(c(o + 1.6, 0.69), c(o, 0.84), 0.66) + 1.13 + 0.3 * e.lift, n.position.copy(k), n.up.set(0, 1, 0), n.lookAt(l), n.rotateZ(-0.083 * i.roll), n.fov = (r ? 69 : Math.max(41, Math.min(56, 76 / n.aspect))) + e.rate * 6.8 - 6.8, n.updateProjectionMatrix(), n.updateMatrixWorld();
}

export { applyChaseCamera, buildShadowHelpers, setLoadProgress, createCourseSimulation, createRenderer, createGameController, COURSE_DURATION };
