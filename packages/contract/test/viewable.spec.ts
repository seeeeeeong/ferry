import { describe, expect, it } from 'vitest';

import { viewableType } from '../src/viewable.js';

describe('viewableType', () => {
  it('names the type a browser can show for documents, pictures, video and text', () => {
    expect(viewableType('보고서.pdf')).toBe('application/pdf');
    expect(viewableType('IMG_0001.JPG')).toBe('image/jpeg');
    expect(viewableType('clip.mp4')).toBe('video/mp4');
    expect(viewableType('notes.txt')).toBe('text/plain; charset=utf-8');
  });

  it('never lets a file that could run script open in the page', () => {
    expect(viewableType('page.html')).toBeUndefined();
    expect(viewableType('logo.svg')).toBeUndefined();
    expect(viewableType('report.pdf.html')).toBeUndefined();
  });

  it('leaves files without a known extension to download', () => {
    expect(viewableType('archive.zip')).toBeUndefined();
    expect(viewableType('README')).toBeUndefined();
    expect(viewableType('.pdf')).toBeUndefined();
  });
});
