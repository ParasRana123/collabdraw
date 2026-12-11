"use client";

import { useEffect, useState } from "react";
import { SignIn, SignUp } from "@clerk/nextjs";

export function AuthPage({ isSignin }: { isSignin: boolean }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="min-h-screen w-screen flex justify-center items-center bg-gradient-to-br from-slate-50 via-white to-indigo-50" />
    );
  }

  return (
    <div className="min-h-screen w-screen flex justify-center items-center bg-gradient-to-br from-slate-50 via-white to-indigo-50 p-4">
      {isSignin ? (
        <SignIn path="/signin" routing="path" signUpUrl="/signup" />
      ) : (
        <SignUp path="/signup" routing="path" signInUrl="/signin" />
      )}
    </div>
  );
}
