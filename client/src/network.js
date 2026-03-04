export class Network {
  constructor() {
    this.ws = null;
    this.connected = false;
    this.handlers = {};
    this.sendInterval = null;
  }

  connect(url) {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(url);

      this.ws.onopen = () => {
        this.connected = true;
        resolve();
      };

      this.ws.onerror = (err) => {
        reject(err);
      };

      this.ws.onclose = () => {
        this.connected = false;
        this._emit('disconnected');
      };

      this.ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          this._emit(msg.type, msg);
        } catch (e) {
          console.error('Bad message:', event.data);
        }
      };
    });
  }

  on(type, handler) {
    if (!this.handlers[type]) this.handlers[type] = [];
    this.handlers[type].push(handler);
  }

  _emit(type, data) {
    const handlers = this.handlers[type];
    if (handlers) {
      for (const h of handlers) h(data);
    }
  }

  send(msg) {
    if (this.connected && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  // Start sending position updates at fixed interval
  startPositionUpdates(getState, intervalMs = 50) {
    this.stopPositionUpdates();
    this.sendInterval = setInterval(() => {
      const state = getState();
      this.send({ type: 'position', ...state });
    }, intervalMs);
  }

  stopPositionUpdates() {
    if (this.sendInterval) {
      clearInterval(this.sendInterval);
      this.sendInterval = null;
    }
  }

  join() {
    this.send({ type: 'join' });
  }

  shoot(origin, direction) {
    this.send({ type: 'shoot', origin, direction });
  }

  rematch() {
    this.send({ type: 'rematch' });
  }

  disconnect() {
    this.stopPositionUpdates();
    if (this.ws) {
      this.ws.close();
    }
  }
}
