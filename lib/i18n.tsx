"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { translateValue } from "@/lib/translations";

export type Locale = "en" | "ar";
export type Direction = "ltr" | "rtl";

export const LANGUAGE_STORAGE_KEY = "osama-group-language-v1";

interface LanguageContextValue {
  locale: Locale;
  direction: Direction;
  ready: boolean;
  hasStoredPreference: boolean;
  setLocale: (locale: Locale) => void;
  t: (value: string, variables?: Record<string, string | number>) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

const TRANSLATABLE_ATTRIBUTES = [
  "placeholder",
  "aria-label",
  "aria-description",
  "title",
  "alt",
] as const;

const EXCLUDED_TEXT_TAGS = new Set([
  "SCRIPT",
  "STYLE",
  "CODE",
  "PRE",
  "TEXTAREA",
]);

interface TextRecord {
  original: string;
  translated: string;
}

interface AttributeRecord {
  original: string;
  translated: string;
}

const textRecords = new Map<Text, TextRecord>();
const attributeRecords = new Map<Element, Map<string, AttributeRecord>>();

function isExcludedElement(element: Element | null, forText = false): boolean {
  if (!element) return false;
  if (
    element.closest(
      "[data-no-translate], [contenteditable='true'], [translate='no']",
    )
  ) {
    return true;
  }
  return forText && EXCLUDED_TEXT_TAGS.has(element.tagName);
}

function translateNodeValue(value: string): string {
  const match = /^(\s*)([\s\S]*?)(\s*)$/.exec(value);
  if (!match) return value;
  const translation = translateValue(match[2]);
  if (translation === match[2]) return value;
  return `${match[1]}${translation}${match[3]}`;
}

function translateTextNode(node: Text) {
  const current = node.nodeValue ?? "";
  if (!current.trim()) return;
  if (isExcludedElement(node.parentElement, true)) return;

  const tracked = textRecords.get(node);
  if (tracked && current === tracked.translated) return;

  const translated = translateNodeValue(current);
  if (translated !== current) {
    textRecords.set(node, { original: current, translated });
    node.nodeValue = translated;
  } else if (tracked) {
    textRecords.delete(node);
  }
}

function translateElementAttributes(element: Element) {
  if (isExcludedElement(element)) return;

  let records = attributeRecords.get(element);
  if (!records) {
    records = new Map();
    attributeRecords.set(element, records);
  }

  for (const attribute of TRANSLATABLE_ATTRIBUTES) {
    const current = element.getAttribute(attribute);
    if (current === null) {
      records.delete(attribute);
      continue;
    }

    const tracked = records.get(attribute);
    if (tracked && current === tracked.translated) continue;

    const translated = translateValue(current);
    if (translated !== current) {
      element.setAttribute(attribute, translated);
      records.set(attribute, { original: current, translated });
    } else {
      records.delete(attribute);
    }
  }
}

function translateSubtree(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) {
    translateTextNode(root as Text);
    return;
  }

  if (root.nodeType === Node.ELEMENT_NODE) {
    const element = root as Element;
    translateElementAttributes(element);
  }

  if (
    root.nodeType !== Node.ELEMENT_NODE &&
    root.nodeType !== Node.DOCUMENT_FRAGMENT_NODE
  ) {
    return;
  }

  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
  );

  let current = walker.nextNode();
  while (current) {
    if (current.nodeType === Node.ELEMENT_NODE) {
      translateElementAttributes(current as Element);
    } else {
      translateTextNode(current as Text);
    }
    current = walker.nextNode();
  }
}

function restoreEnglish() {
  for (const [node, record] of textRecords) {
    if (node.isConnected && node.nodeValue === record.translated) {
      node.nodeValue = record.original;
    }
  }
  textRecords.clear();

  for (const [element, records] of attributeRecords) {
    if (!element.isConnected) continue;
    for (const [attribute, record] of records) {
      if (element.getAttribute(attribute) === record.translated) {
        element.setAttribute(attribute, record.original);
      }
    }
  }
  attributeRecords.clear();
}

function applyDocumentLanguage(locale: Locale) {
  const root = document.documentElement;
  root.lang = locale === "ar" ? "ar" : "en";
  root.dir = locale === "ar" ? "rtl" : "ltr";
  root.dataset.locale = locale;
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("ar");
  const [ready, setReady] = useState(false);
  const [hasStoredPreference, setHasStoredPreference] = useState(false);

  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    } catch {
      // Storage can be unavailable in private or embedded contexts.
    }

    if (stored === "ar" || stored === "en") {
      setLocaleState(stored);
      setHasStoredPreference(true);
      applyDocumentLanguage(stored);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;

    applyDocumentLanguage(locale);
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, locale);
    } catch {
      // The language still applies for this session without persistence.
    }

    if (locale !== "ar") {
      restoreEnglish();
      return;
    }

    translateSubtree(document.body);

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === "characterData") {
          translateTextNode(mutation.target as Text);
          continue;
        }

        if (mutation.type === "attributes") {
          translateElementAttributes(mutation.target as Element);
          continue;
        }

        for (const added of Array.from(mutation.addedNodes)) {
          translateSubtree(added);
        }
      }
    });

    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: [...TRANSLATABLE_ATTRIBUTES],
    });

    return () => observer.disconnect();
  }, [locale, ready]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    setHasStoredPreference(true);
  }, []);

  const t = useCallback(
    (value: string, variables?: Record<string, string | number>) => {
      const translated = locale === "ar" ? translateValue(value) : value;
      if (!variables) return translated;
      return translated.replace(/\{\{(\w+)\}\}/g, (_, key: string) =>
        String(variables[key] ?? ""),
      );
    },
    [locale],
  );

  const value = useMemo(
    () => ({
      locale,
      direction: (locale === "ar" ? "rtl" : "ltr") as Direction,
      ready,
      hasStoredPreference,
      setLocale,
      t,
    }),
    [locale, ready, hasStoredPreference, setLocale, t],
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used inside LanguageProvider");
  }
  return context;
}
