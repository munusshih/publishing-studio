import { axes, artworkTransform, textTransform } from './size.js';
import interact from 'interactjs';
// Interact.js handles pointer capture. Positions stay in 1080px composition units.
export function attachCanvasControls(
  root,
  slide,
  { onSelect, onTransform, onText, onDelete, onMoveText },
) {
  const owned = [];
  const deselect = (e) => {
    if (!e.target.closest('[data-artwork-id],[data-editable],.text-drag')) {
      root
        .querySelectorAll('.artwork-selected')
        .forEach((n) => n.classList.remove('artwork-selected'));
      onSelect(null);
    }
  };
  root.addEventListener('pointerdown', deselect);
  const escape = (e) => {
    if (e.key === 'Escape') {
      root
        .querySelectorAll('.artwork-selected')
        .forEach((n) => n.classList.remove('artwork-selected'));
      onSelect(null);
    }
  };
  root.addEventListener('keydown', escape);
  const size = { width: root.offsetWidth, height: root.offsetHeight };
  const { sx, sy, unit } = axes(size);
  const ratio = () => root.getBoundingClientRect().width / size.width;
  for (const node of root.querySelectorAll('[data-editable]')) {
    const field = node.dataset.editable;
    let [x, y] = slide.textPositions?.[field] ||
      (field === 'brand' && slide.textPositions?.credits) || [0, 0];
    const handle = document.createElement('button');
    handle.className = 'text-drag';
    handle.type = 'button';
    handle.dataset.editor = 'true';
    handle.setAttribute('aria-label', 'Move ' + field);
    handle.title = 'Drag to move text. Double-click to reset.';
    root.append(handle);
    function position() {
      const r = node.getBoundingClientRect(),
        parent = root.getBoundingClientRect();
      handle.style.top = Math.max(0, (r.top - parent.top) / ratio() - 4) + 'px';
      handle.style.left =
        Math.max(0, (r.left - parent.left) / ratio() - 51) + 'px';
    }
    function move(dx, dy) {
      const rect = node.getBoundingClientRect(),
        parent = root.getBoundingClientRect();
      const limit = (val, min, max) =>
        Math.max(
          -1350,
          Math.min(1350, Math.round(Math.max(min, Math.min(max, val)))),
        );
      x = limit(
        x + dx,
        x + (parent.left - rect.right) / (ratio() * sx) + 80,
        x + (parent.right - rect.left) / (ratio() * sx) - 80,
      );
      y = limit(
        y + dy,
        y + (parent.top - rect.bottom) / (ratio() * sy) + 48,
        y + (parent.bottom - rect.top) / (ratio() * sy) - 48,
      );
      node.style.translate = textTransform([x, y], size);
      position();
    }
    const save = () => onMoveText(field, [x, y]);

    handle.addEventListener('dblclick', () => {
      x = 0;
      y = 0;
      node.style.translate = '';
      position();
      save();
    });
    handle.addEventListener('keydown', (e) => {
      const arrows = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowDown: [0, 1],
        ArrowUp: [0, -1],
      };
      if (Object.hasOwn(arrows, e.key)) {
        e.preventDefault();
        e.stopPropagation();
        const [dx, dy] = arrows[e.key],
          step = e.shiftKey ? 10 : 1;
        move(dx * step, dy * step);
        save();
      }
    });
    owned.push(
      interact(handle).draggable({
        listeners: {
          move(e) {
            move(e.dx / (ratio() * sx), e.dy / (ratio() * sy));
          },
          end: save,
        },
      }),
    );
    const show = () => {
      position();
      handle.classList.add('shown');
    };
    const hide = () => {
      if (document.activeElement !== node && !node.matches(':hover'))
        handle.classList.remove('shown');
    };
    node.addEventListener('pointerenter', show);
    node.addEventListener('pointerleave', hide);
    node.addEventListener('focus', show);
    node.addEventListener('blur', hide);
    handle.addEventListener('focus', position);
    position();
    node.contentEditable = 'plaintext-only';
    node.dataset.placeholder =
      field === 'headline'
        ? 'Add a headline'
        : field === 'body'
          ? 'Add text'
          : '';
    node.spellcheck = false;
    node.setAttribute('role', 'textbox');
    node.setAttribute('aria-label', `Edit ${node.dataset.editable} on slide`);
    node.addEventListener('input', () =>
      onText(node.dataset.editable, node.innerText),
    );
    node.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      onSelect(null);
      root
        .querySelectorAll('.artwork-selected')
        .forEach((n) => n.classList.remove('artwork-selected'));
    });
  }
  for (const node of root.querySelectorAll('[data-artwork-id]')) {
    const art = slide.artwork.find((a) => a.id === node.dataset.artworkId);
    if (!art) continue;
    node.tabIndex = 0;
    node.setAttribute('role', 'group');
    node.setAttribute('aria-label', 'Select artwork');
    const handle = document.createElement('span');
    handle.className = 'artwork-resize-handle';
    handle.dataset.editor = 'true';
    node.append(handle);
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'artwork-delete-button';
    remove.dataset.editor = 'true';
    remove.setAttribute('aria-label', 'Delete selected artwork');
    remove.textContent = '×';
    remove.addEventListener('pointerdown', (e) => e.stopPropagation());
    remove.addEventListener('click', (e) => {
      e.stopPropagation();
      onDelete(art.id);
    });
    node.append(remove);
    const apply = () => (node.style.transform = artworkTransform(art, size));
    node.addEventListener('pointerdown', () => {
      root
        .querySelectorAll('.artwork-selected')
        .forEach((n) => n.classList.remove('artwork-selected'));
      node.classList.add('artwork-selected');
      onSelect(art.id);
    });
    node.addEventListener('keydown', (e) => {
      if (['Delete', 'Backspace'].includes(e.key)) {
        e.preventDefault();
        onDelete(art.id);
        return;
      }
      const delta = e.shiftKey ? 10 : 1;
      const arrows = {
        ArrowLeft: [-delta, 0],
        ArrowRight: [delta, 0],
        ArrowUp: [0, -delta],
        ArrowDown: [0, delta],
      };
      if (arrows[e.key]) {
        e.preventDefault();
        art.x = (art.x || 0) + arrows[e.key][0];
        art.y = (art.y || 0) + arrows[e.key][1];
        apply();
        onTransform(art);
      }
    });
    owned.push(
      interact(node).draggable({
        ignoreFrom: '.artwork-resize-handle, .artwork-delete-button',
        listeners: {
          move(e) {
            art.x = Math.max(
              -4000,
              Math.min(4000, (art.x || 0) + e.dx / (ratio() * sx)),
            );
            art.y = Math.max(
              -4000,
              Math.min(4000, (art.y || 0) + e.dy / (ratio() * sy)),
            );
            apply();
          },
          end() {
            onTransform(art);
          },
        },
      }),
    );
    owned.push(
      interact(handle).draggable({
        listeners: {
          move(e) {
            art.scale = Math.max(
              0.25,
              Math.min(
                2,
                art.scale + e.dx / (ratio() * unit * node.offsetWidth),
              ),
            );
            apply();
          },
          end() {
            onTransform(art);
          },
        },
      }),
    );
  }
  return () => {
    root.removeEventListener('pointerdown', deselect);
    root.removeEventListener('keydown', escape);
    for (const item of owned) item.unset();
  };
}
