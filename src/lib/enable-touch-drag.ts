let enabling: Promise<void> | null = null;

export function enableTouchDrag(): Promise<void> {
  enabling ??= import("@dragdroptouch/drag-drop-touch").then(({ enableDragDropTouch }) => {
    // Press-and-hold keeps one-finger scrolling working over draggable rows; the context-menu
    // delay must exceed the hold or the polyfill cancels the drag before it starts.
    enableDragDropTouch(document, document, {
      isPressHoldMode: true,
      pressHoldDelayMS: 1000,
      contextMenuDelayMS: 1500,
    });
  });
  return enabling;
}
