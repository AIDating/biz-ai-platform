export type OwnerChatMessage = { id: string; role: string; content: string; createdAt: string };

function isOwnerRole(role: string) {
  return role === "owner" || role === "user" || role === "visitor";
}

function isOptimistic(id: string) {
  return id.startsWith("optimistic-");
}

/** Keep in-flight local turns when a late history response arrives. */
export function mergeOwnerChatHistory(loaded: OwnerChatMessage[], current: OwnerChatMessage[]) {
  const persisted = current.filter((row) => !isOptimistic(row.id));
  const persistedIds = new Set(persisted.map((row) => row.id));
  const loadedIds = new Set(loaded.map((row) => row.id));
  const extras = persisted.filter((row) => !loadedIds.has(row.id));
  const next = [...loaded, ...extras];
  const nextIds = new Set(next.map((row) => row.id));

  for (const optimistic of current.filter((row) => isOptimistic(row.id))) {
    const alreadyPersisted = loaded.some(
      (row) =>
        isOwnerRole(row.role) &&
        row.content === optimistic.content &&
        !persistedIds.has(row.id) &&
        row.createdAt >= optimistic.createdAt,
    );
    if (!alreadyPersisted && !nextIds.has(optimistic.id)) {
      next.push(optimistic);
      nextIds.add(optimistic.id);
    }
  }

  return next;
}

export function appendOwnerChatMessages(current: OwnerChatMessage[], incoming: Array<OwnerChatMessage | null | undefined>) {
  const ids = new Set(current.map((row) => row.id));
  const next = [...current];
  for (const row of incoming) {
    if (!row?.id || ids.has(row.id)) continue;
    ids.add(row.id);
    next.push(row);
  }
  return next;
}
