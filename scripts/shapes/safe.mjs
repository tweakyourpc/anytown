// A finished shape is code that runs in the browser of every player, so it may only do arithmetic and call the kit.
// Returns why a shape is refused, or nothing.
import {parse} from 'espree'
const free=new Set(['k','Math','Array','Number','Infinity','undefined','NaN'])
const fine=new Set('Program FunctionDeclaration FunctionExpression ArrowFunctionExpression BlockStatement ReturnStatement ExpressionStatement VariableDeclaration VariableDeclarator Identifier Literal TemplateLiteral TemplateElement ObjectExpression Property ArrayExpression SpreadElement RestElement ObjectPattern ArrayPattern AssignmentPattern AssignmentExpression UpdateExpression UnaryExpression BinaryExpression LogicalExpression ConditionalExpression SequenceExpression CallExpression MemberExpression ChainExpression ForStatement ForOfStatement IfStatement ContinueStatement BreakStatement EmptyStatement'.split(' '))
const hidden=/constructor|prototype|__|callee|caller|^(bind|apply|call)$/
export function unsafe(code){
  if(code.length>30000)return 'longer than 30000 letters'
  let tree
  try{tree=parse(code,{ecmaVersion:2022,sourceType:'module'})}catch(e){return 'no valid code: '+e.message}
  const own=new Set(),used=[];let why=''
  const declare=n=>{
    if(!n)return
    if(n.type==='Identifier')own.add(n.name)
    else if(n.type==='ObjectPattern')n.properties.forEach(p=>declare(p.value||p.argument))
    else if(n.type==='ArrayPattern')n.elements.forEach(declare)
    else declare(n.left||n.argument)
  }
  const walk=(n,parent,key)=>{
    if(why||!n||typeof n.type!=='string')return
    if(!fine.has(n.type)){why=n.type+' is not allowed';return}
    if(n.type==='VariableDeclarator')declare(n.id)
    if(/Function/.test(n.type)){declare(n.id);n.params.forEach(declare)}
    if(n.type==='Literal'&&typeof n.value==='string'||n.type==='TemplateElement'){
      const text=n.type==='Literal'?n.value:n.value.cooked
      if(hidden.test(text)||text.length>2&&['constructor','prototype'].some(w=>w.includes(text)))why='the text "'+text.slice(0,30)+'"'
    }
    if(n.type==='Literal'&&(n.regex||n.bigint))why='a pattern or a big number'
    if(n.type==='Identifier'){
      const name=parent.type==='MemberExpression'&&key==='property'&&!parent.computed||parent.type==='Property'&&key==='key'&&!parent.computed
      if(hidden.test(n.name))why='the name '+n.name
      else if(!name)used.push(n.name)
    }
    for(const [k,v] of Object.entries(n)){if(Array.isArray(v))v.forEach(c=>walk(c,n,k));else if(v&&typeof v==='object')walk(v,n,k)}
  }
  walk(tree,{type:''},'')
  const other=used.find(n=>!own.has(n)&&!free.has(n))
  return why||(other?'it uses '+other:'')
}
