import {
  CanvasSource,
  Output,
  BufferTarget,
  Mp4OutputFormat,
  Input,
  ALL_FORMATS,
  BlobSource,
  CanvasSink,
} from 'mediabunny';

const fps = 24;
export async function encode(
  canvas,
  seconds,
  render,
  progress = () => {},
  fps = 24,
  staticBackdrop = false,
  bitrate = Math.min(5500000, Math.floor(18500000 / seconds)),
) {
  if (!globalThis.VideoEncoder)
    throw new Error(
      'MP4 needs WebCodecs. Open Studio in a recent desktop Chrome.',
    );
  const output = new Output({
    format: new Mp4OutputFormat({ fastStart: 'in-memory' }),
    target: new BufferTarget(),
  });
  const track = new CanvasSource(canvas, {
    codec: 'avc',
    bitrate,
    // Avoid re-quantizing the same photograph at every second boundary.
    keyFrameInterval: staticBackdrop ? seconds : 1,
    ...(staticBackdrop ? { hardwareAcceleration: 'prefer-software' } : {}),
  });
  output.addVideoTrack(track, { frameRate: fps });
  const total = Math.max(1, Math.round(seconds * fps));
  try {
    await output.start();
    for (let i = 0; i < total; i++) {
      await render(i / fps);
      await track.add(i / fps, 1 / fps);
      if (i % 6 === 0) progress(Math.round((i / total) * 100));
    }
    await output.finalize();
    return new Blob([output.target.buffer], { type: 'video/mp4' });
  } catch (error) {
    await output.cancel().catch(() => {});
    throw error;
  }
}
function surface(w, h) {
  const canvas = document.createElement('canvas'),
    scale = Math.min(1, 1440 / Math.max(w, h));
  canvas.width = 2 * Math.max(1, Math.round((w * scale) / 2));
  canvas.height = 2 * Math.max(1, Math.round((h * scale) / 2));
  return canvas;
}

export async function convertVideo(file) {
  const input = new Input({
    source: new BlobSource(file),
    formats: ALL_FORMATS,
  });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track || !(await track.canDecode()))
      throw new Error('Use a browser-decodable video, such as H.264 MP4.');
    const canvas = surface(
        await track.getDisplayWidth(),
        await track.getDisplayHeight(),
      ),
      ctx = canvas.getContext('2d');
    const start = await track.getFirstTimestamp();
    const duration = Math.min(12, (await track.computeDuration()) - start);
    if (!Number.isFinite(duration) || duration <= 0)
      throw new Error('This clip has no playable frames.');
    const sink = new CanvasSink(track, {
      width: canvas.width,
      height: canvas.height,
      fit: 'contain',
      poolSize: 2,
    });
    const frames = sink.canvasesAtTimestamps(
      Array.from(
        { length: Math.max(1, Math.round(duration * fps)) },
        (_, i) => start + i / fps,
      ),
    );
    const blob = await encode(canvas, duration, async () => {
      const { value } = await frames.next();
      if (value) ctx.drawImage(value.canvas, 0, 0);
    });
    await frames.return();
    return { blob, duration };
  } finally {
    input.dispose();
  }
}

export async function convertGif(file) {
  if (!globalThis.ImageDecoder)
    throw new Error('GIF decoding needs a recent desktop Chrome.');
  const decoder = new ImageDecoder({
    data: await file.arrayBuffer(),
    type: 'image/gif',
  });
  let frame;
  try {
    await decoder.tracks.ready;
    const count = decoder.tracks.selectedTrack.frameCount;
    let duration = 0,
      index = 0,
      until = 0;
    const ends = [];
    while (index < count && duration < 12) {
      const { image } = await decoder.decode({ frameIndex: index++ });
      duration += Math.max(0.02, (image.duration || 100000) / 1000000);
      ends.push(duration);
      image.close();
    }
    duration = Math.min(12, duration);
    frame = (await decoder.decode({ frameIndex: 0 })).image;
    const canvas = surface(frame.displayWidth, frame.displayHeight),
      ctx = canvas.getContext('2d');
    index = 0;
    until = ends[0];
    const blob = await encode(canvas, duration, async (t) => {
      while (t >= until && index + 1 < ends.length) {
        frame.close();
        frame = (await decoder.decode({ frameIndex: ++index })).image;
        until = ends[index];
      }
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(frame, 0, 0, canvas.width, canvas.height);
    });
    return { blob, duration };
  } finally {
    frame?.close();
    decoder.close();
  }
}
