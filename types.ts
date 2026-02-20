export type PlayerType = '1 Jogador' | '2 Jogadores' | 'Coop' | 'Online';

export interface Game {
  id: string;
  title: string;
  description: string;
  image: string;
  players: PlayerType;
  category: string;
  rating: number;
}

export type PlayerId = 'natan' | 'miojo';

export interface ChatMessage {
  id: string;
  sender: string;
  text: string;
  timestamp: number;
}
