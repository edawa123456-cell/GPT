// Only use for HTML text, not for constructing URLs or email headers.
const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => entities[char]);
}

export function subjectName(value) {
  return value.replace(/[\p{Cc}\u2028\u2029]+/gu, ' ').trim().slice(0, 100);
}
