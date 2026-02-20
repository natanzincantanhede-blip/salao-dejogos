import React, { useState } from 'react';
import { Flower, Skull, Lock, ArrowLeft, KeyRound } from 'lucide-react';
import { PlayerId } from '../types';

interface IdentityScreenProps {
  onSelect: (id: PlayerId) => void;
  connectionError?: string | null;
}

const IdentityScreen: React.FC<IdentityScreenProps> = ({ onSelect, connectionError }) => {
  const [selectedId, setSelectedId] = useState<PlayerId | null>(null);
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const handleUserSelect = (id: PlayerId) => {
    setSelectedId(id);
    setLocalError(null);
    setPassword('');
  };

  const handleBack = () => {
    setSelectedId(null);
    setLocalError(null);
    setPassword('');
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    // Hardcoded credentials as requested
    if (selectedId === 'natan') {
      if (password === 'loversabrina') {
        onSelect('natan');
      } else {
        setLocalError('Senha incorreta.');
      }
    } else if (selectedId === 'miojo') {
      if (password === 'doupronatan') {
        onSelect('miojo');
      } else {
        setLocalError('Senha incorreta.');
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/90 flex flex-col items-center justify-center p-4">
      <h2 className="text-4xl font-arcade text-white mb-8">
        {selectedId ? `LOGIN: ${selectedId.toUpperCase()}` : 'QUEM É VOCÊ?'}
      </h2>

      {/* Global Connection Error (e.g. Account in use) */}
      {connectionError && !selectedId && (
        <div className="mb-6 p-4 bg-red-500/20 border border-red-500 text-red-200 rounded-lg font-tech flex items-center gap-2 animate-pulse">
          <Lock size={20} />
          {connectionError}
        </div>
      )}

      {!selectedId ? (
        // STEP 1: SELECT USER
        <div className="flex gap-8">
          <button 
            onClick={() => handleUserSelect('natan')}
            className="group flex flex-col items-center gap-4 p-8 bg-slate-800 rounded-2xl border-2 border-neon-green hover:bg-neon-green/10 transition-all hover:scale-105"
          >
            <div className="p-4 rounded-full bg-neon-green/20 group-hover:bg-neon-green/40">
              <Flower size={48} className="text-neon-green" />
            </div>
            <span className="text-2xl font-tech font-bold text-white">NATAN</span>
            <span className="text-sm text-neon-green font-arcade">DEFESA (HOST)</span>
          </button>

          <button 
             onClick={() => handleUserSelect('miojo')}
             className="group flex flex-col items-center gap-4 p-8 bg-slate-800 rounded-2xl border-2 border-neon-purple hover:bg-neon-purple/10 transition-all hover:scale-105"
          >
            <div className="p-4 rounded-full bg-neon-purple/20 group-hover:bg-neon-purple/40">
              <Skull size={48} className="text-neon-purple" />
            </div>
            <span className="text-2xl font-tech font-bold text-white">MIOJO</span>
            <span className="text-sm text-neon-purple font-arcade">ATAQUE (CLIENT)</span>
          </button>
        </div>
      ) : (
        // STEP 2: PASSWORD
        <form onSubmit={handleLogin} className="flex flex-col gap-6 w-full max-w-sm animate-float">
          <div className="relative group">
            <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none text-gray-500 group-focus-within:text-white">
              <KeyRound size={20} />
            </div>
            <input 
              type="password" 
              placeholder="Digite a senha..."
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`w-full bg-slate-800 border-2 ${selectedId === 'natan' ? 'focus:border-neon-green' : 'focus:border-neon-purple'} border-slate-600 rounded-xl py-3 pl-10 pr-4 text-white font-tech focus:outline-none transition-all`}
              autoFocus
            />
          </div>

          {localError && (
            <p className="text-red-400 font-bold text-center text-sm bg-red-500/10 p-2 rounded border border-red-500/50">
              {localError}
            </p>
          )}

          <button 
            type="submit"
            className={`w-full py-4 rounded-xl font-arcade font-bold text-xl transition-all shadow-lg
              ${selectedId === 'natan' 
                ? 'bg-neon-green text-black hover:bg-green-400 hover:shadow-[0_0_20px_#00ff9d]' 
                : 'bg-neon-purple text-white hover:bg-purple-500 hover:shadow-[0_0_20px_#b026ff]'
              }`}
          >
            ACESSAR SISTEMA
          </button>

          <button 
            type="button" 
            onClick={handleBack}
            className="text-gray-500 hover:text-white flex items-center justify-center gap-2 font-tech transition-colors"
          >
            <ArrowLeft size={16} /> Escolher outro usuário
          </button>
        </form>
      )}

      <p className="mt-12 text-gray-500 font-tech text-center opacity-50 text-xs">
        SISTEMA DE SEGURANÇA P2P v1.0<br/>Acesso restrito a pessoal autorizado.
      </p>
    </div>
  );
};

export default IdentityScreen;