import { newspaper } from '../server/wikitcg-press.js';
import { exchange, gameEnvironment } from '../server/wikitcg.js';

export default function handler(req, res) {
  if(req.query.op==='press')return newspaper(req,res,gameEnvironment(req));
  return exchange(req, res, req.query.op === 'save', gameEnvironment(req));
}
