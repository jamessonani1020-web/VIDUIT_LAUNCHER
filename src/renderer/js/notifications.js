// VIDUIT_LAUNCHER - Vector Glassmorphic Toast Notification System
class ToastManager {
  constructor() {
    this.container = document.getElementById('toast-container');
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.id = 'toast-container';
      this.container.className = 'toast-container';
      document.body.appendChild(this.container);
    }
  }

  getSvgIcon(type) {
    switch (type) {
      case 'success':
        return `<svg viewBox="0 0 24 24" class="toast-svg success-svg">
          <circle cx="12" cy="12" r="10" fill="rgba(16, 185, 129, 0.18)" stroke="#10b981" stroke-width="1.8"/>
          <path d="M8 12.2l2.6 2.6L16 9.4" fill="none" stroke="#34d399" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`;
      case 'error':
        return `<svg viewBox="0 0 24 24" class="toast-svg error-svg">
          <circle cx="12" cy="12" r="10" fill="rgba(239, 68, 68, 0.18)" stroke="#ef4444" stroke-width="1.8"/>
          <path d="M12 7.5v5.5M12 16.5h.01" fill="none" stroke="#f87171" stroke-width="2.4" stroke-linecap="round"/>
        </svg>`;
      case 'warning':
        return `<svg viewBox="0 0 24 24" class="toast-svg warning-svg">
          <path d="M10.3 3.8a2 2 0 0 1 3.4 0l8.1 14.2A2 2 0 0 1 20.1 21H3.9a2 2 0 0 1-1.7-3L10.3 3.8z" fill="rgba(245, 158, 11, 0.18)" stroke="#f59e0b" stroke-width="1.8"/>
          <path d="M12 9v4.5M12 17h.01" fill="none" stroke="#fbbf24" stroke-width="2.2" stroke-linecap="round"/>
        </svg>`;
      case 'info':
      default:
        return `<svg viewBox="0 0 24 24" class="toast-svg info-svg">
          <circle cx="12" cy="12" r="10" fill="rgba(6, 182, 212, 0.18)" stroke="#06b6d4" stroke-width="1.8"/>
          <path d="M13 2.5L5.5 13.5h5L9.5 21.5 18.5 10.5h-5.5z" fill="#38bdf8"/>
        </svg>`;
    }
  }

  show(title, message, type = 'info', duration = 5000, options = {}) {
    if (window.soundEngine) {
      if (type === 'error') {
        window.soundEngine.playBlockBreak();
      } else {
        // Authentic Minecraft EXP Orb chime ding for notifications
        window.soundEngine.playExpGain();
      }
    }

    const toast = document.createElement('div');
    toast.className = `mc-toast mc-toast-${type} animate-slide-in`;

    const iconSvg = this.getSvgIcon(type);
    const actionBtnHtml = options.actionText
      ? `<button class="toast-action-btn" type="button">${options.actionText}</button>`
      : '';

    toast.innerHTML = `
      <div class="toast-glow"></div>
      <div class="toast-icon-wrap">${iconSvg}</div>
      <div class="toast-content">
        <div class="toast-title">${title}</div>
        <div class="toast-message">${message}</div>
        ${actionBtnHtml}
      </div>
      <button class="toast-close-btn" title="Dismiss">
        <svg viewBox="0 0 24 24"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
      </button>
      ${duration > 0 ? `<div class="toast-timer-bar" style="animation-duration: ${duration}ms"></div>` : ''}
    `;

    // Action button listener
    if (options.actionText && options.onAction) {
      const actionBtn = toast.querySelector('.toast-action-btn');
      if (actionBtn) {
        actionBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          options.onAction();
        });
      }
    }

    // Close button listener
    const closeBtn = toast.querySelector('.toast-close-btn');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        toast.classList.add('animate-fade-out');
        setTimeout(() => toast.remove(), 320);
      });
    }

    this.container.appendChild(toast);

    if (duration > 0) {
      setTimeout(() => {
        if (toast.parentElement) {
          toast.classList.add('animate-fade-out');
          setTimeout(() => toast.remove(), 320);
        }
      }, duration);
    }

    return toast;
  }

  success(title, msg, dur = 4000, opts) {
    return this.show(title, msg, 'success', dur, opts);
  }

  error(title, msg, dur = 8000, opts = {}) {
    // If no custom action provided for error, default to View Logs button
    if (!opts.actionText && window.showCrashLogsModal) {
      opts.actionText = 'View Error Logs';
      opts.onAction = () => window.showCrashLogsModal();
    }
    return this.show(title, msg, 'error', dur, opts);
  }

  warning(title, msg, dur = 6000, opts) {
    return this.show(title, msg, 'warning', dur, opts);
  }

  info(title, msg, dur = 4500, opts) {
    return this.show(title, msg, 'info', dur, opts);
  }
}

window.toast = new ToastManager();
