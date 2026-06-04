import Ballpit from './ballpit'
import { useState } from 'react'

const kineticColors = [0xccff00, 0xffffff, 0x1f2127, 0x00ffcc]

export default function App() {
  const [isReelPlaying, setIsReelPlaying] = useState(false)

  return (
    <div className="min-h-screen bg-[#f7f8f8] text-[#111111] font-sans relative overflow-hidden flex flex-col selection:bg-[#ccff00] selection:text-black">
      <div className="absolute inset-0 z-10 overflow-hidden">
        <Ballpit
          className="h-full w-full"
          count={200}
          gravity={0.7}
          friction={0.8}
          wallBounce={0.95}
          followCursor={true}
          minSize={0.5}
          maxSize={1}
          size0={1}
          maxVelocity={0.15}
          colors={kineticColors}
        />
      </div>
      
      {/* 1. TOP NAVIGATION */}
      <nav className="flex justify-between items-center gap-4 px-4 py-4 md:px-12 md:py-6 relative z-40">
        {/* Left Nav */}
        <a href="#" className="md:hidden font-black tracking-tight text-xl">KINETIC.</a>
        <div className="hidden md:flex items-center gap-8 font-semibold text-sm tracking-tight bg-white/50 backdrop-blur-md px-6 py-3 rounded-2xl">
          <a href="#" className="hover:text-gray-500 transition-colors">Platform</a>
          <a href="#" className="hover:text-gray-500 transition-colors">Solutions</a>
          <a href="#" className="hover:text-gray-500 transition-colors">Showcase</a>
          <a href="#" className="hover:text-gray-500 transition-colors">Resources</a>
        </div>

        {/* Right Nav */}
        <div className="flex items-center gap-3 md:gap-6 font-semibold text-sm tracking-tight">
          <a href="#" className="hidden sm:inline hover:text-gray-500 transition-colors">Sign In</a>
          <button className="bg-[#111111] text-white px-4 py-2.5 md:px-5 md:py-3 rounded-xl hover:bg-gray-800 transition-colors flex items-center gap-2 whitespace-nowrap">
            Start Building <span>&rarr;</span>
          </button>
        </div>
      </nav>

      {/* 2. MAIN HERO SECTION */}
      <main className="flex-1 relative z-20 flex flex-col items-center justify-center pointer-events-none">
        
        {/* MASSIVE BACKGROUND TEXT */}
        {/* Adjusted to fit the new name perfectly behind the 3D element */}
        <h1 className="absolute top-[11%] text-[19vw] md:text-[18vw] font-black tracking-tighter leading-none text-[#181a1f] pointer-events-none select-none z-0">
          KINETIC.
        </h1>

        {/* FOREGROUND UI ELEMENTS */}
        <div className="absolute inset-0 z-20 pointer-events-none">
          
          {/* Left Side: Social Proof */}
          <div className="absolute top-[42%] left-4 md:top-[40%] md:left-12 pointer-events-auto">
            <div className="flex items-center gap-4 mb-2">
              <div className="flex -space-x-3">
                <img src="https://i.pravatar.cc/100?img=33" alt="Creator" className="w-10 h-10 rounded-full border-2 border-[#f7f8f8]" />
                <img src="https://i.pravatar.cc/100?img=47" alt="Creator" className="w-10 h-10 rounded-full border-2 border-[#f7f8f8]" />
                <img src="https://i.pravatar.cc/100?img=12" alt="Creator" className="w-10 h-10 rounded-full border-2 border-[#f7f8f8]" />
              </div>
              <span className="text-xl md:text-2xl font-bold tracking-tight">1.5M+</span>
            </div>
            <p className="text-xs text-gray-500 font-medium tracking-wide uppercase">Active Creators</p>
          </div>

          {/* Left Side: Bottom Description */}
          <div className="absolute bottom-10 left-4 md:bottom-16 md:left-12 max-w-[220px] md:max-w-[300px] pointer-events-auto">
            <p className="text-base md:text-lg font-semibold leading-snug text-[#181a1f] mb-5">
              Next-generation spatial design. Fluid workflows powered by real-time physics and AI.
            </p>
            {/* Custom Dotted Line */}
            <div className="w-full border-b-[3px] border-dotted border-gray-300"></div>
          </div>

          {/* Right Side: Features List */}
          <div className="hidden md:block absolute top-[40%] right-8 md:right-12 text-right pointer-events-auto">
            <ul className="space-y-3 text-sm font-semibold text-gray-400">
              <li className="flex justify-end gap-4 items-center hover:text-gray-900 transition-colors cursor-pointer">
                Cloud Rendering <span className="text-xs font-mono text-gray-300">/01</span>
              </li>
              <li className="flex justify-end gap-4 items-center hover:text-gray-900 transition-colors cursor-pointer">
                Live Physics <span className="text-xs font-mono text-gray-300">/02</span>
              </li>
              <li className="flex justify-end gap-4 items-center hover:text-gray-900 transition-colors cursor-pointer">
                Generative AI <span className="text-xs font-mono text-gray-300">/03</span>
              </li>
            </ul>
          </div>

          {/* Right Side: Circular Lime Green Button */}
          <div className="absolute bottom-10 right-4 md:bottom-12 md:right-12 pointer-events-auto">
            <button
              aria-pressed={isReelPlaying}
              className="w-28 h-28 md:w-40 md:h-40 rounded-full bg-[#ccff00] text-[#181a1f] flex flex-col items-center justify-center gap-2 font-bold text-xs md:text-sm tracking-tight hover:scale-105 hover:rotate-3 active:scale-95 transition-all duration-300 shadow-2xl shadow-[#ccff00]/20"
              onClick={() => setIsReelPlaying((playing) => !playing)}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" className="ml-1">
                <path d="M5 3l14 9-14 9V3z" />
              </svg>
              {isReelPlaying ? 'Reel Playing' : 'Play Reel'}
            </button>
          </div>

        </div>
      </main>
    </div>
  );
}
