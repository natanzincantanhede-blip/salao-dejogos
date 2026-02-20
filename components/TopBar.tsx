import React from 'react';
import { PlayerId } from '../types';

interface TopBarProps {
  myId: PlayerId;
  isConnected: boolean;
  isRetrying?: boolean;
}

const TopBar: React.FC<TopBarProps> = ({ myId, isConnected, isRetrying }) => {
  const partnerName = myId === 'natan' ? 'MIOJO' : 'NATAN';
  const myName = myId === 'natan' ? 'NATAN' : 'MIOJO';

  return (
    <div className="fixed top-0 right-0 p-4 z-50 flex flex-col items-end pointer-events-none">
      <div className="bg-slate-900/80 backdrop-blur border border-white/10 rounded-lg p-3 shadow-lg pointer-events-auto flex items-center gap-4">
        {/* Me */}
        <div className="flex flex-col items-end">
          <span className="text-[10px] text-gray-400 font-tech uppercase">VOCÊ</span>
          <span className="font-arcade text-white text-sm font-bold tracking-widest text-neon-cyan">{myName}</span>
        </div>

        <div className="h-8 w-px bg-white/10" />

        {/* Partner */}
        <div className="flex flex-col items-end">
           <span className="text-[10px] text-gray-400 font-tech uppercase">PARCEIRO</span>
           <div className="flex items-center gap-2">
             <span className={`font-arcade text-sm font-bold tracking-widest ${isConnected ? 'text-white' : 'text-gray-500'}`}>
               {partnerName}
             </span>
             <div className="relative flex items-center justify-center">
                {isConnected ? (
                  <>
                    <div className="absolute w-3 h-3 bg-green-500 rounded-full animate-ping opacity-75" />
                    <div className="w-2 h-2 bg-green-500 rounded-full" />
                  </>
                ) : isRetrying ? (
                   <div className="w-2 h-2 bg-yellow-500 rounded-full animate-pulse" />
                ) : (
                   <div className="w-2 h-2 bg-red-500 rounded-full" />
                )}
             </div>
           </div>
           {isRetrying && !isConnected && <span className="text-[8px] text-yellow-500 animate-pulse">Conectando...</span>}
        </div>
      </div>
    </div>
  );
};

export default TopBar;
