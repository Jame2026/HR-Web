const ownerSeparator = '--';
const nameCharacters = /^[\p{L}\p{M}\p{N}-]+$/u;

/** Profile photos uploaded before the public/photos layout used "<name>--<userId>" or "<userId>" folders. */
export function isLegacyAvatarOwnerFolder(folder: string | undefined, userId: string) {
  if (folder === userId) return true;
  const suffix = `${ownerSeparator}${userId}`;
  return !!folder?.endsWith(suffix) && nameCharacters.test(folder.slice(0, -suffix.length));
}
