const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
let hook=0,values=[];
const h=(type,props,...children)=>({type,props:props||{},children:children.flat(Infinity)});
const React={Fragment:Symbol('Fragment'),createElement:h,useState(initial){const i=hook++;if(!(i in values))values[i]=typeof initial==='function'?initial():initial;return[values[i],v=>{values[i]=typeof v==='function'?v(values[i]):v;}];},useEffect(){}};
const window={BadumaUI:{React},BadumaImageAssets:{'/food/chicken-kottu-detail.png':'/mock-food.webp'},BadumaMenuPhotos:{},BadumaDetailPhotos:{},addEventListener(){},removeEventListener(){},scrollTo(){}};
const context={window,location:{hash:''},document:{addEventListener(){},removeEventListener(){}},URLSearchParams,console};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../menu.js'),'utf8'),context,{filename:'menu.js'});
const products=[
 {id:'kottu',name:'Chicken Kottu',category_id:'kottu',description:'Spicy flatbread',available:true,prep_minutes:15,product_variants:[{label:'Regular',price_lkr:850},{label:'Large',price_lkr:1200}],addon_options:[{name:'Cheese',price_lkr:150}]},
 {id:'rice',name:'Fried Rice',category_id:'rice',available:true,prep_minutes:12,product_variants:[{label:'Regular',price_lkr:700}],addon_options:[]}
];
const props={products,categories:[{id:'kottu',name:'Kottu'},{id:'rice',name:'Rice'}],promos:[],profile:{},settings:{},onPlace:async()=>{throw Error('Not called by UI-only tests')}};
function render(){hook=0;return window.BadumaMenu.Menu(props);}
function walk(n,predicate,out=[]){if(n==null||typeof n==='boolean')return out;if(Array.isArray(n)){for(const x of n)walk(x,predicate,out);return out;}if(typeof n!=='object')return out;if(predicate(n))out.push(n);for(const c of n.children||[])walk(c,predicate,out);return out;}
function label(n){if(n==null||typeof n==='boolean')return '';if(Array.isArray(n))return n.map(label).join(' ');if(typeof n!=='object')return String(n);return (n.children||[]).map(label).join(' ');}
let tree=render();
assert.equal(walk(tree,n=>n.props?.className==='nm-food').length,2,'Both product cards render');
let search=walk(tree,n=>n.type==='input'&&n.props.type==='search')[0];search.props.onChange({target:{value:'kottu'}});tree=render();assert.equal(walk(tree,n=>n.props?.className==='nm-food').length,1,'Search filters product cards');assert.match(label(tree),/Chicken Kottu/);assert.doesNotMatch(label(tree),/Fried Rice/);
let category=walk(tree,n=>n.type==='select')[0];category.props.onChange({target:{value:'rice'}});tree=render();assert.equal(walk(tree,n=>n.props?.className==='nm-food').length,0,'Category and search combine');
search=walk(tree,n=>n.type==='input'&&n.props.type==='search')[0];search.props.onChange({target:{value:''}});tree=render();category=walk(tree,n=>n.type==='select')[0];category.props.onChange({target:{value:'kottu'}});tree=render();
walk(tree,n=>n.props?.className==='nm-food')[0].props.onClick();tree=render();assert.match(label(tree),/Choose your portion/);assert.match(label(tree),/Cheese/);
const radios=walk(tree,n=>n.type==='input'&&n.props.type==='radio');assert.equal(radios.length,2);radios[1].props.onChange();tree=render();
const checkbox=walk(tree,n=>n.type==='input'&&n.props.type==='checkbox')[0];checkbox.props.onChange({target:{checked:true}});tree=render();
assert.ok(walk(tree,n=>n.type==='button'&&label(n).includes('Add to cart · Rs. 1,350')).length,'Variant and add-on price update');
walk(tree,n=>n.type==='button'&&label(n).startsWith('Add to cart')).at(-1).props.onClick();tree=render();assert.match(label(tree),/Your good food bag/);assert.match(label(tree),/Large \+ Cheese/);assert.match(label(tree),/Rs\. 1,350 each/);
const qty=walk(tree,n=>n.type==='input'&&n.props.type==='number')[0];qty.props.onChange({target:{value:'3'}});tree=render();assert.match(label(tree),/Rs\. 4,050/);
walk(tree,n=>n.type==='button'&&label(n)==='Remove')[0].props.onClick();tree=render();assert.match(label(tree),/A good meal starts with a favourite/);
const totals=window.BadumaMenu.totals([{product_id:'kottu',unit:1000,base:850,quantity:2}],{kind:'percent',value:10,eligible_product_ids:['kottu']},products);assert.equal(totals.subtotal,2000);assert.equal(totals.discount,170);
console.log('Passed: customer menu card render, text search, category filter composition, product detail, variants, extras, cart add/update/remove, empty cart, and offer totals (mock UI; no backend calls).');
