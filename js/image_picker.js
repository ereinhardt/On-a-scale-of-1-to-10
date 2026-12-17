import { download_image } from "./util.js";

class ImageItem {
  constructor(id, image) {
    this.id = id;
    this.image = image;
  }
}

export default class ImagePicker {
  constructor(urls, queue_length) {
    this.urls = urls;
    this.queue_length = queue_length;

    this.queue = [];
    this.cache = {};
    this.cacheKeys = [];
    this.maxCacheSize = queue_length * 2;
    this.usedSubcategories = new Set();
    this.pending = 0;
    this.maxParallel = 4;
  }

  // Extracts the main category from an item URL
  // e.g. "item-data/History/Countries_Tier_List_Maker__edit/abc.png" -> "History"
  getSubcategory(url) {
    const parts = url.replace(/^item-data\//, "").split("/");
    return parts[0] || "";
  }

  isSubcategoryUsed(id) {
    const subcategory = this.getSubcategory(id);
    return subcategory && this.usedSubcategories.has(subcategory);
  }

  markAsUsed(id) {
    const subcategory = this.getSubcategory(id);
    if (subcategory) {
      this.usedSubcategories.add(subcategory);
    }
  }

  resetUsedItems() {
    this.usedSubcategories.clear();
  }

  getRandomItem() {
    let currentItem = this.urls;

    // Drill-down until array
    while (!(currentItem instanceof Array)) {
      const keys = Object.keys(currentItem);
      const random_key_index = Math.floor(Math.random() * keys.length);
      const random_key = keys[random_key_index];
      currentItem = currentItem[random_key];
    }

    const random_index = Math.floor(Math.random() * currentItem.length);

    // Use screen dimensions to avoid triggering on resized desktop windows
    const isPhone = Math.min(window.screen.width, window.screen.height) < 768;
    const resolution = isPhone ? "256" : "512"; // Phone 256, Tablet, Desktop 512

    const url =
      "item-data/" + currentItem[random_index].replace("**", resolution);

    return url;
  }

  getRandomUrl() {
    let random_url = this.getRandomItem();

    // Avoid items from already used subcategories (max 100 attempts)
    let attempts = 0;
    while (this.isSubcategoryUsed(random_url) && attempts < 100) {
      random_url = this.getRandomItem();
      attempts++;
    }

    return random_url;
  }

  async init() {
    for (let attempt = 0; attempt < this.queue_length; attempt += this.maxParallel) {
      try {
        await Promise.any(this.refill());
        return;
      } catch (error) {
        if (attempt + this.maxParallel >= this.queue_length) throw error;
      }
    }
  }

  refill() {
    const count = Math.min(
      this.maxParallel - this.pending,
      this.queue_length - this.queue.length - this.pending,
    );
    return Array.from({ length: count }, () => this.loadNext());
  }

  async loadNext() {
    this.pending++;
    try {
      const url = this.getRandomUrl();
      const img = await (this.cache[url] || download_image(url));
      if (!this.cache[url]) {
        this.cache[url] = img;
        this.cacheKeys.push(url);
        // Evict oldest entries if cache is too large
        while (this.cacheKeys.length > this.maxCacheSize) {
          const oldKey = this.cacheKeys.shift();
          delete this.cache[oldKey];
        }
      }
      this.queue.push(new ImageItem(url, img));
    } finally {
      this.pending--;
    }
    Promise.allSettled(this.refill());
  }

  nextImage() {
    // Find first item whose subcategory is not yet used
    const index = this.queue.findIndex(
      (item) => item?.id && !this.isSubcategoryUsed(item.id),
    );

    // Remove selected item (or first as fallback)
    const selectedItem = this.queue.splice(index >= 0 ? index : 0, 1)[0];

    Promise.allSettled(this.refill());

    return selectedItem;
  }
}
