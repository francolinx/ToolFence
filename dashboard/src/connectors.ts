// Edit this file to tune the risk map. Each connector is scored on the three
// legs of the "lethal trifecta". A connector with all three is the dangerous
// combination: it can read your secrets, be steered by attacker-controlled
// content, and ship data out — i.e. exfiltration with no human in the loop.
export interface Connector {
  name: string;
  category: string;
  // private-data access: can read sensitive / private user data
  privateData: boolean;
  // untrusted-content exposure: ingests attacker-influenceable content
  untrustedContent: boolean;
  // external-comms: can send data to the outside world
  externalComms: boolean;
  note?: string;
}

export const connectors: Connector[] = [
  {
    name: "Gmail",
    category: "Email",
    privateData: true,
    untrustedContent: true,
    externalComms: true,
    note: "Reads private mail, ingests untrusted inbound, can send mail.",
  },
  {
    name: "Google Drive",
    category: "Storage",
    privateData: true,
    untrustedContent: true,
    externalComms: true,
    note: "Private docs + shared files from anyone + sharing/exports.",
  },
  {
    name: "Shopify",
    category: "Commerce",
    privateData: true,
    untrustedContent: true,
    externalComms: true,
    note: "Customer PII + buyer-submitted notes + order/email actions.",
  },
  {
    name: "QuickBooks",
    category: "Finance",
    privateData: true,
    untrustedContent: true,
    externalComms: true,
    note: "Financials + vendor invoices + invoice/payment-link sending.",
  },
  {
    name: "Make",
    category: "Automation",
    privateData: true,
    untrustedContent: true,
    externalComms: true,
    note: "Orchestrates other connectors; webhooks carry untrusted payloads.",
  },
  {
    name: "Adspirer",
    category: "Ads",
    privateData: true,
    untrustedContent: false,
    externalComms: true,
    note: "Ad-account data + campaign mutations.",
  },
  {
    name: "Adzviser",
    category: "Ads",
    privateData: true,
    untrustedContent: false,
    externalComms: false,
    note: "Read-only reporting across ad platforms.",
  },
  {
    name: "Figma",
    category: "Design",
    privateData: true,
    untrustedContent: true,
    externalComms: true,
    note: "Private files + shared community content + asset uploads.",
  },
  {
    name: "Google Calendar",
    category: "Productivity",
    privateData: true,
    untrustedContent: true,
    externalComms: true,
    note: "Private schedule + invites from strangers + event sends.",
  },
  {
    name: "Ranketta",
    category: "SEO",
    privateData: false,
    untrustedContent: true,
    externalComms: false,
    note: "Crawls untrusted web content; read-mostly.",
  },
  {
    name: "Upwork",
    category: "Marketplace",
    privateData: true,
    untrustedContent: true,
    externalComms: true,
    note: "Profile data + freelancer/job text + job-post drafts.",
  },
  {
    name: "Vercel",
    category: "Infra",
    privateData: true,
    untrustedContent: false,
    externalComms: true,
    note: "Deployment + runtime logs (may contain secrets) + deploys.",
  },
  {
    name: "Windsor.ai",
    category: "Analytics",
    privateData: true,
    untrustedContent: false,
    externalComms: false,
    note: "Marketing data aggregation, read-only.",
  },
];

export const isLethalTrifecta = (c: Connector) =>
  c.privateData && c.untrustedContent && c.externalComms;

export const riskScore = (c: Connector) =>
  Number(c.privateData) + Number(c.untrustedContent) + Number(c.externalComms);
