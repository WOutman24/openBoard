// Builds the HTML element for one post. Used by the create-post page and the board page.
// showPlaceholders = true fills empty fields with example text (for previews).

function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text; // textContent keeps typed text from running as HTML
  return e;
}

export function buildPostElement(post, showPlaceholders = false) {
  const wrap = el("div", "post post-" + post.type);
  wrap.style.setProperty("--tilt", (post.tilt || 0) + "deg");
  const inner = el("div", "post-inner");

  if (post.type === "note") {
    inner.append(
      el("h3", "post-title", post.title || (showPlaceholders ? "Title" : "")),
      el("p", "post-body", post.body || (showPlaceholders ? "Write something..." : ""))
    );
  } else if (post.type === "list") {
    inner.append(el("h3", "post-title", post.title || (showPlaceholders ? "To do" : "")));
    let items = (post.items || []).filter((t) => t.trim());
    if (items.length === 0 && showPlaceholders) items = ["Add an item"];
    const ul = el("ul");
    for (const text of items) {
      const li = el("li");
      li.append(el("span", "box"), el("span", "item-text", text));
      ul.appendChild(li);
    }
    inner.appendChild(ul);
  } else if (post.type === "photo") {
    if (post.image && post.image.startsWith("data:image/")) {
      const img = el("img");
      img.src = post.image;
      img.alt = post.title || "photo";
      inner.appendChild(img);
    } else if (showPlaceholders) {
      inner.appendChild(el("div", "empty", "No photo yet"));
    }
    inner.appendChild(el("p", "post-caption", post.title || (showPlaceholders ? "Title" : "")));
  } else if (post.type === "draw") {
    if (post.title || showPlaceholders) {
      inner.appendChild(el("h3", "post-title", post.title || "Title"));
    }
    if (post.image && post.image.startsWith("data:image/")) {
      const img = el("img", "draw-img");
      img.src = post.image;
      img.alt = post.title || "drawing";
      inner.appendChild(img);
    } else {
      inner.appendChild(el("div", "draw-img")); // a blank sheet of paper
    }
  }

  wrap.appendChild(inner);
  return wrap;
}
