// The browser always asks the user to select a source. Refuse windows and
// screens, and release the track before any conversion or editor upload.
export async function recordTab(seconds, signal, status) {
  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: { displaySurface: 'browser', frameRate: 30 },
    audio: false,
    selfBrowserSurface: 'exclude',
    monitorTypeSurfaces: 'exclude',
    surfaceSwitching: 'exclude',
    preferCurrentTab: false,
  });
  let recording;
  try {
    signal.throwIfAborted();
    const track = stream.getVideoTracks()[0];
    if (track?.getSettings().displaySurface !== 'browser')
      throw Error(
        'Select a browser tab. Windows and entire screens are excluded.',
      );
    const mimeType = ['video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find(
      (type) => MediaRecorder.isTypeSupported(type),
    );
    if (!mimeType) throw Error('Use Chrome for tab recording.');
    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 5600000,
    });
    const parts = [];
    await new Promise((resolve, reject) => {
      let timer;
      const stop = () => {
        if (recorder.state !== 'inactive') recorder.stop();
      };
      function complete(e) {
        clearTimeout(timer);
        signal.removeEventListener('abort', stop);
        track.removeEventListener('ended', stop);
        if (e.type === 'error')
          reject(Error('The tab recording stopped unexpectedly.'));
        else resolve();
      }
      recorder.onstop = complete;
      recorder.onerror = complete;
      recorder.ondataavailable = (e) => {
        if (e.data.size) parts.push(e.data);
      };
      recorder.start(250);
      signal.addEventListener('abort', stop, { once: true });
      track.addEventListener('ended', stop, { once: true });
      status('Recording tab');
      timer = setTimeout(stop, seconds * 1000);
    });
    signal.throwIfAborted();
    recording = new Blob(parts, { type: mimeType });
    if (!recording.size)
      throw Error('No video was captured. Choose the tab again.');
  } finally {
    for (const track of stream.getTracks()) track.stop();
  }
  status('Preparing preview');
  const { convertVideo } = await import('./motion.js');
  return convertVideo(recording);
}
