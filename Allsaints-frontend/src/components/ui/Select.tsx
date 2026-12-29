"use client";

import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from "@headlessui/react";
import { Check, ChevronDown } from "lucide-react";

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps {
  id?: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  required?: boolean;
  className?: string;
}

export function Select({
  id,
  name,
  value,
  onChange,
  options,
  placeholder = "Select",
  required = false,
  className = "",
}: SelectProps) {
  const selected = options.find((opt) => opt.value === value) || null;

  return (
    <div className={`relative ${className}`}>
      {required && (
        <input
          type="text"
          name={name}
          value={value}
          onChange={() => {}}
          required
          tabIndex={-1}
          aria-hidden="true"
          className="sr-only pointer-events-none"
        />
      )}
      <Listbox value={value} onChange={onChange}>
        <ListboxButton
          id={id}
          className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-left text-xs sm:text-sm text-slate-800 shadow-2xs transition-colors hover:border-slate-400 focus:border-[#0875C9] focus:outline-none focus:ring-2 focus:ring-[#0875C9]/20 cursor-pointer"
        >
          <span className={selected && selected.value !== "" ? "truncate text-slate-800" : "truncate text-slate-400"}>
            {selected ? selected.label : placeholder}
          </span>
          <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
        </ListboxButton>

        <ListboxOptions
          className="absolute left-0 top-full z-50 mt-1 max-h-56 w-full overflow-auto rounded-lg border border-slate-200 bg-white p-1 text-xs sm:text-sm shadow-lg focus:outline-none"
        >
          {options.map((opt) => (
            <ListboxOption
              key={opt.value}
              value={opt.value}
              className="group relative flex w-full cursor-pointer select-none items-center rounded-md py-1.5 pl-8 pr-3 text-slate-700 data-[focus]:bg-[#EAF6FF] data-[focus]:text-[#092F78] data-[selected]:font-semibold data-[selected]:text-[#092F78]"
            >
              <span className="absolute left-2 flex h-4 w-4 items-center justify-center text-[#0875C9] opacity-0 group-data-[selected]:opacity-100">
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span className="truncate">{opt.label}</span>
            </ListboxOption>
          ))}
        </ListboxOptions>
      </Listbox>
    </div>
  );
}
