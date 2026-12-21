/* Giao diện Lịch */
(function(root){
  var L=root.Lunar,C=root.Core,VQ=root.VQ;
  var $=function(i){return document.getElementById(i)};
  var NS='http://www.w3.org/2000/svg';
  function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  var pad2=C.pad2;
  var CHEV='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  var EDIT_SVG='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>';
  function fold(t){
    t=String(t).toLowerCase().replace(/đ/g,'d');
    try{t=t.normalize('NFD').replace(/[\u0300-\u036f]/g,'')}catch(e){}
    return t;
  }

  var today=C.todayJD();
  var st={sel:today,vy:0,vm:0,screen:'home',search:false},allDraw=null,searchFn=null;
  function setView(jd){var s=L.date(jd);st.sel=jd;st.vy=s[2];st.vm=s[1]}
  setView(today);

  function lunarLabel(jd,full){
    var l=L.lunarOfJD(jd);
    if(l.d===1||full)return l.d+'/'+l.m+(l.l?'n':'');
    return String(l.d);
  }
  function relLabel(jd){
    var d=jd-today;
    if(d===0)return 'Hôm nay';
    if(d===1)return 'Ngày mai';
    if(d===-1)return 'Hôm qua';
    var s=C.fmtJD(jd);
    return s+' · '+(d>0?d+' ngày nữa':(-d)+' ngày trước');
  }
  function monthName(l){
    return 'Tháng '+L.LM[l.m-1]+(l.l?' nhuận':'')+' ('+(L.monthLength(l._jd)===30?'Đ':'T')+')';
  }

  var CHECK='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
  /* chuỗi lặp lại: con số ngày phóng to x2, phần còn lại giữ nguyên */
  function recurHTML(e){
    var lp=e.ct==='l',pre='',num,post;
    if(e.rp==='n'){num=pad2(e.d)+'/'+pad2(e.m)+'/'+e.y;post=lp?(e.lp?' âm (nhuận)':' âm'):''}
    else if(e.rp==='m'){pre='ngày ';num=String(e.d);post=(lp?' âm':'')+' · hàng tháng'}
    else{num=pad2(e.d)+'/'+pad2(e.m);post=(lp?' âm':'')+' · hàng năm'}
    return esc(pre)+'<span class="dn2">'+esc(num)+'</span>'+esc(post);
  }
  /* số sự kiện đang báo đỏ (đã tới ngày nhắc trước hoặc tới ngày, chưa bấm hoàn thành) */
  function activeCount(){
    var td=C.todayJD(),n=0,evs=VQ.events;
    for(var id in evs){
      var e=evs[id];if(e.x)continue;
      var o=C.activeOcc(e,td);
      if(o!==null&&e.dn!==o)n++;
    }
    return n;
  }
  var lastBadge=-1;
  function updateBadge(){
    var tab=$('tabCal');if(!tab)return;
    var n=activeCount();
    if(n===lastBadge)return;
    lastBadge=n;
    tab.innerHTML=n>0?'Lịch <span class="bdg">('+n+')</span>':'Lịch';
  }

  /* khối đầu trang: tháng/năm, ngày dương lớn, khối âm lịch */
  function headHTML(jd,vm,vy){
    var s=L.date(jd),l=L.lunarOfJD(jd);l._jd=jd;
    return '<div class="hd"><div class="ct">Tháng '+vm+', '+vy+'</div>'+
      '<div class="sd"><span class="bn">'+s[0]+'</span><div class="sdl"><div class="wd">'+L.WD[L.weekday(jd)]+'</div><div class="rl">'+esc(relLabel(jd))+'</div></div>'+
      '<div class="lu"><div class="lk">ÂM LỊCH</div><div class="lrow"><span class="ld">'+l.d+'</span><div><div class="lm">'+esc(monthName(l))+'</div><div class="ly">Năm '+L.ccName(L.yearCC(l.y))+'</div></div></div><div class="tiet">Tiết '+L.tiet(jd)+'</div></div></div></div>';
  }

  /* ---------- màn hình chính của lịch ---------- */
  function render(){
    today=C.todayJD();
    var el=$('calS');if(!el)return;
    var sel=st.sel,s=L.date(sel),l=L.lunarOfJD(sel);
    var evs=VQ.events,isToday=sel===today;
    var h='';
    h+=headHTML(sel,st.vm,st.vy);
    var onDay=C.eventsOn(evs,sel);
    if(isToday&&onDay.length){
      onDay.slice(0,3).forEach(function(e){h+='<button class="blink'+(e.dn===today?' dn':'')+'" data-a="edit" data-id="'+e.id+'">'+esc(e.t)+'</button>'});
      if(onDay.length>3)h+='<div class="more">+'+(onDay.length-3)+' sự kiện khác</div>';
    }
    if(isToday){
      C.remindersOn(evs,today).forEach(function(r){
        h+='<button class="rmd'+(r.ev.dn===today+r.days?' dn':'')+'" data-a="edit" data-id="'+r.ev.id+'"><b>'+(r.days===1?'Ngày mai':r.days+' ngày nữa')+'</b>: '+esc(r.ev.t)+'</button>';
      });
    }
    if(!isToday&&onDay.length){
      h+='<div class="sl">Sự kiện ngày này</div>';
      onDay.forEach(function(e){h+='<button class="se" data-a="edit" data-id="'+e.id+'"><b>'+esc(e.t)+'</b>'+(e.n?'<span>'+esc(e.n)+'</span>':'')+'</button>'});
    }
    /* lưới tháng */
    var first=C.jdOf(st.vy,st.vm,1),dim=L.daysInMonth(st.vy,st.vm),off=(L.weekday(first)+6)%7,rows=Math.ceil((off+dim)/7);
    h+='<div class="mn"><button data-a="prev" aria-label="Tháng trước"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg></button>'+
       '<span class="mt" data-a="mt">Tháng '+st.vm+'</span><button data-a="next" aria-label="Tháng sau"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg></button></div>';
    h+='<div class="gd">';
    ['T2','T3','T4','T5','T6','T7','CN'].forEach(function(d,i){h+='<div class="gh'+(i===6?' cn':'')+'">'+d+'</div>'});
    for(var i=0;i<rows*7;i++){
      var jd=first-off+i,sd=L.date(jd),out=sd[1]!==st.vm,lu=L.lunarOfJD(jd),cn=i%7===6;
      var cls='gc'+(out?' out':'')+(cn?' cn':'')+(jd===today?' td':'')+(jd===sel&&jd!==today?' sl2':'')+(lu.d===1||lu.d===15?' hl':'');
      var dot=C.eventsOn(evs,jd).length?'<i></i>':'';
      h+='<button class="'+cls+'" data-a="day" data-j="'+jd+'"><span class="sn">'+sd[0]+'</span><span class="ln">'+(out&&lu.d!==1?lu.d:lunarLabel(jd))+'</span>'+dot+'</button>';
    }
    h+='</div><div class="sp"></div>';
    el.innerHTML=h;
  }

  /* ---------- lớp phủ ---------- */
  function ovOpen(id,title,body,onClose){
    var o=$(id);
    o.innerHTML=(id==='ovB'?'<div class="oh"><b>'+esc(title)+'</b></div>':'')+'<div class="ob" id="'+id+'B">'+body+'</div>';
    o.classList.add('on');
    o._close=onClose||null;
    updateNav();
    return $(id+'B');
  }
  function ovClose(id){var o=$(id);o.classList.remove('on');o.innerHTML='';if(o._close){var f=o._close;o._close=null;f()}updateNav()}
  function anyOv(){return $('ovA').classList.contains('on')||$('ovB').classList.contains('on')}

  function opts(a,b,sel){var s='';for(var i=a;i<=b;i++)s+='<option value="'+i+'"'+(i===sel?' selected':'')+'>'+i+'</option>';return s}

  /* ---------- thêm / sửa sự kiện ---------- */
  function openForm(ev){
    var isNew=!ev;
    var s=L.date(st.sel);
    var f=ev?{ct:ev.ct,d:ev.d,m:ev.m,y:ev.y,lp:ev.lp,rp:ev.rp,rd:ev.rd,t:ev.t,n:ev.n||''}:{ct:'s',d:s[0],m:s[1],y:s[2],lp:0,rp:'n',rd:1,t:'',n:''};
    var body='<div class="fl">Tên sự kiện</div><input class="fi" id="f_t" maxlength="100" placeholder="Ví dụ: Giỗ, sinh nhật, họp" value="'+esc(f.t)+'">'+
      '<div class="fl">Tính ngày theo</div><div class="sg" id="f_ct"><button data-v="s">Dương lịch</button><button data-v="l">Âm lịch</button></div>'+
      '<div class="fl">Ngày bắt đầu</div><div class="f3"><select class="fi" id="f_d"></select><select class="fi" id="f_m">'+opts(1,12,f.m)+'</select><input class="fi" id="f_y" type="number" inputmode="numeric" min="1900" max="2100" value="'+f.y+'"></div>'+
      '<label class="chk" id="f_lpw"><input type="checkbox" id="f_lp"> Tháng nhuận (chỉ dùng cho sự kiện một lần)</label>'+
      '<div class="fl">Lặp lại</div><div class="sg" id="f_rp"><button data-v="n">Không</button><button data-v="m">Hàng tháng</button><button data-v="y">Hàng năm</button></div>'+
      '<div class="nx2" id="f_nx"></div>'+
      '<div class="fl">Nhắc trước</div><select class="fi" id="f_rd"><option value="0">Không nhắc</option><option value="1">1 ngày</option><option value="2">2 ngày</option><option value="3">3 ngày</option><option value="7">7 ngày</option><option value="14">14 ngày</option></select>'+
      '<div class="fl">Ghi chú <span class="fc" id="f_cnt"></span></div><textarea class="fi" id="f_n" rows="6" maxlength="'+C.MAXNOTE+'" placeholder="Có thể ghi nhiều, khoảng 1000 chữ"></textarea>'+
      '<div class="err" id="f_err"></div>'+
      '<div class="fb">'+(isNew?'':'<button class="dg" id="f_del">Xoá</button>')+'<span style="flex:1"></span><button id="f_no">Huỷ</button><button class="sv" id="f_ok">Lưu</button></div>';
    var b=ovOpen('ovB',isNew?'Sự kiện mới':'Sửa sự kiện',body);
    var q=function(i){return $(i)};
    q('f_n').value=f.n;q('f_rd').value=String(f.rd);q('f_lp').checked=!!f.lp;
    function fillDays(){q('f_d').innerHTML=opts(1,f.ct==='l'?30:31,Math.min(f.d,f.ct==='l'?30:31))}
    function segPaint(id,v){var bs=q(id).children;for(var i=0;i<bs.length;i++)bs[i].classList.toggle('on',bs[i].getAttribute('data-v')===v)}
    function read(){
      f.t=q('f_t').value.trim();f.d=+q('f_d').value;f.m=+q('f_m').value;f.y=+q('f_y').value;f.lp=q('f_lp').checked?1:0;
      f.rd=+q('f_rd').value;f.n=q('f_n').value;
    }
    function words(t){t=t.trim();return t?t.split(/\s+/).length:0}
    function preview(){
      read();
      q('f_lpw').style.display=(f.ct==='l'&&f.rp==='n')?'flex':'none';
      var out='';
      if(f.y>=1900&&f.y<=2100){
        var tmp={id:'_',t:'x',ct:f.ct,d:f.d,m:f.m,y:f.y,lp:f.rp==='n'?f.lp:0,rp:f.rp,rd:f.rd,c:1,u:1};
        var sj=C.startJD(tmp);
        if(sj===null)out='Ngày âm lịch này không tồn tại.';
        else{
          var nx=C.nextOcc(tmp,today);
          out=nx===null?'Ngày bắt đầu: '+L.WD[L.weekday(sj)]+', '+C.fmtJD(sj)+' (đã qua)':'Lần tới: '+L.WD[L.weekday(nx)]+', '+C.fmtJD(nx)+(nx===today?' (hôm nay)':' (còn '+(nx-today)+' ngày)');
        }
      }
      q('f_nx').textContent=out;
      q('f_cnt').textContent=words(q('f_n').value)+' chữ';
    }
    function paint(){segPaint('f_ct',f.ct);segPaint('f_rp',f.rp);preview()}
    fillDays();q('f_d').value=String(Math.min(f.d,f.ct==='l'?30:31));paint();
    q('f_ct').addEventListener('click',function(ev2){
      var v=ev2.target.getAttribute&&ev2.target.getAttribute('data-v');if(!v||v===f.ct)return;
      read();
      var jd=null;
      if(f.ct==='s'){jd=C.jdOf(f.y,f.m,Math.min(f.d,L.daysInMonth(f.y,f.m)));var l=L.lunarOfJD(jd);f.d=l.d;f.m=l.m;f.y=l.y;f.lp=l.l}
      else{var sd=L.lunar2solar(f.d,f.m,f.y,f.lp);if(sd[0]){f.d=sd[0];f.m=sd[1];f.y=sd[2]}f.lp=0}
      f.ct=v;fillDays();q('f_d').value=String(f.d);q('f_m').value=String(f.m);q('f_y').value=String(f.y);q('f_lp').checked=!!f.lp;paint();
    });
    q('f_rp').addEventListener('click',function(ev2){var v=ev2.target.getAttribute&&ev2.target.getAttribute('data-v');if(!v)return;f.rp=v;paint()});
    ['f_d','f_m','f_y','f_lp','f_rd'].forEach(function(i){q(i).addEventListener('change',preview)});
    q('f_y').addEventListener('input',preview);
    q('f_n').addEventListener('input',preview);
    q('f_no').addEventListener('click',function(){ovClose('ovB')});
    if(!isNew)q('f_del').addEventListener('click',function(){
      if(window.confirm('Xoá sự kiện "'+ev.t+'"? Việc xoá cũng được đồng bộ lên Drive.')){VQ.remove(ev.id);ovClose('ovB');refreshAll()}
    });
    q('f_ok').addEventListener('click',function(){
      read();
      var err=q('f_err');err.textContent='';
      if(!f.t){err.textContent='Nhập tên sự kiện';return}
      if(!(f.y>=1900&&f.y<=2100)){err.textContent='Năm phải từ 1900 đến 2100';return}
      if(f.ct==='s'&&f.d>L.daysInMonth(f.y,f.m)){err.textContent='Tháng '+f.m+'/'+f.y+' chỉ có '+L.daysInMonth(f.y,f.m)+' ngày';return}
      var n={id:isNew?C.uid('e'):ev.id,t:f.t.slice(0,100),n:f.n.slice(0,C.MAXNOTE),ct:f.ct,d:f.d,m:f.m,y:f.y,lp:f.ct==='l'&&f.rp==='n'?f.lp:0,rp:f.rp,rd:f.rd,c:isNew?Date.now():(ev.c||Date.now())};
      if(!isNew&&ev.dn)n.dn=ev.dn;
      if(C.startJD(n)===null){err.textContent='Ngày âm lịch này không tồn tại';return}
      VQ.upsert(n);ovClose('ovB');refreshAll();
    });
    if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();
  }

  /* dòng Âm/Dương + ngày: luôn 1 dòng, chữ tự co nếu dài */
  function fitRows(){
    var r2=document.querySelectorAll('#a_l .r2');
    for(var i=0;i<r2.length;i++){
      var el=r2[i],fs=13;
      el.style.fontSize=fs+'px';
      while(el.scrollWidth>el.clientWidth+1&&fs>7){fs-=0.5;el.style.fontSize=fs+'px'}
    }
  }
  window.addEventListener('resize',function(){if(allDraw)fitRows()});

  /* ---------- tất cả sự kiện ---------- */
  var FILTERS=[['all','Tất cả'],['h','Ngày lễ'],['o','Của tôi']];
  function openAll(){
    function build(){
    var td=C.todayJD(),rows=[],ids=VQ.events;
    for(var id in ids){var e=ids[id];if(e.x)continue;rows.push({ev:e,nx:C.nextOcc(e,td)})}
    rows.sort(function(a,b){
      if(a.nx===null&&b.nx===null)return (C.startJD(b.ev)||0)-(C.startJD(a.ev)||0);
      if(a.nx===null)return 1;if(b.nx===null)return -1;
      return a.nx-b.nx||(a.ev.c||0)-(b.ev.c||0);
    });
      return rows;
    }
    var flt='o',q='';
    st.search=false;
    var body='<div id="a_h"></div><div id="a_s" style="display:none"><input class="fi" id="a_q" placeholder="Tìm sự kiện hoặc ghi chú" autocomplete="off"></div><div class="chs" id="a_f"></div><div class="al" id="a_l"></div>';
    ovOpen('ovA','Tất cả sự kiện',body);
    function draw(){
      var td=C.todayJD(),rows=build(),ts=L.date(td);
      $('a_h').innerHTML=headHTML(td,ts[1],ts[2]);
      var fe=$('a_f');fe.innerHTML=FILTERS.map(function(x){return '<button data-f="'+x[0]+'"'+(x[0]===flt?' class="on"':'')+'>'+x[1]+'</button>'}).join('');
      var terms=fold(q).split(/\s+/).filter(Boolean),h='',n=0;
      rows.forEach(function(r){
        var e=r.ev;
        if(flt==='h'&&e.id.indexOf('hol-')!==0)return;if(flt==='o'&&e.id.indexOf('hol-')===0)return;
        var hay=fold(e.t+' '+(e.n||'')),ok=true;
        for(var i=0;i<terms.length;i++)if(hay.indexOf(terms[i])<0){ok=false;break}
        if(!ok)return;
        n++;
        var rem=r.nx===null?'Đã qua':(r.nx===td?'Hôm nay':'còn <span class="rn">'+(r.nx-td)+'</span> ngày');
        var nxs=r.nx===null?'':(e.rp==='n'?' · '+L.WD[L.weekday(r.nx)]:' → '+L.WD[L.weekday(r.nx)]+', '+C.fmtJD(r.nx));
        var ao=C.activeOcc(e,td),isDone=ao!==null&&e.dn===ao;
        var dcls='dnb'+(ao===null?' off':(isDone?' on':' act'));
        h+='<div class="er" data-id="'+e.id+'"><div class="r1"><b>'+esc(e.t)+'</b><span class="r1r"><span class="rem'+(r.nx===td?' tdy2':'')+'">'+rem+'</span><span class="acol"><button class="'+dcls+'" data-a="done" data-id="'+e.id+'" aria-label="'+(isDone?'Bỏ đánh dấu hoàn thành':'Đánh dấu đã hoàn thành kỳ này')+'"><i>'+CHECK+'</i></button><button class="edb" data-a="edit" data-id="'+e.id+'" aria-label="Sửa sự kiện">'+EDIT_SVG+'</button></span></span></div>'+
           '<div class="r2"><span class="bd '+e.ct+'">'+(e.ct==='l'?'Âm':'Dương')+'</span><span>'+recurHTML(e)+esc(nxs)+'</span></div>'+
           (e.n?'<div class="ntw"><div class="nt">'+esc(e.n)+'</div><button class="nxb" data-a="tog" aria-label="Xem đầy đủ ghi chú">'+CHEV+'</button></div>':'')+'</div>';
      });
      var le=$('a_l');
      le.innerHTML=h||'<div class="emp">'+(q.trim()?'Không tìm thấy sự kiện':'Chưa có sự kiện nào ở mục này. Bấm "+ Thêm sự kiện" để thêm.')+'</div>';
      fitRows();
      var nts=le.querySelectorAll('.nt');
      for(var i=0;i<nts.length;i++){
        var nt=nts[i];
        if(nt.scrollHeight<=nt.clientHeight+1)nt.parentNode.classList.add('short');
      }
    }
    draw();allDraw=draw;
    $('a_q').addEventListener('input',function(){q=this.value;draw()});
    searchFn=function(on){
      st.search=!!on;$('a_s').style.display=on?'':'none';
      if(on)$('a_q').focus();else{$('a_q').value='';q='';draw()}
      updateNav();
    };
    $('a_f').addEventListener('click',function(ev2){var v=ev2.target.getAttribute&&ev2.target.getAttribute('data-f');if(v){flt=v;draw()}});
    $('a_l').addEventListener('click',function(ev2){
      var tg=ev2.target.closest&&ev2.target.closest('[data-a="tog"]');
      if(tg){ev2.stopPropagation();tg.parentNode.classList.toggle('open');return}
      var dnb=ev2.target.closest&&ev2.target.closest('[data-a="done"]');
      if(dnb){
        ev2.stopPropagation();
        var de=VQ.events[dnb.getAttribute('data-id')];
        if(!de||de.x)return;
        var o=C.activeOcc(de,C.todayJD());
        if(o===null){VQ.toast('Chỉ bấm được khi đã tới ngày nhắc trước hoặc tới ngày sự kiện');return}
        de.dn=de.dn===o?0:o;
        VQ.upsert(de);refreshAll();
        return;
      }
      var ed=ev2.target.closest&&ev2.target.closest('[data-a="edit"]');
      if(ed){ev2.stopPropagation();var e=VQ.events[ed.getAttribute('data-id')];if(e&&!e.x)openForm(e)}
    });
  }

  function openEco(){
    ovOpen('ovA','Lịch kinh tế','<div id="e_l"></div>');
    root.ECO.load();
  }

  /* ---------- chọn ngày/tháng/năm để chạy đến (bấm giữ hoặc bấm đúp vào chữ "Tháng ..") ---------- */
  function openPick(){
    var s=L.date(st.sel);
    var body='<div class="fl">Chạy đến ngày</div><div class="f3"><select class="fi" id="j_d"></select><select class="fi" id="j_m">'+opts(1,12,s[1])+'</select><input class="fi" id="j_y" type="number" inputmode="numeric" min="1900" max="2100" value="'+s[2]+'"></div><div class="err" id="j_err"></div><div class="fb"><button id="j_t">Hôm nay</button><span style="flex:1"></span><button id="j_no">Huỷ</button><button class="sv" id="j_go">Đi tới</button></div>';
    ovOpen('ovB','Chọn ngày',body);
    function fill(){
      var y=+$('j_y').value,m=+$('j_m').value,cur=+$('j_d').value||s[0];
      var n=(y>=1900&&y<=2100)?L.daysInMonth(y,m):31;
      $('j_d').innerHTML=opts(1,n,Math.min(cur,n));
    }
    $('j_d').innerHTML=opts(1,L.daysInMonth(s[2],s[1]),s[0]);
    $('j_m').addEventListener('change',fill);
    $('j_y').addEventListener('input',fill);
    $('j_no').addEventListener('click',function(){ovClose('ovB')});
    $('j_t').addEventListener('click',function(){goHome(C.todayJD())});
    $('j_go').addEventListener('click',function(){
      var y=+$('j_y').value,m=+$('j_m').value,d=+$('j_d').value;
      if(!(y>=1900&&y<=2100)){$('j_err').textContent='Năm phải từ 1900 đến 2100';return}
      goHome(C.jdOf(y,m,Math.min(d,L.daysInMonth(y,m))));
    });
    if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();
  }

  function refreshAll(){render();if(allDraw)allDraw();updateBadge()}

  /* ---------- thanh điều hướng ---------- */
  function updateNav(){
    var nv=$('calNav');if(!nv)return;
    var b=nv.children;
    for(var i=0;i<b.length;i++){var n=b[i].getAttribute('data-n');
      if(n==='search')b[i].classList.toggle('sa',st.screen==='all'&&st.search);
      else b[i].classList.toggle('on',n===st.screen)}
    var fab=$('calFab');
    if(fab)fab.style.display=(st.screen==='all'&&!$('ovB').classList.contains('on'))?'':'none';
  }
  function goHome(jd){
    ovClose('ovB');ovClose('ovA');allDraw=null;searchFn=null;st.search=false;
    setView(jd===undefined||jd===null?C.todayJD():jd);
    st.screen='home';render();updateNav();
  }
  function goScreen(n){
    if(n==='home'){goHome();return}
    if(n==='search'){
      var was=st.screen==='all'&&st.search;
      ovClose('ovB');
      if(st.screen!=='all')goScreen('all');
      if(searchFn)searchFn(!was);
      return;
    }
    ovClose('ovB');
    st.screen=n;allDraw=null;searchFn=null;st.search=false;
    if(n==='eco')openEco();else openAll();
    updateNav();
  }

  /* ---------- sự kiện bấm ---------- */
  var lp={t:null,last:0,skip:0};
  function lpEnd(){clearTimeout(lp.t);lp.t=null}
  function onClick(ev){
    var t=ev.target.closest&&ev.target.closest('[data-a]');if(!t)return;
    var a=t.getAttribute('data-a');
    if(a==='day'){setView(+t.getAttribute('data-j'));render()}
    else if(a==='prev'){var m=st.vm-1,y=st.vy;if(m<1){m=12;y--}st.vm=m;st.vy=y;render()}
    else if(a==='next'){var m2=st.vm+1,y2=st.vy;if(m2>12){m2=1;y2++}st.vm=m2;st.vy=y2;render()}
    else if(a==='mt'){
      var nw=Date.now();
      if(lp.skip>nw)return;
      if(nw-lp.last<350){lp.last=0;openPick()}else lp.last=nw;
    }
    else if(a==='add')openForm(null);
    else if(a==='edit'){var e=VQ.events[t.getAttribute('data-id')];if(e&&!e.x)openForm(e)}
  }

  /* bấm đúp hoặc bấm giữ khối ngày dương/âm -> về giao diện hôm nay */
  function bindHead(el){
    var t=null,x=0,y=0,last=0,down=false;
    function stop(){clearTimeout(t);down=false}
    el.addEventListener('pointerdown',function(ev){
      stop();
      if(!(ev.target.closest&&ev.target.closest('.hd'))){last=0;return}
      down=true;x=ev.clientX;y=ev.clientY;
      t=setTimeout(function(){down=false;last=0;goHome()},500);
    });
    el.addEventListener('pointermove',function(ev){if(down&&Math.abs(ev.clientX-x)+Math.abs(ev.clientY-y)>12){stop();last=0}});
    el.addEventListener('pointerup',function(){
      if(!down)return;stop();
      var nw=Date.now();
      if(nw-last<350){last=0;goHome()}else last=nw;
    });
    el.addEventListener('pointercancel',function(){stop();last=0});
    el.addEventListener('pointerleave',stop);
    el.addEventListener('contextmenu',function(ev){if(ev.target.closest&&ev.target.closest('.hd'))ev.preventDefault()});
  }

  function init(){
    bindHead($('calS'));bindHead($('ovA'));
    $('calS').addEventListener('click',onClick);
    $('calS').addEventListener('pointerdown',function(ev){
      var m=ev.target.closest&&ev.target.closest('.mt');if(!m)return;
      lpEnd();lp.t=setTimeout(function(){lp.t=null;lp.skip=Date.now()+700;lp.last=0;openPick()},500);
    });
    ['pointerup','pointerleave','pointercancel'].forEach(function(n){$('calS').addEventListener(n,lpEnd)});
    $('calS').addEventListener('contextmenu',function(ev){if(ev.target.closest&&ev.target.closest('.mt'))ev.preventDefault()});
    $('calNav').addEventListener('click',function(ev){var b=ev.target.closest&&ev.target.closest('[data-n]');if(b)goScreen(b.getAttribute('data-n'))});
    $('calFab').addEventListener('click',function(){openForm(null)});
    ['ovA','ovB'].forEach(function(id){
      $(id).addEventListener('click',function(ev){var t=ev.target.closest&&ev.target.closest('[data-a="ovx"]');if(t)ovClose(id)});
    });
    document.addEventListener('visibilitychange',function(){
      if(document.visibilityState==='visible'){
        updateBadge();
        var nt=C.todayJD();
        if(nt!==today&&st.sel===today)setView(nt);
        if($('vCal').classList.contains('on'))render();
      }
    });
    setInterval(function(){if($('vCal').classList.contains('on')&&!anyOv()){var nt=C.todayJD();if(nt!==today&&st.sel===today)setView(nt);render()}},30000);
    setInterval(updateBadge,30000);
    render();updateNav();updateBadge();
  }
  root.CAL={init:init,open:function(){goScreen('all')},refresh:function(){if($('calS')){render();if(allDraw)allDraw();updateBadge()}},closeOverlays:function(){ovClose('ovB');ovClose('ovA');allDraw=null;searchFn=null;st.search=false;st.screen='home';updateNav()},isOverlayOpen:anyOv};
})(window);
