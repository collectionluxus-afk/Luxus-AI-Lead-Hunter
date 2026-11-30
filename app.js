const KEY = "luxusLeadHunter.v1";
const $ = (id) => document.getElementById(id);
let leads = loadLeads();
let toastTimer;

function loadLeads(){try{return JSON.parse(localStorage.getItem(KEY)||"[]")}catch{return []}}
function persist(){localStorage.setItem(KEY,JSON.stringify(leads));render()}
function escapeHtml(value=""){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function score(lead){
  let points=0;
  if(lead.phone)points+=20;
  if(lead.email)points+=15;
  if(lead.city)points+=10;
  if(lead.product)points+=20;
  if(lead.notes)points+=10;
  if(lead.followDate)points+=15;
  if(lead.status==="Qualified")points+=10;
  return Math.min(points,100);
}
function priority(lead){const n=score(lead);return n>=65?["High","high"]:n>=35?["Medium","medium"]:["Low","low"]}
function showToast(message){$("toast").textContent=message;$("toast").classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").classList.remove("show"),2200)}
function render(){
  const query=$("searchInput").value.trim().toLowerCase();
  const status=$("statusFilter").value;
  const filtered=leads.filter(l=>(status==="all"||l.status===status)&&[l.buyer,l.company,l.city,l.product,l.notes,l.phone,l.email].join(" ").toLowerCase().includes(query));
  $("totalCount").textContent=leads.length;
  $("newCount").textContent=leads.filter(l=>l.status==="New").length;
  $("followCount").textContent=leads.filter(l=>l.status==="Follow-up").length;
  $("wonCount").textContent=leads.filter(l=>l.status==="Converted").length;
  $("resultCount").textContent=filtered.length+" result"+(filtered.length===1?"":"s");
  $("leadRows").innerHTML=filtered.map(l=>{const [label,cls]=priority(l);return `<tr>
    <td>${escapeHtml(l.buyer)}<span class="subline">${escapeHtml(l.company||l.phone||"")}</span></td>
    <td>${escapeHtml(l.city||"—")}</td><td>${escapeHtml(l.product||"—")}</td>
    <td><span class="priority ${cls}">${label} · ${score(l)}</span></td>
    <td><span class="status">${escapeHtml(l.status)}</span></td><td>${escapeHtml(l.followDate||"—")}</td>
    <td><div class="row-actions"><button class="text-btn" data-edit="${l.id}">Edit</button><button class="text-btn delete" data-delete="${l.id}">Delete</button></div></td></tr>`}).join("");
  $("emptyState").hidden=filtered.length>0;
  $("leadRows").parentElement.hidden=filtered.length===0;
}
function openForm(lead){
  $("leadForm").reset();$("leadId").value=lead?.id||"";
  $("dialogTitle").textContent=lead?"Edit lead":"Add new lead";
  $("buyerName").value=lead?.buyer||"";$("companyName").value=lead?.company||"";
  $("phone").value=lead?.phone||"";$("email").value=lead?.email||"";
  $("city").value=lead?.city||"";$("product").value=lead?.product||"";
  $("leadStatus").value=lead?.status||"New";$("followDate").value=lead?.followDate||"";
  $("notes").value=lead?.notes||"";$("leadDialog").showModal();
}
function closeForm(){$("leadDialog").close()}
function saveLead(event){
  event.preventDefault();
  const id=$("leadId").value||crypto.randomUUID();
  const lead={id,buyer:$("buyerName").value.trim(),company:$("companyName").value.trim(),phone:$("phone").value.trim(),email:$("email").value.trim(),city:$("city").value.trim(),product:$("product").value.trim(),status:$("leadStatus").value,followDate:$("followDate").value,notes:$("notes").value.trim(),updatedAt:new Date().toISOString()};
  const index=leads.findIndex(l=>l.id===id);
  if(index>=0)leads[index]=lead;else leads.unshift({...lead,createdAt:new Date().toISOString()});
  persist();closeForm();showToast(index>=0?"Lead updated":"Lead saved");
}

async function discoverBuyers(event){
  event.preventDefault();
  const button=$("discoverBtn");
  const panel=$("discoveryResults");
  const payload={product:$("discoverProduct").value.trim(),market:$("discoverMarket").value.trim(),buyerTypes:$("discoverTypes").value.trim(),limit:10};
  const apiBase=window.LUXUS_API_BASE || "";
  button.disabled=true;button.textContent="Searching...";
  panel.hidden=false;panel.innerHTML='<p class="muted">Searching public business listings...</p>';
  try{
    const response=await fetch(apiBase+"/api/discover",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
    const data=await response.json();
    if(!response.ok)throw new Error(data.error||"Discovery request failed");
    $("apiStatus").textContent=data.aiEnabled?"AI scoring enabled":"Search connected · AI off";
    panel.innerHTML=data.leads.map((item,index)=>`<article class="discovery-card">
      <div><strong>${escapeHtml(item.name)}</strong><p>${escapeHtml(item.snippet||item.reason||"")}</p><small>${escapeHtml(item.buyerType||"Potential buyer")} · ${escapeHtml(item.verification||"unverified")}</small></div>
      <div class="discovery-actions"><span class="priority ${(item.relevanceScore||0)>=65?"high":(item.relevanceScore||0)>=35?"medium":"low"}">${item.relevanceScore??"—"} / 100</span><button class="text-btn" data-save-discovery="${index}">＋ Save lead</button><a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">Open source ↗</a></div>
    </article>`).join("")||'<p class="muted">No public results found. Try a broader product or market.</p>';
    panel.dataset.results=JSON.stringify(data.leads);
    showToast(data.count+" public results found");
  }catch(error){
    panel.innerHTML='<p class="discovery-error">'+escapeHtml(error.message)+'</p>';
    $("apiStatus").textContent="Not connected";
  }finally{button.disabled=false;button.textContent="Find buyers"}
}
function saveDiscoveredLead(index){
  const items=JSON.parse($("discoveryResults").dataset.results||"[]");
  const item=items[index];if(!item)return;
  if(leads.some(l=>l.sourceUrl===item.url)){showToast("This source is already saved");return}
  leads.unshift({id:crypto.randomUUID(),buyer:item.name,company:"",phone:"",email:"",city:$("discoverMarket").value.trim(),product:$("discoverProduct").value.trim(),status:"New",followDate:"",notes:(item.snippet||"")+(item.reason?"\\nAI note: "+item.reason:"")+"\\nSource: "+item.url,sourceUrl:item.url,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()});
  persist();showToast("Potential buyer saved — verify before outreach");
}
\nfunction exportCsv(){
  if(!leads.length){showToast("No leads to export");return}
  const cols=["buyer","company","phone","email","city","product","status","followDate","notes","createdAt","updatedAt"];
  const csv=[cols.join(","),...leads.map(l=>cols.map(k=>'"'+String(l[k]??"").replace(/"/g,'""')+'"').join(","))].join("\r\n");
  const url=URL.createObjectURL(new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download="luxus-leads.csv";a.click();URL.revokeObjectURL(url);showToast("CSV exported");
}
$("discoverForm").addEventListener("submit",discoverBuyers);
$("discoveryResults").addEventListener("click",event=>{const btn=event.target.closest("[data-save-discovery]");if(btn)saveDiscoveredLead(Number(btn.dataset.saveDiscovery))});
fetch((window.LUXUS_API_BASE||"")+"/api/health").then(r=>r.ok?r.json():Promise.reject()).then(()=>{$("apiStatus").textContent="API connected"}).catch(()=>{$("apiStatus").textContent="API not connected"});
$("addLeadBtn").addEventListener("click",()=>openForm());
$("emptyAddBtn").addEventListener("click",()=>openForm());
$("closeDialog").addEventListener("click",closeForm);
$("cancelDialog").addEventListener("click",closeForm);
$("leadForm").addEventListener("submit",saveLead);
$("searchInput").addEventListener("input",render);
$("statusFilter").addEventListener("change",render);
$("exportBtn").addEventListener("click",exportCsv);
$("leadRows").addEventListener("click",event=>{
  const edit=event.target.closest("[data-edit]");const del=event.target.closest("[data-delete]");
  if(edit){const lead=leads.find(l=>l.id===edit.dataset.edit);if(lead)openForm(lead)}
  if(del){const lead=leads.find(l=>l.id===del.dataset.delete);if(lead&&confirm("Delete lead for "+lead.buyer+"?")){leads=leads.filter(l=>l.id!==lead.id);persist();showToast("Lead deleted")}}
});
if("serviceWorker" in navigator && location.protocol.startsWith("http"))window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
render();