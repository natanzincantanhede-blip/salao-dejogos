import { Peer, DataConnection, PeerOptions } from 'peerjs';
import { PlayerId } from '../types';

export type MessageType = 
  | 'HEARTBEAT' 
  | 'HEARTBEAT_ACK' 
  | 'INPUT' 
  | 'STATE_UPDATE' 
  | 'GAME_EVENT' 
  | 'CHAT';

export interface NetworkMessage {
  type: MessageType;
  payload?: any;
  timestamp: number;
}

type MessageHandler = (data: any) => void;

const PEER_PREFIX = 'slj-rvsr-v1-';
const HEARTBEAT_INTERVAL = 2000;
const CONNECTION_TIMEOUT = 10000;

const CUSTOM_SERVER_CONFIG: PeerOptions | null = null;

export class NetworkManager {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private myId: PlayerId;
  private targetId: string;
  private isHost: boolean;
  
  private handlers: Map<MessageType, Set<MessageHandler>> = new Map();
  private statusChangeCallback: ((isConnected: boolean, isRetrying: boolean) => void) | null = null;
  
  private heartbeatTimer: number | null = null;
  private lastHeartbeatAck: number = 0;
  private retryTimer: number | null = null;
  
  public isConnected: boolean = false;

  constructor(myId: PlayerId) {
    this.myId = myId;
    this.isHost = myId === 'natan';
    this.targetId = PEER_PREFIX + (this.isHost ? 'miojo' : 'natan');
  }

  public initialize(onStatusChange: (connected: boolean, retrying: boolean) => void) {
    this.statusChangeCallback = onStatusChange;
    this.setupPeer();
  }

  private setupPeer() {
    if (this.peer) this.peer.destroy();

    const fullId = PEER_PREFIX + this.myId;
    
    // Configuração explícita para garantir compatibilidade
    const options: PeerOptions = CUSTOM_SERVER_CONFIG 
      ? { ...CUSTOM_SERVER_CONFIG } 
      : { debug: 1 };

    try {
      this.peer = new Peer(fullId, options);
    } catch (e) {
      console.error("Failed to create Peer", e);
      return;
    }

    this.peer.on('open', (id) => {
      console.log(`[P2P] Peer initialized: ${id}`);
      if (!this.isHost) {
        this.attemptConnection();
      }
    });

    this.peer.on('connection', (connection) => {
      if (this.isHost) {
        console.log(`[P2P] Incoming connection from ${connection.peer}`);
        this.handleConnection(connection);
      } else {
        this.handleConnection(connection);
      }
    });

    // USO DE 'any' AQUI PARA EVITAR ERRO DE BUILD NO TYPESCRIPT
    this.peer.on('error', (err: any) => {
      console.error('[P2P] Peer Error:', err?.type, err);
      
      const type = err?.type;

      if (type === 'peer-unavailable' && !this.isHost) {
        this.triggerRetry();
      } else if (type === 'unavailable-id') {
        alert("ID já está em uso. Feche outras abas ou aguarde.");
      } else if (type === 'network' || type === 'disconnected') {
        this.statusChangeCallback?.(false, true);
        this.triggerRetry();
      }
    });
    
    this.peer.on('disconnected', () => {
       console.log('[P2P] Peer disconnected from signaling server. Reconnecting...');
       this.peer?.reconnect();
    });
  }

  private attemptConnection() {
    if (!this.peer || this.peer.destroyed) return;
    
    this.statusChangeCallback?.(false, true); // Retrying...
    console.log(`[P2P] Connecting to Host: ${this.targetId}`);
    
    const connection = this.peer.connect(this.targetId, { reliable: true });
    this.handleConnection(connection);
  }

  private handleConnection(connection: DataConnection) {
    if (this.conn) {
      this.conn.close();
    }
    this.conn = connection;

    this.conn.on('open', () => {
      console.log('[P2P] DataChannel OPEN');
      this.isConnected = true;
      this.statusChangeCallback?.(true, false);
      this.startHeartbeat();
      this.flushHandlers('GAME_EVENT', { type: 'SYS_CONNECT' });
    });

    this.conn.on('data', (data: any) => {
      this.processMessage(data as NetworkMessage);
    });

    this.conn.on('close', () => {
      console.log('[P2P] Connection CLOSED');
      this.cleanupConnection();
      if (!this.isHost) this.triggerRetry();
    });

    this.conn.on('error', (err) => {
      console.error('[P2P] Connection Error:', err);
      this.cleanupConnection();
    });
  }

  private processMessage(msg: NetworkMessage) {
    if (msg.type === 'HEARTBEAT') {
      this.send('HEARTBEAT_ACK', null);
      return;
    }
    if (msg.type === 'HEARTBEAT_ACK') {
      this.lastHeartbeatAck = Date.now();
      return;
    }

    const listeners = this.handlers.get(msg.type);
    if (listeners) {
      listeners.forEach(fn => fn(msg.payload));
    }
  }

  public send(type: MessageType, payload: any) {
    if (!this.conn || !this.isConnected) return;
    
    const msg: NetworkMessage = {
      type,
      payload,
      timestamp: Date.now()
    };
    
    try {
      this.conn.send(msg);
    } catch (e) {
      console.error("Send failed", e);
    }
  }

  public on(type: MessageType, callback: MessageHandler) {
    if (!this.handlers.has(type)) {
      this.handlers.set(type, new Set());
    }
    this.handlers.get(type)?.add(callback);
  }

  public off(type: MessageType, callback: MessageHandler) {
    this.handlers.get(type)?.delete(callback);
  }

  public destroy() {
    this.cleanupConnection();
    this.peer?.destroy();
  }

  public getHostAuthority() {
    return this.isHost;
  }

  private startHeartbeat() {
    this.lastHeartbeatAck = Date.now();
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    
    this.heartbeatTimer = window.setInterval(() => {
      if (!this.isConnected) return;

      if (Date.now() - this.lastHeartbeatAck > CONNECTION_TIMEOUT) {
        console.warn("[P2P] Connection timed out (Heartbeat)");
        this.conn?.close();
        return;
      }

      this.send('HEARTBEAT', null);
    }, HEARTBEAT_INTERVAL);
  }

  private cleanupConnection() {
    this.isConnected = false;
    this.statusChangeCallback?.(false, false);
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    this.conn = null;
  }

  private triggerRetry() {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = window.setTimeout(() => {
      this.attemptConnection();
    }, 3000);
  }

  private flushHandlers(type: MessageType, payload: any) {
    const listeners = this.handlers.get(type);
    if (listeners) listeners.forEach(fn => fn(payload));
  }
}