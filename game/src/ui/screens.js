// Full-screen and card dialogs: title, pause, order requests, reviews and the ending.

const STAR_ON = '★';
const STAR_OFF = '☆';

class Screens {
  constructor() {
    this.title = byId('title-screen');
    this.pause = byId('pause-screen');
    this.card = byId('card');
    this.ending = byId('ending-screen');
    this.onCardClosed = null;
    byId('card-button').addEventListener('click', () => this.closeCard());
  }

  bindMenu({ onStart, onContinue, onResume, onRestart, onMute, onRoam }) {
    byId('start-button').addEventListener('click', onStart);
    byId('continue-button').addEventListener('click', onContinue);
    byId('resume-button').addEventListener('click', onResume);
    byId('restart-button').addEventListener('click', onRestart);
    byId('mute-button').addEventListener('click', onMute);
    byId('roam-button').addEventListener('click', onRoam);
  }

  showTitle(hasSave) {
    this.title.hidden = false;
    byId('continue-button').hidden = !hasSave;
    byId('start-button').textContent = hasSave ? 'New evening' : 'Start the evening';
  }

  hideTitle() {
    this.title.hidden = true;
  }

  setPaused(isPaused) {
    this.pause.hidden = !isPaused;
  }

  setMuteLabel(isMuted) {
    byId('mute-button').textContent = isMuted ? 'Sound: off' : 'Sound: on';
  }

  get isCardOpen() {
    return !this.card.hidden;
  }

  showCard({ kicker, title, body, detail, button, tone }, onClosed) {
    byId('card-kicker').textContent = kicker;
    byId('card-title').textContent = title;
    byId('card-body').textContent = body;
    byId('card-detail').textContent = detail;
    byId('card-button').textContent = `${button}  (E)`;
    this.card.dataset.tone = tone;
    this.card.hidden = false;
    this.onCardClosed = onClosed;
  }

  showOrder(order, onAccept) {
    this.showCard({
      kicker: `${order.customer.name} · ${landmarkById(order.customer.place).name}`,
      title: order.dish,
      body: `“${order.request}”`,
      detail: `Gather ${order.pickups.length} × ${order.ingredient}, cook at the cart, deliver it hot.`,
      button: 'Take the order',
      tone: 'order',
    }, onAccept);
  }

  showReview(review, onClosed) {
    this.showCard({
      kicker: `${review.customer} · review`,
      title: `${STAR_ON.repeat(review.stars)}${STAR_OFF.repeat(5 - review.stars)}`,
      body: `“${review.praise}”`,
      detail: `${review.dish} · +${review.coins} coins`,
      button: 'Woof, thank you!',
      tone: 'review',
    }, onClosed);
  }

  closeCard() {
    if (!this.isCardOpen) return;
    this.card.hidden = true;
    const callback = this.onCardClosed;
    this.onCardClosed = null;
    if (callback) callback();
  }

  showEnding({ coins, reviews, badgesFound }) {
    const total = reviews.reduce((sum, review) => sum + review.stars, 0);
    byId('ending-stars').textContent = `${total} / ${ORDERS.length * 5} stars`;
    byId('ending-coins').textContent = `${coins} coins`;
    byId('ending-badges').textContent = `${badgesFound} / ${BADGE_SPOTS.length} badges`;
    const list = byId('ending-reviews');
    list.replaceChildren(...reviews.map((review) => {
      const row = document.createElement('li');
      row.textContent = `${STAR_ON.repeat(review.stars)} ${review.dish} for ${review.customer}`;
      return row;
    }));
    this.ending.hidden = false;
  }

  hideEnding() {
    this.ending.hidden = true;
  }
}
