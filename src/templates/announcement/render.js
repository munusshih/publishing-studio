import { element } from "../../lib/dom.js";
import { slideText } from "../../lib/publication.js";
import "./style.css";
export async function mount(container, { content, slide, format }) {
  const text = slideText(content, slide),
    root = element("article", `template-type ${format}`);
  const words = element("div", "words");
  words.append(element("h1", "", text.headline), element("p", "", text.body));
  root.append(words, element("footer", "", content.credits));
  container.append(root);
  return {
    renderAt() {},
    destroy() {
      root.remove();
    },
  };
}
