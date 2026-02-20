import React, { useState, useMemo } from 'react';
import { GAMES, CATEGORIES } from '../constants';
import GameCard from './GameCard';
import { Search, Grid, ArrowLeft } from 'lucide-react';

interface GameGridProps {
  onBack: () => void;
  onSelectGame: (gameId: string) => void;
}

const GameGrid: React.FC<GameGridProps> = ({ onBack, onSelectGame }) => {
  const [activeFilter, setActiveFilter] = useState('Todos');
  const [searchTerm, setSearchTerm] = useState('');

  const filteredGames = useMemo(() => {
    return GAMES.filter(game => {
      const matchesCategory = activeFilter === 'Todos' 
        ? true 
        : activeFilter === 'Coop' 
          ? game.players === 'Coop'
          : activeFilter === '1 Jogador'
            ? game.players === '1 Jogador'
            : activeFilter === '2 Jogadores'
              ? game.players === '2 Jogadores'
              : activeFilter === 'Online'
                ? game.players === 'Online'
                : activeFilter === 'Estratégia'
                  ? game.category === 'Estratégia'
                  : true;
      
      const matchesSearch = game.title.toLowerCase().includes(searchTerm.toLowerCase());
      
      return matchesCategory && matchesSearch;
    });
  }, [activeFilter, searchTerm]);

  return (
    <div className="min-h-screen pt-8 pb-32 px-4 md:px-8 max-w-7xl mx-auto relative z-10 flex flex-col">
      {/* Header */}
      <header className="flex flex-col md:flex-row justify-between items-center mb-10 gap-6">
        <div className="flex items-center gap-4 self-start md:self-auto">
          <button 
            onClick={onBack}
            className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-white transition-colors border border-white/10"
          >
            <ArrowLeft size={24} />
          </button>
          <div className="flex flex-col">
            <h2 className="text-2xl md:text-3xl font-arcade font-bold text-white flex items-center gap-2">
              <Grid className="text-neon-purple" />
              ARCADE LIBRARY
            </h2>
            <span className="text-sm font-tech text-gray-400">
              {filteredGames.length} JOGOS DISPONÍVEIS
            </span>
          </div>
        </div>

        {/* Search */}
        <div className="relative w-full md:w-96 group">
          <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
            <Search className="text-gray-500 group-focus-within:text-neon-cyan transition-colors" size={20} />
          </div>
          <input 
            type="text" 
            placeholder="Buscar jogo..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-900/80 border border-slate-700 text-white pl-10 pr-4 py-3 rounded-xl focus:outline-none focus:border-neon-cyan focus:shadow-[0_0_15px_rgba(0,229,255,0.2)] transition-all font-tech placeholder-gray-600"
          />
        </div>
      </header>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2 mb-8 justify-center md:justify-start">
        {CATEGORIES.map(category => (
          <button
            key={category}
            onClick={() => setActiveFilter(category)}
            className={`
              px-6 py-2 rounded-lg font-tech font-bold text-sm md:text-base transition-all duration-300 border
              ${activeFilter === category 
                ? 'bg-neon-purple/20 border-neon-purple text-neon-purple shadow-[0_0_15px_rgba(176,38,255,0.3)]' 
                : 'bg-slate-800/40 border-slate-700 text-gray-400 hover:border-gray-500 hover:text-white'
              }
            `}
          >
            {category.toUpperCase()}
          </button>
        ))}
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {filteredGames.length > 0 ? (
          filteredGames.map(game => (
            <div key={game.id} onClick={() => onSelectGame(game.id)} className="cursor-pointer">
              <GameCard game={game} />
            </div>
          ))
        ) : (
          <div className="col-span-full flex flex-col items-center justify-center py-20 text-gray-500">
            <Gamepad size={64} className="mb-4 opacity-20" />
            <p className="font-tech text-xl">Nenhum jogo encontrado nesta categoria.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default GameGrid;