// DOM side of the game: the hotbar, shard meter, crosshair, toast messages and
// the title, pause and result overlays. Kept separate from the Three.js loop.

import { BLOCKS, createBlockIcon, prepareIcons } from './blocks.js';

export class Hud {
  constructor({ blocks, atlasCanvas, onStart, onResume, onRestart, onSelect }) {
    this.blocks = blocks;
    this.onSelect = onSelect;
    this.toastTimer = null;

    prepareIcons(atlasCanvas);

    this.root = document.getElementById('hud');
    this.hotbar = document.getElementById('hotbar');
    this.crosshair = document.getElementById('crosshair');
    this.overlay = document.getElementById('overlay');
    this.pause = document.getElementById('pause');
    this.result = document.getElementById('result');
    this.shardCount = document.getElementById('shard-count');
    this.timer = document.getElementById('timer');
    this.gravityDir = document.getElementById('gravity-dir');
    this.toastEl = document.getElementById('toast');
    this.targetEl = document.getElementById('target-name');
    this.objective = document.getElementById('objective');
    this.resultTitle = document.getElementById('result-title');
    this.resultCopy = document.getElementById('result-copy');
    this.resultStats = document.getElementById('result-stats');
    this.resultEyebrow = document.getElementById('result-eyebrow');
    this.slots = [];

    this.buildHotbar();

    document.getElementById('start-btn').addEventListener('click', onStart);
    document.getElementById('resume-btn').addEventListener('click', onResume);
    document.getElementById('restart-btn').addEventListener('click', onRestart);
    document.getElementById('again-btn').addEventListener('click', onRestart);
  }

  buildHotbar() {
    this.hotbar.replaceChildren();
    this.blocks.forEach((blockId, index) => {
      const block = BLOCKS[blockId];
      const slot = document.createElement('div');
      slot.className = 'slot';
      slot.dataset.index = String(index);

      const icon = createBlockIcon(blockId, 72);
      icon.setAttribute('aria-label', block.name);
      const key = document.createElement('span');
      key.className = 'slot-key';
      key.textContent = String(index + 1);
      const name = document.createElement('span');
      name.className = 'slot-name';
      name.textContent = block.name;

      slot.append(icon, key, name);
      slot.addEventListener('click', () => this.onSelect?.(index));
      this.hotbar.append(slot);
      this.slots.push(slot);
    });
    this.setSelected(0);
  }

  setSelected(index) {
    this.slots.forEach((slot, i) => slot.classList.toggle('selected', i === index));
  }

  setShards(count, total) {
    this.shardCount.textContent = String(count);
    const totalEl = this.shardCount.parentElement.querySelector('.hud-total');
    if (totalEl) totalEl.textContent = `/ ${total}`;
    if (count > 0) this.objective.classList.add('faded');
  }

  setGravity(gravity) {
    this.gravityDir.textContent = gravity > 0 ? 'DOWN' : 'UP';
    document.body.classList.toggle('flipped', gravity < 0);
  }

  setTimer(seconds) {
    const safe = Math.max(0, Math.floor(seconds));
    const minutes = Math.floor(safe / 60);
    const rest = safe % 60;
    this.timer.textContent = `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
  }

  showToast(text, duration = 1700) {
    this.toastEl.textContent = text;
    this.toastEl.classList.remove('hidden');
    // Restart the entrance animation on every new message.
    this.toastEl.style.animation = 'none';
    void this.toastEl.offsetWidth;
    this.toastEl.style.animation = '';
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toastEl.classList.add('hidden'), duration);
  }

  setTarget(name) {
    if (!name) {
      this.targetEl.classList.add('hidden');
      return;
    }
    this.targetEl.textContent = name;
    this.targetEl.classList.remove('hidden');
  }

  showTitle() {
    this.overlay.classList.remove('hidden');
    this.pause.classList.add('hidden');
    this.result.classList.add('hidden');
    this.setPlayingChrome(false);
  }

  showPlaying() {
    this.overlay.classList.add('hidden');
    this.pause.classList.add('hidden');
    this.result.classList.add('hidden');
    this.setPlayingChrome(true);
  }

  showPause() {
    this.pause.classList.remove('hidden');
    this.setPlayingChrome(false);
  }

  hidePause() {
    this.pause.classList.add('hidden');
    this.setPlayingChrome(true);
  }

  showResult(win, { shards, total, time }) {
    this.resultEyebrow.textContent = win ? 'BOTH ISLES, ALIGHT' : 'THE SKY TOOK YOU';
    this.resultTitle.textContent = win ? 'Isles alight' : 'Lost to the fall';
    this.resultCopy.textContent = win
      ? 'Every Sunshard is humming. The sunset holds both islands up for one more evening.'
      : 'You drifted past the edge of everything. The isles are still up there, waiting.';
    this.resultStats.textContent = `${shards} / ${total} Sunshards · ${formatTime(time)}`;
    this.result.classList.remove('hidden');
    this.setPlayingChrome(false);
  }

  setPlayingChrome(visible) {
    this.root.classList.toggle('hidden', !visible);
    this.hotbar.classList.toggle('hidden', !visible);
    this.crosshair.classList.toggle('hidden', !visible);
    if (!visible) this.setTarget(null);
  }
}

export function formatTime(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}
