"use client";

import dynamic from "next/dynamic";

// The help bubble only runs in the browser (it isn't needed for the first paint),
// so it always starts in the visitor's chosen language.
const HelpChat = dynamic(() => import("./HelpChat"), { ssr: false });

export default function HelpChatLoader() {
  return <HelpChat />;
}
