import { newspaper } from '../server/wikitcg-press.js';
import { discovery } from '../server/wikitcg-discovery.js';
import { exchange, gameEnvironment } from '../server/wikitcg.js';

export default function handler(req, res) {
  if(req.query.op==='discovery')return discovery(req,res,gameEnvironment(req));
  if(req.query.op==='press')return newspaper(req,res,gameEnvironment(req));
  return exchange(req, res, req.query.op === 'save', gameEnvironment(req));
}
