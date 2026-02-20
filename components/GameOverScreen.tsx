import React from 'react';
import { Trophy, Skull, Home, RotateCcw } from 'lucide-react';

interface GameOverScreenProps {
  result: 'victory' | 'defeat';
  onExit: () => void;
  onRestart?: () => void;
}

const GameOverScreen: React.FC<GameOverScreenProps> = ({ result, onExit, onRestart }) => {
  const isWin = result === 'victory';

  return (
    <div className="absolute inset-0 z-[100] bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-4 animate-in fade-in duration-500">
      {/* Icon Container with Glow */}
      <div className="relative mb-8 group">
        <div className={`absolute inset-0 rounded-full blur-[50px] opacity-50 ${isWin ? 'bg-neon-green' : 'bg-red-600'}`} />
        <div className={`relative p-8 rounded-full border-4 ${isWin ? 'border-neon-green bg-slate-900/50' : 'border-red-500 bg-slate-900/50'} animate-bounce shadow-2xl`}>
          {isWin ? (
            <Trophy size={80} className="text-neon-green drop-shadow-[0_0_10px_rgba(0,255,157,0.8)]" />
          ) : (
            <Skull size={80} className="text-red-500 drop-shadow-[0_0_10px_rgba(239,68,68,0.8)]" />
          )}
        </div>
      </div>
      
      {/* Main Title */}
      <h2 className={`text-6xl md:text-8xl font-arcade font-black mb-4 tracking-widest text-center ${
        isWin 
          ? 'text-transparent bg-clip-text bg-gradient-to-b from-white to-neon-green drop-shadow-[0_0_20px_rgba(0,255,157,0.5)]' 
          : 'text-red-600 drop-shadow-[0_0_20px_rgba(239,68,68,0.5)]'
      }`}>
        {isWin ? 'VITÓRIA' : 'DERROTA'}
      </h2>
      
      {/* Subtitle */}
      <div className="flex items-center gap-2 mb-12">
        <div className={`h-px w-12 ${isWin ? 'bg-neon-green' : 'bg-red-500'}`} />
        <p className={`font-tech text-xl uppercase tracking-[0.2em] ${isWin ? 'text-green-200' : 'text-red-200'}`}>
          {isWin ? 'MISSÃO CUMPRIDA' : 'SISTEMA CRÍTICO'}
        </p>
        <div className={`h-px w-12 ${isWin ? 'bg-neon-green' : 'bg-red-500'}`} />
      </div>

      {/* Buttons */}
      <div className="flex flex-col md:flex-row gap-4 w-full max-w-md">
        <button 
          onClick={onExit}
          className={`flex-1 px-8 py-4 rounded-xl font-bold font-arcade flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 active:scale-95 shadow-lg
            ${isWin 
              ? 'bg-neon-green text-black hover:bg-white hover:shadow-[0_0_20px_rgba(0,255,157,0.6)]' 
              : 'bg-red-600 text-white hover:bg-red-500 hover:shadow-[0_0_20px_rgba(239,68,68,0.6)]'
            }`}
        >
          <Home size={24} />
          VOLTAR AO LOBBY
        </button>
        
        {onRestart && (
           <button 
             onClick={onRestart}
             className="flex-1 px-8 py-4 rounded-xl font-bold font-arcade flex items-center justify-center gap-3 bg-slate-800 text-white border border-white/10 hover:bg-slate-700 hover:border-white/30 transition-all duration-300"
           >
             <RotateCcw size={24} />
             REVANCHE
           </button>
        )}
      </div>
    </div>
  );
};

export default GameOverScreen;