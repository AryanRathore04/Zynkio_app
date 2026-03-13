"use client";

import { Suspense } from "react";
import { SimpleHeader } from "./simple-header";

interface HeaderWrapperProps {
  bg?: string;
}

export function HeaderWrapper({ bg }: HeaderWrapperProps) {
  return (
    <div className="hidden md:block">
      <Suspense fallback={<div className="h-16" />}>
        <SimpleHeader style={bg ? { backgroundColor: bg } : undefined} />
      </Suspense>
    </div>
  );
}
