import React, { useState, useEffect, useRef } from 'react';
import Background from './components/Background';
import Lobby from './components/Lobby';
import GameGrid from './components/GameGrid';
import RaizVsRuina from './components/RaizVsRuina';
import FrotaEmSilencio from './components/FrotaEmSilencio';
import DueloArcano from './components/DueloArcano';
import IdentityScreen from './components/IdentityScreen';
import GlobalChat from './components/GlobalChat';
import TopBar from './components/TopBar';
import { PlayerId, ChatMessage } from './types';
import { NetworkManager } from './utils/NetworkManager';

type Screen = 'lobby' | 'grid';

const App: React.FC = () => {
  // Navigation
  const [currentScreen, setCurrentScreen] = useState<Screen>('lobby');
  const [activeGameId, setActiveGameId] = useState<string | null>(null);

  // Identity & Network
  const [playerId, setPlayerId] = useState<PlayerId | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  
  // The Network Manager Instance
  const networkRef = useRef<NetworkManager | null>(null);

  // Chat
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  // Initialize Network on Login
  const handleIdentitySelect = (id: PlayerId) => {
    setPlayerId(id);
    
    // Instantiate Manager
    const manager = new NetworkManager(id);
    networkRef.current = manager;

    // Hook up Status Listeners
    manager.initialize((connected, retrying) => {
      setIsConnected(connected);
      setIsRetrying(retrying);
    });

    // Hook up Chat Listeners
    manager.on('CHAT', (payload: ChatMessage) => {
      setChatMessages(prev => [...prev, payload]);
      if (!isChatOpen) setUnreadCount(prev => prev + 1);
    });
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      networkRef.current?.destroy();
    };
  }, []);

  useEffect(() => {
    if (isChatOpen) setUnreadCount(0);
  }, [isChatOpen]);

  const handleSendMessage = (text: string) => {
    if (!playerId || !networkRef.current) return;
    
    const msg: ChatMessage = {
      id: Math.random().toString(),
      sender: playerId === 'natan' ? 'NATAN' : 'MIOJO',
      text,
      timestamp: Date.now()
    };

    setChatMessages(prev => [...prev, msg]);
    networkRef.current.send('CHAT', msg);
  };

  const handleSelectGame = (gameId: string) => {
    if (gameId === '9' || gameId === '10' || gameId === '11') setActiveGameId(gameId);
    else alert("Este jogo ainda não está disponível na demo.");
  };

  if (!playerId) {
    return (
      <>
        <Background />
        <IdentityScreen onSelect={handleIdentitySelect} />
      </>
    );
  }

  return (
    <div className="antialiased text-white selection:bg-neon-pink selection:text-white">
      <Background />
      
      <TopBar myId={playerId} isConnected={isConnected} isRetrying={isRetrying} />

      <main className="relative min-h-screen flex flex-col transition-opacity duration-500">
        {/* Pass NetworkManager instance to games instead of raw conn */}
        {activeGameId === '9' ? (
          <RaizVsRuina 
            onExit={() => setActiveGameId(null)} 
            playerId={playerId}
            network={networkRef.current}
            isConnected={isConnected}
          />
        ) : activeGameId === '10' ? (
          <FrotaEmSilencio 
            onExit={() => setActiveGameId(null)} 
            playerId={playerId}
            network={networkRef.current} // FIXED: Passing NetworkManager
            isConnected={isConnected}
          />
        ) : activeGameId === '11' ? (
          <DueloArcano 
            onExit={() => setActiveGameId(null)} 
            playerId={playerId}
            network={networkRef.current}
            isConnected={isConnected}
          />
        ) : currentScreen === 'lobby' ? (
          <Lobby onEnter={() => setCurrentScreen('grid')} />
        ) : (
          <GameGrid onBack={() => setCurrentScreen('lobby')} onSelectGame={handleSelectGame} />
        )}
      </main>

      <GlobalChat 
        isOpen={isChatOpen}
        setIsOpen={setIsChatOpen}
        messages={chatMessages}
        onSendMessage={handleSendMessage}
        unreadCount={unreadCount}
        playerId={playerId}
      />
    </div>
  );
};

export default App;