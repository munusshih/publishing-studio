const types = {
  jpg: 'image/jpeg',
  png: 'image/png',
  mp4: 'video/mp4',
  svg: 'image/svg+xml',
};

export function allowedMedia(path) {
  return /^(assets\/[a-f0-9]{64}\.(jpg|png|svg|mp4)|exports\/[a-f0-9-]{36}\/(?:feed|story|square|wide|portrait|landscape|print|photo|\d{3,4}x\d{3,4})-(?:\d{2}|100)\.(jpg|mp4|png))$/.test(
    path,
  );
}

// Browser video decoders probe and seek by byte range. Keep the stream for
// the serverless adapter even when sending the whole file.
export function mediaResponse(blob, path, range) {
  const headers = {
    'Content-Type': types[path.slice(-3)],
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'Cache-Control': 'private, max-age=86400',
    'X-Content-Type-Options': 'nosniff',
    'Accept-Ranges': 'bytes',
  };
  const match = range?.match(/^bytes=(\d*)-(\d*)$/);
  const size = blob.size;
  let status = 200;
  if (match && (match[1] || match[2])) {
    const start = match[1]
      ? Number(match[1])
      : Math.max(0, size - Number(match[2]));
    const end =
      match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
    if (start > end)
      return new Response(null, {
        status: 416,
        headers: { 'Content-Range': 'bytes */' + size },
      });
    headers['Content-Range'] = `bytes ${start}-${end}/${size}`;
    blob = blob.slice(start, end + 1);
    status = 206;
  }
  headers['Content-Length'] = String(blob.size);
  return new Response(blob.stream(), { status, headers });
}
