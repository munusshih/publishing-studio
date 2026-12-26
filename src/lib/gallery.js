import { fitShot, formats, galleryFrame, planeScale } from './size.js';
// A row of separate mounted photographs. Each photo turns slightly away
// from the viewer as it passes out of the center of the frame.
export function photoPlane(offset, scale = 1, landscape = false, options = {}) {
  const d = Math.min(Math.abs(offset), 1);
  const yaw =
    Math.sign(offset) *
    d *
    (options.angle == null ? 0.53 : (options.angle * Math.PI) / 180);
  const size = (options.size ?? 100) / 100,
    width = (landscape ? 522 : 696) * size,
    height = (landscape ? 1200 : 870) * size;
  const distance = 1 + ((options.depth ?? 23) / 100) * d * d;
  const center =
    (offset * (landscape ? 570 : 708) * (options.spread ?? 100)) / 100;
  // Project the left and right edges with their own camera distances.
  const edges = [-1, 1].map((sign) => {
    const x = (sign * width) / 2;
    const w = distance + (x * Math.sin(yaw)) / 1720;
    return {
      x: 540 + (center + (x * Math.cos(yaw)) / w) * scale,
      h: (height * scale) / w,
      w,
    };
  });
  return edges;
}

// WebGL clips in homogeneous space. Use the same projected triangles and
// per-corner depth on the canvas so an overlap selects the visible print.
export function projectedPhoto(shot, size = formats.feed) {
  const edges = shot.quad
    ? null
    : photoPlane(shot.offset, shot.scale, shot.landscape, shot.opt);
  const depth = shot.z ?? -Math.abs(shot.offset);
  const points = [];
  for (const u of [0, 1])
    for (const v of [0, 1]) {
      const edge = edges?.[u];
      const [x, y, w] =
        shot.quad?.[2 * u + v] ??
        (shot.vertical
          ? [540 + (2 * v - 1) * edge.h * 0.4, edge.x * 1.25, edge.w]
          : [edge.x, 675 + (2 * v - 1) * edge.h * 0.5, edge.w]);
      // Planes nearer the eye have smaller w. Remove the center distance
      // already accounted for by the card's position on the track.
      const center = edges ? (edges[0].w + edges[1].w) * 0.5 : 1;
      const z = depth + 1.65 * (1 / w - 1 / center);
      points.push([540 + (x - 540) * planeScale(shot, size), y, w, z]);
    }
  return points;
}

export function depthAt(shot, x, y, size) {
  return samplePhoto(shot, x, y, size)?.z ?? -Infinity;
}

// Invert the same perspective interpolation as the shader. This gives the
// location within the original texture even when a card is almost edge-on.
export function samplePhoto(shot, x, y, size) {
  const v = projectedPhoto(shot, size);
  for (let tri = 0; tri < 2; tri++) {
    const a = v[tri],
      b = v[tri + 1],
      c = v[tri + 2];
    const den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
    if (Math.abs(den) < 1e-5) continue;
    const i = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / den;
    const j = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / den;
    if (i < -1e-7 || j < -1e-7 || i + j > 1.0000001) continue;
    const k = 1 - i - j;
    const A = i / a[2],
      B = j / b[2],
      C = k / c[2],
      sum = A + B + C;
    const col = (tri ? B + C : C) / sum;
    const row = (tri ? A + C : B) / sum;
    return {
      z: i * a[3] + j * b[3] + k * c[3],
      u: shot.vertical ? row : col,
      v: shot.vertical ? col : row,
    };
  }
}

