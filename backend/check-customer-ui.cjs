const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
let hook=0,values=[],effects=[];const storage=new Map();
const h=(type,props,...children)=>({type,props:props||{},children:children.flat(Infinity)});
const React={Fragment:Symbol('Fragment'),createElement:h,useState(initial){const i=hook++;if(!(i in values))values[i]=typeof initial==='function'?initial():initial;return[values[i],v=>{values[i]=typeof v==='function'?v(values[i]):v;}];},useEffect(fn){effects.push(fn);},useRef(initial){const i=hook++;if(!(i in values))values[i]={current:initial};return values[i];}};
const window={BadumaUI:{React},BadumaImageAssets:{'/food/chicken-kottu-detail.png':'/mock-food.webp'},BadumaMenuPhotos:{kottu:'/static-kottu.webp'},BadumaDetailPhotos:{},addEventListener(){},removeEventListener(){},scrollTo(){}};
const localStorage={getItem:key=>storage.has(key)?storage.get(key):null,setItem:(key,value)=>storage.set(key,String(value)),removeItem:key=>storage.delete(key)};
class MockFormData{constructor(){this.values={name:'Demo User',phone:'0712345678',address:'123 Test Street',table:'',km:'1'};}get(key){return this.values[key]??null;}}
const context={window,location:{hash:''},document:{addEventListener(){},removeEventListener(){}},URLSearchParams,localStorage,FormData:MockFormData,console};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../menu.js'),'utf8'),context,{filename:'menu.js'});
const menuSource=fs.readFileSync(path.join(__dirname,'../menu.js'),'utf8'),customerSource=fs.readFileSync(path.join(__dirname,'../customer-app.js'),'utf8');assert.match(menuSource,/baduma-favourites-v1/);assert.match(menuSource,/baduma-recent-v1/);assert.match(menuSource,/row\.product_id[\s\S]*row\.variant_label[\s\S]*v\.price_lkr/,'Reorder matches current product and variant prices, not historical amounts');assert.match(customerSource,/baduma-pending-reorder-v1/,'Order history stages a reorder until menu mount');
const products=[
 {id:'kottu',name:'Chicken Kottu',category_id:'kottu',description:'Spicy flatbread',available:true,prep_minutes:15,image_path:'https://images.example.test/kottu.webp',product_variants:[{label:'Regular',price_lkr:850},{label:'Large',price_lkr:1200}],addon_options:[{name:'Cheese',price_lkr:150}]},
 {id:'rice',name:'Fried Rice',category_id:'rice',available:true,prep_minutes:12,product_variants:[{label:'Regular',price_lkr:700}],addon_options:[]}
];
const props={products,categories:[{id:'kottu',name:'Kottu'},{id:'rice',name:'Rice'}],promos:[],profile:{},settings:{},onPlace:async()=>{throw Error('Not called by UI-only tests')}};
function render(){let tree;for(let pass=0;pass<3;pass++){hook=0;effects=[];tree=window.BadumaMenu.Menu(props);for(const effect of effects)effect();}return tree;}
function walk(n,predicate,out=[]){if(n==null||typeof n==='boolean')return out;if(Array.isArray(n)){for(const x of n)walk(x,predicate,out);return out;}if(typeof n!=='object')return out;if(predicate(n))out.push(n);for(const c of n.children||[])walk(c,predicate,out);return out;}
function label(n){if(n==null||typeof n==='boolean')return '';if(Array.isArray(n))return n.map(label).join(' ');if(typeof n!=='object')return String(n);return (n.children||[]).map(label).join(' ');}
async function main(){
let tree=render();
assert.equal(walk(tree,n=>n.props?.className==='nm-food').length,2,'Both product cards render');
assert.equal(walk(tree,n=>n.type==='img'&&n.props.alt==='Chicken Kottu')[0].props.src,'https://images.example.test/kottu.webp','Stored HTTPS product photo takes priority');
const imageError=walk(tree,n=>n.type==='img'&&n.props.alt==='Chicken Kottu')[0];const fallback={hidden:true};imageError.props.onError({currentTarget:{hidden:false,nextElementSibling:fallback}});assert.equal(fallback.hidden,false,'Broken image exposes accessible fallback');
let search=walk(tree,n=>n.type==='input'&&n.props.type==='search')[0];search.props.onChange({target:{value:'kottu'}});tree=render();assert.equal(walk(tree,n=>n.props?.className==='nm-food').length,1,'Search filters product cards');assert.match(label(tree),/Chicken Kottu/);assert.doesNotMatch(label(tree),/Fried Rice/);
let category=walk(tree,n=>n.type==='select')[0];category.props.onChange({target:{value:'rice'}});tree=render();assert.equal(walk(tree,n=>n.props?.className==='nm-food').length,0,'Category and search combine');
search=walk(tree,n=>n.type==='input'&&n.props.type==='search')[0];search.props.onChange({target:{value:''}});tree=render();category=walk(tree,n=>n.type==='select')[0];category.props.onChange({target:{value:'kottu'}});tree=render();
walk(tree,n=>n.props?.className==='nm-food')[0].props.onClick();tree=render();assert.match(label(tree),/Choose your portion/);assert.match(label(tree),/Cheese/);
const radios=walk(tree,n=>n.type==='input'&&n.props.type==='radio');assert.equal(radios.length,2);radios[1].props.onChange();tree=render();
const checkbox=walk(tree,n=>n.type==='input'&&n.props.type==='checkbox')[0];checkbox.props.onChange({target:{checked:true}});tree=render();
assert.ok(walk(tree,n=>n.type==='button'&&label(n).includes('Add to cart · Rs. 1,350')).length,'Variant and add-on price update');
walk(tree,n=>n.type==='button'&&label(n).startsWith('Add to cart')).at(-1).props.onClick();tree=render();assert.match(label(tree),/Your good food bag/);assert.match(label(tree),/Large \+ Cheese/);assert.match(label(tree),/Rs\. 1,350 each/);
const savedCart=JSON.parse(localStorage.getItem('baduma-cart-v1'));assert.equal(savedCart[0].quantity,1);assert.equal('unit' in savedCart[0],false,'Persisted cart must not trust stale prices');
values=[];tree=render();assert.match(label(tree),/Cart · 1/,'Cart badge survives a fresh component mount');walk(tree,n=>n.type==='button'&&label(n)==='Cart · 1')[0].props.onClick();tree=render();assert.match(label(tree),/Large \+ Cheese/,'Cart item restores after refresh from current catalogue');
const qty=walk(tree,n=>n.type==='input'&&n.props.type==='number')[0];qty.props.onChange({target:{value:'3'}});tree=render();assert.match(label(tree),/Rs\. 4,050/);
walk(tree,n=>n.type==='button'&&label(n)==='Remove')[0].props.onClick();tree=render();assert.match(label(tree),/A good meal starts with a favourite/);
walk(tree,n=>n.type==='button'&&label(n)==='Explore the menu')[0].props.onClick();tree=render();walk(tree,n=>n.props?.className==='nm-food')[0].props.onClick();tree=render();walk(tree,n=>n.type==='button'&&label(n).startsWith('Add to cart')).at(-1).props.onClick();tree=render();
let placeCalls=0,releaseOrder;props.onPlace=()=>{placeCalls++;return new Promise(resolve=>{releaseOrder=resolve;});};tree=render();
props.tables=[{id:'table-sample',label:'T1',active:true}];let tableLoadRequests=0;props.onLoadTables=()=>{tableLoadRequests++;};let orderType=walk(tree,n=>n.type==='select')[0];orderType.props.onChange({target:{value:'table'}});tree=render();assert.match(label(tree),/Choose an enabled dining table/);assert.match(label(tree),/Table status is not shown/);assert.match(orderType.props.onChange.toString(),/onLoadTables/,'Dine-in selector requests the live table list');const tableRadio=walk(tree,n=>n.type==='input'&&n.props.type==='radio')[0];assert.ok(tableRadio);tableRadio.props.onChange();tree=render();assert.equal(tableRadio.props.name,'table');assert.match(label(tree),/T1/);orderType=walk(tree,n=>n.type==='select')[0];orderType.props.onChange({target:{value:'delivery'}});tree=render();
const checkout=walk(tree,n=>n.type==='form'&&n.props.className==='nm-checkout')[0],event={preventDefault(){},currentTarget:{}};
const phoneField=walk(checkout,n=>n.type==='input'&&n.props.name==='phone')[0];assert.equal(phoneField.props.required,true);assert.equal(phoneField.props.type,'tel');assert.match(phoneField.props.pattern,/\+0-9/);assert.equal(walk(checkout,n=>n.type==='input'&&n.props.name==='address')[0].props.required,true,'Delivery address is required');
const firstSubmit=checkout.props.onSubmit(event),secondSubmit=checkout.props.onSubmit(event);await Promise.resolve();assert.equal(placeCalls,1,'rapid duplicate submits must call onPlace only once');releaseOrder('order-demo-123');await Promise.all([firstSubmit,secondSubmit]);tree=render();assert.match(label(tree),/Cart · 0/,'successful checkout clears persisted cart');
walk(tree,n=>n.type==='button'&&label(n)==='Cart · 0')[0].props.onClick();tree=render();assert.match(label(tree),/A good meal starts with a favourite/);
const totals=window.BadumaMenu.totals([{product_id:'kottu',unit:1000,base:850,quantity:2}],{kind:'percent',value:10,eligible_product_ids:['kottu']},products);assert.equal(totals.subtotal,2000);assert.equal(totals.discount,170);
console.log('Passed: customer menu/search/category/detail/variants/extras, price-safe cart persistence, cart update/removal/empty state, duplicate-submit guard, successful cart reset, image fallback, and offer totals. No backend calls.');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
