import { test } from "node:test";
import assert from "node:assert/strict";
import { newPublication, switchTemplate } from "../src/lib/publication.js";
test("switching designs preserves shared text, media, slide order and accessibility", () => {
  const p = newPublication();
  p.headline = "A shared practice";
  p.caption = "Caption";
  p.alt = "Description";
  p.assets.push({ id: "asset", path: "assets/image.jpg" });
  p.slides[0].assetId = "asset";
  p.slides.push({ ...p.slides[0], id: crypto.randomUUID() });
  const next = switchTemplate(p, "media");
  for (const key of ["headline", "caption", "alt", "assets", "slides"])
    assert.deepEqual(next[key], p[key]);
  assert.equal(p.templateId, "announcement");
  assert.equal(next.templateId, "media");
});
test("returning to a design restores its settings without changing content", () => {
  let p = newPublication();
  p.settings.palette = "ink";
  p = switchTemplate(p, "media");
  p.settings.palette = "paper";
  p = switchTemplate(p, "announcement");
  assert.equal(p.settings.palette, "ink");
  assert.equal(p.templateSettings.media.palette, "paper");
});
