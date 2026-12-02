import { useEffect, type ComponentType } from 'react';

import type { InterfaceStyle } from '../domain/shell';
import { useSettings } from '../hooks/useSettings';
import { iconPalette, setWindowIcon } from '../services/app-icon';
import { CurseUsersShell } from './shell/CurseUsersShell';
import { CursesShell } from './shell/CursesShell';
import { DeltaforceShell } from './shell/DeltaforceShell';
import { JujutsuShell } from './shell/JujutsuShell';
import { NeutralShell } from './shell/NeutralShell';
import type { ShellProps } from './shell/props';
import { SorcerersShell } from './shell/SorcerersShell';
import { UnPactShell } from './shell/UnPactShell';

/**
 * Indexing by `InterfaceStyle` is the check: add an interface to `domain/shell.ts` without a
 * shell here and this stops compiling, rather than the setting quietly drawing nothing.
 */
const SHELLS: Record<InterfaceStyle, ComponentType<ShellProps>> = {
  jujutsu: JujutsuShell,
  sorcerers: SorcerersShell,
  'curse-users': CurseUsersShell,
  curses: CursesShell,
  'un-pact': UnPactShell,
  deltaforce: DeltaforceShell,
  neutral: NeutralShell,
};

/** The frame round every page, whichever interface it is. The one door, so no page imports a shell. */
export function AppShell(props: ShellProps) {
  const { settings } = useSettings();
  const { style } = settings.shell;
  const Shell = SHELLS[style];

  // The window's icon follows the interface, in the theme's colours (services/app-icon.ts).
  const { seed } = settings.theme;
  const { highContrast } = settings.appearance;
  useEffect(() => {
    void setWindowIcon(style, iconPalette(seed, highContrast));
  }, [style, seed, highContrast]);

  return <Shell {...props} />;
}
