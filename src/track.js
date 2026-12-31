import * as THREE from "three";

var vec3 = (...n) => new THREE.Vector3(...n), UP = vec3(0, 1, 0), RIGHT = vec3(1, 0, 0), FORWARD = vec3(0, 0, 1), eulerQuat = (n = 0, i = 0, e = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(n, i, e, "YXZ")), clamp01 = (n) => Math.min(1, Math.max(0, n)), lerp = (n, i, e) => n + (i - n) * e;
function smoothstep(n, i, e) {
  return e = clamp01((e - n) / (i - n)), e * e * (3 - 2 * e);
}
function gaussian(n, i) {
  return Math.exp(-(n * n) / (i * i));
}
function solveTwoBoneIK(n, i, e, t, o) {
  let m = i.clone().sub(n), s = Math.max(0.0001, m.length());
  m.normalize();
  let r = Math.min(s, t, (s * s + t * t - o * o) / 2 / s), u = Math.sqrt(Math.max(0, t * t - r * r));
  return n.clone().addScaledVector(m, r).addScaledVector(e.clone().addScaledVector(m, -m.dot(e)).normalize(), u);
}
function basisQuat(n, i) {
  let e = n.clone().cross(i).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(e, i.clone().normalize(), e.clone().cross(i).normalize())).normalize();
}
var TWO_PI = Math.PI * 2, TIME_TABLE_RATE = 240, COURSE_TABLE_STEP = 0.05;
function speedAtTime(n) {
  return 10.27 + 0.727 * Math.sin(0.519 * n - 0.7) + 0.437 * Math.sin(1.47 * n + 0.9) + 1.2 * smoothstep(2, 5, n) - 2.146 * gaussian(n - 9.155, 1.56) - 1.81 * gaussian(n - 15.71, 1.117) - 2.58 * gaussian(n - 23.376, 1.83) - 2.631 * gaussian(n - 28.455, 2.88) + 1.11 * gaussian(n - 35.96, 2.24) - 3.308 * gaussian(n - 39.965, 1.62) + 1.366 * gaussian(n - 44.43, 2.69) - 1.13 * smoothstep(45.326, 48.26, n);
}
var distanceTable = new Float64Array(54 * TIME_TABLE_RATE + 1);
for (let n = 1;n < distanceTable.length; n++)
  distanceTable[n] = distanceTable[n - 1] + speedAtTime((n - 0.5) / TIME_TABLE_RATE) / TIME_TABLE_RATE;
