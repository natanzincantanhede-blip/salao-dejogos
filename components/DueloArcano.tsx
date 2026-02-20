import React, { useState, useEffect, useRef } from 'react';
import { ArrowLeft, Flame, Snowflake, Sun, Zap, Shield, Heart, Skull, Ghost, Ban } from 'lucide-react';
import { PlayerId } from '../types';
import { NetworkManager } from '../utils/NetworkManager';
import GameOverScreen from './GameOverScreen';

// --- CONFIG ---
const GRAVITY = 0.6;
const FRICTION = 0.85;
const MOVE_SPEED = 5;
const JUMP_FORCE = -14;
const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 450;

// --- TYPES ---
type ClassType = 'fire' | 'ice' | 'light' | 'necro';
type GamePhase = 'select_class' | 'playing' | 'gameover_win' | 'gameover_loss';

interface Inputs {
  left: boolean;
  right: boolean;
  jump: boolean;
  s1: boolean;
  s2: boolean;
  s3: boolean;
}

interface PlayerState {
  id: PlayerId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  lives: number;
  facingRight: boolean;
  classType: ClassType;
  isGrounded: boolean;
  cooldowns: number[]; 
  buffs: { shield?: boolean; damageBoost?: boolean; frozen?: number; slowed?: number };
  color: string;
}

interface Projectile {
  id: string;
  owner: PlayerId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  type: number;
  classType: ClassType;
  life: number;
  angle: number; // For rotation FX
}

interface GameStatePacket {
  p1: PlayerState;
  p2: PlayerState;
  projs: Projectile[];
}

interface DueloArcanoProps {
  onExit: () => void;
  playerId: PlayerId;
  network: NetworkManager | null;
  isConnected: boolean;
}

// --- ASSETS ---
const PLATFORMS = [
  { x: 0, y: 400, w: 800, h: 50 },
  { x: 100, y: 280, w: 200, h: 20 },
  { x: 500, y: 280, w: 200, h: 20 },
  { x: 300, y: 150, w: 200, h: 20 },
];

const CLASSES = {
  fire: { 
    name: 'Pyromancer', 
    color: '#ef4444', 
    spells: [
      {icon: Flame, cost: 15, cd: 40, desc: 'Bola de Fogo'}, 
      {icon: Zap, cost: 40, cd: 180, desc: 'Explosão Súbita'}, 
      {icon:  (props:any)=><span {...props}>🔥</span>, cost: 50, cd: 400, desc: 'Fúria (Dano x2)'}
    ] 
  },
  ice: { 
    name: 'Cryomancer', 
    color: '#06b6d4', 
    spells: [
      {icon: Snowflake, cost: 15, cd: 50, desc: 'Estalactite'}, 
      {icon: (props:any)=><span {...props}>🌨️</span>, cost: 40, cd: 200, desc: 'Nevasca (Lento)'}, 
      {icon: (props:any)=><span {...props}>🧊</span>, cost: 60, cd: 500, desc: 'Congelamento Profundo'}
    ] 
  },
  light: { 
    name: 'Cleric', 
    color: '#eab308', 
    spells: [
      {icon: Sun, cost: 15, cd: 30, desc: 'Luz Sagrada'}, 
      {icon: Shield, cost: 50, cd: 300, desc: 'Escudo Divino'}, 
      {icon: Heart, cost: 60, cd: 600, desc: 'Cura Maior'}
    ] 
  },
  necro: {
    name: 'Necromancer',
    color: '#a855f7',
    spells: [
      {icon: Skull, cost: 20, cd: 45, desc: 'Raio de Osso'},
      {icon: Ghost, cost: 35, cd: 150, desc: 'Nuvem de Peste'},
      {icon: (props:any)=><span {...props}>🩸</span>, cost: 50, cd: 400, desc: 'Sifão de Vida'}
    ]
  }
};

// Utility: Linear Interpolation for smooth movement
const lerp = (start: number, end: number, t: number) => {
  return start * (1 - t) + end * t;
};

