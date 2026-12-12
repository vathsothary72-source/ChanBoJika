import React, { createContext, useContext, useEffect, useState } from "react";
import { LocalAiEndpointsConfig } from "../types";
import { GtpcProductItem } from "../data/gtpcCatalog";
import { DEFAULT_LOCAL_AI_ENDPOINTS } from "./localAiClient";

const STORAGE_OWNER_PIN_HASH = "jk_owner_pin_hash_v1";
const SESSION_OWNER_UNLOCKED = "jk_owner_unlocked_v1";
const STORAGE_SHOW_DEV_TOOLS = "jk_owner_show_dev_tools_v1";
const STORAGE_GTPC_ADMIN_CHAT_ID = "jk_gtpc_admin_chat_id_v1";
const STORAGE_GTPC_BOT_HANDLE = "jk_gtpc_bot_handle_v1";
const STORAGE_LOCAL_ENDPOINTS = "jk_local_ai_endpoints_v1";
export const STORAGE_CUSTOM_GTPC_KEY = "jk_gtpc_custom_items_v1";

async function hashOwnerPin(pin: string): Promise<string> {
  const normalized = `jk-owner:${pin.trim()}`;
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const encoded = new TextEncoder().encode(normalized);
    const buf = await crypto.subtle.digest("SHA-256", encoded);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  let h = 5381;
  for (let i = 0; i < normalized.length; i++) {
    h = (h * 33) ^ normalized.charCodeAt(i);
  }
  return `fallback-${(h >>> 0).toString(16)}`;
}

export function loadStoredGtpcCustomItems(): GtpcProductItem[] {
  try {
    const saved = localStorage.getItem(STORAGE_CUSTOM_GTPC_KEY);
    return saved ? (JSON.parse(saved) as GtpcProductItem[]) : [];
  } catch {
    return [];
  }
}

export function saveStoredGtpcCustomItems(items: GtpcProductItem[]) {
  try {
    localStorage.setItem(STORAGE_CUSTOM_GTPC_KEY, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent("jk-gtpc-catalog-sync", { detail: items }));
  } catch {
    // Ignore storage quota errors
  }
}

export function parseWhatsappCatalogBlocks(rawText: string): GtpcProductItem[] {
  const normalized = rawText.replace(/\[[^\]]+\]\s*[^:\n]+:\s*/g, "").trim();
  const blocks = normalized
    .split(/(?=GTPC-\d+)/gi)
    .map((b) => b.trim())
    .filter(Boolean);

  const parsed: GtpcProductItem[] = [];
  for (const block of blocks) {
    const lines = block
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) continue;

    const codeMatch = lines[0].match(/(GTPC-\d+)/i);
    if (!codeMatch) continue;
    const code = codeMatch[1].toUpperCase();
    const title = lines[1] || code;
    const materials = lines[2] || "ដែកទីបជ្រុង / ដែកស័ង្កសី";
    const process = lines[3] || "ផ្សារឡាស៊ែរ និងបាញ់ថ្នាំពណ៌ចំហុយ";
    const description = lines.slice(4).join(" ") || title;
    const is20 = /២០\s*ឆ្នាំ|20\s*ឆ្នាំ|20\s*years?/i.test(block);
    const priceMatch = block.match(/\$\d+(?:\.\d+)?(?:\/[a-zA-Z0-9²\u1780-\u17FF]+)?/);
    const unitNumMatch = priceMatch ? priceMatch[0].match(/\$(\d+(?:\.\d+)?)/) : null;

    parsed.push({
      code,
      title,
      materials,
      process,
      description,
      warrantyYears: is20 ? 20 : 10,
      priceLabel: priceMatch ? priceMatch[0] : undefined,
      unitPriceUsd: unitNumMatch ? Number(unitNumMatch[1]) : undefined,
      unitType: priceMatch && /m²|m2/i.test(priceMatch[0]) ? "m2" : "set",
      category: /bot|telegram|ស្វ័យប្រវត្តិ/i.test(block)
        ? "automation"
        : /ទ្វារ|gate|door/i.test(block)
        ? "gate_door"
        : "railing"
    });
  }
  return parsed;
}

