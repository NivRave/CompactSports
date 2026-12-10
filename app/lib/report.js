// B2 to B5: a problem report, put together on the device. The app sends nothing: it builds a draft the
// reporter sees in full and sends from their own mail app or GitHub account. Pure functions, tested in Node.

export const contactEmail = c => (c.email?.length === 2 ? c.email.join('@') : null);

// The lines of the details block. Labels and values stay in English, so the owner can always read them.
export function reportDetails(e) {
  return [`App: ${e.app || 'unknown'}`, `Page: ${e.page}`];
}
