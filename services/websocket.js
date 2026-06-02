// websocket.js — Comunicación en tiempo real con el ESP32
// Incluye reconexión automática cuando el ESP32 se desconecta
// durante estados largos (curado UV 90s, enfriamiento 90s).

class WebSocketService {
  constructor() {
    this.socket           = null;
    this.isConnected      = false;
    this.listeners        = {};
    this._ip              = null;
    this._port            = 8080;
    this._reconnectTimer  = null;
    this._reconnectDelay  = 3000;
    this._shouldReconnect = false;
  }

  connect(ip, port = 8080) {
    this._ip              = ip;
    this._port            = port;
    this._shouldReconnect = true;
    this._doConnect();
  }

  _doConnect() {
    if (this.socket) {
      this._shouldReconnect = false;
      this.socket.close();
      this._shouldReconnect = true;
    }

    console.log(`Conectando a ws://${this._ip}:${this._port}...`);
    this.socket = new WebSocket(`ws://${this._ip}:${this._port}`);

    this.socket.onopen = () => {
      this.isConnected = true;
      this._clearReconnectTimer();
      console.log('Conectado al ESP32');
      // FIX: antes emitía 'conection'/'conected' (typos) → app nunca detectaba conexión
      this._emit('connection', { status: 'connected' });
    };

    this.socket.onmessage = (event) => {
      const message = event.data;
      console.log('Mensaje del ESP32:', message);
      this._emit('message', message);
      this._emit(message, null);
    };

    this.socket.onerror = (error) => {
      console.error('Error WebSocket:', error);
      this._emit('error', error);
      // onerror siempre va seguido de onclose; la reconexión se maneja ahí
    };

    this.socket.onclose = () => {
      this.isConnected = false;
      console.log('Desconectado del ESP32');
      this._emit('connection', { status: 'disconnected' });

      if (this._shouldReconnect && this._ip) {
        console.log(`Reconectando en ${this._reconnectDelay / 1000}s...`);
        this._reconnectTimer = setTimeout(() => this._doConnect(), this._reconnectDelay);
      }
    };
  }

  _clearReconnectTimer() {
    if (this._reconnectTimer) {
      clearTimeout(this._reconnectTimer);
      this._reconnectTimer = null;
    }
  }

  send(message) {
    if (this.socket && this.isConnected) {
      this.socket.send(message);
      console.log('Enviado al ESP32:', message);
    } else {
      console.warn('Sin conexión, mensaje descartado:', message);
    }
  }

  on(eventName, callback) {
    if (!this.listeners[eventName]) this.listeners[eventName] = [];
    this.listeners[eventName].push(callback);
  }

  // FIX: antes era Off (mayúscula) → nunca removía listeners → memory leak
  off(eventName, callback) {
    if (!this.listeners[eventName]) return;
    this.listeners[eventName] = this.listeners[eventName].filter(cb => cb !== callback);
  }

  // Desconexión intencional — no reconecta
  disconnect() {
    this._shouldReconnect = false;
    this._clearReconnectTimer();
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
  }

  _emit(eventName, data) {
    if (!this.listeners[eventName]) return;
    this.listeners[eventName].forEach(cb => cb(data));
  }
}

export default new WebSocketService();
