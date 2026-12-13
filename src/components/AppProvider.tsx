"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { ProfileRecord, SiteRecord, UserRole, ViewMode } from "@/lib/types";

interface AppContextValue {
  profile: ProfileRecord | null;
  role: UserRole;
  authenticated: boolean;
  authLoading: boolean;
  sites: SiteRecord[];
  activeSiteId: string;
  activeSite: SiteRecord | null;
  setActiveSiteId: (id: string) => void;
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
  refreshSites: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AppContext = createContext<AppContextValue>({
  profile: null,
  role: "client",
  authenticated: false,
  authLoading: true,
  sites: [],
  activeSiteId: "",
  activeSite: null,
  setActiveSiteId: () => {},
  viewMode: "cliente",
  setViewMode: () => {},
  refreshSites: async () => {},
  signOut: async () => {},
});

export function AppProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [profile, setProfile] = useState<ProfileRecord | null>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [sites, setSites] = useState<SiteRecord[]>([]);
  const [activeSiteId, setActiveSiteIdState] = useState<string>("");
  const [viewMode, setViewModeState] = useState<ViewMode>("estrategica");

  const refreshSites = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        configured: boolean;
        authenticated: boolean;
        profile: ProfileRecord | null;
        sites: SiteRecord[];
      };

      setAuthenticated(Boolean(data.authenticated));
      setProfile(data.profile ?? null);

      const loadedSites = Array.isArray(data.sites) ? data.sites : [];
      setSites(loadedSites);

      if (data.profile?.role === "client") {
        setViewModeState("cliente");
      } else if (data.profile?.role === "admin") {
        const savedMode = window.localStorage.getItem("mch_view_mode");
        if (savedMode === "cliente" || savedMode === "estrategica") {
          setViewModeState(savedMode);
        } else {
          setViewModeState("estrategica");
        }
      }

      if (loadedSites.length > 0) {
        const savedSite = window.localStorage.getItem("mch_site_id") || "";
        const match = loadedSites.find((s) => s.id === savedSite);
        const resolvedId = match ? match.id : loadedSites[0].id;
        setActiveSiteIdState(resolvedId);
        window.localStorage.setItem("mch_site_id", resolvedId);
      } else {
        setActiveSiteIdState("");
      }
    } catch {
      // ignore initial fetch error
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    if (pathname === "/login") {
      setAuthLoading(false);
      return;
    }
    void refreshSites();
  }, [pathname, refreshSites]);

  const role: UserRole = profile?.role === "admin" ? "admin" : "client";

  const setActiveSiteId = useCallback((id: string) => {
    setActiveSiteIdState(id);
    window.localStorage.setItem("mch_site_id", id);
  }, []);

  const setViewMode = useCallback(
    (mode: ViewMode) => {
      if (role === "client") {
        setViewModeState("cliente");
        return;
      }
      setViewModeState(mode);
      window.localStorage.setItem("mch_view_mode", mode);
    },
    [role]
  );

  const signOut = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      setProfile(null);
      setAuthenticated(false);
      setSites([]);
      setActiveSiteIdState("");
      window.localStorage.removeItem("mch_site_id");
      router.push("/login");
      router.refresh();
    }
  }, [router]);

  const activeSite = sites.find((s) => s.id === activeSiteId) ?? sites[0] ?? null;
  const effectiveViewMode: ViewMode = role === "client" ? "cliente" : viewMode;

  return (
    <AppContext.Provider
      value={{
        profile,
        role,
        authenticated,
        authLoading,
        sites,
        activeSiteId: activeSite?.id ?? activeSiteId,
        activeSite,
        setActiveSiteId,
        viewMode: effectiveViewMode,
        setViewMode,
        refreshSites,
        signOut,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  return useContext(AppContext);
}