function distanceAtTime(n) {
  if (n <= 0)
    return n * speedAtTime(0);
  let i = Math.floor(n * TIME_TABLE_RATE);
  return i >= distanceTable.length - 1 ? distanceTable.at(-1) + (n - 54) * speedAtTime(54) : lerp(distanceTable[i], distanceTable[i + 1], n * TIME_TABLE_RATE - i);
}
function timeAtDistance(n) {
  if (n < 0)
    return n / speedAtTime(0);
  let i = 0, e = distanceTable.length - 1;
  if (n >= distanceTable[e])
    return e / TIME_TABLE_RATE + (n - distanceTable[e]) / speedAtTime(54);
  for (;e - i > 1; ) {
    let t = i + e >> 1;
    distanceTable[t] <= n ? i = t : e = t;
  }
  return (i + (n - distanceTable[i]) / (distanceTable[e] - distanceTable[i])) / TIME_TABLE_RATE;
}
var courseDistanceAtTime = distanceAtTime, ENTRY_DISTANCE = courseDistanceAtTime(0.43), SLUICE_DISTANCE = courseDistanceAtTime(22.674), SPRAY_DISTANCE = courseDistanceAtTime(28.08), SLIDE_DISTANCE = courseDistanceAtTime(39.709), BRIDGE_LIP_DISTANCE = courseDistanceAtTime(44.22), COURSE_LANDMARKS = { entry: ENTRY_DISTANCE, sluice: SLUICE_DISTANCE, spray: SPRAY_DISTANCE, slide: SLIDE_DISTANCE, lip: BRIDGE_LIP_DISTANCE, finish: courseDistanceAtTime(50) };
function headingAt(n) {
  let i = (e, t, o, m) => smoothstep(e, t, n) * (1 - smoothstep(o, m, n));
  return 0.034 * Math.sin(n * 0.048 - 0.95) + 0.253 * Math.sin(n * 0.094 + 0.43) * i(2, 31, courseDistanceAtTime(17), courseDistanceAtTime(22.1)) + 0.512 * Math.sin(n * 0.057 - 0.773) * i(12, 46, courseDistanceAtTime(18.9), courseDistanceAtTime(22.2)) + 0.262 * Math.sin(0.041 * n - 0.04) + 0.315 * Math.sin((n - SPRAY_DISTANCE) * 0.066) * i(SPRAY_DISTANCE - 72, SPRAY_DISTANCE - 44, SPRAY_DISTANCE + 51, SPRAY_DISTANCE + 85) - 0.507 * gaussian(n - courseDistanceAtTime(39.81), 17.94) + 0.426 * smoothstep(courseDistanceAtTime(39.54), courseDistanceAtTime(41.47), n) - 0.71 * smoothstep(courseDistanceAtTime(46.88), courseDistanceAtTime(49.65), n);
}
var curvatureAt = (n) => (headingAt(n + 0.13) - headingAt(n - 0.13)) / 0.26;
function slopeAt(n) {
  let i = 1 - smoothstep(6, 16, Math.abs(n - ENTRY_DISTANCE - 3.1)), e = 1 - smoothstep(21, 46, Math.abs(n - SPRAY_DISTANCE));
  return (0.115 + 0.046 * Math.sin(n * 0.058 + 0.1) + 0.031 * Math.sin(n * 0.108 - 0.97) + 0.059 * gaussian(n - courseDistanceAtTime(35.9), 18.3) + 0.04 * gaussian(n - courseDistanceAtTime(19.2), 15)) * (1 - 0.778 * e) * (1 - 0.98 * i);
}
var COURSE_ORIGIN_INDEX = 1800, COURSE_TABLE_LENGTH = 16300, courseXTable = new Float64Array(COURSE_TABLE_LENGTH), courseZTable = new Float64Array(COURSE_TABLE_LENGTH), courseYTable = new Float64Array(COURSE_TABLE_LENGTH);
for (let n of [-1, 1])
  for (let i = COURSE_ORIGIN_INDEX + n;i >= 0 && i < COURSE_TABLE_LENGTH; i += n) {
    let e = (i - COURSE_ORIGIN_INDEX - n * 0.5) * COURSE_TABLE_STEP, t = headingAt(e);
    courseXTable[i] = courseXTable[i - n] + n * COURSE_TABLE_STEP * Math.sin(t), courseZTable[i] = courseZTable[i - n] - n * COURSE_TABLE_STEP * Math.cos(t), courseYTable[i] = courseYTable[i - n] - n * COURSE_TABLE_STEP * slopeAt(e);
  }
