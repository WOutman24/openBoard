// the paper comes first, so each post type's own styles (imported by its component) can build on it
import "./post.css";
import "./gameParts.css";
import { NotePost, ListPost, PhotoPost, DrawPost } from "./SimplePosts.jsx";
import PollPost from "./PollPost.jsx";
import CountdownPost from "./CountdownPost.jsx";
import MusicPost from "./MusicPost.jsx";
import KrillionPost from "./KrillionPost.jsx";
import HangmanPost from "./HangmanPost.jsx";
import SudokuPost from "./SudokuPost.jsx";
import { TicTacToePost, ConnectFourPost, DotsPost } from "./TwoPlayerGames.jsx";

// Which component draws each type of post. A new kind of post = a new component + one line here.
export const POST_TYPES = {
  note: NotePost,
  list: ListPost,
  photo: PhotoPost,
  draw: DrawPost,
  poll: PollPost,
  countdown: CountdownPost,
  music: MusicPost,
  krillion: KrillionPost,
  hangman: HangmanPost,
  sudoku: SudokuPost,
  ttt: TicTacToePost,
  c4: ConnectFourPost,
  dots: DotsPost,
};

// One post: the paper (tilted a little) and whatever is on it.
//   post         the post's data, as saved in the database (or the draft being made)
//   preview      fill empty fields with example text (used while making a post)
//   viewerId     who is looking (polls show your vote, hangman knows who picked the word)
//   selectedCell the sudoku square this viewer has picked
export default function Post({ post, preview = false, viewerId = "", selectedCell }) {
  const Body = POST_TYPES[post.type];
  return (
    <div className={"post post-" + post.type} style={{ "--tilt": (post.tilt || 0) + "deg" }}>
      <div className="post-inner">
        {Body && <Body post={post} preview={preview} viewerId={viewerId} selectedCell={selectedCell} />}
      </div>
    </div>
  );
}
