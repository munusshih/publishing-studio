// Both pickers can contain hundreds of full-size files. Native image lazy
// loading still fetches distant rows and does not defer video metadata.
const listeners = new WeakMap();
let observer;

export function libraryPreview(node, source) {
  let visible = false,
    timer,
    version = 0,
    url;
  function release() {
    version++;
    clearTimeout(timer);
    if (node.hasAttribute('src')) {
      node.removeAttribute('src');
      if (node.tagName === 'VIDEO') node.load();
    }
    if (url) URL.revokeObjectURL(url);
    url = null;
  }
  function load() {
    const current = version;
    // Skip rows scrolled past on the way to another project.
    timer = setTimeout(async () => {
      const blob = await source.local?.().catch(() => null);
      if (version !== current) return;
      if (blob) url = URL.createObjectURL(blob);
      node.src = url || source.src;
    }, 75);
  }
  observer ??= new IntersectionObserver((entries) => {
    for (const entry of entries)
      listeners.get(entry.target)?.(entry.isIntersecting);
  });
  listeners.set(node, (next) => {
    if (next === visible) return;
    visible = next;
    if (visible) load();
    else release();
  });
  observer.observe(node);
  return {
    update(next) {
      if (source.src === next.src && !!source.local === !!next.local) return;
      release();
      source = next;
      if (visible) load();
    },
    destroy() {
      observer.unobserve(node);
      listeners.delete(node);
      release();
    },
  };
}

export function previewSource(library, asset, project) {
  const src = library.src(asset, project);
  const local =
    project.dirty &&
    asset.source !== 'library' &&
    !src.startsWith('blob:') &&
    library.localPreview;
  return { src, local: local ? () => local(asset.id) : undefined };
}
