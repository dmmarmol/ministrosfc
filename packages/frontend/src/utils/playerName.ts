interface NamedPlayer {
  firstName: string;
  lastName?: string | null;
  nickname?: string | null;
}

/** `First "Nick" Last`; the nickname and the last name are left out when missing. */
export function formatPlayerDisplayName(player: NamedPlayer): string {
  const nickname = player.nickname?.trim();
  return [
    player.firstName?.trim(),
    nickname ? `"${nickname}"` : "",
    player.lastName?.trim(),
  ]
    .filter(Boolean)
    .join(" ");
}

/** A name field that is blank or just "-" has no value. */
export function playerNameValue(value: string | null | undefined): string {
  const trimmed = value?.trim() ?? "";
  return trimmed === "-" ? "" : trimmed;
}

/**
 * Title and subtitle of a player row in the ranked lists (the subtitle sits
 * next to the position label). Without a last name the first name takes the
 * title and the nickname, when there is one, takes the subtitle. A field that
 * is blank or "-" counts as missing.
 */
export function rankedPlayerLabels(player: NamedPlayer): {
  title: string;
  subtitle: string | undefined;
} {
  const firstName = playerNameValue(player.firstName);
  const lastName = playerNameValue(player.lastName);
  const nickname = playerNameValue(player.nickname);
  if (lastName) return { title: lastName, subtitle: firstName || undefined };
  return { title: firstName, subtitle: nickname ? `“${nickname}”` : undefined };
}
