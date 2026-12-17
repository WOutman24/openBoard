import { signUp, logIn } from "./auth.js";

document.querySelector("#app").innerHTML = `
  <h1>openBoard test</h1>
  <input id="user" placeholder="username" /><br />
  <input id="pass" type="password" placeholder="password" /><br />
  <input id="display" placeholder="display name (sign up only)" /><br />
  <button id="signup">Sign up</button>
  <button id="login">Log in</button>
  <p id="msg"></p>
`;

const val = (id) => document.querySelector(id).value;
const show = (text) => (document.querySelector("#msg").textContent = text);

document.querySelector("#signup").onclick = async () => {
  try {
    await signUp(val("#user"), val("#pass"), val("#display"));
    show("Signed up!");
  } catch (e) {
    show(e.message);
  }
};

document.querySelector("#login").onclick = async () => {
  try {
    await logIn(val("#user"), val("#pass"));
    show("Logged in!");
  } catch (e) {
    show(e.message);
  }
};