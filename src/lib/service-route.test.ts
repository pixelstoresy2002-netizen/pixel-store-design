import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

import { normalizeServiceRouteIdentifier } from './service-route.ts';

test('service route identifiers reject missing or malformed values before lookup', () => {
  assert.equal(normalizeServiceRouteIdentifier(undefined), undefined);
  assert.equal(normalizeServiceRouteIdentifier(''), undefined);
  assert.equal(normalizeServiceRouteIdentifier('%E0%A4%A'), undefined);
  assert.equal(normalizeServiceRouteIdentifier('Cooling-Solutions'), 'cooling-solutions');
  assert.equal(normalizeServiceRouteIdentifier('service-cooling'), 'service-cooling');
});

test('service links use the public slug while selection keeps the internal ID', () => {
  const directory = readFileSync(new URL('../components/storefront/ServicesPage.tsx', import.meta.url), 'utf8');
  const listing = readFileSync(new URL('../app/services/page.tsx', import.meta.url), 'utf8');
  const detail = readFileSync(new URL('../app/services/[serviceId]/ServiceDetailClient.tsx', import.meta.url), 'utf8');
  assert.match(directory, /<Link[\s\S]*?href=\{`\/services\/\$\{encodeURIComponent\(srv\.slug\)\}`\}/u);
  assert.match(directory, /activeServices\.find\(\(s\) => s\.id === selectedServiceId\)/u);
  for (const component of [listing, detail]) {
    assert.match(component, /services\.find\(\(item\) => item\.id === (?:srvId|nextServiceId)\)/u);
    assert.match(component, /encodeURIComponent\(service\.slug\)/u);
  }
});
