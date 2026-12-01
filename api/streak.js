import { serve, standalone, streakCard } from "./_cards.js";

export default (req, res) =>
  serve(req, res, (user, p, query) => standalone(streakCard(user, p, query), p));
