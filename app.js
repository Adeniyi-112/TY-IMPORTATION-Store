(() => {
  const cfg = window.STORE_CONFIG || {};
  const configured = cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_URL.includes("PASTE_") && !cfg.SUPABASE_ANON_KEY.includes("PASTE_");
  const db = configured && window.supabase ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;
  const $ = (s, root=document) => root.querySelector(s);
  const money = n => "₦" + Number(n || 0).toLocaleString("en-NG");
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const getCart = () => { try { return JSON.parse(localStorage.getItem("ty_cart") || "[]"); } catch { return []; } };
  const saveCart = cart => { localStorage.setItem("ty_cart", JSON.stringify(cart)); updateCartCounts(); };
  const updateCartCounts = () => document.querySelectorAll(".cart-count").forEach(el => el.textContent = getCart().reduce((n,x)=>n+Number(x.qty||0),0));
  const notifyConfig = () => { if (!db) return "Connect Supabase first: add your project URL and anon key in config.js."; return ""; };
  async function products() {
    if (!db) return [];
    const {data,error} = await db.from("products").select("*").eq("is_active",true).order("created_at",{ascending:false});
    if(error) { console.error(error); return []; } return data || [];
  }
  function productCard(p) {
    const image = p.image_url ? '<img src="'+esc(p.image_url)+'" alt="'+esc(p.name)+'" loading="lazy">' : '<div class="product-placeholder">TY</div>';
    const variety = p.varieties ? '<p class="product-variety">'+esc(p.varieties)+'</p>' : '';
    const detail='product.html?id='+encodeURIComponent(p.id);
    return '<article class="product-card"><a class="product-image" href="'+detail+'" aria-label="View '+esc(p.name)+'">'+image+'</a><div class="product-info"><div><h3><a href="'+detail+'">'+esc(p.name)+'</a></h3>'+variety+'</div><strong>'+money(p.price)+'</strong><a class="btn btn-quiet" href="'+detail+'">View product</a><button class="btn btn-outline add-cart" data-id="'+esc(p.id)+'">Add to cart +</button></div></article>';
  }
  async function renderProducts(target, limit) {
    const el=$(target); if(!el) return;
    if(!db){el.innerHTML='<div class="notice">'+notifyConfig()+'</div>';return;}
    const data=await products(); const items=limit?data.slice(0,limit):data;
    el.innerHTML=items.length?items.map(productCard).join(""):'<div class="empty-state">No goods have been published yet. Please check again soon.</div>';
    const count=$("#product-total"); if(count) count.textContent=data.length+" items";
  }
  async function addToCart(id) {
    if(!db) return alert(notifyConfig());
    const {data,error}=await db.from("products").select("id,name,price,varieties,image_url").eq("id",id).single();
    if(error||!data) return alert("This item is currently unavailable.");
    const cart=getCart(); const found=cart.find(x=>x.id===id);
    if(found) found.qty++; else cart.push({...data,qty:1,variant:""});
    saveCart(cart); alert(data.name+" added to your cart.");
  }
  function renderCart() {
    const el=$("#cart-content"); if(!el)return;
    const cart=getCart();
    if(!cart.length){el.innerHTML='<div class="empty-state"><h2>Your cart is empty</h2><p>Visit the shop and add goods you like.</p><a class="btn btn-dark" href="shop.html">Browse goods</a></div>';return;}
    el.innerHTML='<div class="cart-list">'+cart.map((p,i)=>'<article class="cart-item"><div class="cart-thumb">'+(p.image_url?'<img src="'+esc(p.image_url)+'" alt="">':'TY')+'</div><div class="cart-details"><h3>'+esc(p.name)+'</h3><strong>'+money(p.price)+'</strong>'+(p.varieties?'<label class="small">Variety<select class="cart-variant" data-index="'+i+'"><option value="">Choose variety (optional)</option>'+p.varieties.split(",").map(v=>'<option '+(p.variant===v.trim()?'selected':'')+'>'+esc(v.trim())+'</option>').join("")+'</select></label>':'')+'<div class="quantity"><button data-change="-1" data-index="'+i+'" aria-label="Decrease quantity">−</button><span>'+p.qty+'</span><button data-change="1" data-index="'+i+'" aria-label="Increase quantity">+</button><button class="remove-item" data-remove="'+i+'">Remove</button></div></div><b>'+money(p.price*p.qty)+'</b></article>').join("")+'</div><div class="cart-total"><span>Subtotal</span><strong>'+money(cart.reduce((n,p)=>n+p.price*p.qty,0))+'</strong></div><a class="btn btn-dark full" href="checkout.html">Next – review order →</a>';
  }
  function setupAuth() {
    const form=$("#auth-form"); if(!form)return;
    let mode="login"; const setMode=m=>{mode=m;document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.mode===m));$("#auth-title").textContent=m==="login"?"Welcome back":"Create your account";$("#auth-subtitle").textContent=m==="login"?"Sign in to continue shopping.":"Create an account to start shopping.";$("#full-name").hidden=m==="login";$("#full-name").required=m==="signup";$("#auth-submit").textContent=m==="login"?"Sign in":"Create account";$("#auth-message").textContent="";};
    document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>setMode(b.dataset.mode)));
    form.addEventListener("submit",async e=>{e.preventDefault();const msg=$("#auth-message");if(!db){msg.textContent=notifyConfig();return;}msg.textContent="Please wait…";const email=$("#email").value.trim(),password=$("#password").value;let result;
      if(mode==="signup") result=await db.auth.signUp({email,password,options:{emailRedirectTo:"https://ty-importation-store.vercel.app/",data:{full_name:$("#full-name").value.trim()}}});
      else result=await db.auth.signInWithPassword({email,password});
      if(result.error){msg.textContent=result.error.message;return;}
      if(mode==="signup"&&!result.data.session){msg.textContent="Account created. Check your email to confirm, then sign in.";return;}
      location.href="shop.html";
    });
  }
  async function setupAdmin() {
    const gate=$("#admin-gate"),panel=$("#admin-panel");if(!gate)return;
    const loginForm=$("#admin-login-form"),loginMsg=$("#admin-login-message");
    if(!db){if(loginMsg)loginMsg.textContent=notifyConfig();return;}
    async function unlockAdmin(user){
      const {data,error}=await db.from("admin_users").select("user_id").eq("user_id",user.id).maybeSingle();
      if(error||!data){if(loginMsg)loginMsg.textContent=error?error.message:"Access denied. This account is not an approved store administrator.";return false;}
      gate.hidden=true;panel.hidden=false;loadAdminProducts();loadAdminPosts();
      $("#product-form").addEventListener("submit",saveProduct);
      $("#cancel-edit").addEventListener("click",resetProductForm);
      $("#post-form").addEventListener("submit",savePost);
      return true;
    }
    const {data:{user}}=await db.auth.getUser();
    if(user){await unlockAdmin(user);}
    if(loginForm)loginForm.addEventListener("submit",async e=>{
      e.preventDefault();
      if(loginMsg)loginMsg.textContent="Signing in…";
      const email=$("#admin-email").value.trim(),password=$("#admin-password").value;
      const {data,error}=await db.auth.signInWithPassword({email,password});
      if(error){if(loginMsg)loginMsg.textContent=error.message;return;}
      if(!data.user){if(loginMsg)loginMsg.textContent="Sign-in failed. Please try again.";return;}
      if(loginMsg)loginMsg.textContent="Checking administrator access…";
      await unlockAdmin(data.user);
    });
  }
  async function loadAdminProducts(){
    const el=$("#admin-products");if(!el)return;const {data,error}=await db.from("products").select("*").order("created_at",{ascending:false});
    if(error){el.textContent=error.message;return;}$("#admin-product-count").textContent=(data||[]).length+" products";
    el.innerHTML=(data||[]).length?data.map(p=>'<div class="admin-product"><div class="cart-thumb">'+(p.image_url?'<img src="'+esc(p.image_url)+'" alt="">':'TY')+'</div><div class="admin-product-info"><b>'+esc(p.name)+'</b><span>'+money(p.price)+' · '+(p.is_active?'Published':'Hidden')+'</span></div><button class="btn btn-quiet" data-edit="'+p.id+'">Edit</button><button class="btn btn-quiet danger" data-delete="'+p.id+'">Delete</button></div>').join(""):'<p class="muted">No products yet. Add your first item.</p>';
  }
  async function saveProduct(e){
    e.preventDefault();const msg=$("#admin-message");msg.textContent="Saving product…";
    const id=$("#edit-id").value;let imageUrl=null;const file=$("#product-image").files[0];
    if(file){if(file.size>5*1024*1024){msg.textContent="Please choose an image smaller than 5 MB.";return;}const ext=(file.name.split(".").pop()||"jpg").toLowerCase();const path=crypto.randomUUID()+"."+ext;const up=await db.storage.from("product-images").upload(path,file,{upsert:false,contentType:file.type});if(up.error){msg.textContent=up.error.message;return;}imageUrl=db.storage.from("product-images").getPublicUrl(path).data.publicUrl;}
    const item={name:$("#product-name").value.trim(),price:Number($("#product-price").value),varieties:$("#product-varieties").value.trim(),description:$("#product-description").value.trim(),is_active:true};
    if(imageUrl)item.image_url=imageUrl;
    const result=id?await db.from("products").update(item).eq("id",id):await db.from("products").insert(item);
    if(result.error){msg.textContent=result.error.message;return;}msg.textContent="Product saved.";resetProductForm();loadAdminProducts();
  }
  function resetProductForm(){const f=$("#product-form");if(!f)return;f.reset();$("#edit-id").value="";$("#product-form-title").textContent="Add a product";$("#cancel-edit").hidden=true;}
  async function savePost(e){
    e.preventDefault();const msg=$("#post-message"),file=$("#post-media").files[0];msg.textContent="Publishing update…";
    if(!file){msg.textContent="Choose a photo or video first.";return;}
    const allowed=["image/jpeg","image/png","image/webp","video/mp4","video/webm","video/quicktime"];
    if(!allowed.includes(file.type)){msg.textContent="Use JPG, PNG, WEBP, MP4, WEBM or MOV.";return;}
    if(file.size>50*1024*1024){msg.textContent="The file must be smaller than 50 MB.";return;}
    const ext=(file.name.split(".").pop()||"jpg").toLowerCase(),path="updates/"+crypto.randomUUID()+"."+ext;
    const up=await db.storage.from("product-images").upload(path,file,{upsert:false,contentType:file.type});
    if(up.error){msg.textContent=up.error.message;return;}
    const mediaUrl=db.storage.from("product-images").getPublicUrl(path).data.publicUrl;
    const {error}=await db.from("store_posts").insert({title:$("#post-title").value.trim(),caption:$("#post-caption").value.trim(),media_url:mediaUrl,media_type:file.type.startsWith("video/")?"video":"image",is_published:$("#post-published").checked});
    if(error){msg.textContent=error.message;return;}
    $("#post-form").reset();msg.textContent="Update posted successfully.";loadAdminPosts();
  }
  async function loadAdminPosts(){
    const el=$("#admin-posts");if(!el)return;
    const {data,error}=await db.from("store_posts").select("*").order("created_at",{ascending:false});
    if(error){el.textContent=error.message;return;}
    el.innerHTML=(data||[]).length?data.map(p=>'<div class="admin-post"><div class="admin-post-thumb">'+(p.media_type==="video"?'<video src="'+esc(p.media_url)+'" muted></video>':'<img src="'+esc(p.media_url)+'" alt="">')+'</div><div class="admin-product-info"><b>'+esc(p.title)+'</b><span>'+(p.is_published?"Visible to customers":"Draft / hidden")+'</span></div><button class="btn btn-quiet" data-toggle-post="'+p.id+'" data-published="'+p.is_published+'">'+(p.is_published?"Hide":"Publish")+'</button><button class="btn btn-quiet danger" data-delete-post="'+p.id+'">Delete</button></div>').join(""):'<p class="muted">No store updates yet. Publish your first update above.</p>';
  }
  async function handleAdminActions(e){
    const edit=e.target.closest("[data-edit]"),del=e.target.closest("[data-delete]"),toggle=e.target.closest("[data-toggle-post]"),delPost=e.target.closest("[data-delete-post]");
    if(edit){const {data,error}=await db.from("products").select("*").eq("id",edit.dataset.edit).single();if(error)return alert(error.message);$("#edit-id").value=data.id;$("#product-name").value=data.name;$("#product-price").value=data.price;$("#product-varieties").value=data.varieties||"";$("#product-description").value=data.description||"";$("#product-form-title").textContent="Edit product";$("#cancel-edit").hidden=false;window.scrollTo({top:0,behavior:"smooth"});}
    if(del&&confirm("Delete this product?")){const {error}=await db.from("products").delete().eq("id",del.dataset.delete);if(error)alert(error.message);else loadAdminProducts();}
    if(toggle){const {error}=await db.from("store_posts").update({is_published:toggle.dataset.published!=="true"}).eq("id",toggle.dataset.togglePost);if(error)alert(error.message);else loadAdminPosts();}
    if(delPost&&confirm("Delete this store update?")){const {error}=await db.from("store_posts").delete().eq("id",delPost.dataset.deletePost);if(error)alert(error.message);else loadAdminPosts();}
  }
  async function renderUpdates(){
    const el=$("#store-updates");if(!el)return;
    if(!db){el.innerHTML='<div class="notice">'+notifyConfig()+'</div>';return;}
    const {data,error}=await db.from("store_posts").select("*").eq("is_published",true).order("created_at",{ascending:false});
    if(error){el.innerHTML='<div class="notice">Updates are temporarily unavailable. Please refresh later.</div>';console.error(error);return;}
    el.innerHTML=(data||[]).length?data.map(p=>'<article class="update-card"><div class="update-media">'+(p.media_type==="video"?'<video src="'+esc(p.media_url)+'" controls playsinline preload="metadata"></video>':'<a href="'+esc(p.media_url)+'" target="_blank" rel="noopener"><img src="'+esc(p.media_url)+'" alt="'+esc(p.title)+'" loading="lazy"></a>')+'</div><div class="update-copy"><span class="update-date">'+new Date(p.created_at).toLocaleDateString("en-NG",{day:"numeric",month:"long",year:"numeric"})+'</span><h2>'+esc(p.title)+'</h2><p>'+esc(p.caption).replace(/\n/g,"<br>")+'</p></div></article>').join(""):'<div class="empty-state"><h2>No updates yet</h2><p>New arrivals and announcements from TY IMPORTATION will appear here.</p></div>';
  }
  async function renderProductDetail(){
    const el=$("#product-detail");if(!el)return;
    if(!db){el.innerHTML='<div class="notice">'+notifyConfig()+'</div>';return;}
    const id=new URLSearchParams(location.search).get("id");
    if(!id){el.innerHTML='<div class="empty-state"><h2>Product not found</h2><a class="btn btn-dark" href="shop.html">Back to shop</a></div>';return;}
    const {data:p,error}=await db.from("products").select("*").eq("id",id).eq("is_active",true).maybeSingle();
    if(error||!p){el.innerHTML='<div class="empty-state"><h2>This product is unavailable</h2><a class="btn btn-dark" href="shop.html">Back to shop</a></div>';return;}
    document.title= p.name+" | TY IMPORTATION STORE";
    const photo=p.image_url?'<img class="detail-main-image" src="'+esc(p.image_url)+'" alt="'+esc(p.name)+'">':'<div class="detail-placeholder">TY</div>';
    const varieties=p.varieties?'<label class="detail-label">Choose variety<select id="detail-variety"><option value="">Choose a variety</option>'+p.varieties.split(",").map(v=>'<option>'+esc(v.trim())+'</option>').join("")+'</select></label>':'';
    el.innerHTML='<a class="detail-back" href="shop.html">← Back to shop</a><div class="product-detail-layout"><div class="detail-gallery">'+photo+'</div><section class="detail-information"><span class="eyebrow">TY IMPORTATION STORE</span><h1>'+esc(p.name)+'</h1><div class="detail-price">'+money(p.price)+'</div>'+(p.description?'<p class="detail-description">'+esc(p.description).replace(/\\n/g,"<br>")+'</p>':'<p class="detail-description">Quality goods from TY IMPORTATION. Contact us if you need more information about this item.</p>')+varieties+'<label class="detail-label">Quantity<div class="detail-quantity"><button type="button" id="detail-minus" aria-label="Decrease quantity">−</button><span id="detail-qty">1</span><button type="button" id="detail-plus" aria-label="Increase quantity">+</button></div></label><button class="btn btn-outline full" id="detail-add">Add to cart</button><button class="btn btn-dark full" id="detail-order">Order on WhatsApp</button><p class="detail-note">Your goods, our priority.</p></section></div>';
    let qty=1;const qtyEl=$("#detail-qty");$("#detail-minus").addEventListener("click",()=>{qty=Math.max(1,qty-1);qtyEl.textContent=qty;});$("#detail-plus").addEventListener("click",()=>{qty=Math.min(99,qty+1);qtyEl.textContent=qty;});
    const selected=()=>$("#detail-variety")?$("#detail-variety").value:"";
    $("#detail-add").addEventListener("click",()=>{const cart=getCart(),found=cart.find(x=>x.id===p.id&&x.variant===selected());if(found)found.qty+=qty;else cart.push({id:p.id,name:p.name,price:p.price,varieties:p.varieties,image_url:p.image_url,qty,variant:selected()});saveCart(cart);alert(p.name+" added to your cart.");});
    $("#detail-order").addEventListener("click",()=>{const number=(cfg.WHATSAPP_NUMBER||"").replace(/\\D/g,"");if(number.length<10){alert("Store WhatsApp number is not configured.");return;}const message=["Hello TY IMPORTATION, I want to order:","Product: "+p.name,"Price: "+money(p.price),"Variety: "+(selected()||"Not specified"),"Quantity: "+qty,"Total: "+money(p.price*qty),p.image_url?"Product picture: "+p.image_url:"Product picture: Not available"].join("\\n");window.open("https://wa.me/"+number+"?text="+encodeURIComponent(message),"_blank","noopener");});
  }
  async function setupCheckout(){
    const summary=$("#checkout-summary");if(!summary)return;const cart=getCart();
    if(!cart.length){summary.innerHTML='<p>Your cart is empty. <a href="shop.html">Shop goods</a>.</p>';$("#whatsapp-order").disabled=true;return;}
    summary.innerHTML=cart.map(p=>'<div class="checkout-line"><span>'+esc(p.name)+' × '+p.qty+(p.variant?' ('+esc(p.variant)+')':'')+'</span><b>'+money(p.price*p.qty)+'</b></div>').join("")+'<div class="cart-total"><span>Total</span><strong>'+money(cart.reduce((n,p)=>n+p.price*p.qty,0))+'</strong></div>';
    const {data:{user}}=db?await db.auth.getUser():{data:{user:null}};if(user?.user_metadata?.full_name)$("#buyer-name").value=user.user_metadata.full_name;
    $("#whatsapp-order").addEventListener("click",()=>{
      const name=$("#buyer-name").value.trim(),address=$("#buyer-address").value.trim(),note=$("#buyer-note").value.trim(),msg=$("#checkout-message");
      if(!name){msg.textContent="Please enter your name.";return;}
      const number=(cfg.WHATSAPP_NUMBER||"").replace(/\D/g,"");if(number.length<10||number.includes("XXXXXXXX")){msg.textContent="Store WhatsApp number is not configured yet.";return;}
      const total=cart.reduce((n,p)=>n+p.price*p.qty,0);
      const lines=cart.map((p,i)=>(i+1)+". "+p.name+" | Variety: "+(p.variant||"Not specified")+" | Qty: "+p.qty+" | "+money(p.price*p.qty)+(p.image_url?"\\nProduct picture: "+p.image_url:"\\nProduct picture: Not available"));
      const message="Hello TY IMPORTATION, I would like to place this order:\n\n"+lines.join("\n")+"\n\nTotal: "+money(total)+"\nCustomer: "+name+"\nDelivery area/address: "+(address||"To be discussed")+"\nNote: "+(note||"None");
      window.open("https://wa.me/"+number+"?text="+encodeURIComponent(message),"_blank","noopener");
    });
  }
  document.addEventListener("click",e=>{const add=e.target.closest(".add-cart");if(add)addToCart(add.dataset.id);if(e.target.matches("[data-change]")){const c=getCart(),i=Number(e.target.dataset.index);c[i].qty+=Number(e.target.dataset.change);if(c[i].qty<=0)c.splice(i,1);saveCart(c);renderCart();}if(e.target.matches("[data-remove]")){const c=getCart();c.splice(Number(e.target.dataset.remove),1);saveCart(c);renderCart();}if(e.target.closest("[data-edit],[data-delete],[data-toggle-post],[data-delete-post]"))handleAdminActions(e);});
  document.addEventListener("change",e=>{if(e.target.matches(".cart-variant")){const c=getCart();c[Number(e.target.dataset.index)].variant=e.target.value;saveCart(c);renderCart();}});
  const search=$("#product-search");if(search)search.addEventListener("input",async()=>{const data=await products(),q=search.value.toLowerCase();$("#shop-products").innerHTML=data.filter(p=>(p.name+" "+(p.varieties||"")).toLowerCase().includes(q)).map(productCard).join("")||'<div class="empty-state">No matching goods found.</div>';});
  document.addEventListener("DOMContentLoaded",()=>{updateCartCounts();const year=$("#year");if(year)year.textContent=new Date().getFullYear();renderProducts("#featured-products",4);renderProducts("#shop-products");renderCart();setupAuth();setupAdmin();setupCheckout();renderUpdates();renderProductDetail();});
  if(document.readyState!=="loading"){updateCartCounts();const year=$("#year");if(year)year.textContent=new Date().getFullYear();}
})();