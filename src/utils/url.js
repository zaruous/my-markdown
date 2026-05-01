export function encodeToURL(md) {
  try {
    const compressed = btoa(unescape(encodeURIComponent(md)));
    history.replaceState(null, '', '#md=' + compressed);
  } catch {}
}

export function decodeFromURL() {
  const hash = location.hash;
  if (!hash.startsWith('#md=')) return null;
  try {
    return decodeURIComponent(escape(atob(hash.slice(4))));
  } catch {
    return null;
  }
}
