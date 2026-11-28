"use client";

import { useState } from "react";

export default function PasswordInput({
  className,
  autoComplete,
}: {
  className: string;
  autoComplete: "current-password" | "new-password";
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        name="password"
        type={visible ? "text" : "password"}
        autoComplete={autoComplete}
        className={`${className} pr-20`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="absolute inset-y-0 right-3 my-auto h-8 rounded-lg px-2 text-sm font-medium text-slate-500 hover:text-slate-900"
      >
        {visible ? "Hide" : "Show"}
      </button>
    </div>
  );
}
