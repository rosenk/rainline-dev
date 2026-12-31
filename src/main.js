import * as THREE from "three";
import { riderLineOffset, riderPose, trailRight } from "./track.js";
import { applyFilmCamera } from "./camera.js";
import { updateCloseFocus, closeFocusUniform } from "./geometry.js";
import { buildTrail } from "./trail.js";
import { createPostPipeline } from "./post.js";
import { buildBikeAndRider } from "./bike.js";
import { buildSkyAndLighting } from "./sky.js";
import { buildConifers, buildForest, buildMountains, buildCanopy } from "./forest.js";
import { buildCreek, buildWaterfall, buildRocksAndFerns } from "./creek.js";
import { applyChaseCamera, buildShadowHelpers, setLoadProgress, createCourseSimulation, createRenderer, createGameController, COURSE_DURATION } from "./gameplay.js";

async function startRainline() {
  let n = new THREE.Scene, i = new THREE.PerspectiveCamera(39, innerWidth / innerHeight, 0.048, 2410), e = createRenderer();
  await setLoadProgress("Setting the suspension", 23);
  let t = buildSkyAndLighting(n, e), o = buildBikeAndRider(n), m = o.root;
  await setLoadProgress("Building the trail", 36);
  let s = await buildTrail(n);
  await setLoadProgress("Growing the forest", 50);
  let r = await buildConifers(n), u = await buildForest(n), a = new THREE.Group;
  n.add(a);
  let c = buildCanopy(a), k = await buildMountains(n);
  await setLoadProgress("Filling the creek", 66);
  let l = await buildCreek(n), x = await buildRocksAndFerns(n), j = await buildWaterfall(n), f = await createCourseSimulation(n);
  await setLoadProgress("Lighting the gorge", 84);
  let h = buildShadowHelpers(n, m), Z = createPostPipeline(e, n, i);
  function y(M, p, K) {
    let q = M.t, I = p === "replay", R = riderPose(q, I ? null : M);
    I ? (updateCloseFocus(q), applyFilmCamera(i, R), i.aspect < 1 && (i.fov = Math.max(i.fov, 72), i.updateProjectionMatrix())) : (closeFocusUniform.value = 1, applyChaseCamera(i, R, M, p === "crash" ? Math.min(1.55, K * 1.65) : 0)), f.gate.visible = !I, p !== "crash" && o.move(R), t(q, R, i), s(R), r(R), u(R), c(R), k(R), l(R), x(R), j(R), a.position.copy(trailRight(R.s)).multiplyScalar(I ? 0 : M.x - riderLineOffset(R.s)), a.visible = p !== "crash" && M.lift < 0.18, Z(q, 0, I);
  }
  let d = riderPose(0);
  o.root.visible = false, applyFilmCamera(i, d), t(0, d, i);
  let V = [];
  n.traverse((M) => {
    M.isReflector && (M.visible = false, V.push(M));
  }), await setLoadProgress("Casting shadows", 91), Z(0), o.root.visible = true;
  for (let M of V)
    M.visible = true;
  await setLoadProgress("Preparing the start", 97), createGameController({ draw: y, track: f, bits: h, r: e, cam: i, scene: n, duration: COURSE_DURATION, root: m });
}
startRainline().catch(window.failed);
