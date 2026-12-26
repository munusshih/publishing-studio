export const themes = {
  coassembly: {
    name: 'CoAssembly',
    backgrounds: ['#f0eddf', '#dce7ba', '#f1c6be'],
    textColor: '#32362b',
    font: 'serif',
  },
  ink: {
    name: 'Ink',
    backgrounds: ['#292e2a'],
    textColor: '#f5f2e8',
    font: 'sans',
  },
  berry: {
    name: 'Berry',
    backgrounds: ['#ede1f1', '#efc8db', '#e2d8f1'],
    textColor: '#472d4e',
    font: 'serif',
  },
};
export function resolveAppearance(publication, slide) {
  const settings = { ...publication.settings, ...slide.settings };
  const theme = themes[settings.theme] || themes.coassembly;
  const index = Math.max(
    0,
    publication.slides.findIndex((s) => s.id === slide.id),
  );
  return {
    ...settings,
    theme: settings.theme || 'coassembly',
    font: settings.font || theme.font,
    typeScale: settings.typeScale ?? 1,
    fontWeight: settings.fontWeight || 400,
    textAlign: settings.textAlign || 'left',
    textColor: settings.textColor || theme.textColor,
    background:
      settings.background ||
      theme.backgrounds[index % theme.backgrounds.length],
  };
}
export function applyAppearance(publication, index, scope, patch) {
  if ('backdrop' in patch || 'background' in patch) {
    const { backdrop, ...rest } = patch;
    patch = rest;
    for (const s of scope === 'series'
      ? publication.slides
      : [publication.slides[index]]) {
      if (backdrop) s.backdrop = structuredClone(backdrop);
      else delete s.backdrop;
    }
  }
  if (scope === 'series') {
    Object.assign(publication.settings, patch);
    for (const slide of publication.slides)
      for (const key of Object.keys(patch))
        if (slide.settings) delete slide.settings[key];
  } else Object.assign((publication.slides[index].settings ||= {}), patch);
}
// A shuffle can span many edits. Remember only background fields, including
// inheritance and per-slide overrides if Whole series is selected.
export function rememberBackground(publication, slide, series) {
  const take = (s) => ({
    background: s.settings?.background,
    backdrop: s.backdrop,
  });
  const papers = new Map(
    (series ? publication.slides : [slide]).map((s) => [s.id, take(s)]),
  );
  const base = publication.settings?.background;
  function reset(target, color) {
    if (color === undefined) {
      if (target.settings) delete target.settings.background;
    } else (target.settings ||= {}).background = color;
  }
  return (current, selected) => {
    if (series) reset(current, base);
    for (const s of series ? current.slides : [selected]) {
      const paper = papers.get(s.id);
      if (!paper) continue;
      reset(s, paper.background);
      if (paper.backdrop) s.backdrop = paper.backdrop;
      else delete s.backdrop;
    }
  };
}
export function applyTheme(publication, index, scope, themeId) {
  const theme = themes[themeId];
  if (!theme) return;
  applyAppearance(publication, index, scope, {
    theme: themeId,
    font: theme.font,
    textColor: '',
    background: '',
  });
}
