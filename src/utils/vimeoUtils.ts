export function isVimeoLink(url = ''): boolean {
  return url.toLowerCase().trim().includes('vimeo.com');
}

export function getVimeoId(url = ''): string {
  try {
    const clean = url.trim();
    const lower = clean.toLowerCase();
    if (!clean) return '';
    if (lower.includes('player.vimeo.com/video/')) {
      const part = clean.split(/\/video\//i)[1];
      if (!part) return '';
      const segment = part.split('?')[0].split('&')[0].split('/')[0];
      return /^\d+$/.test(segment) ? segment : '';
    }
    if (lower.includes('vimeo.com/')) {
      const part = clean.split(/vimeo\.com\//i)[1];
      if (!part) return '';
      const segment = part.split('?')[0].split('#')[0].split('/')[0];
      return /^\d+$/.test(segment) ? segment : '';
    }
    return '';
  } catch {
    return '';
  }
}
