// One drag session per list. A list can contain several independent orders
// (e.g. timed cards and free text) and fixed rows in between.
export function reorder(list, handlers) {
  const controller = new AbortController();
  const listen = (name, fn) =>
    list.addEventListener(name, fn, { signal: controller.signal });
  let source, target, pointer;
  function row(node) {
    const item = node?.closest?.('[data-reorder]');
    return item && list.contains(item) ? item : null;
  }
  const index = (item) => Number(item.dataset.row);
  function clearTarget() {
    target?.classList.remove('before', 'after');
    target = null;
  }
  function reset() {
    source?.classList.remove('dragging');
    source = pointer = null;
    clearTarget();
  }
  function over(event, item) {
    clearTarget();
    if (!item || (source && item.dataset.reorder !== source.dataset.reorder))
      return;
    event.preventDefault();
    target = item;
    if (source !== item)
      item.classList.add(
        source && index(source) < index(item) ? 'after' : 'before',
      );
    const box = list.getBoundingClientRect();
    if (event.clientY < box.top + 22) list.scrollTop -= 10;
    if (event.clientY > box.bottom - 22) list.scrollTop += 10;
  }
  function finish() {
    const from = source,
      to = target;
    reset();
    if (from && to && from !== to)
      handlers.move(index(from), index(to), false, from.dataset.reorder);
  }
  listen('dragstart', (e) => {
    const item = row(e.target);
    if (!item?.draggable) return;
    source = item;
    item.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(index(item) + 1));
  });
  listen('dragover', (e) => {
    if (source || (handlers.files && e.dataTransfer.types.includes('Files')))
      over(e, row(e.target));
  });
  listen('dragleave', (e) => {
    if (!target?.contains(e.relatedTarget)) clearTarget();
  });
  listen('drop', (e) => {
    const item = row(e.target);
    if (!item || (!source && !(handlers.files && e.dataTransfer.files.length)))
      return;
    over(e, item);
    if (!source) handlers.files([...e.dataTransfer.files], index(item));
    finish();
  });
  listen('dragend', reset);
  listen('pointerdown', (e) => {
    const grip = e.target.closest('.handle:enabled');
    if (!grip || e.pointerType === 'mouse' || !e.isPrimary) return;
    grip.setPointerCapture(e.pointerId);
    pointer = e.pointerId;
    source = row(grip);
    source.classList.add('dragging');
  });
  listen('pointermove', (e) => {
    if (e.pointerId === pointer)
      over(e, row(document.elementFromPoint(e.clientX, e.clientY)));
  });
  listen('pointerup', (e) => {
    if (e.pointerId === pointer) finish();
  });
  listen('pointercancel', (e) => {
    if (e.pointerId === pointer) reset();
  });
  listen('keydown', (e) => {
    if (
      !e.target.matches('.handle') ||
      !['ArrowUp', 'ArrowDown'].includes(e.key)
    )
      return;
    e.preventDefault();
    e.stopPropagation();
    const item = row(e.target),
      i = index(item);
    handlers.move(
      i,
      i + (e.key === 'ArrowUp' ? -1 : 1),
      true,
      item.dataset.reorder,
    );
  });
  return {
    update(next) {
      handlers = next;
    },
    destroy() {
      controller.abort();
    },
  };
}
