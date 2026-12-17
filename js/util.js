let imageIndex;

export function getImageIndex() {
  imageIndex ??= fetch("item-data/indexed_json.json")
    .then((response) => {
      if (!response.ok) throw Error("Could not load image index");
      return response.json();
    })
    .catch((error) => {
      imageIndex = null;
      throw error;
    });
  return imageIndex;
}

export async function download_image(path) {
  const img = new Image();
  img.decoding = "async";
  img.src = path;
  await img.decode();
  return img;
}

export function extractNameFromPath(path) {
  if (!path) return "";
  const parts = path.split("__");
  const filename = parts[parts.length - 1];
  const name = filename.substring(0, filename.lastIndexOf("."));
  return name.replace(/_/g, " ");
}

export const isPhone =
  Math.min(window.screen.width, window.screen.height) < 768;

export const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function repositionField(fields, targetIndex, startIndex) {
  if (!fields || fields.length === 0) return;
  if (targetIndex === startIndex) return;

  const fieldsArray = Array.from(fields);
  const field = fieldsArray[startIndex];
  const target = fieldsArray[targetIndex];
  const parent = field.parentElement;

  // Force content-visibility rendering for all animation participants
  const minIdx = Math.min(targetIndex, startIndex);
  const maxIdx = Math.max(targetIndex, startIndex);
  for (let i = minIdx; i <= maxIdx; i++) {
    fieldsArray[i].style.contentVisibility = "visible";
  }
  // Force reflow so getBoundingClientRect returns correct values
  field.offsetHeight;

  const fieldRect = field.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();
  const height = fieldRect.height;

  // Set transition
  fieldsArray.forEach((f) => (f.style.transition = "transform 0.25s ease"));

  const deltaY = targetRect.top - fieldRect.top;
  field.style.transform = `translateY(${deltaY}px)`;

  for (let i = targetIndex; i < startIndex; i++) {
    fieldsArray[i].style.transform = `translateY(${height}px)`;
  }

  setTimeout(() => {
    fieldsArray.forEach((f) => (f.style.transition = "none"));

    parent.removeChild(field);
    parent.insertBefore(field, target);

    fieldsArray.forEach((f) => {
      f.style.transform = "none";
      f.style.contentVisibility = "";
    });
  }, 250);
}

// Animation Queue
class AnimationQueue {
  constructor() {
    this.queue = [];
    this.isRunning = false;
  }

  add(animationFn) {
    this.queue.push(animationFn);
    if (!this.isRunning) this._processNext();
  }

  async _processNext() {
    if (this.queue.length === 0) {
      this.isRunning = false;
      return;
    }
    this.isRunning = true;
    try {
      await this.queue.shift()();
    } catch {}
    this._processNext();
  }
}

export const animationQueue = new AnimationQueue();
