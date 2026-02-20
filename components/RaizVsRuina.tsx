import React, { useState, useEffect, useRef } from 'react';
import { ArrowLeft, Skull, Flower, Zap, CircleDashed, RefreshCw, Play, Clock } from 'lucide-react';
import { PlayerId } from '../types';
import { NetworkManager } from '../utils/NetworkManager';
import GameOverScreen from './GameOverScreen';

// --- TYPES ---
type Role = 'plant' | 'zombie';
type GamePhase = 'setup' | 'playing' | 'gameover_plants_win' | 'gameover_zombies_win';

interface Entity {
  id: string;
  x: number;
  y: number;
  type: string;
  hp: number;
  maxHp: number;
}

interface Plant extends Entity {
  lastAttack?: number;
}

interface Zombie extends Entity {
  speed: number;
  lastAttack?: number;
}

interface Projectile {
  id: string;
  x: number;
  y: number;
  damage: number;
}

interface GameState {
  status: GamePhase;
  sun: number;
  shadow: number;
  plants: Plant[];
  zombies: Zombie[];
  projectiles: Projectile[];
  timeRemaining: number;
}

interface GameRoles {
  plantPlayer: PlayerId;
  zombiePlayer: PlayerId;
}

// --- CONSTANTS ---
const ROWS = 5;
const COLS = 9;
const GAME_DURATION = 180; // 3 minutes to survive

const PLANT_TYPES: Record<string, any> = {
  broto: { name: 'Broto', cost: 50, hp: 100, damage: 20, cooldown: 1500, icon: '🌱' },
  girassol: { name: 'Girassol', cost: 50, hp: 80, damage: 0, cooldown: 5000, icon: '🌻' },
  espinhosa: { name: 'Espinhosa', cost: 75, hp: 400, damage: 5, cooldown: 0, icon: '🌵' },
  dupla: { name: 'Dupla', cost: 125, hp: 100, damage: 20, cooldown: 750, icon: '🍒' }, 
  congelina: { name: 'Congelina', cost: 150, hp: 100, damage: 15, cooldown: 2000, icon: '❄️' },
  sniper: { name: 'Sniper', cost: 200, hp: 80, damage: 100, cooldown: 3000, icon: '🎯' }, 
  nuke: { name: 'Batata-Bomba', cost: 150, hp: 50, damage: 500, cooldown: 200, icon: '🥔' }, 
};

const ZOMBIE_TYPES: Record<string, any> = {
  basico: { name: 'Básico', cost: 50, hp: 150, speed: 0.05, damage: 20, icon: '🧟' },
  cone: { name: 'Cone', cost: 75, hp: 350, speed: 0.05, damage: 20, icon: '📐' },
  rapido: { name: 'Corredor', cost: 100, hp: 80, speed: 0.15, damage: 15, icon: '🏃' },
  ladrao: { name: 'Ladrão', cost: 60, hp: 70, speed: 0.25, damage: 10, icon: '💰' }, 
  balde: { name: 'Balde', cost: 125, hp: 650, speed: 0.05, damage: 20, icon: '🪣' },
  quimico: { name: 'Químico', cost: 150, hp: 250, speed: 0.07, damage: 50, icon: '🧪' }, 
  ninja: { name: 'Ninja', cost: 175, hp: 150, speed: 0.2, damage: 40, icon: '🥷' },
  futebol: { name: 'Futebol', cost: 200, hp: 500, speed: 0.15, damage: 30, icon: '🏈' }, 
  golem: { name: 'Golem', cost: 350, hp: 1500, speed: 0.02, damage: 60, icon: '🗿' }, 
  gigante: { name: 'Gigante', cost: 500, hp: 4000, speed: 0.01, damage: 500, icon: '👹' }, 
};

interface RaizVsRuinaProps {
  onExit: () => void;
  playerId: PlayerId;
  network: NetworkManager | null;
  isConnected: boolean;
}

