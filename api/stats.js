import { serve, standalone, statsCard } from "./_cards.js";

export default (req, res) =>
  serve(req, res, (user, p, query) => standalone(statsCard(user, p, query), p));
