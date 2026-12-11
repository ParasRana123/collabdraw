"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Show, SignInButton, UserButton } from "@clerk/nextjs";
import { ArrowLeft, ArrowRight, Hash, Loader2, Pencil, Sparkles } from "lucide-react";
import { CanvasLoader } from "@/components/CanvasLoader";

const QUICK_ROOMS = ["1", "2", "3", "4"];

export default function JoinRoomPage() {
  const router = useRouter();
  const [roomId, setRoomId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isJoining, setIsJoining] = useState(false);

  const joinRoom = (targetRoomId: string) => {
    const trimmed = targetRoomId.trim();
    if (!/^[1-9]\d*$/.test(trimmed)) {
      setError("Please enter a valid positive numeric Room ID (e.g. 1, 2, 42).");
      return;
    }

    setError(null);
    setIsJoining(true);
    router.push(`/canvas/${trimmed}`);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    joinRoom(roomId);
  };

  const handleRandomRoom = () => {
    const randomId = String(Math.floor(100 + Math.random() * 900));
    setRoomId(randomId);
    setError(null);
  };

  return (
    <div className="font-sans min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50 flex flex-col">
      <header className="w-full border-b border-gray-200/70 bg-white/80 backdrop-blur-lg">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-9 h-9 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-lg flex items-center justify-center">
              <Pencil className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
              Excalidraw
            </span>
          </Link>

          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-600 hover:text-indigo-600 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Back Home
            </Link>
            <Show when="signed-in">
              <UserButton />
            </Show>
            <Show when="signed-out">
              <SignInButton mode="modal">
                <button
                  suppressHydrationWarning
                  className="text-sm font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
                >
                  Sign In
                </button>
              </SignInButton>
            </Show>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-gray-200 p-8">
          <div className="w-12 h-12 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-xl flex items-center justify-center text-white mb-5">
            <Hash className="w-6 h-6" />
          </div>

          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            Join a Collaborative Room
          </h1>
          <p className="text-sm text-gray-600 mb-6">
            Enter a numeric Room ID to join an existing board or start a fresh
            collaborative canvas.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="roomId"
                className="block text-sm font-medium text-gray-700 mb-1.5"
              >
                Room ID
              </label>
              <div className="flex gap-2">
                <input
                  id="roomId"
                  type="text"
                  inputMode="numeric"
                  value={roomId}
                  onChange={(e) => {
                    setRoomId(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="e.g. 1"
                  suppressHydrationWarning
                  className="flex-1 px-4 py-3 rounded-xl border border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none transition-all"
                  autoFocus
                />
                <button
                  type="button"
                  suppressHydrationWarning
                  onClick={handleRandomRoom}
                  title="Generate random Room ID"
                  className="px-3.5 py-3 rounded-xl border border-gray-300 text-gray-700 hover:border-indigo-500 hover:text-indigo-600 transition-colors inline-flex items-center gap-1.5 text-sm font-medium cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  New
                </button>
              </div>
              {error && (
                <p className="mt-2 text-sm text-red-600" role="alert">
                  {error}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isJoining}
              suppressHydrationWarning
              className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 text-white py-3.5 rounded-xl font-semibold hover:shadow-lg transform hover:-translate-y-0.5 transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-70 disabled:transform-none cursor-pointer"
            >
              {isJoining ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Joining Room...
                </>
              ) : (
                <>
                  Join Room
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-gray-100">
            <p className="text-xs font-medium uppercase tracking-wider text-gray-500 mb-3">
              Quick Join
            </p>
            <div className="grid grid-cols-4 gap-2">
              {QUICK_ROOMS.map((id) => (
                <button
                  key={id}
                  type="button"
                  disabled={isJoining}
                  suppressHydrationWarning
                  onClick={() => {
                    setRoomId(id);
                    joinRoom(id);
                  }}
                  className="py-2 rounded-lg border border-gray-200 text-sm font-medium text-gray-700 hover:border-indigo-500 hover:bg-indigo-50 hover:text-indigo-700 transition-colors cursor-pointer disabled:opacity-60"
                >
                  Room {id}
                </button>
              ))}
            </div>
          </div>
        </div>
      </main>

      {isJoining && (
        <CanvasLoader
          title="Joining Room..."
          subtitle={`Loading collaborative room #${roomId.trim()}`}
        />
      )}
    </div>
  );
}
