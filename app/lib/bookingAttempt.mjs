// One random identifier per form, retained only until "Start another".
// The server distinguishes edited details from retries with the same ID.
export function attemptId(attempt) {
  if (!attempt.current.id) {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    attempt.current.id = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  }
  return attempt.current.id;
}
