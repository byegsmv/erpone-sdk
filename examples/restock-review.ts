// Development | By Gsmv | Elgun Gasimov |
import { Erpone } from '../src/index.js';

const erp = new Erpone({ apiKey: process.env.ERPONE_API_KEY });

const { items } = await erp.analytics.stockOut({ limit: 20 });
console.table(items.filter(i => i.status === 'CRITICAL' || i.status === 'OUT_OF_STOCK').map(i => ({ name: i.name, onHand: i.onHand, runOut: i.runOutDate })));

for (const proposal of await erp.agents.proposals()) {
  console.log(proposal.id, proposal.type, proposal.payload);
}
