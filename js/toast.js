/** Short messages that appear at the bottom of the screen. */

const DURATION_MS = 3500;
const DURATION_WITH_ACTION_MS = 7000;

let timer;

/**
 * @param {string} message
 * @param {{label: string, run: () => void}} [action] Optional button, such as Undo
 */
export const showToast = (message, action) => {
  const toast = document.getElementById('toast');
  clearTimeout(timer);
  toast.textContent = message;
  toast.classList.toggle('has-action', Boolean(action));

  if (action) {
    const button = document.createElement('button');
    button.textContent = action.label;
    button.addEventListener('click', () => {
      toast.hidden = true;
      action.run();
    });
    toast.append(button);
  }

  // An open dialog sits above the page, so the message moves inside it.
  (document.querySelector('dialog[open]') ?? document.body).append(toast);
  toast.hidden = false;
  timer = setTimeout(
    () => {
      toast.hidden = true;
    },
    action ? DURATION_WITH_ACTION_MS : DURATION_MS,
  );
};

/** Moves the message back to the page when the dialog closes. */
export const returnToastToPage = () => document.body.append(document.getElementById('toast'));
