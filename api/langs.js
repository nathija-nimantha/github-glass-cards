import { serve, standalone, langsCard } from "./_cards.js";

export default (req, res) =>
  serve(req, res, (user, p, query) => standalone(langsCard(user, p, query), p));
