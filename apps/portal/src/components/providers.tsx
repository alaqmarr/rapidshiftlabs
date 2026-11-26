"use client";

import type React from "react";
import { SessionProvider } from "next-auth/react";
import { Toaster } from "sileo";
import "sileo/styles.css";
import { AlertProvider } from "./ui/alert-popup";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <AlertProvider>
        {children}
        <Toaster
          position="bottom-right"
          theme="system"
          offset={{ bottom: 20, right: 20, left: 16 }}
        />
      </AlertProvider>
    </SessionProvider>
  );
}
