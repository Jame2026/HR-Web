export type RenderHeaderAction = (label: string, onClick: () => void, disabled?: boolean, id?: string) => React.ReactNode;

/** Runs a save, shows `message`, reloads settings and closes the open editor; resolves false when it failed. */
export type SaveAction = (action: () => Promise<unknown>, message: string, onSaved?: () => void) => Promise<boolean>;

/** Asks `question` first, then runs the delete like a save. */
export type RemoveAction = (action: () => Promise<unknown>, question: string, message: string) => Promise<void>;
