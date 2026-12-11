"use client";

import { useEffect, useState } from "react";

export function AuthPage({ isSignin }: { isSignin: boolean }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return <div className="w-screen h-screen flex justify-center items-center" />;
  }

  return (
    <div className="w-screen h-screen flex justify-center items-center">
      <div className="p-4 m-2 bg-white rounded">
        <div className="p-2">
          <input type="text" placeholder="Email" />
        </div>
        <div className="p-2">
          <input type="password" placeholder="Password" />
        </div>

        <div className="pt-2">
          <button onClick={() => {}}>{isSignin ? "Sign In" : "Sign Up"}</button>
        </div>
      </div>
    </div>
  );
}
