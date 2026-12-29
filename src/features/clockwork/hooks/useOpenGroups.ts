import React from 'react';

/** Which role groups are expanded. Until the person opens or closes one, only the first is open. */
export function useOpenGroups(names: string[]) {
  const [chosen, setChosen] = React.useState<Set<string> | null>(null);
  const defaultOpen = names.slice(0, 1);
  return {
    isOpen: (name: string) => (chosen ? chosen.has(name) : defaultOpen.includes(name)),
    toggle: (name: string) =>
      setChosen(current => {
        const next = new Set(current ?? defaultOpen);
        if (!next.delete(name)) next.add(name);
        return next;
      }),
    expandAll: () => setChosen(new Set(names)),
    collapseAll: () => setChosen(new Set()),
  };
}
