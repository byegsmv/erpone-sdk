// Development | By Gsmv | Elgun Gasimov |
import { type ErponeOptions, HttpClient } from './http.js';
import { Agents } from './resources/agents.js';
import { DepositActs, Subsidies } from './resources/agro.js';
import { Analytics } from './resources/analytics.js';
import { Assistant } from './resources/assistant.js';
import { Automation } from './resources/automation.js';
import { FormalDocuments } from './resources/formal-documents.js';
import { Inventory } from './resources/inventory.js';
import { StoreNetwork } from './resources/network.js';
import { Orders } from './resources/orders.js';
import { Invoices, Payments } from './resources/sales.js';
import { Signatures } from './resources/signatures.js';
import { Verification } from './resources/verification.js';

export class Erpone {
  readonly signatures: Signatures;
  readonly formalDocuments: FormalDocuments;
  readonly verification: Verification;
  readonly assistant: Assistant;
  readonly agents: Agents;
  readonly automation: Automation;
  readonly orders: Orders;
  readonly network: StoreNetwork;
  readonly subsidies: Subsidies;
  readonly depositActs: DepositActs;
  readonly analytics: Analytics;
  readonly inventory: Inventory;
  readonly invoices: Invoices;
  readonly payments: Payments;

  constructor(options: ErponeOptions = {}) {
    const http = new HttpClient(options);
    this.signatures = new Signatures(http);
    this.formalDocuments = new FormalDocuments(http);
    this.verification = new Verification(http);
    this.assistant = new Assistant(http);
    this.agents = new Agents(http);
    this.automation = new Automation(http);
    this.orders = new Orders(http);
    this.network = new StoreNetwork(http);
    this.subsidies = new Subsidies(http);
    this.depositActs = new DepositActs(http);
    this.analytics = new Analytics(http);
    this.inventory = new Inventory(http);
    this.invoices = new Invoices(http);
    this.payments = new Payments(http);
  }
}
