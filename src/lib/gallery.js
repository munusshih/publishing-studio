import { fitShot, formats, galleryFrame } from './size.js';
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

// One shared WebGL surface handles perspective interpolation. The slide
// itself stays a regular 2D canvas for stills, video and the editor.
let renderer;
function createRenderer() {
  const surface = document.createElement('canvas');
  surface.width = 1080;
  surface.height = 1350;
  const gl = surface.getContext('webgl', { alpha: true, antialias: true });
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
    `attribute vec3 point;
    attribute vec2 uv;
    varying vec2 tex;
    void main() {
      gl_Position=vec4(point.x*point.z,point.y*point.z,0.,point.z);
      tex=uv;
    }`,
  );
  shader(
    gl.FRAGMENT_SHADER,
    `precision highp float;
    varying vec2 tex;
    uniform sampler2D photo;
    void main(){gl_FragColor=texture2D(photo,tex);}`,
  );
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  for (const [key, n, offset] of [
    ['point', 3, 0],
    ['uv', 2, 12],
  ]) {
    const loc = gl.getAttribLocation(program, key);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 20, offset);
  }
  const staging = document.createElement('canvas');
  staging.width = 1080;
  staging.height = 1350;
  const ctx = staging.getContext('2d');
  const cache = new Map();
  function draw(source, placement, paint, size) {
    const [left, right] = photoPlane(
      placement.offset ?? 0,
      placement.scale,
      placement.landscape,
      placement.opt,
    );
    if (!placement.quad && (right.x < 0 || left.x > 1080)) return;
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
      ctx.scale(1, height / frame[3]);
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
    for (const [u, { x, h, w }] of [left, right].entries()) {
      for (const v of [0, 1])
        if (placement.quad) {
          const [x, y, w] = placement.quad[2 * u + v];
          verts.push(x / 540 - 1, 1 - y / 675, w, u, v);
        } else if (placement.vertical)
          verts.push(((2 * v - 1) * h) / 1350, 1 - x / 540, w, v, u);
        else verts.push(x / 540 - 1, ((1 - 2 * v) * h) / 1350, w, u, v);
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
    renderer.gl.clear(renderer.gl.COLOR_BUFFER_BIT);
    for (const item of placements)
      if (sources[item.i]) renderer.draw(sources[item.i], item, paint, size);
    ctx.drawImage(renderer.surface, 0, 0);
    return;
  }
  // Keep the carousel usable when a browser disables hardware acceleration.
  const flat = (item) => paint(ctx, fitShot(item, null, size));
  for (const item of placements) {
    if (item.quad) {
      const xs = item.quad.map((p) => p[0]),
        ys = item.quad.map((p) => p[1]);
      flat({
        ...item,
        frame: [
          Math.min(...xs),
          Math.min(...ys),
          Math.max(...xs) - Math.min(...xs),
          Math.max(...ys) - Math.min(...ys),
        ],
      });
      continue;
    }
    const [a, b] = photoPlane(
      item.offset,
      item.scale,
      item.landscape,
      item.opt,
    );
    const h = (a.h + b.h) / 2;
    flat({
      ...item,
      frame: item.vertical
        ? [540 - h * 0.4, a.x * 1.25, h * 0.8, (b.x - a.x) * 1.25]
        : [a.x, 675 - h / 2, b.x - a.x, h],
    });
  }
}
