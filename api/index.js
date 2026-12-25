// Zero-setup demo API for Vercel. Real backend (backend/) uses MongoDB;
// this seeded in-memory version lets the live demo work without env vars.
// Data is ephemeral per serverless instance.
const now = () => new Date().toISOString();
const users = [
  {_id:'u-admin',id:'u-admin',name:'Avery Admin',email:'admin@acme.demo',password:'Resolve123!',role:'Admin',organizationId:'acme',active:true,availability:'Available'},
  {_id:'u-agent',id:'u-agent',name:'Taylor Morgan',email:'agent@acme.demo',password:'Resolve123!',role:'Agent',organizationId:'acme',active:true,availability:'Available'},
  {_id:'u-customer',id:'u-customer',name:'Sam Rivera',email:'customer@acme.demo',password:'Resolve123!',role:'Customer',organizationId:'acme',active:true},
  {_id:'u-customer2',id:'u-customer2',name:'Morgan Chen',email:'morgan@acme.demo',password:'Resolve123!',role:'Customer',organizationId:'acme',active:true},
];
let org = {_id:'acme',name:'Acme Support',categories:['General','Billing','Technical'],sla:24,notifications:true};
let tickets = [
  {_id:'t1',subject:'Cannot access my account',description:'Login fails after password reset.',category:'Technical',status:'Open',priority:'High',organizationId:'acme',customerId:'u-customer',assigneeId:'u-agent',createdAt:now(),updatedAt:now()},
  {_id:'t2',subject:'Invoice question for October',description:'Need a copy of the invoice.',category:'Billing',status:'In Progress',priority:'Medium',organizationId:'acme',customerId:'u-customer2',assigneeId:'u-agent',createdAt:now(),updatedAt:now()},
  {_id:'t3',subject:'Mobile app is running slowly',description:'Dashboard takes long to load.',category:'Technical',status:'Pending',priority:'Low',organizationId:'acme',customerId:'u-customer',assigneeId:'u-agent',createdAt:now(),updatedAt:now()},
  {_id:'t4',subject:'Update billing contact',description:'Change billing email.',category:'Billing',status:'Resolved',priority:'Urgent',organizationId:'acme',customerId:'u-customer2',assigneeId:'u-admin',createdAt:now(),updatedAt:now()},
];
let messages = tickets.map((t,i)=>({_id:'m'+(i+1),ticketId:t._id,organizationId:'acme',authorId:t.customerId,body:t.description,internal:false,createdAt:now()}));
const pub = u => u && ({_id:u._id,id:u.id||u._id,name:u.name,email:u.email,role:u.role,organizationId:u.organizationId,active:u.active!==false,availability:u.availability});
const token = u => Buffer.from(JSON.stringify(pub(u))).toString('base64url') + '.demo';
const authUser = req => { try { const t=(req.headers.authorization||'').replace('Bearer ',''); return JSON.parse(Buffer.from(t.split('.')[0],'base64url').toString()); } catch { return null; } };
const populate = t => ({...t,customerId:pub(users.find(u=>u._id===t.customerId))||{name:'Customer'},assigneeId:t.assigneeId?pub(users.find(u=>u._id===t.assigneeId)):null});
async function body(req){ if(req.body && typeof req.body==='object') return req.body; let s=''; try{for await(const c of req) s+=c;}catch{} try{return JSON.parse(s||'{}')}catch{return{}} }
export default async function handler(req,res){
  const url=new URL(req.url,'http://x'); const p=url.pathname.replace(/^\/api/,'')||'/'; const b=await body(req);
  const send=(c,o)=>res.status(c).json(o);
  if(p==='/health') return send(200,{status:'ok',database:'demo-in-memory',demo:true});
  if(p==='/auth/login'){ const u=users.find(x=>x.email===String(b.email||'').toLowerCase() && x.password===b.password); return u?send(200,{user:pub(u),accessToken:token(u),refreshToken:token(u)}):send(401,{message:'Email or password is incorrect'}); }
  if(p==='/auth/register'){ if(!b.name||!b.email||!b.password) return send(400,{message:'Missing fields'}); const u={_id:'u-'+Date.now(),id:'u-'+Date.now(),name:b.name,email:String(b.email).toLowerCase(),password:b.password,role:'Admin',organizationId:'acme',active:true}; users.push(u); org={...org,name:b.organizationName||org.name}; return send(201,{user:pub(u),accessToken:token(u),refreshToken:token(u)}); }
  if(p==='/auth/refresh'){ const u=authUser({headers:{authorization:'Bearer '+(b.refreshToken||'')}}); return u?send(200,{accessToken:token(u)}):send(401,{message:'Invalid refresh token'}); }
  const me=authUser(req); if(!me) return send(401,{message:'Unauthorized'});
  if(p==='/auth/logout') return send(200,{message:'Logged out'});
  if(p==='/auth/me') return send(200,pub(users.find(u=>u._id===me.id)||me));
  if(p==='/tickets'&&req.method==='GET'){ let items=tickets.filter(t=>me.role!=='Customer'||t.customerId===me.id); const q=url.searchParams; if(q.get('status'))items=items.filter(t=>t.status===q.get('status')); if(q.get('priority'))items=items.filter(t=>t.priority===q.get('priority')); if(q.get('search'))items=items.filter(t=>(t.subject+t.description).toLowerCase().includes(q.get('search').toLowerCase())); return send(200,{items:items.map(populate),total:items.length,page:1,pages:1}); }
  if(p==='/tickets'&&req.method==='POST'){ const t={_id:'t'+Date.now(),subject:b.subject,description:b.description,category:b.category||'General',status:'Open',priority:b.priority||'Medium',organizationId:'acme',customerId:me.role==='Customer'?me.id:(b.customerId||'u-customer'),assigneeId:null,createdAt:now(),updatedAt:now()}; tickets.unshift(t); messages.push({_id:'m'+Date.now(),ticketId:t._id,organizationId:'acme',authorId:me.id,body:b.description,internal:false,createdAt:now()}); return send(201,populate(t)); }
  const tm=p.match(/^\/tickets\/([^/]+)(\/messages)?$/);
  if(tm){ const t=tickets.find(x=>x._id===tm[1]); if(!t) return send(404,{message:'Ticket not found'});
    if(tm[2]&&req.method==='POST'){ const m={_id:'m'+Date.now(),ticketId:t._id,organizationId:'acme',authorId:me.id,body:b.body,internal:!!b.internal,createdAt:now()}; messages.push(m); return send(201,{...m,authorId:pub(users.find(u=>u._id===me.id)||me)}); }
    if(req.method==='GET') return send(200,{ticket:populate(t),messages:messages.filter(m=>m.ticketId===t._id).map(m=>({...m,authorId:pub(users.find(u=>u._id===m.authorId))||{name:'User',role:'Agent'}}))});
    if(req.method==='PATCH'){ Object.assign(t,b,{updatedAt:now()}); if(b.assigneeId==='')t.assigneeId=null; return send(200,populate(t)); }
    if(req.method==='DELETE'){ tickets=tickets.filter(x=>x._id!==t._id); return send(200,{message:'Ticket deleted'}); } }
  if(p==='/customers'&&req.method==='GET') return send(200,users.filter(u=>u.role==='Customer').map(pub));
  if(p==='/customers'&&req.method==='POST'){ const u={_id:'u-'+Date.now(),id:'u-'+Date.now(),name:b.name,email:b.email,password:b.password,role:'Customer',organizationId:'acme',active:true}; users.push(u); return send(201,pub(u)); }
  if(p==='/team'&&req.method==='GET') return send(200,users.filter(u=>u.role!=='Customer').map(pub));
  if(p==='/team'&&req.method==='POST'){ const u={_id:'u-'+Date.now(),id:'u-'+Date.now(),name:b.name,email:b.email,password:b.password||'Resolve123!',role:b.role==='Admin'?'Admin':'Agent',organizationId:'acme',active:true}; users.push(u); return send(201,pub(u)); }
  const teamM=p.match(/^\/team\/([^/]+)$/); if(teamM&&req.method==='PATCH'){ const u=users.find(x=>x._id===teamM[1]); if(u)Object.assign(u,b); return send(200,pub(u)); }
  if(p==='/dashboard'){ const mine=tickets.filter(t=>me.role!=='Customer'||t.customerId===me.id); const c=s=>mine.filter(t=>t.status===s).length; return send(200,{metrics:{total:mine.length,open:c('Open'),inProgress:c('In Progress'),resolved:c('Resolved'),overdue:0},recent:mine.slice(0,6).map(populate),agents:users.filter(u=>u.role==='Agent').map(pub),activity:['Open','In Progress','Pending','Resolved','Closed'].map(s=>({_id:s,value:c(s)}))}); }
  if(p==='/analytics'){ const group=k=>Object.entries(tickets.reduce((a,t)=>{a[t[k]]=(a[t[k]]||0)+1;return a},{})).map(([_id,count])=>({_id,count})); return send(200,{byStatus:group('status'),byPriority:group('priority'),byAgent:[{name:'Taylor Morgan',count:tickets.filter(t=>t.assigneeId==='u-agent').length}],total:tickets.length,tickets}); }
  if(p==='/settings'&&req.method==='GET') return send(200,org);
  if(p==='/settings'&&req.method==='PATCH'){ org={...org,...b}; return send(200,org); }
  if(p==='/profile'&&req.method==='PATCH'){ const u=users.find(x=>x._id===me.id); if(u&&b.name)u.name=b.name; return send(200,pub(u||me)); }
  return send(404,{message:'Not found'});
}
