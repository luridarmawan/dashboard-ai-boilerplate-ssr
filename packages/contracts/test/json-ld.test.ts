import { describe, expect, test } from 'bun:test';
import { jsonLd } from '../src/json-ld.ts';

describe('jsonLd', () => {
  test('produces valid JSON for a plain object', () => {
    expect(JSON.parse(jsonLd({ a: 1 }))).toEqual({ a: 1 });
  });

  test('escapes < so a value cannot end the script element early', () => {
    const out = jsonLd({ name: '</script><img src=x onerror=alert(1)>' });
    expect(out).not.toContain('<');
    expect(out).not.toContain('>');
    expect(out).toContain('\\u003c/script\\u003e');
    // The escape decodes back to the original value.
    expect(JSON.parse(out)).toEqual({ name: '</script><img src=x onerror=alert(1)>' });
  });

  test('escapes inside nested structures too', () => {
    const out = jsonLd({ a: [{ b: '<!--' }] });
    expect(out).not.toContain('<');
    expect(JSON.parse(out)).toEqual({ a: [{ b: '<!--' }] });
  });
});
