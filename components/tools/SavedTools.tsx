"use client";

import { useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { Star } from "lucide-react";
import { getToolsByIds } from "@/data/tools";
import { Button } from "@/components/ui/Button";

const keys = { favorites: "alilu:favorite-tools", recent: "alilu:recent-tools" };
const changed = "alilu:tool-lists";
const empty = "[]";

function read(key: string) {
  try {
    return localStorage.getItem(key) ?? empty;
  } catch {
    return empty;
  }
}

function parse(raw: string): string[] {
  try {
    const ids: unknown = JSON.parse(raw);
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function write(key: string, ids: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(ids));
    window.dispatchEvent(new Event(changed));
  } catch {
    // The tools still work when the browser blocks local storage.
  }
}

function subscribe(listener: () => void) {
  window.addEventListener(changed, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(changed, listener);
    window.removeEventListener("storage", listener);
  };
}

function useToolIds(list: keyof typeof keys) {
  const snapshot = useSyncExternalStore(subscribe, () => read(keys[list]), () => empty);
  return parse(snapshot);
}

export function FavoriteToolButton({ toolId }: { toolId: string }) {
  const favorite = useToolIds("favorites").includes(toolId);
  useEffect(() => {
    const ids = parse(read(keys.recent));
    if (ids[0] !== toolId) write(keys.recent, [toolId, ...ids.filter((id) => id !== toolId)].slice(0, 8));
  }, [toolId]);

  return (
    <Button type="button" variant="secondary" aria-pressed={favorite} onClick={() => {
      const ids = parse(read(keys.favorites));
      write(keys.favorites, ids.includes(toolId) ? ids.filter((id) => id !== toolId) : [toolId, ...ids]);
    }}>
      <Star className={`size-4 ${favorite ? "fill-current" : ""}`} aria-hidden />
      {favorite ? "Remover dos favoritos" : "Favoritar ferramenta"}
    </Button>
  );
}

export function SavedTools() {
  const favorites = getToolsByIds(useToolIds("favorites"));
  const recent = getToolsByIds(useToolIds("recent"));
  if (!favorites.length && !recent.length) return null;

  return (
    <div className="space-y-4">
      {([["Ferramentas favoritas", favorites], ["Ferramentas recentes", recent]] as const).map(([title, tools]) => (
        tools.length > 0 && <section key={title}>
          <h2 className="mb-2 text-sm font-semibold text-zinc-900">{title}</h2>
          <ul className="flex flex-wrap gap-2">
            {tools.map((tool) => (
              <li key={tool.id}>
                <Link className="inline-flex min-h-11 items-center rounded-lg bg-brand-primary-soft px-3 text-sm font-medium text-brand-primary-dark hover:underline"
                  href={`/utilitarios/${tool.category}/${tool.slug}`}>{tool.shortName}</Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
