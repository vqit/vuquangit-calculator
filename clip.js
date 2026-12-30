/* Tab "Clipboard": lưu trên máy, giữ N mục mới nhất (mặc định 10) */
(function(){
  var $=function(i){return document.getElementById(i)},KEY='vq_clip',MAXKEY='vq_clip_max',max=10,HOLD=500;
  var list=[],open={},tT=null;
  try{list=JSON.parse(localStorage.getItem(KEY)||'[]')}catch(e){}
  if(!Array.isArray(list))list=[];
  try{var m=parseInt(localStorage.getItem(MAXKEY),10);if(m>=1&&m<=500)max=m}catch(e){}
  function save(){try{localStorage.setItem(KEY,JSON.stringify(list))}catch(e){toast('Máy hết chỗ, chưa lưu được')}}
  function toast(m){var t=$('toast');t.textContent=m;t.classList.add('on');clearTimeout(tT);tT=setTimeout(function(){t.classList.remove('on')},2200)}
  var COPY='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 5V4H5a1 1 0 0 0-1 1v10h1"/></svg>';
  function p2(n){return n<10?'0'+n:''+n}
  function when(t){
    var d=new Date(t),s=p2(d.getHours())+':'+p2(d.getMinutes());
    return d.toDateString()===new Date().toDateString()?s:s+' · '+p2(d.getDate())+'/'+p2(d.getMonth()+1);
  }
  function write(text,msg){
    function fail(){toast('Không ghi được vào clipboard của máy')}
    try{navigator.clipboard.writeText(text).then(function(){toast(msg)},fail)}catch(e){fail()}
  }
  function warn(){updWarn('clipWarn',list.length,max)}
  function draw(){
    warn();
    var box=$('cbList');box.textContent='';
    if(!list.length){box.innerHTML='<p class="cbEmpty">Chưa có mục nào. Copy ở app khác rồi bấm Dán.</p>';return}
    list.forEach(function(it){
      var row=document.createElement('div');row.className='cbRow';
      var b=document.createElement('button');b.className='cbCopy';b.innerHTML=COPY;b.setAttribute('aria-label','Copy');
      b.onclick=function(){write(it.s,'Đã copy')};
      var mid=document.createElement('div');mid.className='cbMid';
      var tx=document.createElement('div');tx.className='cbTx'+(open[it.t]?' all':'');tx.textContent=it.s;
      var more=document.createElement('button');more.className='cbMore';more.textContent=open[it.t]?'Thu gọn':'…';more.hidden=true;
      more.onclick=function(){open[it.t]=!open[it.t];draw()};
      var tm=document.createElement('div');tm.className='cbTime';tm.textContent=when(it.t);
      mid.appendChild(tx);mid.appendChild(more);mid.appendChild(tm);
      row.appendChild(b);row.appendChild(mid);box.appendChild(row);
      more.hidden=!(open[it.t]||tx.scrollHeight>tx.clientHeight+1);
    });
  }
  function add(s){
    if(!s||!s.trim()){toast('Clipboard đang trống hoặc không phải chữ');return}
    if(list.length&&list[0].s===s){toast('Giống mục trên cùng, không thêm');return}
    list.unshift({s:s,t:Date.now()});list=list.slice(0,max);save();draw();$('cbList').scrollTop=0;
  }
  $('cbPaste').onclick=function(){
    function fail(){toast('Chưa dán được. Hãy cho phép dán rồi bấm lại')}
    try{navigator.clipboard.readText().then(add,fail)}catch(e){fail()}
  };
  function clearAll(){list=[];open={};save();draw();write('','Đã xoá tất cả')}
  /* bấm đúp, hoặc giữ rồi thả (iPhone chỉ cho ghi clipboard khi tay vừa chạm/thả) */
  var clr=$('cbClear'),down=0,lastTap=0;
  clr.addEventListener('pointerdown',function(){down=Date.now()});
  clr.addEventListener('pointercancel',function(){down=0});
  clr.addEventListener('contextmenu',function(e){e.preventDefault()});
  clr.addEventListener('click',function(){
    var now=Date.now();
    if(down&&now-down>=HOLD||now-lastTap<450){lastTap=0;clearAll()}
    else{lastTap=now;toast('Bấm đúp hoặc giữ để xoá tất cả')}
    down=0;
  });
  /* menu tổng > Tùy chọn Clipboard > Bộ nhớ Clipboard */
  var box=$('cbMemBox'),inp=$('cbInp'),err=$('cbErr');
  $('cbMem').onclick=function(){
    if(box.classList.toggle('show')){err.textContent='';inp.value=max;inp.focus();inp.select()}
  };
  inp.oninput=function(){inp.value=inp.value.replace(/\D/g,'');err.textContent=''};
  function saveMax(){
    var v=parseInt(inp.value,10);
    if(!(v>=1&&v<=500)){err.textContent='Nhập số từ 1 đến 500';return}
    max=v;
    try{localStorage.setItem(MAXKEY,String(v))}catch(e){}
    list=list.slice(0,max);save();draw();
    box.classList.remove('show');$('bk').classList.remove('on');toast('Đã lưu: tối đa '+v+' mục');
  }
  $('cbMemYes').onclick=saveMax;
  $('cbMemNo').onclick=function(){box.classList.remove('show')};
  inp.onkeydown=function(e){if(e.key==='Enter'){e.preventDefault();saveMax()}};
  window.CLIP={open:draw,warn:warn};
})();
