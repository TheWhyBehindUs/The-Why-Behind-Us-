// Public Google OAuth client ID and Worker origin are configured during guardian-managed setup.
const API_BASE = String(window.TWBU_API_BASE || "").replace(/\/$/, "");
const GOOGLE_CLIENT_ID = window.TWBU_GOOGLE_CLIENT_ID || "";
let googleIdToken = "";
const views={library:document.getElementById("library-view"),editor:document.getElementById("editor-view")};
const $=id=>document.getElementById(id);
let publications=[];
let currentStatus="draft";

function notify(message,isError=false){const n=$("notice");n.textContent=message;n.hidden=false;n.classList.toggle("error",isError);window.clearTimeout(notify.timer);notify.timer=window.setTimeout(()=>n.hidden=true,6500)}
async function api(path,options={}){
  const headers = new Headers(options.headers || {});
  if (googleIdToken) headers.set("Authorization","Bearer "+googleIdToken);
  const response=await fetch(API_BASE+path,{...options,headers,credentials:"omit"});
  let data={};try{data=await response.json()}catch{}
  if(response.status===401 && googleIdToken){googleIdToken="";$("admin-app").classList.add("hidden");$("login-screen").classList.remove("hidden");$("login-status").textContent="Your sign-in needs to be renewed. Please sign in again."}
  if(!response.ok)throw new Error(data.error||("Request failed ("+response.status+")"));
  return data
}
window.onGoogleLibraryLoad = function(){
  const status=$("login-status");
  if(!GOOGLE_CLIENT_ID || GOOGLE_CLIENT_ID.includes("REPLACE_WITH") || !API_BASE || API_BASE.includes("REPLACE_WITH")){status.textContent="Google sign-in and the secure publishing service are not configured yet. Setup is still pending.";return}
  if(!window.google?.accounts?.id){status.textContent="Google sign-in could not load. Please refresh this page.";return}
  google.accounts.id.initialize({client_id:GOOGLE_CLIENT_ID,callback:handleGoogleCredential,auto_select:false});
  google.accounts.id.renderButton($("google-signin"),{theme:"outline",size:"large",shape:"rectangular",text:"signin_with",width:260});
  status.textContent="Sign in with the one authorised Google account.";
};
window.handleGoogleCredential = async function(response){
  if(!API_BASE || API_BASE.includes("REPLACE_WITH")){$("login-status").textContent="The secure publishing service has not been configured yet. No sign-in will be accepted until it is connected.";return}
  if(!response?.credential){$("login-status").textContent="Google did not return a valid sign-in. Please try again.";return}
  googleIdToken=response.credential;
  $("login-status").textContent="Verifying your authorised account…";
  try{
    await api("/api/admin/categories");
    $("login-screen").classList.add("hidden");
    $("admin-app").classList.remove("hidden");
    await Promise.all([loadCategories(),loadPublications()]);
  }catch(error){
    googleIdToken="";
    $("login-status").textContent=error.message==="Unauthorised"?"This Google account is not authorised for the Editorial Desk.":"The secure publishing service is not connected yet. Please try again after setup.";
  }
};
if(window.google?.accounts?.id) window.onGoogleLibraryLoad();
function showView(name){Object.entries(views).forEach(([key,el])=>el.classList.toggle("hidden",key!==name));document.querySelectorAll("[data-view]").forEach(b=>b.classList.toggle("active",name==="library"));$("crumb").textContent=name==="editor"?"Publication editor":"Publications";window.scrollTo({top:0,behavior:"smooth"})}
function resetEditor(){ $("publication-form").reset();document.querySelectorAll("#theme-options input").forEach(input=>input.checked=false);$("custom-themes").value="";$("publication-id").value="";$("editor-heading").textContent="New publication";$("status-pill").textContent="DRAFT";$("unpublish-button").hidden=true;currentStatus="draft";updateWordCount() }
function openNew(){resetEditor();showView("editor")}
function updateWordCount(){const words=$("body").value.trim();const count=words?words.split(/\s+/).length:0;$("word-count").textContent=count+" "+(count===1?"word":"words")}
async function loadCategories(){try{const data=await api("/api/admin/categories");$("category").innerHTML='<option value="">Choose a category</option>'+data.categories.map(c=>'<option value="'+escapeHtml(c.id)+'">'+escapeHtml(c.name)+'</option>').join("")}catch(error){$("category").innerHTML='<option value="">API not connected</option>';notify("The dashboard preview is ready. Connect the protected Worker API to load categories.",true)}}
function escapeHtml(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function renderList(){ $("total-count").textContent=publications.length;$("draft-count").textContent=publications.filter(p=>p.status==="draft").length;$("published-count").textContent=publications.filter(p=>p.status==="published").length;const list=$("publication-list");if(!publications.length){list.innerHTML='<div class="empty-state"><div class="empty-icon">▤</div><h3>No publications yet</h3><p>Create your first draft to begin building the library.</p></div>';return}list.innerHTML=publications.map(p=>'<article class="publication-row"><div><h3>'+escapeHtml(p.title)+'</h3><div class="publication-meta">'+escapeHtml(p.category)+' · '+escapeHtml(p.format)+' · <span class="state-tag">'+escapeHtml(p.status)+'</span></div></div><div class="publication-actions"><button type="button" data-edit="'+escapeHtml(p.id)+'">Edit</button><button type="button" data-delete="'+escapeHtml(p.id)+'" class="delete-button">Delete</button></div></article>').join("");list.querySelectorAll("[data-edit]").forEach(b=>b.addEventListener("click",()=>editPublication(b.dataset.edit)));list.querySelectorAll("[data-delete]").forEach(b=>b.addEventListener("click",()=>deletePublication(b.dataset.delete)))}
async function deletePublication(id){
  const publication=publications.find(item=>item.id===id);
  if(!publication)return;
  if(!window.confirm('Permanently delete "'+publication.title+'"? This cannot be undone.'))return;
  try{
    await api("/api/admin/publications/"+id,{method:"DELETE"});
    if($("publication-id").value===id)resetEditor();
    notify("Publication permanently deleted.");
    await loadPublications();
    showView("library");
  }catch(error){notify(error.message,true)}
}
async function loadPublications(){try{const data=await api("/api/admin/publications");publications=data.publications||[];renderList()}catch(error){$("publication-list").innerHTML='<div class="empty-state"><div class="empty-icon">◌</div><h3>Publishing service not connected yet</h3><p>'+escapeHtml(error.message)+'. The visual dashboard can still be previewed; live data requires Cloudflare setup.</p></div>';notify("API connection pending: "+error.message,true)}}
async function editPublication(id){const p=publications.find(item=>item.id===id);if(!p)return;resetEditor();$("publication-id").value=p.id;$("title").value=p.title;$("deck").value=p.deck||"";$("body").value=p.body||"";$("category").value=p.categoryId||"";const selectedThemes=Array.isArray(p.themes)?p.themes:[];document.querySelectorAll("#theme-options input").forEach(input=>input.checked=selectedThemes.includes(input.value));$("custom-themes").value=selectedThemes.filter(theme=>!["Culture and tradition","Psychology and Human behavior","Society and Stereotypes","Technology and Brands"].includes(theme)).join(", ");currentStatus=p.status;$("status-pill").textContent=p.status.toUpperCase();$("editor-heading").textContent="Edit publication";$("unpublish-button").hidden=p.status!=="published";updateWordCount();showView("editor")}
async function savePublication(status){
  const title=$("title").value.trim();
  if(!title){notify("Please add a title first.",true);$("title").focus();return}
  if(!$("category").value){notify("Please choose a category.",true);return}
  const save=$("save-button"),publish=$("publish-button");
  save.disabled=publish.disabled=true;
  try{
    const standardThemes=Array.from(document.querySelectorAll("#theme-options input:checked")).map(input=>input.value);
    const customThemes=$("custom-themes").value.split(",").map(theme=>theme.trim()).filter(Boolean);
    const themes=[...new Set([...standardThemes,...customThemes])].slice(0,12);
    const payload={title,deck:$("deck").value,body:$("body").value,categoryId:$("category").value,themes};
    const id=$("publication-id").value;
    if(id){
      await api("/api/admin/publications/"+id,{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({...payload,status})});
    }else{
      const result=await api("/api/admin/publications",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(payload)});
      $("publication-id").value=result.publication.id;
      if(status!=="draft") await api("/api/admin/publications/"+result.publication.id,{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({status})});
    }
    notify(status==="published"?"Publication published.":"Draft saved.");
    await loadPublications();
    showView("library");
  }catch(error){notify(error.message,true)}
  finally{save.disabled=publish.disabled=false}
}
document.querySelectorAll("[data-new]").forEach(b=>b.addEventListener("click",openNew));
$("refresh").addEventListener("click",()=>loadPublications());
$("body").addEventListener("input",updateWordCount);
document.querySelectorAll("[data-wrap]").forEach(button=>button.addEventListener("click",()=>{const el=$("body"),a=el.selectionStart,b=el.selectionEnd,mark=button.dataset.wrap,selected=el.value.slice(a,b)||"text";el.setRangeText(mark+selected+mark,a,b,"select");el.focus();updateWordCount()}));
document.querySelectorAll("[data-prefix]").forEach(button=>button.addEventListener("click",()=>{const el=$("body"),a=el.selectionStart,lineStart=el.value.lastIndexOf("\n",a-1)+1;el.setRangeText(button.dataset.prefix,lineStart,lineStart,"end");el.focus()}));
$("insert-case-closing").addEventListener("click",()=>{
  const el=$("body");
  const template = `

[Write the case-specific concluding paragraph here.]

**CASE STATUS: SOLVED**

**Do you agree with this verdict?** Share your thoughts in the comments, reply to this post, or send us a DM.

**Next case?** Have a mystery or question you want us to investigate? Send it to THE WHY BEHIND US HQ through the link in our bio or by DM.

Until then, stay curious.

[← Explore more papers]`;
  if(el.value.includes("CASE STATUS: SOLVED")){notify("A case closing template is already in this article.",true);return}
  el.value=el.value.trimEnd()+template;
  el.focus();el.setSelectionRange(el.value.length,el.value.length);updateWordCount();
  notify("Case closing template inserted. Replace the concluding-paragraph placeholder before publishing.");
});
$("publication-form").addEventListener("submit",event=>{event.preventDefault();savePublication("draft")});
$("publish-button").addEventListener("click",()=>savePublication("published"));
$("unpublish-button").addEventListener("click",async()=>{const id=$("publication-id").value;if(!id)return;try{await api("/api/admin/publications/"+id,{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({status:"unpublished"})});notify("Publication unpublished.");await loadPublications();showView("library")}catch(error){notify(error.message,true)}});
$("cancel-button").addEventListener("click",()=>showView("library"));
$("signout-button").addEventListener("click",()=>{
  googleIdToken="";
  $("admin-app").classList.add("hidden");
  $("login-screen").classList.remove("hidden");
  $("login-status").textContent="You have signed out.";
  if(window.google?.accounts?.id) google.accounts.id.disableAutoSelect();
});

// Sidebar navigation: always return to the publications library.
const publicationsNav=document.querySelector('.sidebar [data-view="library"]');
if(publicationsNav){
  publicationsNav.addEventListener("click",event=>{
    event.preventDefault();
    event.stopPropagation();
    showView("library");
    loadPublications();
  });
}