export function loadStoredLocalAiEndpoints(): LocalAiEndpointsConfig {
  try {
    const raw = localStorage.getItem(STORAGE_LOCAL_ENDPOINTS);
    if (raw) {
      return { ...DEFAULT_LOCAL_AI_ENDPOINTS, ...(JSON.parse(raw) as Partial<LocalAiEndpointsConfig>) };
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_LOCAL_AI_ENDPOINTS };
}

export function saveStoredLocalAiEndpoints(next: LocalAiEndpointsConfig) {
  try {
    localStorage.setItem(STORAGE_LOCAL_ENDPOINTS, JSON.stringify(next));
  } catch {
    // ignore
  }
}

interface OwnerContextValue {
  hasOwnerPin: boolean;
  isOwnerUnlocked: boolean;
  showDevToolsInStudio: boolean;
  gtpcAdminChatId: string;
  gtpcBotHandle: string;
  setupOwnerPin: (pin: string) => Promise<void>;
  unlockOwner: (pin: string) => Promise<boolean>;
  unlockOwnerWithoutPin: () => void;
  resetOwnerPin: () => void;
  lockOwner: () => void;
  setShowDevToolsInStudio: (val: boolean) => void;
  setGtpcAdminChatId: (val: string) => void;
  setGtpcBotHandle: (val: string) => void;
  openOwnerModal: () => void;
}

const OwnerContext = createContext<OwnerContextValue | null>(null);

export const OwnerProvider: React.FC<{
  onOpenOwnerModal: () => void;
  children: React.ReactNode;
}> = ({ onOpenOwnerModal, children }) => {
  const [pinHash, setPinHash] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_OWNER_PIN_HASH) || "";
    } catch {
      return "";
    }
  });

  const [isOwnerUnlocked, setIsOwnerUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(SESSION_OWNER_UNLOCKED) === "1";
    } catch {
      return false;
    }
  });

  const [showDevToolsInStudio, setShowDevToolsState] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_SHOW_DEV_TOOLS) === "1";
    } catch {
      return false;
    }
  });

  const [gtpcAdminChatId, setGtpcAdminChatIdState] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_GTPC_ADMIN_CHAT_ID) || "8833251557";
    } catch {
      return "8833251557";
    }
  });

  const [gtpcBotHandle, setGtpcBotHandleState] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_GTPC_BOT_HANDLE) || "@Xyz_gatedoor_bot";
    } catch {
      return "@Xyz_gatedoor_bot";
    }
  });

  useEffect(() => {
    try {
      sessionStorage.setItem(SESSION_OWNER_UNLOCKED, isOwnerUnlocked ? "1" : "0");
    } catch {
      // ignore
    }
  }, [isOwnerUnlocked]);

  const setupOwnerPin = async (pin: string) => {
    const hash = await hashOwnerPin(pin);
    try {
      localStorage.setItem(STORAGE_OWNER_PIN_HASH, hash);
    } catch {
      // ignore
    }
    setPinHash(hash);
    setIsOwnerUnlocked(true);
  };

  const unlockOwner = async (pin: string) => {
    if (!pinHash) {
      setIsOwnerUnlocked(true);
      return true;
    }
    const candidate = await hashOwnerPin(pin);
    if (candidate === pinHash) {
      setIsOwnerUnlocked(true);
      return true;
    }
    return false;
  };

  const unlockOwnerWithoutPin = () => {
    setIsOwnerUnlocked(true);
  };

  const resetOwnerPin = () => {
    try {
      localStorage.removeItem(STORAGE_OWNER_PIN_HASH);
    } catch {
      // ignore
    }
    setPinHash("");
    setIsOwnerUnlocked(true);
  };

  const lockOwner = () => {
    setIsOwnerUnlocked(false);
    setShowDevToolsState(false);
    try {
      localStorage.setItem(STORAGE_SHOW_DEV_TOOLS, "0");
    } catch {
      // ignore
    }
  };

  const setShowDevToolsInStudio = (val: boolean) => {
    setShowDevToolsState(val);
    try {
      localStorage.setItem(STORAGE_SHOW_DEV_TOOLS, val ? "1" : "0");
    } catch {
      // ignore
    }
  };

  const setGtpcAdminChatId = (val: string) => {
    setGtpcAdminChatIdState(val);
    try {
      localStorage.setItem(STORAGE_GTPC_ADMIN_CHAT_ID, val);
    } catch {
      // ignore
    }
  };

  const setGtpcBotHandle = (val: string) => {
    setGtpcBotHandleState(val);
    try {
      localStorage.setItem(STORAGE_GTPC_BOT_HANDLE, val);
    } catch {
      // ignore
    }
  };

  return (
    <OwnerContext.Provider
      value={{
        hasOwnerPin: Boolean(pinHash),
        isOwnerUnlocked,
        showDevToolsInStudio,
        gtpcAdminChatId,
        gtpcBotHandle,
        setupOwnerPin,
        unlockOwner,
        unlockOwnerWithoutPin,
        resetOwnerPin,
        lockOwner,
        setShowDevToolsInStudio,
        setGtpcAdminChatId,
        setGtpcBotHandle,
        openOwnerModal: onOpenOwnerModal
      }}
    >
      {children}
    </OwnerContext.Provider>
  );
};

export function useOwnerMode(): OwnerContextValue {
  const ctx = useContext(OwnerContext);
  if (!ctx) {
    return {
      hasOwnerPin: false,
      isOwnerUnlocked: false,
      showDevToolsInStudio: false,
      gtpcAdminChatId: "8833251557",
      gtpcBotHandle: "@Xyz_gatedoor_bot",
      setupOwnerPin: async () => {},
      unlockOwner: async () => false,
      unlockOwnerWithoutPin: () => {},
      resetOwnerPin: () => {},
      lockOwner: () => {},
      setShowDevToolsInStudio: () => {},
      setGtpcAdminChatId: () => {},
      setGtpcBotHandle: () => {},
      openOwnerModal: () => {}
    };
  }
  return ctx;
}
