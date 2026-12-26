"use client";

import { createContext, useContext, useEffect } from "react";

export type CopilotReply = { feedback: string; read?: string };
export type CopilotHandler = (command: string) => CopilotReply | undefined;
export const CopilotContext = createContext<{
  register: (handler: CopilotHandler | null) => void;
  run: CopilotHandler;
} | null>(null);

export function useCopilotCommands(handler: CopilotHandler) {
  const context = useContext(CopilotContext);
  useEffect(() => {
    if (!context) return;
    context.register(handler);
    return () => { context.register(null); };
  }, [context, handler]);
}
