import React, { useRef, useEffect } from 'react';
import { Minimize2, MessageSquare, Send } from 'lucide-react';
import { ChatMessage, PlayerId } from '../types';

interface GlobalChatProps {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  unreadCount: number;
  playerId: PlayerId;
}

const GlobalChat: React.FC<GlobalChatProps> = ({ 
  isOpen, 
  setIsOpen, 
  messages, 
  onSendMessage, 
  unreadCount, 
  playerId 
}) => {
  const [input, setInput] = React.useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    }
  }, [isOpen, messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim()) {
      onSendMessage(input.trim());
      setInput('');
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-[100] flex flex-col items-end">
      {isOpen ? (
        <div className="w-80 h-96 bg-slate-900 border border-neon-blue rounded-t-lg shadow-2xl flex flex-col overflow-hidden animate-float">
          {/* Chat Header */}
          <div className="bg-slate-800 p-3 flex justify-between items-center border-b border-white/10">
            <span className="font-arcade text-white text-sm">CHAT GLOBAL</span>
            <button onClick={() => setIsOpen(false)} className="text-gray-400 hover:text-white">
              <Minimize2 size={16} />
            </button>
          </div>
          
          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-black/40">
            {messages.length === 0 && (
              <p className="text-center text-gray-600 text-xs mt-4">Nenhuma mensagem ainda.</p>
            )}
            {messages.map((msg) => {
              const isMe = msg.sender === (playerId === 'natan' ? 'NATAN' : 'MIOJO');
              return (
                <div key={msg.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                  <span className="text-[10px] text-gray-500 mb-0.5">{msg.sender}</span>
                  <div className={`px-3 py-2 rounded-lg text-sm max-w-[90%] break-words ${
                    isMe 
                      ? 'bg-neon-blue/20 text-blue-100 border border-neon-blue/30' 
                      : 'bg-slate-700 text-gray-200 border border-slate-600'
                  }`}>
                    {msg.text}
                  </div>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <form onSubmit={handleSubmit} className="p-2 bg-slate-800 border-t border-white/10 flex gap-2">
            <input 
              type="text" 
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Mensagem..."
              className="flex-1 bg-black/50 border border-slate-600 rounded px-3 py-2 text-sm text-white focus:outline-none focus:border-neon-blue"
            />
            <button type="submit" className="p-2 bg-neon-blue/20 hover:bg-neon-blue text-white rounded transition-colors">
              <Send size={16} />
            </button>
          </form>
        </div>
      ) : (
        <button 
          onClick={() => setIsOpen(true)}
          className="relative w-14 h-14 bg-slate-800 border border-neon-blue rounded-full flex items-center justify-center hover:bg-neon-blue/20 transition-all shadow-lg group"
        >
          <MessageSquare size={24} className="text-neon-blue group-hover:text-white" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center animate-bounce">
              {unreadCount}
            </span>
          )}
        </button>
      )}
    </div>
  );
};

export default GlobalChat;
