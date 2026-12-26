// Progress in localStorage. When storage is blocked the evening simply lasts one sitting.

const SAVE_KEY = 'wangwang-island-night-kitchen-v1';

class SaveGame {
  constructor() {
    this.storage = SaveGame.openStorage();
  }

  static openStorage() {
    try {
      const { localStorage } = window;
      localStorage.setItem(`${SAVE_KEY}-probe`, '1');
      localStorage.removeItem(`${SAVE_KEY}-probe`);
      return localStorage;
    } catch {
      return null;
    }
  }

  load() {
    if (!this.storage) return null;
    try {
      const data = JSON.parse(this.storage.getItem(SAVE_KEY));
      const isUsable = data && Number.isInteger(data.index) && Array.isArray(data.reviews) && Array.isArray(data.badges) && Number.isFinite(data.cart?.x);
      return isUsable ? data : null;
    } catch {
      return null;
    }
  }

  store(data) {
    if (!this.storage) return;
    try {
      this.storage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      this.storage = null;
    }
  }

  clear() {
    if (this.storage) this.storage.removeItem(SAVE_KEY);
  }
}
