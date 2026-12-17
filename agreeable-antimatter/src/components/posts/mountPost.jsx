import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import Post from "./Post.jsx";

// A bridge for pages that are still plain scripts: draws a <Post> into an element, and redraws it
// in place when called again with the same element. It finishes drawing before it returns, so the
// page can measure the post right away (like it could with the old buildPostElement).
const roots = new WeakMap();

export function renderPost(container, post, props = {}) {
  let root = roots.get(container);
  if (!root) {
    container.innerHTML = "";
    root = createRoot(container);
    roots.set(container, root);
  }
  // a copy, so React sees a change even when the page edits the same draft object
  flushSync(() => root.render(<Post post={{ ...post }} {...props} />));
}