function sampleTable(n, i) {
  let e = i / COURSE_TABLE_STEP + COURSE_ORIGIN_INDEX, t = Math.min(COURSE_TABLE_LENGTH - 2, Math.max(0, Math.floor(e)));
  return lerp(n[t], n[t + 1], e - t);
}
function trailRight(n) {
  let i = headingAt(n);
  return vec3(Math.cos(i), 0, Math.sin(i));
}
function trailForward(n) {
  let i = headingAt(n);
  return vec3(Math.sin(i), 0, -Math.cos(i));
}
function trailPointXZ(n, i = 0) {
  let e = headingAt(n);
  return vec3(sampleTable(courseXTable, n) + i * Math.cos(e), 0, sampleTable(courseZTable, n) + i * Math.sin(e));
}
function trailElevation(n) {
  return sampleTable(courseYTable, n) - 0.167 * smoothstep(ENTRY_DISTANCE - 0.295, ENTRY_DISTANCE + 0.27, n) - 0.095 * smoothstep(ENTRY_DISTANCE - 3.899, ENTRY_DISTANCE - 0.679, n) - 0.156 * smoothstep(SLUICE_DISTANCE - 0.51, SLUICE_DISTANCE + 0.17, n) + 0.132 * smoothstep(SLUICE_DISTANCE + 0.85, SLUICE_DISTANCE + 1.66, n) - 0.122 * smoothstep(SLUICE_DISTANCE + 2.03, SLUICE_DISTANCE + 3.01, n) + 0.111 * smoothstep(SLUICE_DISTANCE + 3.43, SLUICE_DISTANCE + 4.94, n) - 0.063 * smoothstep(BRIDGE_LIP_DISTANCE - 17.5, BRIDGE_LIP_DISTANCE - 16.77, n) - 0.084 * smoothstep(BRIDGE_LIP_DISTANCE - 14.14, BRIDGE_LIP_DISTANCE - 13.48, n) - 0.079 * smoothstep(BRIDGE_LIP_DISTANCE - 10.74, BRIDGE_LIP_DISTANCE - 10.01, n) + 0.492 * smoothstep(BRIDGE_LIP_DISTANCE - 5.3, BRIDGE_LIP_DISTANCE + 0.46, n) - 1.383 * smoothstep(BRIDGE_LIP_DISTANCE + 0.62, BRIDGE_LIP_DISTANCE + 4.31, n);
}
function trailBank(n) {
  return -0.18 * Math.tanh(curvatureAt(n) * 21) * smoothstep(11, 28, n) * smoothstep(1, 7, Math.abs(n - BRIDGE_LIP_DISTANCE)) * smoothstep(1, 9, Math.abs(n - BRIDGE_LIP_DISTANCE - 5.8));
}
function groundHeight(n, i = 0) {
  let e = smoothstep(4.3, 7.8, Math.abs(n - ENTRY_DISTANCE - 2.8)) * smoothstep(1, 6, Math.abs(n - BRIDGE_LIP_DISTANCE)), t = 0.029 * Math.cos(1.021 * n + 0.7 * i) + 0.018 * Math.sin(n * 0.469 - i * 2.7) + 0.008 * Math.cos(3.21 * n + 0.127 * i), o = 0.0034 * Math.sin(9.54 * n - 0.14 * i) * Math.sin(2.21 * i + 0.242 * n) + 0.0032 * Math.cos(5.52 * n + 1.26 * i);
  return trailElevation(n) + trailBank(n) * i + e * (t + o) - 0.017 * i * i;
}
function trailPoint3D(n, i = 0, e = 0) {
  let t = trailPointXZ(n, i);
  return t.y = groundHeight(n, i) + e, t;
}
function projectToTrail(n, i) {
  for (let t = 0;t < 4; t++) {
    let o = n.clone().sub(trailPointXZ(i)), m = o.dot(trailRight(i));
    i += o.dot(trailForward(i)) / Math.max(0.35, 1 - m * curvatureAt(i));
  }
  let e = n.clone().sub(trailPointXZ(i)).dot(trailRight(i));
  return { x: e, s: i, y: n.y - groundHeight(i, e) };
}
function groundNormal(n, i) {
  let e = trailPoint3D(n + 0.053, i).sub(trailPoint3D(n - 0.053, i));
  return trailPoint3D(n, i + 0.03).sub(trailPoint3D(n, i - 0.03)).cross(e).normalize();
}
function treeDensity(n) {
  return (0.356 + 0.644 * (1 - smoothstep(courseDistanceAtTime(11.42), courseDistanceAtTime(14.18), n)) + 0.574 * smoothstep(courseDistanceAtTime(17.5), courseDistanceAtTime(21.54), n)) * (1 - smoothstep(courseDistanceAtTime(22.47), courseDistanceAtTime(25.57), n)) + 0.547 * smoothstep(courseDistanceAtTime(32.327), courseDistanceAtTime(33.83), n) * (1 - smoothstep(courseDistanceAtTime(35.473), courseDistanceAtTime(38.23), n));
}
function waterfallZone(n) {
  return smoothstep(SPRAY_DISTANCE - 37.7, SPRAY_DISTANCE - 20, n) * (1 - smoothstep(SPRAY_DISTANCE + 24.84, SPRAY_DISTANCE + 38.5, n));
}
function riderLineOffset(n) {
  let i = gaussian(n - SLIDE_DISTANCE, 4.2768);
  return -0.055 + 0.336 * Math.sin(0.058 * n + 0.823) * smoothstep(5, 36, n) + 0.137 * Math.sin(0.092 * n + 1) - 0.196 * i + 0.04 * Math.cos(0.18 * n);
}
function riderLinePoint(n) {
  return trailPoint3D(n, riderLineOffset(n));
}
function riderLineTangent(n, i = 0.7) {
  return riderLinePoint(n + i).sub(riderLinePoint(n - i)).normalize();
}
function riderLineYaw(n) {
  let i = riderLineTangent(n);
  return Math.atan2(i.x, -i.z);
}
function riderLineCurvature(n) {
  return (riderLineYaw(n + 0.345) - riderLineYaw(n - 0.345)) / 0.69;
}
function bankAngle(n, i) {
  let e = 0.74 * riderLineCurvature(n) + 0.168 * riderLineCurvature(n + 2.31) + 0.092 * riderLineCurvature(n - 2.31);
  return 0.941 * Math.atan(e * i * i / 9.81);
}
var BIKE_TWO_PI = 2 * Math.PI, FRONT_WHEEL_RADIUS = 0.371, REAR_WHEEL_RADIUS = 0.363, WHEELBASE = 1.258, FRONT_AXLE_OFFSET = 0.811, REAR_AXLE_OFFSET = WHEELBASE - FRONT_AXLE_OFFSET, slideBump = (n) => gaussian(n - 39.755, 0.34), SUSPENSION_RATE = TIME_TABLE_RATE, SUSPENSION_STEPS = 52 * SUSPENSION_RATE, windowPulse = (n, i, e, t, o) => smoothstep(i, e, n) * (1 - smoothstep(t, o, n));
function pedalAngle(n) {
  let i = (t, o) => {
    let m = clamp01((n - t) / (o - t)), s = 0.16, r = Math.min(m, 1 - m), u = r / s, a = (r < s ? s * u * u * u * (1 - 0.5 * u) : r - 0.5 * s) / (1 - s);
    return m < 0.5 ? a : 1 - a;
  };
  return (i(0.989, 4.312) * 5 + i(10.47, 12.37) * 3 + i(19.2, 21.32) * 3 + i(31.735, 34.65) * 4 + i(40.9, 42.57) * 2 + i(47.52, 49.94) * 3) * BIKE_TWO_PI - 0.075 + 0.053 * Math.sin(n * 4.38) + 0.176 * gaussian(n - 15.616, 0.926) + 0.184 * slideBump(n);
}
function wheelContact(n, i) {
  let e = i > 0, t = distanceAtTime(n), o = speedAtTime(n), m = bankAngle(t, o), s = e ? FRONT_AXLE_OFFSET : -REAR_AXLE_OFFSET, r = e ? FRONT_WHEEL_RADIUS : REAR_WHEEL_RADIUS, u = riderLineTangent(t, 1.56), a = t + s * Math.sqrt(1 - u.y * u.y) * (1 + riderLineOffset(t) * riderLineCurvature(t)), c = slideBump(n), k = riderLineOffset(a) + (e ? 0.011 : -0.224) * c, l = groundHeight(a, k), x = Math.atan(trailBank(a)), j = m + x, h = ((r - 0.031) * Math.cos(j) + 0.031) / Math.cos(x), Z = -1e4, y = 0, d = 0, V = [];
  for (let s0 = -6;s0 <= 6; s0++) {
    let P = s0 * 0.039, t0 = groundHeight(a + P, k) + Math.sqrt(h * h - P * P);
    V.push(t0), Z = Math.max(Z, t0);
  }
  let M = 0;
  for (let s0 = 0;s0 < V.length; s0++) {
    let P = Math.exp((V[s0] - Z) * 133);
    y += V[s0] * P, d += P, M += (s0 - 6) * 0.039 * P;
  }
  let p = y / d + 0.0037 - 0.008, K = M / d, q = trailPointXZ(a, k), I = timeAtDistance(BRIDGE_LIP_DISTANCE - s + 0.002), R = n - I, S = groundHeight(BRIDGE_LIP_DISTANCE, riderLineOffset(BRIDGE_LIP_DISTANCE)) + h - 0.009 - (e ? 0.576 : 1.168) * R - 4.905 * R * R, Y = 0.025 + 0.066 * smoothstep(0.36, 0.51, R);
  function _(s0, P = Y) {
    return 0.5 * (s0 + Math.sqrt(s0 * s0 + P * P));
  }
  let T = smoothstep(-0.039, 0.021, R) * (1 - smoothstep(0.796, 0.952, R)) * _(S - p), O = timeAtDistance(ENTRY_DISTANCE - s - 0.182), b = n - O, W = groundHeight(ENTRY_DISTANCE - 0.325, riderLineOffset(ENTRY_DISTANCE - 0.325)) + h - 0.008 - 0.16 * b - 4.905 * b * b, z = _(W - p, 0.013) * windowPulse(b, -0.06, 0.023, 0.264, 0.337), G = SLUICE_DISTANCE + 0.14, L = 0;
  if (Math.abs(a - G) < 6) {
    let s0 = windowPulse(a - G, -3.3, -1.23, 1.66, 4.35), P = groundHeight(G - 2.46, k), t0 = groundHeight(G + 2.06, k), k0 = lerp(P, t0, (a - G + 2.46) / 4.52) + h - 0.011, r0 = e ? 0.202 * gaussian(n - 22.635, 0.218) : 0.059 * gaussian(n - 22.796, 0.135);
    L = s0 * _(k0 + r0 - p, 0.047) + (1 - s0) * r0;
  }
  let A = T + z + L;
  return q.y = p + A, { t: n, u: a, x: k, y: q.y, p: q, base: p, d: K, dr: 0, w: 0, lift: A, spring: 0, velocity: 0, spin: 0, deflection: 0 };
}
function buildSuspensionTable(n) {
  let i = [], e, t = 0, o = 0, m = 0, s = 0, r = n > 0, u = r ? FRONT_WHEEL_RADIUS : REAR_WHEEL_RADIUS;
  for (let f = -SUSPENSION_RATE;f < SUSPENSION_STEPS; f++) {
    let h = f / SUSPENSION_RATE, Z = wheelContact(h, n);
    if (e) {
      let y = Z.p.distanceTo(e.p);
      t -= y / u * (1 - (r ? 0.045 : 0.615) * slideBump(h)), Z.velocity = (Z.y - e.y) * SUSPENSION_RATE;
    }
    Z.spin = t, i.push(Z), e = Z;
  }
  let a = r ? 44.18 : 44.28, c = r ? 44.83 : 44.86, k = r ? 0.0368576 : -0.0209972;
  function l(f) {
    return i[Math.round(SUSPENSION_RATE * (1 + f))].spin;
  }
  let x = (l(c + 0.07) - l(a - 0.02) + k) / (c - a + 0.09), j = Math.round((1 + a - 0.02) * SUSPENSION_RATE);
  for (let f = j;f < i.length; f++) {
    let h = i[f], Z = windowPulse(h.t, a - 0.02, a + 0.082, c - 0.036, c + 0.07), y = l(a - 0.02) + x * (f - j) / SUSPENSION_RATE;
    h.spin = lerp(h.spin + k * smoothstep(c - 0.044, c + 0.136, h.t), y, Z);
  }
  for (let f = 8;f < i.length - 8; f++) {
    let h = i[f], Z = h.t, y = (i[f + 6].y + i[f - 6].y - 2 * h.y) * SUSPENSION_RATE * SUSPENSION_RATE / 36, d = Math.max(0, Math.min(y, 109)), V = 0.044 * gaussian(Z - 39.5, 0.341) + 0.026 * gaussian(Z - 20.7, 0.78), M = 0.055 * gaussian(Z - 44.026, 0.117) + 0.031 * gaussian(Z - 22.295, 0.152), K = 710 * ((0.0452 + (r ? V : -0.3 * V) + M) * (1 - smoothstep(0.008, 0.111, h.lift))) + Math.min(92, y) * 0.522;
    m += (K - 710 * o - m * (m >= 0 ? 23 : 33)) / SUSPENSION_RATE, o += m / SUSPENSION_RATE, o < 0 && (o = 0, m = Math.max(0, m)), o > 0.152 && (o = 0.152, m = Math.min(0, m)), h.spring = o, h.deflection = d;
  }
  return i;
}
var frontSuspensionTable = buildSuspensionTable(1), rearSuspensionTable = buildSuspensionTable(-1);
function frameBasis(n, i) {
  let e = (i + 1) * SUSPENSION_RATE, t = Math.min(n.length - 2, Math.max(0, Math.floor(e))), o = e - t, m = n[t], s = n[t + 1], r = {};
  for (let u of ["u", "x", "d", "spin", "velocity", "lift", "spring", "deflection"])
    r[u] = lerp(m[u], s[u], o);
  return r.p = m.p.clone().lerp(s.p, o), r.contact = trailPointXZ(r.u + r.d, r.x), r.contact.y = groundHeight(r.u + r.d, r.x), r;
}
function bikePose(n, i) {
  let e = frameBasis(frontSuspensionTable, n), t = frameBasis(rearSuspensionTable, n), o = e, m = t, s = WHEELBASE - 0.415 * (e.spring - 0.045) + 0.107 * (t.spring - 0.045), r = FRONT_AXLE_OFFSET / WHEELBASE, u = smoothstep(0.009, 0.296, e.lift), a = smoothstep(0.009, 0.296, t.lift), c = 0;
  for (let k = 0;k < 6; k++) {
    let l = s - o.p.distanceTo(m.p);
    if (Math.abs(l) < 0.000003)
      break;
    c += l / i, o = frameBasis(frontSuspensionTable, n + c * r), m = frameBasis(rearSuspensionTable, n - c * (1 - r));
    for (let [x, j, f] of [[o, e, u], [m, t, a]])
      x.p.y = lerp(x.p.y, j.p.y, f), x.spring = j.spring, x.lift = j.lift, x.spin = lerp(x.spin, j.spin, f);
  }
  return [o, m];
}
function riderPose(n, i) {
  let e = distanceAtTime(n), t = speedAtTime(n), [o, m] = bikePose(n, t), s = bankAngle(e, t) + (i?.lean || 0);
  if (i)
    for (let [T, O] of [[o, FRONT_AXLE_OFFSET], [m, -REAR_AXLE_OFFSET]]) {
      let b = i.x + O * i.yaw - riderLineOffset(e), W = groundHeight(T.u, T.x + b) - groundHeight(T.u, T.x);
      T.x += b, T.p.addScaledVector(trailRight(T.u), b);
      let z = i.lift * (1 + 0.1 * O * i.nose);
      T.p.y += W + z, T.lift += z, T.contact = trailPointXZ(T.u + T.d, T.x), T.contact.y = groundHeight(T.u + T.d, T.x), T.spring += 0.031 * i.load;
    }
  let r = 0.5 * (o.lift + m.lift - Math.sqrt((o.lift - m.lift) ** 2 + 0.073 * 0.073)), u = slideBump(n), a = smoothstep(0.01, 0.242, r), c = (i?.turn || 0) + Math.atan(WHEELBASE * riderLineCurvature(e)) + 0.116 * u + 0.067 * a * Math.sin(5.5 * (n - 44.177)), k = o.p.clone().sub(m.p).normalize(), x = k.clone().cross(UP).normalize().clone().cross(k).normalize().applyAxisAngle(k, s), j = o.p.clone().addScaledVector(x, -o.spring), f = m.p.clone().addScaledVector(x, -m.spring), h = j.clone().sub(f).normalize(), Z = basisQuat(h, x), y = f.clone().lerp(j, REAR_AXLE_OFFSET / WHEELBASE).addScaledVector(x, 0.01), d = Z.clone().invert(), V = (T) => T.clone().sub(y).applyQuaternion(d);
  for (let T of [o, m])
    T.local = V(T.p);
  let M = gaussian(n - 44.025, 0.107), p = (i?.load || 0) * 0.64 + 0.39 * (o.spring + m.spring) / 0.19 + 0.511 * M + 0.185 * u + 0.18 * Math.abs(s), K = pedalAngle(n), q = Math.max((i?.brake || 0) * 0.93, 0.89 * gaussian(n - 39.5, 0.389) + 0.32 * gaussian(n - 20.78, 0.653) + 0.24 * gaussian(n - 9.001, 0.372)), I = 0.144 * gaussian(n - 22.599, 0.272), R = { air: a, compress: p, brake: q, handUp: I, pre: M, drift: u, roll: s, steer: c, angle: K }, g = vec3(0, 0.554, -0.524), S = eulerQuat(-0.109, -c, 0), Y = [-1, 1].map((T) => vec3(0.333 * T, 0.107, 0.035).applyQuaternion(S).add(g)), _ = [-1, 1].map((T) => vec3(0.145 * T, -0.17 * Math.sin(K) * T, -0.17 * Math.cos(K) * T));
  return { t: n, s: e, v: t, origin: y, axis: Z, front: o, rear: m, roll: s, mode: R, steer: c, bar: S, crown: g, palms: Y, steps: _ };
}

export { trailBank, ENTRY_DISTANCE, pedalAngle, FORWARD, SPRAY_DISTANCE, BRIDGE_LIP_DISTANCE, FRONT_WHEEL_RADIUS, trailPoint3D, trailPointXZ, groundNormal, waterfallZone, REAR_WHEEL_RADIUS, solveTwoBoneIK, groundHeight, vec3, UP, treeDensity, projectToTrail, gaussian, distanceAtTime, smoothstep, riderLineOffset, clamp01, trailForward, speedAtTime, headingAt, eulerQuat, riderPose, RIGHT, trailElevation, lerp, trailRight };
