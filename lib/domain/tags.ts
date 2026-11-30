/** A friend tagged on a visit (2026-12-01): shown on the post, and whether they reposted it. */
export type VisitTag = {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  reposted: boolean;
};

/** "with Bilal", "with Bilal and Priya", "with Bilal, Priya and Sam", "... and 2 more". */
export function withNames(names: readonly string[]): string {
  const n = names.length;
  if (n === 0) return '';
  if (n === 1) return `with ${names[0]}`;
  if (n === 2) return `with ${names[0]} and ${names[1]}`;
  if (n === 3) return `with ${names[0]}, ${names[1]} and ${names[2]}`;
  return `with ${names[0]}, ${names[1]} and ${n - 2} more`;
}
