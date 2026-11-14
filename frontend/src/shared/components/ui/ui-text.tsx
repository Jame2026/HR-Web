import { useUiText } from '@/hooks/useUiText';

/** Reactive text for JSX defined outside a function component (for example route metadata). */
export function AppUiText({ text }: { text: string }) {
  const tx = useUiText();
  return <>{tx(text)}</>;
}
