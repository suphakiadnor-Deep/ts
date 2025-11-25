
import React from 'react';
import FallacyDetector from './components/FallacyDetector';

function App() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans flex flex-col">
      {/* Navbar */}
      <header className="bg-primary text-white sticky top-0 z-50 shadow-md">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-gradient-to-tr from-accent to-purple-500 rounded-lg flex items-center justify-center">
                    <span className="font-bold text-white text-lg">L</span>
                </div>
                <h1 className="text-xl font-bold tracking-tight">Logic Flow <span className="text-accent font-light">Pro</span></h1>
            </div>
            <div className="text-xs md:text-sm font-medium text-slate-400 bg-slate-800 px-3 py-1 rounded-full border border-slate-700">
                โมดูลตรวจสอบตรรกะวิบัติ (Fallacy Detector)
            </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-grow w-full max-w-5xl mx-auto md:py-8">
        <FallacyDetector />
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 mt-auto">
        <div className="max-w-5xl mx-auto px-4 py-6 text-center text-slate-400 text-sm">
            <p>&copy; {new Date().getFullYear()} Logic Flow Pro. Powered by Gemini.</p>
        </div>
      </footer>
    </div>
  );
}

export default App;
