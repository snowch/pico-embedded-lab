// Adapted from RISC-V Assembly Lab's MIT editor, pinned bundle and syntax rules.
// The hidden textarea remains the original course's source/draft contract;
// the actual learner-facing editor is CodeMirror. No execution is simulated.
import {EditorState,EditorView,Compartment,keymap,lineNumbers,highlightActiveLine,highlightSpecialChars,
  history,historyKeymap,defaultKeymap,indentWithTab,search,searchKeymap,bracketMatching,indentOnInput,
  syntaxHighlighting,HighlightStyle,StreamLanguage,cpp,tags} from './editor/codemirror.js';
const assembly=StreamLanguage.define({
  name:'embedded-assembly',startState:()=>({operation:true}),
  token(stream,state){
    if(stream.sol())state.operation=true;
    if(stream.eatSpace())return null;
    if(stream.match(/(?:#(?![-+]?\d)|@|;|\/\/).*/))return 'comment';
    if(stream.match(/"(?:[^"\\]|\\.)*"?/))return 'string';
    if(stream.match(/'(?:[^'\\]|\\.)*'?/))return 'string';
    if(stream.match(/[A-Za-z_.$][\w.$]*(?=:)/))return 'labelName';
    if(stream.match(/\.[A-Za-z_][\w.]*/)){state.operation=false;return 'meta';}
    if(stream.match(/#?[-+]?(?:0[xX][\da-fA-F]+|0[bB][01]+|\d+)\b/))return 'number';
    if(stream.match(/(?:zero|ra|sp|gp|tp|fp|lr|pc|t[0-6]|s(?:1[01]|[0-9])|a[0-7]|x(?:3[01]|[12]\d|\d)|r(?:1[0-5]|\d))\b/))return 'variableName';
    if(stream.match(/%[A-Za-z_][\w.]*/))return 'operator';
    if(stream.match(/[A-Za-z_.$][\w.$]*/)){if(state.operation){state.operation=false;return 'keyword';}return 'name';}
    stream.next();return null;
  }
});
const highlighting=HighlightStyle.define([
  {tag:tags.keyword,color:'#a6e1cb',fontWeight:'600'},
  {tag:[tags.variableName,tags.typeName],color:'#a4d5ff'},
  {tag:[tags.number,tags.bool],color:'#f6ce92'},
  {tag:[tags.string,tags.character],color:'#eec48c'},
  {tag:tags.comment,color:'#a7bfbd',fontStyle:'italic'},
  {tag:[tags.labelName,tags.meta],color:'#d5bbf5'},
  {tag:tags.operator,color:'#e4efeb'}
]);
const theme=EditorView.theme({
  '&':{backgroundColor:'#142326',color:'#e4efeb',fontSize:'16px'},
  '.cm-scroller':{overflow:'auto',fontFamily:'IBM Plex Mono, ui-monospace, monospace',maxHeight:'420px'},
  '.cm-content':{minHeight:'220px',padding:'12px 0',caretColor:'#a3ddc2'},
  '.cm-gutters':{backgroundColor:'#1c2e31',color:'#a7bfbd',borderRight:'1px solid #3b5356'},
  '.cm-activeLine,.cm-activeLineGutter':{backgroundColor:'#24403d'},
  '.cm-cursor':{borderLeftColor:'#a3ddc2'},
  '.cm-selectionBackground':{backgroundColor:'#3b5356 !important'},
  '.cm-line':{padding:'0 12px'},
  '.cm-panels':{backgroundColor:'#1c2e31',color:'#e4efeb'}
},{dark:true});
export function mountCodeEditors(){
  for(const id of ['source','assembly','pio']){
    const textarea=document.getElementById(id);
    if(!(textarea instanceof HTMLTextAreaElement)||textarea.dataset.editorMounted)continue;
    const label=document.querySelector('label[for="'+id+'"]');if(!label)continue;
    let name=label.textContent.trim();const host=document.createElement('div');host.className='code-editor';host.dataset.editorFor=id;
    const binding=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value');
    const editable=new Compartment(),syntax=new Compartment(),attributes=new Compartment();let syncing=false;
    const language=()=>name.includes('C program')?cpp():assembly;
    const aria=()=>EditorView.contentAttributes.of({'aria-label':name,'aria-multiline':'true',spellcheck:'false',autocapitalize:'off'});
    const enabled=()=>[EditorView.editable.of(!textarea.disabled),EditorState.readOnly.of(textarea.disabled)];
    const stateFor=doc=>EditorState.create({doc,extensions:[
      lineNumbers(),highlightActiveLine(),highlightSpecialChars(),history(),bracketMatching(),indentOnInput(),search(),
      keymap.of([...defaultKeymap,...historyKeymap,...searchKeymap,indentWithTab]),
      syntax.of(language()),syntaxHighlighting(highlighting),theme,editable.of(enabled()),attributes.of(aria()),
      EditorView.updateListener.of(update=>{
        if(update.docChanged&&!syncing){binding.set.call(textarea,update.state.doc.toString());textarea.dispatchEvent(new Event('input',{bubbles:true}));}
      })
    ]});
    const view=new EditorView({parent:host,state:stateFor(textarea.value)});
    view.scrollDOM.tabIndex=0;view.scrollDOM.setAttribute('role','region');view.scrollDOM.setAttribute('aria-label',id+' code scroll region');
    // Maintain the existing course API for restores, imports, and lesson selection.
    Object.defineProperty(textarea,'value',{configurable:true,get(){return binding.get.call(this);},set(value){
      binding.set.call(this,value);
      const next=binding.get.call(this);
      if(view.state.doc.toString()!==next){
        syncing=true;try{view.setState(stateFor(next));view.scrollDOM.tabIndex=0;}finally{syncing=false;}
      }
    }});
    textarea.addEventListener('pico-editor-language',event=>{
      name=String(event.detail);view.dispatch({effects:[syntax.reconfigure(language()),attributes.reconfigure(aria())]});
    });
    textarea.addEventListener('pico-focus-edit',event=>{
      const current=view.state.doc.toString(),match=event.detail;
      const index=typeof match==='string'&&current.split(match).length===2?current.indexOf(match):-1;
      if(index>=0)view.dispatch({selection:{anchor:index},effects:EditorView.scrollIntoView(index,{y:'center'})});
      view.focus();host.scrollIntoView({block:'center'});
    });
    const wasFocused=document.activeElement===textarea;
    textarea.dataset.editorMounted='true';textarea.hidden=true;textarea.tabIndex=-1;textarea.setAttribute('aria-hidden','true');
    label.removeAttribute('for');label.addEventListener('click',()=>view.focus());textarea.after(host);
    if(wasFocused)view.focus();
    new MutationObserver(()=>view.dispatch({effects:editable.reconfigure(enabled())})).observe(textarea,{attributes:true,attributeFilter:['disabled']});
  }
}
