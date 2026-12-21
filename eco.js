/* Tab "Lịch kinh tế": đọc econ.json do GitHub Actions cập nhật */
(function(root){
  var WD=['Chủ nhật','Thứ 2','Thứ 3','Thứ 4','Thứ 5','Thứ 6','Thứ 7'];
  var DAY=86400000,VN=7*3600000,data=null,failed=false;
  function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function p2(n){return (n<10?'0':'')+n}
  /* mọi mốc giờ hiển thị theo giờ Việt Nam, không phụ thuộc múi giờ máy */
  function vn(t){return new Date(t+VN)}
  function ymd(d){return d.getUTCFullYear()+'-'+p2(d.getUTCMonth()+1)+'-'+p2(d.getUTCDate())}
  function hm(d){return p2(d.getUTCHours())+':'+p2(d.getUTCMinutes())}
  function dm(d){return p2(d.getUTCDate())+'/'+p2(d.getUTCMonth()+1)}

  function row(e,now){
    var t=Date.parse(e.time),n='';
    if(e.actual)n+='<span>Kỳ này <b class="act">'+esc(e.actual)+'</b></span>';
    if(e.forecast)n+='<span>Dự báo <b>'+esc(e.forecast)+'</b></span>';
    if(e.previous)n+='<span>Kỳ trước <b>'+esc(e.previous)+'</b></span>';
    return '<div class="erow'+(t<now?' past':'')+'"><div class="etm">'+hm(vn(t))+'</div><div class="ebd"><div class="enm"><i></i>'+esc(e.title)+'</div>'+(n?'<div class="enums">'+n+'</div>':'')+'</div></div>';
  }
  function html(now){
    if(!data)return '<div class="emp">'+(failed?'Chưa tải được lịch kinh tế. Kiểm tra mạng, hoặc chạy "Lich kinh te" trong mục Actions trên GitHub.':'Đang tải…')+'</div>';
    var up=data.updated?vn(Date.parse(data.updated)):null;
    var h='<div class="eup">USD · tin đỏ · giờ Việt Nam'+(up?' · Cập nhật lúc '+hm(up)+' '+dm(up):'')+'</div>';
    for(var i=-2;i<=4;i++){
      var d=vn(now+i*DAY),key=ymd(d);
      var list=data.events.filter(function(e){return ymd(vn(Date.parse(e.time)))===key});
      var tag=i===0?' — Hôm nay':(i===-1?' (hôm qua)':(i===-2?' (hôm kia)':''));
      h+='<div class="edh'+(i===0?' now':(i<0?' old':''))+'">'+WD[d.getUTCDay()]+' · '+dm(d)+tag+'</div>';
      if(list.length)h+=list.map(function(e){return row(e,now)}).join('');
      else h+='<div class="enone">'+(key<data.from||key>data.to?'Chưa có dữ liệu':'Không có tin đỏ USD')+'</div>';
    }
    return h;
  }
  function draw(){var el=document.getElementById('e_l');if(el)el.innerHTML=html(Date.now())}
  function load(){
    draw();
    fetch('econ.json',{cache:'no-store'}).then(function(r){
      if(!r.ok)throw new Error(r.status);return r.json();
    }).then(function(j){
      if(!j||!Array.isArray(j.events))throw new Error('format');
      data=j;failed=false;draw();
    }).catch(function(){failed=true;draw()});
  }
  document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible'&&document.getElementById('e_l'))load()});
  setInterval(function(){if(document.visibilityState==='visible'&&document.getElementById('e_l'))load()},300000);
  root.ECO={load:load};
})(window);
