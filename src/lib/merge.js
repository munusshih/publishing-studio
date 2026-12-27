// Three snapshots of the same project. No clock comparisons, array offsets
// as object identity, or network writes. Review and apply run the same plan.
import { layouts } from './layouts.js';
import { validate } from './publication.js';
import { findLibraryAsset } from './asset-library.js';

const record = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const keys = (...values) => [
  ...new Set(values.flatMap((v) => Object.keys(v || {}))),
];
const field = (obj, key) => (Object.hasOwn(obj, key) ? obj[key] : undefined);
const label = (key) =>
  key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
const ids = (items) => items.map((item) => item.id);
const index = (items) => new Map(items.map((item) => [item.id, item]));

function equal(a, b) {
  if (a === b) return true;
  if (Array.isArray(a))
    return (
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((v, i) => equal(v, b[i]))
    );
  if (!record(a) || !record(b)) return false;
  const names = Object.keys(a);
  return (
    names.length === Object.keys(b).length &&
    names.every((k) => Object.hasOwn(b, k) && equal(a[k], b[k]))
  );
}

// Preserve runs inserted beside an existing item. If both people inserted
// at the same gap, keep the shared run first. Never lose an insertion when
// someone chooses an order or restores an edited item that was removed.
function insertMissing(primary, secondary) {
  const order = [...primary];
  let before = order.length;
  for (let i = secondary.length - 1; i >= 0; i--) {
    const n = order.indexOf(secondary[i]);
    if (n < 0) order.splice(before, 0, secondary[i]);
    else before = n;
  }
  return order;
}

function mediaUsed(slides) {
  return new Set(
    slides.flatMap((s) => [
      s.assetId,
      s.backdrop?.assetId,
      ...(s.materials || []).map((m) => m?.assetId),
      ...(s.artwork || []).map((a) => a.assetId),
    ]),
  );
}

function parts(project) {
  const { updatedAt, slides, assets, ...properties } = project;
  return properties;
}

function summary(base, side) {
  const old = index(base.slides),
    next = index(side.slides);
  const changed = side.slides.flatMap((s, i) =>
    !equal(s, old.get(s.id)) ? [i + 1] : [],
  );
  const removed = base.slides.filter((s) => !next.has(s.id)).length;
  const reordered = !equal(
    ids(base.slides).filter((id) => next.has(id)),
    ids(side.slides).filter((id) => old.has(id)),
  );
  const info = [];
  if (changed.length)
    info.push(
      changed.length > 5
        ? changed.length + ' slides'
        : (changed.length === 1 ? 'Slide ' : 'Slides ') + changed.join(', '),
    );
  if (removed) info.push(removed + ' removed');
  if (reordered) info.push('Order');
  if (!equal(parts(base), parts(side))) info.push('Project details');
  if (!equal(base.assets, side.assets)) info.push('Media');
  return info.join(' / ') || 'No changes';
}

// Numeric card styles travel with their words. A reordered card list cannot
// safely inherit an edit to the old card at the same position.
function splitSlide({ artwork, textCards, lettering, ...rest }) {
  const styles = Object.entries(lettering || {});
  const cards = styles.filter(([key]) => /^card\d+$/.test(key));
  if (lettering)
    rest.lettering = Object.fromEntries(
      styles.filter(([key]) => !/^card\d+$/.test(key)),
    );
  return {
    rest,
    artwork: artwork || [],
    cards: { textCards, ...Object.fromEntries(cards) },
  };
}

