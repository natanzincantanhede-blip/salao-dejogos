import React from 'react';
import { PlayCircle, Gamepad } from 'lucide-react';

interface LobbyProps {
  onEnter: () => void;
}

const Lobby: React.FC<LobbyProps> = ({ onEnter }) => {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen relative z-10 text-center px-4">
      {/* Animated Logo Container */}
      <div className="mb-8 relative animate-float">
        <div className="absolute inset-0 bg-neon-purple/30 blur-[60px] rounded-full" />
        <Gamepad size={120} className="text-white relative z-10 drop-shadow-[0_0_15px_rgba(255,255,255,0.5)]" />
      </div>

      <h1 className="text-5xl md:text-7xl font-arcade font-black text-transparent bg-clip-text bg-gradient-to-br from-white via-neon-cyan to-neon-purple mb-4 drop-shadow-lg tracking-wider">
        SALÃO DE JOGOS
      </h1>
      
      <p className="text-lg md:text-2xl font-tech text-cyan-200/80 mb-12 max-w-lg tracking-widest border-l-4 border-neon-pink pl-4">
        ESCOLHA UM JOGO. APERTE START.
      </p>

      <button 
        onClick={onEnter}
        className="group relative px-12 py-6 bg-transparent overflow-hidden rounded-full transition-all duration-300 hover:scale-105 active:scale-95"
      >
        {/* Button Background/Border Effects */}
        <div className="absolute inset-0 border-2 border-neon-cyan/50 rounded-full group-hover:border-neon-cyan group-hover:bg-neon-cyan/10 transition-all shadow-[0_0_20px_rgba(0,229,255,0.2)] group-hover:shadow-[0_0_40px_rgba(0,229,255,0.6)]" />
        
        <div className="relative z-10 flex items-center gap-4">
          <span className="text-2xl font-arcade font-bold text-white group-hover:text-neon-cyan transition-colors">
            ENTRAR NO SALÃO
          </span>
          <PlayCircle size={32} className="text-neon-pink animate-pulse-fast" />
        </div>
      </button>

      <footer className="absolute bottom-8 text-white/20 font-tech text-sm">
        PRESS START TO CONTINUE • INSERT COIN
      </footer>
    </div>
  );
};

export default Lobby;
