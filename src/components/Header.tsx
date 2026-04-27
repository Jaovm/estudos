import { Link } from "@tanstack/react-router";
import { Moon, Sun, Brain, Settings } from "lucide-react";
import { useTheme } from "@/hooks/useTheme";

const tabs = [
  { to: "/dashboard", label: "Dashboard" },
  { to: "/disciplinas", label: "Disciplinas" },
  { to: "/estudar", label: "Estudar" },
  { to: "/revisoes", label: "Revisões" },
  { to: "/analise", label: "Análise" },
] as const;

export function Header() {
  const { theme, toggle } = useTheme();
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-md">
      {/* Layout em coluna no mobile (logo+ações na linha 1, tabs roláveis na linha 2),
          mantém uma única linha no desktop. */}
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-2 sm:h-14 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:py-0">
        <div className="flex items-center justify-between gap-2 sm:contents">
          <Link to="/dashboard" className="flex items-center gap-2 text-foreground">
            <span className="grid h-8 w-8 place-items-center rounded-md bg-primary/10 text-primary">
              <Brain className="h-4 w-4" />
            </span>
            <span className="text-sm font-semibold tracking-tight">Painel de Estudos</span>
          </Link>

          {/* Ações: configurações + tema. Ficam juntas à direita no mobile e no desktop. */}
          <div className="flex items-center gap-1.5 sm:order-3">
            <Link
              to="/configuracoes"
              aria-label="Configurações"
              activeProps={{ className: "bg-accent text-accent-foreground border-accent" }}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-border text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <Settings className="h-4 w-4" />
            </Link>
            <button
              onClick={toggle}
              aria-label="Alternar tema"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-border text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* nav rolável horizontal em mobile, sem scrollbar visível */}
        <nav className="-mx-4 overflow-x-auto px-4 scrollbar-none sm:mx-0 sm:overflow-visible sm:px-0 sm:order-2" style={{ scrollbarWidth: "none" }}>
          <div className="inline-flex w-max items-center gap-1 rounded-full border border-border bg-card p-1">
            {tabs.map((t) => (
              <Link
                key={t.to}
                to={t.to}
                activeProps={{ className: "bg-primary text-primary-foreground shadow-sm" }}
                inactiveProps={{ className: "text-muted-foreground hover:text-foreground" }}
                className="whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-colors sm:px-4"
              >
                {t.label}
              </Link>
            ))}
          </div>
        </nav>
      </div>
    </header>
  );
}
