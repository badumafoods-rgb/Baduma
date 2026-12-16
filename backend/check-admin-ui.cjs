const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const h=(type,props,...children)=>({type,props:props||{},children:children.flat(Infinity)});
let stateIndex=0,overrides={},root;
const R={createElement:h,useState:init=>[Object.hasOwn(overrides,stateIndex)?overrides[stateIndex++]:((stateIndex++),typeof init==='function'?init():init),()=>{}],useEffect:()=>{},useRef:v=>({current:v})};
const window={BadumaUI:{React:R,root:{render:x=>root=x},Menu:()=>null,Signature:()=>null},supabase:{createClient:()=>({})},confirm:()=>false};
const origin='http://127.0.0.1:55484';
const document={documentElement:{dataset:{}},createElement:()=>({setAttribute(){}}),body:{prepend(){}}};
const context={window,document,location:{pathname:'/admin/',search:'',href:origin+'/admin/'},URL,URLSearchParams,
  fetch:async()=>({ok:true,json:async()=>({environment:'test',siteOrigin:origin,
    supabaseUrl:origin,supabasePublishableKey:'sb_publishable_synthetic'})}),
  crypto:require('node:crypto'),setTimeout,clearTimeout,console};
// The checked-in app is served directly from repository root (see README.md and
// script src paths in admin/index.html); there is no dist build step.
const repoRoot=require('node:path').join(__dirname,'..');
vm.runInNewContext(fs.readFileSync(require('node:path').join(repoRoot,'admin-modules.js'),'utf8'),context,{filename:'admin-modules.js'});
async function main(){
  await vm.runInNewContext(fs.readFileSync(require('node:path').join(repoRoot,'realtime.js'),'utf8'),context,{filename:'realtime.js'});
const keys=['orders.view','orders.manage','pos.use','products.manage','promotions.manage','expenses.view','expenses.manage','cash.handover','users.manage'];
function text(node){if(node==null||node===false)return '';if(typeof node!=='object')return String(node);if(typeof node.type==='function')return text(node.type({...node.props,children:node.children}));return (node.children||[]).map(text).join(' ');}
function walk(node,predicate,out=[]){if(node==null||node===false)return out;if(Array.isArray(node)){node.forEach(x=>walk(x,predicate,out));return out;}if(typeof node!=='object')return out;if(predicate(node))out.push(node);(node.children||[]).forEach(x=>walk(x,predicate,out));return out;}
function render(profile,view){stateIndex=0;overrides={0:profile,1:{user:{id:'test',email:'test@example.invalid'}},2:profile.role,3:view};return root.type();}
let master=render({role:'admin',username:'masteradmin',permissions:keys},'Dashboard');
for(const label of ['Dashboard','Orders','POS','Products','Expenses','Users'])assert.ok(text(master).includes(label),'Master navigation: '+label);
const menuToggle=walk(master,n=>n.props?.className==='bm-nav-toggle')[0];assert.ok(menuToggle,'Admin navigation has a mobile menu toggle');assert.equal(menuToggle.props['aria-controls'],'bm-main-navigation');assert.equal(walk(master,n=>n.type==='nav'&&n.props.id==='bm-main-navigation').length,1);
let driver=render({role:'rider',username:'driver01',permissions:['delivery.use']},'Rider');assert.ok(text(driver).includes('Driver'));assert.ok(!text(driver).includes('Users'));assert.ok(!text(driver).includes('Products'));
let cashier=render({role:'cashier',username:'cashier01',permissions:['cash.handover']},'Cashier');assert.ok(!text(cashier).includes('POS'));
stateIndex=0;overrides={};let staff=window.BadumaAdmin.StaffManager({db:{},profile:{role:'admin',permissions:keys},onError:()=>{}});assert.ok(text(staff).includes('Generate account & password'));assert.ok(text(staff).includes('Permissions'));
stateIndex=0;overrides={};let product=window.BadumaAdmin.ProductManager({db:{},catalog:{products:[],categories:[{id:'kottu',name:'Kottu'}]},onSaved:()=>{},onError:()=>{}});assert.ok(text(product).includes('Add product'));assert.ok(text(product).includes('Sizes & prices'));
let updateCalled=false;const productDb={from:()=>({update:()=>({eq:()=>({select:()=>({single:async()=>{updateCalled=true;return{data:{id:'tea'},error:null};}})})})})};
stateIndex=0;overrides={};product=window.BadumaAdmin.ProductManager({db:productDb,catalog:{products:[{id:'tea',name:'Tea',category_id:'drinks',available:true,product_variants:[{label:'Cup',price_lkr:100}]}],categories:[{id:'drinks',name:'Drinks'}]},onSaved:()=>{},onError:()=>{}});const deactivate=walk(product,n=>n.type==='button'&&text(n)==='Deactivate')[0];assert.ok(deactivate,'Active product exposes deactivate action');deactivate.props.onClick();assert.equal(updateCalled,false,'Cancel confirmation prevents product deactivation');
console.log('Passed: Master Admin modules/navigation restrictions, permission form, product editor, and cancelled product-deactivation confirmation.');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
