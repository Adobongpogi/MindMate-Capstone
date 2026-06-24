import React from 'react';
import MindMateLogo from './MindMateLogo';

export default function AdminLoadingScreen({ message = 'Checking your session' }) {
  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#f4fbf7]">
      <MindMateLogo size={56} rounded="2xl" className="mb-6 shadow-lg shadow-green-600/15 animate-pulse" />
      <div className="w-12 h-12 border-4 border-green-200 border-t-green-600 rounded-full animate-spin" />
      <p className="mt-4 text-sm font-semibold text-slate-500">{message}</p>
    </div>
  );
}
