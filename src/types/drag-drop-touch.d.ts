// @dragdroptouch/drag-drop-touch ships no type declarations; this covers only the part we call.
declare module "@dragdroptouch/drag-drop-touch" {
  export interface DragDropTouchOptions {
    isPressHoldMode?: boolean;
    pressHoldDelayMS?: number;
    pressHoldMargin?: number;
    contextMenuDelayMS?: number;
  }

  export function enableDragDropTouch(
    dragRoot?: Document | HTMLElement,
    dropRoot?: Document | HTMLElement,
    options?: DragDropTouchOptions,
  ): void;
}
