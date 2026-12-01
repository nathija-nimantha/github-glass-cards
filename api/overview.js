import { overview, serve } from "./_cards.js";

// All three cards in one row inside a macOS-style window.
export default (req, res) => serve(req, res, overview);
