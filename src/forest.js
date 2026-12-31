import * as THREE from "three";
import { rockNormalUrl, barkNormalUrl, rockAlbedoUrl, woodAlbedoUrl, woodNormalUrl, barkAlbedoUrl } from "./assets.js";
import { trailBank, ENTRY_DISTANCE, FORWARD, BRIDGE_LIP_DISTANCE, trailPointXZ, waterfallZone, vec3, UP, treeDensity, projectToTrail, gaussian, distanceAtTime, smoothstep, trailForward, headingAt, eulerQuat, riderPose, RIGHT, trailElevation, lerp, trailRight } from "./track.js";
import { makeSurfaceGrid, farLeftBankOffset, addMesh, terrainHeight, loadTexture, ROCK_NOISE_GLSL, cliffElevation, makePrng, addGroup, TAU, rightBankOffset, makeStandardMaterial, closeFocusUniform, leftBankOffset } from "./geometry.js";

var lerpColor = (n, i, e) => new THREE.Color(n).lerp(new THREE.Color(i), e);
function buildNeedleCluster() {
  let n = [], i = [], e = [], t = [], o = 0;
  function m(u, a, c, k, l = 1) {
    return n.push(u.x, u.y, u.z), i.push(a.r * l, a.g * l, a.b * l), e.push(c, k), o++;
  }
  function s(u, a, c, k) {
    t.push(u, a, c, c, a, k);
  }
  function r() {
    let u = new THREE.BufferGeometry;
    return u.setAttribute("position", new THREE.Float32BufferAttribute(n, 3)), u.setAttribute("uv", new THREE.Float32BufferAttribute(e, 2)), u.setAttribute("color", new THREE.Float32BufferAttribute(i, 3)), u.setIndex(t), u.computeVertexNormals(), u;
  }
  return { get: r, pt: m, quad: s, face: (u, a, c) => t.push(u, a, c) };
}
function buildBranchGeometry(n, i) {
  let e = buildNeedleCluster(), t = makePrng(n), o = () => t() * 2 - 1, m = lerpColor(4613413, 6980661, t()), s = (a) => vec3(0.0345 * Math.sin(6.7 * a), a * (1.71 + o() * 0.012) - a * a * 1.792, a), r = (a) => 0.012 + 0.153 * Math.pow(Math.max(0, Math.sin(3.14 * Math.pow(a, 0.73))), 0.72), u;
  for (let a = 0;a <= i; a++) {
    let c = a / i, k = s(c), l = lerpColor(5264169, 10201933, c), x = e.pt(k.clone().addScaledVector(RIGHT, -0.005 * (1 - c)), l, 0, c);
    if (e.pt(k.clone().addScaledVector(RIGHT, 0.005 * (1 - c)), l, 1, c), a && e.quad(u, u + 1, x, x + 1), u = x, !(a < 2))
      for (let j of [-1, 1]) {
        let f = r(c) * (0.885 + t() * 0.291), h = vec3(f * j, (0.213 - c) * f * 0.421 + (1 - c * 2) * 0.043, 0.044 + 0.043 * c + f * o() * 0.175), Z = k.clone().add(h), y = m.clone().lerp(new THREE.Color(11254850), 0.134 + 0.197 * o()).multiplyScalar(0.737 + 0.386 * c), d = k.clone().lerp(Z, 0.477);
        d.y += 0.014 + 0.009 * o();
        let V = 0.54 / i, M;
        for (let p = 0;p < 4; p++) {
          let K = [0, 0.29, 0.69, 1][p], q = k.clone().lerp(Z, K), I = 4 * K * (1 - K);
          q.y += I * (d.y - 0.5 * (k.y + Z.y)), q.z += j * 0.0054 * Math.sin(K * 3.14);
          let R = 0.661 + 0.409 * K, g = V * [0.051, 1, 0.682, 0.019][p], S = e.pt(q.clone().addScaledVector(FORWARD, -g), y, 0, K, R * 0.866);
          if (e.pt(q.clone().addScaledVector(UP, 0.0053 * I), y, 0.5, K, R * 1.126), e.pt(q.clone().addScaledVector(FORWARD, g), y, 1, K, R * 0.797), p)
            for (let Y = 0;Y < 2; Y++)
              j > 0 ? e.quad(M + Y, M + Y + 1, S + Y, S + Y + 1) : e.quad(S + Y, S + Y + 1, M + Y, M + Y + 1);
          M = S;
        }
      }
  }
  return e.get();
}
function buildTrunkGeometry(n, i, e) {
  let t = buildNeedleCluster(), o = makePrng(n), m = () => o() * 2 - 1;
  for (let s = 0;s < i; s++) {
    let r = s / i, u = 2.39996 * s + 0.421 * m(), a = 0.31 + 0.667 * o(), c = e === 0 ? 0.073 : e === 2 ? 0.024 : 0.146, k = lerpColor(1455133, 7898926, o() * 0.71 + 0.198 * r);
    !e && o() < 0.128 && k.setHex(9007928);
    let l = vec3(Math.sin(u), 0, Math.cos(u)), x = vec3(l.z, 0, -l.x), j = l.clone().multiplyScalar(0.101 * r), f = a * (0.951 - 0.69 * r), h = a * (0.837 + 0.286 * r), Z = (0.137 + 0.784 * (1 - r)) * a, y = e === 2 ? 4 : 9;
    for (let d = 0;d <= y; d++) {
      let V = d / y, M = 0.002 + c * (0.5 + 0.5 * a) * Math.pow(Math.max(0, Math.sin(V * 3.14159)), 0.64), p = j.clone().addScaledVector(l, f * V);
      p.y = h * V - Z * V * V;
      let K = t.pt(p.clone().addScaledVector(x, -M), k, 0, V, 0.241 + 0.424 * V);
      t.pt(p.clone().addScaledVector(UP, M * 0.36), k, 0.49, V, 0.454 + 0.677 * V), t.pt(p.clone().addScaledVector(x, M).addScaledVector(UP, 0.02 * V * m()), k, 1, V, 0.351 + 0.632 * V), d && (t.quad(K - 3, K - 2, K, K + 1), t.quad(K - 2, K - 1, K + 1, K + 2));
    }
  }
  return t.get();
}
function makeBarkMaterial(n, i) {
  let e = makePrng(n), t = buildNeedleCluster();
  for (let o = 0;o < i; o++) {
    let m = o * 2.399 + 0.29 * e(), s = vec3(Math.cos(m), 0, Math.sin(m)), r = vec3(s.z, 0, -s.x), u = 0.23 + 0.69 * e(), a = s.clone().multiplyScalar(0.012 + 0.086 * e()), c = 0.26 + 0.5 * e(), k = 0.004 + e() * 0.011, l = lerpColor(2642219, e() < 0.18 ? 11836242 : 10332994, e()), x;
    for (let j of [0, 0.38, 0.72, 1]) {
      let f = a.clone().addScaledVector(s, c * u * (0.14 * j + 0.78 * j * j));
      f.y += c * j * (1.12 - 0.88 * u * j * j);
      let h = k * (1 - j * j * 0.992), Z = 0.177 + 1.041 * j, y = t.pt(f.clone().addScaledVector(r, -h), l, 0, j, Z * 0.688);
      t.pt(f.clone().addScaledVector(r, h).addScaledVector(UP, 0.72 * h), l, 1, j, Z), j > 0 && t.quad(x, x + 1, y, y + 1), x = y;
    }
  }
  return t.get();
}
function makeFoliageMaterial(n, i) {
  let e = buildNeedleCluster(), t = makePrng(n), o = () => t() * 2 - 1;
  for (let m = 0;m < i; m++) {
    let s = m * 2.3999, r = Math.sqrt(t()), u = 0.67 * o(), a = lerpColor(1325348, 6584103, t() * 0.783 + 0.163), c = vec3(r * Math.cos(s), u * (1 - 0.38 * r), r * Math.sin(s));
    for (let k = 0;k < 4; k++) {
      let l = k * 2.239 + s, x = vec3(-Math.sin(l), 0, Math.cos(l)), j = vec3(Math.cos(l), o() * 0.761, Math.sin(l)).normalize(), f = 0.027 + 0.063 * t(), h = 0.127 + 0.165 * t(), Z = c.clone().addScaledVector(j, h * 0.55), y = c.clone().addScaledVector(j, h), d = a.clone().multiplyScalar(0.581 + 0.312 * t() + u * 0.537 + r * 0.156), V = e.pt(c, d, 0.5, 0, 0.413);
      e.pt(Z.clone().addScaledVector(x, -f), d, 0, 0.51, 0.767), e.pt(Z.clone().addScaledVector(x, f).addScaledVector(UP, 0.047), d, 1, 0.51, 1.074), e.pt(y, d, 0.5, 1, 1.247), e.face(V, V + 1, V + 2), e.face(V + 1, V + 3, V + 2);
    }
  }
  return e.get();
}
function makeLeafShaderMaterial(n) {
  let i = makeStandardMaterial(16777215, 0.526, 0, { side: THREE.DoubleSide, vertexColors: true });
  return i.onBeforeCompile = (e) => {
    e.uniforms.clock = n, e.uniforms.closeFocus = closeFocusUniform, e.vertexShader = `uniform float clock,closeFocus; varying vec2 stepUV; varying vec3 leafPos;
` + e.vertexShader.replace("#include <begin_vertex>", `
 #include <begin_vertex>
 stepUV=uv;
 leafPos=(instanceMatrix*vec4(position,1.)).xyz;
 float flex=mix(uv.y,smoothstep(.011,.78,length(position)),closeFocus);
 float push=sin(1.47*clock+dot(leafPos,vec3(.423,.211,.36)));
 transformed+=vec3(.012,.006,.003)*push*flex;
 transformed.y+=.0041*flex*sin(2.69*clock+leafPos.y*3.47+push)*closeFocus;
 `), e.fragmentShader = `uniform float closeFocus; varying vec2 stepUV; varying vec3 leafPos;
` + ROCK_NOISE_GLSL + e.fragmentShader.replace("#include <roughnessmap_fragment>", `
  float wetLeaf=f2(leafPos.xz*4.4+leafPos.y*1.526);
  float midrib=1.-smoothstep(.007,.046+fwidth(stepUV.x),abs(stepUV.x-.5));
  float fine=1.-smoothstep(.049,.264,length(fwidth(stepUV)));
  float veins=sin(97.837*(stepUV.y-abs(stepUV.x-.5)*.417));
  float strain=clamp(.24+wetLeaf*.84,.0,1.);
  float roughnessFactor=.731-.34*wetLeaf;
  diffuseColor.rgb*=mix(vec3(.381,.673,.697),vec3(1.074,1.06,.921),strain)*(1.+.104*veins*fine);
  diffuseColor.rgb*=.769+.431*f2(leafPos.xz*1.704+leafPos.y*.89);
  diffuseColor.rgb*=.79+.41*wetLeaf+.112*midrib;
  float etch=fine*closeFocus;
  diffuseColor.rgb*=mix(vec3(.74,.82,.775),vec3(1.04,1.06,.94),smoothstep(.03,.94,stepUV.y));
  float vein=1.-smoothstep(.007,.124,abs(fract(stepUV.y*12.7-abs(stepUV.x-.5)*7.422)-.48));
  float stain=f2(leafPos.xz*9.921+leafPos.y*4.697);
  float aged=smoothstep(.673,.826,stain)*smoothstep(.266,.489,abs(stepUV.x-.5));
  diffuseColor.rgb*=mix(vec3(1.),vec3(.786,.88,.915)+vec3(.112,.13,.087)*vein*fine,closeFocus);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.109,.065,.016),aged*.69*closeFocus);
  roughnessFactor=clamp(roughnessFactor+.038*stain-.126*etch*midrib,.319,.887);
 `).replace("#include <opaque_fragment>", `
  vec3 incoming=mat3(viewMatrix)*normalize(vec3(.782,.626,-.435));
  float thin=pow(max(0.,dot(-normal,incoming)),1.44);
  float sunward=clamp(dot(normalize(-vViewPosition),incoming),0.,1.);
  float amount=thin*(.147+.581*sunward)*(.883-.481*midrib);
  outgoingLight+=diffuseColor.rgb*vec3(1.32,1.151,.668)*amount;
  #include <opaque_fragment>
 `);
  }, i;
}
function placeTreeInstances(n) {
  let i = makePrng(n), e = 0.12 * (i() - 0.5), t = 0.106 * (i() - 0.5), o = makeSurfaceGrid(9, 9, (r, u, a, c) => {
    let k = (1 - 0.791 * u + 0.506 * m(u)) * (0.885 + 0.183 * i());
    return vec3(k * Math.cos(r * TAU) + 0.131 * Math.sin(u * 4.17) + 4 * e * u * u, u, k * Math.sin(r * TAU) + 0.146 * Math.cos(u * 4.87) + 4 * t * u * u);
  }, true);
  function m(r) {
    return Math.exp(-r * 14.23);
  }
  let s = o.attributes.position;
  for (let r = 0;r <= 9; r++) {
    let u = vec3().fromBufferAttribute(s, r * 10);
    s.setXYZ(r * 10 + 9, ...u);
  }
  return o.computeVertexNormals(), o;
}
async function buildConifers(n) {
  let [i, e] = await Promise.all([loadTexture(barkAlbedoUrl), loadTexture(barkNormalUrl, false)]);
  i.repeat.set(1.07, 3.54), e.repeat.copy(i.repeat);
  let t = makeStandardMaterial(8943976, 0.841, 0, { map: i, normalMap: e, normalScale: new THREE.Vector2(0.785, 0.785) }), o = { value: 0 }, m = makeLeafShaderMaterial(o), s = [buildBranchGeometry(78, 22), buildBranchGeometry(91, 13), buildTrunkGeometry(771, 14, 0), buildTrunkGeometry(1418, 12, 1), buildTrunkGeometry(841, 17, 2), makeFoliageMaterial(728, 101), makeFoliageMaterial(7208, 76), placeTreeInstances(3832), placeTreeInstances(1), makeBarkMaterial(492, 18), makeBarkMaterial(213, 12), buildTrunkGeometry(912, 13, 0)];
  function r(j, f) {
    let h = j.clone(), Z = [], y = 0;
    for (let V = 0;V <= f; V++) {
      let M = y;
      y += 2, V && Z.push(d, d + 1, M, M, d + 1, M + 1);
      var d = M;
      if (!(V < 2))
        for (let p = 0;p < 2; p++) {
          let K = y, q = y + 3, I = y + 5, R = y + 10;
          p === 0 ? Z.push(K, q, I, q, R, I) : Z.push(K, I, q, q, I, R), y += 12;
        }
    }
    return h.setIndex(Z), h;
  }
  let u = [r(s[0], 22), r(s[1], 13)], a = makePrng(80341), c = () => a() * 2 - 1, k = (j, f) => j + (f - j) * a(), l = [], x = (j) => j > -21 && j < distanceAtTime(11.48) || j > distanceAtTime(32.83) && j < distanceAtTime(34.388);
  for (let j = -40;j < 620; j += 20) {
    let d = function(R, g, S, Y, _ = 16777215) {
      if (R === 5 || R === 6) {
        let O = projectToTrail(g, h), b = O.s > distanceAtTime(31.3) ? 6.08 : 3.47;
        Math.abs(O.x) < 2.78 + Y * 1.25 && O.y < b + Y && O.y > 0 && (g = g.clone(), g.y += b + Y - O.y);
      }
      let T = new THREE.Matrix4().compose(g, S, typeof Y == "number" ? vec3(Y, Y, Y) : Y);
      y[R].push([T, _.isColor ? _ : new THREE.Color(_)]);
    }, V = function(R, g, S) {
      let Y = g.clone().sub(R);
      d(a() < 0.5 ? 7 : 8, R, new THREE.Quaternion().setFromUnitVectors(UP, Y.clone().normalize()), vec3(S, Y.length(), S), lerpColor(10266003, 14010543, a()));
    }, M = function(R, g, S = 8) {
      let Y = a() * TAU;
      for (let _ = 0;_ < S; _++) {
        let T = lerpColor(8499843, 16776650, a()), O = g * k(0.738, 1.124), b = k(-0.282, 0.292);
        d(_ % 3 === 0 ? 1 : 0, R, eulerQuat(b, Y + TAU * _ / S + c() * 0.319, c() * 0.192), vec3(O, O * k(0.842, 1.23), O), T);
      }
    }, p = function(R, g) {
      let S = R.clone().add(vec3(c() * 0.123 * g, g, c() * 0.118 * g)), Y = g * 0.024 * k(0.79, 1.23);
      V(R, S, Y);
      for (let _ = 0;_ < 7; _++) {
        let T = R.clone().lerp(S, 0.764 + 0.232 * a()), O = TAU * a(), b = g * k(0.112, 0.234), W = T.clone().add(vec3(b * Math.cos(O), g * k(0.035, 0.197), b * Math.sin(O)));
        if (V(T, W, Y * k(0.211, 0.477)), d(_ % 2 ? 5 : 6, W, eulerQuat(c() * 0.369, a() * TAU, c() * 0.456), Math.min(2.313, g * k(0.101, 0.167))), _ % 2)
          continue;
        let z = W.clone().add(vec3(0.52 * b * Math.cos(O + 1.11), g * 0.049, 0.52 * b * Math.sin(O + 1.11)));
        V(T.clone().lerp(W, 0.628), z, Y * 0.186), d(6, z, eulerQuat(c() * 0.238, a() * TAU, c() * 0.433), Math.min(2.04, g * k(0.079, 0.163)));
      }
    }, K = function(R, g) {
      let S = trailPointXZ(R, g);
      S.y = trailElevation(R) - (g > 0 ? 5.9 : 2.41);
      let Y = trailPointXZ(R + c() * 0.671, g + c() * 0.656);
      Y.y = trailElevation(R) + k(4.62, 6.464) + (R > distanceAtTime(32) ? 2.63 : 0), V(S, Y, k(0.133, 0.271)), M(Y, k(1.73, 2.88), 13), d(3, Y, eulerQuat(-0.117, a() * TAU, 0.13), 1.237);
    }, f = j + 20, h = j + 10, Z = addGroup(n), y = s.map(() => []);
    for (let R = 0;R < 7; R++) {
      let g = j + a() * 20, S = treeDensity(g);
      if (!x(g) || a() > S)
        continue;
      let Y = k(3.243, 7.77) + (g < 46 ? 2.192 : 0), _ = trailPointXZ(g, Y);
      _.y = trailElevation(g) - k(2.7, 5.49), p(_, trailElevation(g) - _.y + k(7.7, 14.18)), R % 2 === 0 && K(g + 0.082, Y - 0.101);
    }
    for (let R = 0;R < 4; R++) {
      let g = j + a() * 20, S = treeDensity(g);
      if (a() < S && S > 0.42) {
        let Y = trailPointXZ(g, -3.067);
        Y.y = trailElevation(g) - 0.664, p(Y, k(7.7, 15.2));
      }
      S > 0.123 && a() < S && K(g, -3.04);
    }
    if (j < distanceAtTime(13.3) || f > distanceAtTime(32.5) && j < distanceAtTime(35.59))
      for (let R = 0;R < 92; R++) {
        let g = j + 20 * a();
        if (!x(g))
          continue;
        let S = k(4.09, 12.41) + (g < 46 ? 2.54 : 0), Y = trailPointXZ(g, S);
        if (Y.y = trailElevation(g) - 0.225 - 0.221 * (S - 1.4), R % 8 === 0) {
          let _ = Y.clone();
          _.y += k(1.14, 3.54), V(Y.clone().addScaledVector(UP, -0.454), _, 0.158), M(_, k(1.06, 2.24), 11);
        } else
          R % 3 ? d(5 + R % 2, Y, eulerQuat(c() * 0.446, c() * TAU, c() * 0.134), k(1.29, 2.432)) : d(3, Y, eulerQuat(0.184, c() * TAU, 0.08), k(1.57, 2.09));
      }
    for (let R = 0;R < 56; R++) {
      let g = j + a() * 20, S = waterfallZone(g), Y = treeDensity(g);
      if (S > 0.8 && a() > 0.276)
        continue;
      let _ = trailPointXZ(g, k(-3.23, -2.791));
      if (_.y = trailElevation(g) - 0.117 + k(0.021, 0.164), a() < 0.276 + 0.215 * Y ? M(_, k(0.448, 1.057), 7) : d(a() < 0.51 ? 2 : 3, _, eulerQuat(-0.098, c() * TAU, 0.042), k(0.488, 1.273)), a() < 0.68) {
        let T = trailPointXZ(g, farLeftBankOffset(g) + k(-0.23, 0.41));
        T.y = trailElevation(g) + k(1.439, 8.52), d(3, T, eulerQuat(0.246, c() * TAU, -0.321), k(0.439, 1.143));
      }
    }
    for (let R = 0;R < 66; R++) {
      let g = j + a() * 20;
      if (Math.abs(g - BRIDGE_LIP_DISTANCE - 2.25) < 2.845)
        continue;
      let S = g < 36.4 || g > distanceAtTime(18.71), Y = g < 32 ? 0.227 : S ? 0.394 : 0.82, _ = x(g) && g > 38, T = rightBankOffset(g) - k(0.032, 0.194), O = trailPointXZ(g, T);
      O.y = terrainHeight(g, T) - 0.045, !(a() > 0.446 + 0.37 * treeDensity(g)) && (_ && a() < 0.214 ? M(O, k(0.357, 1.01), 5) : d(a() < 0.56 ? 2 : 4, O, eulerQuat(-0.147, c() * TAU, -0.23), k(0.214, Y)));
    }
    let q = makePrng(j + 7184);
    for (let R = 0;R < 320; R++) {
      let g = j + q() * 20;
      if (Math.abs(g - BRIDGE_LIP_DISTANCE - 2.22) < 2.78)
        continue;
      let S = R < 185;
      if (S && !x(g))
        continue;
      let Y = S ? 1.6 + 3.99 * q() ** 1.56 : rightBankOffset(g) - 0.008 - 0.151 * q(), _ = trailPointXZ(g, Y);
      S ? _.y = cliffElevation(g, Y) - 1.046 * (1 - smoothstep(1.02, 1.97, Y)) - 0.058 : _.y = terrainHeight(g, Y) - 0.023;
      let T = 0.59 + 0.21 * Math.sin(g * 1.35 + Y) + 0.19 * Math.cos(2.1 * Y - 0.84 * g), O = S ? (0.55 + 1.24 * q()) * T : (0.083 + 0.49 * q()) * T * (1 - 0.79 * waterfallZone(g));
      O < 0.064 || _.y < trailElevation(g) - 3.4 || d(S && R % 7 === 0 ? 11 : R % 2 ? 9 : 10, _, eulerQuat(0.19 * q(), q() * TAU, 0.36 * q() - 0.18), vec3(O, O * (0.61 + 0.62 * q()), O), lerpColor(8229230, 16773047, q()));
    }
    let I = [];
    for (let R = 0;R < s.length; R++) {
      let g = y[R];
      if (!g.length)
        continue;
      let S = new THREE.InstancedMesh(s[R], R === 7 || R === 8 ? t : m, g.length);
      g.forEach(([Y, _], T) => {
        S.setMatrixAt(T, Y), S.setColorAt(T, _);
      }), Z.add(S), S.castShadow = S.receiveShadow = true, I.push([S, R]);
    }
    l.push({ chunk: Z, centre: h, meshes: I });
  }
  return (j) => {
    o.value = j.t;
    for (let { chunk: f, centre: h, meshes: Z } of l) {
      let y = Math.abs(j.s - h);
      f.visible = y < 160;
      for (let [d, V] of Z)
        d.visible = y < (V >= 9 ? 42 : V < 5 ? 76 : 159), d.castShadow = y < (V >= 9 ? 19 : 53), V < 2 && (d.geometry = y > 35 ? u[V] : s[V]);
    }
  };
}
var CANOPY_AZIMUTH = -0.2384, CANOPY_SCALE_X = 0.477, CANOPY_SCALE_Y = 0.596;
function canopyElevation(n) {
  return 0.522 * gaussian(n - 0.034, 0.021) + gaussian(n - 0.11, 0.037) + 0.496 * gaussian(n - 0.238, 0.063);
}
function canopySpread(n, i, e) {
  let t = i ? n.rear : n.front, o = n.t - (i ? CANOPY_SCALE_Y : CANOPY_SCALE_X), m = canopyElevation(o), s = 1.98 + 2.01 * m + 0.151 * Math.sin(n.t * 97 + e), r = t.contact.clone();
  r.y = CANOPY_AZIMUTH + 0.006, r.addScaledVector(trailRight(t.u), e * 0.019);
  let u = trailRight(t.u).multiplyScalar(e * s * 0.828);
  return u.y = (i ? 0.89 : 1) * (1.334 + 1.488 * m + 0.142 * Math.sin(n.t * 45 + e)), u.addScaledVector(trailForward(t.u), i ? -0.613 : 0.813), { pt: r, vel: u, burst: m };
}
function buildCanopyCluster(n, i, e, t) {
  let o = makeSurfaceGrid(74, 17, () => vec3(), i < 0), m = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { clock: t }, forceSinglePass: true, vertexShader: `
  varying vec3 v,n;varying vec2 st;varying float k;attribute float age;
  void main(){v=position;st=uv;k=age;n=normal;gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}
 `, fragmentShader: ROCK_NOISE_GLSL + `
 varying vec3 v,n;varying vec2 st;varying float k;uniform float clock;
 void main(){
    vec2 p=vec2(v.z*13.+v.x*1.984,st.y*6.28-clock*.7);
    float rip=f2(p*1.352)*.61+.28*f2(p*3.23)+.11*f2(p*10.4);
    float hole=smoothstep(.246,.658,rip-.243*pow(st.y,2.1)+.19);
    float edge=k*(1.-smoothstep(.774,1.,st.y))*hole;
    if(edge<.017)discard;
    vec3 N=normalize(n+vec3(rip-.5,.33*cos(p.y*11.),.41*sin(p.x*11.)));
    vec3 eye=normalize(cameraPosition-v);
    float f=pow(1.-abs(dot(N,eye)),4.);
    float l=clamp(dot(reflect(-eye,N),normalize(vec3(.782,.626,-.435))),.0,1.);
    float foam=smoothstep(.482,.857,rip+.286*st.y+.032*sin(37.8*st.y));
    vec3 col=mix(vec3(.064,.139,.129),vec3(.632,.741,.795),foam*.83+f*.42)+vec3(2.,2.,1.95)*pow(l,19.);
    vec3 mirror=reflect(-eye,N);
    float sleeve=pow(clamp(dot(mirror,normalize(vec3(-.14,.842,-.61))),0.,1.),6.);
    col+=vec3(.31,.123,.009)*sleeve;
    // Break up a formerly solid bright pool at the base of each ejected sheet.
    float scatter=.74+.26*smoothstep(.27,.634,st.y);
    gl_FragColor=vec4(col,edge*(.28+.382*foam+.214*f)*scatter);
 }` }), s = addMesh(n, o, m);
  s.frustumCulled = false, s.castShadow = s.receiveShadow = false, s.renderOrder = 3;
  let r = o.attributes.position, u = new THREE.BufferAttribute(new Float32Array(r.count), 1);
  return o.setAttribute("age", u), (a) => {
    let c = a.t, k = e ? CANOPY_SCALE_Y : CANOPY_SCALE_X;
    if (s.visible = c >= k && c < k + 0.811, !!s.visible) {
      for (let l = 0;l < 75; l++) {
        let x = 0.232 * l / 74, j = c - x, { pt: f, vel: h, burst: Z } = canopySpread(riderPose(j), e, i), y = (1 - Math.exp(-x * 2.35)) / 2.35, d = smoothstep(0, 0.014, j - k) * (1 - smoothstep(0.325, 0.419, j - k)) * (1 - smoothstep(0.071, 0.23, x));
        for (let V = 0;V < 18; V++) {
          let M = V / 17, p = y * (0.039 + 1.12 * Math.pow(M, 1.321)), K = 0.0037 * Math.sin(j * 149 + M * 12.1) * M + 0.0064 * Math.cos(j * 76.5 + M * 0.526) * M, q = y * (0.173 + 0.897 * Math.pow(M, 0.839)) + 0.063 * Math.sin(x * 17.94) * Math.sin(M * 2.7) + K, I = l + 75 * V, R = f.x + h.x * q, g = f.y + h.y * p * (1 - 0.148 * (1 - M)) - 0.5 * 9.81 * x * x * (0.213 + 0.789 * M), S = f.z + h.z * q;
          r.setXYZ(I, R, g + 0.58 * K, S), u.setX(I, d * smoothstep(0, 0.009, x));
        }
      }
      r.needsUpdate = u.needsUpdate = true, o.computeVertexNormals();
    }
  };
}
function buildCanopy(n) {
  let i = { value: 0 }, e = makePrng(67418), t = () => e() * 2 - 1, o = (k, l) => k + (l - k) * e(), m = [];
  for (let k of [-1, 1])
    for (let l of [0, 1])
      m.push(buildCanopyCluster(n, k, l, i));
  let s = [[], [], []];
  function r(k, l, x, j, f, h) {
    s[k].push({ pt: l, vel: x, start: j, r: f, flight: h });
  }
  for (let k = 0;k < 310; k++)
    for (let l = 0;l < 2; l++) {
      let x = k * 0.489 / 310, j = (l ? CANOPY_SCALE_Y : CANOPY_SCALE_X) + x, f = riderPose(j);
      for (let h of [-1, 1]) {
        let { pt: Z, vel: y, burst: d } = canopySpread(f, l, h), V = (5 + 16 * d) * (1 - smoothstep(0.329, 0.42, x));
        for (let M = 0;M < V; M++) {
          let p = Z.clone().addScaledVector(FORWARD, 0.078 * t()), K = y.clone().multiplyScalar(o(0.54, 1.365));
          K.x += h * o(0.03, 0.81), K.y *= o(0.429, 1.784), K.z += t() * 1.177;
          let q = e() ** 3, I = smoothstep(0, 0.018, x) * (1 - smoothstep(0.342, 0.416, x));
          r(0, p, K, j, (0.00081 + 0.00389 * q) * (0.091 + 0.909 * I), Math.min(0.697, K.y * 0.2019));
        }
      }
    }
  for (let k = 0;k < 4550; k++) {
    let l = e() * 50, x = riderPose(l), j = t() < 0 ? -1 : 1, f = e() < 0.779 ? x.rear : x.front;
    if (f.lift > 0.012)
      continue;
    let h = f === x.rear, Z = x.mode.drift, y = x.mode.brake, d = 0.282 + 0.376 * treeDensity(x.s) + 0.611 * waterfallZone(x.s), V = (h ? 1.57 : 0.8) * d + Z * 6.52 + f.deflection * 0.0151;
    h && Z > 0.108 && (V += 12 * Z);
    for (let M = 0;M < V; M++) {
      let p = e() < (h ? 0.437 + 0.51 * Z : 0.277), K = o(0.028, 0.171), q = f.contact.clone().addScaledVector(trailForward(f.u), -K);
      q.y += 0.018 + K * 0.217;
      let I = trailRight(f.u).multiplyScalar(j * o(0.267, 1.167) - Z * o(1.614, 3.376));
      I.addScaledVector(trailForward(f.u), o(-2.187, 0.536)), I.y = o(0.24, 1.48) + Z * e() * 1.772, r(p ? 1 : 2, q, I, l, (p ? 0.0037 : 0.0021) + (0.0051 + 0.0079 * Z) * e() ** 3, Math.min(0.566, 0.193 * I.y + 0.022));
    }
  }
  let u = makePrng(829195);
  for (let k = 0;k < 2; k++)
    for (let l = 0;l < 182; l++) {
      let x = u() ** 1.79 * 0.224, j = (k ? 44.851 : 44.826) + x, f = riderPose(j), h = k ? f.rear : f.front;
      if (h.lift > 0.046)
        continue;
      let Z = (1 - smoothstep(0.041, 0.239, x)) * (0.482 + 0.518 * u()), y = u() < 0.43 ? -1 : 1, d = u() < 0.615, V = h.contact.clone().addScaledVector(trailRight(h.u), 0.021 * y);
      V.addScaledVector(trailForward(h.u), -0.112 * u()), V.y += 0.022;
      let M = trailRight(h.u).multiplyScalar(y * (0.4 + u() * 1.876) * Z);
      M.addScaledVector(trailForward(h.u), -(0.6 + u() * 2.141) * Z), M.y = (0.39 + u() ** 2 * 1.723) * Z, r(d ? 1 : 2, V, M, j, (d ? 0.0049 : 0.0024) * (0.57 + 1.93 * u() ** 3) * Z, Math.min(0.482, 0.198 * M.y + 0.015));
    }
  let a = makePrng(12408791);
  for (let k = 0;k < 2; k++)
    for (let l = 0;l < 540; l++) {
      let x = 0.034 + 0.659 * a(), j = (k ? CANOPY_SCALE_Y : CANOPY_SCALE_X) + x, f = riderPose(j), h = k ? f.rear : f.front, Z = k ? 0.363 : 0.371, y = 0.473 + 0.497 * a(), d = a() < 0.5 ? 1 : -1, V = trailRight(h.u), M = trailForward(h.u), p = UP.clone().applyQuaternion(f.axis), K = h.p.clone().addScaledVector(p, -Z * Math.cos(y)).addScaledVector(M, -Z * Math.sin(y)).addScaledVector(V, 0.025 * d), q = M.clone().multiplyScalar(f.v * (1 - Math.cos(y)));
      q.addScaledVector(V, d * (0.4 + a() * 1.34)), q.addScaledVector(p, (0.254 + 0.446 * a()) * f.v * Math.sin(y));
      let I = (1 - smoothstep(0.391, 0.691, x)) * (0.49 + 0.52 * a());
      I > 0.141 && r(0, K, q, j, 0.0026 * I, Math.min(0.467, 0.17 * q.y));
    }
  let c = s.map((k, l) => {
    k.sort((y, d) => y.start - d.start);
    let x = new THREE.InstancedBufferGeometry().copy(new THREE.IcosahedronGeometry(1, 0));
    x.instanceCount = k.length;
    let j = [], f = [];
    for (let { pt: y, vel: d, start: V, r: M } of k)
      j.push(...y, V), f.push(...d, M);
    x.setAttribute("launch", new THREE.InstancedBufferAttribute(new Float32Array(j), 4)), x.setAttribute("initial", new THREE.InstancedBufferAttribute(new Float32Array(f), 4)), x.setAttribute("life", new THREE.InstancedBufferAttribute(new Float32Array(k.map((y) => y.flight)), 1));
    let h = new THREE.ShaderMaterial({ transparent: l !== 1, depthWrite: l === 1, uniforms: { clock: i }, vertexShader: `
    uniform float clock;attribute vec4 launch,initial;attribute float life;varying vec3 dir,nrm;varying float dose,roll;
    void main(){
     float d=clock-launch.w;
     if(d<0.||d>=life){gl_Position=vec4(3.,3.,3.,1.);return;}
     float s=(1.-exp(-2.412*d))/2.412;
     vec3 v=initial.xyz; vec3 c=launch.xyz+vec3(v.x*s,v.y*d-4.905*d*d,v.z*s);
     v.y-=9.81*d;
     float a=length(v);
     vec3 stretch=normalize(vec3(v.x*exp(-2.412*d),v.y,v.z*exp(-2.412*d)));
     float stretchFactor=1.+min(4.2,.624*a);
     vec3 q=position+stretch*dot(position,stretch)*(stretchFactor-1.);
     vec3 pt=c+q*initial.w;
     dir=cameraPosition-pt;nrm=normalize(position-stretch*dot(position,stretch)*(1.-1./stretchFactor));dose=1.-smoothstep(.697,1.,d/life);
     roll=fract(launch.y*318.94+initial.x*17.314);
     gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);
    }`, fragmentShader: `
    varying vec3 dir,nrm;varying float dose,roll;
    void main(){
      float v=dot(normalize(dir),normalize(nrm));
      float fr=pow(1.-clamp(abs(v),0.,1.),3.);
      vec3 refl=reflect(-normalize(dir),normalize(nrm));
      float a=.195+.362*roll+.33*fr+.121*clamp(refl.y,0.,1.);
      float catchlight=pow(clamp(dot(refl,normalize(vec3(.782,.626,-.435))),0.,1.),13.);
      vec3 col=mix(vec3(.172,.277,.317),vec3(.971,1.019,1.08),.5+.4*refl.y+fr*.23);
      col+=catchlight*vec3(1.33,1.216,1.094);
      ${l === 1 ? "gl_FragColor=vec4(mix(vec3(.013,.009,.006),vec3(.146,.086,.041),roll),1.);" : "gl_FragColor=vec4(col,a*dose);"}
    }` }), Z = addMesh(n, x, h);
    return Z.castShadow = Z.receiveShadow = false, Z.frustumCulled = false, Z.renderOrder = 4, Z;
  });
  return (k) => {
    i.value = k.t, c[0].visible = k.t < 2;
    for (let l of m)
      l(k);
  };
}
var MIST_ORIGIN_DIST = ENTRY_DISTANCE + 2.791, MIST_ORIGIN_XZ = trailPointXZ(MIST_ORIGIN_DIST), MIST_RIGHT = trailRight(MIST_ORIGIN_DIST), MIST_FORWARD = trailForward(MIST_ORIGIN_DIST), MIST_WIDTH = 3.9655, MIST_AZIMUTH = -0.2384, CLOUD_TEX_SIZE = 1024;
function buildGroundMist() {
  let n = new Float32Array(CLOUD_TEX_SIZE * 2 * 4), i = (t, o) => {
    let m = o.contact.clone().sub(MIST_ORIGIN_XZ);
    return [m.dot(MIST_FORWARD), m.dot(MIST_RIGHT), t, Math.max(0, MIST_AZIMUTH - o.contact.y), o.deflection];
  }, e = [[], []];
  for (let t = 40;t <= 960; t++) {
    let o = riderPose(t / 720);
    e[0].push(i(o.t, o.front)), e[1].push(i(o.t, o.rear));
  }
  for (let t = 0;t < 2; t++) {
    let o = 1, m = e[t];
    for (let s = 0;s < CLOUD_TEX_SIZE; s++) {
      let r = MIST_WIDTH * (2 * (s + 0.5) / CLOUD_TEX_SIZE - 1);
      for (;m[o][0] < r && o < m.length - 1; )
        o++;
      let u = m[o - 1], a = m[o];
      if (r < u[0] || r > a[0])
        throw Error("Centreline misses basin " + r);
      let c = (r - u[0]) / (a[0] - u[0]), k = (s + t * CLOUD_TEX_SIZE) * 4;
      for (let l = 0;l < 4; l++)
        n[k + l] = lerp(u[1 + l], a[1 + l], c);
    }
  }
  return n;
}
function buildCloudDeck() {
  let n = new THREE.DataTexture(buildGroundMist(), CLOUD_TEX_SIZE, 2, THREE.RGBAFormat, THREE.FloatType);
  return n.minFilter = n.magFilter = THREE.NearestFilter, n.generateMipmaps = false, n.needsUpdate = true, n;
}
var CLOUD_NOISE_GLSL = `
  uniform highp sampler2D sweep;
  // Sample by longitudinal position. Interpolate here to avoid requiring
  // floating-point filtering on the reflection camera's context.
  vec4 readPath(float v,float channel){
    float a=clamp(v/7.931+.5,.0,1.)*1024.-.5;
    vec2 uv=vec2((floor(a)+.5)/1024.,channel);
    return mix(texture2D(sweep,uv),texture2D(sweep,uv+vec2(.0009765625,0.)),fract(a));
  }
  // Return the two local normal perturbations, aeration and the cut
  // through the film of water immediately ahead of a loaded tyre.
  vec4 cutwater(vec2 pos,float channel,float begin,float noise0){
     vec4 path=readPath(pos.y,channel);
     float age=clock-path.y;
     float valid=smoothstep(begin-.004,begin+.016,path.y)*smoothstep(-.017,.006,age);
     float t=clamp(age,0.,.861);
     float x=pos.x-path.x;
     float obs=abs(x);
     float signX=x/max(.0025,abs(x));
     float c=sqrt(9.81*max(.007,path.z));
     float r=obs-.025-(.163*(1.-exp(-t*7.7))+c*t);
     float sigma=.033+.098*t;
     float crest=exp(-r*r/(sigma*sigma)-t*3.13);
     float tail=exp(-.79*obs*obs/(sigma*sigma+.0021)-t*5.79);
     float high=sin((r+noise0*.013)*77.-t*11.);
     float low=sin(r*38.9-t*3.1);
     float hitphase=(.043+age)*32.;
     float impact=1.+min(1.3,path.w*.021);
     float glass=smoothstep(-.031,.126,r)*(1.-smoothstep(.143,.292,r));
     float visible=valid*(1.-smoothstep(.661,.853,t));
     float crossSlope=signX*(crest*(.119*high+.143*low)+.021*tail*sin(hitphase));
     float runSlope=crest*(.074*low+.024*high)+.09*tail*sin(hitphase);
     float bubble=crest*(.78+.22*high)+tail*.56;
     float seat=exp(-obs*obs*628.-t*15.)*(.3+.699*impact);
     return visible*vec4(crossSlope+.012*high*glass,runSlope,bubble*impact,seat);
  }
  // Landing sends one short round wave across the prior still water.
  vec2 ringWave(vec2 pos,vec2 origin,float begin){
     vec2 q=pos-origin;
     float d=length(q);
     float elapsed=clock-begin;
     float h=smoothstep(.011,.074,elapsed)*(1.-smoothstep(.332,.843,elapsed));
     float r=d-.094-.84*elapsed;
     float k=exp(-r*r*44.);
     return (.058*sin(75.*r)+.037*sin(34.1*r+.744))*k*h*q/max(.001,d);
  }
`;
var DistantTreeMesh = class n extends THREE.Mesh {
  constructor(i, e = {}) {
    super(i), this.isReflector = true, this.type = "Reflector", this.camera = new THREE.PerspectiveCamera;
    let t = this, o = e.color !== undefined ? new THREE.Color(e.color) : new THREE.Color(8355711), m = e.textureWidth || 512, s = e.textureHeight || 512, r = e.clipBias || 0, u = e.shader || n.ReflectorShader, a = e.multisample !== undefined ? e.multisample : 4, c = new THREE.Plane, k = new THREE.Vector3, l = new THREE.Vector3, x = new THREE.Vector3, j = new THREE.Matrix4, f = new THREE.Vector3(0, 0, -1), h = new THREE.Vector4, Z = new THREE.Vector3, y = new THREE.Vector3, d = new THREE.Vector4, V = new THREE.Matrix4, M = this.camera, p = new THREE.WebGLRenderTarget(m, s, { samples: a, type: THREE.HalfFloatType }), K = new THREE.ShaderMaterial({ name: u.name !== undefined ? u.name : "unspecified", uniforms: THREE.UniformsUtils.clone(u.uniforms), fragmentShader: u.fragmentShader, vertexShader: u.vertexShader });
    K.uniforms.tDiffuse.value = p.texture, K.uniforms.color.value = o, K.uniforms.textureMatrix.value = V, this.material = K, this.onBeforeRender = function(q, I, R) {
      if (l.setFromMatrixPosition(t.matrixWorld), x.setFromMatrixPosition(R.matrixWorld), j.extractRotation(t.matrixWorld), k.set(0, 0, 1), k.applyMatrix4(j), Z.subVectors(l, x), Z.dot(k) > 0)
        return;
      Z.reflect(k).negate(), Z.add(l), j.extractRotation(R.matrixWorld), f.set(0, 0, -1), f.applyMatrix4(j), f.add(x), y.subVectors(l, f), y.reflect(k).negate(), y.add(l), M.position.copy(Z), M.up.set(0, 1, 0), M.up.applyMatrix4(j), M.up.reflect(k), M.lookAt(y), M.far = R.far, M.updateMatrixWorld(), M.projectionMatrix.copy(R.projectionMatrix), V.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1), V.multiply(M.projectionMatrix), V.multiply(M.matrixWorldInverse), V.multiply(t.matrixWorld), c.setFromNormalAndCoplanarPoint(k, l), c.applyMatrix4(M.matrixWorldInverse), h.set(c.normal.x, c.normal.y, c.normal.z, c.constant);
      let g = M.projectionMatrix;
      d.x = (Math.sign(h.x) + g.elements[8]) / g.elements[0], d.y = (Math.sign(h.y) + g.elements[9]) / g.elements[5], d.z = -1, d.w = (1 + g.elements[10]) / g.elements[14], h.multiplyScalar(2 / h.dot(d)), g.elements[2] = h.x, g.elements[6] = h.y, g.elements[10] = h.z + 1 - r, g.elements[14] = h.w, t.visible = false;
      let S = q.getRenderTarget(), Y = q.xr.enabled, _ = q.shadowMap.autoUpdate;
      q.xr.enabled = false, q.shadowMap.autoUpdate = false, q.setRenderTarget(p), q.state.buffers.depth.setMask(true), q.autoClear === false && q.clear(), q.render(I, M), q.xr.enabled = Y, q.shadowMap.autoUpdate = _, q.setRenderTarget(S);
      let T = R.viewport;
      T !== undefined && q.state.viewport(T), t.visible = true;
    }, this.getRenderTarget = function() {
      return p;
    }, this.dispose = function() {
      p.dispose(), t.material.dispose();
    };
  }
};
DistantTreeMesh.ReflectorShader = { name: "ReflectorShader", uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } }, vertexShader: `
		uniform mat4 textureMatrix;
		varying vec4 vUv;

		#include <common>
		#include <logdepthbuf_pars_vertex>

		void main() {

			vUv = textureMatrix * vec4( position, 1.0 );

			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

			#include <logdepthbuf_vertex>

		}`, fragmentShader: `
		uniform vec3 color;
		uniform sampler2D tDiffuse;
		varying vec4 vUv;

		#include <logdepthbuf_pars_fragment>

		float blendOverlay( float base, float blend ) {

			return( base < 0.5 ? ( 2.0 * base * blend ) : ( 1.0 - 2.0 * ( 1.0 - base ) * ( 1.0 - blend ) ) );

		}

		vec3 blendOverlay( vec3 base, vec3 blend ) {

			return vec3( blendOverlay( base.r, blend.r ), blendOverlay( base.g, blend.g ), blendOverlay( base.b, blend.b ) );

		}

		void main() {

			#include <logdepthbuf_fragment>

			vec4 base = texture2DProj( tDiffuse, vUv );
			gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );

			#include <tonemapping_fragment>
			#include <colorspace_fragment>

		}` };
