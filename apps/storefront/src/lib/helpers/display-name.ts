/** "Under 10 pounds" reads better as "Under £10". Category names come from the database. */
export const categoryDisplayName = (name: string) =>
  name.replace(/\b(under|over|from)\s+(\d[\d,]*)\s+pounds?\b/gi, (_m, word: string, n: string) => `${word} £${n}`);
