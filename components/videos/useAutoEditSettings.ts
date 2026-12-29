"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AutoEditSettingsError,
  deleteAutoEditLogoFile,
  loadAutoEdit,
  restoreAutoEdit,
  saveAutoEdit,
  saveAutoEditLogoFile,
} from "@/lib/videos/auto-edit/auto-edit-client";
import { defaultAutoEditSettings, MAX_LOGO_BYTES, type AutoEditSettings } from "@/lib/videos/auto-edit/auto-edit-config";

const SAVE_DELAY_MS = 600;

/** guest: sem login, as configurações valem só até a página ser fechada. */
export type AutoEditStatus = "loading" | "guest" | "ready" | "error";

export interface AutoEditSaveState {
  state: "idle" | "saving" | "saved" | "error";
  message?: string;
  needsLogin?: boolean;
}

/**
 * Configurações de edição automática e logotipo do usuário. Toda alteração
 * é gravada sozinha no banco, uma de cada vez e na ordem em que foi feita.
 */
export function useAutoEditSettings() {
  const [status, setStatus] = useState<AutoEditStatus>("loading");
  const [settings, setSettings] = useState<AutoEditSettings>(defaultAutoEditSettings);
  const [logo, setLogo] = useState<{ file: File; url: string }>();
  const [save, setSave] = useState<AutoEditSaveState>({ state: "idle" });
  const [attempt, setAttempt] = useState(0);
  const pending = useRef<AutoEditSettings | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const queue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let current = true;
    loadAutoEdit().then((loaded) => {
      if (!current) return;
      setSettings(loaded.settings);
      setLogo(loaded.logo && { file: loaded.logo, url: URL.createObjectURL(loaded.logo) });
      setStatus(loaded.authenticated ? "ready" : "guest");
    }, () => { if (current) setStatus("error"); });
    return () => { current = false; };
  }, [attempt]);

  useEffect(() => () => { if (logo) URL.revokeObjectURL(logo.url); }, [logo]);

  const persist = useCallback((task: () => Promise<void>) => {
    setSave({ state: "saving" });
    const result = queue.current.then(task);
    const settled = result.then(
      () => { if (queue.current === settled) setSave({ state: "saved" }); },
      (error: unknown) => setSave({
        state: "error",
        message: error instanceof AutoEditSettingsError ? error.message : "Não foi possível salvar. Verifique sua conexão e altere novamente.",
        needsLogin: error instanceof AutoEditSettingsError && error.needsLogin,
      }),
    );
    queue.current = settled;
  }, []);

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const next = pending.current;
    pending.current = null;
    if (next) persist(() => saveAutoEdit(next));
  }, [persist]);

  useEffect(() => {
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [flush]);

  function update(change: Partial<AutoEditSettings>) {
    const next = { ...settings, ...change };
    setSettings(next);
    if (status !== "ready") return;
    pending.current = next;
    setSave({ state: "saving" });
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_DELAY_MS);
  }

  function changeLogo(file?: File) {
    setLogo(file && { file, url: URL.createObjectURL(file) });
    if (status !== "ready") return;
    if (file && file.size > MAX_LOGO_BYTES) {
      setSave({ state: "error", message: "Este logo vale só para agora: para ficar salvo, use uma imagem de até 4 MB." });
      return;
    }
    persist(() => file ? saveAutoEditLogoFile(file) : deleteAutoEditLogoFile());
  }

  function restore() {
    clearTimeout(timer.current);
    pending.current = null;
    setSettings(defaultAutoEditSettings);
    setLogo(undefined);
    if (status === "ready") persist(restoreAutoEdit);
  }

  function reload() {
    setStatus("loading");
    setAttempt((previous) => previous + 1);
  }

  return { status, settings, logoUrl: logo?.url, save, update, changeLogo, restore, reload };
}
