/* Lõi dữ liệu: sự kiện, lặp lại, gộp dữ liệu (mới nhất thắng + dấu xoá) */
(function(root){
  var L=root.Lunar||(typeof require!=='undefined'?require('./lunar.js'):null);
  var MAXNOTE=8000;

  /* ---------- tiện ích ---------- */
  function pad2(n){return n<10?'0'+n:''+n}
  function uid(p){return p+Date.now().toString(36)+Math.random().toString(36).slice(2,6)}
  function hash(s){var h=5381;for(var i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;return (h>>>0).toString(36)}
  function jdOf(y,m,d){return L.jd(d,m,y)}
  function todayJD(){var n=new Date();return jdOf(n.getFullYear(),n.getMonth()+1,n.getDate())}
  function fmtJD(jd){var s=L.date(jd);return pad2(s[0])+'/'+pad2(s[1])+'/'+s[2]}

  /* ---------- sự kiện ----------
     {id,t,n,ct:'s'|'l',d,m,y,lp:0|1,rp:'n'|'m'|'y',rd:số ngày nhắc trước,c:tạo,u:sửa,dn?:ngày JD kỳ đã hoàn thành,x?:1 đã xoá} */
  function startJD(ev){
    if(ev.ct==='s'){
      var dd=Math.min(ev.d,L.daysInMonth(ev.y,ev.m));
      return jdOf(ev.y,ev.m,dd);
    }
    for(var d=ev.d;d>=Math.max(1,ev.d-2);d--){
      var s=L.lunar2solar(d,ev.m,ev.y,ev.lp?1:0);
      if(s[0]===0&&ev.lp){s=L.lunar2solar(d,ev.m,ev.y,0)}
      if(s[0]===0)continue;
      var jd=jdOf(s[2],s[1],s[0]),l=L.lunarOfJD(jd);
      if(l.d===d&&l.m===ev.m)return jd;
    }
    return null;
  }
  /* ngày lunar d của sự kiện có rơi vào jd không (30 gặp tháng thiếu thì lùi về 29) */
  function lunarDayHit(evd,jd){
    var l=L.lunarOfJD(jd);
    if(l.d===evd)return true;
    if(evd===30&&l.d===29&&L.monthLength(jd)===29)return true;
    return false;
  }
  function matches(ev,jd){
    if(!ev||ev.x)return false;
    var s0=ev._sj!==undefined?ev._sj:(ev._sj=startJD(ev));
    if(s0===null||jd<s0)return false;
    if(ev.rp==='n')return jd===s0;
    if(ev.ct==='s'){
      var s=L.date(jd);
      if(ev.rp==='m')return s[0]===Math.min(ev.d,L.daysInMonth(s[2],s[1]));
      return s[1]===ev.m&&s[0]===Math.min(ev.d,L.daysInMonth(s[2],ev.m));
    }
    var l=L.lunarOfJD(jd);
    if(ev.rp==='y'&&l.m!==ev.m)return false;
    return lunarDayHit(ev.d,jd);
  }
  function nextOcc(ev,fromJD){
    if(!ev||ev.x)return null;
    var s0=ev._sj!==undefined?ev._sj:(ev._sj=startJD(ev));
    if(s0===null)return null;
    if(ev.rp==='n')return s0>=fromJD?s0:null;
    var lim=ev.rp==='y'?800:70,j=Math.max(fromJD,s0);
    for(var i=0;i<lim;i++,j++)if(matches(ev,j))return j;
    return null;
  }
  function eventsOn(events,jd){
    var out=[];
    for(var id in events){var e=events[id];if(!e.x&&matches(e,jd))out.push(e)}
    return out.sort(function(a,b){return (a.c||0)-(b.c||0)});
  }
  function remindersOn(events,jd){
    var out=[];
    for(var id in events){var e=events[id];if(!e.x&&e.rd>0&&matches(e,jd+e.rd))out.push({ev:e,days:e.rd})}
    return out;
  }
  /* kỳ sự kiện đang báo: trả về JD ngày sự kiện nếu hôm nay nằm trong [ngày sự kiện - rd, ngày sự kiện], ngược lại null */
  function activeOcc(ev,td){
    if(!ev||ev.x)return null;
    var rd=ev.rd>0?ev.rd:0;
    for(var k=0;k<=rd;k++)if(matches(ev,td+k))return td+k;
    return null;
  }
  function recurText(ev){
    var base=pad2(ev.d)+(ev.rp==='y'?'/'+pad2(ev.m):'')+(ev.ct==='l'?' âm':'');
    if(ev.rp==='n')return pad2(ev.d)+'/'+pad2(ev.m)+'/'+ev.y+(ev.ct==='l'?(ev.lp?' âm (nhuận)':' âm'):'');
    if(ev.rp==='m')return 'ngày '+ev.d+(ev.ct==='l'?' âm':'')+' · hàng tháng';
    return pad2(ev.d)+'/'+pad2(ev.m)+(ev.ct==='l'?' âm':'')+' · hàng năm';
  }

  /* ---------- làm sạch dữ liệu từ file / cloud ---------- */
  function num(v,lo,hi,df){v=+v;return isFinite(v)&&v>=lo&&v<=hi?Math.floor(v):df}
  function okId(id){return typeof id==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(id)}
  function cleanEvent(r){
    if(!r||!okId(r.id))return null;
    var u=num(r.u,0,4e12,0);
    if(r.x)return {id:r.id,x:1,u:u};
    if(typeof r.t!=='string'||!r.t.trim())return null;
    var ct=r.ct==='l'?'l':'s',rp=r.rp==='m'||r.rp==='y'?r.rp:'n';
    var d=num(r.d,1,ct==='l'?30:31,0),m=num(r.m,1,12,0),y=num(r.y,1800,2200,0);
    if(!d||!m||!y)return null;
    var e={id:r.id,t:r.t.trim().slice(0,100),n:typeof r.n==='string'?r.n.slice(0,MAXNOTE):'',ct:ct,d:d,m:m,y:y,
      lp:r.lp?1:0,rp:rp,rd:num(r.rd,0,60,1),c:num(r.c,0,4e12,u),u:u};
    var dn=num(r.dn,0,1e8,0);if(dn)e.dn=dn; /* dn = ngày (JD) của kỳ sự kiện đã bấm hoàn thành */
    return e;
  }
  function cleanCalc(r){
    if(!r||!okId(r.id))return null;
    var u=num(r.u,0,4e12,0);
    if(r.x)return {id:r.id,x:1,u:u};
    if(typeof r.e!=='string'||typeof r.r!=='string'||!r.e||!r.r||r.e.length>2000||r.r.length>2000)return null;
    var h={id:r.id,e:r.e,r:r.r,u:u};
    if(typeof r.t==='number'&&isFinite(r.t)&&r.t>0)h.t=r.t;
    if(typeof r.n==='string'&&r.n.trim())h.n=r.n.trim().slice(0,200);
    return h;
  }
  function cleanMap(m,fn){
    var out={};
    if(m&&typeof m==='object')for(var k in m){var c=fn(m[k]);if(c&&c.id===k)out[k]=c}
    return out;
  }
  function cleanDoc(doc){
    if(!doc||typeof doc!=='object')return null;
    return {app:'vuquangit-suite',version:2,savedAt:num(doc.savedAt,0,4e12,0),
      events:cleanMap(doc.events,cleanEvent),calc:{hist:cleanMap(doc.calc&&doc.calc.hist,cleanCalc)}};
  }

  /* ---------- gộp: mới nhất thắng; bằng giờ thì dấu xoá thắng ---------- */
  function mergeMaps(a,b){
    var out={};
    [a,b].forEach(function(m){
      for(var id in m){
        var r=m[id],c=out[id];
        if(!c||r.u>c.u||(r.u===c.u&&r.x&&!c.x))out[id]=r;
      }
    });
    return out;
  }
  function mergeDocs(a,b){
    return {app:'vuquangit-suite',version:2,savedAt:Date.now(),
      events:mergeMaps(a.events||{},b.events||{}),
      calc:{hist:mergeMaps((a.calc&&a.calc.hist)||{},(b.calc&&b.calc.hist)||{})}};
  }
  function stripEvent(r){var o={};for(var k in r)if(k.charAt(0)!=='_')o[k]=r[k];return o}
  /* dùng khi xuất JSON để chia sẻ: chỉ giữ bản ghi còn sống */
  function liveOnly(doc){
    var ev={},hi={};
    for(var k in doc.events)if(!doc.events[k].x)ev[k]=stripEvent(doc.events[k]);
    for(var j in doc.calc.hist)if(!doc.calc.hist[j].x)hi[j]=doc.calc.hist[j];
    return {app:'vuquangit-suite',version:2,savedAt:Date.now(),events:ev,calc:{hist:hi}};
  }
  /* "Thay thế": bản ghi cục bộ không có trong file thành dấu xoá, bản ghi trong file được đóng dấu giờ mới */
  function replaceDoc(local,file,now){
    var ev={},hi={};
    for(var k in file.events){if(file.events[k].x)continue;var e=stripEvent(file.events[k]);e.u=now;ev[k]=e}
    for(var k2 in local.events)if(!ev[k2]){ev[k2]={id:k2,x:1,u:now}}
    for(var j in file.calc.hist){if(file.calc.hist[j].x)continue;var h={};for(var f in file.calc.hist[j])h[f]=file.calc.hist[j][f];h.u=now;hi[j]=h}
    for(var j2 in local.calc.hist)if(!hi[j2]){hi[j2]={id:j2,x:1,u:now}}
    return {app:'vuquangit-suite',version:2,savedAt:now,events:ev,calc:{hist:hi}};
  }
  function count(doc){
    var e=0,h=0,k;
    for(k in doc.events)if(!doc.events[k].x)e++;
    for(k in doc.calc.hist)if(!doc.calc.hist[k].x)h++;
    return {events:e,hist:h};
  }
  /* "Dữ liệu từ": ngày tạo của sự kiện cũ nhất */
  function oldestEvent(doc){
    var m=0;
    for(var k in doc.events){var e=doc.events[k];if(!e.x&&e.c&&(!m||e.c<m))m=e.c}
    return m||null;
  }

  /* ---------- lịch sử máy tính <-> bản đồ ---------- */
  function histId(h){return 'h'+(h.t||0)+'-'+hash(h.e+'|'+h.r)}
  function calcToMap(hist,tomb){
    var m={};
    (tomb||[]).forEach(function(t){m[t.id]={id:t.id,x:1,u:t.u}});
    hist.forEach(function(h){
      if(!h.id)h.id=histId(h);
      if(!h.u)h.u=h.t||0;
      var r={id:h.id,e:h.e,r:h.r,u:h.u};
      if(h.t)r.t=h.t;
      if(h.n)r.n=h.n;
      var c=m[h.id];
      if(!c||r.u>=c.u)m[h.id]=r;
    });
    return m;
  }
  function mapToCalc(map){
    var hist=[],tomb=[];
    for(var id in map){
      var r=map[id];
      if(r.x)tomb.push({id:id,u:r.u});
      else{var h={id:r.id,e:r.e,r:r.r,u:r.u};if(r.t)h.t=r.t;if(r.n)h.n=r.n;hist.push(h)}
    }
    hist.sort(function(a,b){return ((a.t||0)-(b.t||0))||(a.id<b.id?-1:1)});
    tomb.sort(function(a,b){return b.u-a.u});
    return {hist:hist,tomb:tomb.slice(0,20000)};
  }

  var api={uid:uid,hash:hash,pad2:pad2,jdOf:jdOf,todayJD:todayJD,fmtJD:fmtJD,startJD:startJD,matches:matches,nextOcc:nextOcc,
    eventsOn:eventsOn,remindersOn:remindersOn,activeOcc:activeOcc,recurText:recurText,cleanEvent:cleanEvent,cleanCalc:cleanCalc,cleanDoc:cleanDoc,
    mergeMaps:mergeMaps,mergeDocs:mergeDocs,liveOnly:liveOnly,replaceDoc:replaceDoc,count:count,oldestEvent:oldestEvent,
    histId:histId,calcToMap:calcToMap,mapToCalc:mapToCalc,MAXNOTE:MAXNOTE};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Core=api;
})(typeof window!=='undefined'?window:this);
