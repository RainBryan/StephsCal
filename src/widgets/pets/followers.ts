/**
 * Which pets are following the pointer, so only so many do at once
 * (Settings -> Settings -> Pets that follow you at once). Each canvas has its
 * own; the pointer is only ever on one monitor anyway.
 */
export class FollowSlots {
  // Oldest first, each with how to make it lose interest.
  private pets = new Map<string, () => void>();

  /**
   * Asks to follow. `limit` 0 = no limit. When the slots are full it's a no,
   * unless `force` (you clicked or petted it): then the pet that's been
   * following longest gives up its place.
   */
  claim(id: string, limit: number, letGo: () => void, force = false): boolean {
    if (this.pets.has(id)) return true;
    if (limit > 0 && this.pets.size >= limit) {
      if (!force) return false;
      const oldest = this.pets.keys().next().value as string;
      const leave = this.pets.get(oldest);
      this.pets.delete(oldest);
      leave?.();
    }
    this.pets.set(id, letGo);
    return true;
  }

  release(id: string) {
    this.pets.delete(id);
  }

  /** Someone else holds every slot: this pet leaves you to them. */
  full(id: string, limit: number): boolean {
    return limit > 0 && this.pets.size >= limit && !this.pets.has(id);
  }
}

export const followSlots = new FollowSlots();
