import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { SafeMarkdown } from './markdown';

describe('SafeMarkdown', () => {
  it('renders raw HTML as escaped text rather than executable markup', () => {
    const html = renderToStaticMarkup(<SafeMarkdown content={'<script>alert(1)</script>'} />);
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<script>');
  });
  it('renders only HTTPS links as anchors and adds safe target attributes', () => {
    const html = renderToStaticMarkup(<SafeMarkdown content={'[Hotel](https://hotelnearby.example) [Unsafe](javascript:alert(1))'} />);
    expect(html).toContain('href="https://hotelnearby.example"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).not.toContain('href="javascript:');
  });
});
