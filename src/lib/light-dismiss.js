// Route backdrop clicks through the same cancel guards as Escape. Starting
// inside and releasing outside (e.g. dragging a slider) must not dismiss.
export function lightDismiss(dialog) {
  let startedOutside = false;
  function outside(e) {
    if (e.target !== dialog) return false;
    const r = dialog.getBoundingClientRect();
    return (
      e.clientX < r.left ||
      e.clientX >= r.right ||
      e.clientY < r.top ||
      e.clientY >= r.bottom
    );
  }
  function down(e) {
    startedOutside = e.isPrimary && e.button === 0 && outside(e);
  }
  const locked = () => dialog.getAttribute('closedby') === 'none';
  function cancel() {
    if (locked()) return;
    if (dialog.requestClose) dialog.requestClose();
    else if (dialog.dispatchEvent(new Event('cancel', { cancelable: true })))
      dialog.close();
  }
  function click(e) {
    if (startedOutside && outside(e)) cancel();
    startedOutside = false;
  }
  function key(e) {
    // Search inputs can otherwise consume the first Escape to clear the field.
    if (
      e.key === 'Escape' &&
      !e.isComposing &&
      (locked() || e.target.type === 'search')
    ) {
      e.preventDefault();
      e.stopPropagation();
      cancel();
    }
  }
  dialog.addEventListener('pointerdown', down);
  dialog.addEventListener('click', click);
  dialog.addEventListener('keydown', key);
  return {
    destroy() {
      dialog.removeEventListener('pointerdown', down);
      dialog.removeEventListener('click', click);
      dialog.removeEventListener('keydown', key);
    },
  };
}
