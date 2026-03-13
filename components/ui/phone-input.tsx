"use client";

import * as React from "react";
import { useState, useEffect, useRef } from "react";
import { ChevronDown, Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Country data
// ---------------------------------------------------------------------------

export interface Country {
  code: string;      // ISO 3166-1 alpha-2 e.g. "IN"
  name: string;
  dialCode: string;  // e.g. "+91"
  flag: string;      // emoji
  /** Max digits in the local (non-country-code) portion */
  maxLength: number;
  /** Optional regex for the local number portion */
  pattern?: RegExp;
}

export const COUNTRIES: Country[] = [
  // Most commonly used first to reduce scroll distance
  { code: "IN", name: "India",                dialCode: "+91",  flag: "🇮🇳", maxLength: 10, pattern: /^[6-9]\d{9}$/ },
  { code: "US", name: "United States",        dialCode: "+1",   flag: "🇺🇸", maxLength: 10 },
  { code: "GB", name: "United Kingdom",       dialCode: "+44",  flag: "🇬🇧", maxLength: 10 },
  { code: "AE", name: "United Arab Emirates", dialCode: "+971", flag: "🇦🇪", maxLength: 9  },
  { code: "SG", name: "Singapore",            dialCode: "+65",  flag: "🇸🇬", maxLength: 8  },
  { code: "AU", name: "Australia",            dialCode: "+61",  flag: "🇦🇺", maxLength: 9  },
  { code: "CA", name: "Canada",               dialCode: "+1",   flag: "🇨🇦", maxLength: 10 },
  { code: "PK", name: "Pakistan",             dialCode: "+92",  flag: "🇵🇰", maxLength: 10 },
  { code: "BD", name: "Bangladesh",           dialCode: "+880", flag: "🇧🇩", maxLength: 10 },
  { code: "NP", name: "Nepal",                dialCode: "+977", flag: "🇳🇵", maxLength: 10 },
  { code: "LK", name: "Sri Lanka",            dialCode: "+94",  flag: "🇱🇰", maxLength: 9  },
  { code: "MY", name: "Malaysia",             dialCode: "+60",  flag: "🇲🇾", maxLength: 9  },
  { code: "TH", name: "Thailand",             dialCode: "+66",  flag: "🇹🇭", maxLength: 9  },
  { code: "ID", name: "Indonesia",            dialCode: "+62",  flag: "🇮🇩", maxLength: 11 },
  { code: "PH", name: "Philippines",          dialCode: "+63",  flag: "🇵🇭", maxLength: 10 },
  { code: "VN", name: "Vietnam",              dialCode: "+84",  flag: "🇻🇳", maxLength: 10 },
  { code: "HK", name: "Hong Kong",            dialCode: "+852", flag: "🇭🇰", maxLength: 8  },
  { code: "CN", name: "China",                dialCode: "+86",  flag: "🇨🇳", maxLength: 11 },
  { code: "JP", name: "Japan",                dialCode: "+81",  flag: "🇯🇵", maxLength: 10 },
  { code: "KR", name: "South Korea",          dialCode: "+82",  flag: "🇰🇷", maxLength: 11 },
  { code: "SA", name: "Saudi Arabia",         dialCode: "+966", flag: "🇸🇦", maxLength: 9  },
  { code: "QA", name: "Qatar",                dialCode: "+974", flag: "🇶🇦", maxLength: 8  },
  { code: "KW", name: "Kuwait",               dialCode: "+965", flag: "🇰🇼", maxLength: 8  },
  { code: "BH", name: "Bahrain",              dialCode: "+973", flag: "🇧🇭", maxLength: 8  },
  { code: "OM", name: "Oman",                 dialCode: "+968", flag: "🇴🇲", maxLength: 8  },
  { code: "DE", name: "Germany",              dialCode: "+49",  flag: "🇩🇪", maxLength: 11 },
  { code: "FR", name: "France",               dialCode: "+33",  flag: "🇫🇷", maxLength: 9  },
  { code: "IT", name: "Italy",                dialCode: "+39",  flag: "🇮🇹", maxLength: 10 },
  { code: "ES", name: "Spain",                dialCode: "+34",  flag: "🇪🇸", maxLength: 9  },
  { code: "PT", name: "Portugal",             dialCode: "+351", flag: "🇵🇹", maxLength: 9  },
  { code: "NL", name: "Netherlands",          dialCode: "+31",  flag: "🇳🇱", maxLength: 9  },
  { code: "SE", name: "Sweden",               dialCode: "+46",  flag: "🇸🇪", maxLength: 9  },
  { code: "NO", name: "Norway",               dialCode: "+47",  flag: "🇳🇴", maxLength: 8  },
  { code: "DK", name: "Denmark",              dialCode: "+45",  flag: "🇩🇰", maxLength: 8  },
  { code: "CH", name: "Switzerland",          dialCode: "+41",  flag: "🇨🇭", maxLength: 9  },
  { code: "PL", name: "Poland",               dialCode: "+48",  flag: "🇵🇱", maxLength: 9  },
  { code: "RU", name: "Russia",               dialCode: "+7",   flag: "🇷🇺", maxLength: 10 },
  { code: "MX", name: "Mexico",               dialCode: "+52",  flag: "🇲🇽", maxLength: 10 },
  { code: "BR", name: "Brazil",               dialCode: "+55",  flag: "🇧🇷", maxLength: 11 },
  { code: "AR", name: "Argentina",            dialCode: "+54",  flag: "🇦🇷", maxLength: 10 },
  { code: "ZA", name: "South Africa",         dialCode: "+27",  flag: "🇿🇦", maxLength: 9  },
  { code: "NG", name: "Nigeria",              dialCode: "+234", flag: "🇳🇬", maxLength: 10 },
  { code: "KE", name: "Kenya",                dialCode: "+254", flag: "🇰🇪", maxLength: 9  },
  { code: "EG", name: "Egypt",                dialCode: "+20",  flag: "🇪🇬", maxLength: 10 },
  { code: "NZ", name: "New Zealand",          dialCode: "+64",  flag: "🇳🇿", maxLength: 9  },
  { code: "IL", name: "Israel",               dialCode: "+972", flag: "🇮🇱", maxLength: 9  },
  { code: "TR", name: "Turkey",               dialCode: "+90",  flag: "🇹🇷", maxLength: 10 },
];

const DEFAULT_COUNTRY = COUNTRIES[0]; // India

// ---------------------------------------------------------------------------
// Geolocation helpers
// ---------------------------------------------------------------------------

/** Find a Country entry by ISO code, case-insensitive */
function findCountryByCode(code: string): Country | undefined {
  return COUNTRIES.find((c) => c.code.toUpperCase() === code.toUpperCase());
}

/**
 * Detect the user's country via IP geolocation.
 *
 * navigator.language is intentionally NOT used because it reflects the
 * browser's *language setting* (usually "en-US" for English speakers
 * worldwide) — not the user's physical location.
 *
 * Strategy:
 *   1. ipapi.co  — primary, fast, free tier
 *   2. ipinfo.io — secondary fallback if ipapi.co fails
 */
async function detectCountry(): Promise<Country | null> {
  // --- attempt 1: ipapi.co ---
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch("https://ipapi.co/json/", {
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (res.ok) {
      const data = await res.json();
      const code: string = data?.country ?? "";
      if (code) {
        const found = findCountryByCode(code);
        if (found) return found;
      }
    }
  } catch {
    // network error, VPN, rate-limit — fall through to next
  }

  // --- attempt 2: ipinfo.io ---
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch("https://ipinfo.io/json", {
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (res.ok) {
      const data = await res.json();
      const code: string = data?.country ?? "";
      if (code) {
        const found = findCountryByCode(code);
        if (found) return found;
      }
    }
  } catch {
    // both APIs failed — caller will use default
  }

  return null;
}

// ---------------------------------------------------------------------------
// Parse a full E.164 number into (country, localNumber)
// ---------------------------------------------------------------------------

function parseFullNumber(full: string): { country: Country; local: string } {
  if (!full.startsWith("+")) return { country: DEFAULT_COUNTRY, local: full };

  // Try longest-match first (e.g. "+971" before "+1")
  const sorted = [...COUNTRIES].sort(
    (a, b) => b.dialCode.length - a.dialCode.length,
  );
  for (const c of sorted) {
    if (full.startsWith(c.dialCode)) {
      return { country: c, local: full.slice(c.dialCode.length) };
    }
  }
  return { country: DEFAULT_COUNTRY, local: full };
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

export function validateLocalNumber(country: Country, local: string): boolean {
  if (!local) return false;
  if (country.pattern) return country.pattern.test(local);
  return local.length >= 6 && local.length <= country.maxLength;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export interface PhoneInputProps {
  /** Full E.164 value, e.g. "+919893477356" */
  value: string;
  /** Called with the combined full number whenever either part changes */
  onChange: (fullNumber: string) => void;
  disabled?: boolean;
  /** id for the visible phone-number <input> (for <label htmlFor=…>) */
  id?: string;
  className?: string;
}

export function PhoneInput({
  value,
  onChange,
  disabled = false,
  id,
  className,
}: PhoneInputProps) {
  const { country: parsedCountry, local: parsedLocal } = parseFullNumber(value);

  const [country, setCountry] = useState<Country>(parsedCountry);
  const [localNumber, setLocalNumber] = useState(parsedLocal);
  const [open, setOpen] = useState(false);
  // Track whether geolocation has run so we don't overwrite a user choice
  const geoRan = useRef(false);

  // ---- Auto-detect country on first mount (only if no value already set) ----
  useEffect(() => {
    if (geoRan.current) return;
    geoRan.current = true;

    // If a value was already provided, skip auto-detection
    if (value && value !== DEFAULT_COUNTRY.dialCode) return;

    detectCountry().then((detected) => {
      if (detected) setCountry(detected);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- Emit combined number upward whenever parts change ----
  useEffect(() => {
    const combined = localNumber ? `${country.dialCode}${localNumber}` : "";
    onChange(combined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [country, localNumber]);

  const handleCountrySelect = (selected: Country) => {
    setCountry(selected);
    setOpen(false);
  };

  const handleLocalChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Strip non-digits (no leading + — that belongs in the dial code)
    const cleaned = e.target.value.replace(/\D/g, "");
    if (cleaned.length <= country.maxLength) {
      setLocalNumber(cleaned);
    }
  };

  // Support paste of full numbers like "+919893477356" or "09893477356"
  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text").trim();
    if (pasted.startsWith("+")) {
      e.preventDefault();
      const { country: pastedCountry, local } = parseFullNumber(pasted);
      setCountry(pastedCountry);
      setLocalNumber(local.replace(/\D/g, "").slice(0, pastedCountry.maxLength));
    }
    // Otherwise let default paste happen and handleLocalChange will sanitise
  };

  const isValid = localNumber ? validateLocalNumber(country, localNumber) : true;

  return (
    <div className={cn("flex items-center rounded-md border border-input bg-background focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-0", !isValid && localNumber ? "border-destructive focus-within:ring-destructive" : "", className)}>
      {/* Country code picker */}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            role="combobox"
            aria-expanded={open}
            aria-label="Select country code"
            disabled={disabled}
            className={cn(
              "flex items-center gap-1.5 px-3 py-2 h-10 text-sm font-medium rounded-l-md border-r border-input bg-muted/40 hover:bg-muted transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              disabled && "cursor-not-allowed opacity-50",
            )}
          >
            <span className="text-base leading-none">{country.flag}</span>
            <span className="tabular-nums">{country.dialCode}</span>
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
          </button>
        </PopoverTrigger>

        <PopoverContent className="w-72 p-0" align="start">
          <Command>
            <CommandInput placeholder="Search country..." aria-label="Search country" />
            <CommandList>
              <CommandEmpty>No country found.</CommandEmpty>
              <CommandGroup>
                {COUNTRIES.map((c) => (
                  <CommandItem
                    key={c.code}
                    value={`${c.name} ${c.dialCode} ${c.code}`}
                    onSelect={() => handleCountrySelect(c)}
                    className="flex items-center gap-2 cursor-pointer"
                  >
                    <span className="text-base">{c.flag}</span>
                    <span className="flex-1 truncate">{c.name}</span>
                    <span className="text-muted-foreground tabular-nums text-sm">{c.dialCode}</span>
                    {country.code === c.code && (
                      <Check className="h-4 w-4 text-primary shrink-0" aria-hidden />
                    )}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {/* Local number input */}
      <input
        id={id}
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        placeholder="Phone number"
        value={localNumber}
        onChange={handleLocalChange}
        onPaste={handlePaste}
        disabled={disabled}
        aria-label="Phone number"
        aria-invalid={!isValid && !!localNumber}
        aria-describedby={id ? `${id}-hint` : undefined}
        className={cn(
          "flex-1 min-w-0 bg-transparent px-3 py-2 h-10 text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50",
        )}
      />
    </div>
  );
}
