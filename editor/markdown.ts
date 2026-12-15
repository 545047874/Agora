import { marked } from "marked";
import Turndown from "turndown";
const converter = new Turndown({
  headingStyle: "atx",
  codeBlockStyle: "fenced",
});
export function markdown(editor: HTMLElement) {
  return converter.turndown(editor);
}
// Rebuild allowed elements without carrying over arbitrary HTML attributes.
export function render(target: HTMLElement, text: string) {
  const template = document.createElement("template");
  template.innerHTML = marked.parse(text, { async: false }) as string;
  const copy = (src: Node, parent: Node) => {
    for (const child of Array.from(src.childNodes)) {
      if (child.nodeType === Node.TEXT_NODE)
        parent.appendChild(document.createTextNode(child.textContent || ""));
      else if (child instanceof HTMLElement) {
        if (/^(SCRIPT|STYLE|IFRAME|OBJECT|TEMPLATE|FORM)$/.test(child.tagName))
          continue;
        if (
          !/^(P|BR|HR|PRE|CODE|BLOCKQUOTE|H[1-6]|B|I|EM|STRONG|A|OL|LI|UL|DEL|S|TABLE|THEAD|TBODY|TH|TD|TR)$/.test(
            child.tagName,
          )
        ) {
          copy(child, parent);
          continue;
        }
        const out = document.createElement(child.localName);
        const href = child.getAttribute("href");
        if (
          out instanceof HTMLAnchorElement &&
          href &&
          /^https?:\/\//i.test(href)
        ) {
          out.href = href;
          out.target = "_blank";
          out.rel = "noopener noreferrer";
        }
        parent.appendChild(out);
        copy(child, out);
      }
    }
  };
  target.replaceChildren();
  copy(template.content, target);
}
