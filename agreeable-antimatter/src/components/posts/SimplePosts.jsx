import "./SimplePosts.css";

// The everyday posts: note, to-do list, photo and draw paper.
// `preview` fills empty fields with example text (used while making a post).

const isImage = (src) => typeof src === "string" && src.startsWith("data:image/");

export function NotePost({ post, preview }) {
  return (
    <>
      <h3 className="post-title">{post.title || (preview ? "Title" : "")}</h3>
      <p className="post-body">{post.body || (preview ? "Write something..." : "")}</p>
    </>
  );
}

export function ListPost({ post, preview }) {
  let items = (post.items || []).filter((t) => t.trim());
  if (items.length === 0 && preview) items = ["Add an item"];
  const checked = post.checked || []; // positions of the ticked items
  return (
    <>
      <h3 className="post-title">{post.title || (preview ? "To do" : "")}</h3>
      <ul>
        {items.map((text, i) => (
          <li key={i} className={checked.includes(i) ? "done" : undefined}>
            <span className="box" />
            <span className="item-text">{text}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

export function PhotoPost({ post, preview }) {
  return (
    <>
      {isImage(post.image) ? (
        <img src={post.image} alt={post.title || "photo"} />
      ) : (
        preview && <div className="empty">No photo yet</div>
      )}
      <p className="post-caption">{post.title || (preview ? "Title" : "")}</p>
    </>
  );
}

export function DrawPost({ post, preview }) {
  return (
    <>
      {(post.title || preview) && <h3 className="post-title">{post.title || "Title"}</h3>}
      {isImage(post.image) ? (
        <img className="draw-img" src={post.image} alt={post.title || "drawing"} />
      ) : (
        <div className="draw-img" /> // a blank sheet of paper
      )}
    </>
  );
}
