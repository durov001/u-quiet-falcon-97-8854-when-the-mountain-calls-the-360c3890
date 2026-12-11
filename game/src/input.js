// Keyboard input for a turn-based roguelike. Arrow keys, WASD and vi keys
// (HJKL) all move; one step is one turn. Number keys answer an encounter;
// X drinks herbs; . waits; N starts a new seed; Enter confirms.

export const ACTION_CONFIRM = 1;
export const ACTION_NEW_SEED = 2;

const MOVES = {
  ArrowUp: [0, -1], KeyW: [0, -1], KeyK: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1], KeyJ: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0], KeyH: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0], KeyL: [1, 0],
};

const CHOICES = { Digit1: 1, Numpad1: 1, Digit2: 2, Numpad2: 2, Digit3: 3, Numpad3: 3, Digit4: 4, Numpad4: 4 };

export function createInput(target) {
  const queue = [];
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (MOVES[event.code]) {
      queue.push({ dx: MOVES[event.code][0], dy: MOVES[event.code][1] });
    } else if (CHOICES[event.code]) {
      queue.push({ choice: CHOICES[event.code] });
    } else if (event.code === 'KeyX') {
      queue.push({ use: 'herbs' });
    } else if (event.code === 'Period') {
      queue.push({ wait: true });
    } else if (event.code === 'Enter' || event.code === 'Space') {
      actions |= ACTION_CONFIRM;
    } else if (event.code === 'KeyN') {
      actions |= ACTION_NEW_SEED;
    } else return;
    event.preventDefault();
  });

  // A click on the canvas confirms (start / restart).
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The next queued turn action, or null when the queue is empty. */
    takeTurn() {
      return queue.shift() || null;
    },
    /** One-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
