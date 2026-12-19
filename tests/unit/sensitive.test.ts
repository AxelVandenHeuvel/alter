import { describe, expect, it } from 'vitest';
import { aiRisk, isSensitiveHost } from '../../src/lib/sensitive';

describe('isSensitiveHost', () => {
  it.each(['mail.google.com', 'accounts.google.com', 'www.paypal.com', 'online.citibank.com', 'my.1password.com', 'www.irs.gov', 'secure.bankofamerica.com'])(
    'blocks scripts on %s',
    (host) => expect(isSensitiveHost(host)).toBe(true),
  );

  it.each(['www.youtube.com', 'news.ycombinator.com', 'github.com', 'www.reddit.com', 'gmail-tips.example.com'])(
    'allows scripts on %s',
    (host) => expect(isSensitiveHost(host)).toBe(false),
  );
});

describe('AI page policy', () => {
  it.each([
    'https://secure.chase.com/', 'https://MYCHART.example.org./', 'https://auth.example.com/',
    'https://www.1password.com/', 'https://pass.proton.me/', 'https://mail.google.com/login',
    'https://example.org/#/signin', 'https://app.example.org/oauth2/authorize',
  ])('blocks %s including authentication inside mail', (url) => expect(aiRisk(url)).toBe('blocked'));

  it.each(['https://app.slack.com/', 'https://mail.google.com/', 'https://www.instagram.com/direct/inbox/',
    'https://www.linkedin.com/messaging/', 'https://x.com/messages/42', 'https://discord.com/channels/@me',
  ])('requires acknowledgement on %s', (url) => expect(aiRisk(url)).toBe('warn'));

  it.each(['https://github.com/', 'https://chase.com.example.org/', 'https://www.linkedin.com/feed/'])(
    'keeps AI available on %s', (url) => expect(aiRisk(url)).toBe('normal'),
  );
});
