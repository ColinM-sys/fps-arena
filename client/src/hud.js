export class HUD {
  constructor() {
    // Main HUD container
    this.container = document.createElement('div');
    this.container.id = 'hud';
    this.container.innerHTML = `
      <div id="crosshair">
        <div class="ch ch-h"></div>
        <div class="ch ch-v"></div>
        <div class="ch-dot"></div>
      </div>
      <div id="health-bar">
        <div id="health-fill"></div>
        <div id="health-text">100</div>
      </div>
      <div id="kill-feed"></div>
      <div id="hit-marker" style="display:none;">
        <div class="hm hm-1"></div>
        <div class="hm hm-2"></div>
        <div class="hm hm-3"></div>
        <div class="hm hm-4"></div>
      </div>
      <div id="damage-overlay" style="display:none;"></div>
    `;
    document.body.appendChild(this.container);

    // Inject styles
    const style = document.createElement('style');
    style.textContent = `
      #hud {
        position: fixed;
        top: 0; left: 0; right: 0; bottom: 0;
        pointer-events: none;
        z-index: 100;
        font-family: 'Segoe UI', Arial, sans-serif;
      }

      /* Crosshair */
      #crosshair {
        position: absolute;
        top: 50%; left: 50%;
        transform: translate(-50%, -50%);
      }
      .ch {
        position: absolute;
        background: rgba(255, 255, 255, 0.8);
      }
      .ch-h {
        width: 20px; height: 2px;
        top: -1px; left: -10px;
      }
      .ch-v {
        width: 2px; height: 20px;
        top: -10px; left: -1px;
      }
      .ch-dot {
        position: absolute;
        width: 4px; height: 4px;
        background: rgba(255, 255, 255, 0.9);
        border-radius: 50%;
        top: -2px; left: -2px;
      }

      /* Health bar */
      #health-bar {
        position: absolute;
        bottom: 30px; left: 30px;
        width: 200px; height: 24px;
        background: rgba(0, 0, 0, 0.6);
        border: 2px solid rgba(255, 255, 255, 0.3);
        border-radius: 4px;
        overflow: hidden;
      }
      #health-fill {
        width: 100%;
        height: 100%;
        background: linear-gradient(90deg, #22cc44, #44ee66);
        transition: width 0.2s ease;
      }
      #health-text {
        position: absolute;
        top: 0; left: 0; right: 0; bottom: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        font-size: 14px;
        font-weight: bold;
        text-shadow: 1px 1px 2px rgba(0,0,0,0.8);
      }

      /* Kill feed */
      #kill-feed {
        position: absolute;
        top: 20px; right: 20px;
        text-align: right;
      }
      .kill-msg {
        color: white;
        font-size: 16px;
        font-weight: bold;
        text-shadow: 2px 2px 4px rgba(0,0,0,0.8);
        padding: 4px 8px;
        margin-bottom: 4px;
        animation: fadeOut 3s forwards;
      }
      @keyframes fadeOut {
        0% { opacity: 1; }
        70% { opacity: 1; }
        100% { opacity: 0; }
      }

      /* Hit marker */
      #hit-marker {
        position: absolute;
        top: 50%; left: 50%;
        transform: translate(-50%, -50%);
      }
      .hm {
        position: absolute;
        width: 12px; height: 2px;
        background: white;
      }
      .hm-1 { transform: translate(-12px, -12px) rotate(45deg); }
      .hm-2 { transform: translate(6px, -12px) rotate(-45deg); }
      .hm-3 { transform: translate(-12px, 6px) rotate(-45deg); }
      .hm-4 { transform: translate(6px, 6px) rotate(45deg); }

      /* Damage overlay */
      #damage-overlay {
        position: fixed;
        top: 0; left: 0; right: 0; bottom: 0;
        background: radial-gradient(ellipse at center, transparent 50%, rgba(255, 0, 0, 0.4) 100%);
        pointer-events: none;
      }
    `;
    document.head.appendChild(style);

    this.healthFill = document.getElementById('health-fill');
    this.healthText = document.getElementById('health-text');
    this.killFeed = document.getElementById('kill-feed');
    this.hitMarker = document.getElementById('hit-marker');
    this.damageOverlay = document.getElementById('damage-overlay');
  }

  setHealth(hp) {
    const pct = Math.max(0, Math.min(100, hp));
    this.healthFill.style.width = pct + '%';
    this.healthText.textContent = pct;

    // Change color based on health
    if (pct > 60) {
      this.healthFill.style.background = 'linear-gradient(90deg, #22cc44, #44ee66)';
    } else if (pct > 30) {
      this.healthFill.style.background = 'linear-gradient(90deg, #ccaa22, #eecc44)';
    } else {
      this.healthFill.style.background = 'linear-gradient(90deg, #cc2222, #ee4444)';
    }
  }

  showHitMarker() {
    this.hitMarker.style.display = 'block';
    setTimeout(() => { this.hitMarker.style.display = 'none'; }, 200);
  }

  showDamage() {
    this.damageOverlay.style.display = 'block';
    setTimeout(() => { this.damageOverlay.style.display = 'none'; }, 300);
  }

  addKillMessage(msg) {
    const div = document.createElement('div');
    div.className = 'kill-msg';
    div.textContent = msg;
    this.killFeed.appendChild(div);
    setTimeout(() => div.remove(), 3000);
  }

  destroy() {
    this.container.remove();
  }
}