// One shared WebGL surface handles perspective interpolation. The slide
// itself stays a regular 2D canvas for stills, video and the editor.
let renderer;
function createRenderer() {
  const surface = document.createElement('canvas');
  surface.width = 1080;
  surface.height = 1350;
  const gl = surface.getContext('webgl', {
    alpha: true,
    depth: true,
    antialias: true,
  });
  if (!gl) return null;
  const program = gl.createProgram();
  function shader(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  shader(
    gl.VERTEX_SHADER,
    `attribute vec4 point;
    attribute vec2 uv;
    varying vec2 tex;
    void main() {
      gl_Position=vec4(point.xy*point.z, -point.w*0.15*point.z,point.z);
      tex=uv;
    }`,
  );
  shader(
    gl.FRAGMENT_SHADER,
    `precision highp float;
    varying vec2 tex;
    uniform sampler2D photo;
    void main(){vec4 pixel=texture2D(photo,tex); if(pixel.a<0.01) discard; gl_FragColor=pixel;}`,
  );
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(
    gl.SRC_ALPHA,
    gl.ONE_MINUS_SRC_ALPHA,
    gl.ONE,
    gl.ONE_MINUS_SRC_ALPHA,
  );
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  for (const [key, n, offset] of [
    ['point', 4, 0],
    ['uv', 2, 16],
  ]) {
    const loc = gl.getAttribLocation(program, key);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 24, offset);
  }
  const staging = document.createElement('canvas');
  staging.width = 1080;
  staging.height = 1350;
  const ctx = staging.getContext('2d');
  const cache = new Map();
  function draw(source, placement, paint, size) {
    const points = projectedPhoto(placement, size);
    if (points.every((p) => p[0] < 0) || points.every((p) => p[0] > 1080))
      return;
    // Sources are recreated on every material, fit or position change.
    let texture = cache.get(source);
    const needsUpload =
      !texture ||
      source.videoWidth ||
      texture.landscape !== !!placement.landscape ||
      texture.crop !== placement.crop;
    if (!texture) {
      if (cache.size >= 12) {
        const oldest = cache.keys().next().value;
        gl.deleteTexture(cache.get(oldest));
        cache.delete(oldest);
      }
      texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    cache.delete(source);
    cache.set(source, texture);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    if (needsUpload) {
      texture.landscape = !!placement.landscape;
      texture.crop = placement.crop;
      const { width, height } = size;
      if (staging.width !== width || staging.height !== height) {
        staging.width = width;
        staging.height = height;
      }
      ctx.clearRect(0, 0, width, height);
      // A reel swaps the two projected axes. Crop to the visible plane first.
      const frame = galleryFrame(placement, size);
      ctx.save();
      ctx.scale(width / frame[2], height / frame[3]);
      paint(ctx, { ...placement, frame });
      ctx.restore();
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        staging,
      );
    }
    const verts = [];
    for (const [j, [x, y, w, z]] of points.entries()) {
      const u = j >> 1,
        v = j % 2;
      verts.push(
        x / 540 - 1,
        1 - y / 675,
        w,
        z,
        ...(placement.vertical ? [v, u] : [u, v]),
      );
    }
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STREAM_DRAW);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  return { surface, gl, draw };
}
export function drawGallery(
  ctx,
  placements,
  sources,
  paint,
  size = formats.feed,
) {
  if (renderer === undefined) renderer = createRenderer();
  if (renderer && !renderer.gl.isContextLost()) {
    const { surface, gl } = renderer;
    if (surface.width !== size.width || surface.height !== size.height) {
      surface.width = size.width;
      surface.height = size.height;
      gl.viewport(0, 0, size.width, size.height);
    }
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    for (const item of placements)
      if (sources[item.i]) renderer.draw(sources[item.i], item, paint, size);
    ctx.drawImage(renderer.surface, 0, 0);
    return;
  }
  // Keep the carousel usable when a browser disables hardware acceleration.
  for (const item of placements) {
    const points = projectedPhoto(item, size);
    const xs = points.map((p) => p[0]),
      ys = points.map((p) => p[1]);
    paint(
      ctx,
      fitShot(
        {
          ...item,
          frame: [
            Math.min(...xs),
            Math.min(...ys),
            Math.max(...xs) - Math.min(...xs),
            Math.max(...ys) - Math.min(...ys),
          ],
        },
        null,
        size,
      ),
    );
  }
}
