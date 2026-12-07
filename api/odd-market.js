import { exchange, gameEnvironment } from '../server/wikitcg.js';

export default function handler(req, res) {
  return exchange(req, res, req.query.op === 'save', gameEnvironment(req));
}
