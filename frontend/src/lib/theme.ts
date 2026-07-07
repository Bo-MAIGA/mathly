// Application du theme clair/sombre (persiste en localStorage, applique via data-theme)
export type Theme = "clair" | "sombre";

export function appliquerTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem("mathly_theme", theme);
}

export function restaurerTheme(): void {
  const theme = (localStorage.getItem("mathly_theme") as Theme) || "clair";
  document.documentElement.dataset.theme = theme;
}
