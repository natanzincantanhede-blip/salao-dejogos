import React, { useState, useEffect, useRef } from 'react';
import { ArrowLeft, Crosshair, Shield, Scan, Bomb, RotateCcw, Play, AlertCircle, Radar, Map as MapIcon, Target, Anchor } from 'lucide-react';
import { PlayerId } from '../types';
import { NetworkManager } from '../utils/NetworkManager';
import GameOverScreen from './GameOverScreen';

// --- CONSTANTS ---
const BOARD_SIZE = 10;

const SHIPS_CONFIG = [
  { id: 'carrier', name: 'Porta-Aviões', size: 5, ability: 'Bombardeio Aéreo', icon: '✈️', cooldown: 4, desc: 'Ataca 3 casas aleatórias ao redor do alvo' },
  { id: 'battleship', name: 'Encouraçado', size: 4, ability: 'Disparo Pesado', icon: '💥', cooldown: 3, desc: 'Dano massivo em uma única casa' },
  { id: 'cruiser', name: 'Cruzador', size: 3, ability: 'Tiro em Linha', icon: '🎯', cooldown: 3, desc: 'Ataca 3 casas em linha' },
  { id: 'submarine', name: 'Submarino', size: 3, ability: 'Ataque Submerso', icon: '🫧', cooldown: 4, desc: 'Ignora defesa inimiga' },
  { id: 'destroyer', name: 'Destroyer', size: 2, ability: 'Varredura Rápida', icon: '⚡', cooldown: 2, desc: 'Ataca duas casas diferentes' },
];

type CellState = 'empty' | 'ship' | 'hit' | 'miss' | 'shield_hit' | 'revealed_ship' | 'revealed_water';
type Orientation = 'horizontal' | 'vertical';
type GamePhase = 'setup' | 'waiting_opponent' | 'playing' | 'gameover_win' | 'gameover_loss';
type AbilityType = 'normal' | 'bombardment' | 'heavy' | 'line' | 'submerged' | 'sweep' | 'radar' | 'defense';
type ViewMode = 'radar' | 'fleet'; // For Mobile: Radar = Enemy Board, Fleet = My Board

interface Cell {
  x: number;
  y: number;
  state: CellState;
  shipId?: string;
  isDefended?: boolean;
  animating?: string; // 'explode', 'splash', 'scan'
}

interface Ship {
  id: string; 
  configId: string; 
  x: number;
  y: number;
  orientation: Orientation;
  hits: number;
  sunk: boolean;
  cooldownTurns: number; 
}

interface FrotaEmSilencioProps {
  onExit: () => void;
  playerId: PlayerId;
  network: NetworkManager | null;
  isConnected: boolean;
}

