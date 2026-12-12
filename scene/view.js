import * as T from "three";
import { PI, clamp, glass, glow, texture } from "./paint.js";

import { sites } from "./walk.js";
import { software } from "./software.js";

export function viewport(canvas, select, release) {
  const scene = new T.Scene();
  const useCanvas = new URLSearchParams(location.search).get("renderer") === "canvas";
  const context =
    !useCanvas &&
    window.WebGL2RenderingContext &&
    canvas.getContext("webgl2", { antialias: true, powerPreference: "high-performance", alpha: false });
  const renderer = context && new T.WebGLRenderer({ canvas, context, antialias: true, alpha: false });
  const cpu = !renderer && software(canvas);
  if (renderer) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
  }
  const camera = new T.PerspectiveCamera(34, 1, 0.12, 340);
  const sun = new T.DirectionalLight(0xffecd2, 2.57);
  const hemi = new T.HemisphereLight(0xfff8ec, 0xf1d9e3, 1.848);
  const rim = new T.DirectionalLight(0xffebbf, 0.711);
  rim.position.set(3, 4, -7);
  sun.castShadow = true;
  const size = innerWidth < 700 ? 1024 : 1536;
  sun.shadow.mapSize.set(size, size);
  sun.shadow.normalBias = 0.028;
  sun.shadow.bias = -0.00012;
  scene.add(hemi, sun, sun.target, rim);
  scene.background = new T.Color(0xfff2c4);
  scene.fog = new T.Fog(0xfff1ca, 21, 64);
  let dark = false,
    wet = false,
    dirty = true;
  function sky(night, rain) {
    dirty = true;
    dark = night;
    wet = rain;
    scene.background.set(dark ? 0x354969 : wet ? 0xb4ced3 : 0xfff1cc);
    scene.fog.color.copy(scene.background);
    hemi.color.set(dark ? 0x92a3ea : wet ? 0xe4f1ff : 0xfff8ee);
    hemi.groundColor.set(dark ? 0xc894ad : 0xf3d1be);
    hemi.intensity = dark ? 0.965 : wet ? 2.352 : 1.778;
    sun.intensity = dark ? 0.49 : wet ? 1.135 : 2.515;
    sun.color.set(dark ? 0xadc3ff : 0xffecd3);
    rim.intensity = dark ? 0.82 : 0.532;
    rim.color.set(dark ? 0xff9265 : 0xffe5b5);
    glass.color.set(dark ? 0xff9e2d : 0x74bac7);
    glass.emissiveIntensity = dark ? 1.41 : 0.07;
    glow.color.set(dark ? 0xffca59 : 0xffeca1);
  }
  const pointers = new Map(),
    ray = new T.Raycaster(),
    v = new T.Vector2();
  let down = null,
    preset = "home",
    lastShadow = null;
  let goal = {},
    cam = {},
    frames = 0,
    seconds = 0,
    adjusted = false;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function focus(key, instant = false) {
    dirty = true;
    preset = key;
    const a = camera.aspect;
    const fit = (span, width) => Math.max(span, width / a) / (2 * Math.tan((camera.fov * PI) / 360));
    const views = {
      home: [-0.55, 1.498, 1.628, fit(11.56, 11.102), 0.124, 0.613],
      market: [-0.894, 0.871, -11.905, fit(10.833, 14.604), -0.142, 0.918],
      ai: [sites.ai.x, 1.49, sites.ai.z - (a < 0.82 ? 1.96 : 3.54), fit(5.26, 5.192), 0.073, 0.482],
      rail: [0.318, 1.731, -33.955, fit(15.52, 17.844), 0.522, 0.852],
      all: [1, 0, -6.099, fit(74.2, 85.3), 0.028, 1.072],
    };
    const [x, y, z, r, yaw, pitch] = views[key];
    goal = { x, y, z, r, yaw, pitch };
    if (instant || reduced) cam = { ...goal };
  }
  function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.far = Math.max(340, 160 / camera.aspect + 100);
    camera.fov = camera.aspect < 0.82 ? 46 : 34;
    camera.updateProjectionMatrix();
    if (cpu) cpu.resize(innerWidth, innerHeight);
    else {
      renderer.setPixelRatio(
        Math.min(devicePixelRatio, innerWidth < 700 ? 1.65 : 1.58, Math.sqrt(2600000 / (innerWidth * innerHeight))),
      );
      renderer.setSize(innerWidth, innerHeight, false);
    }
    if (preset && preset !== "follow") focus(preset, true);
    frames = 0;
    seconds = 0;
    adjusted = false;
    lastShadow = null;
    dirty = true;
  }
  resize();
  addEventListener("resize", resize);
  function zoom(f) {
    if (preset !== "follow") preset = null;
    goal.r = clamp(goal.r * f, 5.8, Math.max(130, 112 / camera.aspect));
  }
  function rotate(amount) {
    if (preset !== "follow") preset = null;
    goal.yaw += amount;
  }
  function pan(dx, dz) {
    preset = null;
    release();
    const s = (goal.r * 2 * Math.tan((camera.fov * PI) / 360)) / innerHeight;
    const c = Math.cos(goal.yaw),
      v = Math.sin(goal.yaw),
      y = dz / Math.sin(goal.pitch);
    goal.x = clamp(goal.x - s * (c * dx + v * y), -36, 35);
    goal.z = clamp(goal.z - s * (-v * dx + c * y), -35, 23);
  }
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.onpointerdown = (e) => {
    const p = [e.clientX, e.clientY];
    pointers.set(e.pointerId, p);
    canvas.setPointerCapture(e.pointerId);
    down = pointers.size === 1 ? p : null;
  };
  canvas.onpointermove = (e) => {
    const a = pointers.get(e.pointerId);
    if (!a) return;
    const dx = e.clientX - a[0],
      dy = e.clientY - a[1];
    if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) down = null;
    if (down) return;
    if (pointers.size === 1) {
      if (e.buttons === 2 || e.shiftKey) {
        rotate(-dx * 0.007);
        goal.pitch = clamp(goal.pitch + dy * 0.005, 0.265, 1.406);
      } else pan(dx, dy);
    } else if (pointers.size === 2) {
      const b = [...pointers.values()].find((p) => p !== a);
      const u = Math.hypot(a[0] - b[0], a[1] - b[1]),
        d = Math.hypot(e.clientX - b[0], e.clientY - b[1]);
      if (u > 5 && d > 5) zoom(u / d);
    }
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
  };
  canvas.onpointerup = (e) => {
    pointers.delete(e.pointerId);
    if (!down) return;
    down = null;
    v.set((2 * e.clientX) / innerWidth - 1, 1 - (2 * e.clientY) / innerHeight);
    ray.setFromCamera(v, camera);
    const candidates = scene.children.filter((o) => o.visible && o.userData.tags);
    const tag = ray.intersectObjects(candidates, false).find((h) => h.object.userData.tags[h.instanceId]);
    select(tag?.object.userData.tags[tag.instanceId]);
  };
  canvas.onlostpointercapture = canvas.onpointercancel = (e) => {
    pointers.delete(e.pointerId);
    down = null;
  };
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      zoom(Math.exp(clamp(e.deltaY * 0.0014, -0.33, 0.33)));
    },
    { passive: false },
  );
  addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT") return;
    if (e.key.startsWith("Arrow")) {
      e.preventDefault();
      pan(
        e.key === "ArrowLeft" ? 50 : e.key === "ArrowRight" ? -50 : 0,
        e.key === "ArrowUp" ? 50 : e.key === "ArrowDown" ? -50 : 0,
      );
    }
    if (e.key === "+" || e.key === "=") zoom(0.8);
    if (e.key === "-") zoom(1.25);
  });
  const target = new T.Vector3();
  function follow(pos, atDesk) {
    if (preset !== "follow") {
      preset = "follow";
      goal.r = camera.aspect < 0.85 ? 13.6 : 12.7;
      goal.pitch = 0.853;
      goal.yaw = 0.046;
    }
    goal.x = pos.x;
    goal.y = pos.y + (atDesk ? 1.17 : 0.79);
    goal.z = pos.z - (atDesk ? 1.03 : 0);
  }
  function draw(dt, paused, time, refresh) {
    if (paused && !refresh && !dirty && Object.keys(goal).every((k) => Math.abs(cam[k] - goal[k]) < 0.0001)) return;
    dirty = false;
    if (renderer && !adjusted && !paused && dt > 0) {
      seconds += dt;
      if (++frames >= 18) {
        const fps = frames / seconds;
        if (fps < 25) {
          renderer.setPixelRatio(Math.min(renderer.getPixelRatio(), fps < 16 ? 0.8 : 1.1));
        }
        adjusted = true;
      }
    }
    const f = reduced ? 1 : 1 - Math.exp(-8 * dt);
    for (const k in goal) cam[k] += (goal[k] - cam[k]) * f;
    target.set(cam.x, cam.y, cam.z);
    const h = cam.r * Math.cos(cam.pitch);
    camera.position.set(
      cam.x + h * Math.sin(cam.yaw),
      cam.y + cam.r * Math.sin(cam.pitch),
      cam.z + h * Math.cos(cam.yaw),
    );
    camera.lookAt(target);
    scene.fog.near = cam.r + (cam.r > 35 ? 16 : 2.61);
    scene.fog.far = cam.r + (cam.r > 35 ? 64 : wet ? 24 : 38);
    const extent = cam.r > 44 ? 55 : cam.r > 25 ? 35 : 17;
    if (
      !lastShadow ||
      Math.abs(cam.yaw - lastShadow.yaw) > 0.46 ||
      lastShadow.extent !== extent ||
      Math.hypot(cam.x - lastShadow.x, cam.z - lastShadow.z) > extent * 0.19
    ) {
      sun.target.position.set(cam.x, 0, cam.z);
      sun.position.copy(sun.target.position).add(new T.Vector3(-34, 49, 21));
      Object.assign(sun.shadow.camera, {
        left: -extent,
        right: extent,
        bottom: -extent,
        top: extent,
        near: 1,
        far: 142,
      });
      sun.shadow.camera.updateProjectionMatrix();
      lastShadow = { x: cam.x, z: cam.z, yaw: cam.yaw, extent };
    }
    camera.updateMatrixWorld();
    for (const prepare of scene.userData.prepare || []) prepare(camera, cam.r);
    if (cpu) cpu.render(scene, camera, dark, wet, time);
    else renderer.render(scene, camera);
  }
  return { scene, software: !!cpu, draw, focus, zoom, rotate, sky, follow, reduced };
}

