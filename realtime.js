/* BADUMA customer and staff application. */
(async () => {
  'use strict';
  const {React:R,root,Menu,Signature}=window.BadumaUI;
  const h=R.createElement, {useState,useEffect,useRef}=R;
  if (!window.supabase) {root.render(h('p',null,'Connection library could not load. Please refresh.'));return;}
  const adminPage=location.pathname.startsWith('/admin');
  const loginEmail=value=>{const v=value.trim().toLowerCase();return ({masteradmin:'masteradmin@baduma.local',testcustomer:'testcustomer@baduma.local'}[v]||(v.includes('@')?v:v+'@staff.baduma.local'));};
  const {StaffManager,ProductManager,ExpenseManager,Dashboard,roleNames}=window.BadumaAdmin;
  const defaultView=me=>new URLSearchParams(location.search).get('open')==='Messages'&&(me.role==='admin'||me.permissions.includes('orders.manage'))?'Messages':me.role==='admin'?'Dashboard':me.permissions.includes('orders.manage')?'Orders':me.permissions.includes('delivery.use')?'Rider':me.permissions.includes('pos.use')?'POS':'Dashboard';
  const total=o=>o.subtotal_lkr+(o.final_delivery_lkr??o.quoted_delivery_lkr??0)-(o.discount_lkr||0);
  async function ok(p){const {data,error}=await p;if(error)throw error;return data;}
  function normalizeCart(items,products){return items.map(item=>{
    const product=products.find(p=>item.name.startsWith(p.name+' · '));
    if(!product)throw Error('An item changed. Please add it to your cart again.');
    const labels=item.name.slice(product.name.length+3).split(' + '),variant=labels.shift();
    if(!product.product_variants.some(v=>v.label===variant))throw Error('Please choose a valid size.');
    return {product_id:product.id,variant,extras:labels,quantity:item.quantity};
  });}
  function settlementDisplay(value){
    const entries=Array.isArray(value)?value:value&&typeof value==='object'?[value]:null;
    if(!entries)return {state:'unavailable',label:'Settlement details unavailable; balance not shown.'};
    if(!entries.length)return {state:'empty',label:'No settlement records returned; balance not inferred.'};
    return {state:'available',label:entries.length+' settlement record'+(entries.length===1?'':'s')+' available.'};
  }
  const productionHost = 'mduiomtaykqeenoohaee.supabase.co';
  const loopback = new Set(['localhost', '127.0.0.1', '[::1]']);
  async function loadBackendConfig() {
    const response = await fetch('/baduma-config.json', { cache: 'no-store', redirect: 'error' });
    if (!response.ok) throw Error('Configuration unavailable');
    const config = await response.json();
    const endpoint = new URL(config.supabaseUrl);
    const page = new URL(location.href);
    const local = config.environment === 'local' || config.environment === 'test';
    const hosted = config.environment === 'beta' || config.environment === 'production';
    if ((!local && !hosted) || config.siteOrigin !== page.origin || endpoint.href !== endpoint.origin + '/') {
      throw Error('Invalid environment configuration');
    }
    if (local && (!loopback.has(page.hostname) || !loopback.has(endpoint.hostname) ||
        !['http:', 'https:'].includes(endpoint.protocol))) throw Error('Expected local backend');
    if (hosted && (page.protocol !== 'https:' || endpoint.protocol !== 'https:' ||
        !/^[a-z0-9]{20}\.supabase\.co$/.test(endpoint.hostname) || endpoint.port ||
        (endpoint.hostname === productionHost) !== (config.environment === 'production'))) {
      throw Error('Invalid hosted backend');
    }
    const key = config.supabasePublishableKey;
    if (typeof key !== 'string') throw Error('Missing public key');
    if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) {
      const segments = key.split('.');
      if (segments.length !== 3 || !segments[2]) throw Error('Invalid public key');
      const claims = JSON.parse(atob(segments[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (claims.role !== 'anon' || (hosted && claims.ref !== endpoint.hostname.split('.')[0])) {
        throw Error('Expected project anon key');
      }
    }
    return { environment: config.environment, endpoint: endpoint.origin, key, features: config.features && typeof config.features === 'object' ? config.features : {} };
  }
  let config;
  try {
    config = await loadBackendConfig();
  } catch {
    root.render(h('p', {role:'alert'}, 'BADUMA is unavailable because this site has no valid environment configuration.'));
    return;
  }
  document.documentElement.dataset.badumaEnvironment = config.environment;
  if (config.environment !== 'production') {
    const label = document.createElement('p');
    label.setAttribute('role', 'status');
    label.textContent = 'BADUMA ' + config.environment.toUpperCase() + ' · synthetic data';
    document.body.prepend(label);
  }
  const db=window.supabase.createClient(config.endpoint,config.key);
  const money=n=>'Rs. '+Number(n||0).toLocaleString('en-LK');
  const names={new:'New',accepted:'Confirmed',rejected:'Rejected',preparing:'Preparing',ready:'Ready',out_for_delivery:'Dispatched',delivered_pending_handover:'Delivered',closed:'Closed',cancelled:'Cancelled'};
  if(!adminPage&&window.BadumaCustomer){root.render(h(window.BadumaCustomer.App,{db}));return;}
  function App(){
    const [profile,setProfile]=useState({role:'',permissions:[]});
    const [session,setSession]=useState(null),[role,setRole]=useState(''),[view,setView]=useState('Customer');
    const [catalog,setCatalog]=useState({products:[],categories:[]}),[orders,setOrders]=useState([]),[promos,setPromos]=useState([]),[riders,setRiders]=useState([]),[locations,setLocations]=useState([]);
    const [message,setMessage]=useState(''),[connection,setConnection]=useState('Connecting…'),[busy,setBusy]=useState(false),[ready,setReady]=useState(false),[navOpen,setNavOpen]=useState(false),[kitchenQueue,setKitchenQueue]=useState([]),[kitchenError,setKitchenError]=useState('');
    const [email,setEmail]=useState(()=>new URLSearchParams(location.search).get('username')||''),[password,setPassword]=useState(''),[register,setRegister]=useState(false),[request,setRequest]=useState(crypto.randomUUID());
    const gps=useRef(null),lastGps=useRef(0),pending=useRef(false),generation=useRef(0);
    const authUser=useRef(null);
    const [messageTarget,setMessageTarget]=useState('');
    const can=key=>profile.role==='admin'||profile.permissions.includes(key);
    const canManage=can('orders.manage'),canCash=can('cash.handover');
    const [driverShift,setDriverShift]=useState(undefined),[driverOdometer,setDriverOdometer]=useState('');
    async function refreshDriverShift(userId){
      const shift=await ok(db.from('baduma_driver_shifts').select('id,opening_km')
        .eq('driver_id',userId).is('closed_at',null).maybeSingle());
      if(authUser.current===userId)setDriverShift(shift);
    }
    useEffect(()=>{
      setDriverShift(undefined);
      setDriverOdometer('');
      if(view==='Rider'&&session)refreshDriverShift(session.user.id).catch(e=>setMessage(e.message));
    },[view,session?.user.id]);
    async function changeDriverShift(){
      const km=Number(driverOdometer);
      if(driverOdometer===''||!Number.isFinite(km)||km<0)throw Error('Enter a valid odometer reading.');
      await ok(db.rpc('baduma_driver_shift',{p_open:!driverShift,p_km:km}));
      if(driverShift)stopGPS();
      setDriverOdometer('');
      await refreshDriverShift(session.user.id);
    }
    async function driverProgress(order,step){
      await ok(db.rpc('baduma_driver_progress',{p_order:order.id,p_step:step}));
      await recordsLoad(session.user,role);
    }
    async function action(fn){if(pending.current)return;pending.current=true;setBusy(true);setMessage('');try{await fn();}catch(e){setMessage(e.message||'The action failed. Please retry.');}finally{pending.current=false;setBusy(false);}}
    async function catalogLoad(){const [products,categories,promotions]=await Promise.all([
      ok(db.from('products').select('*,product_variants(*)').order('name')),
      ok(db.from('categories').select('*').order('position')),
      ok(db.from('promotions').select('*').order('code'))
    ]);window.BadumaProductImages=Object.fromEntries(products.filter(p=>p.image_path?.startsWith('https://')).map(p=>[p.id,p.image_path]));setCatalog({products,categories});setPromos(promotions);setReady(true);}
    async function recordsLoad(user,staff){
      const gen=++generation.current;
      if(!user){setOrders([]);setLocations([]);setRiders([]);return;}
      const me=await ok(db.rpc('baduma_me'));if(gen!==generation.current)return;setProfile(me);setRole(me.role||'');if(adminPage&&!me.role)setView('Access');
      const query=db.from('orders').select('*,order_items(*),cash_settlements(*)').order('created_at',{ascending:false}).limit(200);
      const data=await ok(staff?query:query.eq('customer_id',user.id));
      if(gen!==generation.current)return;
      setOrders(data);
      const [points,availableRiders]=await Promise.all([
        ok(db.from('rider_locations').select('*')),
        me.role==='admin'||me.permissions.includes('orders.manage')?ok(db.rpc('baduma_active_riders')):[]
      ]);
      if(gen!==generation.current||authUser.current!==user.id)return;
      setLocations(points);
      setRiders(availableRiders);
    }
    useEffect(()=>{
      let alive=true;
      async function update(s){if(!alive)return;setSession(s);if(authUser.current===s?.user.id)return;authUser.current=s?.user.id;generation.current++;setRole('');setProfile({role:'',permissions:[]});setView('Customer');setOrders([]);setLocations([]);setRiders([]);stopGPS();
        if(s){try{const me=await ok(db.rpc('baduma_me'));if(!alive||authUser.current!==s.user.id)return;setProfile(me);setRole(me.role||'');if(adminPage)setView(me.role?defaultView(me):'Access');await recordsLoad(s.user,me.role||'');}catch(e){setMessage(e.message);}}
      }
      db.auth.getSession().then(({data,error})=>error?setMessage(error.message):update(data.session));
      const {data:{subscription}}=db.auth.onAuthStateChange((_event,s)=>{setTimeout(()=>update(s),0);});
      catalogLoad().catch(e=>setMessage('Backend setup required: '+e.message));
      return()=>{alive=false;subscription.unsubscribe();stopGPS();};
    },[]);
    useEffect(()=>{
      let closed=false,timer;
      const refresh=()=>{clearTimeout(timer);timer=setTimeout(async()=>{if(closed)return;try{await catalogLoad();await recordsLoad(session?.user,role);}catch(e){setMessage(e.message);}},150);};
      const channel=db.channel('baduma-live-'+(session?.user.id||'catalog'));
      for(const table of ['products','product_variants','categories','orders','order_items','cash_settlements','promotions','rider_locations','employees','expenses','restaurant_settings','dining_tables'])channel.on('postgres_changes',{event:'*',schema:'public',table},refresh);
      channel.subscribe(status=>{
        if(closed)return;
        setConnection(status==='SUBSCRIBED'?'Live':status==='CHANNEL_ERROR'?'Reconnecting…':status==='TIMED_OUT'?'Connection timed out':'Connecting…');
        if(status==='SUBSCRIBED')refresh();
      });
      const onFocus=()=>refresh();window.addEventListener('focus',onFocus);window.addEventListener('online',onFocus);
      const fallback=setInterval(refresh,30000);
      return()=>{closed=true;clearInterval(fallback);clearTimeout(timer);db.removeChannel(channel);window.removeEventListener('focus',onFocus);window.removeEventListener('online',onFocus);};
    },[session?.user.id,role]);
    function stopGPS(){if(gps.current!==null){navigator.geolocation?.clearWatch(gps.current);gps.current=null;}}
    function startGPS(){if(gps.current!==null)return;if(!driverShift){setMessage('Start your driver shift first.');return;}
      if(!navigator.geolocation){setMessage('GPS is unavailable on this device.');return;}
      gps.current=navigator.geolocation.watchPosition(async({coords})=>{
        if(Date.now()-lastGps.current<5000)return;lastGps.current=Date.now();
        try{await ok(db.from('rider_locations').upsert({user_id:session.user.id,lat:coords.latitude,lng:coords.longitude,updated_at:new Date().toISOString()}));setMessage('Rider location shared.');}
        catch(e){setMessage(e.message);stopGPS();}
      },e=>{setMessage(e.message);stopGPS();},{enableHighAccuracy:true,timeout:15000});
    }
    async function place(details,items,cash=null,code=null){
      if(!session)throw Error('Sign in above before placing an order.');
      if(pending.current)throw Error('An order is already being submitted.');
      pending.current=true;setBusy(true);
      try{const id=await ok(db.rpc('baduma_place_order',{p_details:details,p_items:normalizeCart(items,catalog.products),p_request:request,p_cash:cash,p_code:code}));
        setRequest(crypto.randomUUID());setMessage('Order '+id.slice(0,8)+' saved.');await recordsLoad(session.user,role);return id;
      }finally{pending.current=false;setBusy(false);}
    }
    async function dispatch(order,next,rider=null){await ok(db.rpc('baduma_dispatch_order',{p_id:order.id,p_next:next,p_rider:rider}));await recordsLoad(session.user,role);}
    async function loadKitchen(){try{setKitchenQueue(await ok(db.rpc('baduma_kitchen_queue')));setKitchenError('')}catch(e){setKitchenError(e.message||'Kitchen queue unavailable.')}}
    async function kitchenTransition(order,next){await ok(db.rpc('baduma_kitchen_transition',{p_order:order.id,p_next:next}));await loadKitchen();}
    function btn(label,fn,extra={}){return h('button',{className:'bm-button',disabled:busy,onClick:()=>action(fn),...extra},label);}
    function input(name,props={}){return h('label',null,name,h('input',{name,...props}));}
    const views=adminPage?(session&&role?['Dashboard',...(role==='admin'?['Customers','Invoices','Salaries','Reports']:[]),...(can('kitchen.use')||canManage?['Kitchen']:[]),...(can('orders.view')||canManage?['Orders']:[]),...(can('pos.use')?['POS']:[]),...(can('products.manage')?['Products']:[]),...(can('promotions.manage')?['Promotions']:[]),...(can('expenses.view')||can('expenses.manage')?['Expenses']:[]),...(can('users.manage')?['Employees']:[]),...(can('orders.manage')?['Messages']:[]),...(role==='rider'&&can('delivery.use')?['Rider']:[]),...(canCash?['Cashier']:[])]:[]):['Customer'];
    useEffect(()=>{if(adminPage&&session&&role&&!views.includes(view))setView('Dashboard');},[profile,view]);
    useEffect(()=>{if(view==='Kitchen'&&session)loadKitchen();},[view,session?.user.id]);
    const shown=orders.filter(o=>view==='Customer'?o.customer_id===session?.user.id:view==='Rider'?o.rider_id===session?.user.id:view==='Cashier'?['delivered_pending_handover','closed'].includes(o.status):true);
    return h('div',{className:'bm'},
      h('header',{className:'bm-top'},h('strong',null,adminPage?'BADUMA Admin Panel':'BADUMA Customer'),h('span',{role:'status'},connection),adminPage&&h('button',{type:'button',className:'bm-nav-toggle','aria-expanded':navOpen,'aria-controls':'bm-main-navigation',onClick:()=>setNavOpen(v=>!v)},navOpen?'Close navigation':'Menu'),h('nav',{id:'bm-main-navigation',className:navOpen?'bm-nav-open':'', 'aria-label':adminPage?'Admin navigation':'Main navigation'},...views.map(v=>h('button',{key:v,'aria-pressed':view===v,onClick:()=>{if(view==='Rider')stopGPS();setView(v);setNavOpen(false);}},v==='Rider'?'Driver':v)))),
      h('section',{className:'bm-card',style:{padding:16,margin:'16px 0'}},session?h('div',null,h('span',null,(profile.username||session.user.email)+' · '+(roleNames[role]||'Customer')),btn('Sign out',async()=>{stopGPS();await ok(db.auth.signOut());})):
        h('form',{className:'bm-checkout',onSubmit:e=>{e.preventDefault();action(async()=>{
          if(register){await ok(db.auth.signUp({email:loginEmail(email),password,options:{emailRedirectTo:location.origin}}));setMessage('Check your email to confirm your account, then sign in.');}
          else await ok(db.auth.signInWithPassword({email:loginEmail(email),password}));
        });}},h('strong',null,register?'Create customer account':(adminPage?'Staff login — Master Admin / Manager / Driver / Cashier':'Customer sign in')),
          h('label',null,'Email / Username',h('input',{type:register?'email':'text',required:true,value:email,onChange:e=>setEmail(e.target.value),autoComplete:'username'})),
          h('label',null,'Password',h('input',{type:'password',required:true,minLength:8,value:password,onChange:e=>setPassword(e.target.value),autoComplete:register?'new-password':'current-password'})),
          h('button',{className:'bm-button',disabled:busy},register?'Create account':'Sign in'),
          !adminPage&&h('button',{type:'button',className:'bm-outline',onClick:()=>setRegister(!register)},register?'Already have an account? Sign in':'New customer? Create account'))),
      session&&role&&window.BadumaAlerts&&h(window.BadumaAlerts.Panel,{db,userId:session.user.id,onOpen:async n=>{if(n.kind==='message'&&can('orders.manage')){if(n.message_id){try{const m=await ok(db.from('customer_messages').select('customer_id').eq('id',n.message_id).single());setMessageTarget(m.customer_id)}catch{}}setView('Messages')}else setView(role==='rider'?'Rider':'Orders')}}),
      message&&h('p',{role:'status',className:'bm-demo-note'},message),
      view==='Customer'&&h('section',null,...promos.filter(p=>p.active).map(p=>h('article',{key:p.code,className:'bm-card'},p.image&&h('img',{src:p.image,alt:p.title}),h('strong',null,p.title),h('p',null,(p.kind==='percent'?p.value+'% off':money(p.value)+' off')+' · POS code '+p.code)))),
      view==='Customer'&&!adminPage&&(ready?h(Menu,{products:catalog.products.filter(p=>p.available),categories:catalog.categories,preview:false,onPlace:place}):h('p',null,'Loading live menu…')),
      view==='Promotions'&&can('promotions.manage')&&h(window.BadumaOps.Promotions,{db,profile,promos,onSaved:catalogLoad,onError:setMessage}),
      adminPage&&session&&view==='Access'&&h('section',{className:'ba-card'},h('h2',null,'No staff access'),h('p',null,'This account has no active staff role. Ask Master Admin to create or activate your account.')),
      view==='Dashboard'&&h(Dashboard,{profile,orders,onNavigate:setView}),
      view==='Kitchen'&&(can('kitchen.use')||canManage)&&h('section',{className:'ba-section','aria-label':'Kitchen queue'},h('h1',null,'Kitchen queue'),h('p',null,'Limited order preparation queue · no customer contacts or financial details.'),kitchenError&&h('p',{role:'alert'},kitchenError),h('button',{type:'button',className:'bm-outline',onClick:loadKitchen},'Refresh queue'),!kitchenQueue.length&&!kitchenError&&h('p',null,'No active kitchen tickets.'),...kitchenQueue.map(ticket=>h('article',{className:'ba-card',key:ticket.id},h('h2',null,'Ticket '+ticket.id.slice(0,8)+' · '+ticket.status),h('p',null,ticket.channel==='dine_in'?'Table '+(ticket.table||'unassigned'):ticket.channel),h('ul',null,...ticket.items.map((item,index)=>h('li',{key:index},item.item_name+' · '+item.variant_label+' × '+item.quantity))),ticket.status==='accepted'&&h('button',{type:'button',className:'bm-button',disabled:busy,onClick:()=>action(()=>kitchenTransition(ticket,'preparing'))},'Start preparing'),ticket.status==='preparing'&&h('button',{type:'button',className:'bm-button',disabled:busy,onClick:()=>action(()=>kitchenTransition(ticket,'ready'))},'Mark ready')))),

      role==='admin'&&view==='Invoices'&&h(window.BadumaOps.Invoices,{db,profile,onError:setMessage}),
      role==='admin'&&view==='Salaries'&&h(window.BadumaOps.Payroll,{db,profile,onError:setMessage}),
      role==='admin'&&view==='Reports'&&h(window.BadumaOps.Reports,{db,profile,onError:setMessage}),
      view==='Customers'&&role==='admin'&&h(window.BadumaCustomerDirectory,{db,profile}),
      view==='Messages'&&can('orders.manage')&&h(window.BadumaCustomer.StaffMessages,{db,onError:setMessage,selectedCustomer:messageTarget}),
      ['Users','Employees'].includes(view)&&can('users.manage')&&h(window.BadumaOps.Employees,{db,profile,onError:setMessage}),
      view==='Products'&&can('products.manage')&&h(ProductManager,{db,catalog,onSaved:catalogLoad,onError:setMessage}),
      view==='Expenses'&&(can('expenses.view')||can('expenses.manage'))&&h(ExpenseManager,{db,profile,onError:setMessage}),
      view==='POS'&&h(Sale,{db,products:catalog.products,categories:catalog.categories,promos,operatorId:session?.user.id,onError:e=>setMessage(e.message),busy}),
      view==='Rider'&&h('section',null,btn('Share rider GPS',async()=>startGPS()),btn('Stop GPS',async()=>{stopGPS();setMessage('Location sharing stopped.');})),
      session&&h('details',null,h('summary',null,'Change password'),h('form',{className:'bm-checkout',onSubmit:e=>{e.preventDefault();const form=e.currentTarget;const next=String(new FormData(form).get('newPassword'));action(async()=>{await ok(db.auth.updateUser({password:next}));form.reset();setMessage('Password updated.');});}},h('label',null,'New password',h('input',{name:'newPassword',type:'password',minLength:12,required:true,autoComplete:'new-password'})),h('button',{className:'bm-button',disabled:busy},'Update password'))),
      view==='Rider'&&h('section',{className:'bm-card'},h('h2',null,'Driver shift'),
        h('p',null,driverShift?'Shift open. Opening distance '+driverShift.opening_km+' km.':'Open a shift before pickup or collection.'),
        h('label',null,driverShift?'Closing odometer (km)':'Opening odometer (km)',
          h('input',{type:'number',min:0,step:0.01,value:driverOdometer,onChange:e=>setDriverOdometer(e.target.value)})),
        btn(driverShift?'End driver shift':'Start driver shift',changeDriverShift,
          {disabled:busy||driverShift===undefined||driverOdometer===''})),
      ['Customer','Orders','Rider','Cashier'].includes(view)&&h('section',{'aria-label':'Live orders',className:'bm-demo-records'},h('h2',null,view==='Customer'?'Your orders':'Orders'),!shown.length&&h('p',null,session?'No orders yet.':'Sign in to see your orders.'),
        ...shown.map(o=>{
          const relation=o.cash_settlements;
          const settlement=Array.isArray(relation)?(relation.length===1?relation[0]:null):relation;
          const settlementInfo=settlementDisplay(relation);
          return h('article',{key:o.id,className:'bm-card',style:{padding:16,marginBottom:16}},
          h('h3',null,'Order '+o.id.slice(0,8)+' · '+names[o.status]),h('p',null,new Date(o.created_at).toLocaleString('en-LK',{timeZone:'Asia/Colombo'})),
          h('p',null,o.channel==='dine_in'?'Table '+o.details.table:o.channel==='pos'?'POS sale':o.details.address),
          h('p',null,[o.contact_name,o.contact_phone].filter(Boolean).join(' · ')),
          h('ul',null,...o.order_items.map(i=>h('li',{key:i.id},i.item_name+' · '+i.variant_label+' × '+i.quantity+' · '+money(i.unit_price_lkr*i.quantity)))),
          h('strong',null,'Total '+money(total(o))),
          o.channel==='delivery'&&['delivered_pending_handover','closed'].includes(o.status)&&
            h('p',{className:'bm-settlement-info','aria-live':'polite'},settlementInfo.label),
          view==='Rider'&&['accepted','preparing'].includes(o.status)&&h('p',null,'Your assigned order is being prepared. Wait for the Ready / Pick up alert.'),view==='Rider'&&o.status==='ready'&&h('p',null,'Ready for pickup. Confirm collection with the manager before dispatch.'),o.status==='delivered_pending_handover'&&h('p',null,'Cash collected · Restaurant cash receipt NOT YET marked.'),h('p',null,'Delivery '+money(o.final_delivery_lkr??o.quoted_delivery_lkr)+' · Discount '+money(o.discount_lkr)),
          canManage&&view==='Orders'&&h('div',null,
            btn('Message customer',async()=>{setMessageTarget(o.customer_id);setView('Messages')}),
            o.channel==='delivery'&&['new','accepted','preparing','ready'].includes(o.status)&&h('form',{className:'ba-card',onSubmit:e=>{e.preventDefault();const km=Number(new FormData(e.currentTarget).get('km'));action(async()=>{await ok(db.rpc('baduma_confirm_delivery_distance',{p_order:o.id,p_km:km}));await recordsLoad(session.user,role);})}},h('p',null,'Confirm road distance before marking Ready. First 1 km free; then Rs. 60/km.'),h('label',null,'Delivery distance (km)',h('input',{name:'km',type:'number',min:0,max:100,step:0.01,required:true,defaultValue:o.details.confirmed_distance_km??o.details.distance})),h('button',{className:'bm-button',disabled:busy},o.details.distance_confirmed?'Update confirmed distance':'Confirm distance & bill')),

            ...(o.status==='new'?[o.channel==='delivery'?h('form',{onSubmit:e=>{e.preventDefault();const rider=new FormData(e.currentTarget).get('rider');action(async()=>{await ok(db.rpc('baduma_begin_order',{p_order:o.id,p_rider:rider}));await recordsLoad(session.user,role);})}},h('select',{name:'rider',required:true},h('option',{value:''},'Choose driver for this order'),...riders.map(r=>h('option',{key:r.user_id,value:r.user_id},r.name))),h('button',{className:'bm-button',disabled:busy||!riders.length},'Accept & start preparing')):btn('Accept & start preparing',async()=>{await ok(db.rpc('baduma_begin_order',{p_order:o.id,p_rider:null}));await recordsLoad(session.user,role);}),h('form',{onSubmit:e=>{
                e.preventDefault();
                const reason=String(new FormData(e.currentTarget).get('reason')||'').trim();
                action(async()=>{
                  if(!reason)throw Error('Enter a rejection reason.');
                  await ok(db.rpc('baduma_reject_order',{p_order:o.id,p_reason:reason}));
                  await recordsLoad(session.user,role);
                });
              }},h('label',null,'Rejection reason',h('textarea',{name:'reason',required:true,maxLength:500})),
              h('button',{className:'bm-button',disabled:busy},'Reject order'))]:[]),
            o.status==='accepted'&&btn('Start preparing',()=>dispatch(o,'preparing')),
            o.status==='preparing'&&btn('Mark ready',()=>dispatch(o,'ready'),{disabled:busy||(o.channel==='delivery'&&!o.details.distance_confirmed)}),
            o.status==='ready'&&(o.channel==='dine_in'?btn('Complete table order',()=>dispatch(o,'closed')):h('form',{onSubmit:e=>{e.preventDefault();const rider=new FormData(e.currentTarget).get('rider');action(()=>dispatch(o,'out_for_delivery',rider));}},h('select',{name:'rider',required:true,defaultValue:o.rider_id||''},h('option',{value:''},'Choose rider'),...riders.map(r=>h('option',{value:r.user_id,key:r.user_id},r.name))),h('button',{className:'bm-button',disabled:busy||!riders.length},'Dispatch')))),
          view==='Rider'&&o.status==='ready'&&btn('Confirm driver pickup',()=>driverProgress(o,'pickup'),{disabled:busy||!driverShift}),
          view==='Rider'&&o.status==='out_for_delivery'&&!o.details.arrived_at&&btn('Mark arrival',()=>driverProgress(o,'arrival'),{disabled:busy||!driverShift}),
          view==='Rider'&&driverShift&&o.status==='out_for_delivery'&&o.details.arrived_at&&h(Signature,{
            order:{subtotal:total(o),deliveryFee:0},
            onDeliver:(signature,cash)=>action(async()=>{
              await ok(db.rpc('baduma_driver_complete',{p_order:o.id,p_amount:cash,p_signature:signature,p_method:'cash',p_reference:null}));
              await recordsLoad(session.user,role);
            })}),
          view==='Rider'&&o.details.location&&h('a',{className:'bm-outline',href:'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(o.details.location),target:'_blank',rel:'noreferrer'},'Delivery directions'),
          canCash&&['Cashier','Orders'].includes(view)&&o.status==='delivered_pending_handover'&&settlement&&
            btn(settlement.delivery_payment_method==='transfer'?'Verify transfer':'Confirm cash handover '+money(settlement.collected_lkr),async()=>{
              if(settlement.delivery_payment_method==='transfer'){
                await ok(db.rpc('baduma_driver_confirm_transfer',{p_order:o.id}));
              }else if(can('pos.use')){
                await ok(db.rpc('baduma_pos_receive_delivery',{p_order:o.id,p_cash:settlement.collected_lkr}));
              }else{
                await ok(db.rpc('baduma_handover',{p_id:o.id,p_cash:settlement.collected_lkr}));
              }
              await recordsLoad(session.user,role);
            }),
          ...locations.filter(l=>l.user_id===o.rider_id&&o.status==='out_for_delivery').map(l=>h('p',{key:l.user_id},h('a',{href:'https://www.google.com/maps?q='+l.lat+','+l.lng,target:'_blank',rel:'noreferrer'},'Rider location'), ' · Updated '+new Date(l.updated_at).toLocaleTimeString())),
          o.channel==='pos'&&h('p',null,'Cash '+money(o.details.cash)+' · Change '+money(o.details.cash-total(o)))
          );
        })));
  }
  const POS_DENOMINATIONS=[['coin_1',1],['coin_2',2],['coin_5',5],['coin_10',10],['coin_20',20],['note_20',20],['note_50',50],['note_100',100],['note_200',200],['note_500',500],['note_1000',1000],['note_2000',2000],['note_5000',5000]];
  function Sale({db,products=[],categories=[],promos=[],operatorId,onError,busy}){
    const submitLock=useRef(false),pendingCheckout=useRef(null),pendingOpening=useRef(null);
    const [shift,setShift]=useState(undefined),[shiftError,setShiftError]=useState(''),[openingCounts,setOpeningCounts]=useState(()=>Object.fromEntries(POS_DENOMINATIONS.map(([k])=>[k,0]))),[zeroConfirmed,setZeroConfirmed]=useState(false),[retrying,setRetrying]=useState(false),[paymentMethod,setPaymentMethod]=useState('cash'),[reference,setReference]=useState('');
    const countedOpeningEnabled=config.environment==='beta'&&config.features?.countedPosOpening===true,openingKey='baduma-pos-opening-v1:'+String(operatorId||'unknown'),checkoutKey='baduma-pos-checkout-v1:'+String(operatorId||'unknown');
    const openingTotal=POS_DENOMINATIONS.reduce((sum,[key,amount])=>sum+amount*Number(openingCounts[key]||0),0),openingValid=openingTotal<=2147483647&&POS_DENOMINATIONS.every(([key])=>/^\d{1,6}$/.test(String(openingCounts[key]??''))&&Number.isInteger(Number(openingCounts[key]))&&Number(openingCounts[key])>=0),openingIsZero=openingTotal===0;
    const [favouriteIds,setFavouriteIds]=useState(()=>{try{const v=JSON.parse(localStorage.getItem('baduma-pos-favourites-v1')||'[]');return Array.isArray(v)?v.filter(x=>typeof x==='string').slice(0,20):[]}catch{return[]}});
    async function refreshShift(){const workspace=await ok(db.rpc('baduma_pos_workspace'));setShift(workspace.shift||null);setShiftError('');return workspace.shift||null;}
    useEffect(()=>{refreshShift().catch(e=>setShiftError(e.message||'Could not load POS shift.'));try{if(countedOpeningEnabled){const saved=JSON.parse(sessionStorage.getItem(openingKey)||'null');if(saved?.payload?.p_request){pendingOpening.current=saved.payload;setOpeningCounts(saved.payload.p_counts||{});setZeroConfirmed(!!saved.zeroConfirmed);}}const sale=JSON.parse(sessionStorage.getItem(checkoutKey)||'null');if(sale?.p_request&&sale?.p_items){pendingCheckout.current=sale;setRetrying(true);setPaymentMethod(sale.p_method||'cash');setCash(sale.p_cash==null?'':String(sale.p_cash));setReference(sale.p_reference||'');setCode(sale.p_promo||'');}}catch{}},[]);
    useEffect(()=>{const payload=pendingCheckout.current;if(!payload||!products.length)return;setCart(payload.p_items.map(item=>{const p=products.find(x=>x.id===item.product_id),v=p?.product_variants?.find(x=>x.label===item.variant);return{product_id:item.product_id,variant:item.variant,extras:[...(item.extras||[])],name:(p?.name||item.product_id)+' · '+item.variant+((item.extras||[]).length?' + '+item.extras.join(' + '):''),price:Number(v?.price_lkr||0),quantity:Number(item.quantity)};}));},[products]);
    useEffect(()=>{try{localStorage.setItem('baduma-pos-favourites-v1',JSON.stringify(favouriteIds.filter(id=>products.some(p=>p.id===id))))}catch{}},[favouriteIds,products]);
    const [receipt,setReceipt]=useState(null),[bill,setBill]=useState(null),[cart,setCart]=useState([]),[cash,setCash]=useState(''),[code,setCode]=useState(''),[note,setNote]=useState(''),[search,setSearch]=useState(''),[category,setCategory]=useState('');
    const subtotal=cart.reduce((n,i)=>n+lineTotal(i),0),promo=promos.find(p=>p.code===code&&p.active),eligible=cart.filter(i=>!promo?.eligible_product_ids?.length||promo.eligible_product_ids.includes(i.product_id)).reduce((n,i)=>n+lineTotal(i),0),discount=promo?Math.min(eligible,promo.kind==='percent'?Math.round(eligible*promo.value/100):promo.value):0,totalDue=subtotal-discount;
    const visible=products.filter(p=>(!category||p.category_id===category)&&(!search||p.name.toLocaleLowerCase().includes(search.toLocaleLowerCase())));
    const imageFor=p=>typeof p.image_path==='string'&&p.image_path.startsWith('https://')?p.image_path:window.BadumaMenuPhotos?.[p.id]||null;
    function addItem(product,variant){setCart(old=>{const index=old.findIndex(i=>i.product_id===product.id&&i.variant===variant.label&&!i.extras.length);if(index>=0)return old.map((i,j)=>j===index?{...i,quantity:Math.min(100,i.quantity+1)}:i);return[...old,{product_id:product.id,variant:variant.label,extras:[],name:product.name+' · '+variant.label,price:Number(variant.price_lkr),quantity:1}];});}
    function updateLine(index,patch){setCart(old=>old.map((item,j)=>{if(j!==index)return item;const product=products.find(p=>p.id===item.product_id),next={...item,...patch};next.extras=[...new Set(next.extras||[])].filter(name=>(product?.addon_options||[]).some(a=>a.name===name));next.name=(product?.name||item.name.split(' · ')[0])+' · '+next.variant+(next.extras.length?' + '+next.extras.join(' + '):'');return next;}));}
    function lineTotal(item){const addons=item.extras.reduce((sum,name)=>sum+Number(products.find(p=>p.id===item.product_id)?.addon_options?.find(a=>a.name===name)?.price_lkr||0),0);return(Number(item.price)+addons)*item.quantity;}
    function addCash(amount){setCash(String((Number(cash)||0)+amount));}
    function keypad(key){if(key==='⌫')setCash(v=>v.slice(0,-1));else if(key==='C')setCash('');else setCash(v=>(v||'')+key);}
    async function legacyStartShift(){const amount=Number(cash);if(cash===''||!Number.isInteger(amount)||amount<0)throw Error('Enter a whole-rupee opening float.');await ok(db.rpc('baduma_pos_start_shift',{p_cash:amount}));await refreshShift();setCash('');}
    async function startCountedShift(){if(!openingValid)throw Error('Enter valid whole-number counts for all 13 denominations.');if(openingIsZero&&!zeroConfirmed)throw Error('Confirm that the counted opening float is zero.');if(!pendingOpening.current){pendingOpening.current={p_counts:Object.fromEntries(POS_DENOMINATIONS.map(([key])=>[key,Number(openingCounts[key])])),p_request:crypto.randomUUID()};try{sessionStorage.setItem(openingKey,JSON.stringify({payload:pendingOpening.current,zeroConfirmed}))}catch{}}await ok(db.rpc('baduma_pos_start_counted_shift',pendingOpening.current));const current=await refreshShift();if(!current)throw Error('Opening request succeeded but the shift could not be confirmed. Retry will reuse the same request.');pendingOpening.current=null;try{sessionStorage.removeItem(openingKey)}catch{}}
    async function loadReceipt(id){setReceipt(await ok(db.rpc('baduma_pos_receipt',{p_bill:id})));}
    async function checkout(){if(!pendingCheckout.current){if(!cart.length)throw Error('Add at least one item.');if(paymentMethod==='cash'&&(cash===''||!Number.isInteger(Number(cash))||Number(cash)<totalDue))throw Error('Cash received must cover the total.');if(paymentMethod==='transfer'&&!reference.trim())throw Error('Enter the bank transfer reference.');pendingCheckout.current={p_table:null,p_revision:null,p_items:cart.map(item=>({product_id:item.product_id,variant:item.variant,quantity:item.quantity,extras:[...(item.extras||[])]})),p_promo:code||null,p_request:crypto.randomUUID(),p_method:paymentMethod,p_cash:paymentMethod==='cash'?Number(cash):null,p_due:totalDue,p_reference:paymentMethod==='transfer'?reference.trim():null};try{sessionStorage.setItem(checkoutKey,JSON.stringify(pendingCheckout.current))}catch{}}const payload=pendingCheckout.current;let result;try{result=await db.rpc('baduma_pos_close',payload)}catch(error){setRetrying(true);throw error}if(result.error){const rejected=[400,401,403,404,409,422].includes(result.status);if(rejected&&!retrying){pendingCheckout.current=null;try{sessionStorage.removeItem(checkoutKey)}catch{}}setRetrying(!rejected||retrying);throw result.error;}pendingCheckout.current=null;try{sessionStorage.removeItem(checkoutKey)}catch{}setRetrying(false);setNote('Sale saved.');setCart([]);setCash('');setReference('');setBill(result.data);setReceipt(null);await loadReceipt(result.data);}
    const openingAction=fn=>async()=>{if(submitLock.current)return;submitLock.current=true;setNote('');try{await fn()}catch(e){onError(e)}finally{submitLock.current=false}};
    if(shift===undefined)return h('section',{className:'pos-sale'},h('h2',null,'POS shift'),h('p',{role:'status'},shiftError||'Loading current shift…'),h('button',{type:'button',disabled:busy,onClick:()=>refreshShift().catch(onError)},'Refresh shift'));
    if(!shift){return countedOpeningEnabled?h('section',{className:'pos-sale pos-opening'},h('h2',null,'Count opening float'),h('p',null,'Enter the number of each denomination. The server calculates the authoritative total.'),h('div',{className:'pos-float-grid'},...POS_DENOMINATIONS.map(([key,value])=>h('label',{key,className:'pos-float-field'},'Rs. '+value,h('input',{type:'number',inputMode:'numeric',min:0,max:999999,step:1,value:openingCounts[key],disabled:!!pendingOpening.current||busy,onChange:e=>{setOpeningCounts({...openingCounts,[key]:e.target.value});setZeroConfirmed(false)}}),h('small',null,'Count')))),h('p',{className:'pos-float-total'},'Calculated display total · '+money(openingTotal)),openingIsZero&&h('label',{className:'pos-zero-confirm'},h('input',{type:'checkbox',checked:zeroConfirmed,disabled:!!pendingOpening.current,onChange:e=>setZeroConfirmed(e.target.checked)}),'I confirm zero opening cash.'),pendingOpening.current&&h('p',{role:'status'},'Pending opening: retry uses the same counts and request ID.'),h('button',{type:'button',className:'bm-button',disabled:busy||!openingValid||(openingIsZero&&!zeroConfirmed),onClick:openingAction(startCountedShift)},pendingOpening.current?'Retry same opening':'Start counted shift')):h('section',{className:'pos-sale pos-opening'},h('h2',null,'Start POS shift'),h('label',null,'Opening float (LKR)',h('input',{type:'number',min:0,step:1,value:cash,onChange:e=>setCash(e.target.value)})),h('button',{type:'button',className:'bm-button',disabled:busy||cash==='',onClick:openingAction(legacyStartShift)},'Start shift'));}
    return h('section',{className:'pos-sale','aria-label':'Point of sale'},
      h('header',{className:'pos-heading'},h('div',null,h('p',{className:'pos-eyebrow'},'BADUMA · COUNTER'),h('h2',null,'Point of sale'),h('p',{className:'pos-subtitle'},'Tap a dish to add it to the current order.')),
        h('label',{className:'pos-search'},h('span',null,'Find a dish'),h('input',{type:'search',value:search,placeholder:'Search menu',onChange:e=>setSearch(e.target.value),'aria-label':'Search POS products'}))),
      h('div',{className:'pos-workspace'},
        h('section',{className:'pos-catalog','aria-label':'Product selection'},h('nav',{className:'pos-categories','aria-label':'Menu categories'},h('button',{type:'button',className:category===''?'selected':'','aria-pressed':category==='',onClick:()=>setCategory('')},'All dishes'),...categories.filter(c=>products.some(p=>p.category_id===c.id)).map(c=>h('button',{type:'button',key:c.id,className:category===c.id?'selected':'','aria-pressed':category===c.id,onClick:()=>setCategory(c.id)},c.name))),
          favouriteIds.some(id=>products.some(p=>p.id===id&&p.available!==false))&&h('nav',{className:'pos-favourites','aria-label':'Favourite products'},h('strong',null,'Quick picks'),...favouriteIds.map(id=>products.find(p=>p.id===id&&p.available!==false)).filter(Boolean).map(p=>h('button',{type:'button',key:p.id,onClick:()=>{const v=p.product_variants?.[0];if(v)addItem(p,v)}},p.name))),
          !visible.length&&h('div',{className:'pos-empty'},h('strong',null,search?'No dishes match your search.':'No products in this category.'),h('p',null,'Try another category or search term.')),
          h('div',{className:'pos-product-grid'},...visible.map(p=>h('article',{className:'pos-product-card',key:p.id},imageFor(p)?h('img',{src:imageFor(p),alt:p.name,loading:'lazy',decoding:'async',onError:e=>{e.currentTarget.hidden=true;e.currentTarget.nextElementSibling.hidden=false;}}):null,h('div',{className:'pos-product-placeholder',role:'img','aria-label':p.name+' image unavailable'},'BADUMA'),h('div',{className:'pos-product-copy'},h('span',{className:'pos-product-category'},categories.find(c=>c.id===p.category_id)?.name||'Menu'),h('h3',null,p.name),h('button',{type:'button',className:'pos-favourite-toggle','aria-pressed':favouriteIds.includes(p.id),'aria-label':(favouriteIds.includes(p.id)?'Remove ':'Add ')+p.name+' '+(favouriteIds.includes(p.id)?'from':'to')+' POS favourites',onClick:()=>setFavouriteIds(ids=>ids.includes(p.id)?ids.filter(id=>id!==p.id):[p.id,...ids].slice(0,20))},favouriteIds.includes(p.id)?'★':'☆'),p.available===false&&h('span',{className:'pos-unavailable'},'Unavailable'),h('div',{className:'pos-variant-actions'},...(p.product_variants||[]).map(v=>h('button',{type:'button',key:v.label,onClick:()=>addItem(p,v),disabled:p.available===false,'aria-label':'Add '+p.name+' '+v.label+' for '+money(v.price_lkr)},h('span',null,'＋ '+v.label),h('strong',null,money(v.price_lkr))))))))))),
        h('aside',{className:'pos-order','aria-label':'Current order'},h('div',{className:'pos-order-head'},h('div',null,h('p',{className:'pos-eyebrow'},'CURRENT TICKET'),h('h2',null,'Order review')),h('span',{className:'pos-count'},cart.reduce((n,i)=>n+i.quantity,0)+' items')),
          !cart.length?h('div',{className:'pos-empty pos-empty-order'},h('span',{className:'pos-empty-icon','aria-hidden':true},'＋'),h('strong',null,'Your ticket is ready'),h('p',null,'Choose dishes from the menu to build this order.')):h('div',{className:'pos-lines'},...cart.map((item,index)=>h('article',{className:'pos-line',key:item.product_id+'-'+item.variant+'-'+index},h('div',{className:'pos-line-top'},h('div',null,h('strong',null,item.name),h('small',null,money(item.price)+' each')),h('strong',{className:'pos-line-total'},money(lineTotal(item)))),item.extras.length>0&&h('p',{className:'pos-extras-summary'},'Extras: '+item.extras.join(', ')),(products.find(p=>p.id===item.product_id)?.addon_options||[]).length>0&&h('p',{className:'pos-addon-unavailable',role:'status'},item.extras.length?'This pending retry preserves its original extras; the server must validate and price them before accepting the sale.':'Product extras are temporarily unavailable until server-side catalogue validation and pricing are installed.'),h('div',{className:'pos-line-actions'},h('div',{className:'pos-quantity','aria-label':'Quantity controls'},h('button',{type:'button','aria-label':'Decrease '+item.name,disabled:item.quantity<=1,onClick:()=>updateLine(index,{quantity:Math.max(1,item.quantity-1)})},'−'),h('output',null,item.quantity),h('button',{type:'button','aria-label':'Increase '+item.name,disabled:item.quantity>=100,onClick:()=>updateLine(index,{quantity:Math.min(100,item.quantity+1)})},'+')),h('button',{type:'button',className:'pos-remove',onClick:()=>setCart(old=>old.filter((_,j)=>j!==index))},'Remove'))))),
          h('label',{className:'pos-promo'},'Promotion code',h('select',{value:code,onChange:e=>setCode(e.target.value)},h('option',{value:''},'No discount'),...promos.filter(p=>p.active).map(p=>h('option',{key:p.code,value:p.code},p.code+' · '+p.title)))),
          h('div',{className:'pos-total-card'},h('div',null,'Subtotal',h('strong',null,money(subtotal))),discount>0&&h('div',null,'Discount',h('strong',null,'−'+money(discount))),h('div',{className:'pos-grand-total'},'Total due',h('strong',null,money(totalDue)))),
          h('div',{className:'pos-payment'},h('h3',null,'Payment'),h('label',null,'Payment method',h('select',{value:paymentMethod,disabled:retrying||busy,onChange:e=>setPaymentMethod(e.target.value)},h('option',{value:'cash'},'Cash'),h('option',{value:'transfer'},'Bank transfer'))),paymentMethod==='cash'?h('div',null,h('label',null,'Cash received',h('input',{type:'number',inputMode:'numeric',min:0,step:1,value:cash,disabled:retrying||busy,onChange:e=>setCash(e.target.value)})),h('div',{className:'pos-denominations','aria-label':'Add cash denomination'},...[100,500,1000,2000,5000].map(amount=>h('button',{type:'button',className:'bm-outline',key:amount,disabled:retrying||busy,onClick:()=>addCash(amount)},'+ '+money(amount))),h('button',{type:'button',className:'bm-outline',disabled:retrying||busy,onClick:()=>setCash(String(totalDue))},'Exact total')),h('div',{className:'pos-keypad','aria-label':'Cash keypad'},...['1','2','3','4','5','6','7','8','9','C','0','⌫'].map(key=>h('button',{type:'button',className:'bm-outline',key,disabled:retrying||busy,onClick:()=>keypad(key),'aria-label':key==='⌫'?'Backspace':key==='C'?'Clear cash':key},key))),h('p',{className:'pos-change','aria-live':'polite'},'Change due '+money(Math.max(0,Number(cash)-totalDue)))):h('div',null,h('label',null,'Transfer reference',h('input',{maxLength:120,required:true,value:reference,disabled:retrying||busy,onChange:e=>setReference(e.target.value)})),h('p',null,'Enter the confirmed payment reference.'))),
          h('button',{className:'bm-button pos-record',disabled:busy||submitLock.current||(!retrying&&(!cart.length||(paymentMethod==='cash'&&(cash===''||!Number.isInteger(Number(cash))||Number(cash)<totalDue))||(paymentMethod==='transfer'&&!reference.trim()))),onClick:async()=>{if(submitLock.current)return;submitLock.current=true;try{await checkout();}catch(e){onError(e);}finally{submitLock.current=false;}}},retrying?'Retry same sale · '+money(pendingCheckout.current?.p_due??totalDue):'Record sale · '+money(totalDue)),h('p',{role:'status',className:'pos-status'},retrying?'Checkout response uncertain. Retry uses the same request, items, extras and payment details.':note),bill&&!receipt&&h('button',{type:'button',className:'bm-outline',disabled:busy,onClick:()=>loadReceipt(bill).catch(onError)},'Reload saved receipt'),
          receipt&&h('section',{className:'ba-receipt pos-receipt'},h('p',{className:'pos-eyebrow'},'BADUMA · CUSTOMER RECEIPT'),h('h2',null,'Sale complete'),h('p',null,'Bill '+receipt.id.slice(0,8)),h('p',null,new Date(receipt.created_at).toLocaleString('en-LK',{timeZone:'Asia/Colombo'})),...receipt.order_items.map(i=>h('p',{key:i.id},i.item_name+' · '+i.variant_label+' × '+i.quantity+' — '+money(i.unit_price_lkr*i.quantity))),h('p',null,'Discount '+money(receipt.discount_lkr)),h('strong',null,'Total '+money(total(receipt))),receipt.details.payment_method==='cash'&&h('p',null,'Cash '+money(receipt.details.cash)+' · Change '+money(receipt.details.cash-total(receipt))),h('button',{className:'bm-button ba-no-print',onClick:()=>window.print()},'Print receipt'))));
  }
  window.BadumaLive={normalizeCart,total,settlementDisplay,Sale};
  root.render(h(App));
})();
