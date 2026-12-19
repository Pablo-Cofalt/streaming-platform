/** What the remote's (or phone's) Back does in the main sections: Inicio, Buscar, Perfil. */
export type BackAction =
  /** Buscar or Perfil: go to Inicio. */
  | "go-home"
  /** TV home with focus in the content: move focus to the sidebar. */
  | "focus-nav"
  /** TV home with focus already on the sidebar: ask "¿Salir de Mirá?". */
  | "confirm-exit"
  /** Phone home: let Android close the app, as it usually does. */
  | "system";

export function backAction(state: {
  pathname: string;
  tv: boolean;
  navFocused: boolean;
}): BackAction {
  if (state.pathname !== "/") return "go-home";
  if (!state.tv) return "system";
  return state.navFocused ? "confirm-exit" : "focus-nav";
}
