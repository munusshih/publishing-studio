import { newPublication, switchTemplate } from "../lib/publication.js";
import { read, write } from "../lib/drafts.js";
import { mountPreview } from "../lib/preview.js";
import { optimizeImage } from "../lib/media.js";
import { download } from "../lib/dom.js";
const form = document.querySelector("#editor-form");
const host = document.querySelector("#publication-preview");
const status = document.querySelector("#status");
const saveState = document.querySelector("#save-state");
const palettes = {
  paper: ["#f8f7f3", "#252525", "#252525"],
  ink: ["#252525", "#f8f7f3", "#f8f7f3"],
};
let publication,
  format = "feed",
  preview,
  assetUrls = new Map(),
  timer,
  renderVersion = 0;
let saveQueue = Promise.resolve(),
  previewQueue = Promise.resolve();
function message(text, error = false) {
  status.textContent = text;
  status.classList.toggle("error", error);
  status.hidden = !text;
}
function resolveAsset(asset) {
  return assetUrls.get(asset.id) || "";
}
function syncFields() {
  for (const name of [
    "headline",
    "body",
    "caption",
    "alt",
    "credits",
    "templateId",
  ])
    form.elements.namedItem(name).value = publication[name];
  for (const key of ["palette", "font", "fit"])
    form.elements.namedItem(`setting-${key}`).value = publication.settings[key];
  for (const axis of ["x", "y"])
    form.elements.namedItem(`focal-${axis}`).value =
      publication.slides[0].focal[axis];
  const image = publication.templateId === "media";
  document.querySelector("#text-fields").hidden = image;
  document.querySelector("#image-fields").hidden = !image;
  document.querySelector("#image-name").textContent =
    publication.assets.find((a) => a.id === publication.slides[0].assetId)
      ?.originalName || "";
}
function refresh() {
  const version = ++renderVersion;
  // Serial mounting prevents a slow image load from replacing a newer edit.
  previewQueue = previewQueue
    .catch(() => {})
    .then(async () => {
      if (version !== renderVersion) return;
      preview?.destroy();
      preview = null;
      host.dataset.format = format;
      document.querySelector("#dimensions").textContent =
        format === "feed" ? "1080 × 1350" : "1080 × 1920";
      const next = await mountPreview(
        host,
        {
          content: structuredClone(publication),
          slide: structuredClone(publication.slides[0]),
          format,
          settings: { ...publication.settings },
          resolveAsset,
        },
        palettes,
      );
      if (version !== renderVersion) {
        next.destroy();
        return;
      }
      preview = next;
      await preview.renderAt(0);
    })
    .catch((error) => message(error.message, true));
}
function saveDraft() {
  saveState.textContent = "Saving…";
  const snapshot = structuredClone(publication);
  saveQueue = saveQueue
    .catch(() => {})
    .then(() => write("drafts", "current", snapshot))
    .then(() => {
      saveState.textContent = "Saved on this device";
    })
    .catch(() => {
      saveState.textContent = "Could not save draft";
      message(
        "Browser storage is unavailable or full. Download your image before closing.",
        true,
      );
    });
}
function changed() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    saveDraft();
    refresh();
  }, 120);
}
form.addEventListener("submit", (e) => e.preventDefault());
form.addEventListener("input", (event) => {
  const { name, value } = event.target;
  if (!name) return;
  if (name === "templateId") {
    publication = switchTemplate(publication, value);
    syncFields();
  } else if (name.startsWith("setting-"))
    publication.settings[name.slice(8)] = value;
  else if (name.startsWith("focal-"))
    publication.slides[0].focal[name.slice(6)] = Number(value);
  else if (["headline", "body", "caption", "alt", "credits"].includes(name))
    publication[name] = value;
  changed();
});
document
  .querySelector("#preview-format")
  .addEventListener("change", (event) => {
    format = event.target.value;
    refresh();
  });
document
  .querySelector("#upload-media")
  .addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    event.target.disabled = true;
    message("");
    try {
      const { blob, asset } = await optimizeImage(file);
      await write("files", asset.id, blob);
      if (!publication.assets.some((a) => a.id === asset.id))
        publication.assets.push(asset);
      if (!assetUrls.has(asset.id))
        assetUrls.set(asset.id, URL.createObjectURL(blob));
      publication.slides[0].assetId = asset.id;
      syncFields();
      saveDraft();
      refresh();
    } catch (error) {
      message(error.message, true);
    } finally {
      event.target.disabled = false;
      event.target.value = "";
    }
  });
document
  .querySelector("#export-image")
  .addEventListener("click", async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    button.textContent = "Exporting…";
    message("");
    try {
      const { exportImage } = await import("../lib/export.js");
      download(
        await exportImage(
          structuredClone(publication),
          format,
          resolveAsset,
          palettes,
        ),
        `publication-${format}.jpg`,
      );
    } catch (error) {
      message(error.message, true);
    } finally {
      button.disabled = false;
      button.textContent = "Download";
    }
  });
async function start() {
  try {
    publication = await read("drafts", "current");
  } catch {
    message(
      "Browser storage is unavailable. Changes will last until this tab closes.",
      true,
    );
  }
  if (!publication) {
    publication = newPublication();
    publication.headline = "A shared\npractice.";
  }
  for (const asset of publication.assets) {
    const blob = await read("files", asset.id);
    if (blob) assetUrls.set(asset.id, URL.createObjectURL(blob));
  }
  syncFields();
  saveDraft();
  refresh();
}
window.addEventListener("pagehide", () => {
  clearTimeout(timer);
  if (publication) write("drafts", "current", publication).catch(() => {});
});
start().catch((error) => message(error.message, true));
