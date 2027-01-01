export function searchLink(value){
 const term=value.trim().replace(/(^|\s)#+/g,'$1').trim().replace(/\s+/g,'-')
 return !term||/^\.+$/.test(term)?'https://giphy.com/':'https://giphy.com/search/'+encodeURIComponent(term)
}
export function GifSearch({react:R}){
 const h=R.createElement,[open,toggle]=R.useState(false),[q,set]=R.useState('')
 const style={padding:'7px 9px',background:'#0a171c',border:'1px solid #28616a',color:'#00efff',borderRadius:4,fontSize:13}
 const link=(text,query)=>h('a',{key:text,href:searchLink(query),target:'_blank',rel:'noopener noreferrer',style},text)
 return h(R.Fragment,null,h('button',{type:'button','aria-expanded':open,style,onClick:()=>toggle(!open)},open?'Close GIPHY':'Search GIPHY'),
 open&&h('div',{style:{display:'flex',alignItems:'center',flexWrap:'wrap',gap:6,flexBasis:'100%',padding:4}},
 h('input',{type:'search',autoFocus:true,'aria-label':'GIPHY keywords or tags',placeholder:'Keywords or #tags',value:q,maxLength:100,onChange:e=>set(e.target.value),onKeyDown:e=>{e.stopPropagation();if(e.key==='Enter'){e.preventDefault();e.currentTarget.nextElementSibling.click()}if(e.key==='Escape')toggle(false)},style:{...style,fontSize:16,minWidth:0,flex:'1 1 60%'}}),
 link('Search ↗',q),h('div',{style:{width:'100%',display:'flex',gap:5,overflowX:'auto'}},['spiral','loop','glitch','eyes','waves','neon'].map(t=>link('#'+t,t))),
 h('small',{style:{fontSize:12,lineHeight:1.4,color:'#bbced1'}},'Opens GIPHY in a new tab. If saving is available and you have permission, save the GIF there. Return here to add or replace it.')))
}
