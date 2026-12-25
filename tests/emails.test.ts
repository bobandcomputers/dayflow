import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { authEmails } from '../supabase/emails.ts';

test('each account email links directly to the one-time Supabase URL', () => {
  const emails = authEmails();
  assert.deepEqual(emails.map(email => email.id), ['confirmation', 'recovery', 'email_change']);
  for (const { id, subject, html } of emails) {
    assert.match(subject, /Dayflow/);
    assert.deepEqual(html.match(/href="[^"]*"/g), ['href="{{ .ConfirmationURL }}"']);
    assert.equal(html.includes('{{ .NewEmail }}'), id === 'email_change');
    assert.doesNotMatch(html, /{{\s*\.(?:Token|Data|RedirectTo)/);
    assert.match(html, /src="{{ \.SiteURL }}\/email\/mark\.png"/);
  }
});

test('email artwork uses public HTTPS assets without query parameters', () => {
  assert.throws(() => authEmails('http://example.org'), /HTTPS/);
  for (const { html } of authEmails('https://planner.example.org/?test=1')) {
    const images = Array.from(html.matchAll(/src="([^"]+)"/g), match => new URL(match[1]));
    assert.equal(images.length, 2);
    for (const image of images) {
      assert.equal(image.origin, 'https://planner.example.org');
      assert.equal(image.search, '');
      assert.ok(existsSync(new URL(`../public${image.pathname}`, import.meta.url)));
    }
  }
});
