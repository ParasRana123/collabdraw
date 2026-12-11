"use client";

import { useEffect, useState } from "react";
import { SignIn, SignUp } from "@clerk/nextjs";
import { ThemeToggle } from "./ThemeToggle";

export function AuthPage({ isSignin }: { isSignin: boolean }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="min-h-screen w-screen flex justify-center items-center bg-gradient-to-br from-slate-50 via-white to-indigo-50 dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950" />
    );
  }

  return (
    <div className="relative min-h-screen w-screen flex justify-center items-center bg-gradient-to-br from-slate-50 via-white to-indigo-50 dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950 p-4 transition-colors duration-200">
      <div className="fixed top-4 right-4 z-50">
        <ThemeToggle />
      </div>
      {isSignin ? (
        <SignIn path="/signin" routing="path" signUpUrl="/signup" />
      ) : (
        <SignUp path="/signup" routing="path" signInUrl="/signin" />
      )}
    </div>
  );
}