var MOUNTAIN_AZIMUTH = -0.2384, mountainBaseHeight = (n) => trailElevation(n) - 0.101 - 0.141 * trailBank(n), MOUNTAIN_ATMO_GLSL = `
float fres(float mu){return .027+.973*pow(1.-clamp(mu,0.,1.),5.);}
float foamNoise(vec2 st,float t){
 vec2 a=st+vec2(f2(st+vec2(t,.1)),f2(st.yx*1.41-.8*t))*.412;
 return .536*f2(a*1.414)+.31*f2(a*3.59+vec2(-.61,.71)*t)+.154*f2(a*8.15);
}
`;
function buildDistantTrees(n) {
  let i = trailPointXZ(ENTRY_DISTANCE + 2.791, 0), e = buildCloudDeck(), t = new DistantTreeMesh(new THREE.PlaneGeometry(3.564, 7.931), { textureWidth: window.__fine ? 1280 : 768, textureHeight: window.__fine ? 720 : 432, multisample: 0, clipBias: 0.0016, shader: { name: "Cloud forest mirror", uniforms: { tDiffuse: { value: null }, textureMatrix: { value: null }, color: { value: null }, clock: { value: 0 }, axle: { value: new THREE.Vector4 }, sweep: { value: e } }, vertexShader: `
  varying vec4 projected;varying vec3 world;varying vec2 local;
  uniform mat4 textureMatrix;
  void main(){
    projected=textureMatrix*vec4(position,1.);
    world=(modelMatrix*vec4(position,1.)).xyz;
    local=position.xy;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`, fragmentShader: ROCK_NOISE_GLSL + MOUNTAIN_ATMO_GLSL + `
  varying vec4 projected;varying vec3 world;varying vec2 local;
  uniform sampler2D tDiffuse;
  uniform float clock;uniform vec4 axle;
  ` + CLOUD_NOISE_GLSL + `
  void main(){
     vec2 a=world.xz;
     float cell=f2(a*32.1)-.52;
     vec4 first=cutwater(local,.25,.477,cell);
     vec4 last=cutwater(local,.75,.596,cell);
     vec2 touch=ringWave(local,vec2(.12359,-1.4805),.477)
               +ringWave(local,vec2(.12439,-1.5058),.596);
     vec2 flow=first.xy+last.xy+touch;
     float amplitude=first.z+last.z;
     float wake=min(1.,.844*(first.w+last.w));
     float edge=pow(abs(local.x+.128*sin(local.y*1.626))*.906,2.4)+pow(abs(local.y)*.343,4.);
     edge+=.226*f2(a*5.)+.179*f2(a*11.87)+.095*f2(a*43.79);
     if(edge>1.31)discard;
     float spot=1.-smoothstep(.953,1.31,edge);
     float wave=foamNoise(a*10.56,clock*1.933);
     float tide=foamNoise(a*7.31+41.,clock*1.268);
     vec2 offset=vec2(wave-.5,tide-.5)*(.037+.091*amplitude)+flow*.47;
     float rim=max(exp(-.72*length((local-axle.xy)*vec2(13.7,5.44))),exp(-.72*length((local-axle.zw)*vec2(13.7,5.44))));
     rim*=smoothstep(.446,.492,clock);
     vec3 ray=normalize(cameraPosition-world),n=normalize(vec3(offset.x*2.7,1.,offset.y*2.7));
     float reflectance=fres(dot(ray,n));
     vec2 proj=projected.xy/projected.w+offset*.187;
     vec3 reflection=texture2D(tDiffuse,clamp(proj,.001,.999)).rgb;
     float froth=smoothstep(.152,.874,amplitude*(wave+.125)*(.49+f2(a*37.)))+.174*wake;
     vec3 tint=mix(vec3(.036,.054,.047),reflection,.41+.567*reflectance);
     tint*=1.-.39*rim;
     vec3 sun=normalize(vec3(.782,.626,-.435));
     float highlight=pow(max(0.,dot(n,normalize(sun+ray))),124.);
     vec3 l=tint+vec3(3.14,2.92,2.73)*highlight;
     vec3 sky=reflect(-ray,n);
     float graze=smoothstep(.043,.194,sky.y)*min(1.,amplitude);
     l+=vec3(.118,.152,.181)*graze;
     gl_FragColor=vec4(mix(l,vec3(.363,.456,.483),froth*.707),spot*clamp(.361+.912*reflectance+.49*froth+.147*rim,.0,.973));
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
  }` } });
  t.material.uniforms.sweep.value = e, t.position.copy(i), t.position.y = MOUNTAIN_AZIMUTH;
  let o = headingAt(ENTRY_DISTANCE + 2.791);
  return t.quaternion.copy(eulerQuat(-Math.PI * 0.5, -o, 0)), t.material.transparent = true, t.material.depthWrite = false, t.renderOrder = -2, n.add(t), (m) => {
    t.visible = m.t < 2.1;
    let s = t.material.uniforms;
    s.clock.value = m.t;
    let r = (c) => c.contact.clone().sub(i), u = r(m.front), a = r(m.rear);
    s.axle.value.set(u.dot(trailRight(ENTRY_DISTANCE + 2.791)), u.dot(trailForward(ENTRY_DISTANCE + 2.791)), a.dot(trailRight(ENTRY_DISTANCE + 2.791)), a.dot(trailForward(ENTRY_DISTANCE + 2.791)));
  };
}
async function buildForest(n) {
  let i = buildDistantTrees(n), [e, t] = await Promise.all([loadTexture(woodAlbedoUrl), loadTexture(woodNormalUrl, false)]), o = { value: 0 }, m = makeStandardMaterial(6062194, 0.913, 0, { map: e, normalMap: t, normalScale: new THREE.Vector2(0.633, 0.633) });
  m.onBeforeCompile = (u) => {
    u.uniforms.clock = o, u.fragmentShader = ROCK_NOISE_GLSL + `uniform float clock;
` + u.fragmentShader.replace("#include <map_fragment>", `
  #include <map_fragment>
  vec2 p=vMapUv*14.23;
  vec2 moving=p+vec2(.73*sin(clock*1.46+p.y*.86),-clock*2.17);
  float a=f2(moving*.63+f2(moving)*.62),b=f2(p*1.37-clock*1.647);
  float c=pow(1.-abs(a-b),18.)*(1.-smoothstep(.042,.49,length(fwidth(p))));
  diffuseColor.rgb*=1.+1.784*c;
 `);
  };
  let s = makeStandardMaterial(1460292, 0.21, 0.128, { transparent: true, opacity: 0.587, depthWrite: false, envMapIntensity: 2.49 });
  s.onBeforeCompile = (u) => {
    u.uniforms.clock = o, u.vertexShader = `varying vec2 bankUV;uniform float clock;
` + u.vertexShader.replace("#include <begin_vertex>", `
  #include <begin_vertex>
  bankUV=uv;
  float k=uv.y-clock*1.615;
  transformed.y+=.018*sin(k*4.31+sin(uv.x*9.221))+.0091*sin(k*12.33-uv.x*10.1+clock*.58)+.0074*cos(k*8.31+uv.x*4.57-clock*.087);
 `), u.fragmentShader = ROCK_NOISE_GLSL + MOUNTAIN_ATMO_GLSL + `varying vec2 bankUV;uniform float clock;
` + u.fragmentShader.replace("#include <color_fragment>", `
   #include <color_fragment>
   vec2 st=bankUV;st.y-=clock*1.615;
   vec2 sw=st*vec2(8.7,3.54);
   float n1=foamNoise(sw,clock*.71),n2=foamNoise(sw*1.417+93.1,clock*1.04);
   float stream=sin(st.y*14.17+bankUV.x*7.37+n1*9.);
   float border=smoothstep(.69,.972,abs(bankUV.x-.5)*2.);
   float froth=smoothstep(.57,.848,.614*n1+.27*n2+.274*border+.087*stream);
   diffuseColor.rgb=mix(vec3(.009,.051,.041),vec3(.586,.687,.649),froth);
   diffuseColor.a=clamp(.417+.527*froth,.0,.971);
 `).replace("#include <normal_fragment_maps>", `
   #include <normal_fragment_maps>
   vec3 ripple=mat3(viewMatrix)*vec3((n1-.51)*.704,0.,(n2-.475)*.774+.073*stream);
   normal=normalize(normal+ripple);
   diffuseColor.a=min(.993,diffuseColor.a+.672*fres(dot(normal,normalize(vViewPosition))));
 `);
  };
  let r = [];
  for (let u = -40;u < 620; u += 20) {
    let a = addGroup(n);
    for (let c = 0;c < 2; c++) {
      let k = makeSurfaceGrid(c ? 9 : 5, c ? 186 : 112, (j, f) => {
        let h = u + 20 * f, Z = lerp(-2.645, leftBankOffset(h) - 0.085, j), y = trailPointXZ(h, Z);
        return y.y = mountainBaseHeight(h) + (c ? 0 : -0.154 + 0.017 * Math.cos(h * 3.04) * Math.sin(j * 18) + 0.017 * Math.cos(h * 6 - 3.17 * j)), y;
      }), l = k.attributes.uv;
      for (let j = 0;j < l.count; j++) {
        let f = l.getX(j), h = u + l.getY(j) * 20;
        l.setXY(j, f, c ? h : h * 0.769);
      }
      let x = addMesh(a, k, c ? s : m);
      x.castShadow = false, c && (x.renderOrder = 1);
    }
    r.push([a, u + 10]);
  }
  return (u) => {
    i(u), o.value = u.t;
    for (let [a, c] of r)
      a.visible = Math.abs(u.s - c) < 187;
  };
}
function buildMountainRidge(n) {
  let i = makePrng(13278), e = 512, t = new Uint8Array(e * e);
  for (let c = 0;c < e * e; c++)
    t[c] = Math.floor(i() * 256);
  let o = new THREE.DataTexture(t, e, e, THREE.RedFormat);
  o.wrapS = o.wrapT = THREE.RepeatWrapping, o.magFilter = THREE.LinearFilter, o.minFilter = THREE.LinearMipmapLinearFilter, o.generateMipmaps = true, o.needsUpdate = true;
  let m = { value: 0 }, s = `
 varying vec3 v;
 uniform sampler2D weather;
 uniform float t;
 float sample2(vec2 u){
    vec2 f=fract(u); return textureLod(weather,(floor(u)+f*f*(3.-2.*f)+.5)/512.,0.).r;
 }
 vec2 stir(vec2 uv){return vec2(sample2(uv*.673),sample2(uv*.721+53.3))-.5;}
 float cloud(vec2 pos){
   vec2 b=(pos+vec2(-1.073,.219)*t)*vec2(.036,.024);
   b+=stir(b)*.739;
   float f=sample2(b*.39)*.3+sample2(b)*.36;
   b=mat2(.8,.6,-.6,.8)*b*2.08;
   f+=.177*sample2(b+t*.039)+.093*sample2(b*2.135+42.);
   return f;
 }
 float level(vec2 q){
   float f=cloud(q);
   return -86.261+31.7*(f-.418)+7.91*sin(q.x*.033+q.y*.017+1.79)+5.48*cos(q.y*.021);
 }
 `, r = new THREE.ShaderMaterial({ uniforms: { weather: { value: o }, t: m }, side: THREE.DoubleSide, vertexShader: s + `
   void main(){v=position;v.y=level(position.xz);gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}
 `, fragmentShader: s + `
   float rime(vec2 p,float blur){
      vec2 st=(p+vec2(-1.066,.202)*t+4.3*stir(p*.023))*.238;
      vec2 n=st+stir(st*.68)*.77;
      float foam=.67*sample2(n)+.387*sample2(n*2.218+34.61);
      return (foam-.52)*(1.-blur*.49)+(sample2(n*5.821)-.5)*.136*(1.-blur);
   }
   void main(){
     vec2 p=v.xz;
     vec3 ray=v-cameraPosition;
     float d=length(ray),blur=smoothstep(80.,387.,d);
     vec2 offset=vec2(1.33,0.);
     float h=level(p);
     float f=rime(p,blur);
     float east=level(p+offset.xy),west=level(p-offset.xy),north=level(p+offset.yx),south=level(p-offset.yx);
     vec3 N=normalize(vec3(west-east+f*.79,3.98,south-north-f*.584));
     vec3 light=normalize(vec3(.782,.626,-.435));
     float be=dot(light,N);
     float scatter=pow(max(0.,dot(normalize(ray),light)),5.);
     float direct=.142+.367*be+.62*smoothstep(-93.,-70.,h+f*7.121);
     vec3 shadow=vec3(.183,.298,.443),highlight=vec3(1.409,1.366,1.259);
     vec3 c=mix(shadow,highlight,smoothstep(.145,1.08,direct+f*.151));
     c+=scatter*vec3(.725,.638,.523);
     c*=1.+f*.16;
     // Broken shadow on the cloud deck beneath the trail and its flume.
     float shelter=length((p-vec2(34.,-501.))*vec2(.073,.051));
     float shade=(1.-smoothstep(.617,1.673,shelter+f*.551+.35*sample2(p*.077)));
     c*=mix(vec3(1.),vec3(.376,.507,.734),shade);
     c=mix(c,mix(vec3(.712,.825,.967),vec3(1.406,1.312,1.114),scatter),smoothstep(127.,547.,d));
     gl_FragColor=vec4(c,1.);
   }` }), u = makeSurfaceGrid(248, 376, (c, k) => vec3(-174 + c * 886, -83, 198 - 1279 * k)), a = addMesh(n, u, r);
  return a.frustumCulled = false, a.castShadow = a.receiveShadow = false, a.renderOrder = 21, (c) => m.value = c.t;
}
async function buildMountains(n) {
  let i = buildMountainRidge(n), [e, t] = await Promise.all([loadTexture(rockAlbedoUrl), loadTexture(rockNormalUrl, false)]), o = makePrng(2957), m = () => o() * 2 - 1, s = makeStandardMaterial(12300961, 0.751, 0, { map: e, normalMap: t, normalScale: new THREE.Vector2(0.831, 0.831), side: THREE.DoubleSide, fog: false, vertexColors: true });
  s.onBeforeCompile = (u) => {
    u.vertexShader = `varying vec3 peak;
` + u.vertexShader.replace("#include <project_vertex>", `peak=position;
  #include <project_vertex>`), u.fragmentShader = ROCK_NOISE_GLSL + `varying vec3 peak;
` + u.fragmentShader.replace("#include <opaque_fragment>", `
   vec3 path=peak-cameraPosition;
   float d=length(path);
   float sun=pow(max(0.,dot(normalize(path),normalize(vec3(.782,.626,-.435)))),5.);
   vec3 aerial=mix(vec3(.542,.689,.794),vec3(1.083,1.013,.884),sun);
   vec2 span=vec2(dot(peak.xz,vec2(.883,.412)),peak.y);
   float fillets=f2(span*vec2(.183,.034));
   float grit=f2(peak.xz*.468+peak.y*.0123);
   float slip=f2(span*vec2(1.02,.049)+fillets*.465);
   float basalt=smoothstep(.22,.71,.414*grit+.396*fillets+.281*slip);
   float vein=smoothstep(.234,.873,.475*grit+.163*f2(peak.xz*.091)+.496*slip+.001*peak.y);
   float noiseFog=f2(peak.xz*.043)*.721+.311*f2(peak.xz*.109);
   float seams=1.-smoothstep(-86.,-58.,peak.y+17.*(noiseFog-.5));
   float mist=1.-exp(-.00138*d-.00000491*d*d);
   span+=vec2(.48*grit,.44*fillets+.944*f2(peak.xy*.109));
   float soft=.4*f2(span*vec2(.082,.154))+.307*f2(span*vec2(.227,.398))+.25*f2(peak.xy*.755);
   vec3 face=normalize(cross(dFdx(peak),dFdy(peak)));
   float aspect=clamp(dot(face,normalize(vec3(.71,.63,-.31))),-.93,1.);
   float cut=smoothstep(.448,.562,.607*f2(span*vec2(.921,.731))+.393*soft);
   float rock=f2(span*vec2(.933,1.441)+.479*grit);
   float nearFace=1.-smoothstep(80.,290.,d);
   mist+=(1.-mist)*smoothstep(.493,.92,.745*soft+.343*fillets)*.066;
   outgoingLight=mix(outgoingLight*vec3(.923,1.,1.014),outgoingLight*vec3(.481,1.18,.531),vein);
   outgoingLight=outgoingLight/(1.+outgoingLight*1.897);
   outgoingLight*=.7+.797*basalt+.348*soft;
   vec3 marbling=mix(vec3(.043,.047,.049),vec3(.143,.148,.113),rock);
   float sheen=.281+max(0.,aspect+.4);
   vec3 pools=mix(marbling,vec3(.049,.114,.048),vein*soft);
   outgoingLight+=pools*(.543+.426*cut+.31*soft)*sheen;
   outgoingLight*=.865+.271*grit+.107*soft;
   mist=mix(mist,mist*(.692+.347*soft),nearFace);
   outgoingLight=mix(outgoingLight,aerial,mist);
   outgoingLight=mix(outgoingLight,vec3(.647,.751,.818),.863*seams);
   #include <opaque_fragment>
 `);
  };
  function r(u, a, c, k, l = 1, x = false, j = false) {
    let f = TAU * o(), h = m() * 0.563, Z = m() * 0.54, y = [], d = [], V = o(), M = o(), p = x ? 39 : 83, K = x ? 27 : 67, q = makeSurfaceGrid(p, K, (R, g, S, Y) => {
      let _ = TAU * R, T = f + _, O = 0.192 * Math.sin(3 * T + 2.67 * g) + 0.14 * Math.cos(4 * _ - 3.74 * g) + 0.089 * Math.sin(9 * T + 3 * g) + 0.044 * Math.cos(13 * T + g * 1.164) + 0.071 * Math.cos(_ * 8 + 0.45 * g), b = (1 - g) ** (0.263 + 0.282 * V), W = 0.075 * Math.sin(T * 17 + 2.6 * g) + 0.074 * Math.pow(Math.abs(Math.sin(T * 7 + 0.5 * g)), 0.45) + 0.026 * Math.cos(T * 27 - 0.7 * g), z = smoothstep(0.44, 0.82, g) * (0.077 + 0.106 * M) * Math.sin(T * 2 - g * 4.62), G = 0.103 * Math.sin(19 * g + Math.cos(4 * T + 3 * g)) + 0.084 * Math.sin(33 * g - 2 * T) + 0.053 * Math.cos(44 * g + T * 7.4), L = k * b * (0.999 + O + 0.766 * W + 0.058 * m() + 0.039 * Math.sin(47 * g + 0.813 * Math.cos(_ * 7)) + z + G), A = lerp(-115, c, g) + k * (0.143 * Math.sin(3.21 * g + T * 2) + 0.052 * Math.cos(8 * _ + 0.137 * g) + 0.051 * m() + 0.221 * smoothstep(0.693, 1, g) * Math.cos(_ - 2 * T)) * b, s0 = vec3(u + L * Math.cos(_) * l + h * g * k, A, a + L * Math.sin(_) + Z * g * k), P = new THREE.Color(11184028).lerp(new THREE.Color(8888682), smoothstep(0.54, 0.91, g) * (0.74 + 0.239 * m()));
      return P.multiplyScalar(0.943 + 0.747 * O + 0.23 * m() + 0.331 * g), y.push(...P), d.push(R * k * 0.401, g * (c + 115) * 0.093), s0;
    });
    for (let R = 0;R <= K; R++) {
      let g = R * (p + 1);
      q.attributes.position.setXYZ(g + p, ...vec3().fromBufferAttribute(q.attributes.position, g));
    }
    q.setAttribute("color", new THREE.Float32BufferAttribute(y, 3)), q.setAttribute("uv", new THREE.Float32BufferAttribute(d, 2)), q.computeVertexNormals();
    let I = addMesh(n, q, s);
    if (I.castShadow = I.receiveShadow = false, !x && !j)
      for (let R = 0;R < 5; R++) {
        let g = f + TAU * R / 5 + m() * 0.24, S = 0.67 + 0.154 * m();
        r(u + l * k * S * Math.cos(g), a + k * S * Math.sin(g), c - k * (0.152 + 0.993 * o()), k * (0.247 + 0.284 * o()), l, true, true);
      }
  }
  for (let [u, a, c, k, l] of [[53, -426, -31, 17, 0.641], [61, -441, -25, 19, 0.763], [58, -409, -48, 13, 0.637], [98, -487, -1, 37, 0.673], [147, -502, 17, 45, 0.84], [68, -357, -30, 18, 0.73], [44, -376, -39, 13, 0.51], [89, -337, -18, 27, 0.759], [119, -201, 2, 38, 0.698], [58, -138, -25, 15, 0.62], [67, -174, -37, 24, 0.769], [71, -257, -32, 23, 0.578], [81, -588, 11, 45, 0.758], [48, -609, -12, 28, 0.53], [61, -561, -41, 18, 0.47]])
    r(u, a, c, k, l);
  for (let u = 0;u < 42; u++) {
    let a = 217 + 148 * o(), c = 129 - 969 * o();
    u < 11 && (c = -696 + m() * 75, a = 32 + 543 * o()), r(a, c, 27 + m() * 81, 52 + o() * 84, 0.83, true);
  }
  return i;
}

export { buildConifers, makeLeafShaderMaterial, buildForest, buildMountains, buildBranchGeometry, buildCanopy };
