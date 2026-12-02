// Keep existing behavioral tests operating on the visible CodeMirror editor,
// read its canonical textarea mirror (the same source used for real builds).
export const editorValue=(page,id='source')=>page.locator('#'+id).evaluate(e=>e.value);