const FrotaEmSilencio: React.FC<FrotaEmSilencioProps> = ({ onExit, playerId, network, isConnected }) => {
  // --- STATE ---
  const [phase, setPhase] = useState<GamePhase>('setup');
  const [turn, setTurn] = useState<PlayerId>('natan'); 
  const [myBoard, setMyBoard] = useState<Cell[][]>([]);
  const [enemyBoard, setEnemyBoard] = useState<Cell[][]>([]);
  const [myShips, setMyShips] = useState<Ship[]>([]);
  const [logs, setLogs] = useState<string[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>('fleet'); // Start viewing own fleet
  const [enemyShipsSunkCount, setEnemyShipsSunkCount] = useState(0);
  
  // Setup State
  const [selectedShipConfig, setSelectedShipConfig] = useState<string | null>(null);
  const [orientation, setOrientation] = useState<Orientation>('horizontal');
  const [opponentReady, setOpponentReady] = useState(false);
  const [amIReady, setAmIReady] = useState(false);

  // Gameplay State
  const [selectedAbility, setSelectedAbility] = useState<AbilityType>('normal');
  const [abilityShipId, setAbilityShipId] = useState<string | null>(null);
  const [pendingAttacks, setPendingAttacks] = useState<number>(0);

  // Refs for sync
  const myBoardRef = useRef(myBoard);
  const myShipsRef = useRef(myShips);
  
  useEffect(() => { myBoardRef.current = myBoard; }, [myBoard]);
  useEffect(() => { myShipsRef.current = myShips; }, [myShips]);

  // --- INIT ---
  useEffect(() => {
    initBoards();
  }, []);

  const initBoards = () => {
    const createBoard = () => Array(BOARD_SIZE).fill(null).map((_, y) => 
      Array(BOARD_SIZE).fill(null).map((_, x) => ({ x, y, state: 'empty' }))
    );
    setMyBoard(createBoard());
    setEnemyBoard(createBoard());
    setLogs(['Comandante, posicione sua frota!']);
  };

  const addLog = (msg: string) => {
    setLogs(prev => [msg, ...prev].slice(0, 4));
  };

  // --- NETWORKING ---
  useEffect(() => {
    if (!network) return;

    const handleGameEvent = (data: any) => {
      // Setup Handshake
      if (data.type === 'FES_READY') {
        setOpponentReady(true);
        addLog("Oponente está pronto!");
        if (amIReady) startGame();
      }
      
      // Gameplay Events
      if (data.type === 'FES_ATTACK') handleIncomingAttack(data.payload);
      if (data.type === 'FES_RESULT') handleAttackResult(data.payload);
      if (data.type === 'FES_RADAR') handleIncomingRadar(data.payload);
      if (data.type === 'FES_RADAR_RESULT') handleRadarResult(data.payload);
    };

    network.on('GAME_EVENT', handleGameEvent);
    return () => { network.off('GAME_EVENT', handleGameEvent); };
  }, [network, amIReady]);

  // Check Victory Condition
  useEffect(() => {
    if (enemyShipsSunkCount >= SHIPS_CONFIG.length) {
      setPhase('gameover_win');
    }
  }, [enemyShipsSunkCount]);

  const startGame = () => {
    setPhase('playing');
    setTurn('natan'); // Natan always starts
    setViewMode('radar'); // Switch view to attack
    addLog('SISTEMAS ONLINE. BATALHA INICIADA!');
  };

  // --- SETUP LOGIC ---
  const handlePlaceShip = (x: number, y: number) => {
    if (phase !== 'setup' || !selectedShipConfig) return;

    const config = SHIPS_CONFIG.find(c => c.id === selectedShipConfig);
    if (!config) return;

    // Check collision and bounds
    for (let i = 0; i < config.size; i++) {
      const px = orientation === 'horizontal' ? x + i : x;
      const py = orientation === 'vertical' ? y + i : y;
      if (px >= BOARD_SIZE || py >= BOARD_SIZE) return; 
      if (myBoard[py][px].state === 'ship') return; 
    }

    const newBoard = [...myBoard];
    const shipId = Math.random().toString();
    const coords = [];

    for (let i = 0; i < config.size; i++) {
      const px = orientation === 'horizontal' ? x + i : x;
      const py = orientation === 'vertical' ? y + i : y;
      newBoard[py][px] = { ...newBoard[py][px], state: 'ship', shipId };
      coords.push({x: px, y: py});
    }

    setMyBoard(newBoard);
    setMyShips([...myShips, {
      id: shipId,
      configId: config.id,
      x, y,
      orientation,
      hits: 0,
      sunk: false,
      cooldownTurns: 0
    }]);
    setSelectedShipConfig(null);
  };

  const handleConfirmSetup = () => {
    if (myShips.length < SHIPS_CONFIG.length) {
      addLog('ERRO: Frota incompleta!');
      return;
    }
    setAmIReady(true);
    network?.send('GAME_EVENT', { type: 'FES_READY' });
    
    if (opponentReady) startGame();
    else {
      setPhase('waiting_opponent');
      addLog('Aguardando conexão inimiga...');
    }
  };

  // --- GAMEPLAY LOGIC ---

  const handleCellClick = (x: number, y: number, isEnemyBoard: boolean) => {
    if (phase === 'setup' && !isEnemyBoard) {
      handlePlaceShip(x, y);
      return;
    }

    if (phase !== 'playing') return;
    if (turn !== playerId) {
      addLog("Aguarde seu turno!");
      return;
    }

    // Defensive Abilities (On My Board)
    if (!isEnemyBoard) {
      if (selectedAbility === 'defense') {
        const cell = myBoard[y][x];
        if (cell.state === 'ship' && cell.shipId) applyDefense(cell.shipId);
      }
      return;
    }

    // Offensive Abilities (On Enemy Board)
    if (isEnemyBoard) {
      if (enemyBoard[y][x].state !== 'empty' && enemyBoard[y][x].state !== 'revealed_ship') return; // Already hit/missed
      
      if (selectedAbility === 'radar') performRadar(x, y);
      else performAttack(x, y);
    }
  };

  const performAttack = (x: number, y: number) => {
    const payload: any = { x, y, type: selectedAbility };
    if (selectedAbility === 'line') payload.orientation = orientation; 

    network?.send('GAME_EVENT', { type: 'FES_ATTACK', payload });
    
    // Apply Cooldowns
    if (abilityShipId) {
      const ship = myShips.find(s => s.id === abilityShipId);
      if (ship) {
        const conf = SHIPS_CONFIG.find(c => c.id === ship.configId);
        if (conf) updateShipCooldown(abilityShipId, conf.cooldown);
      }
    }

    // Handle 'Sweep' multi-attack logic
    if (selectedAbility === 'sweep' && pendingAttacks > 1) {
      setPendingAttacks(prev => prev - 1);
      // Optimistic update
      const newEnemy = [...enemyBoard];
      newEnemy[y][x].state = 'hit'; // Temporary visual
      setEnemyBoard(newEnemy);
      return;
    }

    endTurn();
  };

  const performRadar = (x: number, y: number) => {
    network?.send('GAME_EVENT', { type: 'FES_RADAR', payload: { x, y } });
    
    // Visual Scan Effect
    const newEnemy = [...enemyBoard];
    for(let dy=-1; dy<=1; dy++) {
      for(let dx=-1; dx<=1; dx++) {
        if (y+dy >=0 && y+dy<BOARD_SIZE && x+dx >=0 && x+dx<BOARD_SIZE)
          newEnemy[y+dy][x+dx].animating = 'scan';
      }
    }
    setEnemyBoard(newEnemy);
    setTimeout(() => {
      setEnemyBoard(prev => prev.map(row => row.map(c => ({...c, animating: undefined}))));
    }, 1000);

    endTurn();
  };

  const applyDefense = (shipId: string) => {
    const ship = myShips.find(s => s.id === shipId);
    if (!ship || ship.cooldownTurns > 0) return;

    const newBoard = [...myBoard];
    newBoard.forEach(row => row.forEach(cell => {
      if (cell.shipId === shipId) cell.isDefended = true;
    }));
    setMyBoard(newBoard);
    updateShipCooldown(shipId, 3);
    addLog('Escudos de Defesa Ativados!');
    endTurn();
  };

  const endTurn = () => {
    setTurn(playerId === 'natan' ? 'miojo' : 'natan');
    setSelectedAbility('normal');
    setAbilityShipId(null);
    setPendingAttacks(0);
    
    // Reduce cooldowns
    const newShips = myShips.map(s => ({
      ...s,
      cooldownTurns: Math.max(0, s.cooldownTurns - 1)
    }));
    setMyShips(newShips);
  };

  const updateShipCooldown = (shipId: string, turns: number) => {
    const newShips = myShips.map(s => s.id === shipId ? { ...s, cooldownTurns: turns } : s);
    setMyShips(newShips);
  };

  // --- INCOMING HANDLERS ---

  const handleIncomingAttack = (payload: any) => {
    const { x, y, type, orientation } = payload;
    let targets: {x: number, y: number}[] = [];

    // Calculate Targets based on Ability
    if (['normal', 'submerged', 'heavy', 'sweep'].includes(type)) {
      targets.push({x, y});
    } else if (type === 'bombardment') {
      targets.push({x, y});
      // Add random neighbors
      const neighbors = [
        {x: x+1, y}, {x: x-1, y}, {x, y: y+1}, {x, y: y-1},
        {x: x+1, y: y+1}, {x: x-1, y: y-1}, {x: x+1, y: y-1}, {x: x-1, y: y+1}
      ].filter(n => n.x >= 0 && n.x < BOARD_SIZE && n.y >= 0 && n.y < BOARD_SIZE);
      
      for(let i=0; i<2; i++) {
        if(neighbors.length > 0) {
          const idx = Math.floor(Math.random() * neighbors.length);
          targets.push(neighbors[idx]);
          neighbors.splice(idx, 1);
        }
      }
    } else if (type === 'line') {
      targets.push({x, y});
      if (orientation === 'horizontal') {
        if (x > 0) targets.push({x: x-1, y});
        if (x < BOARD_SIZE-1) targets.push({x: x+1, y});
      } else {
        if (y > 0) targets.push({x, y: y-1});
        if (y < BOARD_SIZE-1) targets.push({x, y: y+1});
      }
    }

    const results: any[] = [];
    const newBoard = [...myBoardRef.current];
    const newShips = [...myShipsRef.current];
    let hitSomething = false;

    targets.forEach(t => {
      const cell = newBoard[t.y][t.x];
      
      // Determine Hit/Miss
      if (cell.state === 'empty' || cell.state === 'revealed_water') {
        cell.state = 'miss';
        cell.animating = 'splash';
        results.push({ x: t.x, y: t.y, status: 'miss' });
      } else if (cell.state === 'ship' || cell.state === 'revealed_ship') {
        hitSomething = true;
        if (cell.isDefended && type !== 'submerged') {
          cell.state = 'shield_hit';
          cell.isDefended = false;
          cell.animating = 'shield';
          results.push({ x: t.x, y: t.y, status: 'shield_hit' });
        } else {
          cell.state = 'hit';
          cell.animating = 'explode';
          results.push({ x: t.x, y: t.y, status: 'hit' });
          
          if (cell.shipId) {
            const ship = newShips.find(s => s.id === cell.shipId);
            if (ship) {
              ship.hits += 1;
              const config = SHIPS_CONFIG.find(c => c.id === ship.configId);
              if (config && ship.hits >= config.size) {
                ship.sunk = true;
                results[results.length-1].sunkShipId = ship.id; 
                results[results.length-1].sunkShipConfigId = config.id;
              }
            }
          }
        }
      }
    });

    setMyBoard(newBoard);
    setMyShips(newShips);
    addLog(hitSomething ? "ALERTA: Impacto detectado!" : "Inimigo errou o alvo.");

    if (newShips.every(s => s.sunk)) {
      setPhase('gameover_loss');
    }

    network?.send('GAME_EVENT', { type: 'FES_RESULT', payload: { results } });
    setTurn(playerId);
  };

  const handleAttackResult = (payload: { results: any[] }) => {
    const { results } = payload;
    const newEnemyBoard = [...enemyBoard];

    results.forEach(res => {
      const cell = newEnemyBoard[res.y][res.x];
      cell.state = res.status;
      cell.animating = res.status === 'hit' ? 'explode' : res.status === 'miss' ? 'splash' : 'shield';
      
      if (res.sunkShipConfigId) {
        const config = SHIPS_CONFIG.find(c => c.id === res.sunkShipConfigId);
        addLog(`ALVO ELIMINADO: ${config?.name}!`);
        // Track victory progress
        setEnemyShipsSunkCount(prev => prev + 1);
      }
    });
    setEnemyBoard(newEnemyBoard);
    setTimeout(() => {
      setEnemyBoard(prev => prev.map(row => row.map(c => ({...c, animating: undefined}))));
    }, 1000);
  };

  const handleIncomingRadar = (payload: { x: number, y: number }) => {
    const { x, y } = payload;
    const cells = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const py = y + dy;
        const px = x + dx;
        if (px >= 0 && px < BOARD_SIZE && py >= 0 && py < BOARD_SIZE) {
          const cell = myBoardRef.current[py][px];
          // Provide info but don't reveal exact ship locations, only presence
          const hasShip = ['ship', 'hit', 'shield_hit', 'revealed_ship'].includes(cell.state);
          cells.push({ x: px, y: py, hasShip });
        }
      }
    }
    network?.send('GAME_EVENT', { type: 'FES_RADAR_RESULT', payload: { cells } });
    setTurn(playerId);
  };

  const handleRadarResult = (payload: { cells: {x: number, y: number, hasShip: boolean}[] }) => {
    const { cells } = payload;
    const newEnemyBoard = [...enemyBoard];
    let found = 0;
    cells.forEach(c => {
       const cell = newEnemyBoard[c.y][c.x];
       if (cell.state === 'empty') {
         cell.state = c.hasShip ? 'revealed_ship' : 'revealed_water';
         if(c.hasShip) found++;
       }
    });
    setEnemyBoard(newEnemyBoard);
    addLog(`Radar: ${found} sinais detectados.`);
  };

  // --- RENDER HELPERS ---
  const renderCell = (cell: Cell, isEnemy: boolean) => {
    let bgColor = 'bg-slate-900/40';
    let borderColor = 'border-white/5';
    let content = null;
    let animationClass = '';

    // Determine Base Appearance
    if (isEnemy) {
      if (cell.state === 'hit') {
        bgColor = 'bg-red-500/20';
        borderColor = 'border-red-500';
        content = <Bomb className="text-red-500 animate-pulse" size={16} />;
      } else if (cell.state === 'miss') {
        bgColor = 'bg-slate-800/80';
        content = <div className="w-2 h-2 bg-white/20 rounded-full" />;
      } else if (cell.state === 'shield_hit') {
        bgColor = 'bg-blue-500/20';
        content = <Shield className="text-blue-400" size={16} />;
      } else if (cell.state === 'revealed_ship') {
        bgColor = 'bg-yellow-500/10';
        borderColor = 'border-yellow-500/50';
        content = <AlertCircle className="text-yellow-500 animate-pulse" size={14} />;
      } else if (cell.state === 'revealed_water') {
        content = <span className="text-slate-700 text-[10px]">~</span>;
      }
    } else {
      // My Board
      if (cell.state === 'ship') {
        bgColor = 'bg-gray-600';
        borderColor = 'border-gray-500';
        if (cell.isDefended) {
          bgColor = 'bg-blue-900/60';
          borderColor = 'border-neon-cyan';
        }
      } else if (cell.state === 'hit') {
        bgColor = 'bg-red-900/80';
        content = <Bomb className="text-white" size={16} />;
      } else if (cell.state === 'miss') {
        content = <div className="w-2 h-2 bg-white/30 rounded-full" />;
      }
    }

    // Temporary Animations
    if (cell.animating === 'explode') animationClass = 'animate-ping bg-red-500';
    if (cell.animating === 'splash') animationClass = 'animate-ping bg-white';
    if (cell.animating === 'scan') animationClass = 'bg-green-500/50 transition-colors duration-500';

    return (
      <button 
        key={`${cell.x}-${cell.y}`}
        onClick={() => handleCellClick(cell.x, cell.y, isEnemy)}
        className={`relative w-full h-full border ${borderColor} ${bgColor} flex items-center justify-center transition-all duration-200 active:scale-95 overflow-hidden group`}
      >
        {/* Grid Line Effects */}
        <div className="absolute inset-0 border border-white/5 pointer-events-none group-hover:border-white/20" />
        
        {/* Content */}
        <div className="relative z-10">{content}</div>

        {/* Animation Overlay */}
        {cell.animating && (
          <div className={`absolute inset-0 z-20 ${animationClass} opacity-50`} />
        )}
      </button>
    );
  };

  if (!isConnected) return <div className="fixed inset-0 flex items-center justify-center text-white bg-slate-900 z-50">Conectando ao sistema naval...</div>;

  return (
    <div className="fixed inset-0 z-40 bg-slate-950 flex flex-col text-white overflow-hidden font-tech touch-none">
      
      {/* BACKGROUND GRID FX */}
      <div className="absolute inset-0 z-0 opacity-20 pointer-events-none" style={{
        backgroundImage: 'linear-gradient(rgba(0, 255, 157, 0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(0, 255, 157, 0.1) 1px, transparent 1px)',
        backgroundSize: '40px 40px'
      }} />

      {/* GAME OVER SCREEN */}
      {(phase === 'gameover_win' || phase === 'gameover_loss') && (
        <GameOverScreen result={phase === 'gameover_win' ? 'victory' : 'defeat'} onExit={onExit} />
      )}

      {/* TOP BAR */}
      <div className="h-16 bg-slate-900/90 backdrop-blur border-b border-white/10 flex items-center justify-between px-4 shrink-0 z-20">
        <button onClick={onExit} className="p-2 hover:bg-white/10 rounded-full"><ArrowLeft className="text-gray-400" /></button>
        
        <div className="flex flex-col items-center">
          <h1 className="font-arcade text-neon-cyan tracking-wider text-lg shadow-neon">FROTA EM SILÊNCIO</h1>
          {phase === 'playing' && (
            <div className={`text-xs font-bold px-3 py-0.5 rounded-full ${turn === playerId ? 'bg-green-500/20 text-green-400 border border-green-500' : 'bg-red-500/20 text-red-400 border border-red-500'}`}>
              {turn === playerId ? 'SUA VEZ DE ATACAR' : 'AGUARDANDO INIMIGO'}
            </div>
          )}
        </div>
        
        <div className="w-10" /> {/* Spacer */}
      </div>

      {/* MAIN GAME AREA */}
      <div className="flex-1 relative overflow-hidden flex flex-col">
        
        {/* VIEW TOGGLE (MOBILE) */}
        {phase === 'playing' && (
          <div className="flex w-full bg-slate-900 border-b border-white/10 z-10">
            <button 
              onClick={() => setViewMode('radar')} 
              className={`flex-1 py-3 flex items-center justify-center gap-2 text-sm font-bold transition-colors ${viewMode === 'radar' ? 'bg-red-900/30 text-red-400 border-b-2 border-red-500' : 'text-gray-500'}`}
            >
              <Target size={18} /> RADAR TÁTICO (ATACAR)
            </button>
            <button 
              onClick={() => setViewMode('fleet')} 
              className={`flex-1 py-3 flex items-center justify-center gap-2 text-sm font-bold transition-colors ${viewMode === 'fleet' ? 'bg-blue-900/30 text-blue-400 border-b-2 border-blue-500' : 'text-gray-500'}`}
            >
              <Anchor size={18} /> MINHA FROTA (DEFENDER)
            </button>
          </div>
        )}

        {/* CONTENT AREA */}
        <div className="flex-1 relative p-4 flex items-center justify-center">
          
          {/* SETUP SCREEN */}
          {phase === 'setup' && (
             <div className="w-full max-w-md flex flex-col items-center">
               <h3 className="text-yellow-400 font-arcade mb-4 animate-pulse">POSICIONE SUA FROTA</h3>
               <div className="aspect-square w-full bg-slate-900/80 border-2 border-blue-500/50 rounded-lg p-1 shadow-2xl relative">
                  <div className="grid grid-cols-10 grid-rows-10 w-full h-full gap-0.5">
                    {myBoard.map((row, y) => row.map((cell, x) => renderCell(cell, false)))}
                  </div>
               </div>
               
               <div className="flex gap-4 mt-6 w-full">
                 <button onClick={() => setOrientation(o => o === 'horizontal' ? 'vertical' : 'horizontal')} className="p-4 bg-slate-800 rounded border border-white/20 active:bg-white/10">
                   <RotateCcw size={24} className={orientation === 'vertical' ? 'rotate-90 transition-transform' : 'transition-transform'} />
                 </button>
                 <button onClick={handleConfirmSetup} disabled={myShips.length < 5} className="flex-1 bg-neon-cyan text-black font-arcade font-bold rounded shadow-[0_0_15px_rgba(0,229,255,0.4)] disabled:opacity-50 disabled:shadow-none">
                   {amIReady ? 'AGUARDANDO...' : 'CONFIRMAR POSIÇÕES'}
                 </button>
               </div>
             </div>
          )}

          {/* PLAYING - RADAR VIEW */}
          {phase === 'playing' && viewMode === 'radar' && (
            <div className="w-full max-w-md flex flex-col items-center animate-in fade-in zoom-in duration-300">
               <div className="aspect-square w-full bg-slate-900/90 border-2 border-red-500/50 rounded-lg p-1 shadow-[0_0_30px_rgba(239,68,68,0.1)] relative overflow-hidden">
                  {/* Scan Line Animation */}
                  <div className="absolute inset-0 bg-gradient-to-b from-transparent via-red-500/10 to-transparent h-[20%] w-full animate-[gridMove_3s_linear_infinite] pointer-events-none z-0" />
                  
                  <div className="grid grid-cols-10 grid-rows-10 w-full h-full gap-0.5 relative z-10">
                    {enemyBoard.map((row, y) => row.map((cell, x) => renderCell(cell, true)))}
                  </div>
               </div>
               <div className="mt-4 w-full bg-black/50 p-2 rounded border border-white/10 h-16 overflow-hidden text-xs font-mono text-red-300">
                 {logs.map((l, i) => <div key={i} className="mb-1">&gt; {l}</div>)}
               </div>
            </div>
          )}

          {/* PLAYING - FLEET VIEW */}
          {phase === 'playing' && viewMode === 'fleet' && (
            <div className="w-full max-w-md flex flex-col items-center animate-in fade-in zoom-in duration-300">
               <div className="aspect-square w-full bg-slate-900/90 border-2 border-blue-500/50 rounded-lg p-1 shadow-[0_0_30px_rgba(59,130,246,0.1)] relative">
                  <div className="grid grid-cols-10 grid-rows-10 w-full h-full gap-0.5">
                    {myBoard.map((row, y) => row.map((cell, x) => renderCell(cell, false)))}
                  </div>
               </div>
               <div className="mt-4 flex justify-between w-full text-xs text-blue-300 px-2">
                 <span>NAVIOS RESTANTES: {myShips.filter(s => !s.sunk).length}</span>
                 <span>STATUS: {myShips.some(s => s.hits > 0) ? 'SOB ATAQUE' : 'SEGURO'}</span>
               </div>
            </div>
          )}

          {/* WAIT SCREEN */}
          {phase === 'waiting_opponent' && (
            <div className="flex flex-col items-center justify-center animate-pulse">
               <Radar size={64} className="text-neon-cyan mb-4 animate-spin" style={{animationDuration: '4s'}} />
               <h2 className="text-xl font-arcade">BUSCANDO SINAL...</h2>
            </div>
          )}

        </div>
      </div>

      {/* ABILITY BAR (FIXED BOTTOM) */}
      <div className="h-20 bg-slate-900 border-t border-white/10 flex items-center gap-2 px-2 overflow-x-auto shrink-0 z-30">
        {/* Basic Actions */}
        {phase === 'playing' && viewMode === 'radar' && (
          <>
            <button onClick={() => {setSelectedAbility('normal'); setAbilityShipId(null)}} className={`min-w-[70px] h-full flex flex-col items-center justify-center border-r border-white/10 ${selectedAbility === 'normal' ? 'bg-white/10 text-white' : 'text-gray-500'}`}>
              <Crosshair size={24} />
              <span className="text-[10px] mt-1">TIRO</span>
            </button>
            <button onClick={() => setSelectedAbility('radar')} className={`min-w-[70px] h-full flex flex-col items-center justify-center border-r border-white/10 ${selectedAbility === 'radar' ? 'bg-green-500/20 text-green-400' : 'text-gray-500'}`}>
              <Scan size={24} />
              <span className="text-[10px] mt-1">RADAR</span>
            </button>
          </>
        )}

        {/* Ship Abilities */}
        {SHIPS_CONFIG.map(config => {
          const placed = myShips.find(s => s.configId === config.id);
          const onCooldown = placed && placed.cooldownTurns > 0;
          const isSelected = abilityShipId === placed?.id;
          
          if (phase === 'setup') {
             return (
               <button 
                key={config.id}
                onClick={() => !placed && setSelectedShipConfig(config.id)}
                disabled={!!placed}
                className={`min-w-[60px] h-14 rounded border flex flex-col items-center justify-center ${selectedShipConfig === config.id ? 'border-neon-cyan bg-neon-cyan/20' : 'border-gray-700 bg-slate-800'} ${placed ? 'opacity-30' : ''}`}
               >
                 <span className="text-xl">{config.icon}</span>
                 <span className="text-[8px]">{config.size}x</span>
               </button>
             )
          }

          // In Game
          return (
            <button 
              key={config.id}
              onClick={() => {
                if (turn === playerId && placed && !placed.sunk && !onCooldown) {
                  setAbilityShipId(placed.id);
                  if(viewMode === 'fleet') {
                     setSelectedAbility('defense'); // If on fleet view, clicking ship selects defense
                  } else {
                     // Auto select offensive ability
                     if(config.id === 'carrier') setSelectedAbility('bombardment');
                     if(config.id === 'battleship') setSelectedAbility('heavy');
                     if(config.id === 'cruiser') setSelectedAbility('line');
                     if(config.id === 'submarine') setSelectedAbility('submerged');
                     if(config.id === 'destroyer') { setSelectedAbility('sweep'); setPendingAttacks(2); }
                  }
                }
              }}
              disabled={!placed || placed.sunk || onCooldown}
              className={`min-w-[60px] h-16 rounded border flex flex-col items-center justify-center relative transition-all
                ${isSelected ? 'border-neon-cyan bg-neon-cyan/10 -translate-y-1 shadow-lg shadow-neon-cyan/20' : 'border-gray-700 bg-slate-800'} 
                ${placed?.sunk ? 'opacity-30 grayscale' : ''}
                ${onCooldown ? 'opacity-50' : ''}
              `}
            >
              <span className="text-xl">{config.icon}</span>
              {onCooldown && <span className="absolute top-0 right-0 bg-red-500 text-white text-[10px] px-1 font-bold">{placed.cooldownTurns}</span>}
              {!onCooldown && !placed?.sunk && placed && <div className="absolute top-1 right-1 w-2 h-2 bg-green-500 rounded-full" />}
            </button>
          );
        })}
      </div>

    </div>
  );
};

export default FrotaEmSilencio;