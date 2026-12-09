import { createContext } from 'react';
import type { ShellState } from './types';

/** Context object lives in its own file so shellContext.tsx (which exports the
 *  provider component) satisfies react-refresh/only-export-components. */
export interface ShellContextValue extends ShellState {
  refresh: () => Promise<void>;
}

export const ShellContext = createContext<ShellContextValue | null>(null);
