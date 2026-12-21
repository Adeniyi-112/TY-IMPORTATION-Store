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
    return '<article class="product-card">'+ '<a class="product-image" href="shop.html">'+image+'</a><div class="product-info"><div><h3>'+esc(p.name)+'</h3>'+variety+'</div><strong>'+money(p.price)+'</strong><button class="btn btn-outline add-cart" data-id="'+esc(p.id)+'">Add to cart +</button></div></article>';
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
      gate.hidden=true;panel.hidden=false;loadAdminProducts();
      $("#product-form").addEventListener("submit",saveProduct);
      $("#cancel-edit").addEventListener("click",resetProductForm);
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
    const el=$("#admin-products");const {data,error}=await db.from("products").select("*").order("created_at",{ascending:false});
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
  async function handleAdminActions(e){
    const edit=e.target.closest("[data-edit]"),del=e.target.closest("[data-delete]");
    if(edit){const {data,error}=await db.from("products").select("*").eq("id",edit.dataset.edit).single();if(error)return alert(error.message);$("#edit-id").value=data.id;$("#product-name").value=data.name;$("#product-price").value=data.price;$("#product-varieties").value=data.varieties||"";$("#product-description").value=data.description||"";$("#product-form-title").textContent="Edit product";$("#cancel-edit").hidden=false;window.scrollTo({top:0,behavior:"smooth"});}
    if(del&&confirm("Delete this product?")){const {error}=await db.from("products").delete().eq("id",del.dataset.delete);if(error)alert(error.message);else loadAdminProducts();}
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
      const lines=cart.map((p,i)=>(i+1)+". "+p.name+" | Variety: "+(p.variant||"Not specified")+" | Qty: "+p.qty+" | "+money(p.price*p.qty));
      const message="Hello TY IMPORTATION, I would like to place this order:\n\n"+lines.join("\n")+"\n\nTotal: "+money(total)+"\nCustomer: "+name+"\nDelivery area/address: "+(address||"To be discussed")+"\nNote: "+(note||"None");
      window.open("https://wa.me/"+number+"?text="+encodeURIComponent(message),"_blank","noopener");
    });
  }
  document.addEventListener("click",e=>{const add=e.target.closest(".add-cart");if(add)addToCart(add.dataset.id);if(e.target.matches("[data-change]")){const c=getCart(),i=Number(e.target.dataset.index);c[i].qty+=Number(e.target.dataset.change);if(c[i].qty<=0)c.splice(i,1);saveCart(c);renderCart();}if(e.target.matches("[data-remove]")){const c=getCart();c.splice(Number(e.target.dataset.remove),1);saveCart(c);renderCart();}if(e.target.closest("[data-edit],[data-delete]"))handleAdminActions(e);});
  document.addEventListener("change",e=>{if(e.target.matches(".cart-variant")){const c=getCart();c[Number(e.target.dataset.index)].variant=e.target.value;saveCart(c);renderCart();}});
  const search=$("#product-search");if(search)search.addEventListener("input",async()=>{const data=await products(),q=search.value.toLowerCase();$("#shop-products").innerHTML=data.filter(p=>(p.name+" "+(p.varieties||"")).toLowerCase().includes(q)).map(productCard).join("")||'<div class="empty-state">No matching goods found.</div>';});
  document.addEventListener("DOMContentLoaded",()=>{updateCartCounts();const year=$("#year");if(year)year.textContent=new Date().getFullYear();renderProducts("#featured-products",4);renderProducts("#shop-products");renderCart();setupAuth();setupAdmin();setupCheckout();});
  if(document.readyState!=="loading"){updateCartCounts();const year=$("#year");if(year)year.textContent=new Date().getFullYear();}
})();