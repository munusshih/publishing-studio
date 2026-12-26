// Text always enters the DOM as text, including captions and imported filenames.
export function element(tag, className = '', text = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}
export function button(label, action, className = '') {
  const node = element('button', className, label);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}
// Pick the destination while the click is still an active user gesture.
export async function saveDestination(name) {
  if (!window.showSaveFilePicker) return (blob) => download(blob, name);
  let handle;
  try {
    handle = await window.showSaveFilePicker({ suggestedName: name });
  } catch (error) {
    if (error.name === 'AbortError') return null;
    throw error;
  }
  return async (blob) => {
    const file = await handle.createWritable();
    try {
      await file.write(blob);
      await file.close();
      return handle.name;
    } catch (error) {
      await file.abort().catch(() => {});
      throw error;
    }
  };
}
export function download(blob, name) {
  const url = URL.createObjectURL(blob),
    link = element('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
export function waitForEvent(node, event, timeout = 15000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => finish(new Error(`Timed out waiting for ${event}.`)),
      timeout,
    );
    const success = () => finish();
    const failure = () =>
      finish(new Error('This media cannot be decoded in this browser.'));
    function finish(error) {
      clearTimeout(timer);
      node.removeEventListener(event, success);
      node.removeEventListener('error', failure);
      error ? reject(error) : resolve();
    }
    node.addEventListener(event, success, { once: true });
    node.addEventListener('error', failure, { once: true });
  });
}
