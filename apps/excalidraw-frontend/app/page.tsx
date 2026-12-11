"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Show,
  SignInButton,
  SignUpButton,
  UserButton,
} from "@clerk/nextjs";
import { Pencil, Users, Zap, Shield, ArrowRight, Menu, X, Loader2 } from "lucide-react";
import { CanvasLoader } from "@/components/CanvasLoader";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function Home() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [isOpeningCanvas, setIsOpeningCanvas] = useState(false);

  const handleOpenCanvasClick = () => {
    setIsMenuOpen(false);
    setIsOpeningCanvas(true);
  };

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const features = [
    {
      icon: <Pencil className="w-6 h-6" />,
      title: "Intuitive Drawing",
      description: "Sketch ideas effortlessly with our hand-drawn style canvas",
    },
    {
      icon: <Users className="w-6 h-6" />,
      title: "Real-time Collaboration",
      description: "Work together seamlessly with your team in real-time",
    },
    {
      icon: <Zap className="w-6 h-6" />,
      title: "Lightning Fast",
      description: "Instant sync across devices with zero lag",
    },
    {
      icon: <Shield className="w-6 h-6" />,
      title: "Secure & Private",
      description: "Your data is encrypted and protected at all times",
    },
  ];

  return (
    <div className="font-sans min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50 dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950 transition-colors duration-200">
      {/* Navigation */}
      <nav
        className={`fixed top-0 left-0 right-0 z-40 transition-all duration-300 ${
          scrolled
            ? "bg-white/80 dark:bg-slate-950/85 backdrop-blur-lg shadow-sm dark:border-b dark:border-slate-800"
            : "bg-transparent"
        }`}
      >
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-lg flex items-center justify-center">
              <Pencil className="w-6 h-6 text-white" />
            </div>
            <span className="text-2xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 dark:from-indigo-400 dark:to-purple-400 bg-clip-text text-transparent">
              Excalidraw
            </span>
          </div>

          <div className="hidden md:flex items-center gap-6">
            <a
              href="#features"
              className="text-gray-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors font-medium"
            >
              Features
            </a>
            <a
              href="#about"
              className="text-gray-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors font-medium"
            >
              About
            </a>
            <ThemeToggle />
            <Show when="signed-out">
              <SignInButton mode="modal">
                <button
                  suppressHydrationWarning
                  className="text-gray-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors font-medium cursor-pointer"
                >
                  Sign In
                </button>
              </SignInButton>
              <SignUpButton mode="modal">
                <button
                  suppressHydrationWarning
                  className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white px-6 py-2.5 rounded-lg font-semibold hover:shadow-lg transform hover:-translate-y-0.5 transition-all duration-200 cursor-pointer"
                >
                  Get Started
                </button>
              </SignUpButton>
            </Show>
            <Show when="signed-in">
              <Link
                href="/canvas"
                onClick={handleOpenCanvasClick}
                className="inline-flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-purple-600 text-white px-6 py-2.5 rounded-lg font-semibold hover:shadow-lg transform hover:-translate-y-0.5 transition-all duration-200"
              >
                {isOpeningCanvas && <Loader2 className="w-4 h-4 animate-spin" />}
                {isOpeningCanvas ? "Opening Canvas..." : "Open Canvas"}
              </Link>
              <UserButton />
            </Show>
          </div>

          <div className="md:hidden flex items-center gap-2">
            <ThemeToggle />
            <button
              suppressHydrationWarning
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="text-gray-700 dark:text-slate-200"
            >
              {isMenuOpen ? (
                <X className="w-6 h-6" />
              ) : (
                <Menu className="w-6 h-6" />
              )}
            </button>
          </div>
        </div>

        {isMenuOpen && (
          <div className="md:hidden bg-white dark:bg-slate-900 border-t border-gray-100 dark:border-slate-800 px-6 py-4 space-y-3 animate-in slide-in-from-top duration-200">
            <a
              href="#features"
              className="block text-gray-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors font-medium py-2"
            >
              Features
            </a>
            <a
              href="#about"
              className="block text-gray-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors font-medium py-2"
            >
              About
            </a>
            <Show when="signed-out">
              <SignInButton mode="modal">
                <button
                  suppressHydrationWarning
                  onClick={() => setIsMenuOpen(false)}
                  className="block w-full text-left text-gray-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors font-medium py-2 cursor-pointer"
                >
                  Sign In
                </button>
              </SignInButton>
              <SignUpButton mode="modal">
                <button
                  suppressHydrationWarning
                  onClick={() => setIsMenuOpen(false)}
                  className="block w-full bg-gradient-to-r from-indigo-600 to-purple-600 text-white px-6 py-2.5 rounded-lg font-semibold text-center cursor-pointer"
                >
                  Get Started
                </button>
              </SignUpButton>
            </Show>
            <Show when="signed-in">
              <Link
                href="/canvas"
                onClick={handleOpenCanvasClick}
                className="flex items-center justify-center gap-2 w-full bg-gradient-to-r from-indigo-600 to-purple-600 text-white px-6 py-2.5 rounded-lg font-semibold text-center"
              >
                {isOpeningCanvas && <Loader2 className="w-4 h-4 animate-spin" />}
                {isOpeningCanvas ? "Opening Canvas..." : "Open Canvas"}
              </Link>
              <div className="pt-2">
                <UserButton />
              </div>
            </Show>
          </div>
        )}
      </nav>

      {/* Hero Section */}
      <section className="pt-32 pb-20 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-4xl mx-auto">
            <div className="inline-block mb-4 px-4 py-2 bg-indigo-100 dark:bg-indigo-950/70 rounded-full border border-transparent dark:border-indigo-800/70">
              <span className="text-indigo-700 dark:text-indigo-300 font-semibold text-sm">
                ✨ Collaborative Whiteboarding
              </span>
            </div>

            <h1 className="text-6xl md:text-7xl font-bold text-gray-900 dark:text-white mb-6 leading-tight">
              Ideas come to life on our{" "}
              <span className="bg-gradient-to-r from-indigo-600 to-purple-600 dark:from-indigo-400 dark:to-purple-400 bg-clip-text text-transparent">
                infinite canvas
              </span>
            </h1>

            <p className="text-xl text-gray-600 dark:text-slate-300 mb-10 leading-relaxed">
              Create, collaborate, and share your ideas with our beautiful
              hand-drawn style whiteboard. Perfect for teams, brainstorming, and
              visual thinking.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
              <Show when="signed-out">
                <SignUpButton mode="modal">
                  <button
                    suppressHydrationWarning
                    className="group bg-gradient-to-r from-indigo-600 to-purple-600 text-white px-8 py-4 rounded-xl font-semibold text-lg hover:shadow-2xl transform hover:-translate-y-1 transition-all duration-200 flex items-center gap-2 cursor-pointer"
                  >
                    Sign Up
                    <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                  </button>
                </SignUpButton>
                <SignInButton mode="modal">
                  <button
                    suppressHydrationWarning
                    className="border-2 border-gray-300 dark:border-slate-700 text-gray-700 dark:text-slate-200 px-8 py-4 rounded-xl font-semibold text-lg hover:border-indigo-600 dark:hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-all duration-200 cursor-pointer"
                  >
                    Sign In
                  </button>
                </SignInButton>
              </Show>
              <Show when="signed-in">
                <Link
                  href="/canvas"
                  onClick={handleOpenCanvasClick}
                  className="group bg-gradient-to-r from-indigo-600 to-purple-600 text-white px-8 py-4 rounded-xl font-semibold text-lg hover:shadow-2xl transform hover:-translate-y-1 transition-all duration-200 flex items-center gap-2"
                >
                  {isOpeningCanvas ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Opening Canvas...
                    </>
                  ) : (
                    <>
                      Open Canvas
                      <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                    </>
                  )}
                </Link>
              </Show>
            </div>

            <p className="text-sm text-gray-500 dark:text-slate-400 mt-6">
              No credit card required • Free forever plan available
            </p>
          </div>

          {/* Hero Image/Mockup */}
          <div className="mt-20 relative">
            <div className="absolute inset-0 bg-gradient-to-r from-indigo-600/20 to-purple-600/20 blur-3xl rounded-full"></div>
            <div className="relative bg-white dark:bg-slate-900 rounded-2xl shadow-2xl p-8 border border-gray-200 dark:border-slate-800">
              <div className="aspect-video bg-gradient-to-br from-gray-50 to-gray-100 dark:from-slate-950 dark:to-slate-900 rounded-xl flex items-center justify-center border border-transparent dark:border-slate-800">
                <div className="text-center">
                  <div className="w-20 h-20 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-2xl flex items-center justify-center mx-auto mb-4 animate-pulse">
                    <Pencil className="w-10 h-10 text-white" />
                  </div>
                  <p className="text-gray-400 dark:text-slate-400 font-medium">
                    Your collaborative whiteboard canvas
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 px-6 bg-white dark:bg-slate-950 transition-colors duration-200">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl md:text-5xl font-bold text-gray-900 dark:text-white mb-4">
              Everything you need to collaborate
            </h2>
            <p className="text-xl text-gray-600 dark:text-slate-400">
              Powerful features wrapped in a simple, beautiful interface
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {features.map((feature, idx) => (
              <div
                key={idx}
                className="group p-8 rounded-2xl border border-gray-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-500 hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-white to-gray-50 dark:from-slate-900 dark:to-slate-900/70"
              >
                <div className="w-14 h-14 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-xl flex items-center justify-center text-white mb-4 group-hover:scale-110 transition-transform duration-300">
                  {feature.icon}
                </div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                  {feature.title}
                </h3>
                <p className="text-gray-600 dark:text-slate-400">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section id="about" className="py-20 px-6">
        <div className="max-w-4xl mx-auto text-center">
          <div className="bg-gradient-to-r from-indigo-600 to-purple-600 rounded-3xl p-12 shadow-2xl">
            <h2 className="text-4xl md:text-5xl font-bold text-white mb-6">
              Ready to bring your ideas to life?
            </h2>
            <p className="text-xl text-indigo-100 mb-8">
              Join thousands of teams already collaborating on Excalidraw
            </p>
            <Show when="signed-out">
              <SignUpButton mode="modal">
                <button
                  suppressHydrationWarning
                  className="bg-white text-indigo-600 px-8 py-4 rounded-xl font-semibold text-lg hover:shadow-xl transform hover:-translate-y-1 transition-all duration-200 cursor-pointer"
                >
                  Get Started for Free
                </button>
              </SignUpButton>
            </Show>
            <Show when="signed-in">
              <Link
                href="/canvas"
                onClick={handleOpenCanvasClick}
                className="inline-flex items-center gap-2 bg-white text-indigo-600 px-8 py-4 rounded-xl font-semibold text-lg hover:shadow-xl transform hover:-translate-y-1 transition-all duration-200"
              >
                {isOpeningCanvas && <Loader2 className="w-5 h-5 animate-spin" />}
                {isOpeningCanvas ? "Opening Canvas..." : "Open Canvas"}
              </Link>
            </Show>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 dark:bg-black text-gray-400 py-12 px-6 border-t border-transparent dark:border-slate-800">
        <div className="max-w-7xl mx-auto text-center">
          <div className="flex items-center justify-center gap-2 mb-4">
            <div className="w-8 h-8 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-lg flex items-center justify-center">
              <Pencil className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-bold text-white">Excalidraw</span>
          </div>
          <p className="mb-4">
            Collaborative whiteboarding made simple and beautiful
          </p>
          <p className="text-sm">&copy; 2025 Excalidraw. All rights reserved.</p>
        </div>
      </footer>

      {isOpeningCanvas && (
        <CanvasLoader
          title="Opening Canvas..."
          subtitle="Loading room selector"
        />
      )}
    </div>
  );
}