export function atmosphere(scene) {
  const count = 732,
    points = new Float32Array(count * 6);
  const geo = new T.BufferGeometry(),
    v = new T.BufferAttribute(points, 3);
  geo.setAttribute("position", v);
  const rain = new T.LineSegments(
    geo,
    new T.LineBasicMaterial({ color: 0xe7faff, transparent: true, opacity: 0.47, depthWrite: false }),
  );
  rain.frustumCulled = false;
  scene.add(rain);
  const light = texture(64, (c, size) => {
    const grad = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "#ffe891d7");
    grad.addColorStop(0.28, "#ffb43c6c");
    grad.addColorStop(1, "#ff792000");
    c.fillStyle = grad;
    c.fillRect(0, 0, size, size);
  });
  const fires = new T.Group();
  const mat = new T.SpriteMaterial({ map: light, transparent: true, blending: T.AdditiveBlending, depthWrite: false });
  const homes = scene.children.filter((o) => o.material === glow);
  const m = new T.Matrix4();
  for (const mesh of homes)
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m);
      const sprite = new T.Sprite(mat);
      sprite.position.setFromMatrixPosition(m);
      sprite.position.z += 0.091;
      sprite.scale.setScalar(2.333);
      fires.add(sprite);
    }
  scene.add(fires);
  return (t, wet, night) => {
    rain.visible = wet;
    fires.visible = night;
    if (!wet) return;
    for (let i = 0; i < count; i++) {
      const y = 13 - ((t * 7 + i * 1.83) % 13),
        x = ((i * 37.749) % 72) - 35 + 0.195 * y,
        z = ((i * 8.652) % 64) - 39;
      v.setXYZ(i * 2, x, y, z);
      v.setXYZ(i * 2 + 1, x - 0.068, y - 0.347, z);
    }
    v.needsUpdate = true;
  };
}
