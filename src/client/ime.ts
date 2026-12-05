/**
 * IME composition guard with post-compositionend latch.
 * Prevents premature Enter submission or Escape cancellation while
 * confirming/dismissing CJK (Pinyin, Kana/Kanji, Hangul) candidate popups.
 */
export class ImeLatchGuard {
  private composing = false;
  private compositionEndedAt = -Infinity;
  private readonly latchMs: number;

  constructor(latchMs = 15) {
    this.latchMs = latchMs;
  }

  onCompositionStart = (): void => {
    this.composing = true;
    this.compositionEndedAt = -Infinity;
  };

  onCompositionEnd = (): void => {
    this.composing = false;
    this.compositionEndedAt = Date.now();
  };

  isComposingEvent(event: any): boolean {
    const native = (event && event.nativeEvent) || event;
    return (
      Boolean(native && native.isComposing) ||
      Boolean(event && event.isComposing) ||
      (native && (native.keyCode === 229 || native.which === 229)) ||
      (event && (event.keyCode === 229 || event.which === 229)) ||
      this.composing ||
      Date.now() - this.compositionEndedAt < this.latchMs
    );
  }
}