const RaizVsRuina: React.FC<RaizVsRuinaProps> = ({ onExit, playerId, network, isConnected }) => {
  const [phase, setPhase] = useState<GamePhase>('setup');
  const [roles, setRoles] = useState<GameRoles>({ plantPlayer: 'natan', zombiePlayer: 'miojo' });
  const [gameState, setGameState] = useState<GameState>({
    status: 'setup',
    sun: 100,
    shadow: 100,
    plants: [],
    zombies: [],
    projectiles: [],
    timeRemaining: GAME_DURATION,
  });
  
  const [selectedUnit, setSelectedUnit] = useState<string | null>(null);
  const [scaleFactor, setScaleFactor] = useState(1);
  const boardContainerRef = useRef<HTMLDivElement>(null);

  const myRole: Role = roles.plantPlayer === playerId ? 'plant' : 'zombie';
  const isHost = playerId === 'natan'; 

  const stateRef = useRef(gameState);
  const rolesRef = useRef(roles);
  const lastTickRef = useRef<number>(0);
  const requestRef = useRef<number>(0);

  useEffect(() => { stateRef.current = gameState; }, [gameState]);
  useEffect(() => { rolesRef.current = roles; }, [roles]);

  useEffect(() => {
    const handleResize = () => {
      if (boardContainerRef.current) {
        const availableWidth = window.innerWidth;
        const requiredWidth = COLS * 84;
        const scale = Math.min(1, (availableWidth - 20) / requiredWidth);
        setScaleFactor(scale);
      }
    };
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleSpawnZombieLogic = (row: number, zombieType: string) => {
    const config = ZOMBIE_TYPES[zombieType];
    const currentState = stateRef.current;
    if (currentState.shadow >= config.cost) {
      const newZombie: Zombie = {
        id: Math.random().toString(),
        x: COLS - 0.5,
        y: row,
        type: zombieType,
        hp: config.hp,
        maxHp: config.hp,
        speed: config.speed
      };
      setGameState({
        ...currentState,
        shadow: currentState.shadow - config.cost,
        zombies: [...currentState.zombies, newZombie]
      });
    }
  };

  const handlePlacePlantLogic = (row: number, col: number, plantType: string) => {
    const config = PLANT_TYPES[plantType];
    const currentState = stateRef.current;
    if (currentState.plants.some(p => p.x === col && p.y === row)) return;
    if (currentState.sun >= config.cost) {
      const newPlant: Plant = {
        id: Math.random().toString(),
        x: col,
        y: row,
        type: plantType,
        hp: config.hp,
        maxHp: config.hp
      };
      setGameState({
        ...currentState,
        sun: currentState.sun - config.cost,
        plants: [...currentState.plants, newPlant]
      });
    }
  };

  useEffect(() => {
    if (isHost && isConnected && phase === 'playing') {
      startGameLoop();
    }
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [isHost, isConnected, phase]);

  useEffect(() => {
    if (!network) return;

    const handleGameEvent = (data: any) => {
      if (data.type === 'ROLES_UPDATE') setRoles(data.payload);
      if (data.type === 'START_GAME') {
        setPhase('playing');
        setGameState(prev => ({ ...prev, status: 'playing' }));
      }
      if (isHost) {
        if (data.type === 'CMD_SPAWN_ZOMBIE' && rolesRef.current.zombiePlayer !== 'natan') {
           handleSpawnZombieLogic(data.row, data.zombieType);
        }
        if (data.type === 'CMD_PLACE_PLANT' && rolesRef.current.plantPlayer !== 'natan') {
           handlePlacePlantLogic(data.row, data.col, data.plantType);
        }
      }
    };

    const handleStateUpdate = (payload: any) => {
      if (!isHost) {
        setGameState(payload);
        // Sync local phase with host status
        if (payload.status === 'gameover_plants_win' || payload.status === 'gameover_zombies_win') {
          setPhase(payload.status);
        }
      }
    };

    network.on('GAME_EVENT', handleGameEvent);
    network.on('STATE_UPDATE', handleStateUpdate);
    return () => { 
      network.off('GAME_EVENT', handleGameEvent);
      network.off('STATE_UPDATE', handleStateUpdate);
    };
  }, [network, isHost]);

  const handleSwapRoles = () => {
    if (!isHost) return;
    const newRoles = {
      plantPlayer: roles.zombiePlayer,
      zombiePlayer: roles.plantPlayer
    };
    setRoles(newRoles);
    network?.send('GAME_EVENT', { type: 'ROLES_UPDATE', payload: newRoles });
  };

  const handleStartGame = () => {
    if (!isHost) return;
    const initialState: GameState = {
      status: 'playing',
      sun: 150,
      shadow: 150,
      plants: [],
      zombies: [],
      projectiles: [],
      timeRemaining: GAME_DURATION,
    };
    setGameState(initialState);
    stateRef.current = initialState;
    setPhase('playing');
    network?.send('GAME_EVENT', { type: 'START_GAME' });
  };

  const startGameLoop = () => {
    lastTickRef.current = Date.now();
    const tick = () => {
      const now = Date.now();
      const delta = now - lastTickRef.current;
      if (delta > 50) { 
        updateGameLogic(delta);
        lastTickRef.current = now;
        network?.send('STATE_UPDATE', stateRef.current);
      }
      requestRef.current = requestAnimationFrame(tick);
    };
    requestRef.current = requestAnimationFrame(tick);
  };

  const updateGameLogic = (delta: number) => {
    const state = { ...stateRef.current };
    
    // Resource Gain
    if (Math.random() < 0.01) state.sun = Math.min(state.sun + 5, 999);
    if (Math.random() < 0.02) state.shadow = Math.min(state.shadow + 5, 999);

    // Timer Logic
    if (state.status === 'playing') {
      state.timeRemaining -= delta / 1000;
      if (state.timeRemaining <= 0) {
        state.status = 'gameover_plants_win'; // Plants survive = win
        setPhase('gameover_plants_win');
      }
    }

    state.plants.forEach(p => {
      const config = PLANT_TYPES[p.type];
      if (p.type === 'girassol') {
        if (!p.lastAttack) p.lastAttack = Date.now();
        if (Date.now() - p.lastAttack > config.cooldown) {
          state.sun += 25;
          p.lastAttack = Date.now();
        }
      } else if (config.damage > 0) {
        if (!p.lastAttack) p.lastAttack = 0;
        if (Date.now() - p.lastAttack > config.cooldown) {
          const hasZombie = state.zombies.some(z => z.y === p.y && z.x > p.x);
          if (hasZombie) {
            state.projectiles.push({ id: Math.random().toString(), x: p.x + 0.5, y: p.y, damage: config.damage });
            p.lastAttack = Date.now();
          }
        }
      }
    });

    state.zombies.forEach(z => {
      const plantsInRow = state.plants.filter(p => p.y === z.y && p.x > (z.x - 0.5) && p.x < z.x);
      if (plantsInRow.length > 0) {
        if (!z.lastAttack || Date.now() - z.lastAttack > 1000) {
          plantsInRow[0].hp -= z.damage || 10;
          z.lastAttack = Date.now();
        }
      } else {
        z.x -= z.speed || 0.05;
      }
    });

    state.projectiles.forEach(proj => { proj.x += 0.2; });
    state.projectiles = state.projectiles.filter(proj => {
      let hit = false;
      state.zombies.forEach(z => {
        if (!hit && z.y === proj.y && Math.abs(z.x - proj.x) < 0.3) {
           z.hp -= proj.damage;
           hit = true;
        }
      });
      return !hit && proj.x < COLS;
    });

    state.plants = state.plants.filter(p => p.hp > 0);
    state.zombies = state.zombies.filter(z => z.hp > 0);

    // Zombie Win Condition
    if (state.zombies.some(z => z.x < 0)) {
       state.status = 'gameover_zombies_win';
       setPhase('gameover_zombies_win');
    }

    setGameState(state);
  };

  const handleGridClick = (row: number, col: number) => {
    if (!selectedUnit || phase !== 'playing') return;
    if (myRole === 'plant') {
      if (col >= COLS) return;
      const config = PLANT_TYPES[selectedUnit];
      if (gameState.sun < config.cost) return;
      if (isHost) handlePlacePlantLogic(row, col, selectedUnit);
      else network?.send('GAME_EVENT', { type: 'CMD_PLACE_PLANT', row, col, plantType: selectedUnit });
    } else if (myRole === 'zombie') {
      const config = ZOMBIE_TYPES[selectedUnit];
      if (gameState.shadow < config.cost) return;
      if (isHost) handleSpawnZombieLogic(row, selectedUnit);
      else network?.send('GAME_EVENT', { type: 'CMD_SPAWN_ZOMBIE', row, zombieType: selectedUnit });
    }
  };

  const getResult = () => {
    if (phase === 'gameover_plants_win') return myRole === 'plant' ? 'victory' : 'defeat';
    if (phase === 'gameover_zombies_win') return myRole === 'zombie' ? 'victory' : 'defeat';
    return 'defeat';
  };

  if (!isConnected) return <div className="fixed inset-0 flex items-center justify-center text-white">Conectando...</div>;

  return (
    <div className="fixed inset-0 bg-slate-900 flex flex-col text-white overflow-hidden touch-none">
      
      {/* Game Over Screen Overlay */}
      {(phase === 'gameover_plants_win' || phase === 'gameover_zombies_win') && (
         <GameOverScreen result={getResult()} onExit={onExit} />
      )}

      {/* HEADER */}
      <div className="h-14 bg-slate-800 border-b border-white/10 flex items-center justify-between px-4 z-50 shrink-0">
        <button onClick={onExit}><ArrowLeft className="text-gray-400 hover:text-white" /></button>
        
        {/* Timer Display */}
        <div className="flex items-center gap-2 font-arcade text-white bg-black/30 px-3 py-1 rounded border border-white/10">
          <Clock size={16} className={gameState.timeRemaining < 30 ? 'text-red-500 animate-pulse' : 'text-blue-400'} />
          <span className={gameState.timeRemaining < 30 ? 'text-red-500' : ''}>
            {Math.floor(gameState.timeRemaining)}s
          </span>
        </div>

        <div className="flex gap-4 font-tech text-lg">
          <div className="flex items-center gap-1 text-yellow-400">
             <span>☀️</span> {Math.floor(gameState.sun)}
          </div>
          <div className="flex items-center gap-1 text-purple-400">
             <span>🌑</span> {Math.floor(gameState.shadow)}
          </div>
        </div>
      </div>

      {/* GAME AREA */}
      <div className="flex-1 relative flex items-center justify-center bg-black/50 overflow-hidden">
         
         {/* SETUP UI */}
         {phase === 'setup' && (
           <div className="absolute inset-0 z-20 bg-black/80 flex flex-col items-center justify-center p-4 text-center">
             <h2 className="text-3xl font-arcade mb-8">PREPARAÇÃO</h2>
             <div className="flex flex-col md:flex-row items-center gap-8 mb-8">
               <div className="flex items-center gap-4">
                 <Flower size={32} className="text-green-500" />
                 <div className="text-left">
                   <div className="text-xs text-gray-400">DEFESA</div>
                   <div className="font-bold">{roles.plantPlayer === 'natan' ? 'NATAN' : 'MIOJO'}</div>
                 </div>
               </div>
               {isHost && <button onClick={handleSwapRoles} className="p-2 bg-slate-700 rounded-full"><RefreshCw size={20}/></button>}
               <div className="flex items-center gap-4">
                 <Skull size={32} className="text-purple-500" />
                 <div className="text-left">
                   <div className="text-xs text-gray-400">ATAQUE</div>
                   <div className="font-bold">{roles.zombiePlayer === 'natan' ? 'NATAN' : 'MIOJO'}</div>
                 </div>
               </div>
             </div>
             {isHost ? (
               <button onClick={handleStartGame} className="px-8 py-3 bg-neon-cyan text-black font-bold font-arcade rounded flex items-center gap-2">
                 <Play fill="currentColor" size={16} /> INICIAR
               </button>
             ) : (
               <div className="flex items-center gap-2 text-gray-400 animate-pulse"><CircleDashed className="animate-spin" /> Aguardando Host...</div>
             )}
           </div>
         )}

         {/* SCALABLE GRID CONTAINER */}
         <div ref={boardContainerRef} 
              style={{ transform: `scale(${scaleFactor})`, transformOrigin: 'center center' }}
              className="relative transition-transform duration-300">
           <div 
             className="grid relative"
             style={{ 
               gridTemplateColumns: `repeat(${COLS}, 80px)`, 
               gridTemplateRows: `repeat(${ROWS}, 100px)`,
               gap: '4px'
             }}
           >
             {/* Cells */}
             {Array.from({ length: ROWS }).map((_, r) => (
               Array.from({ length: COLS }).map((_, c) => (
                 <div 
                   key={`${r}-${c}`}
                   onClick={() => handleGridClick(r, c)}
                   className={`border border-white/10 bg-slate-800/50 relative ${myRole === 'plant' && c < COLS-1 ? 'active:bg-white/10' : ''}`}
                 />
               ))
             ))}
             {/* Entities */}
             {gameState.plants.map(p => (
               <div key={p.id} className="absolute flex flex-col items-center justify-center transition-all duration-300 pointer-events-none"
                 style={{ left: `${p.x * 84}px`, top: `${p.y * 104}px`, width: '80px', height: '100px' }}>
                 <span className="text-4xl">{PLANT_TYPES[p.type]?.icon}</span>
                 <div className="w-10 h-1 bg-red-900 mt-1"><div className="h-full bg-green-500" style={{width: `${(p.hp/p.maxHp)*100}%`}}/></div>
               </div>
             ))}
             {gameState.zombies.map(z => (
               <div key={z.id} className="absolute flex flex-col items-center justify-center transition-all duration-100 pointer-events-none z-10"
                 style={{ left: `${z.x * 84}px`, top: `${z.y * 104}px`, width: '80px', height: '100px' }}>
                 <span className="text-4xl">{ZOMBIE_TYPES[z.type]?.icon}</span>
                 <div className="w-10 h-1 bg-red-900 mt-1"><div className="h-full bg-purple-500" style={{width: `${(z.hp/z.maxHp)*100}%`}}/></div>
               </div>
             ))}
             {gameState.projectiles.map(proj => (
               <div key={proj.id} className="absolute w-3 h-3 bg-green-400 rounded-full shadow-[0_0_10px_#4ade80] pointer-events-none"
                 style={{ left: `${proj.x * 84 + 40}px`, top: `${proj.y * 104 + 40}px` }} />
             ))}
           </div>
         </div>
      </div>

      {/* BOTTOM UNIT SELECTION */}
      <div className="h-24 bg-slate-800 border-t border-white/5 flex gap-2 p-2 overflow-x-auto shrink-0 z-40">
        {(myRole === 'plant' ? Object.entries(PLANT_TYPES) : Object.entries(ZOMBIE_TYPES)).map(([key, unit]) => (
            <button 
              key={key}
              onClick={() => setSelectedUnit(key)}
              className={`
                flex flex-col items-center justify-center min-w-[80px] rounded-lg border transition-all relative
                ${selectedUnit === key 
                  ? (myRole === 'plant' ? 'bg-green-500/20 border-green-500' : 'bg-purple-500/20 border-purple-500') 
                  : 'bg-slate-700 border-transparent'}
                ${(myRole === 'plant' ? gameState.sun : gameState.shadow) < unit.cost ? 'opacity-50' : ''}
              `}
            >
              <span className="text-2xl">{unit.icon}</span>
              <span className="text-[10px] font-bold mt-1">{unit.cost}</span>
            </button>
        ))}
      </div>
    </div>
  );
};

export default RaizVsRuina;