export function reviewChanges(original, draft, shared) {
  const [base, mine, team] = [original, draft, shared].map((p) => {
    const doc = JSON.parse(JSON.stringify(p));
    validate(doc);
    if (doc.id !== original.id || doc.templateId !== original.templateId)
      throw Error(
        'The project has changed format. Keep a copy and open the latest version.',
      );
    return doc;
  });
  const assets = index(team.assets);
  for (const asset of mine.assets)
    if (!assets.has(asset.id)) assets.set(asset.id, asset);
  function describe(value, key) {
    if (value === undefined) return 'Removed';
    if (key === 'assetId' && value)
      return (
        assets.get(value)?.originalName ||
        findLibraryAsset(value)?.name ||
        'Media ' + ([...assets.keys()].indexOf(value) + 1)
      );
    if (Array.isArray(value))
      return (
        value.map((item, i) => i + 1 + '. ' + describe(item)).join('\n') ||
        'Empty'
      );
    if (record(value)) {
      if (value.id && value.headline) return 'Keep “' + value.headline + '”';
      if (value.id && value.layout)
        return 'Keep ' + label(value.layout) + ' slide';
      return (
        Object.entries(value)
          .filter(([k, v]) => k !== 'id' && v !== undefined)
          .map(
            ([k, v]) =>
              (k === 'assetId' ? 'Media' : label(k)) + ' ' + describe(v, k),
          )
          .join(', ') || 'Default'
      );
    }
    return value === '' ? 'Empty' : String(value);
  }
  function combine(choices) {
    const conflicts = [];
    let cursor = 0;
    function choose(name, old, a, b, format = describe) {
      const n = cursor++;
      if (choices) {
        if (!['mine', 'team'].includes(choices[n]))
          throw Error('Choose a version for every change.');
        return choices[n] === 'mine' ? a : b;
      }
      conflicts.push({
        name,
        base: format(old),
        mine: format(a),
        team: format(b),
      });
      return a;
    }
    function merge(
      old,
      a,
      b,
      name,
      key,
      combineObject,
      sequenceLayout = false,
    ) {
      if (equal(a, b) || equal(old, b)) return a;
      if (equal(old, a)) return b;
      if (combineObject && old && a && b) return combineObject(old, a, b, name);
      if (
        !combineObject &&
        !['canvas', 'focal', 'backdrop', 'textCards'].includes(key) &&
        (old === undefined || record(old)) &&
        record(a) &&
        record(b)
      )
        return fields(old || {}, a, b, name);
      // Crop, caption and filter edits can be independent when each asset
      // still identifies one unique, unchanged slot across all three lists.
      if (key === 'materials' && [old, a, b].every(Array.isArray)) {
        // In a sequence, retain both append-only runs. Ambiguous slots,
        // duplicate IDs or too many items require an explicit selection.
        const slots = old.map((item) => item?.assetId);
        const appended = [...b.slice(old.length), ...a.slice(old.length)];
        const all = [...slots, ...appended.map((item) => item?.assetId)];
        if (
          (!appended.length || sequenceLayout) &&
          all.length <= 20 &&
          all.every(Boolean) &&
          new Set(all).size === all.length &&
          [a, b].every((items) =>
            slots.every((id, i) => items[i]?.assetId === id),
          )
        )
          return old
            .map((item, i) => merge(item, a[i], b[i], name + ' ' + (i + 1)))
            .concat(appended);
      }
      return choose(name, old, a, b, (v) => describe(v, key));
    }
    function fields(old, a, b, prefix) {
      const entries = [];
      for (const key of keys(old, a, b)) {
        const value = merge(
          field(old, key),
          field(a, key),
          field(b, key),
          prefix + ' / ' + label(key),
          key,
          undefined,
          key === 'materials' &&
            [old, a, b].every((s) => layouts[s.layout]?.cycle),
        );
        if (value !== undefined) entries.push([key, value]);
      }
      return Object.fromEntries(entries);
    }
    function sequence(lists, kind, combineItem) {
      const maps = lists.map(index);
      const [old, a, b] = maps;
      const all = new Set(lists.flatMap(ids));
      if (
        maps.some((m, i) => m.size !== lists[i].length) ||
        [...all].some((id) => !id || typeof id !== 'string')
      )
        throw Error(
          'Cannot match the items in these versions. Keep a copy and open the latest version.',
        );
      const numbers = new Map([...all].map((id, i) => [id, i + 1]));
      const values = new Map();
      for (const id of all) {
        const value = merge(
          old.get(id),
          a.get(id),
          b.get(id),
          kind + ' ' + numbers.get(id),
          null,
          combineItem,
        );
        if (value) values.set(id, value);
      }
      // Compare movement only among survivors present in every version.
      // This set is independent of the user's delete/edit choices.
      const [before, left, right] = lists.map((list) =>
        ids(list).filter((id) => maps.every((m) => m.has(id))),
      );
      const format = (order) => order.map((id) => numbers.get(id)).join(' → ');
      const order =
        equal(left, before) || equal(left, right)
          ? right
          : equal(right, before)
            ? left
            : choose(kind + ' order', before, left, right, format);
      const full = insertMissing(
        insertMissing(order, ids(lists[2])),
        ids(lists[1]),
      );
      return full.filter((id) => values.has(id)).map((id) => values.get(id));
    }
    function slide(old, a, b, name) {
      const pieces = [old, a, b].map(splitSlide);
      const value = fields(...pieces.map((p) => p.rest), name);
      value.artwork = sequence(
        pieces.map((p) => p.artwork),
        name + ' / Artwork',
        fields,
      );
      const { textCards, ...styles } = merge(
        ...pieces.map((p) => p.cards),
        name + ' / Text cards',
        'textCards',
      );
      if (textCards) value.textCards = textCards;
      if (Object.keys(styles).length)
        value.lettering = { ...value.lettering, ...styles };
      return value;
    }
    const value = {
      ...fields(parts(base), parts(mine), parts(team), 'Project'),
      slides: sequence([base.slides, mine.slides, team.slides], 'Slide', slide),
      assets: [...assets.values()],
      ...(team.updatedAt === undefined ? {} : { updatedAt: team.updatedAt }),
    };
    // An upload rejected during review stays in the private backup. Do not
    // accidentally share it later just because it was in the draft manifest.
    if (choices) {
      const local = mediaUsed(mine.slides),
        used = mediaUsed(value.slides),
        existing = index(team.assets);
      value.assets = value.assets.filter(
        ({ id }) => existing.has(id) || used.has(id) || !local.has(id),
      );
    }
    return { value, conflicts };
  }
  const preview = combine();
  return {
    mine: summary(base, mine),
    team: summary(base, team),
    conflicts: preview.conflicts,
    resolve(choices = []) {
      const value = preview.conflicts.length
        ? combine(choices).value
        : preview.value;
      validate(value);
      return {
        publication: value,
        dirty: !equal(team, value),
      };
    },
  };
}
