// Assistant IA de recommandation ouvert à tous les utilisateurs connectés (2026-12-10).
export function isAiAssistantAllowed(
  user: { id?: string | null; email?: string | null } | null | undefined,
): boolean {
  return !!user;
}
