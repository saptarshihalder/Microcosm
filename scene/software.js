import * as T from "three";
import { river } from "./walk.js";

function model(geometry) {
  const points = geometry.attributes.position;
  const normals = geometry.attributes.normal;
  const indices = geometry.index?.array || Array.from({ length: points.count }, (_, i) => i);
  return { points, normals, indices, vertices: new Float32Array(points.count * 4) };
}

export function software(canvas) {
  const ctx = canvas.getContext("2d", { alpha: false });
  const vp = new T.Matrix4(),
    mvp = new T.Matrix4(),
    world = new T.Matrix4(),
    normal = new T.Matrix3();
  const sphere = model(new T.SphereGeometry(1, 9, 6));
  const shapes = {
    box: model(new T.BoxGeometry()),
    ball: sphere,
    crown: sphere,
    smooth: sphere,
    pebble: model(new T.SphereGeometry(1, 6, 4)),
    cone: model(new T.CylinderGeometry(0.55, 1, 1, 8)),
    pot: model(new T.CylinderGeometry(1, 0.76, 1, 8)),
    pole: model(new T.CylinderGeometry(1, 1, 1, 8)),
    disc: model(new T.CircleGeometry(1, 12).rotateX(-Math.PI / 2)),
  };
  const color = new T.Color();
  let frame, depth, width, height, terrain, g, sky, night, wet;
  function resize(w, h) {
    const ratio = Math.min(devicePixelRatio, Math.sqrt(480000 / (w * h)));
    width = canvas.width = Math.round(w * ratio);
    height = canvas.height = Math.round(h * ratio);
    frame = ctx.createImageData(width, height);
    depth = new Float32Array(width * height);
  }
  function ground(scene, camera) {
    if (!terrain) {
      const image = scene.children.find((o) => o.material?.map?.image?.width === 2048).material.map.image;
      g = image.width;
      terrain = image.getContext("2d").getImageData(0, 0, g, g).data;
    }
    const mat = camera.matrixWorld.elements,
      k = 1 / camera.projectionMatrix.elements[5];
    const { x, y, z } = camera.position;
    const pixels = frame.data;
    const light = night ? 0.41 : wet ? 0.78 : 1;
    const near = scene.fog.near,
      range = scene.fog.far - near;
    const delta = (2 * k) / height;
    for (let py = 0, index = 0; py < height; py++) {
      const v = (1 - (2 * py) / height) * k;
      const dy = mat[5] * v - mat[9];
      const d = dy < 0 ? -y / dy : Infinity;
      const fog = Math.min(1, Math.max(0, (d - near) / range));
      let xx = x + d * (-mat[8] + v * mat[4] - (mat[0] * width * delta) / 2);
      let zz = z + d * (-mat[10] + v * mat[6] - (mat[2] * width * delta) / 2);
      for (let px = 0; px < width; px++, index++, xx += mat[0] * delta * d, zz += mat[2] * delta * d) {
        const j = index * 4;
        const water = Math.abs(zz - river) < 2.43;
        const n = 4 * (Math.floor((zz / 96 + 0.5) * g) * g + Math.floor((xx / 96 + 0.5) * g));
        const inside = Math.abs(xx) < 48 && Math.abs(zz) < 48;
        const weight = light * (1 - fog);
        pixels[j] = weight * (water ? 75 : inside ? terrain[n] : 157) + sky.r * fog;
        pixels[j + 1] = weight * (water ? 197 : inside ? terrain[n + 1] : 192) + sky.g * fog;
        pixels[j + 2] = weight * (water ? 204 : inside ? terrain[n + 2] : 118) * (night ? 1.45 : 1) + sky.b * fog;
        pixels[j + 3] = 255;
        depth[index] = water ? 1 / (d + 0.1) : 1 / d;
      }
    }
  }

  function triangles(mesh, index, shape, fog) {
    const { vertices: v, points, normals, indices } = shape;
    const a = mvp.elements,
      n = normal.getNormalMatrix(world).elements;
    const shadow = mesh.userData.shape === "disc";
    const luminous = mesh.material.isMeshBasicMaterial;
    if (mesh.instanceColor) mesh.getColorAt(index, color);
    else color.copy(mesh.material.color);
    color.convertLinearToSRGB();
    const light = (luminous ? 1 : night ? 0.45 : wet ? 0.87 : 1) * (1 - fog) * 255;
    const red = color.r * light,
      green = color.g * light,
      blue = color.b * light * (night && !luminous ? 1.46 : 1);
    const r = sky.r * fog,
      g = sky.g * fog,
      b = sky.b * fog;
    for (let i = 0; i < points.count; i++) {
      const j = i * 4,
        x = points.getX(i),
        y = points.getY(i),
        z = points.getZ(i);
      const w = 1 / (a[3] * x + a[7] * y + a[11] * z + a[15]);
      v[j] = width * 0.5 * (1 + (a[0] * x + a[4] * y + a[8] * z + a[12]) * w);
      v[j + 1] = height * 0.5 * (1 - (a[1] * x + a[5] * y + a[9] * z + a[13]) * w);
      v[j + 2] = w;
      if (luminous) {
        v[j + 3] = 1;
        continue;
      }
      const u = normals.getX(i),
        q = normals.getY(i),
        s = normals.getZ(i);
      const nx = n[0] * u + n[3] * q + n[6] * s,
        ny = n[1] * u + n[4] * q + n[7] * s,
        nz = n[2] * u + n[5] * q + n[8] * s;
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      v[j + 3] = 0.76 + (0.16 * ny + Math.max(0, -0.23 * nx + 0.29 * ny + 0.15 * nz)) / len;
    }
    const pixels = frame.data;
    for (let k = 0; k < indices.length; k += 3) {
      const p = indices[k] * 4,
        q = indices[k + 1] * 4,
        s = indices[k + 2] * 4;
      const x = v[p],
        y = v[p + 1],
        ax = v[q] - x,
        ay = v[q + 1] - y,
        bx = v[s] - x,
        by = v[s + 1] - y;
      const det = ax * by - ay * bx;
      if (det >= -0.065 || v[p + 2] <= 0 || v[q + 2] <= 0 || v[s + 2] <= 0) continue;
      const x0 = Math.max(0, Math.ceil(x + Math.min(0, ax, bx))),
        x1 = Math.min(width - 1, Math.floor(x + Math.max(0, ax, bx)));
      const y0 = Math.max(0, Math.ceil(y + Math.min(0, ay, by))),
        y1 = Math.min(height - 1, Math.floor(y + Math.max(0, ay, by)));
      const du = by / det,
        dv = -ay / det;
      for (let py = y0; py <= y1; py++) {
        let u = ((x0 - x) * by - (py - y) * bx) / det,
          w = ((py - y) * ax - (x0 - x) * ay) / det;
        for (let px = x0, ix = py * width + x0; px <= x1; px++, ix++, u += du, w += dv) {
          if (u < 0 || w < 0 || u + w > 1) continue;
          const t = 1 - u - w;
          const d = v[p + 2] * t + v[q + 2] * u + v[s + 2] * w;
          if (d <= depth[ix]) continue;
          depth[ix] = d;
          const off = ix * 4;
          if (shadow) {
            pixels[off] *= 0.86;
            pixels[off + 1] *= 0.83;
            pixels[off + 2] *= 0.78;
          } else {
            const shade = v[p + 3] * t + v[q + 3] * u + v[s + 3] * w;
            pixels[off] = red * shade + r;
            pixels[off + 1] = green * shade + g;
            pixels[off + 2] = blue * shade + b;
          }
        }
      }
    }
  }
  function render(scene, camera, dark, rain, time) {
    night = dark;
    wet = rain;
    sky = scene.background.clone().convertLinearToSRGB().multiplyScalar(255);
    ground(scene, camera);
    vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    for (const mesh of scene.children) {
      if (!mesh.visible || !mesh.isInstancedMesh) continue;
      const type = mesh.userData.shape;
      const shape = (shapes[type] ??= model(mesh.geometry));
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, world);
        mvp.multiplyMatrices(vp, world);
        const d = mvp.elements[15];
        if (d <= 0 || d > scene.fog.far) continue;
        const size = (height * world.getMaxScaleOnAxis()) / d;
        if (size < 0.97) continue;
        const fog = Math.max(0, (d - scene.fog.near) / (scene.fog.far - scene.fog.near));
        triangles(mesh, i, shape, fog);
      }
    }
    ctx.putImageData(frame, 0, 0);
    if (rain) {
      ctx.strokeStyle = "#e5f8ff80";
      ctx.beginPath();
      for (let i = 0; i < 150; i++) {
        const x = (i * 229) % width,
          y = (i * 71 + time * 360) % height;
        ctx.moveTo(x, y);
        ctx.lineTo(x - 2, y + 11);
      }
      ctx.stroke();
    }
  }
  return { resize, render };
}
