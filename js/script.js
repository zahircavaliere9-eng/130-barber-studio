(function(){
  var WA_NUMBER = "18292865051";
  var IMG = {"local": "assets/local.jpg", "c1": "assets/c1.jpg", "c2": "assets/c2.jpg", "c4": "assets/c4.jpg", "antes": "assets/antes.jpg", "dsp": "assets/dsp.jpg", "logo": "assets/logo.jpg"};
  var SERVICES = [
    {n:"Corte difuminado", p:"RD$ 400"},
    {n:"Corte con tijeras", p:"RD$ 500"},
    {n:"Arreglo de barba", p:"RD$ 250"},
    {n:"Corte y barba", p:"RD$ 600"},
    {n:"Coloración capilar", p:"RD$ 1,500", from:true}
  ];
  var H = {0:null,1:[570,1140],2:[570,1140],3:[570,1140],4:[570,1140],5:[570,1260],6:[570,1260]};
  var TZ = "America/Santo_Domingo", $ = function(id){ return document.getElementById(id); };

  $("hero").style.backgroundImage = "linear-gradient(rgba(0,0,0,.55),rgba(0,0,0,.88)), url('" + IMG.local + "')";
  $("logo").src = IMG.logo; $("img-before").src = IMG.antes; $("img-after").src = IMG.dsp;

  [["local","El local"],["c1","Degradado con diseño"],["c2","Degradado y moño"],["c4","Degradado y barba"]].forEach(function(x){
    var f = document.createElement("figure"), im = document.createElement("img"), c = document.createElement("figcaption");
    f.className = "shot"; im.src = IMG[x[0]]; im.alt = x[1]; im.loading = "lazy"; c.textContent = x[1];
    f.appendChild(im); f.appendChild(c); $("gallery").appendChild(f);
  });

  var list = $("services"), sel = $("f-svc");
  SERVICES.forEach(function(s, i){
    var b = document.createElement("button"); b.type = "button"; b.className = "svc"; b.dataset.i = i;
    b.innerHTML = '<span class="name"></span><span class="dots"></span><span class="price">' + (s.from ? "<small>desde</small> " : "") + s.p + "</span>";
    b.firstChild.textContent = s.n; list.appendChild(b);
    var o = document.createElement("option"); o.value = i; o.textContent = s.n + " (" + (s.from ? "desde " : "") + s.p + ")"; sel.appendChild(o);
  });
  function mark(){ list.querySelectorAll(".svc").forEach(function(b){ var on = b.dataset.i === sel.value; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }); }
  list.addEventListener("click", function(e){
    var b = e.target.closest(".svc"); if(!b) return;
    sel.value = b.dataset.i; mark(); build(); $("reservar").scrollIntoView({behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"});
  });

  var dateEl = $("f-date"), timeEl = $("f-time");
  dateEl.min = new Intl.DateTimeFormat("en-CA",{timeZone:TZ}).format(new Date());
  function fmt(mins){ var h = Math.floor(mins/60), m = mins%60, x = h%12 || 12; return x + ":" + (m<10?"0":"") + m + " " + (h>=12?"PM":"AM"); }
  function fillTimes(){
    timeEl.innerHTML = "";
    if(!dateEl.value){ timeEl.disabled = true; timeEl.innerHTML = '<option value="">Elige un día primero</option>'; return; }
    var h = H[new Date(dateEl.value + "T12:00:00").getDay()];
    if(!h){ timeEl.disabled = true; timeEl.innerHTML = '<option value="">Domingo: consulta por WhatsApp</option>'; return; }
    var start = h[0];
    if(dateEl.value === dateEl.min){ while(start <= mins) start += 30; }
    if(start > h[1] - 30){ timeEl.disabled = true; timeEl.innerHTML = '<option value="">Hoy ya no quedan horas, elige otro día</option>'; return; }
    timeEl.disabled = false; timeEl.innerHTML = '<option value="">Elige la hora</option>';
    for(var m = start; m <= h[1] - 30; m += 30){ var o = document.createElement("option"); o.value = fmt(m); o.textContent = fmt(m); timeEl.appendChild(o); }
  }
  function message(){
    var s = SERVICES[sel.value], bar = $("f-bar").value, t = "Hola, quiero reservar " + s.n.toLowerCase() + (bar === "Cualquier barbero" ? "" : " con " + bar);
    if(dateEl.value){ t += " el " + new Date(dateEl.value + "T12:00:00").toLocaleDateString("es-DO",{weekday:"long",day:"numeric",month:"long"}); }
    if(timeEl.value){ t += " a las " + timeEl.value; }
    return t + "." + (dateEl.value && !timeEl.value ? " ¿Tienen disponibilidad?" : "");
  }
  function build(){ $("msg").textContent = message(); $("err").textContent = ""; }
  sel.addEventListener("change", function(){ mark(); build(); });
  $("f-bar").addEventListener("change", build);
  dateEl.addEventListener("change", function(){ fillTimes(); build(); });
  timeEl.addEventListener("change", build);
  $("form").addEventListener("submit", function(e){
    e.preventDefault();
    if(!dateEl.value){ $("err").textContent = "Elige el día de tu cita."; return; }
    if(!timeEl.value && !timeEl.disabled){ $("err").textContent = "Elige la hora de tu cita."; return; }
    window.open("https://wa.me/" + WA_NUMBER + "?text=" + encodeURIComponent(message()), "_blank", "noopener");
  });
  mark(); build();

  var ba = $("ba");
  ba.querySelector("input").addEventListener("input", function(e){ ba.style.setProperty("--p", e.target.value + "%"); });

  var names = {Sun:0,Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6}, day = 0, mins = 0;
  try{
    var p = {}; new Intl.DateTimeFormat("en-US",{timeZone:TZ,weekday:"short",hour:"numeric",minute:"numeric",hour12:false}).formatToParts(new Date()).forEach(function(x){ p[x.type] = x.value; });
    day = names[p.weekday]; mins = (parseInt(p.hour,10)%24)*60 + parseInt(p.minute,10);
  }catch(err){ var n = new Date(); day = n.getDay(); mins = n.getHours()*60 + n.getMinutes(); }
  document.querySelectorAll("#hours li").forEach(function(li){
    if(li.getAttribute("data-days").split(",").indexOf(String(day)) > -1){ li.classList.add("today"); }
  });
  var hr = H[day], st = $("status");
  if(hr && mins >= hr[0] && mins < hr[1]){ st.classList.add("open"); $("st-text").textContent = "Abierto ahora"; $("st-sub").textContent = "Cierra a las " + fmt(hr[1]); }
  else if(!hr){ $("st-text").textContent = "Hoy: consulta por WhatsApp"; }
  else { $("st-text").textContent = "Cerrado ahora"; }
  $("wa-num").href = "https://wa.me/" + WA_NUMBER;
})();
