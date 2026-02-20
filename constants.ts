import { Game } from './types';

export const GAMES: Game[] = [
  {
    id: '9',
    title: 'Raiz vs Ruína',
    description: 'PVP Estratégico: Plantas defendem, Zumbis atacam. Multiplayer P2P.',
    image: 'https://picsum.photos/id/10/400/300',
    players: 'Online',
    category: 'Estratégia',
    rating: 5.0
  },
  {
    id: '10',
    title: 'Frota em Silêncio',
    description: 'Batalha Naval Tática: Use radares, ataques aéreos e furtividade para afundar a frota inimiga.',
    image: 'https://picsum.photos/id/1050/400/300',
    players: 'Online',
    category: 'Estratégia',
    rating: 4.8
  },
  {
    id: '11',
    title: 'Duelo Arcano',
    description: 'PvP de Magos 2D: Combate rápido de plataforma com magias elementais e movimentação ágil.',
    image: 'https://picsum.photos/id/1040/400/300',
    players: 'Online',
    category: 'Ação',
    rating: 4.9
  }
];

export const CATEGORIES = ['Todos', 'Online', 'Estratégia', 'Ação'];
