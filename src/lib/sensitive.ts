/** Hostname matching is local. No browsing data goes to a reputation service. */
const BLOCKED = [
  // Identity and password managers
  'accounts.google.com', 'login.microsoftonline.com', 'login.live.com', 'appleid.apple.com', 'account.apple.com',
  'okta.com', 'auth0.com', 'onelogin.com', 'duosecurity.com', 'login.gov', 'id.me', 'microsoftonline.com',
  '1password.com', 'bitwarden.com', 'bitwarden.eu', 'lastpass.com', 'dashlane.com', 'keepersecurity.com',
  'nordpass.com', 'pass.proton.me', 'passwords.google.com', 'passwords.apple.com', 'roboform.com',
  // Payments, banking and investing
  'paypal.com', 'stripe.com', 'venmo.com', 'wise.com', 'revolut.com', 'chase.com', 'wellsfargo.com', 'bankofamerica.com',
  'citi.com', 'capitalone.com', 'americanexpress.com', 'discover.com', 'usbank.com', 'schwab.com', 'fidelity.com',
  'vanguard.com', 'robinhood.com', 'coinbase.com', 'kraken.com', 'binance.com', 'hsbc.com', 'barclays.co.uk', 'ing.com',
  'ally.com', 'sofi.com', 'chime.com', 'cash.app', 'navyfederal.org', 'usaa.com', 'pnc.com', 'td.com', 'truist.com',
  // Health records, care providers, pharmacies and insurance
  'mychart.com', 'epic.com', 'myhealthrecord.com', 'followmyhealth.com', 'athenahealth.com', 'healow.com',
  'myhealthonline.sutterhealth.org', 'kp.org', 'kaiserpermanente.org', 'mayoclinic.org', 'clevelandclinic.org',
  'patientgateway.massgeneralbrigham.org', 'nhs.uk', 'nhs.net', 'labcorp.com', 'questdiagnostics.com',
  'cvs.com', 'walgreens.com', 'uhc.com', 'aetna.com', 'cigna.com', 'bcbs.com', 'humana.com',
];

const COMMUNICATIONS = [
  'mail.google.com', 'gmail.com', 'outlook.live.com', 'outlook.office.com', 'outlook.office365.com', 'outlook.cloud.microsoft',
  'mail.yahoo.com', 'proton.me', 'protonmail.com', 'icloud.com', 'fastmail.com', 'mail.aol.com', 'mail.zoho.com',
  'tuta.com', 'tutanota.com', 'hey.com', 'mail.com', 'messenger.com', 'chat.google.com', 'messages.google.com',
  'discord.com', 'slack.com', 'teams.microsoft.com', 'teams.live.com', 'teams.cloud.microsoft', 'web.whatsapp.com',
  'web.telegram.org', 'web.snapchat.com', 'element.io', 'signal.org',
];

const SCRIPT_RESTRICTED = [
  'console.aws.amazon.com', 'portal.azure.com', 'console.cloud.google.com', 'admin.google.com',
];

const normalize = (host: string) => host.toLowerCase().replace(/\.+$/, '');
const matches = (host: string, domains: string[]) => domains.some((domain) => host === domain || host.endsWith('.' + domain));

function hostRisk(host: string) {
  if (matches(host, BLOCKED) || host.includes('bank') ||
      /(^|\.)(mychart\w*|patient-?portal|patients?|portalhealth|myhealth|health|healthcare|log-?in|sign-?in|accounts|sso|auth|passwords?)\./.test(host) ||
      host.endsWith('.health')) return 'blocked';
  if (matches(host, COMMUNICATIONS) || /(^|\.)(webmail|mail|inbox|messages|chat)\./.test(host)) return 'warn';
  return 'normal';
}

export type AiRisk = 'blocked' | 'warn' | 'normal';

export function aiRisk(url: string): AiRisk {
  let page: URL;
  try {
    page = new URL(url);
  } catch {
    return 'blocked';
  }
  if (!['http:', 'https:'].includes(page.protocol)) return 'blocked';
  const risk = hostRisk(normalize(page.hostname));
  const path = page.pathname + '/' + page.hash.replace(/^#!?/, '');
  if (/(?:^|\/)(?:log-?in|sign-?in|oauth2?|sso|auth|password|reset-password|mychart|patient-portal|online-banking)(?:\/|[?#]|$)/i.test(path)) return 'blocked';
  if (risk === 'blocked') return risk;
  if (/\/(?:messages?|messaging|inbox|direct|chats?|webmail|mail)(?:\/|[?#]|$)/i.test(path)) return 'warn';
  return risk;
}

/** Existing script and response-capture restrictions also cover government and admin sites. */
export function isSensitiveHost(hostname: string): boolean {
  const host = normalize(hostname);
  return hostRisk(host) !== 'normal' || /\.gov(\.[a-z]{2})?$/.test(host) || matches(host, SCRIPT_RESTRICTED);
}
