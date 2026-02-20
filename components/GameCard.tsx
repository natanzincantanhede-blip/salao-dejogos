import React from 'react';
import { Game } from '../types';
import { Users, User, Gamepad2, Play } from 'lucide-react';

interface GameCardProps {
  game: Game;
}

const GameCard: React.FC<GameCardProps> = ({ game }) => {
  const getPlayerIcon = () => {
    switch (game.players) {
      case '1 Jogador': return <User size={14} />;
      case '2 Jogadores': return <Users size={14} />;
      case 'Coop': return <Users size={14} className="text-green-400" />;
      default: return <Gamepad2 size={14} />;
    }
  };

  return (
    <div className="group relative bg-slate-800/50 backdrop-blur-sm border border-white/10 rounded-xl overflow-hidden hover:border-neon-cyan/50 hover:shadow-[0_0_25px_rgba(0,229,255,0.3)] transition-all duration-300 ease-out transform hover:-translate-y-2">
      {/* Image Container */}
      <div className="relative h-48 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900 to-transparent z-10 opacity-60" />
        <img 
          src={game.image} 
          alt={game.title} 
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
        />
        <div className="absolute top-2 right-2 z-20 bg-black/60 backdrop-blur-md px-2 py-1 rounded text-xs font-tech font-bold text-white border border-white/10 flex items-center gap-1">
          {getPlayerIcon()}
          <span>{game.players}</span>
        </div>
      </div>

      {/* Content */}
      <div className="p-5 relative z-20">
        <h3 className="text-xl font-arcade font-bold text-white mb-1 group-hover:text-neon-cyan transition-colors truncate">
          {game.title}
        </h3>
        <p className="text-gray-400 text-sm font-tech mb-4 line-clamp-1">
          {game.description}
        </p>

        <button className="w-full bg-slate-700/50 hover:bg-neon-blue group-hover:bg-gradient-to-r from-neon-blue to-neon-purple text-white font-tech font-bold py-2 rounded-lg flex items-center justify-center gap-2 transition-all duration-300 border border-white/5 group-hover:border-transparent group-hover:shadow-lg">
          <Play size={16} fill="currentColor" />
          JOGAR AGORA
        </button>
      </div>
    </div>
  );
};

export default GameCard;
