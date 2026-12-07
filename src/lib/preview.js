import { element } from "./dom.js";
import { formats } from "./publication.js";
import { templates } from "../templates/index.js";
export async function mountPreview(
  host,
  props,
  palettes,
  { scaled = true } = {},
) {
  const size = formats[props.format],
    root = element("div", "composition");
  const colors = palettes[props.settings.palette] || palettes.paper;
  const fonts = {
    sans: "Arial, Helvetica, sans-serif",
    serif: "Georgia, serif",
    mono: '"Courier New", monospace',
  };
  root.style.width = `${size.width}px`;
  root.style.height = `${size.height}px`;
  root.style.setProperty(
    "--background",
    props.settings.background || colors[0],
  );
  root.style.setProperty("--foreground", colors[1]);
  root.style.setProperty("--accent", colors[2]);
  root.style.setProperty("--type-scale", props.settings.typeScale);
  root.style.setProperty("--template-font", fonts[props.settings.font]);
  host.replaceChildren(root);
  let observer;
  if (scaled) {
    observer = new ResizeObserver(() => {
      root.style.transform = `scale(${host.clientWidth / size.width})`;
    });
    observer.observe(host);
    root.style.transform = `scale(${host.clientWidth / size.width})`;
  }
  let template;
  try {
    const definition = templates.find((t) => t.id === props.content.templateId);
    template = await (await definition.load()).mount(root, props);
  } catch (error) {
    observer?.disconnect();
    root.remove();
    throw error;
  }
  return {
    root,
    async renderAt(time) {
      await template.renderAt(time);
      // CSS animation never runs on a wall clock, even in preview.
      for (const animation of root.getAnimations({ subtree: true })) {
        animation.pause();
        animation.currentTime = time * 1000;
      }
      await document.fonts.ready;
    },
    destroy() {
      observer?.disconnect();
      template.destroy();
      root.remove();
    },
  };
}