const DueloArcano: React.FC<DueloArcanoProps> = ({ onExit, playerId, network, isConnected }) => {
  // UI State
  const [phase, setPhase] = useState<GamePhase>('select_class');
  const [myClass, setMyClass] = useState<ClassType>('fire');
  const [enemyClass, setEnemyClass] = useState<ClassType | null>(null);

  // Engine Refs
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>(0);
  const inputsRef = useRef<Inputs>({ left: false, right: false, jump: false, s1: false, s2: false, s3: false });
  
  // HOST AUTHORITY STATE (Only used if I am Natan)
  const serverState = useRef({
    p1: createPlayer('natan', 100, 300, 'fire'), // Natan
    p2: createPlayer('miojo', 700, 300, 'ice'), // Miojo
    projectiles: [] as Projectile[],
  });

  // CLIENT INPUTS (Received from Miojo if I am Host)
  const clientInputsRef = useRef<Inputs>({ left: false, right: false, jump: false, s1: false, s2: false, s3: false });

  // RENDER STATE (Used for drawing)
  const renderState = useRef<GameStatePacket>({
    p1: createPlayer('natan', 100, 300, 'fire'),
    p2: createPlayer('miojo', 700, 300, 'ice'),
    projs: []
  });

  const targetState = useRef<GameStatePacket | null>(null);

  function createPlayer(id: PlayerId, x: number, y: number, cls: ClassType): PlayerState {
    return {
      id, x, y, vx: 0, vy: 0,
      hp: 100, maxHp: 100, mana: 100, maxMana: 100, lives: 3,
      facingRight: x < 400, classType: cls, isGrounded: false,
      cooldowns: [0, 0, 0], buffs: {}, color: CLASSES[cls].color
    };
  }

  // --- NETWORK LISTENERS ---
  useEffect(() => {
    if (!network) return;

    // 1. CLASS SELECTION
    network.on('GAME_EVENT', (data: any) => {
      if (data.type === 'CLASS_SELECT') {
        if (data.id !== playerId) setEnemyClass(data.cls);
        if (network.getHostAuthority()) {
          const target = data.id === 'natan' ? serverState.current.p1 : serverState.current.p2;
          target.classType = data.cls;
          target.color = CLASSES[data.cls as ClassType].color;
        }
      }
      if (data.type === 'GAME_START') {
        setPhase('playing');
        startGameLoop();
      }
    });

    // 2. INPUTS
    network.on('INPUT', (inputs: Inputs) => {
      if (network.getHostAuthority()) {
        clientInputsRef.current = inputs;
      }
    });

    // 3. STATE UPDATE
    network.on('STATE_UPDATE', (packet: GameStatePacket) => {
      if (!network.getHostAuthority()) {
        targetState.current = packet;
      }
    });

    return () => {
      network.off('GAME_EVENT', () => {});
      network.off('INPUT', () => {});
      network.off('STATE_UPDATE', () => {});
    };
  }, [network, playerId]);

  // --- INPUT CAPTURE ---
  useEffect(() => {
    const handleKey = (e: KeyboardEvent, isDown: boolean) => {
      if (phase !== 'playing') return;
      const k = e.key.toLowerCase();
      const map: any = { 
        'a': 'left', 'arrowleft': 'left',
        'd': 'right', 'arrowright': 'right',
        'w': 'jump', 'arrowup': 'jump',
        '1': 's1', 'j': 's1',
        '2': 's2', 'k': 's2',
        '3': 's3', 'l': 's3'
      };
      if (map[k]) inputsRef.current[map[k] as keyof Inputs] = isDown;
    };
    window.addEventListener('keydown', (e) => handleKey(e, true));
    window.addEventListener('keyup', (e) => handleKey(e, false));
    return () => { window.removeEventListener('keydown', (e) => handleKey(e, true)); window.removeEventListener('keyup', (e) => handleKey(e, false)); };
  }, [phase]);

  // --- MAIN LOOP ---
  const startGame = () => {
    if (!network) return;
    network.send('GAME_EVENT', { type: 'CLASS_SELECT', id: playerId, cls: myClass });
    
    if (network.getHostAuthority()) {
      serverState.current.p1 = createPlayer('natan', 100, 300, myClass);
      serverState.current.p2 = createPlayer('miojo', 700, 300, enemyClass || 'ice');
      serverState.current.projectiles = [];
      network.send('GAME_EVENT', { type: 'GAME_START' });
      setPhase('playing');
      startGameLoop();
    }
  };

  const startGameLoop = () => {
    if (requestRef.current) cancelAnimationFrame(requestRef.current);
    
    const loop = () => {
      if (network?.getHostAuthority()) {
        updatePhysics();
        sendState();
      } else {
        sendInputs();
        interpolateState();
      }
      
      draw();
      
      const p1Dead = renderState.current.p1.lives <= 0;
      const p2Dead = renderState.current.p2.lives <= 0;
      
      if (!p1Dead && !p2Dead) {
        requestRef.current = requestAnimationFrame(loop);
      } else {
        const iAmP1 = playerId === 'natan';
        const win = (iAmP1 && p2Dead) || (!iAmP1 && p1Dead);
        setPhase(win ? 'gameover_win' : 'gameover_loss');
      }
    };
    requestRef.current = requestAnimationFrame(loop);
  };

  const interpolateState = () => {
    const target = targetState.current;
    if (!target) return;

    const current = renderState.current;
    const SMOOTHING = 0.25;

    const lerpPlayer = (curr: PlayerState, tgt: PlayerState) => {
      curr.x = lerp(curr.x, tgt.x, SMOOTHING);
      curr.y = lerp(curr.y, tgt.y, SMOOTHING);
      curr.hp = tgt.hp;
      curr.mana = tgt.mana;
      curr.buffs = tgt.buffs;
      curr.lives = tgt.lives;
      curr.facingRight = tgt.facingRight;
      curr.color = tgt.color;
    };

    lerpPlayer(current.p1, target.p1);
    lerpPlayer(current.p2, target.p2);
    current.projs = target.projs;
  };

  // --- PHYSICS & SPELLS ---
  const updatePhysics = () => {
    const s = serverState.current;
    updatePlayer(s.p1, inputsRef.current); 
    updatePlayer(s.p2, clientInputsRef.current);

    s.projectiles.forEach(p => { 
      p.x += p.vx; 
      p.y += p.vy; 
      p.life--; 
      p.angle += 0.2; // Spin effect
    });
    s.projectiles = s.projectiles.filter(p => p.life > 0);

    checkCollisions(s.p1, s.projectiles);
    checkCollisions(s.p2, s.projectiles);

    renderState.current = { p1: s.p1, p2: s.p2, projs: s.projectiles };
  };

  const updatePlayer = (p: PlayerState, input: Inputs) => {
    if (p.lives <= 0) return;

    if (!p.buffs.frozen) {
      const speed = p.buffs.slowed ? MOVE_SPEED * 0.5 : MOVE_SPEED;
      if (input.left) { p.vx = -speed; p.facingRight = false; }
      else if (input.right) { p.vx = speed; p.facingRight = true; }
      else { p.vx *= FRICTION; }

      if (input.jump && p.isGrounded) {
        p.vy = JUMP_FORCE;
        p.isGrounded = false;
      }
    } else {
      p.buffs.frozen--;
      if (p.buffs.frozen <= 0) delete p.buffs.frozen;
    }

    p.vy += GRAVITY;
    p.x += p.vx;
    p.y += p.vy;

    p.isGrounded = false;
    PLATFORMS.forEach(plat => {
      if (p.vy >= 0 && p.y + 40 >= plat.y && p.y + 40 <= plat.y + plat.h + p.vy && p.x + 30 > plat.x && p.x < plat.x + plat.w) {
        p.y = plat.y - 40;
        p.vy = 0;
        p.isGrounded = true;
      }
    });

    if (p.x < 0) p.x = 0;
    if (p.x > CANVAS_WIDTH - 30) p.x = CANVAS_WIDTH - 30;
    if (p.y > CANVAS_HEIGHT) { p.hp = 0; }

    p.mana = Math.min(p.mana + 0.15, p.maxMana);
    p.cooldowns = p.cooldowns.map(c => Math.max(0, c - 1));
    
    if (input.s1) castSpell(p, 0);
    if (input.s2) castSpell(p, 1);
    if (input.s3) castSpell(p, 2);

    if (p.hp <= 0) {
      p.lives--;
      p.hp = p.maxHp;
      p.mana = p.maxMana;
      p.x = p.id === 'natan' ? 100 : 700;
      p.y = 0;
      p.vy = 0;
      p.buffs = {};
    }
  };

  const castSpell = (p: PlayerState, idx: number) => {
    if (p.cooldowns[idx] > 0) return;
    const def = CLASSES[p.classType].spells[idx];
    if (p.mana < def.cost) return;
    
    p.mana -= def.cost;
    p.cooldowns[idx] = def.cd;

    const dir = p.facingRight ? 1 : -1;
    const startX = p.x + (p.facingRight ? 40 : -10);

    if (p.classType === 'fire') {
      if (idx === 0) spawnProj(p.id, startX, p.y + 15, 12 * dir, 0, 1, 'fire', 60);
      if (idx === 1) spawnProj(p.id, p.x, p.y, 0, 0, 2, 'fire', 5); // AoE burst
      if (idx === 2) p.buffs.damageBoost = true;
    } else if (p.classType === 'ice') {
      if (idx === 0) spawnProj(p.id, startX, p.y + 15, 8 * dir, 0, 1, 'ice', 80);
      if (idx === 1) spawnProj(p.id, startX, p.y + 15, 6 * dir, Math.random() - 0.5, 2, 'ice', 100); // Slowing cloud
      if (idx === 2) spawnProj(p.id, startX, p.y + 15, 15 * dir, 0, 3, 'ice', 20); // Deep freeze
    } else if (p.classType === 'light') {
      if (idx === 0) spawnProj(p.id, startX, p.y + 15, 25 * dir, 0, 1, 'light', 20);
      if (idx === 1) p.buffs.shield = true;
      if (idx === 2) p.hp = Math.min(p.hp + 40, p.maxHp);
    } else if (p.classType === 'necro') {
      if (idx === 0) spawnProj(p.id, startX, p.y + 15, 10 * dir, 0, 1, 'necro', 60); // Bone bolt
      if (idx === 1) spawnProj(p.id, startX, p.y + 15, 4 * dir, 0, 2, 'necro', 150); // Plague cloud
      if (idx === 2) spawnProj(p.id, startX, p.y + 15, 12 * dir, 0, 3, 'necro', 30); // Life siphon
    }
  };

  const spawnProj = (owner: PlayerId, x: number, y: number, vx: number, vy: number, type: number, cls: ClassType, life: number) => {
    serverState.current.projectiles.push({
      id: Math.random().toString(), owner, x, y, vx, vy, type, classType: cls, life, angle: 0
    });
  };

  const checkCollisions = (p: PlayerState, projs: Projectile[]) => {
    projs.forEach(proj => {
      if (proj.owner === p.id) return;
      if (p.x < proj.x + 15 && p.x + 30 > proj.x - 15 && p.y < proj.y + 15 && p.y + 40 > proj.y - 15) {
        if (!p.buffs.shield) {
          let dmg = 10;
          if (proj.type === 1) dmg = 10;
          if (proj.type === 2) dmg = 15;
          if (proj.type === 3) dmg = 25;
          
          // Buff effects
          const attacker = proj.owner === 'natan' ? serverState.current.p1 : serverState.current.p2;
          if (attacker.buffs.damageBoost) dmg *= 2;

          p.hp -= dmg;

          // Special Effects
          if (proj.classType === 'ice' && proj.type === 2) p.buffs.slowed = 120;
          if (proj.classType === 'ice' && proj.type === 3) p.buffs.frozen = 90;
          if (proj.classType === 'fire' && proj.type === 2) { p.vx = 12 * Math.sign(proj.vx || 1); p.vy = -10; } // Knockback
          if (proj.classType === 'necro' && proj.type === 2) p.mana = Math.max(0, p.mana - 10);
          if (proj.classType === 'necro' && proj.type === 3) attacker.hp = Math.min(attacker.maxHp, attacker.hp + dmg); // Lifesteal
        } else {
           // Shield breaks
           p.buffs.shield = false;
        }
        proj.life = 0;
      }
    });
  };

  const sendState = () => {
    if (!network) return;
    network.send('STATE_UPDATE', {
      p1: serverState.current.p1,
      p2: serverState.current.p2,
      projs: serverState.current.projectiles
    });
  };

  const sendInputs = () => {
    if (!network) return;
    network.send('INPUT', inputsRef.current);
  };

  // --- DRAWING SYSTEM ---
  const draw = () => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { p1, p2, projs } = renderState.current;

    // Clear & Background
    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Platforms with neon glow
    ctx.shadowBlur = 10;
    ctx.shadowColor = '#3b82f6';
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#3b82f6';
    PLATFORMS.forEach(p => {
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.strokeRect(p.x, p.y, p.w, p.h);
    });
    ctx.shadowBlur = 0;

    // Draw Players
    [p1, p2].forEach(p => {
      if (p.lives <= 0) return;
      
      // Glow based on class
      ctx.shadowBlur = 20;
      ctx.shadowColor = p.color;
      
      // Body
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, 30, 40);
      
      // Eyes/Face direction
      ctx.fillStyle = '#fff';
      const eyeX = p.facingRight ? p.x + 20 : p.x + 4;
      ctx.fillRect(eyeX, p.y + 8, 6, 6);

      ctx.shadowBlur = 0;
      
      // Status Bars
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(p.x - 5, p.y - 12, 40, 4);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(p.x - 5, p.y - 12, 40 * (p.hp / p.maxHp), 4);
      
      // Mana Bar
      ctx.fillStyle = '#3b82f6';
      ctx.fillRect(p.x - 5, p.y - 6, 40 * (p.mana / p.maxMana), 2);
      
      // Status FX
      if (p.buffs.shield) {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(p.x+15, p.y+20, 30, 0, Math.PI*2); ctx.stroke();
      }
      if (p.buffs.frozen) {
        ctx.fillStyle = 'rgba(6, 182, 212, 0.5)';
        ctx.fillRect(p.x-5, p.y-5, 40, 50);
      }
    });

    // Draw Projectiles with FX
    projs.forEach(p => {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);

      // FX Config
      const color = CLASSES[p.classType].color;
      ctx.shadowBlur = 15;
      ctx.shadowColor = color;
      ctx.fillStyle = color;

      if (p.classType === 'fire') {
        // Fireball with trail
        ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = '#f97316'; // Orange core
        ctx.beginPath(); ctx.arc(-2, 0, 4, 0, Math.PI*2); ctx.fill();
      } else if (p.classType === 'ice') {
        // Diamond shape
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-5, -5, 10, 10);
      } else if (p.classType === 'light') {
        // Glowing star/pulse
        ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI*2); ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.moveTo(0, -8); ctx.lineTo(0, 8); ctx.stroke();
      } else if (p.classType === 'necro') {
        // Skull-ish shape or blob
        ctx.beginPath(); ctx.arc(0, -2, 5, 0, Math.PI*2); ctx.fill();
        ctx.fillRect(-3, 0, 6, 6);
      }

      ctx.restore();
    });
  };

  if (!isConnected) return <div className="fixed inset-0 flex items-center justify-center bg-black text-white">Conectando...</div>;

  if (phase === 'select_class') {
    return (
      <div className="fixed inset-0 bg-slate-900 flex flex-col items-center justify-center z-50 p-4 touch-none">
        <h2 className="text-2xl md:text-4xl font-arcade text-white mb-8 text-center">ESCOLHA SEU ARCANO</h2>
        <div className="flex flex-col md:flex-row gap-4 mb-8 w-full max-w-5xl">
          {(Object.entries(CLASSES)).map(([key, info]) => {
             const type = key as ClassType;
             const isTaken = enemyClass === type;
             
             return (
               <button 
                key={key} 
                onClick={() => { setMyClass(type); if(network) network.send('GAME_EVENT', {type:'CLASS_SELECT', id:playerId, cls:type}); }}
                disabled={isTaken}
                className={`
                  p-4 border-2 flex-1 rounded-lg transition-all relative overflow-hidden group
                  ${myClass === type ? 'border-white bg-white/10 scale-105 shadow-2xl' : 'border-slate-700 bg-slate-800'}
                  ${isTaken ? 'opacity-30 grayscale cursor-not-allowed' : 'hover:border-slate-500'}
                `}
               >
                 {isTaken && <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/60"><Ban className="text-red-500" size={48} /></div>}
                 
                 <div className="text-4xl mb-2 text-center drop-shadow-lg" style={{color: info.color}}>●</div>
                 <h3 className="font-arcade text-lg mb-2" style={{color: info.color}}>{info.name}</h3>
                 
                 {/* Spells Preview */}
                 <div className="flex gap-2 justify-center mt-4">
                   {info.spells.map((s, i) => (
                     <div key={i} className="flex flex-col items-center group/tooltip relative">
                        <div className="w-8 h-8 rounded bg-slate-900 flex items-center justify-center border border-white/10 text-xs">
                          <s.icon size={16} />
                        </div>
                        <span className="absolute -bottom-8 bg-black text-white text-[10px] px-2 py-1 rounded opacity-0 group-hover/tooltip:opacity-100 whitespace-nowrap z-20">
                          {s.desc}
                        </span>
                     </div>
                   ))}
                 </div>
               </button>
          )})}
        </div>
        
        {enemyClass && <p className="text-green-400 mb-4 animate-pulse">Oponente escolheu: {CLASSES[enemyClass].name}</p>}
        
        {network?.getHostAuthority() ? (
           <button onClick={startGame} className="px-8 py-3 bg-neon-purple text-white font-bold rounded shadow-lg shadow-purple-500/50">INICIAR (HOST)</button>
        ) : (
           <p className="text-gray-500 animate-pulse">Aguardando Host iniciar...</p>
        )}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-slate-900 flex flex-col items-center justify-center overflow-hidden touch-none">
      
      {(phase === 'gameover_win' || phase === 'gameover_loss') && (
        <GameOverScreen 
          result={phase === 'gameover_win' ? 'victory' : 'defeat'} 
          onExit={onExit} 
        />
      )}

      <div className="absolute top-4 left-4 text-white z-50">
        <button onClick={onExit} className="bg-black/50 p-2 rounded-full"><ArrowLeft /></button>
      </div>
      
      <div className="w-full max-w-[800px] aspect-video relative bg-slate-800 border-y-2 md:border-2 border-slate-700 shadow-2xl">
        <canvas 
          ref={canvasRef} 
          width={CANVAS_WIDTH} 
          height={CANVAS_HEIGHT} 
          className="w-full h-full object-contain"
        />
      </div>

      {/* Mobile Controls */}
      <div className="absolute bottom-4 inset-x-0 flex justify-between px-8 pb-4 pointer-events-none select-none">
        <div className="flex gap-4 pointer-events-auto">
          <div className="w-16 h-16 bg-white/10 backdrop-blur rounded-full flex items-center justify-center active:bg-white/30 border border-white/20" 
               onTouchStart={()=>{inputsRef.current.left=true}} onTouchEnd={()=>{inputsRef.current.left=false}}>
               ⬅️
          </div>
          <div className="w-16 h-16 bg-white/10 backdrop-blur rounded-full flex items-center justify-center active:bg-white/30 border border-white/20" 
               onTouchStart={()=>{inputsRef.current.right=true}} onTouchEnd={()=>{inputsRef.current.right=false}}>
               ➡️
          </div>
        </div>

        <div className="flex gap-4 pointer-events-auto items-end">
           <div className="flex flex-col gap-2">
             <div className="w-12 h-12 bg-red-500/20 backdrop-blur rounded-full flex items-center justify-center active:bg-red-500/40 border border-red-500/30 font-bold" 
                  onTouchStart={()=>{inputsRef.current.s1=true}} onTouchEnd={()=>{inputsRef.current.s1=false}}>
                  1
             </div>
             <div className="w-12 h-12 bg-red-500/20 backdrop-blur rounded-full flex items-center justify-center active:bg-red-500/40 border border-red-500/30 font-bold" 
                  onTouchStart={()=>{inputsRef.current.s2=true}} onTouchEnd={()=>{inputsRef.current.s2=false}}>
                  2
             </div>
             <div className="w-12 h-12 bg-red-500/20 backdrop-blur rounded-full flex items-center justify-center active:bg-red-500/40 border border-red-500/30 font-bold" 
                  onTouchStart={()=>{inputsRef.current.s3=true}} onTouchEnd={()=>{inputsRef.current.s3=false}}>
                  3
             </div>
           </div>
           
           <div className="w-20 h-20 bg-neon-purple/20 backdrop-blur rounded-full flex items-center justify-center active:bg-neon-purple/40 border border-neon-purple/30 shadow-[0_0_15px_rgba(176,38,255,0.2)]" 
                onTouchStart={()=>{inputsRef.current.jump=true}} onTouchEnd={()=>{inputsRef.current.jump=false}}>
                ⬆️
           </div>
        </div>
      </div>
    </div>
  );
};

export default DueloArcano;