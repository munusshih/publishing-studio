export const formats = {
  feed: { width: 1080, height: 1350 },
  story: { width: 1080, height: 1920 },
};
export function newPublication() {
  return {
    schemaVersion: 1,
    id: crypto.randomUUID(),
    title: "Untitled",
    headline: "",
    body: "",
    credits: "",
    caption: "",
    alt: "",
    assets: [],
    slides: [
      {
        id: crypto.randomUUID(),
        headline: "",
        body: "",
        assetId: "",
        alt: "",
        focal: { x: 0.5, y: 0.5 },
      },
    ],
    templateId: "announcement",
    settings: { palette: "paper", font: "sans", typeScale: 1, fit: "cover" },
    templateSettings: {},
  };
}
export function switchTemplate(publication, templateId) {
  // Only presentation changes. Shared content and assets are never copied or deleted.
  return {
    ...publication,
    templateId,
    templateSettings: {
      ...publication.templateSettings,
      [publication.templateId]: { ...publication.settings },
    },
    settings: {
      ...publication.settings,
      ...publication.templateSettings[templateId],
    },
  };
}
export function slideText(content, slide) {
  return {
    headline: slide.headline || content.headline,
    body: slide.body || content.body,
  };
}
