const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
let hook=0,values=[],tree;
const h=(type,props,...children)=>({type,props:props||{},children:children.flat(Infinity)});
const R={createElement:h,useState(initial){const i=hook++;if(!(i in values))values[i]=typeof initial==='function'?initial():initial;return[values[i],value=>{values[i]=typeof value==='function'?value(values[i]):value;}];},useEffect(){},useRef(initial){const i=hook++;if(!(i in values))values[i]={current:initial};return values[i];}};
const window={BadumaUI:{React:R,root:{render:v=>tree=v},Menu:()=>null,Signature:()=>null},supabase:{createClient:()=>({})}};
const context={window,location:{pathname:'/admin/',search:'',origin:'https://example.invalid'},URLSearchParams,crypto:require('node:crypto'),setTimeout,clearTimeout,console};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../admin-modules.js'),'utf8'),context);
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../realtime.js'),'utf8'),context);
const live=window.BadumaLive;
const customerCss=fs.readFileSync(path.join(__dirname,'../menu.css'),'utf8'),premiumCss=fs.readFileSync(path.join(__dirname,'../premium.css'),'utf8'),customerAppCss=fs.readFileSync(path.join(__dirname,'../customer-app.css'),'utf8');
assert.doesNotMatch(premiumCss,/font-size:\s*[0-7](?:\.\d+)?px/,'Premium captions keep a readable 8px minimum');assert.match(customerCss,/\.nm button\{[^}]*min-height:44px/,'Customer menu controls keep 44px minimum targets');assert.match(premiumCss,/\.nm-toolbar>\.nm-secondary\{[^}]*min-height:44px/,'Premium menu toolbar secondary control meets touch target');assert.match(premiumCss,/\.bc-page-heading>\.bc-secondary\{min-height:44px/,'Premium page action meets touch target');assert.match(customerAppCss,/\.bc-quick button\{[^}]*min-height:44px/,'Customer quick-action buttons meet touch target');assert.match(premiumCss,/\.nm-toolbar>\.nm-secondary\{[^}]*min-height:44px/,'Menu toolbar action meets touch target');assert.match(premiumCss,/\.nm-organic \.nm-secondary\{[^}]*min-height:44px/,'Organic menu action meets touch target');assert.match(customerAppCss,/\.bc-page-heading>\.bc-secondary\{padding:10px;font-size:11px!important;min-height:44px/,'Mobile page action meets touch target');
assert.deepEqual({...live.settlementDisplay(undefined)},{state:'unavailable',label:'Settlement details unavailable; balance not shown.'});
assert.equal(live.settlementDisplay(null).state,'unavailable');
assert.equal(live.settlementDisplay([]).state,'empty');
assert.equal(live.settlementDisplay([]).label.includes('balance not inferred'),true);
assert.equal(live.settlementDisplay([{id:'synthetic'}]).state,'available');
let calls=0,resolveSale,dbMock={};
function renderSale(){hook=0;tree=live.Sale({db:dbMock,products:[{id:'tea',name:'Tea',product_variants:[{label:'Cup',price_lkr:100}]}],promos:[],place:()=>{calls++;return new Promise(resolve=>resolveSale=resolve);},onError:e=>{throw e;},busy:false});return tree;}
function walk(node,predicate,out=[]){if(node==null||typeof node==='boolean')return out;if(Array.isArray(node)){node.forEach(x=>walk(x,predicate,out));return out;}if(typeof node!=='object')return out;if(predicate(node))out.push(node);(node.children||[]).forEach(x=>walk(x,predicate,out));return out;}
function label(node){if(node==null||typeof node==='boolean')return '';if(Array.isArray(node))return node.map(label).join(' ');if(typeof node!=='object')return String(node);return(node.children||[]).map(label).join(' ');}
async function main(){
renderSale();assert.match(label(tree),/POS cash sale/);assert.equal(walk(tree,n=>n.props?.className==='pos-keypad').length,1);assert.equal(walk(tree,n=>n.props?.className==='pos-denominations').length,1);
const picker=walk(tree,n=>n.type==='select')[0];picker.props.onChange({target:{value:JSON.stringify(['tea','Cup'])}});renderSale();
const quantity=walk(tree,n=>n.type==='input'&&n.props['aria-label']==='Quantity for Tea · Cup')[0];quantity.props.onChange({target:{value:'-4'}});renderSale();assert.equal(walk(tree,n=>n.type==='input'&&n.props['aria-label']==='Quantity for Tea · Cup')[0].props.value,1,'POS quantity is clamped to minimum one');
const exact=walk(tree,n=>n.type==='button'&&label(n)==='Exact total')[0];exact.props.onClick();renderSale();assert.match(label(tree),/Change due Rs\. 0/,'Exact total denomination sets cash due');
const cashInput=walk(tree,n=>n.type==='input'&&n.props.type==='number').at(-1);assert.ok(cashInput,'Cash input rendered');
dbMock={from:()=>({select:()=>({eq:()=>({single:async()=>({data:{id:'synthetic-id',created_at:'2026-01-01T00:00:00Z',order_items:[],discount_lkr:0,subtotal_lkr:100,details:{cash:100}} ,error:null})})})})};renderSale();
const record=walk(tree,n=>n.type==='button'&&label(n)==='Record sale')[0];assert.equal(record.props.disabled,false);const first=record.props.onClick();record.props.onClick();await Promise.resolve();assert.equal(calls,1,'POS duplicate click guard calls place once');resolveSale('synthetic-id');await first;
console.log('Passed: POS cash denomination/keypad UI, quantity validation, exact-total cash and duplicate-submit guard; settlement relation states; synthetic fixtures only. No financial RPC or backend calls.');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
